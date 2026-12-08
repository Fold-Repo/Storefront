/**
 * Puck component registry for storefront v2.
 * The SAME config is used by the editor (client) and the live renderer
 * (server), so editor output = production output.
 */

// Type-only import: on the server "@puckeditor/core" resolves to its RSC build,
// which lacks editor UI exports, and this config is shared by editor and server.
import type { Config, CustomField, Fields } from "@puckeditor/core";
import { catalogApi } from "./catalogApi";
import { Hero, type HeroProps } from "./components/Hero";
import { ProductGrid, type ProductGridProps } from "./components/ProductGrid";
import { RichText, type RichTextProps } from "./components/RichText";
import { AnnouncementBar, type AnnouncementBarProps } from "./components/AnnouncementBar";
import { CallToAction, type CallToActionProps } from "./components/CallToAction";
import { ContactForm, type ContactFormProps } from "./components/ContactForm";
import { CategoryGrid, type CategoryGridProps } from "./components/CategoryGrid";
import { Faq, type FaqProps } from "./components/Faq";
import { FEATURE_ICON_OPTIONS, Features, type FeaturesProps } from "./components/Features";
import { Gallery, type GalleryProps } from "./components/Gallery";
import { ImageWithText, type ImageWithTextProps } from "./components/ImageWithText";
import { Spacer, type SpacerProps } from "./components/Spacer";
import { StoreShell } from "./components/StoreShell";
import { Testimonials, type TestimonialsProps } from "./components/Testimonials";
import { ImageFieldInput } from "./fields/ImageField";
import { LinkFieldInput } from "./fields/LinkField";
import { ProductPickerInput, type PickedProduct } from "./fields/ProductPickerField";
import { ThemePresetInput } from "./fields/ThemePresetField";
import { FONTS, RADII } from "./theme";
import { withKind } from "./fieldKinds";
import type { BuilderMetadata, CatalogCategory, CatalogProductDetail, RootProps, ThemePresetId, ThemeSettings } from "./types";

type Components = {
  AnnouncementBar: AnnouncementBarProps;
  Hero: HeroProps;
  ProductGrid: ProductGridProps;
  CategoryGrid: CategoryGridProps;
  ImageWithText: ImageWithTextProps;
  RichText: RichTextProps;
  Features: FeaturesProps;
  Testimonials: TestimonialsProps;
  Faq: FaqProps;
  Gallery: GalleryProps;
  CallToAction: CallToActionProps;
  ContactForm: ContactFormProps;
  Spacer: SpacerProps;
};

/* Custom fields. Their editors are client components; the config only references them. */

const imageField = (label: string): CustomField<string | undefined> =>
  withKind(
    {
      type: "custom",
      label,
      render: ({ value, onChange, readOnly }) => <ImageFieldInput label={label} value={value} onChange={onChange} readOnly={readOnly} />,
    },
    "image",
  );

const linkField = (label: string): CustomField<string> =>
  withKind(
    {
      type: "custom",
      label,
      render: ({ value, onChange, readOnly }) => <LinkFieldInput label={label} value={value} onChange={onChange} readOnly={readOnly} />,
    },
    "link",
  );

const productPickerField: CustomField<PickedProduct[] | undefined> = withKind(
  {
    type: "custom",
    label: "Picked products",
    render: ({ value, onChange, readOnly }) => (
      <ProductPickerInput label="Picked products" value={value} onChange={onChange} readOnly={readOnly} />
    ),
  },
  "products",
);

const themePresetField: CustomField<ThemePresetId> = withKind(
  {
    type: "custom",
    label: "Preset",
    render: ({ value, onChange, readOnly }) => <ThemePresetInput value={value} onChange={onChange} readOnly={readOnly} />,
  },
  "themePreset",
);

/** Puck passes metadata to resolveData; the storefront handle lives there. */
const storefrontKeyOf = (metadata: unknown) => (metadata as Partial<BuilderMetadata> | undefined)?.storefrontKey;

