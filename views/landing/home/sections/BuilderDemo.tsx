"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type Ref,
  type RefObject,
} from "react";
import { AnimatePresence, Reorder, motion, useDragControls, useReducedMotion, type DragControls } from "framer-motion";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckCircleIcon,
  ComputerDesktopIcon,
  DevicePhoneMobileIcon,
  PlusIcon,
  RocketLaunchIcon,
  SparklesIcon,
  TrashIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { MdDragIndicator } from "react-icons/md";
import {
  BLOCK_HINTS,
  BLOCK_LABELS,
  DEMO_THEMES,
  MiniBlock,
  MiniStoreHeader,
  themeById,
  themeVars,
  type DemoBlock,
  type DemoBlockType,
  type DemoThemeId,
} from "./demoData";
import { SectionHeading } from "./motion";

export interface BuilderDemoHandle {
  startTour: () => void;
}

type TourTarget = "sections" | "theme" | "publish";

const TOUR_STEPS: { target: TourTarget; title: string; body: string; placement: "side" | "below" }[] = [
  {
    target: "sections",
    title: "1. Pick a section",
    body: "Drag a section by its handle to reorder your page, or use the arrow buttons. Click a section to select it, or add a new block.",
    placement: "side",
  },
  {
    target: "theme",
    title: "2. Change the theme",
    body: "Pick a preset. Colours, fonts and corners update across every section at once.",
    placement: "side",
  },
  {
    target: "publish",
    title: "3. Publish",
    body: "Happy with it? Publish, and your store goes live at its own address with checkout ready.",
    placement: "below",
  },
];

const MAX_BLOCKS = 6;
const INITIAL_BLOCKS: DemoBlock[] = [
  { id: "b-hero", type: "hero" },
  { id: "b-products", type: "products" },
  { id: "b-text", type: "text" },
];

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1";

/* ------------------------------------------------------------------ */
/* Block controls (shared by outline list and canvas)                  */
/* ------------------------------------------------------------------ */

const BlockControls = ({
  label,
  index,
  count,
  controls,
  onMove,
  onRemove,
  tone = "light",
}: {
  label: string;
  index: number;
  count: number;
  controls: DragControls;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  tone?: "light" | "dark";
}) => {
  const btn =
    tone === "dark"
      ? `grid h-7 w-7 place-items-center rounded-md text-white/80 hover:bg-white/15 hover:text-white disabled:opacity-30 disabled:hover:bg-transparent ${focusRing}`
      : `grid h-6 w-6 place-items-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 disabled:hover:bg-transparent ${focusRing}`;

  const onGripKey = (e: ReactKeyboardEvent) => {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      onMove(-1);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      onMove(1);
    }
  };

  return (
    <>
      <button
        type="button"
        aria-label={`Drag to reorder ${label}. Arrow keys also move it.`}
        title="Drag to reorder"
        onPointerDown={(e: ReactPointerEvent) => controls.start(e)}
        onKeyDown={onGripKey}
        className={`${btn} cursor-grab touch-none active:cursor-grabbing`}
      >
        <MdDragIndicator className="h-4 w-4" aria-hidden />
      </button>
      <span className="sr-only">
        Position {index + 1} of {count}
      </span>
      <button type="button" aria-label={`Move ${label} up`} disabled={index === 0} onClick={() => onMove(-1)} className={btn}>
        <ArrowUpIcon className="h-3.5 w-3.5" aria-hidden />
      </button>
      <button type="button" aria-label={`Move ${label} down`} disabled={index === count - 1} onClick={() => onMove(1)} className={btn}>
        <ArrowDownIcon className="h-3.5 w-3.5" aria-hidden />
      </button>
      <button type="button" aria-label={`Remove ${label}`} disabled={count <= 1} onClick={onRemove} className={btn}>
        <TrashIcon className="h-3.5 w-3.5" aria-hidden />
      </button>
    </>
  );
};

interface BlockItemProps {
  block: DemoBlock;
  index: number;
  count: number;
  selected: boolean;
  onSelect: () => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  onDragEnd: () => void;
}

