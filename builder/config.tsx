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
import { FONTS, RADII, THEME_PRESETS, googleFontHref, resolveTheme, themeStyle } from "./theme";
import type { BuilderMetadata, CatalogCategory, RootProps, ThemeSettings } from "./types";

type Components = {
  Hero: HeroProps;
  ProductGrid: ProductGridProps;
  RichText: RichTextProps;
};

const colorField: CustomField<string | undefined> = {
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
};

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

const DATA_PROPS: (keyof ProductGridProps)[] = ["source", "category", "sort", "limit"];

/** Props filled by resolveData; never stored — the server re-resolves them on every render. */
const RESOLVED_PROPS = ["products", "loadError"];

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
    banners: { title: "Hero & banners", components: ["Hero"] },
    commerce: { title: "Products", components: ["ProductGrid"] },
    content: { title: "Content", components: ["RichText"] },
  },

  root: {
    fields: {
      title: { type: "text", label: "Page title (SEO)" },
      theme: {
        type: "object",
        label: "Theme (whole store)",
        objectFields: {
          preset: { type: "select", label: "Preset", options: options(THEME_PRESETS) },
          primaryColor: colorField,
          font: { type: "select", label: "Font", options: [{ label: "Preset font", value: undefined }, ...options(FONTS)] },
          radius: { type: "select", label: "Corners", options: [{ label: "Preset corners", value: undefined }, ...options(RADII)] },
        },
      },
    } as Fields<RootProps>,
    defaultProps: { title: "", theme: { preset: "classic" } },
    render: ({ children, theme }: { children: React.ReactNode; theme?: ThemeSettings }) => (
      <div className="sf-root" style={themeStyle(resolveTheme(theme))}>
        {/* React 19 hoists stylesheet links into <head>. */}
        <link rel="stylesheet" href={googleFontHref(theme)} precedence="default" />
        {children}
      </div>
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
        ctaHref: { type: "text", label: "Button link" },
        imageUrl: { type: "text", label: "Image URL" },
      },
      defaultProps: {
        variant: "centered",
        eyebrow: "New collection",
        title: "Everything you love, delivered",
        subtitle: "Discover products picked for you, with fast delivery and easy returns.",
        ctaLabel: "Shop now",
        ctaHref: "/products",
        imageUrl: "",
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
          ],
        },
        category: { type: "select", label: "Category", options: [] },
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
      },

      // Category dropdown is filled from the merchant's real categories.
      resolveFields: async (data, { fields, metadata }) => {
        const key = (metadata as Partial<BuilderMetadata>)?.storefrontKey;
        const categories = key ? await loadCategories(key) : [];
        return {
          ...fields,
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

        const key = (metadata as Partial<BuilderMetadata>)?.storefrontKey;
        if (!key) return { props: { ...props, products: [], loadError: "No storefront selected" } };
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
    { type: "RichText", props: { id: "RichText-starter", ...builderConfig.components.RichText.defaultProps } },
  ],
};
