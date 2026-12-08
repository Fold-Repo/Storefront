/**
 * Built-in store templates, one or more per niche. Each is plain data checked
 * against the component registry in templates.test.ts. Copy avoids prices and
 * currencies so a template reads right in any store. Reviews are placeholders
 * the merchant replaces: a template never ships made-up customer reviews.
 */

import type { MenuItem, Navigation } from "../types";
import type { CategorySlot, StoreTemplate, TemplatePage, TemplateSection } from "./types";

const s = (type: string, props: Record<string, unknown>): TemplateSection => ({ type, props });

/** Header: shop, up to three category slots, about; footer: help and company columns. */
export function menus(slots: CategorySlot[], extraHelp: MenuItem[] = []): Navigation {
  return {
    header: [
      { label: "Shop all", href: "/products" },
      ...slots.slice(0, 3).map(slot => ({ label: `{{categoryName:${slot.id}}}`, href: `{{categoryLink:${slot.id}}}` })),
      { label: "About", href: "/about" },
    ],
    footer: [
      {
        label: "Shop",
        children: [
          { label: "All products", href: "/products" },
          ...slots.slice(0, 4).map(slot => ({ label: `{{categoryName:${slot.id}}}`, href: `{{categoryLink:${slot.id}}}` })),
        ],
      },
      {
        label: "Help",
        children: [{ label: "FAQ", href: "/faq" }, ...extraHelp, { label: "My account", href: "/account" }],
      },
      { label: "Company", children: [{ label: "About us", href: "/about" }] },
    ],
  };
}

function aboutPage(opts: { heading: string; story: string; values: { icon: string; title: string; text: string }[]; image?: string }): TemplatePage {
  return {
    path: "/about",
    title: "About {{storeName}}",
    description: "The story behind {{storeName}}.",
    content: [
      s("RichText", { heading: opts.heading, body: opts.story, align: "center", width: "narrow" }),
      s("ImageWithText", {
        imageUrl: opts.image ?? "{{productImage:1}}",
        imageAlt: "",
        imagePosition: "right",
        eyebrow: "What we believe",
        heading: "Small details, done properly",
        body: "Every order is picked, checked and packed by our team. If something isn't right, tell us and we'll make it right.",
        ctaLabel: "Browse the shop",
        ctaHref: "/products",
        background: "surface",
      }),
      s("Features", { title: "Why shop with us", style: "cards", items: opts.values }),
    ],
  };
}

function faqPage(items: { question: string; answer: string }[]): TemplatePage {
  return {
    path: "/faq",
    title: "Help & FAQ",
    description: "Answers to common questions about orders, delivery and returns at {{storeName}}.",
    content: [
      s("Faq", { title: "Frequently asked questions", items }),
      s("CallToAction", {
        heading: "Still have a question?",
        text: "Our team is happy to help with orders, sizing and anything else.",
        primaryLabel: "Contact us",
        primaryHref: "/about",
        secondaryLabel: "",
        secondaryHref: "",
        style: "boxed",
        imageUrl: "",
      }),
    ],
  };
}

const COMMON_FAQ = [
  { question: "How long does delivery take?", answer: "Most orders are dispatched within 1–2 working days. You'll get an update as soon as yours is on its way." },
  { question: "Can I return an item?", answer: "Yes. If something isn't right, contact us within 14 days of delivery and we'll arrange a return or exchange." },
  { question: "How do I track my order?", answer: "Use the link in your order confirmation, or sign in to your account to see every order and its status." },
  { question: "Which payment methods do you accept?", answer: "You can pay securely by card online, and some orders can be paid on delivery or collection." },
];

// ---------- Fashion ----------

const fashionSlots: CategorySlot[] = [
  { id: "women", label: "Women", keywords: ["women", "ladies", "womenswear", "dresses", "dress"] },
  { id: "men", label: "Men", keywords: ["men", "mens", "menswear", "shirts"] },
  { id: "accessories", label: "Accessories", keywords: ["accessories", "bags", "jewellery", "jewelry", "shoes", "footwear"] },
];