const radio = <T extends string | number>(pairs: [string, T][]) => pairs.map(([label, value]) => ({ label, value }));

const colorField: CustomField<string | undefined> = withKind<CustomField<string | undefined>>({
  type: "custom",
  label: "Primary colour (optional)",
  render: ({ value, onChange, name, field }) => (
    <div>
    <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>{field.label ?? "Colour"}</div>
    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <input
        type="color"
        name={name}
        value={value || "#2563eb"}
        onChange={e => onChange(e.target.value)}
        style={{ width: 40, height: 32, padding: 0, border: "none", background: "none" }}
      />
      <input
        type="text"
        value={value || ""}
        placeholder="Use preset colour"
        onChange={e => onChange(e.target.value || undefined)}
        style={{ flex: 1, padding: "6px 8px", border: "1px solid #ddd", borderRadius: 4, fontSize: 13 }}
      />
    </div>
    </div>
  ),
}, "color");

const options = <T extends string>(record: Record<T, { label: string }>) =>
  (Object.keys(record) as T[]).map(value => ({ label: record[value].label, value }));

// Category options are fetched once per storefront and shared by every ProductGrid.
const categoryCache = new Map<string, Promise<CatalogCategory[]>>();
function loadCategories(key: string) {
  if (!categoryCache.has(key)) {
    categoryCache.set(key, catalogApi.categories(key, { revalidate: 60 }).catch(() => {
      categoryCache.delete(key);
      return [];
    }));
  }
  return categoryCache.get(key)!;
}

const DATA_PROPS: (keyof ProductGridProps)[] = ["source", "category", "sort", "limit", "picked"];

/** Props filled by resolveData; never stored — the server re-resolves them on every render. */
const RESOLVED_PROPS = ["products", "categories", "loadError"];

export function stripResolvedData<T extends { content: { props: Record<string, unknown> }[] }>(document: T): T {
  return {
    ...document,
    content: document.content.map(item => {
      const props = { ...item.props };
      RESOLVED_PROPS.forEach(name => delete props[name]);
      return { ...item, props };
    }),
  };
}

/** Theme is edited in the page's root fields but stored on the storefront, not the page. */
export function themeOf(document: { root?: { props?: { theme?: ThemeSettings } } }): ThemeSettings {
  return document.root?.props?.theme ?? { preset: "classic" };
}

export function withTheme<T extends { root?: { props?: Record<string, unknown> } }>(document: T, theme: ThemeSettings): T {
  return { ...document, root: { ...document.root, props: { ...document.root?.props, theme } } };
}

/** What is stored for a page: no resolved catalog data and no theme. */
export function pageForStorage<T extends { root?: { props?: Record<string, unknown> }; content: { props: Record<string, unknown> }[] }>(
  document: T,
): T {
  const clean = stripResolvedData(document);
  const rootProps = { ...clean.root?.props };
  delete rootProps.theme;
  return { ...clean, root: { ...clean.root, props: rootProps } };
}

