import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Window } from "happy-dom";
import { buildTemplate } from "../templates/apply";
import { convertLegacySite, convertPageHtml, legacyBrief, legacyNiche, type LegacySite } from "./legacy";

const window = new Window();
const parse = (html: string) => new window.DOMParser().parseFromString(html, "text/html") as unknown as Document;

// Shaped like pages from the first AI wizard: one wrapper section, blocks marked with data-block-type.
const HOME = `
<section data-page="homepage" data-version="v1">
  <script src="https://cdn.tailwindcss.com"></script>
  <div data-block-id="hero-001" data-block-type="hero" class="bg-[#e11d48]">
    <h1>Fresh Flowers, Delivered</h1>
    <p>Seasonal bouquets arranged by hand in {{companyName}}'s studio.</p>
    <a href="/products" class="btn">Shop bouquets</a>
    <img src="https://res.cloudinary.com/demo/hero.jpg" alt="A bouquet">
    <img src="javascript:alert(1)">
  </div>
  <div data-block-type="featured-products"><h2>Bestsellers</h2>{{products}}</div>
  <div data-block-type="features">
    <h2>Why us</h2>
    <div class="grid">
      <div><h3>Same-day delivery</h3><p>Order by noon.</p></div>
      <div><h3>Hand-tied</h3><p>Every stem placed by hand.</p></div>
      <div><h3>Fresh for a week</h3><p>Or we replace it.</p></div>
    </div>
  </div>
  <div data-block-type="testimonial">
    <h2>Kind words</h2>
    <blockquote>"Best flowers in town!" – Jane D.</blockquote>
    <blockquote>"Gorgeous." – Mark</blockquote>
  </div>
  <div data-block-type="cta"><h2>Planning a wedding?</h2><p>Talk to us about event flowers.</p><a href="mailto:hello@example.com">Email us</a></div>
  <div data-block-type="cart-items">Your cart is empty</div>
  <script>alert('x')</script>
</section>`;

const ABOUT = `
<section data-page="about">
  <div><h1>Our story</h1><p>We started in a tiny market stall in 2015.</p><p>Today we deliver across the city.</p></div>
  <div><img src="https://res.cloudinary.com/demo/team.jpg" alt="Our team"><h2>Meet the team</h2><p>Florists who love what they do.</p></div>
  <div><h2>FAQ</h2><details><summary>Do you deliver on Sundays?</summary><p>Yes, until 2pm.</p></details></div>
</section>`;

const site: LegacySite = {
  subdomain: "bloom",
  companyName: "Bloom",
  businessNiche: "flowers",
  description: "Hand-tied bouquets for every occasion.",
  theme: { primaryColor: "#e11d48", fontFamily: "Playfair Display, serif", designFeel: "Elegant & minimal" },
  pages: { homepage: { html: HOME }, about: { html: ABOUT }, cart: { html: "<div>cart</div>" }, products: { html: "{{products}}" }, contact: { html: "" } },
};

describe("convertPageHtml", () => {
  test("turns wizard blocks into registry sections", () => {
    const sections = convertPageHtml(HOME, parse);
    assert.deepEqual(sections.map(s => s.type), ["Hero", "ProductGrid", "Features", "Testimonials", "CallToAction"]);
    const [hero, grid, features, reviews, cta] = sections.map(s => s.props as Record<string, unknown>);
    assert.equal(hero.title, "Fresh Flowers, Delivered");
    assert.equal(hero.subtitle, "Seasonal bouquets arranged by hand in 's studio.", "placeholders are stripped");
    assert.equal(hero.ctaLabel, "Shop bouquets");
    assert.equal(hero.ctaHref, "/products");
    assert.equal(hero.imageUrl, "https://res.cloudinary.com/demo/hero.jpg");
    assert.equal(hero.variant, "split");
    assert.equal(grid.title, "Bestsellers");
    assert.equal((features.items as unknown[]).length, 3);
    assert.ok(!JSON.stringify(reviews).includes("Jane"), "made-up reviews are not carried over");
    assert.equal((reviews.items as unknown[]).length, 2);
    assert.equal(cta.primaryHref, "mailto:hello@example.com");
  });

  test("text, image and FAQ blocks; no script survives", () => {
    const sections = convertPageHtml(ABOUT, parse);
    assert.deepEqual(sections.map(s => s.type), ["Hero", "ImageWithText", "Faq"]);
    const faq = sections[2].props as { items: { question: string; answer: string }[] };
    assert.deepEqual(faq.items, [{ question: "Do you deliver on Sundays?", answer: "Yes, until 2pm." }]);
    assert.ok(!JSON.stringify(convertPageHtml(HOME, parse)).includes("alert"));
  });

  test("pages other than home get no made-up button", () => {
    const [hero] = convertPageHtml("<main><h1>Contact us</h1><p>We'd love to hear from you.</p><button>Send</button></main>", parse, { home: false });
    assert.equal(hero.type, "Hero");
    assert.equal(hero.props.ctaLabel, "");
  });

  test("plain pages without block markers", () => {
    const sections = convertPageHtml("<h2>Returns</h2><p>Send items back within 14 days.</p><p>Refunds take 5 days.</p>", parse);
    assert.equal(sections.length, 1);
    assert.equal(sections[0].type, "RichText");
  });
});

