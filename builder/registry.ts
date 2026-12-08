/**
 * Validates page documents against the builder's component registry (the Puck
 * config in builder/config.tsx). Store templates and AI-generated pages go
 * through this before they are saved, so only known sections with props the
 * editor understands ever reach a draft:
 * - unknown section types and unknown props are dropped;
 * - a prop with a wrong type or a value outside its options falls back to the
 *   section's default (or is left out);
 * - text is length-capped, numbers clamped, arrays cut to their max;
 * - images and links must be safe URLs;
 * - every section gets a unique id.
 * Nothing is thrown: what was changed is reported in `issues`.
 */

import type { Field, Fields } from "@puckeditor/core";
import { builderConfig } from "./config";
import { kindOf } from "./fieldKinds";
import { safeHref } from "./components/safeHref";
import { THEME_PRESETS, FONTS, RADII } from "./theme";
import type { FontId, PageDocument, RadiusId, RootProps, ThemePresetId, ThemeSettings } from "./types";

export const MAX_SECTIONS = 40;
const MAX_TEXT = 300;
const MAX_TEXTAREA = 5000;
const MAX_URL = 2048;
const HEX = /^#(?:[0-9a-f]{3}){1,2}$/i;

export type SectionType = keyof typeof builderConfig.components;
export const SECTION_TYPES = Object.keys(builderConfig.components) as SectionType[];

export interface SanitizeResult<T> {
  value: T;
  issues: string[];
}

type Props = Record<string, unknown>;
const isObject = (v: unknown): v is Props => Boolean(v) && typeof v === "object" && !Array.isArray(v);