const atelier: StoreTemplate = {
  id: "fashion-atelier",
  name: "Atelier",
  niche: "fashion",
  tagline: "Editorial look with big imagery for clothing and accessories.",
  theme: { preset: "minimal", font: "playfair", radius: "none" },
  categorySlots: fashionSlots,
  navigation: menus(fashionSlots, [{ label: "Size guide", href: "/faq" }]),
  pages: [
    {
      path: "/",
      title: "{{storeName}}",
      description: "Shop the latest collection at {{storeName}}.",
      content: [
        s("AnnouncementBar", { text: "New season pieces just landed", linkLabel: "Shop new in", linkHref: "/products", tone: "dark" }),
        s("Hero", {
          variant: "image-background",
          eyebrow: "The new collection",
          title: "Wear it your way",
          subtitle: "Considered pieces made to be worn again and again.",
          ctaLabel: "Shop the collection",
          ctaHref: "/products",
          imageUrl: "{{productImage:0}}",
          imageAlt: "",
        }),
        s("CategoryGrid", { title: "Shop by category", style: "tiles", limit: 6 }),
        s("ProductGrid", { title: "New in", source: "all", category: "", sort: "newest", limit: 8, columns: 4, layout: "grid", picked: [] }),
        s("ImageWithText", {
          imageUrl: "{{categoryImage:women}}",
          imageAlt: "",
          imagePosition: "left",
          eyebrow: "{{categoryName:women}}",
          heading: "Pieces that last beyond a season",
          body: "Quality fabrics and careful finishing, chosen to look as good next year as they do today.",
          ctaLabel: "Shop {{categoryName:women}}",
          ctaHref: "{{categoryLink:women}}",
          background: "none",
        }),
        s("ProductGrid", { title: "{{categoryName:men}}", source: "category", category: "{{category:men}}", sort: "newest", limit: 4, columns: 4, layout: "carousel", picked: [] }),
        s("Features", {
          title: "",
          style: "plain",
          items: [
            { icon: "truck", title: "Tracked delivery", text: "Updates from our door to yours" },
            { icon: "return", title: "Easy exchanges", text: "Wrong size? We'll swap it" },
            { icon: "shield", title: "Secure checkout", text: "Your payment is protected" },
          ],
        }),
        s("Testimonials", {
          title: "Loved by our customers",
          style: "quote",
          items: [{ quote: "Replace this with a real review from one of your customers.", name: "Customer name", detail: "City or product" }],
        }),
      ],
    },
    aboutPage({
      heading: "About {{storeName}}",
      story: "{{storeName}} started with a simple idea: clothes that feel good, look good and last. We choose every piece ourselves and only stock what we would wear.",
      values: [
        { icon: "star", title: "Chosen with care", text: "Every piece is picked by our team" },
        { icon: "return", title: "Easy exchanges", text: "Swap sizes without the hassle" },
        { icon: "chat", title: "Real people", text: "Message us any time for styling help" },
      ],
    }),
    faqPage([
      ...COMMON_FAQ,
      { question: "How do I find my size?", answer: "Each product lists its sizes. If you're between sizes, message us and we'll help you choose." },
    ]),
  ],
};

const streetSlots: CategorySlot[] = [
  { id: "tops", label: "Tops", keywords: ["tops", "t shirts", "tees", "hoodies", "shirts", "jackets"] },
  { id: "bottoms", label: "Bottoms", keywords: ["bottoms", "jeans", "trousers", "joggers", "shorts", "pants"] },
  { id: "footwear", label: "Footwear", keywords: ["footwear", "sneakers", "trainers", "shoes"] },
];

const streetwear: StoreTemplate = {
  id: "fashion-street",
  name: "Street",
  niche: "fashion",
  tagline: "Bold, high-contrast layout for streetwear and sneaker drops.",
  theme: { preset: "midnight", primaryColor: "#facc15", font: "space-grotesk", radius: "small" },
  categorySlots: streetSlots,
  navigation: menus(streetSlots),
  pages: [
    {
      path: "/",
      title: "{{storeName}}",
      description: "Latest drops from {{storeName}}.",
      content: [
        s("AnnouncementBar", { text: "Limited stock on new drops", linkLabel: "Shop now", linkHref: "/products", tone: "primary" }),
        s("Hero", {
          variant: "split",
          eyebrow: "Drop 01",
          title: "Made for the streets",
          subtitle: "Limited runs. When it's gone, it's gone.",
          ctaLabel: "Shop the drop",
          ctaHref: "/products",
          imageUrl: "{{productImage:0}}",
          imageAlt: "",
        }),
        s("ProductGrid", { title: "Latest drops", source: "all", category: "", sort: "newest", limit: 8, columns: 4, layout: "grid", picked: [] }),
        s("CategoryGrid", { title: "Shop the range", style: "circles", limit: 6 }),
        s("ProductGrid", { title: "{{categoryName:footwear}}", source: "category", category: "{{category:footwear}}", sort: "newest", limit: 8, columns: 4, layout: "carousel", picked: [] }),
        s("CallToAction", {
          heading: "Don't miss the next drop",
          text: "Create an account to check out faster when new pieces land.",
          primaryLabel: "Create an account",
          primaryHref: "/account",
          secondaryLabel: "Shop all",
          secondaryHref: "/products",
          style: "banner",
          imageUrl: "",
        }),
      ],
    },
    aboutPage({
      heading: "About {{storeName}}",
      story: "{{storeName}} is built by people who live the culture. We drop limited runs so what you wear stays yours.",
      values: [
        { icon: "clock", title: "Limited runs", text: "Small batches, no restocks" },
        { icon: "truck", title: "Fast shipping", text: "Out the door quickly" },
        { icon: "shield", title: "Authentic", text: "Every item checked before it ships" },
      ],
    }),
    faqPage(COMMON_FAQ),
  ],
};

