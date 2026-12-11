
"use client";

import { motion } from "framer-motion";
import { Star } from "lucide-react";
import { useState } from "react";
import { quick } from "@/lib/motion";

/** Read-only stars: <Stars value={4.3} /> */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span role="img" className="inline-flex gap-0.5" aria-label={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} strokeWidth={1.5} className={n <= Math.round(value) ? "fill-ink text-ink" : "text-ink/20"} />
      ))}
    </span>
  );
}

/** Clickable 1-5 rating: <StarInput value={rating} onChange={setRating} /> */
export function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div role="radiogroup" aria-label="Rating" className="flex gap-1" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <motion.button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          whileTap={{ scale: 0.88 }}
          transition={quick}
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(n)}
          className="flex size-10 cursor-pointer items-center justify-center"
        >
          <Star size={24} strokeWidth={1.5} className={`transition-colors ${n <= shown ? "fill-ink text-ink" : "text-ink/25"}`} />
        </motion.button>
      ))}
    </div>
  );
}
