// RIGVERSE — Dynamic Pricing Panel
// Live price freshness indicators, price chips, savings vs MRP for selected components.

'use client';

import { useEffect, useRef, useState } from 'react';
import { PriceFreshness } from '@shared/types';
import { STALE_PRICE_MS, FRESH_PRICE_MS } from '@shared/types/constants';
import type { BuildComponent } from '@/models/build';
import { useBuildStore, useBuildTotals, usePricingStore } from '@/hooks/stores';
import { getProduct, type CatalogProduct } from '@/lib/catalog';
import { formatINR } from '@/lib/totals';

const FRESHNESS_STYLES: Record<PriceFreshness, { color: string; bg: string; border: string; label: string }> = {
  [PriceFreshness.LIVE]: {
    color: 'text-rigverse-neon-cyan',
    bg: 'bg-rigverse-neon-cyan/10',
    border: 'border-rigverse-neon-cyan/30',
    label: 'LIVE',
  },
  [PriceFreshness.FRESH]: {
    color: 'text-rigverse-neon-violet',
    bg: 'bg-rigverse-neon-violet/10',
    border: 'border-rigverse-neon-violet/30',
    label: 'FRESH',
  },
  [PriceFreshness.STALE]: {
    color: 'text-rigverse-neon-pink',
    bg: 'bg-rigverse-neon-pink/10',
    border: 'border-rigverse-neon-pink/30',
    label: 'STALE',
  },
  [PriceFreshness.UNKNOWN]: {
    color: 'text-rigverse-muted',
    bg: 'bg-white/10',
    border: 'border-white/20',
    label: 'UNKNOWN',
  },
};

function computeFreshness(lastUpdated: Date): PriceFreshness {
  const now = Date.now();
  const ageMs = now - lastUpdated.getTime();
  if (ageMs < 5 * 60 * 1000) return PriceFreshness.LIVE;   // under 5 minutes
  if (ageMs < STALE_PRICE_MS) return PriceFreshness.FRESH;  // under 6 hours
  if (ageMs < FRESH_PRICE_MS) return PriceFreshness.STALE;  // under 24 hours
  return PriceFreshness.UNKNOWN;                            // 24 hours or older
}

function minutesAgo(lastUpdated: Date): number {
  return Math.floor((Date.now() - lastUpdated.getTime()) / 60000);
}

export function DynamicPricingPanel({ className }: { className?: string }) {
  const { components } = useBuildStore();
  const { snapshots, triggerRefresh, isRefreshing } = usePricingStore();
  const totals = useBuildTotals();

  const [productCache, setProductCache] = useState<Map<string, CatalogProduct>>(new Map());
  const productCacheRef = useRef(productCache);
  productCacheRef.current = productCache;

  useEffect(() => {
    const selected = Object.values(components).filter(
      (c): c is BuildComponent => c !== null && !c.hidden,
    );
    const productIds = new Set(selected.map((c) => c.productId));
    const missing = [...productIds].filter((id) => !productCacheRef.current.has(id));
    if (missing.length > 0) {
      Promise.all(
        missing.map((id) =>
          getProduct(id).then((p) => (p ? [id, p] as [string, CatalogProduct] | null : null)),
        ),
      ).then((results) => {
        const newCache = new Map(productCacheRef.current);
        results.forEach((r) => r && newCache.set(r[0], r[1]));
        setProductCache(newCache);
      });
    }
  }, [components]);

  const selectedComponentList = (): BuildComponent[] => {
    return Object.values(components).filter(
      (c): c is BuildComponent => c !== null && !c.hidden,
    );
  };

  const handleRefresh = async () => {
    await triggerRefresh();
  };

  if (selectedComponentList().length === 0) {
    return (
      <div
        className={['flex flex-col h-full', className].filter(Boolean).join(' ')}
      >
        <div className="glass-panel p-4">
          <h3 className="text-xs font-bold text-rigverse-muted uppercase tracking-wider mb-3">
            Live Pricing
          </h3>
          <div className="text-[11px] text-rigverse-muted text-center py-4">
            No components selected. Add components to see live pricing.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={['flex flex-col h-full', className].filter(Boolean).join(' ')}>
      <div className="glass-panel p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-rigverse-muted uppercase tracking-wider">
            Live Pricing
          </h3>
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className={`flex items-center gap-1 text-[10px] font-semibold transition-colors ${
              isRefreshing
                ? 'text-rigverse-muted animate-pulse'
                : 'text-rigverse-neon-cyan hover:text-white'
            }`}
          >
            {isRefreshing ? 'Refreshing…' : 'Refresh Prices'}
          </button>
        </div>

        {/* Totals row: subtotal, shipping, savings vs MRP */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4 border-t border-white/[0.06] pt-3">
          <div>
            <p className="text-[10px] text-rigverse-muted uppercase tracking-wider mb-1">
              Build Total
            </p>
            <p className="text-xl font-bold text-rigverse-neon-cyan font-mono">
              {formatINR(totals.total)}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-rigverse-muted uppercase tracking-wider mb-1">
              Savings vs MRP
            </p>
            <p className="text-xl font-bold text-rigverse-neon-violet font-mono">
              {formatINR(totals.savingsVsMrp)}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-rigverse-muted uppercase tracking-wider mb-1">
              Shipping
            </p>
            <p className="text-xl font-bold text-white font-mono">
              {formatINR(totals.shipping)}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {selectedComponentList().map((comp) => {
            const product = productCache.get(comp.productId);
            const snap = snapshots[comp.productId];
            const freshness = snap ? computeFreshness(snap.lastUpdated) : PriceFreshness.UNKNOWN;
            const style = FRESHNESS_STYLES[freshness];
            const minsAgo = snap ? minutesAgo(snap.lastUpdated) : 0;
            const linePrice = snap?.sellers.find((s) => s.sellerId === snap.bestSellerId)?.price ?? snap?.bestPrice ?? 0;
            const lineMrp = snap?.sellers.find((s) => s.sellerId === snap.bestSellerId)?.originalPrice ?? snap?.bestPrice ?? 0;
            const lineSavings = Math.max(0, lineMrp - linePrice);

            return (
              <div
                key={comp.category}
                className="p-2.5 rounded-lg border border-white/[0.06] bg-white/[0.02]"
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-white truncate max-w-[140px]">
                      {product?.name ?? comp.productId}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[9px] font-bold ${style.bg} ${style.border} ${style.color}`}
                    >
                      {style.label} {minsAgo > 0 ? `· ${minsAgo}m ago` : ''}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-rigverse-neon-cyan">
                    {snap ? formatINR(snap.bestPrice) : '—'}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[9px] text-rigverse-muted uppercase tracking-wider">
                    {comp.category}
                  </span>
                  {snap ? (
                    <>
                      <span className="price-chip">{formatINR(linePrice)}</span>
                      {lineMrp > linePrice && (
                        <span className="text-[9px] text-rigverse-neon-violet font-mono">
                          MRP {formatINR(lineMrp)} · save {formatINR(lineSavings)}
                        </span>
                      )}
                      {!lineMrp || lineMrp <= linePrice ? (
                        <span className="text-[9px] text-rigverse-muted">No MRP data</span>
                      ) : null}
                    </>
                  ) : (
                    <span className="text-[9px] text-rigverse-muted">—</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