// ---------- Food & drink ----------

const foodSlots: CategorySlot[] = [
  { id: "bestsellers", label: "Favourites", keywords: ["meals", "mains", "dishes", "food", "favourites", "specials"] },
  { id: "bakery", label: "Bakery", keywords: ["bakery", "bread", "cakes", "pastries", "snacks", "desserts"] },
  { id: "drinks", label: "Drinks", keywords: ["drinks", "beverages", "juice", "juices", "coffee", "tea", "smoothies"] },
];

const freshMarket: StoreTemplate = {
  id: "food-fresh-market",
  name: "Fresh Market",
  niche: "food",
  tagline: "Warm, friendly layout for restaurants, bakeries and grocers.",
  theme: { preset: "forest", font: "poppins", radius: "large" },
  categorySlots: foodSlots,
  navigation: menus(foodSlots, [{ label: "Delivery", href: "/faq" }]),
  pages: [
    {
      path: "/",
      title: "{{storeName}}",
      description: "Order fresh from {{storeName}} for delivery or collection.",
      content: [
        s("AnnouncementBar", { text: "Order today for delivery or collection", linkLabel: "Order now", linkHref: "/products", tone: "primary" }),
        s("Hero", {
          variant: "split",
          eyebrow: "Freshly made",
          title: "Good food, made fresh every day",
          subtitle: "Order online and we'll have it ready for delivery or collection.",
          ctaLabel: "Order now",
          ctaHref: "/products",
          imageUrl: "{{productImage:0}}",
          imageAlt: "",
        }),
        s("Features", {
          title: "",
          style: "plain",
          items: [
            { icon: "leaf", title: "Fresh ingredients", text: "Prepared with care, every day" },
            { icon: "clock", title: "Quick to your door", text: "Delivery or collection" },
            { icon: "star", title: "Local favourite", text: "Loved by our neighbours" },
          ],
        }),
        s("ProductGrid", { title: "{{categoryName:bestsellers}}", source: "category", category: "{{category:bestsellers}}", sort: "newest", limit: 8, columns: 4, layout: "grid", picked: [] }),
        s("CategoryGrid", { title: "Browse the menu", style: "circles", limit: 8 }),
        s("ProductGrid", { title: "{{categoryName:drinks}}", source: "category", category: "{{category:drinks}}", sort: "name_asc", limit: 4, columns: 4, layout: "carousel", picked: [] }),
        s("Testimonials", {
          title: "What our customers say",
          style: "cards",
          items: [
            { quote: "Replace this with a real review from one of your customers.", name: "Customer name", detail: "City or product" },
            { quote: "Add a second real review here, or remove this one.", name: "Customer name", detail: "City or product" },
          ],
        }),
      ],
    },
    aboutPage({
      heading: "About {{storeName}}",
      story: "At {{storeName}} we cook and bake with fresh ingredients every day. What started in a small kitchen is now a favourite in the neighbourhood.",
      values: [
        { icon: "leaf", title: "Fresh every day", text: "Made in small batches" },
        { icon: "star", title: "Quality ingredients", text: "We know where our food comes from" },
        { icon: "chat", title: "Friendly service", text: "Questions about allergens? Just ask" },
      ],
    }),
    faqPage([
      { question: "Do you deliver?", answer: "Yes, we deliver locally. Choose delivery at checkout to see the options for your address, or pick collection." },
      { question: "Can I see allergen information?", answer: "Each product lists its ingredients. If you have an allergy, please contact us before ordering and we'll help." },
      { question: "When will my order be ready?", answer: "We'll confirm your order and send you an update when it's ready or on its way." },
      { question: "Which payment methods do you accept?", answer: "You can pay securely by card online, and some orders can be paid on delivery or collection." },
    ]),
  ],
};

