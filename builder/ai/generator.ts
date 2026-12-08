/**
 * AI store generator v2: a brief + the merchant's catalog -> theme tokens and
 * page JSON for the builder (never raw HTML).
 *
 * The model answers in a JSON schema derived from the component registry
 * (schema.ts). Its answer is turned into a store template and goes through
 * the same mapping and registry check as the built-in templates
 * (templates/apply.ts), so it can only produce known sections with valid
 * props. An unusable answer is retried once with the problems listed.
 */

import { buildTemplate, type BuiltTemplate } from "../templates/apply";
import { menus } from "../templates/library";
import { NICHES, type CategoryMapping, type NicheId, type StoreTemplate, type TemplateContext, type TemplateSection } from "../templates/types";
import type { MenuItem } from "../types";
import { AI_PAGES, AI_SECTION_TYPES, sectionSpec, storeOutputSchema, type AiPagePath } from "./schema";

export const STYLES = {
  minimal: "Minimal and elegant: lots of white space, few words, refined",
  bold: "Bold and vibrant: high contrast, punchy short headlines",
  warm: "Warm and friendly: inviting, conversational, approachable",
  modern: "Clean and modern: crisp, confident, practical",
  luxury: "Luxurious: premium, understated, editorial",
} as const;
export type StyleId = keyof typeof STYLES;

export interface StoreBrief {
  niche: NicheId;
  /** What the store sells and who for, in the merchant's words. */
  description: string;
  style: StyleId;
  /** Brand colour (hex); the model picks one when absent. */
  primaryColor?: string;
  pages: AiPagePath[];
}

const HEX = /^#(?:[0-9a-f]{3}){1,2}$/i;

/** Checks a brief from the browser; returns an error message or the clean brief. */
export function parseBrief(input: unknown): StoreBrief | string {
  const b = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  if (!NICHES.some(n => n.id === b.niche)) return "Choose what kind of store this is";
  const description = typeof b.description === "string" ? b.description.trim() : "";
  if (description.length < 10) return "Describe your store in a sentence or two";
  if (description.length > 1000) return "Keep the description under 1000 characters";
  if (typeof b.style !== "string" || !(b.style in STYLES)) return "Choose a style";
  if (b.primaryColor !== undefined && b.primaryColor !== "" && !(typeof b.primaryColor === "string" && HEX.test(b.primaryColor))) {
    return "Brand colour must be a hex colour like #1d4ed8";
  }
  const pages = Array.isArray(b.pages) ? AI_PAGES.filter(p => (b.pages as unknown[]).includes(p)) : [];
  if (!pages.length) return "Choose at least one page";
  return {
    niche: b.niche as NicheId,
    description,
    style: b.style as StyleId,
    ...(b.primaryColor ? { primaryColor: b.primaryColor as string } : {}),
    pages,
  };
}

const RULES = `You design online stores for small businesses using a fixed library of page sections.
You answer with JSON only, in the given schema. You never write HTML, CSS or scripts.

Rules:
- Use only the section types in the schema. A home page has 5 to 9 sections; About and FAQ pages have 2 to 4.
- Write all copy in British English, specific to this store. Short, clear headlines; no filler.
- Do not invent facts: no prices, currencies, discounts, delivery times, awards, years in business or guarantees the brief does not state.
- Testimonials: never invent customer reviews. If you use the Testimonials section, every item must be a placeholder: quote "Replace this with a real review from one of your customers.", name "Customer name", detail "City or product".
- Links are store paths: "/products" (all products), "/products?category=<slug>" (a category from the list), "/about", "/faq", "/account". Use only pages that exist.
- Images: you cannot provide image URLs. For an image field use exactly one of: "{{productImage:N}}" (N from 0 to the number of product images minus 1), "{{categoryImage:<slug>}}" for a listed category that has an image, or "" for no image.
- Product grids: source "all" or "category" (category = a slug from the list). Leave "picked" empty. Category grids show all categories by themselves.
- You may write the store's name as {{storeName}}.
- FAQ answers must be general and safe (how to order, track an order, contact the store); do not state policies the brief doesn't give, or say "contact us" instead.
- Each section's "props" is a JSON object (written as a string) with exactly the props listed for its type below.

Sections and their props:
`;

let system: string | null = null;
/** The rules plus the section list, built once from the registry. */
const systemPrompt = () => (system ??= RULES + sectionSpec());

function userPrompt(brief: StoreBrief, ctx: TemplateContext): string {
  const categories = ctx.categories.length
    ? ctx.categories.map(c => `- ${c.name} (slug "${c.slug}", ${c.productCount ?? "?"} products${c.image ? ", has image" : ""})`).join("\n")
    : "(none yet: use product grids with source \"all\" and no category grid)";
  return `Store name: ${ctx.storeName}
Type of store: ${NICHES.find(n => n.id === brief.niche)?.label}
What the merchant says about the store: """${brief.description}"""
Style: ${STYLES[brief.style]}
${brief.primaryColor ? `Brand colour: ${brief.primaryColor} (use it as theme.primaryColor)` : "Brand colour: choose one that suits the store"}
Pages to write: ${brief.pages.join(", ")}
Product images available: ${ctx.productImages.length}
Categories:
${categories}`;
}

/** One model call: the request and the model's text answer. Injected so tests need no network. */
export type CompleteFn = (request: {
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
  schema: Record<string, unknown>;
}) => Promise<{ stopReason: string | null; text: string }>;

interface AiOutput {
  theme?: Record<string, unknown>;
  pages?: { path?: unknown; title?: unknown; description?: unknown; sections?: unknown }[];
}

