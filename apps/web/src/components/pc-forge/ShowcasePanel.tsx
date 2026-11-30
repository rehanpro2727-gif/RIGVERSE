// RIGVERSE — PC Forge: Showcase Panel Component
// Final Showcase — premium gaming setup showcase with budget tracking.

'use client';

import { useEffect, useState } from 'react';
import { BuildStage } from '@shared/types';
import type { BuildComponent } from '@/models/build';
import { Accessory } from '@/models/build';
import { useBuildStore, useBuildTotals, usePricingStore, useUIStore } from '@/hooks/stores';
import { getProduct, type CatalogProduct } from '@/lib/catalog';
import { formatINR } from '@/lib/totals';
import { SceneControls } from '@/components/scene-controls';

const COMPAT_STYLES = {
  PASS: 'text-green',
  WARN: 'text-amber',
  FAIL: 'text-rose',
} as const;

export function ShowcasePanel() {
  const { components, accessories, stage, setStage } = useBuildStore();
  const { snapshots } = usePricingStore();
  const compatReport = useBuildStore((s) => s.compatReport);
  const resetBuild = useBuildStore((s) => s.resetBuild);
  const saveBuild = useBuildStore((s) => s.saveBuild);
  const setStageUI = useUIStore((s) => s.setStage);
  const showToast = useUIStore((s) => s.showToast);
  const totals = useBuildTotals();

  const selectedComponents = Object.values(components).filter((c): c is BuildComponent => c !== null);

  const [productCache, setProductCache] = useState<Map<string, CatalogProduct>>(new Map());

  useEffect(() => {
    const productIds = new Set<string>();
    selectedComponents.forEach(c => productIds.add(c.productId));
    accessories.forEach(a => productIds.add(a.productId));

    const missing = [...productIds].filter(id => !productCache.has(id));
    if (missing.length > 0) {
      Promise.all(missing.map(id => getProduct(id).then(p => p && [id, p] as [string, CatalogProduct] | null)))
        .then(results => {
          const newCache = new Map(productCache);
          results.forEach(r => r && newCache.set(r[0], r[1]));
          setProductCache(newCache);
        });
    }
  }, [selectedComponents, accessories]);

  const handleSave = async () => {
    const slug = await saveBuild();
    showToast(`Build saved (${slug})`, 'success');
  };

  const handleNewBuild = () => {
    resetBuild();
    setStageUI(BuildStage.FORGE);
  };

  // Calculate display price from snapshots
  let displayPrice = 0;
  if (Object.keys(snapshots).length > 0) {
    const firstSnap = Object.values(snapshots)[0];
    displayPrice = typeof firstSnap?.bestPrice === 'number' ? firstSnap.bestPrice : 0;
  } else {
    displayPrice = totals.componentPrice;
  }

  // Accessory display names mapped from category
  const accessoryNames: Record<string, string> = {
    MONITOR: 'Monitor 27" QHD',
    KEYBOARD: 'Mechanical Keyboard',
    MOUSE: 'Gaming Mouse',
    SPEAKERS: 'Desktop Speakers',
    CHAIR: 'Gaming Chair',
    DESK: 'Gaming Desk',
    DECOR: 'RGB Poster',
  };

  // Look up live price for a component from pricing snapshots
  const componentPrice = (comp: BuildComponent) => {
    const snap = snapshots[comp.productId];
    return snap?.bestPrice ?? 0;
  };

  // Look up live price for an accessory from pricing snapshots
  const accessoryPrice = (acc: Accessory) => {
    const snap = snapshots[acc.productId];
    return snap?.bestPrice ?? 0;
  };

  return (
    <div className="max-w-7xl mx-auto p-6">
      <h1 className="text-3xl font-bold mb-8 text-rigverse-neon-amber">FINAL SHOWCASE</h1>

      <div className="mb-8 glass-panel p-6">
        <h2 className="text-xl font-semibold mb-4">Premium Rig Showcase</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div>
            <p className="text-sm text-rigverse-muted mb-1">Component Price</p>
            <p className="text-2xl font-bold text-rigverse-neon-cyan">{formatINR(totals.componentPrice)}</p>
          </div>
          <div>
            <p className="text-sm text-rigverse-muted mb-1">Total Build Price</p>
            <p className="text-2xl font-bold text-rigverse-neon-amber">{formatINR(totals.total)}</p>
          </div>
          <div>
            <p className="text-sm text-rigverse-muted mb-1">Shipping</p>
            <p className="text-2xl font-bold text-rigverse-neon-violet">₹{totals.shipping.toLocaleString('en-IN')}</p>
          </div>
          <div>
            <p className="text-sm text-rigverse-muted mb-1">Compatibility</p>
            <p className={`text-2xl font-bold ${compatReport ? COMPAT_STYLES[compatReport.overall] : ''}`}>
              {compatReport ? `${compatReport.overall} (${compatReport.score}%)` : '—'}
            </p>
          </div>
        </div>
      </div>

      <div className="mb-8 glass-panel p-6">
        <h2 className="text-xl font-semibold mb-4">Selected Components</h2>
        {selectedComponents.length === 0 ? (
          <p className="text-rigverse-muted text-sm">No components selected.</p>
        ) : (
          <div className="space-y-4">
            {selectedComponents.map((comp) => {
              const product = productCache.get(comp.productId);
              const snap = snapshots[comp.productId];
              return (
                <div key={comp.category} className="p-4 border rounded-lg border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">
                      {comp.category}: {product?.name ?? comp.productId}
                    </span>
                    <span className="text-rigverse-neon-cyan">{snap ? formatINR(snap.bestPrice) : '—'}</span>
                  </div>
                  <p className="text-xs text-rigverse-muted">{product?.description ?? ''}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mb-8 glass-panel p-6">
        <h2 className="text-xl font-semibold mb-4">Accessories</h2>
        {accessories.length === 0 ? (
          <p className="text-rigverse-muted text-sm">No accessories added.</p>
        ) : (
          <div className="space-y-3">
            {accessories.map((acc) => {
              const product = productCache.get(acc.productId);
              const snap = snapshots[acc.productId];
              return (
                <div key={acc.productId} className="p-3 border rounded-lg border-white/10 flex items-center justify-between">
                  <span className="font-medium text-rigverse-neon-violet">{product?.name ?? acc.category}</span>
                  <span className="text-xs text-rigverse-muted">{snap ? formatINR(snap.bestPrice) : '—'}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mb-8 flex flex-col md:flex-row gap-4">
        <button
          onClick={() => setStageUI(BuildStage.STUDIO)}
          className="px-6 py-4 rounded-xl border border-white/10 hover:bg-white/10 transition-all"
        >
          ← Back to Studio
        </button>
        <button
          onClick={handleSave}
          className="px-6 py-4 rounded-xl border border-rigverse-neon-cyan/40 text-rigverse-neon-cyan hover:bg-rigverse-neon-cyan/10 transition-all"
        >
          Save Build
        </button>
        <button onClick={handleNewBuild} className="flex-1 btn-neon text-lg py-4">
          Start a New Build
        </button>
      </div>

      <SceneControls />
    </div>
  );
}
