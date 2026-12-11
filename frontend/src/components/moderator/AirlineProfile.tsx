"use client";

import { ImagePlus, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Alert, Button, ErrorState, Field, Input, Spinner, useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { tiersText } from "@/lib/flights";
import { useApi } from "@/lib/use-api";

interface Airline {
  id: string;
  name: string;
  code: string;
  logoUrl: string | null;
  baggagePolicy: { extraBagPrice: number; maxExtraBags: number } | null;
  cancellationTiers: { daysBefore: number; refundPercent: number }[];
}

/** FLT-01, FLT-04, FLT-08, FLT-09: my airline's name, code, logo, extra-baggage and cancellation policies. */
export function AirlineProfile() {
  const { user } = useAuth();
  const toast = useToast();
  const id = user?.airlineId;
  const { data, setData, loading, error, reload } = useApi<Airline>(id ? `/airlines/${id}` : null);
  if (!id) return <ErrorState message="Your account is not linked to an airline yet. Ask an administrator to assign one" />;
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorState message={error ?? "Airline not found"} onRetry={reload} />;
  return <Editor key={data.id} airline={data} onSaved={setData} toast={toast} />;
}

function Editor({ airline, onSaved, toast }: { airline: Airline; onSaved: (a: Airline) => void; toast: ReturnType<typeof useToast> }) {
  const [name, setName] = useState(airline.name);
  const [code, setCode] = useState(airline.code);
  const [bag, setBag] = useState({ price: String(airline.baggagePolicy?.extraBagPrice ?? ""), max: String(airline.baggagePolicy?.maxExtraBags ?? "") });
  const [tiers, setTiers] = useState(airline.cancellationTiers.map((t) => ({ daysBefore: String(t.daysBefore), refundPercent: String(t.refundPercent) })));
  const [errs, setErrs] = useState<Record<string, string | null>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const go = async (key: string, fn: () => Promise<Airline | void>, ok: string) => {
    setBusy(key);
    setErrs({ ...errs, [key]: null });
    try {
      const res = await fn();
      if (res) onSaved(res);
      toast(ok);
    } catch (err) {
      setErrs({ ...errs, [key]: errorMessage(err) });
    } finally {
      setBusy(null);
    }
  };

  const saveProfile = () => {
    if (!name.trim()) return setErrs({ ...errs, profile: "Name is required" });
    if (!/^[A-Za-z0-9]{2,3}$/.test(code.trim())) return setErrs({ ...errs, profile: "Code must be 2 or 3 letters or digits" });
    void go("profile", () => api.patch<Airline>(`/airlines/${airline.id}`, { name: name.trim(), code: code.trim().toUpperCase() }), "Airline saved");
  };

  const saveBag = () => {
    const price = Number(bag.price), max = Number(bag.max);
    if (!(price > 0 && price <= 100000) || !/^\d+(\.\d{1,2})?$/.test(bag.price)) return setErrs({ ...errs, bag: "Price per extra bag must be more than 0, up to 2 decimals" });
    if (!(Number.isInteger(max) && max >= 0 && max <= 10) || bag.max === "") return setErrs({ ...errs, bag: "Max extra bags must be a whole number from 0 to 10" });
    void go("bag", () => api.put<Airline>(`/airlines/${airline.id}/baggage-policy`, { extraBagPrice: price, maxExtraBags: max }), "Baggage policy saved");
  };

  const parsed = tiers.map((t) => ({ daysBefore: Number(t.daysBefore), refundPercent: Number(t.refundPercent) }));
  const saveTiers = () => {
    if (tiers.some((t) => t.daysBefore === "" || t.refundPercent === "")) return setErrs({ ...errs, tiers: "Fill in every tier or remove it" });
    if (parsed.some((t) => !Number.isInteger(t.daysBefore) || t.daysBefore < 0)) return setErrs({ ...errs, tiers: "Days must be whole numbers, 0 or more" });
    if (parsed.some((t) => !(t.refundPercent >= 0 && t.refundPercent <= 100))) return setErrs({ ...errs, tiers: "Refund must be between 0 and 100%" });
    if (new Set(parsed.map((t) => t.daysBefore)).size !== parsed.length) return setErrs({ ...errs, tiers: "Each tier needs a different number of days" });
    void go("tiers", () => api.put<Airline>(`/airlines/${airline.id}/cancellation-policy`, { tiers: parsed }), "Cancellation policy saved");
  };

  const upload = (files: FileList | null) => {
    const f = files?.[0];
    if (fileRef.current) fileRef.current.value = "";
    if (!f) return;
    if (!["image/jpeg", "image/png"].includes(f.type) || f.size > 5 * 1024 * 1024) return setErrs({ ...errs, logo: "Only JPG or PNG up to 5 MB" });
    const fd = new FormData();
    fd.append("logo", f);
    void go("logo", () => api.post<Airline>(`/airlines/${airline.id}/logo`, fd), "Logo uploaded");
  };

  const section = "grid gap-4 rounded-2xl border border-line bg-surface p-6";
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={section}>
        <h3 className="text-[15px] font-medium">Airline</h3>
        {errs.profile && <Alert>{errs.profile}</Alert>}
        <div className="grid grid-cols-[1fr_100px] gap-3">
          <Field label="Name"><Input maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Code"><Input maxLength={3} className="font-mono uppercase" value={code} onChange={(e) => setCode(e.target.value)} /></Field>
        </div>
        <div><Button loading={busy === "profile"} onClick={saveProfile}>Save</Button></div>
      </section>

      <section className={section}>
        <h3 className="text-[15px] font-medium">Logo</h3>
        {errs.logo && <Alert>{errs.logo}</Alert>}
        <div className="flex items-center gap-4">
          <div className="flex size-16 items-center justify-center overflow-hidden rounded-xl border border-line bg-raised">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {airline.logoUrl ? <img src={airline.logoUrl} alt={`${airline.name} logo`} className="h-full w-full object-contain" /> : <span className="font-mono text-sm text-muted">{airline.code}</span>}
          </div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png" className="hidden" onChange={(e) => upload(e.target.files)} />
          <Button variant="secondary" size="sm" loading={busy === "logo"} icon={<ImagePlus size={14} strokeWidth={1.5} />} onClick={() => fileRef.current?.click()}>{airline.logoUrl ? "Replace" : "Upload"}</Button>
          {airline.logoUrl && (
            <Button variant="ghost" size="sm" onClick={() => go("logo", async () => { await api.del(`/airlines/${airline.id}/logo`); onSaved({ ...airline, logoUrl: null }); }, "Logo removed")}>Remove</Button>
          )}
        </div>
        <p className="text-xs text-muted">JPG or PNG, up to 5 MB</p>
      </section>

      <section className={section}>
        <h3 className="text-[15px] font-medium">Extra baggage</h3>
        {errs.bag && <Alert>{errs.bag}</Alert>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price per extra bag (USD)"><Input inputMode="decimal" value={bag.price} onChange={(e) => setBag({ ...bag, price: e.target.value })} /></Field>
          <Field label="Max extra bags per passenger"><Input type="number" min={0} max={10} value={bag.max} onChange={(e) => setBag({ ...bag, max: e.target.value })} /></Field>
        </div>
        <div><Button loading={busy === "bag"} onClick={saveBag}>Save</Button></div>
      </section>

      <section className={section}>
        <h3 className="text-[15px] font-medium">Cancellation refunds</h3>
        {errs.tiers && <Alert>{errs.tiers}</Alert>}
        <div className="grid gap-2">
          {tiers.map((t, i) => (
            <div key={i} className="flex items-center gap-2 text-sm">
              <Input type="number" min={0} aria-label="Days before departure" className="w-20" value={t.daysBefore} onChange={(e) => setTiers(tiers.map((x, j) => (j === i ? { ...x, daysBefore: e.target.value } : x)))} />
              <span className="text-ink-2">+ days:</span>
              <Input type="number" min={0} max={100} aria-label="Refund percent" className="w-20" value={t.refundPercent} onChange={(e) => setTiers(tiers.map((x, j) => (j === i ? { ...x, refundPercent: e.target.value } : x)))} />
              <span className="text-ink-2">%</span>
              <button aria-label="Remove tier" onClick={() => setTiers(tiers.filter((_, j) => j !== i))} className="ml-auto flex size-9 cursor-pointer items-center justify-center text-muted hover:text-danger"><Trash2 size={16} strokeWidth={1.5} /></button>
            </div>
          ))}
          <button onClick={() => setTiers([...tiers, { daysBefore: "", refundPercent: "" }])} className="flex w-fit cursor-pointer items-center gap-1 text-sm text-brand-700 hover:underline"><Plus size={14} strokeWidth={1.5} />Add tier</button>
        </div>
        {tiers.length > 0 && tiers.every((t) => t.daysBefore !== "" && t.refundPercent !== "") && (
          <p className="text-xs text-muted">Travelers will see: {tiersText([...parsed].sort((a, b) => b.daysBefore - a.daysBefore))}</p>
        )}
        <div><Button loading={busy === "tiers"} onClick={saveTiers}>Save</Button></div>
      </section>
    </div>
  );
}