const OutlineItem = ({ block, index, count, selected, onSelect, onMove, onRemove, onDragEnd }: BlockItemProps) => {
  const controls = useDragControls();
  const label = BLOCK_LABELS[block.type];
  return (
    <Reorder.Item
      value={block}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDragEnd}
      layout="position"
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -8 }}
      whileDrag={{ scale: 1.03, boxShadow: "0 12px 30px -10px rgba(15,23,42,.35)" }}
      className={`relative flex items-center gap-0.5 rounded-xl border bg-white py-1 pl-1 pr-1 ${
        selected ? "border-indigo-400 ring-2 ring-indigo-100" : "border-slate-200"
      }`}
    >
      <BlockControls label={label} index={index} count={count} controls={controls} onMove={onMove} onRemove={onRemove} />
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className={`order-first min-w-0 flex-1 rounded-lg px-2 py-1 text-left ${focusRing}`}
      >
        <span className="block truncate text-sm font-medium text-slate-900">{label}</span>
        <span className="block truncate text-[11px] text-slate-500">{BLOCK_HINTS[block.type]}</span>
      </button>
    </Reorder.Item>
  );
};

const CanvasItem = ({
  block,
  index,
  count,
  selected,
  onSelect,
  onMove,
  onRemove,
  onDragEnd,
  compact,
}: BlockItemProps & { compact: boolean }) => {
  const controls = useDragControls();
  const label = BLOCK_LABELS[block.type];
  return (
    <Reorder.Item
      value={block}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDragEnd}
      layout="position"
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      whileDrag={{ scale: 1.02, zIndex: 20 }}
      className="relative"
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        aria-label={`Select ${label}`}
        className={`block w-full rounded-[calc(var(--d-radius)+4px)] p-1 text-left outline-offset-2 transition-[outline-color] ${
          selected ? "outline outline-2 outline-indigo-500" : "outline outline-1 outline-transparent hover:outline-indigo-300"
        } focus-visible:outline-2 focus-visible:outline-indigo-500`}
      >
        <MiniBlock type={block.type} compact={compact} />
      </button>
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="absolute -top-3.5 right-2 z-10 flex items-center gap-0.5 rounded-lg bg-indigo-600 py-0.5 pl-2 pr-0.5 text-white shadow-lg"
          >
            <span className="mr-1 text-[11px] font-semibold">{label}</span>
            <BlockControls tone="dark" label={label} index={index} count={count} controls={controls} onMove={onMove} onRemove={onRemove} />
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  );
};

/* ------------------------------------------------------------------ */
/* Guided tour coach mark                                              */
/* ------------------------------------------------------------------ */

interface CoachPos {
  top: number;
  left: number;
  width: number;
  spot: { top: number; left: number; width: number; height: number };
}