describe("convertPageHtml on mixed layouts", () => {
  // The shape of real wizard pages: an unmarked hero, a <main> mixing marked and
  // unmarked sections, and one section wrapping several others.
  const MIXED = `
    <nav data-block-type="menu"><a href="/">Home</a></nav>
    <meta charset="utf-8"><title>Shop</title>
    <header><a href="/cart">Cart</a></header>
    <div class="hero"><div class="container"><h1>Discover great things</h1><p>Our curated collection.</p><button>Shop Now</button></div></div>
    <main>
      <section><div class="container"><h2>Welcome to our shop</h2><p>We are a family business.</p></div></section>
      <section><h2>Featured Products</h2><div data-block-type="featured-products">{{featuredProducts}}</div></section>
      <section>
        <section><h2>Handpicked for you</h2><p>Our favourite pieces this season.</p><img src="https://cdn.example.com/a.jpg" alt="A vase"></section>
        <section class="cta"><h2>Ready to get started?</h2><p>Browse the shop.</p><a href="/products">Browse</a></section>
        <div><h2>What Our Customers Say</h2><div class="grid"><div><h3>John Doe</h3><p>Invented praise</p></div><div><h3>Jane Smith</h3><p>More praise</p></div><div><h3>Mike Johnson</h3><p>Even more</p></div></div></div>
      </section>
      <section data-block-type="categories"><h2>Shop by Category</h2></section>
    </main>
    <footer data-block-type="footer">Footer</footer>`;

  test("keeps unmarked sections between marked ones and splits wrappers", () => {
    const sections = convertPageHtml(MIXED, parse);
    assert.deepEqual(
      sections.map(s => s.type),
      ["Hero", "RichText", "ProductGrid", "ImageWithText", "CallToAction", "Testimonials", "CategoryGrid"],
    );
    assert.equal(sections[0].props.title, "Discover great things");
    assert.equal(sections[2].props.title, "Featured Products");
    assert.ok(!/Invented praise|John Doe/.test(JSON.stringify(sections)));
  });
});

describe("convertLegacySite", () => {
  const categories = [
    { slug: "bouquets-1", name: "Bouquets", productCount: 10 },
    { slug: "plants-2", name: "Plants", productCount: 3 },
  ];

  test("converts content pages, skips built-in and empty ones, maps the theme", () => {
    const result = convertLegacySite(site, parse, categories);
    assert.deepEqual(result.pages.map(p => [p.from, p.path]), [["homepage", "/"], ["about", "/about"]]);
    assert.deepEqual(result.skipped.map(s => s.from).sort(), ["cart", "contact", "products"]);
    assert.deepEqual(result.template.theme, { preset: "minimal", primaryColor: "#e11d48", font: "playfair" });
  });

  test("passes the registry check and links only to pages that exist", () => {
    const { template } = convertLegacySite(site, parse, categories);
    const ctx = { storeName: "Bloom", categories: categories.map(c => ({ ...c, image: null })), productImages: [] };
    const built = buildTemplate(template, ctx, Object.fromEntries(template.categorySlots.map(s => [s.id, s.id])));
    assert.deepEqual(built.issues, []);
    assert.equal(built.pages[0].title, "Bloom");
    assert.deepEqual(built.navigation.header.map(i => i.label), ["Shop all", "Bouquets", "Plants", "About"]);
    assert.ok(!JSON.stringify(built.navigation).includes("/faq"));
  });

  test("carries a contact form over as a working ContactForm and drops newsletter forms", () => {
    const html = `
<section data-page="contact">
  <div><h1>Contact us</h1><p>We reply within a day.</p>
    <form action="https://formspree.io/x"><input name="name"><input type="email" name="email"><input type="tel" name="phone"><textarea name="message"></textarea><button>Send</button></form>
  </div>
  <div data-block-type="newsletter"><h2>Join our list</h2><p>Offers by email.</p><form><input type="email" name="email"><button>Join</button></form></div>
</section>`;
    const sections = convertPageHtml(html, parse, { home: false });
    assert.deepEqual(sections.map(s => s.type), ["ContactForm", "CallToAction"]);
    assert.equal(sections[0].props.heading, "Contact us");
    assert.equal(sections[0].props.text, "We reply within a day.");
    assert.equal(sections[0].props.showPhone, true);
    assert.ok(!JSON.stringify(sections).includes("formspree"));

    const { template, pages } = convertLegacySite({ ...site, pages: { ...site.pages, contact: { html } } }, parse, categories);
    assert.ok(pages.some(p => p.path === "/contact"));
    const ctx = { storeName: "Bloom", categories: categories.map(c => ({ ...c, image: null })), productImages: [] };
    const built = buildTemplate(template, ctx, Object.fromEntries(template.categorySlots.map(s => [s.id, s.id])));
    assert.deepEqual(built.issues, []);
    const contact = built.pages.find(p => p.path === "/contact");
    assert.equal(contact?.document.content[0].type, "ContactForm");
  });

  test("brief for an AI redesign comes from the old site's own words", () => {
    const brief = legacyBrief(site, parse);
    assert.match(brief, /Hand-tied bouquets/);
    assert.match(brief, /tiny market stall/);
    assert.ok(brief.length <= 1000);
    const long = legacyBrief({ subdomain: "x", description: "Fresh bread daily. ".repeat(60) + "Unfinished senten" }, parse);
    assert.ok(long.length <= 1000 && long.endsWith("daily."));
  });
});

describe("legacyNiche", () => {
  test("maps the old business niche to a template niche", () => {
    assert.equal(legacyNiche({ businessNiche: "Florist and plant shop" }), "home");
    assert.equal(legacyNiche({ businessNiche: "Streetwear clothing" }), "fashion");
    assert.equal(legacyNiche({ businessNiche: "Artisan bakery" }), "food");
    assert.equal(legacyNiche({ businessNiche: "" }), "general");
  });
});
