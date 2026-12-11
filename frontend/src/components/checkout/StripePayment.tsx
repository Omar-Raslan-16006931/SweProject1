"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Appearance, type Stripe } from "@stripe/stripe-js";
import { Lock } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatMoney } from "@/lib/format";

interface PaymentStart {
  id: string;
  amount: number;
  currency: string;
  status: string;
  clientSecret: string | null;
  publishableKey: string | null;
}

// Stripe Elements styled with the app theme (card data never touches our backend, PAY-01).
const appearance: Appearance = {
  theme: "stripe",
  variables: {
    colorPrimary: "#2563eb",
    colorText: "#111827",
    colorTextSecondary: "#4b5565",
    colorDanger: "#dc2626",
    fontFamily: '"Inter Variable", system-ui, sans-serif',
    fontSizeBase: "15px",
    borderRadius: "10px",
    spacingUnit: "4px",
  },
  rules: {
    ".Input": { boxShadow: "none", borderColor: "rgba(17,24,39,0.12)" },
    ".Input:focus": { borderColor: "#2563eb", boxShadow: "0 0 0 3px #dce8fe" },
    ".Label": { fontWeight: "500", color: "#4b5565" },
  },
};

const stripeCache = new Map<string, Promise<Stripe | null>>();
function getStripe(key: string) {
  if (!stripeCache.has(key)) stripeCache.set(key, loadStripe(key));
  return stripeCache.get(key)!;
}

function PayForm({ amount, currency, returnUrl, onPaid }: { amount: number; currency: string; returnUrl: string; onPaid: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setError(null);
    setPaying(true);
    const result = await stripe.confirmPayment({ elements, confirmParams: { return_url: returnUrl }, redirect: "if_required" });
    if (result.error) {
      // Declined card etc. The same form can be submitted again until the hold expires.
      setError(result.error.message ?? "The payment did not go through");
      setPaying(false);
      return;
    }
    onPaid();
  };

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <PaymentElement options={{ layout: "tabs" }} />
      {error && <Alert>{error}</Alert>}
      <Button type="submit" size="lg" loading={paying} disabled={!stripe} icon={<Lock size={16} strokeWidth={1.5} />}>
        Pay {formatMoney(amount, currency)}
      </Button>
      <p className="text-center text-xs text-muted">Test mode. Use card 4242 4242 4242 4242, any future date and any CVC</p>
    </form>
  );
}

/** Starts (or resumes) the Stripe PaymentIntent for a held booking and shows Stripe Elements. */
export function StripePayment({ bookingType, bookingId, returnUrl, onPaid }: { bookingType: "flight" | "hotel"; bookingId: string; returnUrl: string; onPaid: () => void }) {
  const [payment, setPayment] = useState<PaymentStart | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .post<PaymentStart>("/payments", { bookingType, bookingId })
      .then((p) => alive && setPayment(p))
      .catch((err) => alive && setError(errorMessage(err)));
    return () => {
      alive = false;
    };
  }, [bookingType, bookingId]);

  if (error) return <Alert>{error}</Alert>;
  if (!payment) return <Spinner className="py-10" />;
  if (!payment.publishableKey || !payment.clientSecret) return <Alert>Card payments are not set up on the server yet (missing Stripe keys)</Alert>;

  return (
    <Elements stripe={getStripe(payment.publishableKey)} options={{ clientSecret: payment.clientSecret, appearance }}>
      <PayForm amount={payment.amount} currency={payment.currency} returnUrl={returnUrl} onPaid={onPaid} />
    </Elements>
  );
}
