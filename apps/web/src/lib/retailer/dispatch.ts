// RIGVERSE — Multi-Retailer Cart Dispatch
// Groups components by retailer, builds per-retailer cart URLs,
// and opens them in browser tabs. The user pays on each retailer's site.

import type { BuildComponent } from '@/models/build';
import type { PriceSnapshot } from '@/models/price';
import {
  RETAILERS,
  sellerNameToRetailerId,
  buildAmazonCartUrl,
  buildFlipkartLink,
  buildGenericLink,
  type RetailerId,
} from './index';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface RetailerCartItem {
  productId: string;
  productName: string;
  category: string;
  price: number;
  /** Raw product URL from the price record (the page on the retailer's site) */
  productUrl: string;
  /** Amazon ASIN, if known (extracted from amazon.in URL) */
  asin?: string;
}

export interface RetailerGroup {
  retailerId: RetailerId;
  retailerName: string;
  items: RetailerCartItem[];
  /** Pre-built URL that opens this retailer's cart / product pages */
  cartUrl: string;
  /** Total price for this retailer's items */
  subtotal: number;
  itemCount: number;
}

export interface CartDispatchPlan {
  groups: RetailerGroup[];
  totalPrice: number;
  totalItems: number;
  unroutableItems: RetailerCartItem[]; // items with no product URL
}

// ---------------------------------------------------------------------------
// ASIN extractor
// ---------------------------------------------------------------------------

function extractAsin(url: string): string | undefined {
  // Matches /dp/ASIN or /gp/product/ASIN in amazon.in URLs
  const m = url.match(/(?:\/dp\/|\/gp\/product\/)([A-Z0-9]{10})/i);
  return m ? m[1] : undefined;
}

// ---------------------------------------------------------------------------
// Core: build the dispatch plan from selected build components + snapshots
// ---------------------------------------------------------------------------

export function buildDispatchPlan(
  components: Record<string, BuildComponent | null>,
  snapshots: Record<string, PriceSnapshot>,
): CartDispatchPlan {
  const groupMap = new Map<RetailerId, RetailerCartItem[]>();
  const unroutableItems: RetailerCartItem[] = [];
  let totalPrice = 0;
  let totalItems = 0;

  const selected = Object.values(components).filter(
    (c): c is BuildComponent => c !== null && !c.hidden,
  );

  for (const comp of selected) {
    const snap = snapshots[comp.productId];

    // Find the best-price seller entry
    const bestSeller = snap?.sellers.find((s) => s.sellerId === snap.bestSellerId);

    // Try to get the product URL from the PriceRecord via the snapshot seller data.
    // The SellerPrice model doesn't carry the URL, but we stored it in PriceRecord.
    // For now we build a best-effort URL from the seller's domain.
    const sellerName = bestSeller?.sellerName ?? snap?.bestSellerName ?? '';
    const retailerId = sellerNameToRetailerId(sellerName);
    const price = bestSeller?.price ?? snap?.bestPrice ?? 0;
    const productUrl = buildBestEffortUrl(comp.productId, retailerId, sellerName);

    const item: RetailerCartItem = {
      productId: comp.productId,
      productName: comp.productId, // name resolved in UI via catalog
      category: comp.category,
      price,
      productUrl,
      asin: retailerId === 'amazon_in' ? extractAsin(productUrl) : undefined,
    };

    if (!productUrl) {
      unroutableItems.push(item);
      continue;
    }

    if (!groupMap.has(retailerId)) groupMap.set(retailerId, []);
    groupMap.get(retailerId)!.push(item);
    totalPrice += price;
    totalItems += 1;
  }

  const groups: RetailerGroup[] = [];

  for (const [retailerId, items] of groupMap.entries()) {
    const config = RETAILERS[retailerId];
    const subtotal = items.reduce((s, i) => s + i.price, 0);
    const cartUrl = buildCartUrl(retailerId, items);

    groups.push({
      retailerId,
      retailerName: config.name,
      items,
      cartUrl,
      subtotal,
      itemCount: items.length,
    });
  }

  // Sort: largest groups first so the most important tabs open first
  groups.sort((a, b) => b.itemCount - a.itemCount);

  return { groups, totalPrice, totalItems, unroutableItems };
}

// ---------------------------------------------------------------------------
// URL builder per retailer
// ---------------------------------------------------------------------------

function buildCartUrl(retailerId: RetailerId, items: RetailerCartItem[]): string {
  switch (retailerId) {
    case 'amazon_in': {
      const asins = items.filter((i) => i.asin).map((i) => ({ asin: i.asin! }));
      if (asins.length > 0) {
        return buildAmazonCartUrl(asins);
      }
      // Fallback: search link on amazon.in if no ASIN available
      const query = items[0]?.productId ?? '';
      return `https://www.amazon.in/s?k=${encodeURIComponent(query)}`;
    }

    case 'flipkart': {
      // Flipkart has no multi-cart link, so we open the first item's product page.
      // If multiple items, dispatch will open multiple tabs.
      return buildFlipkartLink(items[0]?.productUrl ?? 'https://www.flipkart.com');
    }

    default:
      return buildGenericLink(items[0]?.productUrl ?? `https://${RETAILERS[retailerId].domain}`);
  }
}

/**
 * Build a search/product URL when we don't have an exact URL in the snapshot.
 * This is the fallback path; real URLs should come from price records.
 */
function buildBestEffortUrl(productId: string, retailerId: RetailerId, sellerName: string): string {
  const config = RETAILERS[retailerId];
  if (!config.domain) return '';

  switch (retailerId) {
    case 'amazon_in':
      return `https://www.amazon.in/s?k=${encodeURIComponent(productId)}`;
    case 'flipkart':
      return `https://www.flipkart.com/search?q=${encodeURIComponent(productId)}`;
    case 'mdcomputers':
      return `https://www.mdcomputers.in/search?q=${encodeURIComponent(productId)}`;
    case 'primeabgb':
      return `https://www.primeabgb.com/search/?search=${encodeURIComponent(productId)}`;
    case 'vedant':
      return `https://www.vedantcomputers.com/search?keyword=${encodeURIComponent(productId)}`;
    default:
      return '';
  }
}

// ---------------------------------------------------------------------------
// Dispatch: open all retailer tabs
// Flipkart and others with supportsMultiCart=false open one tab per item.
// Amazon opens one tab per batch of 3 items.
// ---------------------------------------------------------------------------

export function openRetailerTabs(plan: CartDispatchPlan): void {
  for (const group of plan.groups) {
    const config = RETAILERS[group.retailerId];

    if (config.supportsMultiCart) {
      // Amazon: open one tab per batch of 3 (Amazon cart URL limit)
      const items = group.items;
      for (let i = 0; i < items.length; i += 3) {
        const batch = items.slice(i, i + 3);
        const asins = batch.filter((it) => it.asin).map((it) => ({ asin: it.asin! }));
        const url = asins.length > 0
          ? buildAmazonCartUrl(asins)
          : `https://www.amazon.in/s?k=${encodeURIComponent(batch[0]?.productId ?? '')}`;
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } else {
      // Flipkart and others: one tab per item
      for (const item of group.items) {
        const url =
          group.retailerId === 'flipkart'
            ? buildFlipkartLink(item.productUrl)
            : buildGenericLink(item.productUrl);
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    }
  }
}
