import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { builderConfig } from "../config";
import type { TemplateContext } from "../templates/types";
import { GenerationError, generateStore, parseBrief, type CompleteFn, type StoreBrief } from "./generator";
import { AI_SECTION_TYPES, sectionSpec, storeOutputSchema } from "./schema";

const ctx: TemplateContext = {
  storeName: "Bloom & Co",
  categories: [
    { slug: "candles-1", name: "Candles", image: "https://img.example/candles.jpg", productCount: 9 },
    { slug: "vases-2", name: "Vases", image: null, productCount: 4 },
  ],
  productImages: ["https://img.example/p0.jpg", "https://img.example/p1.jpg"],
};
const brief: StoreBrief = { niche: "home", description: "Hand-poured candles and ceramic vases made in Leeds.", style: "warm", pages: ["/", "/about"] };

/** The model sends each section's props as a JSON string. */
const encode = (answer: { theme: unknown; pages: { sections: { type: string; props: unknown }[] }[] }) =>
  JSON.stringify({ ...answer, pages: answer.pages.map(p => ({ ...p, sections: p.sections.map(s => ({ ...s, props: JSON.stringify(s.props) })) })) });

const goodAnswer = {
  theme: { preset: "sunset", primaryColor: "#b45309", font: "poppins", radius: "large" },
  pages: [
    {
      path: "/",
      title: "{{storeName}}",
      description: "Hand-poured candles and vases.",
      sections: [
        { type: "Hero", props: { variant: "split", eyebrow: "Made in Leeds", title: "Light up your home", subtitle: "Hand-poured candles.", ctaLabel: "Shop candles", ctaHref: "/products?category=candles-1", imageUrl: "{{productImage:0}}", imageAlt: "A candle" } },
        { type: "ProductGrid", props: { title: "Candles", source: "category", category: "candles-1", picked: [], layout: "grid", sort: "newest", limit: 8, columns: 4 } },
        { type: "ProductGrid", props: { title: "Lamps", source: "category", category: "lamps-9", picked: [], layout: "grid", sort: "newest", limit: 8, columns: 4 } },
        { type: "ImageWithText", props: { imageUrl: "{{categoryImage:candles-1}}", imageAlt: "", imagePosition: "left", eyebrow: "", heading: "Poured by hand", body: "Small batches.", ctaLabel: "About us", ctaHref: "/about", background: "surface" } },
        { type: "Testimonials", props: { title: "Reviews", style: "cards", items: [{ quote: "Best candles ever!", name: "Sarah K.", detail: "Verified buyer" }] } },
      ],
    },
    { path: "/about", title: "About", description: "", sections: [{ type: "RichText", props: { heading: "Our story", body: "We pour every candle by hand.", align: "center", width: "narrow" } }] },
    { path: "/admin", title: "x", description: "", sections: [{ type: "RichText", props: { heading: "x", body: "x", align: "left", width: "wide" } }] },
  ],
};

function fake(answers: (string | { stopReason: string; text: string })[]) {
  const calls: Parameters<CompleteFn>[0][] = [];
  const complete: CompleteFn = async request => {
    calls.push(JSON.parse(JSON.stringify(request)));
    const next = answers[calls.length - 1];
    return typeof next === "string" ? { stopReason: "end_turn", text: next } : next;
  };
  return { complete, calls };
}

describe("output schema", () => {
  test("is small and strict: section types from the registry, props as a JSON string", () => {
    const schema = storeOutputSchema() as { properties: { pages: { items: { properties: { sections: { items: { properties: { type: { enum: string[] }; props: { type: string } } } } } } } } };
    const section = schema.properties.pages.items.properties.sections.items.properties;
    assert.deepEqual(section.type.enum, AI_SECTION_TYPES);
    assert.equal(section.props.type, "string");
    assert.ok(!AI_SECTION_TYPES.includes("Spacer"));
    assert.ok(AI_SECTION_TYPES.every(t => t in builderConfig.components));
    const json = JSON.stringify(schema);
    assert.ok(json.length < 2000, "a large schema compiles to a grammar the API rejects");
    const walk = (node: unknown) => {
      if (!node || typeof node !== "object") return;
      const n = node as Record<string, unknown>;
      if (n.type === "object") {
        assert.equal(n.additionalProperties, false);
        assert.deepEqual((n.required as string[]).sort(), Object.keys(n.properties as object).sort());
      }
      Object.values(n).forEach(walk);
    };
    walk(schema);
  });

  test("the prompt's section list names every prop of every section", () => {
    const spec = sectionSpec();
    for (const type of AI_SECTION_TYPES) {
      assert.ok(spec.includes(`${type} (`), type);
      for (const name of Object.keys((builderConfig.components as Record<string, { fields?: object }>)[type].fields ?? {})) {
        assert.ok(spec.includes(`- ${name}:`), `${type}.${name}`);
      }
    }
    assert.match(spec, /variant: one of "centered" \| "split" \| "image-background"/);
  });
});

