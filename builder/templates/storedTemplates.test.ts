import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { buildTemplate } from "./apply";
import { templateFromStore } from "./fromStore";
import { fromStoredTemplate } from "./stored";
import type { StoredTemplate } from "../types";
import type { PageDocument } from "../types";

const doc = (content: { type: string; props: Record<string, unknown> }[]): PageDocument =>
  ({ root: { props: { title: "" } }, content, zones: {} }) as unknown as PageDocument;

const stored = (template: unknown, extra: Partial<StoredTemplate> = {}): StoredTemplate => ({
  id: 7,
  name: "Saved",
  niche: "food",
  tagline: "",
  shared: false,
  mine: true,
  status: "published",
  template,
  createdAt: "2026-12-08T10:00:00Z",
  ...extra,
});

describe("templates saved from a store", () => {
  const body = templateFromStore({
    storeName: "Bloom Bakery",
    theme: { preset: "classic" },
    navigation: {
      header: [{ label: "Bread", href: "/products?category=bread-3" }, { label: "About", href: "/about" }],
      footer: [],
    },
    categories: [
      { slug: "bread-3", name: "Bread" },
      { slug: "cakes-4", name: "Cakes" },
    ],
    pages: [
      { path: "/about", title: "About Bloom Bakery", document: doc([{ type: "RichText", props: { id: "RichText-1", heading: "Our story", body: "Bloom Bakery opened in 2019.", align: "left", width: "narrow" } }]) },
      {
        path: "/",
        title: null,
        document: doc([
          { type: "ProductGrid", props: { id: "ProductGrid-1", title: "Cakes", source: "category", category: "cakes-4", sort: "newest", limit: 4, columns: 4, layout: "grid", picked: [] } },
          { type: "ProductGrid", props: { id: "ProductGrid-2", title: "Picks", source: "picked", category: "", sort: "newest", limit: 4, columns: 4, layout: "grid", picked: [{ slug: "sourdough", name: "Sourdough" }] } },
        ]),
      },
    ],
  });

  test("turns categories into slots, the store name into a token, and drops picked products", () => {
    assert.deepEqual(body.pages.map(p => p.path), ["/", "/about"]);
    assert.deepEqual(body.categorySlots.map(s => [s.id, s.label]), [["cakes", "Cakes"], ["bread", "Bread"]]);
    const [cakes, picks] = body.pages[0].content;
    assert.equal(cakes.props.category, "{{category:cakes}}");
    assert.ok(!("id" in cakes.props));
    assert.equal(picks.props.source, "all");
    assert.deepEqual(picks.props.picked, []);
    assert.equal(body.pages[1].title, "About {{storeName}}");
    assert.equal(body.pages[1].content[0].props.body, "{{storeName}} opened in 2019.");
    assert.equal(body.navigation.header[0].href, "{{categoryLink:bread}}");
  });

  test("applies to another store, mapped to its own categories, with no registry issues", () => {
    const template = fromStoredTemplate(stored(body));
    assert.ok(template);
    const ctx = { storeName: "Crumbs", categories: [{ slug: "cakes-9", name: "Cakes", image: null }], productImages: [] };
    const built = buildTemplate(template, ctx);
    assert.deepEqual(built.issues, []);
    assert.equal(built.pages[0].document.content[0].props.category, "cakes-9");
    assert.equal(built.pages[1].title, "About Crumbs");
    // Bread has no match in this store, so its menu link is dropped.
    assert.deepEqual(built.navigation.header.map(i => i.label), ["About"]);
  });

  test("skips malformed rows and lets the registry drop unknown sections", () => {
    assert.equal(fromStoredTemplate(stored(null)), null);
    assert.equal(fromStoredTemplate(stored({ theme: { preset: "classic" }, pages: [{ path: "/about", title: "x", content: [] }] })), null);
    const odd = fromStoredTemplate(
      stored({ theme: { preset: "classic" }, pages: [{ path: "/", title: "Home", content: [{ type: "Marquee", props: {} }] }], navigation: {} }, { niche: "cars" }),
    );
    assert.ok(odd);
    assert.equal(odd.niche, "general");
    const built = buildTemplate(odd, { storeName: "X", categories: [], productImages: [] });
    assert.equal(built.pages[0].document.content.length, 0);
    assert.ok(built.issues.some(i => i.includes('unknown section "Marquee"')));
  });
});
