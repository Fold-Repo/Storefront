"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRightIcon, PlayCircleIcon, CheckBadgeIcon } from "@heroicons/react/24/outline";
import { DEMO_THEMES, MiniBlock, MiniStoreHeader, themeVars } from "./demoData";

export const Hero = ({ onTryDemo }: { onTryDemo: () => void }) => {
  const reduce = useReducedMotion();
  const [themeIndex, setThemeIndex] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => setThemeIndex((i) => (i + 1) % DEMO_THEMES.length), 3200);
    return () => window.clearInterval(id);
  }, [reduce]);

  const theme = DEMO_THEMES[themeIndex];

  return (
    <section className="relative overflow-hidden" aria-labelledby="hero-title">
      {/* Background: soft grid + glow */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,#000_60%,transparent_100%)] opacity-60" />
        <div className="absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-indigo-300/40 via-sky-200/40 to-fuchsia-200/40 blur-3xl" />
      </div>

      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:px-8 lg:pb-24 lg:pt-20">
        <div className="text-center lg:text-left">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/80 px-3 py-1 text-xs font-medium text-indigo-700 shadow-sm backdrop-blur sm:text-sm"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75 motion-reduce:hidden" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            New: visual builder with live POS products
          </motion.p>

          <motion.h1
            id="hero-title"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.05 }}
            className="mt-6 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl lg:leading-[1.05]"
          >
            Build your online store visually.{" "}
            <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">
              Drag, drop, sell.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.12 }}
            className="mx-auto mt-5 max-w-xl text-base text-slate-600 sm:text-lg lg:mx-0"
          >
            Your products are already in your POS. Turn them into a beautiful storefront in minutes: pick a template,
            drag sections into place, choose a theme and take payments by card, OPay or WhatsApp. No code.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row lg:justify-start"
          >
            <Link
              href="/signup"
              className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3.5 text-base font-semibold text-white shadow-lg shadow-slate-900/20 transition hover:-translate-y-0.5 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 sm:w-auto motion-reduce:transform-none"
            >
              Start building free
              <ArrowRightIcon className="h-5 w-5 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
            <button
              type="button"
              onClick={onTryDemo}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-base font-semibold text-slate-800 transition hover:-translate-y-0.5 hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 sm:w-auto motion-reduce:transform-none"
            >
              <PlayCircleIcon className="h-5 w-5 text-indigo-600" aria-hidden />
              Try the demo
            </button>
          </motion.div>

          <motion.ul
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.35 }}
            className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-slate-600 lg:justify-start"
          >
            {["14-day free trial", "No card required", "Your POS stock, synced"].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5">
                <CheckBadgeIcon className="h-4 w-4 text-emerald-600" aria-hidden />
                {t}
              </li>
            ))}
          </motion.ul>
        </div>

        {/* Visual: a live-restyling storefront preview */}
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
          className="relative mx-auto w-full max-w-xl"
          aria-hidden
        >
          <div className="rounded-2xl border border-slate-200 bg-white/70 p-2 shadow-2xl shadow-indigo-900/10 backdrop-blur">
            <div className="flex items-center gap-1.5 px-2 pb-2 pt-1">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              <span className="ml-3 truncate rounded-md bg-slate-100 px-3 py-0.5 text-[11px] text-slate-500">
                adeandco.dfoldlab.co.uk
              </span>
            </div>
            <div
              className="space-y-3 rounded-xl p-3 transition-colors duration-700 sm:p-4"
              style={{ ...themeVars(theme), background: "var(--d-bg)" }}
            >
              <MiniStoreHeader />
              <MiniBlock type="hero" />
              <MiniBlock type="products" />
            </div>
          </div>

          {/* Floating chips */}
          <motion.div
            className="absolute -left-3 top-40 hidden rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg sm:block lg:-left-10"
            animate={reduce ? undefined : { y: [0, -6, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
            <p className="text-slate-500">Theme</p>
            <AnimatePresence mode="wait">
              <motion.p
                key={theme.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className="flex items-center gap-1.5 font-semibold text-slate-900"
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: theme.primary }} />
                {theme.label}
              </motion.p>
            </AnimatePresence>
          </motion.div>
          <motion.div
            className="absolute -bottom-5 -right-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg sm:-right-6"
            animate={reduce ? undefined : { y: [0, 6, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
          >
            <p className="font-semibold text-slate-900">Order #1042 paid</p>
            <p className="text-slate-500">£36.00 · Stripe · stock updated in POS</p>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};
