// RIGVERSE — Product Catalog (API-backed)
// Fetches products from the Express backend (/api/v1/products).
// Replaces the demo in-memory CATALOG stand-in.

import { AccessoryCategory, ComponentCategory, PriceFreshness } from '@shared/types';
import type { ComponentSpecs } from '@/models/product';
import type { PriceSnapshot, SellerPrice } from '@/models/price';
import { apiFetch, API_PREFIX } from '@/lib/api';

export interface CatalogProduct {
  id: string;
  name: string;
  description: string;
  category: ComponentCategory | AccessoryCategory;
  /** Selling price in INR (from best price snapshot or first price record) */
  price: number;
  /** List price (MRP) in INR */
  mrp: number;
  /** Specs used by the compatibility engine (components only) */
  specs?: ComponentSpecs;
}

interface ApiProduct {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  category: string;
  subcategory: string | null;
  specs: Record<string, unknown>;
  description: string | null;
  imageUrl: string;
  releaseDate: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ApiProductResponse {
  success: boolean;
  data: ApiProduct;
}

/** In-memory cache for catalog data */
let catalogCache: CatalogProduct[] | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

/** Fetch all products from the API and map to CatalogProduct */
async function fetchCatalog(): Promise<CatalogProduct[]> {
  const now = Date.now();
  if (catalogCache && now - cacheTimestamp < CACHE_TTL_MS) {
    return catalogCache;
  }

  const res = await apiFetch<ApiProduct[]>(`${API_PREFIX}/products?limit=200`);
  const apiProducts = res.data ?? [];

  // We need price data — fetch snapshots for all products
  // In production, this would be a single aggregated endpoint
  const snapshotsRes = await apiFetch<any[]>(`${API_PREFIX}/prices?limit=200`);
  const snapshots = snapshotsRes.data ?? [];

  // Build a map of best prices by productId
  const priceMap = new Map<string, { price: number; mrp: number }>();
  for (const snap of snapshots) {
    if (snap.productId && snap.bestPrice != null) {
      const existing = priceMap.get(snap.productId);
      if (!existing || snap.bestPrice < existing.price) {
        priceMap.set(snap.productId, {
          price: snap.bestPrice,
          mrp: snap.bestPrice * 1.1, // Approximate MRP as 110% of best price
        });
      }
    }
  }

  // Fallback: if no snapshots, try price records
  if (priceMap.size === 0) {
    const pricesRes = await apiFetch<any[]>(`${API_PREFIX}/prices?limit=200`);
    const priceRecords = pricesRes.data ?? [];
    for (const pr of priceRecords) {
      if (pr.productId && pr.price != null) {
        const existing = priceMap.get(pr.productId);
        if (!existing || pr.price < existing.price) {
          priceMap.set(pr.productId, {
            price: pr.price,
            mrp: pr.originalPrice ?? pr.price * 1.1,
          });
        }
      }
    }
  }

  const mapped: CatalogProduct[] = apiProducts.map((p) => {
    const priceInfo = priceMap.get(p.id);
    const price = priceInfo?.price ?? 0;
    const mrp = priceInfo?.mrp ?? Math.round(price * 1.1);
    return {
      id: p.id,
      name: p.name,
      description: p.description ?? '',
      category: p.category as ComponentCategory | AccessoryCategory,
      price,
      mrp,
      specs: p.specs as ComponentSpecs | undefined,
    };
  });

  catalogCache = mapped;
  cacheTimestamp = now;
  return mapped;
}

/** Clear the catalog cache (e.g. after mutations) */
export function clearCatalogCache(): void {
  catalogCache = null;
  cacheTimestamp = 0;
}

/** Get a single product by ID */
export async function getProduct(productId: string): Promise<CatalogProduct | undefined> {
  const catalog = await fetchCatalog();
  return catalog.find((p) => p.id === productId);
}

/** Get product specs for the compatibility engine */
export async function getProductSpecs(productId: string): Promise<ComponentSpecs | undefined> {
  const product = await getProduct(productId);
  return product?.specs;
}

/** Get all products in a category */
export async function getProductsByCategory(category: ComponentCategory | AccessoryCategory): Promise<CatalogProduct[]> {
  const catalog = await fetchCatalog();
  return catalog.filter((p) => p.category === category);
}

/** Get all accessory products */
export async function getAccessoryProducts(): Promise<CatalogProduct[]> {
  const catalog = await fetchCatalog();
  return catalog.filter((p) =>
    (Object.values(AccessoryCategory) as string[]).includes(p.category)
  );
}

/** Build a demo price snapshot for a catalog product (fallback when API has no price data) */
export function buildDemoSnapshot(product: CatalogProduct, now: Date = new Date()): PriceSnapshot {
  const shipping = product.price < 10000 ? 199 : 0;
  const make = (sellerId: string, sellerName: string, price: number): SellerPrice => ({
    sellerId,
    sellerName,
    price,
    inStock: true,
    originalPrice: product.mrp,
    discountPct: Math.round(((product.mrp - price) / product.mrp) * 100),
    shipping,
    total: price + shipping,
  });

  const sellers = [
    make('mdcomputers', 'MDComputers', product.price),
    make('vedant-computers', 'Vedant Computers', Math.round(product.price * 1.02)),
  ];
  const best = sellers[0];

  return {
    productId: product.id,
    bestPrice: best.total,
    bestSellerId: best.sellerId,
    bestSellerName: best.sellerName,
    sellers,
    avgPrice: Math.round(sellers.reduce((sum, s) => sum + s.price, 0) / sellers.length),
    priceRange: { min: sellers[0].price, max: sellers[1].price },
    freshness: PriceFreshness.LIVE,
    lastUpdated: now,
    priceHistory: [
      { date: now.toISOString().split('T')[0], price: best.price, sellerId: best.sellerId, total: best.total },
    ],
  };
}