"use client";

import { motion } from "framer-motion";
import { softSpring } from "@/lib/motion";

/** Every page fades and slides in on navigation. */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={softSpring}>
      {children}
    </motion.div>
  );
}