export const builderConfig: Config<Components, RootProps> = {
  categories: {
    banners: { title: "Hero & banners", components: ["Hero", "AnnouncementBar", "CallToAction"] },
    commerce: { title: "Products", components: ["ProductGrid", "CategoryGrid"] },
    content: { title: "Content", components: ["ImageWithText", "RichText", "Features", "Testimonials", "Faq", "Gallery", "ContactForm"] },
    layout: { title: "Layout", components: ["Spacer"] },
  },

  root: {
    fields: {
      title: { type: "text", label: "Page title (SEO)" },
      description: { type: "textarea", label: "Search description (SEO)" },
      ogImage: imageField("Social share image"),
      noIndex: {
        type: "radio",
        label: "Show in search engines",
        options: [
          { label: "Yes", value: false },
          { label: "No (hide)", value: true },
        ],
      },
      theme: {
        type: "object",
        label: "Theme (whole store)",
        objectFields: {
          preset: themePresetField,
          primaryColor: colorField,
          font: { type: "select", label: "Font", options: [{ label: "Preset font", value: undefined }, ...options(FONTS)] },
          radius: { type: "select", label: "Corners", options: [{ label: "Preset corners", value: undefined }, ...options(RADII)] },
        },
      },
    } as Fields<RootProps>,
    defaultProps: { title: "", theme: { preset: "classic" } },
    render: ({ children, theme, puck }: { children: React.ReactNode; theme?: ThemeSettings; puck?: { metadata?: unknown } }) => (
      // Header and footer come from the store's menus, not the page, so every page shares them.
      <StoreShell theme={theme} store={(puck?.metadata as Partial<BuilderMetadata> | undefined)?.store}>
        {children}
      </StoreShell>
    ),
  },

  components: {
    Hero: {
      label: "Hero",
      fields: {
        variant: {
          type: "select",
          label: "Layout",
          options: [
            { label: "Centered", value: "centered" },
            { label: "Split (text + image)", value: "split" },
            { label: "Full image background", value: "image-background" },
          ],
        },
        eyebrow: { type: "text", label: "Small heading" },
        title: { type: "textarea", label: "Headline" },
        subtitle: { type: "textarea", label: "Subheading" },
        ctaLabel: { type: "text", label: "Button text" },
        ctaHref: linkField("Button link"),
        imageUrl: imageField("Image"),
        imageAlt: { type: "text", label: "Image description (for screen readers)" },
      },
      defaultProps: {
        variant: "centered",
        eyebrow: "New collection",
        title: "Everything you love, delivered",
        subtitle: "Discover products picked for you, with fast delivery and easy returns.",
        ctaLabel: "Shop now",
        ctaHref: "/products",
        imageUrl: "",
        imageAlt: "",
      },
      render: props => <Hero {...props} />,
    },

    ProductGrid: {
      label: "Product grid",
      fields: {
        title: { type: "text", label: "Heading" },
        source: {
          type: "radio",
          label: "Products",
          options: [
            { label: "All products", value: "all" },
            { label: "From a category", value: "category" },
            { label: "Pick products", value: "selected" },
          ],
        },
        category: { type: "select", label: "Category", options: [] },
        picked: productPickerField,
        layout: {
          type: "radio",
          label: "Layout",
          options: [
            { label: "Grid", value: "grid" },
            { label: "Carousel", value: "carousel" },
          ],
        },
        sort: {
          type: "select",
          label: "Sort by",
          options: [
            { label: "Newest", value: "newest" },
            { label: "Price: low to high", value: "price_asc" },
            { label: "Price: high to low", value: "price_desc" },
            { label: "Name A–Z", value: "name_asc" },
          ],
        },
        limit: { type: "number", label: "How many", min: 1, max: 24 },
        columns: {
          type: "radio",
          label: "Columns",
          options: [
            { label: "2", value: 2 },
            { label: "3", value: 3 },
            { label: "4", value: 4 },
          ],
        },
      },
      defaultProps: {
        title: "Featured products",
        source: "all",
        category: "",
        sort: "newest",
        limit: 8,
        columns: 4,
        layout: "grid",
        picked: [],
      },

      // Category dropdown is filled from the merchant's real categories.
      resolveFields: async (data, { fields, metadata }) => {
        const key = storefrontKeyOf(metadata);
        const categories = key ? await loadCategories(key) : [];
        const selected = data.props.source === "selected";
        return {
          ...fields,
          picked: { ...productPickerField, visible: selected },
          sort: { ...fields.sort, visible: !selected },
          limit: { ...fields.limit, visible: !selected },
          category: {
            type: "select",
            label: "Category",
            visible: data.props.source === "category",
            options: [
              { label: categories.length ? "Choose a category" : "No categories yet", value: "" },
              ...categories.map(c => ({ label: c.name, value: c.slug })),
            ],
          },
        };
      },

      // Live products: runs in the editor on change and on the server before render.
      resolveData: async (data, { changed, lastData, metadata, trigger }) => {
        const props = data.props;
        const onlyPresentation = lastData && props.products && !DATA_PROPS.some(name => changed[name]);
        if (trigger === "move" || (trigger === "replace" && onlyPresentation)) {
          return { props };
        }

        const key = storefrontKeyOf(metadata);
        if (!key) return { props: { ...props, products: [], loadError: "No storefront selected" } };
        if (props.source === "selected") {
          const slugs = (props.picked ?? []).slice(0, 12).map(p => p.slug);
          // Missing or deactivated products are skipped rather than breaking the section.
          const found = await Promise.all(slugs.map(slug => catalogApi.product(key, slug, { revalidate: 60 }).catch(() => null)));
          return { props: { ...props, products: found.filter((p): p is CatalogProductDetail => p !== null), loadError: null } };
        }
        if (props.source === "category" && !props.category) {
          return { props: { ...props, products: [], loadError: null } };
        }

        try {
          const limit = Math.min(Math.max(Number(props.limit) || 8, 1), 24);
          const { data: products } = await catalogApi.products(
            key,
            { sort: props.sort, limit, category: props.source === "category" ? props.category : undefined },
            { revalidate: 60 },
          );
          return { props: { ...props, products, loadError: null } };
        } catch (error) {
          return {
            props: { ...props, products: [], loadError: error instanceof Error ? error.message : "Request failed" },
          };
        }
      },
      render: ({ puck, ...props }) => <ProductGrid {...props} isEditing={puck.isEditing} />,
    },

    AnnouncementBar: {
      label: "Announcement bar",
      fields: {
        text: { type: "text", label: "Message" },
        linkLabel: { type: "text", label: "Link text (optional)" },
        linkHref: linkField("Link"),
        tone: { type: "radio", label: "Colour", options: radio([["Brand", "primary"], ["Dark", "dark"], ["Light", "surface"]]) },
      },
      defaultProps: { text: "Free delivery on orders over £40", linkLabel: "Shop now", linkHref: "/products", tone: "primary" },
      render: props => <AnnouncementBar {...props} />,
    },

    CategoryGrid: {
      label: "Category grid",
      fields: {
        title: { type: "text", label: "Heading" },
        style: { type: "radio", label: "Style", options: radio([["Tiles", "tiles"], ["Circles", "circles"]]) },
        limit: { type: "number", label: "How many", min: 1, max: 12 },
      },
      defaultProps: { title: "Shop by category", style: "tiles", limit: 6 },
      resolveData: async (data, { changed, lastData, metadata, trigger }) => {
        const props = data.props;
        if (trigger === "move" || (lastData && props.categories && !changed.limit)) return { props };
        const key = storefrontKeyOf(metadata);
        if (!key) return { props: { ...props, categories: [], loadError: "No storefront selected" } };
        try {
          const categories = await catalogApi.categories(key, { revalidate: 60 });
          return { props: { ...props, categories, loadError: null } };
        } catch (error) {
          return { props: { ...props, categories: [], loadError: error instanceof Error ? error.message : "Request failed" } };
        }
      },
      render: ({ puck, ...props }) => <CategoryGrid {...props} isEditing={puck.isEditing} />,
    },

    ImageWithText: {
      label: "Image with text",
      fields: {
        imageUrl: imageField("Image"),
        imageAlt: { type: "text", label: "Image description (for screen readers)" },
        imagePosition: { type: "radio", label: "Image side", options: radio([["Left", "left"], ["Right", "right"]]) },
        eyebrow: { type: "text", label: "Small heading" },
        heading: { type: "text", label: "Heading" },
        body: { type: "textarea", label: "Text" },
        ctaLabel: { type: "text", label: "Button text" },
        ctaHref: linkField("Button link"),
        background: { type: "radio", label: "Background", options: radio([["None", "none"], ["Tinted", "surface"]]) },
      },
      defaultProps: {
        imageUrl: "",
        imageAlt: "",
        imagePosition: "left",
        eyebrow: "Our story",
        heading: "Made with care, sold with pride",
        body: "Tell shoppers what makes your products special: where they come from, how they are made and who makes them.",
        ctaLabel: "Learn more",
        ctaHref: "/about",
        background: "none",
      },
      render: props => <ImageWithText {...props} />,
    },

    Features: {
      label: "Features / benefits",
      fields: {
        title: { type: "text", label: "Heading" },
        style: { type: "radio", label: "Style", options: radio([["Plain", "plain"], ["Cards", "cards"]]) },
        items: {
          type: "array",
          label: "Items",
          max: 8,
          getItemSummary: item => item.title || "Item",
          defaultItemProps: { icon: "star", title: "New benefit", text: "" },
          arrayFields: {
            icon: { type: "select", label: "Icon", options: FEATURE_ICON_OPTIONS },
            title: { type: "text", label: "Title" },
            text: { type: "textarea", label: "Text" },
          },
        },
      },
      defaultProps: {
        title: "",
        style: "plain",
        items: [
          { icon: "truck", title: "Fast delivery", text: "Dispatched within 48 hours" },
          { icon: "return", title: "Easy returns", text: "30 days to change your mind" },
          { icon: "shield", title: "Secure checkout", text: "Card, OPay and more" },
          { icon: "chat", title: "Real support", text: "Chat with us on WhatsApp" },
        ],
      },
      render: props => <Features {...props} />,
    },

    Testimonials: {
      label: "Testimonials",
      fields: {
        title: { type: "text", label: "Heading" },
        style: { type: "radio", label: "Style", options: radio([["Cards", "cards"], ["Single quote", "quote"]]) },
        items: {
          type: "array",
          label: "Reviews",
          max: 9,
          getItemSummary: item => item.name || "Review",
          defaultItemProps: { quote: "", name: "", detail: "" },
          arrayFields: {
            quote: { type: "textarea", label: "Quote" },
            name: { type: "text", label: "Name" },
            detail: { type: "text", label: "Detail (e.g. city or product)" },
          },
        },
      },
      defaultProps: {
        title: "What customers say",
        style: "cards",
        items: [
          { quote: "Add a real review from one of your customers here.", name: "Customer name", detail: "City" },
        ],
      },
      render: props => <Testimonials {...props} />,
    },

    Faq: {
      label: "FAQ",
      fields: {
        title: { type: "text", label: "Heading" },
        items: {
          type: "array",
          label: "Questions",
          max: 20,
          getItemSummary: item => item.question || "Question",
          defaultItemProps: { question: "New question", answer: "" },
          arrayFields: {
            question: { type: "text", label: "Question" },
            answer: { type: "textarea", label: "Answer" },
          },
        },
      },
      defaultProps: {
        title: "Frequently asked questions",
        items: [
          { question: "How long does delivery take?", answer: "Most orders arrive within 2–4 working days." },
          { question: "Can I return an item?", answer: "Yes, within 30 days of delivery." },
        ],
      },
      render: props => <Faq {...props} />,
    },

    Gallery: {
      label: "Image gallery",
      fields: {
        title: { type: "text", label: "Heading" },
        images: {
          type: "array",
          label: "Images",
          max: 24,
          getItemSummary: (item, index) => item.alt || `Image ${(index ?? 0) + 1}`,
          defaultItemProps: { url: "", alt: "" },
          arrayFields: {
            url: imageField("Image"),
            alt: { type: "text", label: "Description (for screen readers)" },
          },
        },
        columns: { type: "radio", label: "Columns", options: radio<number>([["2", 2], ["3", 3], ["4", 4]]) },
        aspect: { type: "radio", label: "Shape", options: radio([["Square", "square"], ["Portrait", "portrait"], ["Landscape", "landscape"]]) },
      },
      defaultProps: { title: "", images: [], columns: 3, aspect: "square" },
      render: ({ puck, ...props }) => <Gallery {...props} isEditing={puck.isEditing} />,
    },

    CallToAction: {
      label: "Call to action",
      fields: {
        heading: { type: "text", label: "Heading" },
        text: { type: "textarea", label: "Text" },
        primaryLabel: { type: "text", label: "Button text" },
        primaryHref: linkField("Button link"),
        secondaryLabel: { type: "text", label: "Second button text (optional)" },
        secondaryHref: linkField("Second button link"),
        style: { type: "radio", label: "Style", options: radio([["Banner", "banner"], ["Boxed", "boxed"], ["Image", "image"]]) },
        imageUrl: imageField("Background image"),
      },
      defaultProps: {
        heading: "Ready to treat yourself?",
        text: "New arrivals every week. Free delivery on orders over £40.",
        primaryLabel: "Shop now",
        primaryHref: "/products",
        secondaryLabel: "",
        secondaryHref: "",
        style: "banner",
        imageUrl: "",
      },
      resolveFields: (data, { fields }) => ({ ...fields, imageUrl: { ...imageField("Background image"), visible: data.props.style === "image" } }),
      render: props => <CallToAction {...props} />,
    },

    ContactForm: {
      label: "Contact form",
      fields: {
        heading: { type: "text", label: "Heading" },
        text: { type: "textarea", label: "Text" },
        showPhone: { type: "radio", label: "Phone number", options: [{ label: "Ask for it", value: true }, { label: "Don't ask", value: false }] },
        buttonLabel: { type: "text", label: "Button text" },
        successMessage: { type: "textarea", label: "Message after sending" },
      },
      defaultProps: {
        heading: "Get in touch",
        text: "Questions about an order or a product? Send us a message and we'll reply by email.",
        showPhone: false,
        buttonLabel: "Send message",
        successMessage: "Thanks, your message has been sent. We'll get back to you soon.",
      },
      // Only the section's own props: Puck's `puck` prop holds functions, which can't cross into a client component.
      render: ({ heading, text, showPhone, buttonLabel, successMessage }) => (
        <ContactForm heading={heading} text={text} showPhone={showPhone} buttonLabel={buttonLabel} successMessage={successMessage} />
      ),
    },

    Spacer: {
      label: "Spacer / divider",
      fields: {
        size: { type: "radio", label: "Height", options: radio([["Small", "small"], ["Medium", "medium"], ["Large", "large"]]) },
        divider: { type: "radio", label: "Line", options: [{ label: "Show line", value: true }, { label: "No line", value: false }] },
      },
      defaultProps: { size: "medium", divider: false },
      render: props => <Spacer {...props} />,
    },

    RichText: {
      label: "Text",
      fields: {
        heading: { type: "text", label: "Heading" },
        body: { type: "textarea", label: "Text" },
        align: {
          type: "radio",
          label: "Alignment",
          options: [
            { label: "Left", value: "left" },
            { label: "Centre", value: "center" },
          ],
        },
        width: {
          type: "radio",
          label: "Width",
          options: [
            { label: "Narrow", value: "narrow" },
            { label: "Wide", value: "wide" },
          ],
        },
      },
      defaultProps: {
        heading: "Our story",
        body: "Tell shoppers who you are, what you sell and why they will love it.",
        align: "center",
        width: "narrow",
      },
      render: props => <RichText {...props} />,
    },
  },
};

/** Starter document for a new home page. */
export const STARTER_HOME: { root: { props: RootProps }; content: { type: keyof Components; props: Record<string, unknown> }[] } = {
  root: { props: { title: "Home", theme: { preset: "classic" } } },
  content: [
    { type: "Hero", props: { id: "Hero-starter", ...builderConfig.components.Hero.defaultProps } },
    { type: "ProductGrid", props: { id: "ProductGrid-starter", ...builderConfig.components.ProductGrid.defaultProps } },
    { type: "Features", props: { id: "Features-starter", ...builderConfig.components.Features.defaultProps } },
    { type: "RichText", props: { id: "RichText-starter", ...builderConfig.components.RichText.defaultProps } },
  ],
};
