import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { Fields } from "@puckeditor/core";
import { builderConfig } from "./config";
import { kindOf } from "./fieldKinds";
import { MAX_SECTIONS, sanitizePage, sanitizeTheme } from "./registry";

type AnyProps = Record<string, unknown>;
const props = (doc: ReturnType<typeof sanitizePage>["value"], i: number) => doc.content[i].props as AnyProps;

describe("component registry", () => {
  test("every custom field declares the kind of value it edits", () => {
    const missing: string[] = [];
    const walk = (fields: Fields, path: string) => {
      for (const [name, field] of Object.entries(fields)) {
        if (field.type === "custom" && !kindOf(field)) missing.push(`${path}.${name}`);
        if (field.type === "array") walk(field.arrayFields as Fields, `${path}.${name}[]`);
        if (field.type === "object") walk(field.objectFields as Fields, `${path}.${name}`);
      }
    };
    walk(builderConfig.root!.fields as Fields, "root");
    for (const [type, component] of Object.entries(builderConfig.components)) walk((component.fields ?? {}) as Fields, type);
    assert.deepEqual(missing, []);
  });

  test("default props of every section pass validation unchanged", () => {
    const content = Object.entries(builderConfig.components).map(([type, c]) => ({ type, props: { id: `${type}-1`, ...c.defaultProps } }));
    const { value, issues } = sanitizePage({ root: { props: { title: "Home" } }, content });
    assert.deepEqual(issues, []);
    assert.equal(value.content.length, content.length);
    value.content.forEach((item, i) => assert.deepEqual(item.props, content[i].props));
  });
});

describe("sanitizePage", () => {
  test("drops unknown sections and props, keeps known ones", () => {
    const { value, issues } = sanitizePage({
      root: { props: { title: "Shop", theme: { preset: "midnight" }, html: "<script>" } },
      content: [
        { type: "Script", props: { code: "alert(1)" } },
        { type: "RichText", props: { heading: "Hi", body: "Text", onClick: "x", dangerouslySetInnerHTML: { __html: "<b>" } } },
      ],
    });
    assert.equal(value.content.length, 1);
    assert.equal(value.content[0].type, "RichText");
    assert.equal(props(value, 0).heading, "Hi");
    assert.equal(props(value, 0).onClick, undefined);
    assert.equal(props(value, 0).dangerouslySetInnerHTML, undefined);
    assert.equal((value.root.props as AnyProps).theme, undefined, "theme belongs to the store, not the page");
    assert.equal((value.root.props as AnyProps).html, undefined);
    assert.ok(issues.some(i => i.includes('unknown section "Script"')));
    assert.ok(issues.some(i => i.includes("onClick")));
  });

  test("invalid option values fall back to the section default", () => {
    const { value, issues } = sanitizePage({ content: [{ type: "Hero", props: { variant: "fullscreen-video", title: "Hello" } }] });
    assert.equal(props(value, 0).variant, "centered");
    assert.equal(props(value, 0).title, "Hello");
    assert.ok(issues.some(i => i.includes("fullscreen-video")));
  });

  test("numbers are clamped and lists cut to their max", () => {
    const items = Array.from({ length: 30 }, (_, i) => ({ question: `Q${i}`, answer: "A" }));
    const { value } = sanitizePage({
      content: [
        { type: "ProductGrid", props: { limit: 500, columns: 3 } },
        { type: "Faq", props: { title: "FAQ", items } },
      ],
    });
    assert.equal(props(value, 0).limit, 24);
    assert.equal((props(value, 1).items as unknown[]).length, 20);
  });

  test("unsafe images and links are removed", () => {
    const { value, issues } = sanitizePage({
      content: [
        { type: "Hero", props: { imageUrl: "javascript:alert(1)", ctaHref: "javascript:alert(1)" } },
        { type: "ImageWithText", props: { imageUrl: "http://insecure.example/a.jpg", ctaHref: "https://example.com/x" } },
        { type: "CallToAction", props: { primaryHref: "/products?category=shoes-3", imageUrl: "https://res.cloudinary.com/x/y.jpg" } },
      ],
    });
    assert.equal(props(value, 0).imageUrl, "", "falls back to the empty default");
    assert.equal(props(value, 0).ctaHref, "/products");
    assert.equal(props(value, 1).imageUrl, "");
    assert.equal(props(value, 1).ctaHref, "https://example.com/x");
    assert.equal(props(value, 2).primaryHref, "/products?category=shoes-3");
    assert.equal(props(value, 2).imageUrl, "https://res.cloudinary.com/x/y.jpg");
    assert.ok(issues.length >= 3);
  });

  test("dynamic select options (categories) accept any short slug", () => {
    const { value, issues } = sanitizePage({ content: [{ type: "ProductGrid", props: { source: "category", category: "dresses-12" } }] });
    assert.equal(props(value, 0).category, "dresses-12");
    assert.deepEqual(issues, []);
  });

  test("gives every section a unique id and caps the section count", () => {
    const content = Array.from({ length: MAX_SECTIONS + 5 }, () => ({ type: "Spacer", props: { id: "same" } }));
    const { value, issues } = sanitizePage({ content });
    assert.equal(value.content.length, MAX_SECTIONS);
    assert.equal(new Set(value.content.map(c => (c.props as AnyProps).id)).size, MAX_SECTIONS);
    assert.ok(issues.some(i => i.includes("cut to")));
  });

  test("survives garbage input", () => {
    for (const input of [null, "html", 42, [], { content: "x" }, { content: [null, 1, "a", { type: 5 }] }]) {
      const { value } = sanitizePage(input);
      assert.ok(Array.isArray(value.content));
    }
  });
});

describe("sanitizeTheme", () => {
  test("keeps known values and drops bad ones", () => {
    assert.deepEqual(sanitizeTheme({ preset: "sunset", primaryColor: "#db2777", font: "playfair", radius: "large" }).value, {
      preset: "sunset",
      primaryColor: "#db2777",
      font: "playfair",
      radius: "large",
    });
    const bad = sanitizeTheme({ preset: "sunset", primaryColor: "red; background:url(x)", font: "comic-sans", radius: "huge" });
    assert.deepEqual(bad.value, { preset: "sunset" });
    assert.equal(bad.issues.length, 3);
    assert.deepEqual(sanitizeTheme({ preset: "neon" }).value, { preset: "classic" });
  });
});
