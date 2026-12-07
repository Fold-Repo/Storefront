"use client";

import { motion } from "framer-motion";
import type { ComponentType, SVGProps } from "react";
import {
  CursorArrowRaysIcon,
  ArrowPathIcon,
  SwatchIcon,
  Squares2X2Icon,
  SparklesIcon,
  CreditCardIcon,
  ChatBubbleLeftRightIcon,
  GlobeAltIcon,
} from "@heroicons/react/24/outline";
import { SectionHeading, staggerChild, staggerParent } from "./motion";

type Feature = {
  title: string;
  body: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  accent: string;
  wide?: boolean;
  visual?: "dnd" | "pos" | "pay";
};

const FEATURES: Feature[] = [
  {
    title: "Drag-and-drop builder",
    body: "Compose pages from ready-made sections: heroes, product grids, galleries, FAQs. What you see is exactly what customers get, on every screen size.",
    Icon: CursorArrowRaysIcon,
    accent: "from-indigo-500 to-violet-500",
    wide: true,
    visual: "dnd",
  },
  {
    title: "Live products from your POS",
    body: "Prices, photos and stock come straight from your point of sale. Sell in-store or online and inventory stays in sync.",
    Icon: ArrowPathIcon,
    accent: "from-emerald-500 to-teal-500",
    visual: "pos",
  },
  {
    title: "Theme engine",
    body: "Start from Classic, Midnight, Sunset, Forest or Minimal, then tune colours, fonts and corners. One change restyles the whole store.",
    Icon: SwatchIcon,
    accent: "from-orange-500 to-rose-500",
  },
  {
    title: "Templates for every niche",
    body: "Fashion, food, beauty, electronics: complete store templates you can launch as-is or remix section by section.",
    Icon: Squares2X2Icon,
    accent: "from-sky-500 to-indigo-500",
  },
  {
    title: "AI site generation",
    body: "Describe your business and get a full first draft with pages, copy and a matching theme in about a minute. Then edit anything.",
    Icon: SparklesIcon,
    accent: "from-fuchsia-500 to-purple-500",
  },
  {
    title: "Checkout and payments",
    body: "Cart, checkout and order tracking built in. Accept cards with Stripe and local payments with OPay. Orders land in your POS.",
    Icon: CreditCardIcon,
    accent: "from-slate-700 to-slate-900",
    wide: true,
    visual: "pay",
  },
  {
    title: "WhatsApp commerce",
    body: "Let customers order over WhatsApp and share products in one tap. Order confirmations go out automatically.",
    Icon: ChatBubbleLeftRightIcon,
    accent: "from-green-500 to-emerald-600",
    wide: true,
  },
  {
    title: "Custom domains",
    body: "Launch on a free subdomain, then connect your own domain with SSL included.",
    Icon: GlobeAltIcon,
    accent: "from-cyan-500 to-blue-500",
    wide: true,
  },
];

const FeatureVisual = ({ kind }: { kind: Feature["visual"] }) => {
  if (kind === "dnd") {
    return (
      <div aria-hidden className="relative mt-6 h-28 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="h-6 w-2/3 rounded-md bg-slate-200" />
        <div className="mt-2 grid grid-cols-3 gap-2">
          <div className="h-12 rounded-md bg-slate-200" />
          <div className="h-12 rounded-md bg-slate-200" />
          <div className="h-12 rounded-md bg-slate-200" />
        </div>
        <motion.div
          className="absolute left-1/3 top-3 flex h-9 w-36 items-center gap-2 rounded-lg border border-indigo-300 bg-white px-2 text-xs font-medium text-indigo-700 shadow-lg"
          animate={{ x: [0, 60, 60, 0], y: [0, 40, 40, 0], rotate: [0, 2, 2, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", times: [0, 0.4, 0.7, 1] }}
        >
          <span className="h-4 w-4 rounded bg-indigo-500" /> Product grid
        </motion.div>
      </div>
    );
  }
  if (kind === "pay") {
    return (
      <div aria-hidden className="mt-6 flex flex-wrap gap-2">
        {["Stripe", "OPay", "Apple Pay", "Google Pay", "Pay on delivery"].map((m) => (
          <span key={m} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700">
            {m}
          </span>
        ))}
      </div>
    );
  }
  if (kind === "pos") {
    return (
      <div aria-hidden className="mt-5 flex items-center gap-2 text-xs text-slate-600">
        <span className="rounded-md bg-slate-100 px-2 py-1 font-medium">POS</span>
        <motion.span
          className="h-px flex-1 bg-gradient-to-r from-emerald-400 via-emerald-200 to-emerald-400"
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
        <span className="rounded-md bg-emerald-50 px-2 py-1 font-medium text-emerald-700">Store</span>
      </div>
    );
  }
  return null;
};

export const Features = () => (
  <section id="features" className="scroll-mt-20 bg-white py-20 sm:py-28" aria-labelledby="features-title">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div id="features-title">
        <SectionHeading
          eyebrow="Everything in one place"
          title="A complete store, not just a website"
          description="Design, products, payments and orders work together, because your storefront is connected to the POS you already run your business on."
        />
      </div>

      <motion.ul
        variants={staggerParent}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-60px" }}
        className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {FEATURES.map(({ title, body, Icon, accent, wide, visual }) => (
          <motion.li
            key={title}
            variants={staggerChild}
            whileHover={{ y: -4 }}
            transition={{ type: "spring", stiffness: 300, damping: 24 }}
            className={`group relative flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-xl hover:shadow-slate-900/5 ${
              wide ? "sm:col-span-2" : ""
            }`}
          >
            <span className={`grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br ${accent} text-white shadow-md`}>
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <h3 className="mt-5 text-lg font-semibold text-slate-900">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{body}</p>
            <FeatureVisual kind={visual} />
          </motion.li>
        ))}
      </motion.ul>
    </div>
  </section>
);
