/**
 * Custom Puck fields carry no type information, so each one is tagged with the
 * kind of value it edits. The registry validator (builder/registry.ts) uses the
 * tag to check template and AI-generated pages against the same config the
 * editor uses.
 */

export type CustomFieldKind = "image" | "link" | "products" | "themePreset" | "color";

const kinds = new WeakMap<object, CustomFieldKind>();

export function withKind<T extends object>(field: T, kind: CustomFieldKind): T {
  kinds.set(field, kind);
  return field;
}

export function kindOf(field: object): CustomFieldKind | undefined {
  return kinds.get(field);
}
