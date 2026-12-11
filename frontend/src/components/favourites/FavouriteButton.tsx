"use client";

import { motion } from "framer-motion";
import { Heart } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { quick } from "@/lib/motion";
import { useApi } from "@/lib/use-api";

/** BON-02 (bonus): save or unsave a hotel or a public itinerary. Shown to signed-in travelers only. */
export function FavouriteButton({ type, targetId }: { type: "hotel" | "itinerary"; targetId: string }) {
  const { user } = useAuth();
  const toast = useToast();
  const traveler = user?.role === "user";
  const { data, setData } = useApi<{ saved: boolean }>(traveler ? `/favourites/${type}/${targetId}` : null);
  const [busy, setBusy] = useState(false);
  if (!traveler) return null;
  const saved = !!data?.saved;

  const toggle = async () => {
    setBusy(true);
    try {
      if (saved) await api.del(`/favourites/${type}/${targetId}`);
      else await api.post("/favourites", { type, targetId });
      setData({ saved: !saved });
      toast(saved ? "Removed from favourites" : "Saved to favourites");
    } catch (err) {
      toast(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.button
      whileTap={{ scale: 0.92 }}
      transition={quick}
      onClick={toggle}
      disabled={busy || !data}
      aria-pressed={saved}
      className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-sm font-medium transition-colors hover:bg-raised disabled:opacity-60"
    >
      <Heart size={16} strokeWidth={1.5} aria-hidden className={saved ? "fill-danger text-danger" : "text-muted"} />
      {saved ? "Saved" : "Save"}
    </motion.button>
  );
}