// ---------- Electronics ----------

const techSlots: CategorySlot[] = [
  { id: "phones", label: "Phones", keywords: ["phones", "mobile", "mobiles", "smartphones", "tablets"] },
  { id: "computers", label: "Computers", keywords: ["computers", "laptops", "pc", "desktops", "computing"] },
  { id: "accessories", label: "Accessories", keywords: ["accessories", "chargers", "cables", "cases", "audio", "headphones"] },
];

const circuit: StoreTemplate = {
  id: "electronics-circuit",
  name: "Circuit",
  niche: "electronics",
  tagline: "Clean, spec-first layout for gadgets and electronics.",
  theme: { preset: "classic", primaryColor: "#0ea5e9", font: "dm-sans", radius: "medium" },
  categorySlots: techSlots,
  navigation: menus(techSlots, [{ label: "Warranty", href: "/faq" }]),
  pages: [
    {
      path: "/",
      title: "{{storeName}}",
      description: "Shop phones, computers and accessories at {{storeName}}.",
      content: [
        s("Hero", {
          variant: "split",
          eyebrow: "Just arrived",
          title: "The latest tech, ready to ship",
          subtitle: "Genuine products, honest advice and fast delivery.",
          ctaLabel: "Shop now",
          ctaHref: "/products",
          imageUrl: "{{productImage:0}}",
          imageAlt: "",
        }),
        s("CategoryGrid", { title: "Shop by category", style: "tiles", limit: 6 }),
        s("ProductGrid", { title: "{{categoryName:phones}}", source: "category", category: "{{category:phones}}", sort: "newest", limit: 4, columns: 4, layout: "grid", picked: [] }),
        s("Features", {
          title: "Buy with confidence",
          style: "cards",
          items: [
            { icon: "shield", title: "Genuine products", text: "Sourced from trusted suppliers" },
            { icon: "truck", title: "Fast delivery", text: "Tracked to your door" },
            { icon: "return", title: "Hassle-free returns", text: "If it's faulty, we'll sort it" },
            { icon: "chat", title: "Expert help", text: "Ask us before you buy" },
          ],
        }),
        s("ProductGrid", { title: "{{categoryName:computers}}", source: "category", category: "{{category:computers}}", sort: "price_desc", limit: 4, columns: 4, layout: "grid", picked: [] }),
        s("ProductGrid", { title: "{{categoryName:accessories}}", source: "category", category: "{{category:accessories}}", sort: "price_asc", limit: 8, columns: 4, layout: "carousel", picked: [] }),
        s("Faq", {
          title: "Good to know",
          items: [
            { question: "Are your products genuine?", answer: "Yes. Everything we sell comes from authorised suppliers." },
            { question: "Do products come with a warranty?", answer: "Products carry the manufacturer's warranty. Contact us and we'll help with any claim." },
          ],
        }),
      ],
    },
    aboutPage({
      heading: "About {{storeName}}",
      story: "{{storeName}} helps you find the right tech without the jargon. We test what we sell and we're here to help after you buy.",
      values: [
        { icon: "shield", title: "Genuine stock", text: "No grey imports, no surprises" },
        { icon: "chat", title: "Straight answers", text: "Advice in plain language" },
        { icon: "truck", title: "Fast dispatch", text: "Orders leave quickly" },
      ],
    }),
    faqPage([
      ...COMMON_FAQ,
      { question: "Do products come with a warranty?", answer: "Products carry the manufacturer's warranty. Contact us and we'll help with any claim." },
    ]),
  ],
};

// ---------- Beauty ----------

const beautySlots: CategorySlot[] = [
  { id: "skincare", label: "Skincare", keywords: ["skincare", "skin", "face", "serums", "moisturisers"] },
  { id: "makeup", label: "Makeup", keywords: ["makeup", "make up", "cosmetics", "lips", "eyes"] },
  { id: "hair", label: "Hair & body", keywords: ["hair", "haircare", "body", "bath", "fragrance", "perfume"] },
];

