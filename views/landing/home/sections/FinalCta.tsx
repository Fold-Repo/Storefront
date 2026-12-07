"use client";

import Link from "next/link";
import { ArrowRightIcon } from "@heroicons/react/24/outline";
import { Reveal } from "./motion";

export const FinalCta = ({ onTryDemo }: { onTryDemo: () => void }) => (
  <section className="bg-white px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
    <Reveal className="relative mx-auto max-w-5xl overflow-hidden rounded-[2rem] bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 px-6 py-14 text-center shadow-2xl shadow-indigo-600/30 sm:px-12 sm:py-20">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,.25),transparent_40%),radial-gradient(circle_at_80%_90%,rgba(255,255,255,.15),transparent_40%)]" />
      <h2 className="relative text-3xl font-bold tracking-tight text-white sm:text-5xl">Your store could be live today</h2>
      <p className="relative mx-auto mt-4 max-w-xl text-base text-indigo-100 sm:text-lg">
        Bring your POS products online with a store you designed yourself. Free for 14 days.
      </p>
      <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <Link
          href="/signup"
          className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 font-semibold text-slate-900 shadow-lg transition hover:-translate-y-0.5 hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-indigo-600 sm:w-auto motion-reduce:transform-none"
        >
          Start building free
          <ArrowRightIcon className="h-5 w-5 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
        <button
          type="button"
          onClick={onTryDemo}
          className="inline-flex w-full items-center justify-center rounded-xl border border-white/40 px-6 py-3.5 font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:w-auto"
        >
          Try the demo first
        </button>
      </div>
    </Reveal>
  </section>
);