/** An image URL a section may render: https, site-relative, or nothing. */
export function safeImageUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!v) return "";
  if (v.length > MAX_URL) return null;
  if (v.startsWith("/") && !v.startsWith("//")) return v;
  try {
    const url = new URL(v);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

const OMIT = Symbol("omit");

/** Checks one value against its field; returns OMIT when the value is unusable. */
function sanitizeValue(field: Field, value: unknown, path: string, issues: string[]): unknown {
  const bad = (why: string) => {
    issues.push(`${path}: ${why}`);
    return OMIT;
  };
  switch (field.type) {
    case "text":
    case "textarea": {
      if (typeof value === "number") value = String(value);
      if (typeof value !== "string") return bad("expected text");
      const max = field.type === "text" ? MAX_TEXT : MAX_TEXTAREA;
      if (value.length > max) {
        issues.push(`${path}: text cut to ${max} characters`);
        return value.slice(0, max);
      }
      return value;
    }
    case "number": {
      const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
      if (typeof n !== "number" || !Number.isFinite(n)) return bad("expected a number");
      const min = field.min ?? -Infinity;
      const max = field.max ?? Infinity;
      return Math.min(Math.max(n, min), max);
    }
    case "select":
    case "radio": {
      const options = field.options ?? [];
      // Options filled at edit time (e.g. the merchant's categories) are empty here: accept any short text.
      if (!options.length) return typeof value === "string" && value.length <= MAX_TEXT ? value : bad("expected text");
      if (options.some(o => o.value === value)) return value;
      return bad(`"${String(value)}" is not one of the options`);
    }
    case "array": {
      if (!Array.isArray(value)) return bad("expected a list");
      const max = field.max ?? 50;
      if (value.length > max) issues.push(`${path}: list cut to ${max} items`);
      return value
        .slice(0, max)
        .filter(item => isObject(item))
        .map((item, i) => sanitizeProps(field.arrayFields as Fields, item as Props, (field.defaultItemProps ?? {}) as Props, `${path}[${i}]`, issues));
    }
    case "object": {
      if (!isObject(value)) return bad("expected an object");
      return sanitizeProps(field.objectFields as Fields, value, {}, path, issues);
    }
    case "custom": {
      switch (kindOf(field)) {
        case "image": {
          const url = safeImageUrl(value);
          return url === null ? bad("image must be an https URL") : url;
        }
        case "link": {
          if (typeof value !== "string") return bad("expected a link");
          const v = value.trim().slice(0, MAX_URL);
          if (!v) return "";
          return safeHref(v) === "#" && v !== "#" ? bad("unsafe link") : v;
        }
        case "products": {
          if (!Array.isArray(value)) return bad("expected a list of products");
          return value
            .filter((p): p is Props => isObject(p) && typeof p.slug === "string" && p.slug.length > 0)
            .slice(0, 12)
            .map(p => ({ slug: String(p.slug).slice(0, 200), name: typeof p.name === "string" ? p.name.slice(0, MAX_TEXT) : "" }));
        }
        case "themePreset":
          return typeof value === "string" && value in THEME_PRESETS ? value : bad("unknown theme preset");
        case "color":
          return typeof value === "string" && HEX.test(value) ? value : bad("expected a hex colour");
        default:
          return bad("field has no validator");
      }
    }
    default:
      return bad(`unsupported field type ${field.type}`);
  }
}

function sanitizeProps(fields: Fields, props: Props, defaults: Props, path: string, issues: string[]): Props {
  const out: Props = {};
  for (const [name, field] of Object.entries(fields)) {
    const value = props[name];
    if (value === undefined || value === null) {
      if (defaults[name] !== undefined) out[name] = defaults[name];
      continue;
    }
    const clean = sanitizeValue(field as Field, value, `${path}.${name}`, issues);
    if (clean !== OMIT) out[name] = clean;
    else if (defaults[name] !== undefined) out[name] = defaults[name];
  }
  for (const name of Object.keys(props)) {
    if (name !== "id" && !(name in fields)) issues.push(`${path}.${name}: unknown prop removed`);
  }
  return out;
}

/** Store theme: a known preset plus optional colour, font and corner overrides. */
export function sanitizeTheme(theme: unknown): SanitizeResult<ThemeSettings> {
  const issues: string[] = [];
  if (!isObject(theme) || typeof theme.preset !== "string" || !(theme.preset in THEME_PRESETS)) {
    return { value: { preset: "classic" }, issues: ["theme: unknown preset, using Classic"] };
  }
  const out: ThemeSettings = { preset: theme.preset as ThemePresetId };
  if (theme.primaryColor !== undefined && theme.primaryColor !== null) {
    if (typeof theme.primaryColor === "string" && HEX.test(theme.primaryColor)) out.primaryColor = theme.primaryColor;
    else issues.push("theme.primaryColor: expected a hex colour");
  }
  if (theme.font !== undefined && theme.font !== null) {
    if (typeof theme.font === "string" && theme.font in FONTS) out.font = theme.font as FontId;
    else issues.push("theme.font: unknown font");
  }
  if (theme.radius !== undefined && theme.radius !== null) {
    if (typeof theme.radius === "string" && theme.radius in RADII) out.radius = theme.radius as RadiusId;
    else issues.push("theme.radius: unknown corner style");
  }
  return { value: out, issues };
}

let idCounter = 0;
function newId(type: string, used: Set<string>): string {
  let id: string;
  do {
    idCounter += 1;
    id = `${type}-${Date.now().toString(36)}${idCounter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  } while (used.has(id));
  return id;
}

/**
 * A page document checked against the registry. The theme is left out of the
 * result's root (it belongs to the store); check it with sanitizeTheme.
 */
export function sanitizePage(input: unknown): SanitizeResult<PageDocument> {
  const issues: string[] = [];
  const doc = isObject(input) ? input : {};
  if (!isObject(input)) issues.push("page: expected an object");

  const rootIn = isObject(doc.root) && isObject(doc.root.props) ? doc.root.props : isObject(doc.root) ? doc.root : {};
  const rootFields = { ...(builderConfig.root?.fields as Fields) };
  delete (rootFields as Record<string, unknown>).theme;
  const rootDefaults: Props = { ...(builderConfig.root?.defaultProps as Props) };
  delete rootDefaults.theme;
  const rootInput: Props = { ...rootIn };
  delete rootInput.theme;
  const rootProps = sanitizeProps(rootFields, rootInput, rootDefaults, "root", issues) as RootProps;

  const rawContent = Array.isArray(doc.content) ? doc.content : [];
  if (!Array.isArray(doc.content)) issues.push("content: expected a list of sections");
  if (rawContent.length > MAX_SECTIONS) issues.push(`content: cut to ${MAX_SECTIONS} sections`);

  const used = new Set<string>();
  const content: PageDocument["content"] = [];
  rawContent.slice(0, MAX_SECTIONS).forEach((item, index) => {
    const path = `content[${index}]`;
    if (!isObject(item) || typeof item.type !== "string") {
      issues.push(`${path}: not a section`);
      return;
    }
    const component = (builderConfig.components as Record<string, { fields?: Fields; defaultProps?: Props }>)[item.type];
    if (!component || !Object.prototype.hasOwnProperty.call(builderConfig.components, item.type)) {
      issues.push(`${path}: unknown section "${item.type}" removed`);
      return;
    }
    const props = isObject(item.props) ? item.props : {};
    const clean = sanitizeProps(component.fields ?? {}, props, component.defaultProps ?? {}, `${path}(${item.type})`, issues);
    let id = typeof props.id === "string" && /^[\w-]{1,100}$/.test(props.id) ? props.id : "";
    if (!id || used.has(id)) id = newId(item.type, used);
    used.add(id);
    content.push({ type: item.type, props: { ...clean, id } } as PageDocument["content"][number]);
  });

  return { value: { root: { props: rootProps }, content, zones: {} } as PageDocument, issues };
}
