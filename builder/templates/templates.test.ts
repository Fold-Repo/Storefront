import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { buildTemplate, suggestMapping } from "./apply";
import { TEMPLATES, findTemplate } from "./library";
import { NICHES, type TemplateContext } from "./types";

const EMPTY: TemplateContext = { storeName: "Test Shop", categories: [], productImages: [] };
const FASHION: TemplateContext = {
  storeName: "Ada's Closet",
  categories: [
    { slug: "bags-4", name: "Bags", image: "https://img.example/bags.jpg", productCount: 3 },
    { slug: "dresses-1", name: "Dresses", image: "https://img.example/dresses.jpg", productCount: 12 },
    { slug: "men-s-shirts-2", name: "Men's Shirts", image: null, productCount: 5 },
    { slug: "sale-9", name: "Sale", image: null, productCount: 0 },
  ],
  productImages: ["https://img.example/p1.jpg", "https://img.example/p2.jpg"],
};

describe("template library", () => {
  test("ids are unique, every niche has a template, home page comes first", () => {
    assert.equal(new Set(TEMPLATES.map(t => t.id)).size, TEMPLATES.length);
    for (const niche of NICHES) assert.ok(TEMPLATES.some(t => t.niche === niche.id), `no template for ${niche.id}`);
    for (const t of TEMPLATES) {
      assert.equal(t.pages[0].path, "/", `${t.id} must start with the home page`);
      assert.equal(new Set(t.pages.map(p => p.path)).size, t.pages.length, `${t.id} has duplicate paths`);
    }
  });

  test("every template passes the registry check with and without merchant data", () => {
    for (const template of TEMPLATES) {
      for (const ctx of [EMPTY, FASHION]) {
        const built = buildTemplate(template, ctx);
        assert.deepEqual(built.issues, [], `${template.id}: ${built.issues.join("; ")}`);
        const json = JSON.stringify(built);
        assert.ok(!json.includes("{{"), `${template.id} left a token unfilled`);
      }
    }
  });

  test("reviews are placeholders, never made-up customer quotes", () => {
    for (const template of TEMPLATES) {
      for (const page of template.pages) {
        for (const section of page.content.filter(c => c.type === "Testimonials")) {
          for (const item of section.props.items as { quote: string; name: string }[]) {
            assert.equal(item.name, "Customer name", `${template.id}: review "${item.quote}" looks real`);
          }
        }
      }
    }
  });

  test("menus stay within the backend's limits and only link to safe paths", () => {
    for (const template of TEMPLATES) {
      const { navigation } = buildTemplate(template, FASHION);
      assert.ok(navigation.header.length <= 12 && navigation.footer.length <= 8);
      for (const item of [...navigation.header, ...navigation.footer]) {
        assert.ok(item.href || item.children?.length, `${template.id}: "${item.label}" has no link`);
        for (const link of [item, ...(item.children ?? [])]) {
          if (link.href) assert.match(link.href, /^\/[^/]/);
          assert.ok(link.label.length > 0 && link.label.length <= 60);
        }
      }
    }
  });
});

describe("data mapping", () => {
  const atelier = findTemplate("fashion-atelier")!;

  test("suggests categories by name, then by product count, each used once", () => {
    const mapping = suggestMapping(atelier, FASHION.categories);
    assert.equal(mapping.women, "dresses-1");
    assert.equal(mapping.men, "men-s-shirts-2");
    assert.equal(mapping.accessories, "bags-4");
  });

  test("leaves slots empty when the store has no categories", () => {
    assert.deepEqual(suggestMapping(atelier, []), { women: "", men: "", accessories: "" });
  });

  test("does not suggest empty categories for unmatched slots", () => {
    const mapping = suggestMapping(findTemplate("general-essentials")!, [{ slug: "sale-9", name: "Sale", image: null, productCount: 0 }]);
    assert.deepEqual(mapping, { featured: "", second: "" });
  });

  test("fills store name, category and image tokens", () => {
    const built = buildTemplate(atelier, FASHION);
    const home = built.pages[0];
    assert.equal(home.title, "Ada's Closet");
    const hero = home.document.content.find(c => c.type === "Hero")!.props as Record<string, unknown>;
    assert.equal(hero.imageUrl, "https://img.example/p1.jpg");
    const story = home.document.content.find(c => c.type === "ImageWithText")!.props as Record<string, unknown>;
    assert.equal(story.eyebrow, "Dresses");
    assert.equal(story.ctaLabel, "Shop Dresses");
    assert.equal(story.ctaHref, "/products?category=dresses-1");
    assert.equal(story.imageUrl, "https://img.example/dresses.jpg");
    const menGrid = home.document.content.filter(c => c.type === "ProductGrid")[1].props as Record<string, unknown>;
    assert.equal(menGrid.source, "category");
    assert.equal(menGrid.category, "men-s-shirts-2");
    assert.equal(built.pages[1].title, "About Ada's Closet");
    assert.equal(built.theme.preset, "minimal");
  });

  test("an unmapped slot shows all products and drops its menu link", () => {
    const built = buildTemplate(atelier, FASHION, { women: "dresses-1", men: "", accessories: "" });
    const grid = built.pages[0].document.content.filter(c => c.type === "ProductGrid")[1].props as Record<string, unknown>;
    assert.equal(grid.source, "all");
    assert.equal(grid.title, "Men", "falls back to the slot label");
    assert.deepEqual(
      built.navigation.header.map(i => i.label),
      ["Shop all", "Dresses", "About"],
    );
  });

  test("a mapping to a category the store doesn't have is treated as unmapped", () => {
    const built = buildTemplate(atelier, FASHION, { women: "nope", men: "", accessories: "" });
    const story = built.pages[0].document.content.find(c => c.type === "ImageWithText")!.props as Record<string, unknown>;
    assert.equal(story.ctaHref, "/products");
  });
});