describe("parseBrief", () => {
  test("accepts a good brief and rejects bad ones", () => {
    assert.deepEqual(parseBrief({ ...brief, pages: ["/", "/about", "/admin"] }), brief);
    assert.equal(typeof parseBrief({ ...brief, niche: "weapons" }), "string");
    assert.equal(typeof parseBrief({ ...brief, description: "hi" }), "string");
    assert.equal(typeof parseBrief({ ...brief, primaryColor: "red" }), "string");
    assert.equal(typeof parseBrief({ ...brief, pages: [] }), "string");
    assert.equal(typeof parseBrief(null), "string");
  });
});

describe("generateStore", () => {
  test("turns a valid answer into checked pages over the merchant's data", async () => {
    const { complete, calls } = fake([encode(goodAnswer)]);
    const { built, attempts } = await generateStore({ complete, brief, ctx });
    assert.equal(attempts, 1);
    assert.equal(calls.length, 1);
    assert.ok(calls[0].messages[0].content.includes('slug "candles-1"'));

    assert.deepEqual(built.pages.map(p => p.path), ["/", "/about"], "pages not asked for are dropped");
    assert.deepEqual(built.theme, { preset: "sunset", primaryColor: "#b45309", font: "poppins", radius: "large" });
    const home = built.pages[0];
    assert.equal(home.title, "Bloom & Co");
    const props = home.document.content.map(c => c.props as Record<string, unknown>);
    assert.equal(props[0].imageUrl, "https://img.example/p0.jpg");
    assert.equal(props[1].category, "candles-1");
    assert.equal(props[2].source, "all", "unknown category falls back to all products");
    assert.equal(props[3].imageUrl, "https://img.example/candles.jpg");
    assert.deepEqual(props[4].items, [{ quote: "Replace this with a real review from one of your customers.", name: "Customer name", detail: "City or product" }]);
    assert.deepEqual(built.navigation.header.map(i => i.label), ["Shop all", "Candles", "Vases", "About"]);
    assert.ok(!JSON.stringify(built.navigation).includes("/faq"), "no link to a page that wasn't written");
  });

  test("uses the merchant's brand colour over the model's", async () => {
    const { complete } = fake([encode(goodAnswer)]);
    const { built } = await generateStore({ complete, brief: { ...brief, primaryColor: "#123456" }, ctx });
    assert.equal(built.theme.primaryColor, "#123456");
  });

  test("retries once with the problems, then succeeds", async () => {
    const bad = { theme: goodAnswer.theme, pages: [{ path: "/", title: "x", description: "", sections: [{ type: "CustomHtml", props: { html: "<script>" } }] }] };
    const { complete, calls } = fake([encode(bad), encode(goodAnswer)]);
    const { built, attempts } = await generateStore({ complete, brief, ctx });
    assert.equal(attempts, 2);
    assert.equal(calls[1].messages.length, 3);
    assert.match(calls[1].messages[2].content, /CustomHtml/);
    assert.match(calls[1].messages[2].content, /\/about is missing/);
    assert.ok(!JSON.stringify(built).includes("<script>"));
  });

  test("asks again when a section's props are not JSON", async () => {
    const broken = JSON.stringify({ theme: goodAnswer.theme, pages: [{ path: "/", title: "x", description: "", sections: [{ type: "Hero", props: "{not json" }] }, { path: "/about", title: "About", description: "", sections: [{ type: "RichText", props: "{}" }] }] });
    const { complete, calls } = fake([broken, encode(goodAnswer)]);
    const { attempts } = await generateStore({ complete, brief, ctx });
    assert.equal(attempts, 2);
    assert.match(calls[1].messages[2].content, /props are not a JSON object/);
  });

  test("gives up after two unusable answers", async () => {
    const { complete, calls } = fake(["not json", { stopReason: "max_tokens", text: '{"pages": [' }]);
    await assert.rejects(generateStore({ complete, brief, ctx }), GenerationError);
    assert.equal(calls.length, 2);
  });

  test("stops at a refusal without retrying", async () => {
    const { complete, calls } = fake([{ stopReason: "refusal", text: "" }]);
    await assert.rejects(generateStore({ complete, brief, ctx }), GenerationError);
    assert.equal(calls.length, 1);
  });
});