const TourCoach = ({
  stepIndex,
  containerRef,
  onNext,
  onBack,
  onSkip,
}: {
  stepIndex: number;
  containerRef: RefObject<HTMLDivElement | null>;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
}) => {
  const step = TOUR_STEPS[stepIndex];
  const tipRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<CoachPos | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const container = containerRef.current;
    const target = container?.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    if (!container || !target) return;

    const update = () => {
      const c = container.getBoundingClientRect();
      const t = target.getBoundingClientRect();
      const cw = c.width;
      const width = Math.min(320, cw - 24);
      const spot = { top: t.top - c.top, left: t.left - c.left, width: t.width, height: t.height };
      const wide = cw >= 900;
      let top: number;
      let left: number;
      if (wide && step.placement === "side" && spot.left + spot.width + 16 + width <= cw - 12) {
        left = spot.left + spot.width + 16;
        top = spot.top + 8;
      } else if (wide && step.placement === "side" && spot.left - 16 - width >= 12) {
        left = spot.left - 16 - width;
        top = spot.top + 8;
      } else {
        top = spot.top + spot.height + 14;
        left = Math.max(12, Math.min(spot.left + spot.width / 2 - width / 2, cw - width - 12));
        if (step.placement === "below") left = Math.max(12, Math.min(spot.left + spot.width - width, cw - width - 12));
        // Not enough room under the target inside the demo: show the card above it instead.
        const tipHeight = tipRef.current?.offsetHeight ?? 180;
        if (top + tipHeight > c.height - 8 && spot.top - tipHeight - 14 >= 0) top = spot.top - tipHeight - 14;
      }
      setPos({ top, left, width, spot });
    };

    const raf = requestAnimationFrame(update);
    const ro = new ResizeObserver(update);
    ro.observe(container);
    ro.observe(target);
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [containerRef, step.target, step.placement]);

  // Move keyboard focus to the coach mark on each step so it is announced and operable.
  useEffect(() => {
    tipRef.current?.focus({ preventScroll: true });
  }, [stepIndex]);

  // Keep the card on screen. Uses its final position (it animates there), and leaves room for the sticky nav.
  const posTop = pos?.top;
  const spotTop = pos?.spot.top;
  useEffect(() => {
    const container = containerRef.current;
    if (posTop === undefined || spotTop === undefined || !container) return;
    const tipHeight = tipRef.current?.offsetHeight ?? 180;
    const navOffset = 96;
    const base = container.getBoundingClientRect().top + window.scrollY;
    const absTop = base + posTop;
    // When the card sits below its target, keep the top of the target in view too.
    const rangeTop = base + (spotTop < posTop ? Math.max(spotTop - 8, posTop - 120) : posTop);
    const viewTop = window.scrollY + navOffset;
    const viewBottom = window.scrollY + window.innerHeight - 16;
    let next: number | null = null;
    if (rangeTop < viewTop) next = rangeTop - navOffset;
    else if (absTop + tipHeight > viewBottom) next = absTop + tipHeight - window.innerHeight + 16;
    if (next !== null) window.scrollTo({ top: Math.max(0, next), behavior: reduce ? "auto" : "smooth" });
  }, [posTop, spotTop, containerRef, reduce]);

  const last = stepIndex === TOUR_STEPS.length - 1;

  return (
    <>
      {pos && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute z-20 rounded-2xl ring-4 ring-indigo-500/70"
          initial={false}
          animate={{ top: pos.spot.top - 4, left: pos.spot.left - 4, width: pos.spot.width + 8, height: pos.spot.height + 8 }}
          transition={{ type: "spring", stiffness: 260, damping: 30 }}
        >
          <span className="absolute inset-0 animate-pulse rounded-2xl ring-8 ring-indigo-400/20 motion-reduce:animate-none" />
        </motion.div>
      )}
      <motion.div
        ref={tipRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby="demo-tour-title"
        aria-describedby="demo-tour-body"
        tabIndex={-1}
        className="absolute z-30 rounded-2xl bg-slate-900 p-4 text-white shadow-2xl shadow-slate-900/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        style={{ width: pos?.width ?? 300, visibility: pos ? "visible" : "hidden" }}
        initial={false}
        animate={pos ? { top: pos.top, left: pos.left, opacity: 1 } : { opacity: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 30 }}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-indigo-300">
            Guided tour · Step {stepIndex + 1} of {TOUR_STEPS.length}
          </p>
          <button
            type="button"
            onClick={onSkip}
            aria-label="Close tour"
            className="-mr-1 -mt-1 grid h-7 w-7 place-items-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            <XMarkIcon className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={stepIndex} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
            <h3 id="demo-tour-title" className="mt-1 text-lg font-bold">
              {step.title}
            </h3>
            <p id="demo-tour-body" className="mt-1 text-sm leading-relaxed text-slate-300">
              {step.body}
            </p>
          </motion.div>
        </AnimatePresence>
        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex gap-1.5" aria-hidden>
            {TOUR_STEPS.map((s, i) => (
              <span key={s.target} className={`h-1.5 rounded-full transition-all ${i === stepIndex ? "w-5 bg-indigo-400" : "w-1.5 bg-slate-600"}`} />
            ))}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onSkip}
              className="rounded-lg px-2.5 py-1.5 text-sm text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              Skip
            </button>
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={onBack}
                className="rounded-lg px-2.5 py-1.5 text-sm text-slate-200 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={onNext}
              className="rounded-lg bg-indigo-500 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {last ? "Finish" : "Next"}
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
};

/* ------------------------------------------------------------------ */
/* The demo                                                            */
/* ------------------------------------------------------------------ */

