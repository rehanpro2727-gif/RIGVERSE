// RIGVERSE — Retailer Routing Engine
// Decides which retailer to use for each component and builds cart URLs.
// No orders are placed on behalf of the user. Each retailer tab opens their
// own checkout; the customer pays and confirms there.

export type RetailerId = 'amazon_in' | 'flipkart' | 'mdcomputers' | 'primeabgb' | 'vedant' | 'unknown';

export interface RetailerConfig {
  id: RetailerId;
  name: string;
  domain: string;
  color: string;          // brand accent for UI chips
  logoInitials: string;
  affiliateTag?: string;  // set your tags here when registered
  supportsMultiCart: boolean; // can open multiple ASINs in one cart URL
}

export const RETAILERS: Record<RetailerId, RetailerConfig> = {
  amazon_in: {
    id: 'amazon_in',
    name: 'Amazon',
    domain: 'amazon.in',
    color: '#FF9900',
    logoInitials: 'AMZ',
    affiliateTag: process.env.NEXT_PUBLIC_AMAZON_AFFILIATE_TAG ?? '',
    supportsMultiCart: true,
  },
  flipkart: {
    id: 'flipkart',
    name: 'Flipkart',
    domain: 'flipkart.com',
    color: '#2874F0',
    logoInitials: 'FK',
    affiliateTag: process.env.NEXT_PUBLIC_FLIPKART_AFFILIATE_TAG ?? '',
    supportsMultiCart: false,
  },
  mdcomputers: {
    id: 'mdcomputers',
    name: 'MD Computers',
    domain: 'mdcomputers.in',
    color: '#E63329',
    logoInitials: 'MDC',
    supportsMultiCart: false,
  },
  primeabgb: {
    id: 'primeabgb',
    name: 'PrimeABGB',
    domain: 'primeabgb.com',
    color: '#F5A623',
    logoInitials: 'PAB',
    supportsMultiCart: false,
  },
  vedant: {
    id: 'vedant',
    name: 'Vedant Computers',
    domain: 'vedantcomputers.com',
    color: '#6C63FF',
    logoInitials: 'VDT',
    supportsMultiCart: false,
  },
  unknown: {
    id: 'unknown',
    name: 'Unknown',
    domain: '',
    color: '#888',
    logoInitials: '?',
    supportsMultiCart: false,
  },
};

// ---------------------------------------------------------------------------
// Seller name → RetailerId mapping
// The seller names come from price snapshots (sellerName field).
// Add more mappings as your catalog grows.
// ---------------------------------------------------------------------------
const SELLER_NAME_MAP: Record<string, RetailerId> = {
  amazon: 'amazon_in',
  'amazon in': 'amazon_in',
  'amazon.in': 'amazon_in',
  flipkart: 'flipkart',
  'flipkart.com': 'flipkart',
  mdcomputers: 'mdcomputers',
  'md computers': 'mdcomputers',
  primeabgb: 'primeabgb',
  vedant: 'vedant',
  'vedant computers': 'vedant',
};

export function sellerNameToRetailerId(name: string): RetailerId {
  const key = name.toLowerCase().trim();
  return SELLER_NAME_MAP[key] ?? 'unknown';
}

// ---------------------------------------------------------------------------
// Cart URL builders
// ---------------------------------------------------------------------------

/**
 * Amazon multi-item cart URL.
 * Supports up to 3 ASINs in a single URL per Amazon's spec.
 * https://www.amazon.in/gp/aws/cart/add.html?ASIN.1=...&Quantity.1=1&...
 */
export function buildAmazonCartUrl(
  items: { asin: string; qty?: number }[],
  affiliateTag?: string,
): string {
  const base = 'https://www.amazon.in/gp/aws/cart/add.html';
  const params = new URLSearchParams();
  items.slice(0, 3).forEach(({ asin, qty = 1 }, i) => {
    params.set(`ASIN.${i + 1}`, asin);
    params.set(`Quantity.${i + 1}`, String(qty));
  });
  const tag = affiliateTag || RETAILERS.amazon_in.affiliateTag;
  if (tag) params.set('AssociateTag', tag);
  return `${base}?${params.toString()}`;
}

/**
 * Flipkart affiliate product link.
 * Flipkart has no multi-cart URL; we open one tab per product with an affiliate tag.
 */
export function buildFlipkartLink(productUrl: string, affiliateTag?: string): string {
  try {
    const url = new URL(productUrl);
    const tag = affiliateTag || RETAILERS.flipkart.affiliateTag;
    if (tag) url.searchParams.set('affid', tag);
    return url.toString();
  } catch {
    return productUrl;
  }
}

/**
 * Generic product page link with an optional affiliate tag appended as a
 * query param (best-effort — most stores don't have formal affiliate programs).
 */
export function buildGenericLink(productUrl: string): string {
  return productUrl;
}
