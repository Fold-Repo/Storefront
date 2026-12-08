"use client";

import { motion } from "framer-motion";
import { StarIcon } from "@heroicons/react/24/solid";
import { SectionHeading, staggerChild, staggerParent } from "./motion";

// TODO(marketing): placeholder quotes. Replace with real, attributed customer testimonials before launch.
const TESTIMONIALS = [
  {
    quote: "Our products were already in the POS, so the store took one evening. Online orders now show up next to in-store sales.",
    name: "Boutique owner",
    business: "Fashion · Lagos",
    initials: "BO",
    tone: "from-amber-400 to-rose-500",
  },
  {
    quote: "I switched themes three times before launch and never touched code. The drag-and-drop editor is honestly fun.",
    name: "Café manager",
    business: "Food & drink · Manchester",
    initials: "CM",
    tone: "from-emerald-400 to-teal-600",
  },
  {
    quote: "WhatsApp ordering plus OPay at checkout was exactly what our customers wanted. Stock stays right across both shops.",
    name: "Retail founder",
    business: "Beauty · Abuja",
    initials: "RF",
    tone: "from-indigo-400 to-fuchsia-500",
  },
];

export const Testimonials = () => (
  <section className="bg-slate-50 py-20 sm:py-28" aria-labelledby="testimonials-title">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div id="testimonials-title">
        <SectionHeading eyebrow="Loved by merchants" title="Built for shops that already sell" />
      </div>
      <motion.ul
        variants={staggerParent}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-60px" }}
        className="mt-14 grid gap-6 md:grid-cols-3"
      >
        {TESTIMONIALS.map((t) => (
          <motion.li
            key={t.initials}
            variants={staggerChild}
            className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="flex gap-0.5 text-amber-400" role="img" aria-label="5 out of 5 stars">
              {[0, 1, 2, 3, 4].map((i) => (
                <StarIcon key={i} className="h-4 w-4" aria-hidden />
              ))}
            </div>
            <blockquote className="mt-4 flex-1 text-[15px] leading-relaxed text-slate-700">&ldquo;{t.quote}&rdquo;</blockquote>
            <div className="mt-6 flex items-center gap-3">
              <span className={`grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br ${t.tone} text-sm font-bold text-white`} aria-hidden>
                {t.initials}
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">{t.name}</p>
                <p className="text-xs text-slate-500">{t.business}</p>
              </div>
            </div>
          </motion.li>
        ))}
      </motion.ul>
    </div>
  </section>
);