export const BuilderDemo = ({ ref }: { ref?: Ref<BuilderDemoHandle> }) => {
  const reduce = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const idCounter = useRef(0);
  const timers = useRef<number[]>([]);

  const [blocks, setBlocks] = useState<DemoBlock[]>(INITIAL_BLOCKS);
  const [selectedId, setSelectedId] = useState<string | null>("b-hero");
  const [themeId, setThemeId] = useState<DemoThemeId>("classic");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [publishState, setPublishState] = useState<"draft" | "publishing" | "live">("draft");
  const [dirty, setDirty] = useState(true);
  const [showLive, setShowLive] = useState(false);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [tourSeen, setTourSeen] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const theme = themeById(themeId);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  useEffect(() => {
    const t = timers.current;
    return () => t.forEach((id) => window.clearTimeout(id));
  }, []);

  const startTour = useCallback(() => {
    setShowLive(false);
    setTourStep(0);
    setTourSeen(true);
  }, []);

  useImperativeHandle(ref, () => ({ startTour }), [startTour]);

  const endTour = useCallback(() => setTourStep(null), []);

  // Esc closes the tour from anywhere on the page.
  useEffect(() => {
    if (tourStep === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTourStep(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tourStep]);

  /** When the visitor does what the current step asks, move the tour on. */
  const completeStep = (index: number) => {
    later(() => setTourStep((s) => (s === index ? index + 1 : s)), 650);
  };

  const edited = (message: string) => {
    setDirty(true);
    setAnnouncement(message);
  };

  const move = (id: string, dir: -1 | 1) => {
    const i = blocks.findIndex((b) => b.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= blocks.length) return;
    const next = [...blocks];
    [next[i], next[j]] = [next[j], next[i]];
    setBlocks(next);
    setSelectedId(id);
    edited(`Moved ${BLOCK_LABELS[blocks[i].type]} to position ${j + 1} of ${blocks.length}`);
    completeStep(0);
  };

  const remove = (id: string) => {
    if (blocks.length <= 1) return;
    const block = blocks.find((b) => b.id === id);
    setBlocks(blocks.filter((b) => b.id !== id));
    if (selectedId === id) setSelectedId(null);
    if (block) edited(`Removed ${BLOCK_LABELS[block.type]}`);
  };

  const add = (type: DemoBlockType) => {
    if (blocks.length >= MAX_BLOCKS) return;
    idCounter.current += 1;
    const block = { id: `b-${type}-${idCounter.current}`, type };
    setBlocks([...blocks, block]);
    setSelectedId(block.id);
    edited(`Added ${BLOCK_LABELS[type]} at the bottom of the page`);
    completeStep(0);
  };

  const select = (id: string) => {
    setSelectedId(id);
    completeStep(0);
  };

  const dragEnded = () => {
    edited("Section order updated");
    completeStep(0);
  };

  const chooseTheme = (id: DemoThemeId) => {
    setThemeId(id);
    edited(`Theme changed to ${themeById(id).label}`);
    completeStep(1);
  };

  const publish = () => {
    if (publishState === "publishing") return;
    setPublishState("publishing");
    setAnnouncement("Publishing your store");
    if (tourStep !== null) setTourStep(null);
    later(
      () => {
        setPublishState("live");
        setDirty(false);
        setShowLive(true);
        setAnnouncement("Your demo store is live");
      },
      reduce ? 200 : 1100,
    );
  };

  const reset = () => {
    setBlocks(INITIAL_BLOCKS);
    setSelectedId("b-hero");
    setThemeId("classic");
    setPublishState("draft");
    setDirty(true);
    setShowLive(false);
    setAnnouncement("Demo reset");
  };

  const compact = device === "mobile";
  const publishLabel =
    publishState === "publishing" ? "Publishing…" : publishState === "live" && !dirty ? "Published" : publishState === "live" ? "Publish changes" : "Publish";

  return (
    <section id="demo" className="relative scroll-mt-20 bg-slate-50 py-20 sm:py-24" aria-labelledby="demo-title">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div id="demo-title">
          <SectionHeading
            eyebrow="Interactive demo"
            title="Try the builder right here"
            description="This is a mini version of the real editor. Rearrange sections, switch themes, then publish. Nothing to install, no account needed."
          />
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={startTour}
            className={`inline-flex items-center gap-2 rounded-full bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-500 ${focusRing} focus-visible:ring-offset-2`}
          >
            <SparklesIcon className="h-4 w-4" aria-hidden />
            {tourSeen ? "Replay the guided tour" : "Start the 30-second tour"}
          </button>
          <button
            type="button"
            onClick={reset}
            className={`rounded-full px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 ${focusRing}`}
          >
            Reset demo
          </button>
        </div>

        <motion.div
          ref={containerRef}
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative mt-8 rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/10"
        >
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2.5 sm:px-4">
            <div className="flex items-center gap-1.5" aria-hidden>
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            </div>
            <p className="ml-2 hidden text-sm font-medium text-slate-700 sm:block">
              Ade &amp; Co. <span className="text-slate-400">/</span> Home
            </p>
            <span
              className={`ml-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                publishState === "live" && !dirty ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
              }`}
            >
              {publishState === "live" && !dirty ? "Live" : "Draft"}
            </span>

            <div className="ml-auto flex items-center gap-2">
              <div role="radiogroup" aria-label="Preview device" className="flex rounded-lg bg-slate-100 p-0.5">
                {(
                  [
                    ["desktop", ComputerDesktopIcon, "Desktop preview"],
                    ["mobile", DevicePhoneMobileIcon, "Mobile preview"],
                  ] as const
                ).map(([value, Icon, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={device === value}
                    aria-label={label}
                    onClick={() => setDevice(value)}
                    className={`grid h-8 w-8 place-items-center rounded-md transition ${
                      device === value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                    } ${focusRing}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                  </button>
                ))}
              </div>
              <motion.button
                type="button"
                data-tour="publish"
                onClick={publish}
                disabled={publishState === "publishing"}
                whileTap={{ scale: 0.96 }}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold text-white shadow-sm transition ${
                  publishState === "live" && !dirty ? "bg-emerald-600 hover:bg-emerald-500" : "bg-slate-900 hover:bg-slate-800"
                } disabled:cursor-wait disabled:opacity-80 ${focusRing} focus-visible:ring-offset-2`}
              >
                {publishState === "publishing" ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none" aria-hidden />
                ) : publishState === "live" && !dirty ? (
                  <CheckCircleIcon className="h-4 w-4" aria-hidden />
                ) : (
                  <RocketLaunchIcon className="h-4 w-4" aria-hidden />
                )}
                {publishLabel}
              </motion.button>
            </div>
          </div>

          <div className="grid lg:grid-cols-[300px_minmax(0,1fr)_220px]">
            {/* Sections panel */}
            <div className="order-2 border-t border-slate-200 p-3 lg:order-none lg:border-r lg:border-t-0" data-tour="sections">
              <h3 className="px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">Page sections</h3>
              <Reorder.Group axis="y" values={blocks} onReorder={setBlocks} className="mt-2 space-y-2" aria-label="Page sections, in order">
                <AnimatePresence initial={false}>
                  {blocks.map((b, i) => (
                    <OutlineItem
                      key={b.id}
                      block={b}
                      index={i}
                      count={blocks.length}
                      selected={selectedId === b.id}
                      onSelect={() => select(b.id)}
                      onMove={(d) => move(b.id, d)}
                      onRemove={() => remove(b.id)}
                      onDragEnd={dragEnded}
                    />
                  ))}
                </AnimatePresence>
              </Reorder.Group>

              <h3 className="mt-5 px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">Add a block</h3>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(Object.keys(BLOCK_LABELS) as DemoBlockType[]).map((type) => (
                  <motion.button
                    key={type}
                    type="button"
                    onClick={() => add(type)}
                    disabled={blocks.length >= MAX_BLOCKS}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    className={`flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-2 py-2 text-left text-xs font-medium text-slate-700 hover:border-indigo-400 hover:bg-indigo-50/60 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`}
                  >
                    <PlusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    <span className="sr-only">Add</span>
                    {BLOCK_LABELS[type]}
                  </motion.button>
                ))}
              </div>
              {blocks.length >= MAX_BLOCKS && <p className="mt-2 px-1 text-[11px] text-slate-500">The demo holds up to {MAX_BLOCKS} sections.</p>}
            </div>

            {/* Canvas */}
            <div className="order-1 bg-[radial-gradient(#e2e8f0_1px,transparent_1px)] bg-[size:16px_16px] p-3 sm:p-6 lg:order-none">
              <motion.div
                layout
                transition={{ type: "spring", stiffness: 200, damping: 28 }}
                className={`relative mx-auto overflow-hidden border border-slate-200 shadow-lg ${compact ? "max-w-[340px] rounded-[28px]" : "max-w-3xl rounded-xl"}`}
                style={themeVars(theme)}
              >
                <div className="min-h-[360px] space-y-4 p-3 transition-colors duration-500 sm:p-4" style={{ background: "var(--d-bg)" }}>
                  <MiniStoreHeader />
                  <Reorder.Group axis="y" values={blocks} onReorder={setBlocks} className="space-y-4" aria-label="Store preview">
                    <AnimatePresence initial={false}>
                      {blocks.map((b, i) => (
                        <CanvasItem
                          key={b.id}
                          block={b}
                          index={i}
                          count={blocks.length}
                          selected={selectedId === b.id}
                          onSelect={() => select(b.id)}
                          onMove={(d) => move(b.id, d)}
                          onRemove={() => remove(b.id)}
                          onDragEnd={dragEnded}
                          compact={compact}
                        />
                      ))}
                    </AnimatePresence>
                  </Reorder.Group>
                  <p className="pt-2 text-center text-[10px]" style={{ color: "var(--d-muted)" }}>
                    © Ade &amp; Co. · Secure checkout
                  </p>
                </div>

                <AnimatePresence>
                  {showLive && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="absolute inset-0 z-10 grid place-items-center bg-slate-900/60 p-4 backdrop-blur-sm"
                    >
                      <motion.div
                        role="status"
                        initial={{ scale: 0.9, y: 10 }}
                        animate={{ scale: 1, y: 0 }}
                        exit={{ scale: 0.95, opacity: 0 }}
                        transition={{ type: "spring", stiffness: 260, damping: 22 }}
                        className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-2xl"
                        style={{ fontFamily: "ui-sans-serif, system-ui, sans-serif" }}
                      >
                        <motion.div
                          initial={{ scale: 0, rotate: -30 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ type: "spring", stiffness: 300, damping: 15, delay: 0.1 }}
                          className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-100"
                        >
                          <CheckCircleIcon className="h-7 w-7 text-emerald-600" aria-hidden />
                        </motion.div>
                        <p className="mt-3 text-lg font-bold text-slate-900">Your store is live!</p>
                        <p className="mt-1 text-sm text-slate-600">
                          In the real builder it would now be at <span className="font-medium text-slate-900">adeandco.storefonte.com</span>, with
                          checkout switched on.
                        </p>
                        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
                          <Link
                            href="/signup"
                            className={`rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 ${focusRing} focus-visible:ring-offset-2`}
                          >
                            Build mine for real
                          </Link>
                          <button
                            type="button"
                            onClick={() => setShowLive(false)}
                            className={`rounded-lg px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 ${focusRing}`}
                          >
                            Keep editing
                          </button>
                        </div>
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </div>

            {/* Theme panel */}
            <div className="order-3 border-t border-slate-200 p-3 lg:order-none lg:border-l lg:border-t-0" data-tour="theme">
              <h3 id="demo-theme-label" className="px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Theme
              </h3>
              <div role="radiogroup" aria-labelledby="demo-theme-label" className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5 lg:grid-cols-1">
                {DEMO_THEMES.map((t) => {
                  const active = t.id === themeId;
                  return (
                    <label
                      key={t.id}
                      className={`relative flex cursor-pointer items-center gap-2.5 rounded-xl border p-2 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-500 ${
                        active ? "border-indigo-400 bg-indigo-50/60" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="demo-theme"
                        value={t.id}
                        checked={active}
                        onChange={() => chooseTheme(t.id)}
                        className="sr-only"
                      />
                      <span
                        aria-hidden
                        className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden border"
                        style={{ background: t.background, borderColor: t.border, borderRadius: t.radius === "0px" ? "4px" : "10px" }}
                      >
                        <span className="h-4 w-4 rounded-full" style={{ background: t.primary }} />
                        <span className="absolute bottom-0 left-0 h-2 w-full" style={{ background: t.surface }} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-slate-900" style={{ fontFamily: t.font }}>
                          {t.label}
                        </span>
                      </span>
                      {active && (
                        <motion.span layoutId="theme-check" className="ml-auto text-indigo-600">
                          <CheckCircleIcon className="h-5 w-5" aria-hidden />
                        </motion.span>
                      )}
                    </label>
                  );
                })}
              </div>
              <p className="mt-4 hidden rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600 lg:block">
                In the full builder you can also fine-tune colours, fonts, corner radius and button styles, or let AI pick a theme from your logo.
              </p>
            </div>
          </div>

          {tourStep !== null && (
            <TourCoach
              key="tour"
              stepIndex={tourStep}
              containerRef={containerRef}
              onNext={() => (tourStep >= TOUR_STEPS.length - 1 ? endTour() : setTourStep(tourStep + 1))}
              onBack={() => setTourStep(Math.max(0, tourStep - 1))}
              onSkip={endTour}
            />
          )}
        </motion.div>

        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
        <p className="mt-4 text-center text-xs text-slate-500">Demo only: nothing here is saved or sent anywhere.</p>
      </div>
    </section>
  );
};
