/**
 * Next.js Proxy for Subdomain/Domain Routing
 * 
 * This proxy:
 * 1. Detects subdomain or custom domain
 * 2. Loads the appropriate storefront configuration
 * 3. Routes to the storefront pages
 */

import { NextRequest, NextResponse } from 'next/server';

// Main domain (your platform domain): stores live at <handle>.<MAIN_DOMAIN>.
const MAIN_DOMAIN = process.env.NEXT_PUBLIC_MAIN_DOMAIN || process.env.MAIN_DOMAIN || 'storefonte.com';
const STOREFRONT_DOMAIN = process.env.NEXT_PUBLIC_STOREFRONT_DOMAIN || process.env.STOREFRONT_DOMAIN || MAIN_DOMAIN;
// Earlier platform domains whose store subdomains keep working (comma-separated).
const LEGACY_DOMAINS = (process.env.NEXT_PUBLIC_LEGACY_DOMAINS ?? 'dfoldlab.co.uk')
    .split(',')
    .map(d => d.trim().toLowerCase())
    .filter(Boolean);
const PLATFORM_DOMAINS = Array.from(new Set([MAIN_DOMAIN, STOREFRONT_DOMAIN, ...LEGACY_DOMAINS])).filter(d => d !== 'localhost');
// Subdomains of a platform domain that are never stores (stores.<domain> is where merchants' own domains point).
const RESERVED_SUBDOMAINS = new Set(['www', 'app', 'api', 'stores']);

export default async function middleware(request: NextRequest) {
    return proxy(request);
}

export async function proxy(request: NextRequest) {
    const url = request.nextUrl.clone();
    const hostname = request.headers.get('host') || '';

    // Log for debugging (remove in production)
    if (process.env.NODE_ENV === 'development') {
        console.log('🔍 Proxy check:', { hostname, pathname: url.pathname, MAIN_DOMAIN });
    }

    // Skip proxy for:
    // - API routes
    // - Static files
    // - _next files
    if (
        url.pathname.startsWith('/api') ||
        url.pathname.startsWith('/_next') ||
        url.pathname.startsWith('/static') ||
        url.pathname.includes('.')
    ) {
        return NextResponse.next();
    }

    // Skip for main platform routes (dashboard, auth, etc.)
    const platformRoutes = [
        '/dashboard',
        '/signin',
        '/signup',
        '/forgot-password',
        '/reset-password',
        '/verify',
        '/editor',
        '/builder',
    ];

    if (platformRoutes.some(route => url.pathname.startsWith(route))) {
        return NextResponse.next();
    }

    // Extract subdomain or check if it's a custom domain
    const hostWithoutPort = hostname.split(':')[0];
    const isLocalhost = hostWithoutPort === 'localhost' || hostWithoutPort === '127.0.0.1';

    // Check for subdomain.localhost pattern (e.g., bukaxp.localhost)
    const isSubdomainLocalhost = hostWithoutPort.endsWith('.localhost');
    const localhostSubdomain = isSubdomainLocalhost ? hostWithoutPort.replace('.localhost', '') : null;

    // Improved subdomain extraction: handle localhost and production domains
    // For subdomain.localhost pattern in development, extract the subdomain
    const subdomain = localhostSubdomain || (isLocalhost ? null : extractSubdomain(hostname));

    // Also treat .netlify.app technical domains as the main domain to avoid misrouting
    // We also check a hardcoded fallback if MAIN_DOMAIN is missing or set to localhost
    const isMainDomain = PLATFORM_DOMAINS.some(d => hostWithoutPort === d || hostWithoutPort === `www.${d}`) ||
        hostWithoutPort.endsWith('.netlify.app');

    // Log for debugging
    if (process.env.NODE_ENV === 'development') {
        console.log('🔍 Subdomain extraction:', {
            hostname,
            hostWithoutPort,
            MAIN_DOMAIN,
            subdomain,
            isLocalhost,
            isSubdomainLocalhost,
            localhostSubdomain,
            isMainDomain
        });
    }

    // If it's localhost or main domain with no subdomain, it's the main platform
    if ((isLocalhost || isMainDomain) && !subdomain) {
        if (process.env.NODE_ENV === 'development') {
            console.log('✅ Main platform route, skipping proxy');
        }
        return NextResponse.next();
    }

    // Check if it's a custom domain (not localhost, not main domain, no subdomain pattern)
    const isCustomDomain = !isLocalhost && !isMainDomain && !subdomain &&
        !hostWithoutPort.endsWith('.netlify.app') &&
        !PLATFORM_DOMAINS.some(d => hostWithoutPort === d || hostWithoutPort.endsWith(`.${d}`));

    // If no subdomain and not a custom domain, it's the main platform
    if (!subdomain && !isCustomDomain) {
        if (process.env.NODE_ENV === 'development') {
            console.log('✅ No subdomain found, skipping proxy');
        }
        return NextResponse.next();
    }

    // Determine storefront identifier
    const storefrontId = subdomain || hostname;

    // Log storefront routing
    if (process.env.NODE_ENV === 'development') {
        console.log('🚀 Routing to storefront:', { storefrontId, subdomain, isCustomDomain, pathname: url.pathname });
    }

    // Add storefront context to request headers
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-storefront-id', storefrontId);
    requestHeaders.set('x-storefront-subdomain', subdomain || '');
    requestHeaders.set('x-is-custom-domain', isCustomDomain ? 'true' : 'false');

    // Rewrite to storefront route
    url.pathname = `/storefront${url.pathname === '/' ? '' : url.pathname}`;

    if (process.env.NODE_ENV === 'development') {
        console.log('📝 Rewriting to:', url.pathname);
    }

    return NextResponse.rewrite(url, {
        request: {
            headers: requestHeaders,
        },
    });
}

/**
 * Store handle from <handle>.<platform domain> (current or legacy), or null.
 */
function extractSubdomain(hostname: string): string | null {
    const host = hostname.split(':')[0].toLowerCase();
    for (const domain of PLATFORM_DOMAINS) {
        if (host.endsWith(`.${domain}`)) {
            const subdomain = host.slice(0, -(domain.length + 1));
            if (subdomain && !subdomain.includes('.') && !RESERVED_SUBDOMAINS.has(subdomain)) return subdomain;
            return null;
        }
    }
    return null;
}

export const config = {
    matcher: [
        /*
         * Match all request paths except for the ones starting with:
         * - api (API routes)
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         */
        '/((?!api|_next/static|_next/image|favicon.ico).*)',
    ],
};
