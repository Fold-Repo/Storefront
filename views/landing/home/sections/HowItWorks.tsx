"use client";

import { motion } from "framer-motion";
import { SparklesIcon } from "@heroicons/react/24/outline";
import { SectionHeading } from "./motion";

const STEPS = [
  { title: "Connect your POS", body: "Sign up and link your account. Your products, prices and stock are ready to use." },
  { title: "Start from a template or AI", body: "Pick a template for your niche, or describe your business and let AI draft the whole site." },
  { title: "Make it yours", body: "Drag sections into place, switch themes and edit text and images right on the page." },
  { title: "Publish and sell", body: "Go live on your subdomain or own domain. Take payments and manage orders from the POS." },
];

export const HowItWorks = ({ onOpenWizard }: { onOpenWizard: () => void }) => (
  <section id="how-it-works" className="relative scroll-mt-20 overflow-hidden bg-slate-950 py-20 text-white sm:py-28" aria-labelledby="how-title">
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute -left-40 top-0 h-96 w-96 rounded-full bg-indigo-600/30 blur-3xl" />
      <div className="absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-fuchsia-600/20 blur-3xl" />
    </div>
    <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div id="how-title">
        <SectionHeading dark eyebrow="How it works" title="From POS to online store in an afternoon" />
      </div>

      <ol className="relative mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <motion.span
          aria-hidden
          className="absolute left-0 right-0 top-6 hidden h-px origin-left bg-gradient-to-r from-indigo-500 via-violet-400 to-fuchsia-500 lg:block"
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 1.2, ease: "easeInOut" }}
        />
        {STEPS.map((s, i) => (
          <motion.li
            key={s.title}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.5, delay: 0.15 * i }}
            className="relative"
          >
            <span className="relative z-10 grid h-12 w-12 place-items-center rounded-2xl bg-white text-lg font-bold text-slate-900 shadow-lg shadow-indigo-500/20">
              {i + 1}
            </span>
            <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{s.body}</p>
          </motion.li>
        ))}
      </ol>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
        className="mt-16 flex flex-col items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 p-6 text-center backdrop-blur sm:flex-row sm:text-left"
      >
        <div>
          <p className="font-semibold">Want a head start?</p>
          <p className="text-sm text-slate-300">Answer a few questions and AI drafts your pages, copy and theme for you.</p>
        </div>
        <button
          type="button"
          onClick={onOpenWizard}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition hover:-translate-y-0.5 hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 motion-reduce:transform-none"
        >
          <SparklesIcon className="h-4 w-4 text-indigo-600" aria-hidden />
          Generate my store with AI
        </button>
      </motion.div>
    </div>
  </section>
);
