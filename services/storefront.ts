/**
 * Storefront Service
 * 
 * Handles loading storefront pages and configuration from storage
 * Supports both Firebase and Supabase (with migration path)
 */

import { loadGeneratedSiteFromFirebase } from './firebase';

// Storage backend type
type StorageBackend = 'firebase' | 'supabase' | 's3';

// Get storage backend from environment
const STORAGE_BACKEND: StorageBackend =
  (process.env.NEXT_PUBLIC_STORAGE_BACKEND as StorageBackend) || 'firebase';

export interface StorefrontConfig {
  userId: string;
  userEmail: string;
  subdomain: string;
  customDomain?: string;
  companyName: string;
  businessNiche: string;
  /** Backend business id for API calls (e.g. products, categories). Falls back to userId if not set. */
  businessId?: string | number;
  theme: {
    primaryColor: string;
    fontFamily: string;
    designFeel: string;
  };
  layout: 'single-page' | 'multi-page';
  logoUrl?: string;
  status: 'active' | 'inactive' | 'suspended';
  createdAt: Date;
  updatedAt: Date;
}

export interface StorefrontPage {
  html: string;
  css: string;
  js?: string;
  metadata?: {
    title: string;
    description: string;
  };
}

/**
 * Load storefront configuration by subdomain or custom domain
 */
export async function loadStorefrontConfig(
  identifier: string
): Promise<StorefrontConfig | null> {
  switch (STORAGE_BACKEND) {
    case 'firebase':
      return await loadStorefrontConfigFromFirebase(identifier);
    case 'supabase':
      return await loadStorefrontConfigFromSupabase(identifier);
    case 's3':
      return await loadStorefrontConfigFromS3(identifier);
    default:
      return await loadStorefrontConfigFromFirebase(identifier);
  }
}

/**
 * Load a specific page for a storefront
 */
export async function loadStorefrontPage(
  storefrontId: string,
  pageType: string
): Promise<StorefrontPage | null> {
  switch (STORAGE_BACKEND) {
    case 'firebase':
      return await loadStorefrontPageFromFirebase(storefrontId, pageType);
    case 'supabase':
      return await loadStorefrontPageFromSupabase(storefrontId, pageType);
    case 's3':
      return await loadStorefrontPageFromS3(storefrontId, pageType);
    default:
      return await loadStorefrontPageFromFirebase(storefrontId, pageType);
  }
}

export interface StorefrontSharedLayout {
  header: string | null;
  footer: string | null;
}

/**
 * Load shared header and footer for a storefront (when using shared layout).
 * Returns nulls when not set (legacy full-page HTML).
 */
export async function loadStorefrontSharedLayout(
  storefrontId: string
): Promise<StorefrontSharedLayout> {
  switch (STORAGE_BACKEND) {
    case 'firebase':
      return await loadStorefrontSharedLayoutFromFirebase(storefrontId);
    case 'supabase':
      return await loadStorefrontSharedLayoutFromSupabase(storefrontId);
    case 's3':
      return await loadStorefrontSharedLayoutFromS3(storefrontId);
    default:
      return await loadStorefrontSharedLayoutFromFirebase(storefrontId);
  }
}

// Helper function to safely convert Firestore timestamps to Date
function toDate(value: any): Date {
  if (!value) return new Date();
  
  // If it's already a Date object
  if (value instanceof Date) return value;
  
  // If it's a Firestore Timestamp, call toDate()
  if (value && typeof value.toDate === 'function') {
    return value.toDate();
  }
  
  // If it's a number (timestamp in milliseconds or seconds)
  if (typeof value === 'number') {
    // If it's in seconds, convert to milliseconds
    return new Date(value > 1000000000000 ? value : value * 1000);
  }
  
  // If it's a string, try to parse it
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!isNaN(parsed.getTime())) return parsed;
  }
  
  // Fallback to current date
  return new Date();
}