/** Section props arrive as a JSON string (see schema.ts); objects are accepted too. */
function parseProps(value: unknown, where: string, problems: string[]): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return { ...(value as Record<string, unknown>) };
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch {
      /* reported below */
    }
  }
  problems.push(`${where}: props are not a JSON object.`);
  return {};
}

/** Turns the model's answer into a store template over the merchant's own categories. */
const PLACEHOLDER_REVIEW = { quote: "Replace this with a real review from one of your customers.", name: "Customer name", detail: "City or product" };

export function outputToTemplate(
  output: AiOutput,
  brief: StoreBrief,
  ctx: TemplateContext,
): { template: StoreTemplate; mapping: CategoryMapping; problems: string[] } {
  const problems: string[] = [];
  const slugs = new Set(ctx.categories.map(c => c.slug));
  const seen = new Set<string>();
  const pages = (Array.isArray(output.pages) ? output.pages : [])
    .filter(p => typeof p?.path === "string" && brief.pages.includes(p.path as AiPagePath) && !seen.has(p.path as string) && seen.add(p.path as string))
    .map(p => ({
      path: p.path as string,
      title: typeof p.title === "string" && p.title.trim() ? p.title : "{{storeName}}",
      ...(typeof p.description === "string" ? { description: p.description } : {}),
      content: (Array.isArray(p.sections) ? p.sections : [])
        .filter((s): s is TemplateSection => Boolean(s) && typeof s === "object" && typeof (s as TemplateSection).type === "string")
        .map((s, i) => {
          const props = parseProps(s.props, `${String(p.path)} section ${i + 1} (${s.type})`, problems);
          // A grid pointing at a category the store doesn't have would show nothing.
          if (s.type === "ProductGrid") {
            if (props.source === "category" && !slugs.has(String(props.category))) props.source = "all";
            if (props.source === "selected") props.source = "all";
            props.picked = [];
          }
          // Never ship made-up reviews, whatever the model wrote: keep the section as placeholders to fill in.
          if (s.type === "Testimonials") {
            const count = Math.min(Math.max(Array.isArray(props.items) ? props.items.length : 1, 1), 3);
            props.items = Array.from({ length: count }, () => ({ ...PLACEHOLDER_REVIEW }));
          }
          return { type: s.type, props };
        }),
    }))
    .sort((a, b) => AI_PAGES.indexOf(a.path as AiPagePath) - AI_PAGES.indexOf(b.path as AiPagePath));

  const theme = { ...(output.theme ?? {}) } as unknown as StoreTemplate["theme"];
  if (brief.primaryColor) theme.primaryColor = brief.primaryColor;

  // Menus: the store's biggest categories, and only pages that were written.
  const slots = [...ctx.categories]
    .sort((a, b) => (b.productCount ?? 0) - (a.productCount ?? 0))
    .map(c => ({ id: c.slug, label: c.name, keywords: [] }));
  const written = new Set(pages.map(p => p.path));
  const keep = (items: MenuItem[]): MenuItem[] =>
    items
      .filter(i => !i.href || !["/about", "/faq"].includes(i.href) || written.has(i.href))
      .map(i => (i.children ? { ...i, children: keep(i.children) } : i))
      .filter(i => i.href || i.children?.length);
  const nav = menus(slots);
  const navigation = { header: keep(nav.header), footer: keep(nav.footer) };

  return {
    template: { id: "ai", name: "AI design", niche: brief.niche, tagline: "", theme, categorySlots: slots, pages, navigation },
    mapping: Object.fromEntries(slots.map(s => [s.id, s.id])),
    problems,
  };
}

/** Problems serious enough to ask the model again. */
function problemsWith(built: BuiltTemplate, brief: StoreBrief): string[] {
  const problems: string[] = [];
  for (const path of brief.pages) {
    const page = built.pages.find(p => p.path === path);
    if (!page) problems.push(`The page ${path} is missing.`);
    else if (!page.document.content.length) problems.push(`The page ${path} has no sections.`);
  }
  problems.push(...built.issues.filter(i => i.includes("unknown section") || i.includes("not a section")));
  return problems;
}

export interface GenerateResult {
  built: BuiltTemplate;
  /** Model calls made (2 when the first answer was retried). */
  attempts: number;
}

export class GenerationError extends Error {}

export async function generateStore({ complete, brief, ctx }: { complete: CompleteFn; brief: StoreBrief; ctx: TemplateContext }): Promise<GenerateResult> {
  const schema = storeOutputSchema();
  const messages: { role: "user" | "assistant"; content: string }[] = [{ role: "user", content: userPrompt(brief, ctx) }];
  let last = "The design could not be generated.";

  for (let attempt = 1; attempt <= 2; attempt++) {
    const { stopReason, text } = await complete({ system: systemPrompt(), messages, schema });
    if (stopReason === "refusal") throw new GenerationError("The AI could not design this store. Try rewording the description.");

    let problems: string[];
    let built: BuiltTemplate | null = null;
    try {
      const output = JSON.parse(text) as AiOutput;
      const converted = outputToTemplate(output, brief, ctx);
      built = buildTemplate(converted.template, ctx, converted.mapping);
      problems = [...converted.problems, ...problemsWith(built, brief)];
    } catch {
      problems = [stopReason === "max_tokens" ? "The answer was cut off; keep the copy shorter." : "The answer was not valid JSON."];
    }
    if (built && !problems.length) return { built, attempts: attempt };
    last = problems.join(" ");
    messages.push({ role: "assistant", content: text || "{}" }, { role: "user", content: `That answer had problems: ${last} Answer again with the full JSON, fixing them.` });
  }
  throw new GenerationError(`The AI design was not usable (${last}). Please try again.`);
}

export { AI_PAGES, AI_SECTION_TYPES };
