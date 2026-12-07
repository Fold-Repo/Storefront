"use client";

import { motion, type Variants } from "framer-motion";
import type { ReactNode } from "react";

/** Fade-and-rise reveal when an element scrolls into view. Reduced motion is handled by the page-level MotionConfig. */
export const Reveal = ({
  children,
  delay = 0,
  className,
  y = 24,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  y?: number;
}) => (
  <motion.div
    className={className}
    initial={{ opacity: 0, y }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: "-80px" }}
    transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
  >
    {children}
  </motion.div>
);

export const staggerParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
};

export const staggerChild: Variants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
};

export const SectionHeading = ({
  eyebrow,
  title,
  description,
  align = "center",
  dark = false,
}: {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "center" | "left";
  dark?: boolean;
}) => (
  <Reveal className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
    <p className={`text-sm font-semibold uppercase tracking-[0.18em] ${dark ? "text-indigo-300" : "text-indigo-600"}`}>
      {eyebrow}
    </p>
    <h2 className={`mt-3 text-3xl font-bold tracking-tight sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1] ${dark ? "text-white" : "text-slate-900"}`}>
      {title}
    </h2>
    {description && (
      <p className={`mt-4 text-base sm:text-lg ${dark ? "text-slate-300" : "text-slate-600"}`}>{description}</p>
    )}
  </Reveal>
);