// Firebase implementations
async function loadStorefrontConfigFromFirebase(
  identifier: string
): Promise<StorefrontConfig | null> {
  try {
    const { db } = await import('@/lib/firebaseConfig');
    const { collection, query, where, getDocs, limit, doc, getDoc } = await import('firebase/firestore');

    // First, try to get from user_storefronts collection by document ID (subdomain)
    // This is the new collection where storefronts are saved with subdomain as doc ID
    const userStorefrontsRef = doc(db, 'user_storefronts', identifier);
    const userStorefrontsDoc = await getDoc(userStorefrontsRef);

    if (userStorefrontsDoc.exists()) {
      const data = userStorefrontsDoc.data();
      
      return {
        userId: data.userId,
        userEmail: data.userEmail,
        subdomain: data.subdomain || identifier,
        customDomain: data.customDomain,
        companyName: data.companyName,
        businessNiche: data.businessNiche || data.businessNiche,
        businessId: data.businessId ?? data.business_id,
        theme: data.theme,
        layout: data.layout || 'multi-page',
        logoUrl: data.logoUrl,
        status: data.status || 'active',
        createdAt: toDate(data.createdAt || data.generatedAt),
        updatedAt: toDate(data.updatedAt),
      };
    }

    // Query by subdomain in storefront_sites collection (legacy)
    const sitesRef = collection(db, 'storefront_sites');

    // Try to find by subdomain first
    const subdomainQuery = query(
      sitesRef,
      where('subdomain', '==', identifier),
      limit(1)
    );

    const subdomainSnapshot = await getDocs(subdomainQuery);

    if (!subdomainSnapshot.empty) {
      const doc = subdomainSnapshot.docs[0];
      const data = doc.data();

      return {
        userId: data.userId,
        userEmail: data.userEmail,
        subdomain: data.subdomain,
        customDomain: data.customDomain,
        companyName: data.companyName,
        businessNiche: data.businessNiche,
        businessId: data.businessId ?? data.business_id,
        theme: data.theme,
        layout: data.layout || 'multi-page',
        logoUrl: data.logoUrl,
        status: data.status || 'active',
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    }

    // If not found by subdomain, try by userId
    const userIdQuery = query(
      sitesRef,
      where('userId', '==', identifier),
      limit(1)
    );

    const userIdSnapshot = await getDocs(userIdQuery);

    if (!userIdSnapshot.empty) {
      const doc = userIdSnapshot.docs[0];
      const data = doc.data();

      return {
        userId: data.userId,
        userEmail: data.userEmail,
        subdomain: data.subdomain,
        customDomain: data.customDomain,
        companyName: data.companyName,
        businessNiche: data.businessNiche,
        businessId: data.businessId ?? data.business_id,
        theme: data.theme,
        layout: data.layout || 'multi-page',
        logoUrl: data.logoUrl,
        status: data.status || 'active',
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    }

    // 3. Try by customDomain (for custom domain routing)
    const customDomainQuery = query(
      sitesRef,
      where('customDomain', '==', identifier),
      limit(1)
    );

    const customDomainSnapshot = await getDocs(customDomainQuery);

    if (!customDomainSnapshot.empty) {
      const doc = customDomainSnapshot.docs[0];
      const data = doc.data();

      return {
        userId: data.userId,
        userEmail: data.userEmail,
        subdomain: data.subdomain,
        customDomain: data.customDomain,
        companyName: data.companyName,
        businessNiche: data.businessNiche,
        businessId: data.businessId ?? data.business_id,
        theme: data.theme,
        layout: data.layout || 'multi-page',
        logoUrl: data.logoUrl,
        status: data.status || 'active',
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    }

    return null;
  } catch (error) {
    console.error('Error loading storefront config from Firebase:', error);
    return null;
  }
}

async function loadStorefrontPageFromFirebase(
  storefrontId: string,
  pageType: string
): Promise<StorefrontPage | null> {
  try {
    const { db } = await import('@/lib/firebaseConfig');
    const { collection, query, where, getDocs, limit, doc, getDoc } = await import('firebase/firestore');

    // First, try to get from user_storefronts collection by document ID (subdomain)
    const userStorefrontsRef = doc(db, 'user_storefronts', storefrontId);
    const userStorefrontsDoc = await getDoc(userStorefrontsRef);

    let siteDoc = null;
    if (userStorefrontsDoc.exists()) {
      siteDoc = userStorefrontsDoc.data();
    } else {
      // Fallback to storefront_sites collection (legacy)
      const sitesRef = collection(db, 'storefront_sites');

      // Try by subdomain first
      const subdomainQuery = query(
        sitesRef,
        where('subdomain', '==', storefrontId),
        limit(1)
      );

      const subdomainSnapshot = await getDocs(subdomainQuery);

      if (!subdomainSnapshot.empty) {
        siteDoc = subdomainSnapshot.docs[0].data();
      } else {
        // Try by userId
        const userIdQuery = query(
          sitesRef,
          where('userId', '==', storefrontId),
          limit(1)
        );

        const userIdSnapshot = await getDocs(userIdQuery);
        if (!userIdSnapshot.empty) {
          siteDoc = userIdSnapshot.docs[0].data();
        }
      }
    }

    if (!siteDoc || !siteDoc.pages) {
      return null;
    }

    // Extract the requested page
    const page = siteDoc.pages[pageType];

    if (!page) {
      return null;
    }

    return {
      html: page.html || '',
      css: page.css || '',
      js: page.js,
      metadata: page.metadata || {
        title: `${siteDoc.companyName} - ${pageType}`,
        description: '',
      },
    };
  } catch (error) {
    console.error('Error loading page from Firebase:', error);
    return null;
  }
}

async function loadStorefrontSharedLayoutFromFirebase(
  storefrontId: string
): Promise<StorefrontSharedLayout> {
  try {
    const { db } = await import('@/lib/firebaseConfig');
    const { collection, query, where, getDocs, limit, doc, getDoc } = await import('firebase/firestore');

    const userStorefrontsRef = doc(db, 'user_storefronts', storefrontId);
    const userStorefrontsDoc = await getDoc(userStorefrontsRef);

    let siteDoc = null;
    if (userStorefrontsDoc.exists()) {
      siteDoc = userStorefrontsDoc.data();
    } else {
      const sitesRef = collection(db, 'storefront_sites');
      const subdomainQuery = query(sitesRef, where('subdomain', '==', storefrontId), limit(1));
      const subdomainSnapshot = await getDocs(subdomainQuery);
      if (!subdomainSnapshot.empty) {
        siteDoc = subdomainSnapshot.docs[0].data();
      } else {
        const userIdQuery = query(sitesRef, where('userId', '==', storefrontId), limit(1));
        const userIdSnapshot = await getDocs(userIdQuery);
        if (!userIdSnapshot.empty) {
          siteDoc = userIdSnapshot.docs[0].data();
        }
      }
    }

    if (!siteDoc) {
      return { header: null, footer: null };
    }

    const header = siteDoc.sharedHeader?.html ?? null;
    const footer = siteDoc.sharedFooter?.html ?? null;
    return { header, footer };
  } catch (error) {
    console.error('Error loading shared layout from Firebase:', error);
    return { header: null, footer: null };
  }
}

// Supabase implementations (placeholder)
async function loadStorefrontConfigFromSupabase(
  identifier: string
): Promise<StorefrontConfig | null> {
  // TODO: Implement Supabase query
  return null;
}

async function loadStorefrontPageFromSupabase(
  storefrontId: string,
  pageType: string
): Promise<StorefrontPage | null> {
  // TODO: Implement Supabase query
  return null;
}

// S3 implementations (placeholder)
async function loadStorefrontConfigFromS3(
  identifier: string
): Promise<StorefrontConfig | null> {
  // TODO: Implement S3 config loading
  return null;
}

async function loadStorefrontPageFromS3(
  storefrontId: string,
  pageType: string
): Promise<StorefrontPage | null> {
  // TODO: Implement S3 page loading
  return null;
}

async function loadStorefrontSharedLayoutFromSupabase(storefrontId: string): Promise<StorefrontSharedLayout> {
  return { header: null, footer: null };
}

async function loadStorefrontSharedLayoutFromS3(storefrontId: string): Promise<StorefrontSharedLayout> {
  return { header: null, footer: null };
}