const glow: StoreTemplate = {
  id: "beauty-glow",
  name: "Glow",
  niche: "beauty",
  tagline: "Soft, elegant layout for skincare, makeup and haircare.",
  theme: { preset: "sunset", primaryColor: "#db2777", font: "playfair", radius: "large" },
  categorySlots: beautySlots,
  navigation: menus(beautySlots),
  pages: [
    {
      path: "/",
      title: "{{storeName}}",
      description: "Skincare, makeup and more from {{storeName}}.",
      content: [
        s("AnnouncementBar", { text: "Discover this month's favourites", linkLabel: "Shop now", linkHref: "/products", tone: "surface" }),
        s("Hero", {
          variant: "centered",
          eyebrow: "Self-care, simplified",
          title: "Beauty that feels like you",
          subtitle: "Gentle formulas and products we love, chosen for every routine.",
          ctaLabel: "Find your favourites",
          ctaHref: "/products",
          imageUrl: "",
          imageAlt: "",
        }),
        s("CategoryGrid", { title: "Shop by routine", style: "circles", limit: 6 }),
        s("ProductGrid", { title: "Bestsellers", source: "all", category: "", sort: "newest", limit: 8, columns: 4, layout: "grid", picked: [] }),
        s("ImageWithText", {
          imageUrl: "{{categoryImage:skincare}}",
          imageAlt: "",
          imagePosition: "right",
          eyebrow: "{{categoryName:skincare}}",
          heading: "Start with healthy skin",
          body: "Build a simple routine with products chosen for real results.",
          ctaLabel: "Shop {{categoryName:skincare}}",
          ctaHref: "{{categoryLink:skincare}}",
          background: "surface",
        }),
        s("ProductGrid", { title: "{{categoryName:makeup}}", source: "category", category: "{{category:makeup}}", sort: "newest", limit: 8, columns: 4, layout: "carousel", picked: [] }),
        s("Testimonials", {
          title: "Real reviews",
          style: "cards",
          items: [
            { quote: "Replace this with a real review from one of your customers.", name: "Customer name", detail: "City or product" },
            { quote: "Add a second real review here, or remove this one.", name: "Customer name", detail: "City or product" },
          ],
        }),
        s("Features", {
          title: "",
          style: "plain",
          items: [
            { icon: "leaf", title: "Kind to skin", text: "Chosen for gentle formulas" },
            { icon: "gift", title: "Gift-ready", text: "Wrapped with care" },
            { icon: "truck", title: "Quick delivery", text: "Treat yourself sooner" },
          ],
        }),
      ],
    },
    aboutPage({
      heading: "About {{storeName}}",
      story: "{{storeName}} brings together beauty products we trust and use ourselves. Our aim is simple: help you feel your best, every day.",
      values: [
        { icon: "leaf", title: "Thoughtful formulas", text: "We read the labels so you don't have to" },
        { icon: "gift", title: "Lovely packaging", text: "Every order feels like a gift" },
        { icon: "chat", title: "Here to help", text: "Ask us about your routine" },
      ],
    }),
    faqPage([
      ...COMMON_FAQ,
      { question: "Can I return an opened product?", answer: "For hygiene reasons opened products can't be returned unless faulty. Contact us if you have a reaction and we'll help." },
    ]),
  ],
};

// ---------- Home & living ----------

const homeSlots: CategorySlot[] = [
  { id: "living", label: "Living room", keywords: ["living", "furniture", "sofas", "chairs", "tables"] },
  { id: "kitchen", label: "Kitchen & dining", keywords: ["kitchen", "dining", "cookware", "tableware"] },
  { id: "decor", label: "Decor", keywords: ["decor", "decoration", "lighting", "candles", "art", "textiles"] },
];

