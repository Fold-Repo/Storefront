/**
 * Dynamic Storefront Page Route
 * 
 * This route handles all storefront pages (homepage, products, cart, etc.)
 * It loads the page HTML from storage and injects dynamic data.
 */

import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { loadStorefrontPage, loadStorefrontConfig, loadStorefrontSharedLayout } from '@/services/storefront';
import { injectDynamicData } from '@/lib/dataInjector';
import { getPageSettingByRoute, getPageContent, getPageSettingsByStorefront, PageSetting } from '@/services/pageSettings';
import { API_BASE_URL, ENDPOINT } from '@/constants/api';
import { getSharedFooterHtml } from '@/services/ai';
import { PreviewLinkError, catalogApi } from '@/builder/catalogApi';
import { StorefrontV2Page } from '@/builder/StorefrontV2Page';
import { renderShopPage, shopPageMetadata } from '@/builder/commerce/shopRoutes';
import { EMPTY_NAVIGATION, type RootProps, type StoreChromeData, type StorefrontSummary } from '@/builder/types';
import type { Metadata } from 'next';

interface StorefrontPageProps {
  params: Promise<{
    path: string[];
  }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Draft preview token from `?preview=`, set by the builder's Preview button. */
async function previewToken(searchParams: StorefrontPageProps['searchParams']): Promise<string | null> {
  const value = (await searchParams)?.preview;
  return typeof value === 'string' && value ? value : null;
}

function chromeOf(storefront: StorefrontSummary | null, navigation = storefront?.navigation): StoreChromeData | undefined {
  if (!storefront) return undefined;
  return { name: storefront.name, logo: storefront.logo, navigation: navigation ?? EMPTY_NAVIGATION, accounts: Boolean(storefront.accounts) };
}

/**
 * SEO for pages built with the v2 builder: title, description, share image and
 * noindex come from the page's root fields. Legacy HTML pages keep their own tags.
 * Uses the same cached requests as the page render, so it costs no extra API calls.
 */
export async function generateMetadata({ params, searchParams }: StorefrontPageProps): Promise<Metadata> {
  const { path } = await params;
  const storefrontId = (await headers()).get('x-storefront-id');
  if (!storefrontId) return {};
  // Draft previews must never be indexed or shared as the real page.
  if (await previewToken(searchParams)) return { title: 'Preview', robots: { index: false, follow: false } };
  const pagePath = path && path.length > 0 ? `/${path.join('/')}` : '/';
  const v2Page = await catalogApi.publishedPage(storefrontId, pagePath, { revalidate: 300 }).catch(() => null);
  if (!v2Page) return (await shopPageMetadata(storefrontId, pagePath).catch(() => null)) ?? {};
  const storefront = await catalogApi.storefront(storefrontId, { revalidate: 300 }).catch(() => null);
  const root = (v2Page.data.root?.props ?? {}) as RootProps;
  const storeName = storefront?.name;
  const pageTitle = root.title?.trim() || v2Page.title || storeName || undefined;
  const title = pageTitle && storeName && pageTitle !== storeName ? `${pageTitle} | ${storeName}` : pageTitle;
  const description = root.description?.trim() || undefined;
  const images = root.ogImage ? [{ url: root.ogImage }] : storefront?.logo ? [{ url: storefront.logo }] : undefined;
  return {
    title: title ? { absolute: title } : undefined,
    description,
    openGraph: { title, description, siteName: storeName, images, type: 'website' },
    twitter: { card: images ? 'summary_large_image' : 'summary', title, description },
    robots: root.noIndex ? { index: false, follow: true } : undefined,
    icons: storefront?.logo ? { icon: storefront.logo } : undefined,
  };
}

export default async function StorefrontPage({ params, searchParams }: StorefrontPageProps) {
  const promisedParams = await params;
  const headersList = await headers();
  const storefrontId = headersList.get('x-storefront-id');
  const isCustomDomain = headersList.get('x-is-custom-domain') === 'true';

  // Log for debugging
  if (process.env.NODE_ENV === 'development') {
    console.log('🏪 Storefront page request:', {
      storefrontId,
      isCustomDomain,
      path: promisedParams.path,
      headers: {
        'x-storefront-id': storefrontId,
        'x-storefront-subdomain': headersList.get('x-storefront-subdomain'),
      }
    });
  }

  if (!storefrontId) {
    console.error('❌ No storefront ID in headers');
    notFound();
  }

  // Determine page path (pretty URL - no .html extension)
  const pagePath = promisedParams.path && promisedParams.path.length > 0
    ? `/${promisedParams.path.join('/')}`
    : '/';

  if (process.env.NODE_ENV === 'development') {
    console.log('📄 Resolved page path:', { pagePath, rawPath: promisedParams.path });
  }

  // Draft preview link from the builder: render the saved draft with the draft theme.
  const token = await previewToken(searchParams);
  const previewResult = token
    ? await catalogApi.previewPage(storefrontId, pagePath, token).then(
        page => ({ page, expired: false }),
        error => {
          if (!(error instanceof PreviewLinkError)) console.error('Storefront v2 preview failed:', error);
          return { page: null, expired: error instanceof PreviewLinkError };
        },
      )
    : null;
  const previewExpired = previewResult?.expired ?? false;
  const preview = previewResult?.page;
  if (preview) {
    const storefront = await catalogApi.storefront(storefrontId, { revalidate: 300 }).catch(() => null);
    return (
      <StorefrontV2Page
        storefrontKey={storefrontId}
        document={preview.data}
        theme={preview.theme}
        store={chromeOf(storefront, preview.navigation)}
        preview={{}}
      />
    );
  }

  // Storefront v2: a page published from the new builder wins over the legacy HTML site.
  // Cached for 5 min, but publishing clears the cache tag so changes show immediately.
  // Any backend error falls through to the legacy renderer so live stores keep working.
  const v2Page = await catalogApi.publishedPage(storefrontId, pagePath, { revalidate: 300 }).catch(error => {
    console.error('Storefront v2 lookup failed, using legacy renderer:', error);
    return null;
  });
  if (v2Page) {
    const storefront = await catalogApi.storefront(storefrontId, { revalidate: 300 }).catch(() => null);
    return (
      <StorefrontV2Page
        storefrontKey={storefrontId}
        document={v2Page.data}
        theme={storefront?.theme ?? null}
        store={chromeOf(storefront)}
        currency={storefront?.currency ?? null}
        preview={previewExpired ? { expired: true } : undefined}
      />
    );
  }

  // v2 stores get built-in shop pages (catalogue, product, cart, checkout, order confirmation).
  const shopPage = await renderShopPage(storefrontId, pagePath, (await searchParams) ?? {}, notFound);
  if (shopPage) return shopPage;

  // Load storefront configuration
  const config = await loadStorefrontConfig(storefrontId);

  if (!config) {
    console.error('❌ Storefront config not found for:', storefrontId);
    notFound();
  }

  if (process.env.NODE_ENV === 'development') {
    console.log('✅ Storefront config loaded:', {
      companyName: config.companyName,
      subdomain: config.subdomain
    });
  }

  // Load shared layout early so we can use it for composition and for generic pages
  const sharedLayout = await loadStorefrontSharedLayout(storefrontId);
  const hasHeader = sharedLayout.header != null && String(sharedLayout.header).trim() !== '';
  const hasFooter = sharedLayout.footer != null && String(sharedLayout.footer).trim() !== '';
  // When using shared layout but footer is missing/empty, use default footer so the page always shows a footer
  const layoutHeader = hasHeader ? sharedLayout.header! : null;
  const layoutFooter = hasFooter
    ? sharedLayout.footer!
    : (hasHeader
        ? getSharedFooterHtml({
            companyName: config.companyName,
            businessNiche: config.businessNiche,
            description: config.companyName + ' store',
          })
        : null);
  const useSharedLayoutWithDefaults = layoutHeader != null && layoutFooter != null;

  // Check if this is a custom page (testimonial, about, contact, etc.)
  const pageSetting = await getPageSettingByRoute(storefrontId, pagePath, true, config.userId);

  let pageType: string;
  let pageData: { html: string; css: string; metadata?: { title: string; description: string } };
  let customPageContent: any = null;

  if (pageSetting) {
    // Custom page (testimonial, about, etc.)
    pageType = pageSetting.pageType;

    // Try to load custom page HTML, fallback to default page type
    pageData = await loadStorefrontPage(storefrontId, pageType) as any;

    // If custom page HTML doesn't exist, try to load from default pages
    if (!pageData) {
      // Try common page types as fallback
      const fallbackTypes = ['testimonial', 'about', 'contact'];
      for (const fallbackType of fallbackTypes) {
        if (pageType.includes(fallbackType)) {
          pageData = await loadStorefrontPage(storefrontId, fallbackType) as any;
          if (pageData) break;
        }
      }
    }

    // If still no page data, use a generic template (body-only when using shared layout)
    if (!pageData) {
      pageData = {
        html: generateGenericPageHTML(pageType, pageSetting, useSharedLayoutWithDefaults),
        css: '',
        metadata: {
          title: pageSetting.settings.metaTitle || pageType,
          description: pageSetting.settings.metaDescription || '',
        },
      };
    }

    // Fetch content for custom page
    if (pageSetting.contentType === 'dynamic') {
      customPageContent = await getPageContent(pageSetting);
    } else if (pageSetting.contentType === 'static') {
      customPageContent = pageSetting.dataSource?.staticData || null;
    }
  } else {
    // Standard page (homepage, products, cart, etc.)
    pageType = getPageTypeFromPath(pagePath);
    const loaded = await loadStorefrontPage(storefrontId, pageType);
    if (!loaded) notFound();
    pageData = loaded;
  }

  // Fetch dynamic data based on page type (pass config so we can use businessId for backend API)
  const dynamicData = await fetchDynamicDataForPage(
    storefrontId,
    pageType,
    pagePath,
    customPageContent,
    config
  );

  // Inject dynamic data into HTML
  const finalData = { ...dynamicData };
  finalData.menu = generateMenuHTML(dynamicData.menu || [], config);

  // Use shared header/footer when available; otherwise use full page HTML (legacy)
  let htmlToInject: string;
  if (useSharedLayoutWithDefaults && layoutHeader && layoutFooter) {
    htmlToInject = layoutHeader + pageData.html + layoutFooter;
  } else {
    htmlToInject = pageData.html;
  }

  const renderedHTML = injectDynamicData(
    htmlToInject,
    finalData,
    config
  );

  // Return rendered HTML
  return (
    <div
      dangerouslySetInnerHTML={{ __html: renderedHTML }}
      suppressHydrationWarning
    />
  );
}

/**
 * Get page type from URL path
 * Handles pretty URLs without .html extension
 */
function getPageTypeFromPath(path: string): string {
  // Normalize path (remove trailing slash except for root)
  const normalizedPath = path === '/' ? '/' : path.replace(/\/$/, '');

  const pathMap: Record<string, string> = {
    '/': 'homepage',
    '/categories': 'categories',
    '/products': 'products',
    '/cart': 'cart',
    '/checkout': 'checkout',
    '/account': 'account',
    '/search': 'search',
  };

  // Check exact match first
  if (pathMap[normalizedPath]) {
    return pathMap[normalizedPath];
  }

  // Check for product detail (e.g., /products/slug)
  if (normalizedPath.startsWith('/products/')) {
    return 'product-detail';
  }

  // Check for category detail (e.g., /categories/slug)
  if (normalizedPath.startsWith('/categories/')) {
    return 'category-detail';
  }

  // If it's a simple one-level path like /about, try to use the path name as type
  if (normalizedPath.startsWith('/') && !normalizedPath.includes('/', 1)) {
    return normalizedPath.substring(1);
  }

  // Default to homepage
  return 'homepage';
}

/**
 * Generate generic HTML for custom pages that don't have generated HTML.
 * When useSharedLayout is true, returns only the main content fragment (no document/header/footer).
 */
function generateGenericPageHTML(pageType: string, pageSetting: any, useSharedLayout?: boolean): string {
  const title = pageSetting.settings.metaTitle || pageType;

  const mainContent = `
    <main>
      <h1>${title}</h1>
      <div class="page-content">
        {{content}}
      </div>
    </main>
  `;

  if (useSharedLayout) {
    return mainContent;
  }

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${title}</title>
      <meta name="description" content="${pageSetting.settings.metaDescription || ''}">
    </head>
    <body>
      <header>
        <nav>{{menu}}</nav>
      </header>
      ${mainContent}
      <footer>
        {{footerLinks}}
      </footer>
    </body>
    </html>
  `;
}

/**
 * Fetch dynamic data for a specific page
 * Uses backend product API when config.businessId (or config.userId) is available.
 */
async function fetchDynamicDataForPage(
  storefrontId: string,
  pageType: string,
  pagePath: string,
  customPageContent?: any,
  config?: { businessId?: string | number; userId?: string } | null
): Promise<Record<string, any>> {
  const data: Record<string, any> = {};
  const businessId = config?.businessId ?? config?.userId;

  try {
    // Fetch common data (menu, footer links, featured products)
    const [menu, footerLinks, siteSettings, featuredProducts] = await Promise.all([
      fetchMenu(storefrontId),
      fetchFooterLinks(storefrontId),
      fetchSiteSettings(storefrontId),
      fetchFeaturedProducts(storefrontId, businessId),
    ]);

    data.menu = menu;
    data.footerLinks = footerLinks;
    data.siteSettings = siteSettings;
    data.featuredProducts = featuredProducts;

    // Calculate breadcrumbs from path
    const pathSegments = pagePath.split('/').filter(Boolean);
    const breadcrumbs = pathSegments.map((segment, index) => ({
      label: segment.charAt(0).toUpperCase() + segment.slice(1).replace(/-/g, ' '),
      url: '/' + pathSegments.slice(0, index + 1).join('/')
    }));

    // Add Home as the root breadcrumb
    breadcrumbs.unshift({ label: 'Home', url: '/' });
    data.breadcrumbs = breadcrumbs;

    // Handle custom pages (testimonial, about, contact, etc.)
    if (customPageContent !== null && customPageContent !== undefined) {
      // Inject custom page content
      if (pageType === 'testimonial') {
        data.testimonials = customPageContent;
        data.content = customPageContent; // Generic content placeholder
      } else {
        data.content = customPageContent;
      }
    }

    // Fetch page-specific data (products/categories from backend when businessId is set)
    switch (pageType) {
      case 'homepage':
        data.categories = await fetchCategories(storefrontId, businessId, { limit: 6 });
        break;

      case 'products':
        data.products = await fetchProducts(storefrontId, businessId, {});
        data.categories = await fetchCategories(storefrontId, businessId);
        break;

      case 'product-detail':
        const productSlug = pagePath.split('/').pop();
        data.product = await fetchProductBySlug(storefrontId, businessId, productSlug || '');
        data.relatedProducts = await fetchRelatedProducts(storefrontId, businessId, productSlug || '');
        break;

      case 'categories':
        data.categories = await fetchCategories(storefrontId, businessId);
        break;

      case 'category-detail':
        const categorySlug = pagePath.split('/').pop();
        data.category = await fetchCategoryBySlug(storefrontId, businessId, categorySlug || '');
        data.products = await fetchProducts(storefrontId, businessId, { category: categorySlug });
        break;

      case 'testimonial':
        // Testimonials are already in customPageContent
        if (!data.testimonials) {
          data.testimonials = customPageContent || [];
        }
        break;

      case 'cart':
        // Cart data is typically client-side, but we can preload
        break;

      case 'search':
        // Search results are typically client-side
        break;
    }
  } catch (error) {
    console.error('Error fetching dynamic data:', error);
    // Return empty data on error
  }

  return data;
}

// Data fetching functions (implement these based on your API)
async function fetchMenu(storefrontId: string) {
  const settings = await getPageSettingsByStorefront(storefrontId);

  // Filter only those that should be in menu
  const menuSettings = settings.filter(s => s.settings.showInMenu);

  // Map to common format
  const allItems = menuSettings.map(s => ({
    id: s.id,
    parentId: s.parentId,
    order: s.order || 0,
    label: s.settings.metaTitle || s.pageType,
    route: s.route,
    children: [] as any[]
  }));

  // Build tree
  const menuTree: any[] = [{ label: 'Home', route: '/', order: -1, children: [] }];
  const idMap = new Map();

  allItems.forEach(item => idMap.set(item.id, item));

  allItems.forEach(item => {
    if (item.parentId && idMap.has(item.parentId)) {
      idMap.get(item.parentId).children.push(item);
    } else {
      menuTree.push(item);
    }
  });

  // Sort by order
  const sortRecursive = (items: any[]) => {
    items.sort((a, b) => (a.order || 0) - (b.order || 0));
    items.forEach(item => {
      if (item.children.length > 0) sortRecursive(item.children);
    });
  };

  sortRecursive(menuTree);
  return menuTree;
}

/**
 * Generate Tailwind CSS Menu HTML
 */
function generateMenuHTML(menuItems: any[], config: any): string {
  const primaryColor = config.theme?.primaryColor || '#3b82f6';
  const isSinglePage = config.layout === 'single-page';

  const formatRoute = (route: string) => {
    if (!isSinglePage) return route;
    if (route === '/') return '#home';
    // Convert /products to #products, etc.
    return '#' + route.replace(/^\//, '');
  };

  const renderDesktopItem = (item: any) => {
    const route = formatRoute(item.route);
    if (item.children && item.children.length > 0) {
      return `
        <div class="relative group/menu">
          <button class="flex items-center gap-1 text-sm font-bold text-gray-700 hover:text-[${primaryColor}] transition-colors uppercase tracking-widest px-4 py-2">
            ${item.label}
            <svg class="w-4 h-4 transition-transform group-hover/menu:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          <div class="absolute left-0 top-full hidden group-hover/menu:block min-w-[220px] bg-white shadow-2xl border border-gray-100 rounded-2xl py-3 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
            ${item.children.map((child: any) => `
              <a href="${formatRoute(child.route)}" class="block px-6 py-2.5 text-xs font-bold text-gray-600 hover:text-[${primaryColor}] hover:bg-gray-50 transition-all uppercase tracking-widest">
                ${child.label}
              </a>
            `).join('')}
          </div>
        </div>
      `;
    }
    return `
      <a href="${route}" class="text-sm font-bold text-gray-700 hover:text-[${primaryColor}] transition-colors uppercase tracking-widest px-4 py-2">
        ${item.label}
      </a>
    `;
  };

  const renderMobileItem = (item: any) => {
    const route = formatRoute(item.route);
    if (item.children && item.children.length > 0) {
      return `
        <div class="space-y-1 py-2">
          <div class="px-6 text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">${item.label}</div>
          ${item.children.map((child: any) => `
            <a href="${formatRoute(child.route)}" class="block px-8 py-3 text-sm font-bold text-gray-600 hover:bg-gray-50 border-l-4 border-transparent hover:border-[${primaryColor}] uppercase tracking-widest">
              ${child.label}
            </a>
          `).join('')}
        </div>
      `;
    }
    return `
      <a href="${route}" class="block px-6 py-4 text-base font-black text-gray-900 hover:bg-gray-50 transition-all uppercase tracking-widest border-l-4 border-transparent hover:border-[${primaryColor}]">
        ${item.label}
      </a>
    `;
  };

  const links = menuItems.map(item => renderDesktopItem(item)).join('');
  const mobileLinks = menuItems.map(item => renderMobileItem(item)).join('');

  return `
    <nav class="bg-white/80 backdrop-blur-md sticky top-0 z-50 border-b border-gray-100 uppercase">
      <div class="container mx-auto px-4">
        <div class="flex items-center justify-between h-20">
          <!-- Logo -->
          <div class="flex-shrink-0 flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-[${primaryColor}] to-indigo-600 flex items-center justify-center shadow-lg transform -rotate-3 hover:rotate-0 transition-transform cursor-pointer">
              <span class="text-white font-black text-xl italic">${config.companyName?.charAt(0) || 'S'}</span>
            </div>
            <span class="text-xl font-black text-gray-900 tracking-tight uppercase">${config.companyName || 'Storefront'}</span>
          </div>

          <!-- Desktop Menu -->
          <div class="hidden md:flex items-center space-x-1">
            ${links}
            <button class="ml-6 px-6 py-2.5 bg-gray-900 text-white rounded-full text-xs font-black uppercase tracking-widest shadow-xl hover:bg-[${primaryColor}] hover:scale-105 transition-all">
              Shop Now
            </button>
          </div>

          <!-- Mobile Toggle -->
          <button id="mobile-menu-toggle" class="md:hidden p-2 text-gray-900 hover:bg-gray-50 rounded-xl transition-colors">
            <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M4 8h16M4 16h16"></path>
            </svg>
          </button>
        </div>
      </div>

      <!-- Mobile Menu -->
      <div id="mobile-menu" class="hidden md:hidden bg-white border-t border-gray-100 overflow-y-auto max-h-[80vh] transition-all duration-300 shadow-2xl">
        <div class="py-4 space-y-1">
          ${mobileLinks}
          <div class="px-6 py-6 border-t border-gray-50">
            <button class="w-full py-4 bg-gray-900 text-white rounded-2xl font-black uppercase tracking-widest text-sm shadow-xl active:scale-95 transition-all">
              Shop Now
            </button>
          </div>
        </div>
      </div>

      <script>
        (function() {
          const toggle = document.getElementById('mobile-menu-toggle');
          const menu = document.getElementById('mobile-menu');
          if (toggle && menu) {
            toggle.addEventListener('click', () => {
              menu.classList.toggle('hidden');
            });
          }
        })();
      </script>
    </nav>
  `;
}

async function fetchFooterLinks(storefrontId: string) {
  // TODO: Implement API call to fetch footer links
  return [];
}

async function fetchSiteSettings(storefrontId: string) {
  // TODO: Implement API call to fetch site settings
  return {};
}

/** Map backend product to storefront shape (id, name, price, image, description) */
function mapProduct(p: any) {
  const price = p.productPrice ?? p.price ?? p.product_price ?? 0;
  return {
    id: String(p.id ?? p.product_id),
    name: p.name ?? p.product_name ?? p.title ?? '',
    price: typeof price === 'number' ? price.toFixed(2) : String(price),
    image: p.images?.[0]?.url ?? p.image ?? p.images ?? '',
    description: p.description ?? p.note ?? ''
  };
}

async function fetchFeaturedProducts(storefrontId: string, businessId?: string | number) {
  if (businessId == null) return [];
  try {
    const url = `${API_BASE_URL}${ENDPOINT.STOREFRONT.PRODUCTS(businessId)}&limit=4`;
    const res = await fetch(url, { next: { revalidate: 60 } });
    if (!res.ok) return [];
    const json = await res.json();
    const products = Array.isArray(json) ? json : json?.data ?? json?.products ?? [];
    return products.slice(0, 4).map(mapProduct);
  } catch (error) {
    console.error('Error fetching featured products from backend:', error);
    return [];
  }
}

async function fetchCategories(storefrontId: string, businessId?: string | number, options?: { limit?: number }) {
  if (businessId == null) return [];
  try {
    const url = `${API_BASE_URL}${ENDPOINT.STOREFRONT.CATEGORIES(businessId)}`;
    const res = await fetch(url, { next: { revalidate: 60 } });
    if (!res.ok) return [];
    const json = await res.json();
    const categories = Array.isArray(json) ? json : json?.data ?? json?.categories ?? [];
    const mapped = categories.map((c: any) => ({
      id: String(c.id ?? c.category_id ?? c.slug ?? c.name),
      name: c.name ?? (typeof c === 'string' ? c : ''),
      slug: c.slug ?? c.name?.toLowerCase?.()?.replace(/\s+/g, '-') ?? String(c.id ?? c.category_id ?? '')
    }));
    return options?.limit ? mapped.slice(0, options.limit) : mapped;
  } catch (error) {
    console.error('Error fetching categories from backend:', error);
    return [];
  }
}

async function fetchProducts(storefrontId: string, businessId?: string | number, filters?: { category?: string }) {
  if (businessId == null) return [];
  try {
    let url = `${API_BASE_URL}${ENDPOINT.STOREFRONT.PRODUCTS(businessId)}`;
    if (filters?.category) url += `&category=${encodeURIComponent(filters.category)}`;
    const res = await fetch(url, { next: { revalidate: 60 } });
    if (!res.ok) return [];
    const json = await res.json();
    const products = Array.isArray(json) ? json : json?.data ?? json?.products ?? [];
    return products.map(mapProduct);
  } catch (error) {
    console.error('Error fetching products from backend:', error);
    return [];
  }
}

async function fetchProductBySlug(storefrontId: string, businessId?: string | number, slug?: string) {
  if (businessId == null || !slug) return null;
  try {
    // Backend may use id or slug; try by id if slug is numeric
    const id = slug.match(/^\d+$/) ? slug : slug;
    const url = `${API_BASE_URL}${ENDPOINT.STOREFRONT.PRODUCT_BY_ID(businessId, id)}`;
    const res = await fetch(url, { next: { revalidate: 60 } });
    if (!res.ok) return null;
    const p = await res.json();
    const product = p?.data ?? p;
    if (!product) return null;
    return mapProduct(product);
  } catch (error) {
    console.error('Error fetching product from backend:', error);
    return null;
  }
}

async function fetchRelatedProducts(storefrontId: string, businessId?: string | number, _productSlug?: string) {
  if (businessId == null) return [];
  try {
    const url = `${API_BASE_URL}${ENDPOINT.STOREFRONT.PRODUCTS(businessId)}&limit=4`;
    const res = await fetch(url, { next: { revalidate: 60 } });
    if (!res.ok) return [];
    const json = await res.json();
    const products = Array.isArray(json) ? json : json?.data ?? json?.products ?? [];
    return products.slice(0, 4).map(mapProduct);
  } catch (error) {
    console.error('Error fetching related products from backend:', error);
    return [];
  }
}

async function fetchCategoryBySlug(storefrontId: string, businessId?: string | number, slug?: string) {
  if (businessId == null || !slug) return null;
  try {
    const categories = await fetchCategories(storefrontId, businessId);
    return categories.find((c: any) => c.slug === slug || c.id === slug) ?? null;
  } catch (error) {
    console.error('Error fetching category by slug:', error);
    return null;
  }
}
