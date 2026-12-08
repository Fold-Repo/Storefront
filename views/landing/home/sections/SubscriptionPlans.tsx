"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CheckIcon } from "@heroicons/react/24/outline";
import { getSubscriptionPlans, type SubscriptionPlan } from "@/services/subscription";
import { SectionHeading, staggerChild, staggerParent } from "./motion";

const CURRENCY_SYMBOL: Record<string, string> = { GBP: "£", USD: "$", EUR: "€", NGN: "₦" };

const isFeatured = (plan: SubscriptionPlan) => Boolean(plan.popular) || plan.name.toLowerCase() === "gold";

const intervalLabel = (interval?: string) => {
  if (!interval) return "month";
  return interval.replace(/ly$/, "");
};

/** Plans come from the backend (with built-in defaults when it is unavailable). */
export const SubscriptionPlans = () => {
  const [plans, setPlans] = useState<SubscriptionPlan[] | null>(null);

  useEffect(() => {
    let active = true;
    getSubscriptionPlans()
      .then((p) => active && setPlans(p))
      .catch(() => active && setPlans([]));
    return () => {
      active = false;
    };
  }, []);

  return (
    <section id="pricing" className="scroll-mt-20 bg-white py-20 sm:py-28" aria-labelledby="pricing-title">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div id="pricing-title">
          <SectionHeading
            eyebrow="Pricing"
            title="Simple plans that grow with you"
            description="Every plan includes the visual builder, themes, checkout and POS sync. Try any plan free for 14 days."
          />
        </div>

        {plans === null ? (
          <div className="mx-auto mt-14 grid max-w-5xl gap-6 md:grid-cols-3" aria-busy="true" aria-label="Loading plans">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-96 animate-pulse rounded-3xl bg-slate-100 motion-reduce:animate-none" />
            ))}
          </div>
        ) : (
          <motion.ul
            variants={staggerParent}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-60px" }}
            className="mx-auto mt-14 grid max-w-5xl items-stretch gap-6 md:grid-cols-3"
          >
            {plans.map((plan, index) => {
              const featured = isFeatured(plan);
              const symbol = CURRENCY_SYMBOL[plan.currency ?? "GBP"] ?? "";
              return (
                <motion.li
                  key={plan.id ?? index}
                  variants={staggerChild}
                  whileHover={{ y: -6 }}
                  className={`relative flex flex-col rounded-3xl p-7 ${
                    featured
                      ? "bg-slate-900 text-white shadow-2xl shadow-indigo-900/30 ring-1 ring-slate-900 md:-my-4 md:py-11"
                      : "border border-slate-200 bg-white text-slate-900 shadow-sm"
                  }`}
                >
                  {featured && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-500 to-fuchsia-500 px-3 py-1 text-xs font-semibold text-white shadow">
                      Most popular
                    </span>
                  )}
                  <h3 className="text-lg font-semibold">{plan.name}</h3>
                  {plan.description && <p className={`mt-1 text-sm ${featured ? "text-slate-300" : "text-slate-600"}`}>{plan.description}</p>}
                  <p className="mt-6 flex items-baseline gap-1">
                    <span className="text-4xl font-bold tracking-tight">
                      {symbol}
                      {plan.price}
                    </span>
                    <span className={`text-sm ${featured ? "text-slate-400" : "text-slate-500"}`}>/{intervalLabel(plan.interval)}</span>
                  </p>
                  <ul className="mt-6 flex-1 space-y-3 text-sm">
                    {(plan.features ?? []).map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <CheckIcon className={`mt-0.5 h-4 w-4 shrink-0 ${featured ? "text-indigo-300" : "text-indigo-600"}`} aria-hidden />
                        <span className={featured ? "text-slate-200" : "text-slate-700"}>{f}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/signup"
                    className={`mt-8 rounded-xl px-4 py-3 text-center text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
                      featured
                        ? "bg-white text-slate-900 hover:bg-indigo-50 focus-visible:ring-offset-slate-900"
                        : "bg-slate-900 text-white hover:bg-slate-800"
                    }`}
                  >
                    Start free trial
                    <span className="sr-only"> on the {plan.name} plan</span>
                  </Link>
                </motion.li>
              );
            })}
          </motion.ul>
        )}

        <p className="mt-10 text-center text-sm text-slate-500">14-day free trial on every plan. No credit card required. Cancel anytime.</p>
      </div>
    </section>
  );
};
