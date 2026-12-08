/**
 * What the AI generator may write, derived from the builder's component
 * registry (builder/config.tsx), so it never drifts from the editor:
 * - `storeOutputSchema()` is the structured-output format of the request:
 *   theme tokens and pages whose sections name a registry type. Section props
 *   travel as a JSON string, because a schema spelling out every section's
 *   props compiles to a grammar the API rejects as too large.
 * - `sectionSpec()` describes each section's props for the prompt.
 * Every answer is then checked by builder/registry.ts (types, options, ranges,
 * safe links and images), which is the real gate.
 */

import type { Field, Fields } from "@puckeditor/core";
import { builderConfig } from "../config";
import { kindOf } from "../fieldKinds";
import { FONTS, RADII, THEME_PRESETS } from "../theme";

type Schema = Record<string, unknown>;

/** Pages the generator may write. */
export const AI_PAGES = ["/", "/about", "/faq"] as const;
export type AiPagePath = (typeof AI_PAGES)[number];

/** Sections the generator may use: every registry section except purely visual helpers. */
export const AI_SECTION_TYPES = Object.keys(builderConfig.components).filter(type => type !== "Spacer");

const object = (properties: Record<string, Schema>, description?: string): Schema => ({
  type: "object",
  ...(description ? { description } : {}),
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

const quote = (v: unknown) => JSON.stringify(v);

function describe(field: Field, indent: string): string {
  switch (field.type) {
    case "text":
      return "short text";
    case "textarea":
      return "longer text";
    case "number":
      return `number${field.min !== undefined ? ` ${field.min}` : ""}${field.max !== undefined ? `-${field.max}` : ""}`;
    case "select":
    case "radio": {
      const values = (field.options ?? []).map(o => o.value).filter(v => v !== undefined && v !== null);
      return values.length ? `one of ${values.map(quote).join(" | ")}` : "category slug from the list";
    }
    case "array":
      return `list (max ${field.max ?? 20}) of objects:\n${describeFields(field.arrayFields as Fields, `${indent}    `)}`;
    case "object":
      return `object:\n${describeFields(field.objectFields as Fields, `${indent}    `)}`;
    case "custom":
      switch (kindOf(field)) {
        case "image":
          return "image token or \"\"";
        case "link":
          return "store path";
        case "products":
          return "always []";
        default:
          return "text";
      }
    default:
      return "text";
  }
}

function describeFields(fields: Fields, indent: string): string {
  return Object.entries(fields)
    .map(([name, field]) => `${indent}- ${name}: ${describe(field as Field, indent)}`)
    .join("\n");
}

/** Plain-text description of every section the generator may use and its props. */
export function sectionSpec(): string {
  const components = builderConfig.components as Record<string, { label?: string; fields?: Fields }>;
  return AI_SECTION_TYPES.map(type => `${type} (${components[type].label ?? type}):\n${describeFields(components[type].fields ?? {}, "  ")}`).join("\n\n");
}

export function storeOutputSchema(): Schema {
  return object({
    theme: object(
      {
        preset: { enum: Object.keys(THEME_PRESETS) },
        primaryColor: { type: "string", description: "Brand colour as hex, e.g. #be185d" },
        font: { enum: Object.keys(FONTS) },
        radius: { enum: Object.keys(RADII) },
      },
      "Store-wide look",
    ),
    pages: {
      type: "array",
      items: object({
        path: { enum: [...AI_PAGES] },
        title: { type: "string", description: "Page title for search engines" },
        description: { type: "string", description: "Search description, one or two sentences" },
        sections: {
          type: "array",
          items: object({
            type: { enum: AI_SECTION_TYPES },
            props: { type: "string", description: "The section's props as a JSON object, following the section list" },
          }),
        },
      }),
    },
  });
}
