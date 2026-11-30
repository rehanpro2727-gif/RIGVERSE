// RIGVERSE — PC Forge: Studio Panel Component
// Interactive 3D peripheral arrangement and room styling.

'use client';

import { useEffect, useState } from 'react';
import { AccessoryCategory, BuildStage, RoomTheme } from '@shared/types';
import type { BuildComponent } from '@/models/build';
import { Accessory } from '@/models/build';
import { useBuildStore, useBuildTotals, useSceneStore, useUIStore } from '@/hooks/stores';
import { getProduct, getProductSpecs, getAccessoryProducts, type CatalogProduct } from '@/lib/catalog';
import { formatINR } from '@/lib/totals';
import { SceneControls } from '@/components/scene-controls';
import { ComponentSpecsViewer } from './ComponentSpecsViewer';

export function StudioPanel() {
  const components = useBuildStore((s) => s.components);
  const accessories = useBuildStore((s) => s.accessories);
  const addAccessory = useBuildStore((s) => s.addAccessory);
  const removeAccessory = useBuildStore((s) => s.removeAccessory);
  const toggleComponentLock = useBuildStore((s) => s.toggleComponentLock);
  const toggleComponentHidden = useBuildStore((s) => s.toggleComponentHidden);
  const runCompatibilityCheck = useBuildStore((s) => s.runCompatibilityCheck);
  const roomTheme = useUIStore((s) => s.roomTheme);
  const setRoomTheme = useUIStore((s) => s.setRoomTheme);
  const setStage = useUIStore((s) => s.setStage);
  const showToast = useUIStore((s) => s.showToast);
  const setDrawerContent = useUIStore((s) => s.setDrawerContent);
  const toggleDrawer = useUIStore((s) => s.toggleDrawer);
  const setSceneRoomTheme = useSceneStore((s) => s.setRoomTheme);
  const totals = useBuildTotals();

  const selectedComponents = Object.values(components).filter((c): c is BuildComponent => c !== null);

  const [accessoryProducts, setAccessoryProducts] = useState<CatalogProduct[]>([]);
  const [productCache, setProductCache] = useState<Map<string, CatalogProduct>>(new Map());

  useEffect(() => {
    getAccessoryProducts().then(setAccessoryProducts);
  }, []);

  useEffect(() => {
    const productIds = new Set<string>();
    selectedComponents.forEach(c => productIds.add(c.productId));
    accessoryProducts.forEach(a => productIds.add(a.id));

    const missing = [...productIds].filter(id => !productCache.has(id));
    if (missing.length > 0) {
      Promise.all(missing.map(id => getProduct(id).then(p => p && [id, p] as [string, CatalogProduct] | null)))
        .then(results => {
          const newCache = new Map(productCache);
          results.forEach(r => r && newCache.set(r[0], r[1]));
          setProductCache(newCache);
        });
    }
  }, [selectedComponents, accessoryProducts]);

  const isAccessorySelected = (productId: string) => accessories.some((a) => a.productId === productId);

  // Handle accessory add/remove — map catalog product to Accessory model
  const handleAddAccessory = (product: CatalogProduct) => {
    const existing = accessories.find((a) => a.productId === product.id);
    if (existing) {
      removeAccessory(accessories.indexOf(existing));
    } else {
      addAccessory({
        productId: product.id,
        category: product.category as AccessoryCategory,
        position: [0, 0, 0],
        rotation: [0, 0, 0],
      });
    }
  };

  const handleExpandAccessory = async (productId: string) => {
    const specs = await getProductSpecs(productId);
    setDrawerContent(<ComponentSpecsViewer specs={specs ?? null} />);
    toggleDrawer();
  };

  const handleExpandComponent = async (productId: string) => {
    const specs = await getProductSpecs(productId);
    setDrawerContent(<ComponentSpecsViewer specs={specs ?? null} />);
    toggleDrawer();
  };

  const chooseRoomTheme = (theme: RoomTheme) => {
    setRoomTheme(theme);
    setSceneRoomTheme(theme);
  };

  const handleContinue = () => {
    const report = runCompatibilityCheck();
    if (report.overall === 'FAIL') {
      showToast('Some components have compatibility issues', 'warning');
    }
    setStage(BuildStage.SHOWCASE);
  };

  return (
    <div className="max-w-7xl mx-auto p-6">
      <h1 className="text-3xl font-bold mb-8 text-rigverse-neon-violet">SETUP STUDIO</h1>

      <div className="mb-8 glass-panel p-6">
        <h2 className="text-xl font-semibold mb-4">Your Components</h2>
        {selectedComponents.length === 0 ? (
          <p className="text-rigverse-muted text-sm">No components yet. Go back to the Forge to pick some.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {selectedComponents.map((comp) => {
              const product = productCache.get(comp.productId);
              return (
                <div
                  key={comp.category}
                  className="p-4 border rounded-lg border-white/10 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-xs text-rigverse-muted">{comp.category}</p>
                    <p className={`font-medium ${comp.hidden ? 'opacity-40 line-through' : ''}`}>
                      {product?.name ?? comp.productId}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => toggleComponentLock(comp.category)}
                      className="px-3 py-1 text-xs rounded border border-white/10 hover:bg-white/10"
                    >
                      {comp.locked ? 'Unlock' : 'Lock'}
                    </button>
                    <button
                      onClick={() => toggleComponentHidden(comp.category)}
                      className="px-3 py-1 text-xs rounded border border-white/10 hover:bg-white/10"
                    >
                      {comp.hidden ? 'Show' : 'Hide'}
                    </button>
                    <button
                      onClick={() => handleExpandComponent(comp.productId)}
                      className="px-3 py-1 text-xs rounded border border-rigverse-neon-cyan/50 text-rigverse-neon-cyan hover:bg-rigverse-neon-cyan/10 transition-all"
                    >
                      EXPAND
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mb-8 glass-panel p-6">
        <h2 className="text-xl font-semibold mb-4">Accessory Catalog</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {accessoryProducts.map((acc) => (
            <div
              key={acc.id}
              className="p-4 border rounded-lg border-white/10 hover:border-rigverse-neon-violet/30 transition-colors"
            >
              <div className="text-center mb-2">
                <span className="text-2xl">📦</span>
                <h4 className="text-sm font-medium">{acc.name}</h4>
              </div>
              <p className="text-xs text-rigverse-muted mb-1">{acc.description}</p>
              <p className="text-lg font-bold text-rigverse-neon-cyan">{formatINR(acc.price)}</p>
              <button
                onClick={() => handleAddAccessory(acc)}
                className="mt-2 px-3 py-1 text-xs font-semibold transition-all duration-150
                  ${totals.accessoryPrice > 0 && !isAccessorySelected(acc.id) ? 'bg-rigverse-neon-violet/20' : 'bg-white/20'}
                  text-rigverse-neon-violet rounded"
              >
                {isAccessorySelected(acc.id) ? 'Added' : 'Add'}
              </button>
              <button
                onClick={() => handleExpandAccessory(acc.id)}
                className="mt-1 px-3 py-1 text-xs font-semibold transition-all duration-150 bg-rigverse-neon-cyan/10 text-rigverse-neon-cyan border border-rigverse-neon-cyan/50 hover:bg-rigverse-neon-cyan/20 rounded"
              >
                EXPAND
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="mb-8 glass-panel p-6">
        <h2 className="text-xl font-semibold mb-4">Room Theme</h2>
        <div className="flex gap-2">
          {Object.values(RoomTheme).map((theme) => (
            <button
              key={theme}
              onClick={() => chooseRoomTheme(theme)}
              className={`
                px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200
                ${
                  roomTheme === theme
                    ? 'bg-rigverse-neon-violet/20 text-rigverse-neon-violet border border-rigverse-neon-violet'
                    : 'bg-white/5 text-white border border-white/10 hover:bg-white/10'
                }
              `}
            >
              {theme.toUpperCase()}
            </button>
          ))}
        </div>
        <p className="text-xs text-rigverse-muted mt-2">Current: {roomTheme.toUpperCase()}</p>
      </div>

      <div className="mb-8 glass-panel p-6">
        <h2 className="text-xl font-semibold mb-4">Live Price Calculator</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <p className="text-sm text-rigverse-muted mb-1">Component Price</p>
            <p className="text-2xl font-bold text-rigverse-neon-violet">{formatINR(totals.componentPrice)}</p>
          </div>
          <div>
            <p className="text-sm text-rigverse-muted mb-1">Accessories</p>
            <p className="text-2xl font-bold">{formatINR(totals.accessoryPrice)}</p>
          </div>
          <div>
            <p className="text-sm text-rigverse-muted mb-1">Total (incl. shipping)</p>
            <p className="text-2xl font-bold text-rigverse-neon-amber">{formatINR(totals.total)}</p>
          </div>
        </div>
      </div>

      <div className="mb-8 flex flex-col md:flex-row gap-4">
        <button
          onClick={() => setStage(BuildStage.FORGE)}
          className="px-6 py-4 rounded-xl border border-white/10 hover:bg-white/10 transition-all"
        >
          ← Back to Forge
        </button>
        <button onClick={handleContinue} className="flex-1 btn-neon text-lg py-4">
          Validate & Continue to Showcase
        </button>
      </div>

      <SceneControls />
    </div>
  );
}