const nest: StoreTemplate = {
  id: "home-nest",
  name: "Nest",
  niche: "home",
  tagline: "Calm, natural layout for furniture, decor and homeware.",
  theme: { preset: "classic", primaryColor: "#92400e", font: "dm-sans", radius: "small" },
  categorySlots: homeSlots,
  navigation: menus(homeSlots),
  pages: [
    {
      path: "/",
      title: "{{storeName}}",
      description: "Furniture, decor and homeware from {{storeName}}.",
      content: [
        s("Hero", {
          variant: "image-background",
          eyebrow: "Make it home",
          title: "Pieces for the way you live",
          subtitle: "Furniture and decor chosen to bring calm to every room.",
          ctaLabel: "Shop the collection",
          ctaHref: "/products",
          imageUrl: "{{productImage:0}}",
          imageAlt: "",
        }),
        s("CategoryGrid", { title: "Shop by room", style: "tiles", limit: 6 }),
        s("ProductGrid", { title: "New arrivals", source: "all", category: "", sort: "newest", limit: 8, columns: 4, layout: "grid", picked: [] }),
        s("ImageWithText", {
          imageUrl: "{{categoryImage:living}}",
          imageAlt: "",
          imagePosition: "left",
          eyebrow: "{{categoryName:living}}",
          heading: "Built to be lived with",
          body: "Solid materials and timeless shapes that fit any space.",
          ctaLabel: "Explore {{categoryName:living}}",
          ctaHref: "{{categoryLink:living}}",
          background: "surface",
        }),
        s("ProductGrid", { title: "{{categoryName:decor}}", source: "category", category: "{{category:decor}}", sort: "newest", limit: 8, columns: 4, layout: "carousel", picked: [] }),
        s("Features", {
          title: "",
          style: "plain",
          items: [
            { icon: "truck", title: "Careful delivery", text: "Packed to arrive in perfect shape" },
            { icon: "star", title: "Made to last", text: "Quality you can feel" },
            { icon: "return", title: "Easy returns", text: "Changed your mind? No problem" },
          ],
        }),
      ],
    },
    aboutPage({
      heading: "About {{storeName}}",
      story: "{{storeName}} started with a love of beautiful, practical homes. We choose pieces that are made well and made to last.",
      values: [
        { icon: "star", title: "Quality first", text: "Materials that stand the test of time" },
        { icon: "leaf", title: "Thoughtfully sourced", text: "We care where things come from" },
        { icon: "truck", title: "Delivered with care", text: "Packed by people who care" },
      ],
    }),
    faqPage(COMMON_FAQ),
  ],
};

// ---------- Any store ----------

const generalSlots: CategorySlot[] = [
  { id: "featured", label: "Featured", keywords: ["featured", "popular", "bestsellers", "new"] },
  { id: "second", label: "More to love", keywords: [] },
];

const essentials: StoreTemplate = {
  id: "general-essentials",
  name: "Essentials",
  niche: "general",
  tagline: "A simple, flexible store that suits any kind of product.",
  theme: { preset: "classic", font: "inter", radius: "medium" },
  categorySlots: generalSlots,
  navigation: menus(generalSlots),
  pages: [
    {
      path: "/",
      title: "{{storeName}}",
      description: "Shop online at {{storeName}}.",
      content: [
        s("Hero", {
          variant: "centered",
          eyebrow: "Welcome to {{storeName}}",
          title: "Everything you love, in one place",
          subtitle: "Browse our range and order online in a few clicks.",
          ctaLabel: "Start shopping",
          ctaHref: "/products",
          imageUrl: "",
          imageAlt: "",
        }),
        s("ProductGrid", { title: "Featured products", source: "all", category: "", sort: "newest", limit: 8, columns: 4, layout: "grid", picked: [] }),
        s("CategoryGrid", { title: "Shop by category", style: "tiles", limit: 6 }),
        s("ProductGrid", { title: "{{categoryName:second}}", source: "category", category: "{{category:second}}", sort: "newest", limit: 8, columns: 4, layout: "carousel", picked: [] }),
        s("Features", {
          title: "",
          style: "plain",
          items: [
            { icon: "truck", title: "Fast delivery", text: "Quickly to your door" },
            { icon: "return", title: "Easy returns", text: "Hassle-free if it's not right" },
            { icon: "shield", title: "Secure checkout", text: "Your payment is protected" },
            { icon: "chat", title: "Friendly support", text: "We're here to help" },
          ],
        }),
        s("CallToAction", {
          heading: "Ready when you are",
          text: "Find something you love today.",
          primaryLabel: "Shop all products",
          primaryHref: "/products",
          secondaryLabel: "",
          secondaryHref: "",
          style: "banner",
          imageUrl: "",
        }),
      ],
    },
    aboutPage({
      heading: "About {{storeName}}",
      story: "Welcome to {{storeName}}. Tell your customers who you are, what you sell and why you started. A personal story helps shoppers trust you.",
      values: [
        { icon: "star", title: "Quality products", text: "Chosen with care" },
        { icon: "truck", title: "Reliable delivery", text: "Orders sent quickly" },
        { icon: "chat", title: "Real support", text: "Talk to a real person" },
      ],
    }),
    faqPage(COMMON_FAQ),
  ],
};

export const TEMPLATES: StoreTemplate[] = [atelier, streetwear, freshMarket, circuit, glow, nest, essentials];

export function findTemplate(id: string): StoreTemplate | undefined {
  return TEMPLATES.find(t => t.id === id);
}
