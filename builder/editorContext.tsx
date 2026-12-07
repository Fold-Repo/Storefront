"use client";

/**
 * Editor-only context for custom Puck fields (pickers need to know which
 * storefront they are editing). Puck passes `metadata` to resolveData but not
 * to field renderers, so the builder page provides it here as well.
 */

import { createContext, useContext, type ReactNode } from "react";

export interface BuilderEditorContextValue {
  storefrontId: number;
  /** Handle used by the public catalog API. */
  storefrontKey: string;
}

const BuilderEditorContext = createContext<BuilderEditorContextValue | null>(null);

export function BuilderEditorProvider({ value, children }: { value: BuilderEditorContextValue; children: ReactNode }) {
  return <BuilderEditorContext.Provider value={value}>{children}</BuilderEditorContext.Provider>;
}

export function useBuilderEditor(): BuilderEditorContextValue | null {
  return useContext(BuilderEditorContext);
}
