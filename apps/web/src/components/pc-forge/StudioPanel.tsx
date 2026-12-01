// RIGVERSE — PC Forge: Studio Panel Component (Phase 5 Enhanced)
// Interactive 3D peripheral arrangement and room styling.
// Phase 5 additions:
//   #3 Panel transitions via framer-motion (AnimatePresence, layout animations)
//   #4 Micro-interactions (whileHover/whileTap, stagger animations)
//   #5 Loading/error states wired with skeletons, toasts, fallback UI

'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AccessoryCategory, BuildStage, RoomTheme } from '@shared/types';
import type { BuildComponent, Build } from '@/models/build';
import { Accessory } from '@/models/build';
import { useBuildStore, useBuildTotals, useSceneStore, useUIStore } from '@/hooks/stores';
import { getProduct, getProductSpecs, getAccessoryProducts, type CatalogProduct } from '@/lib/catalog';
import { formatINR } from '@/lib/totals';
import { SceneControls } from '@/components/scene-controls';
import { ComponentSpecsViewer } from './ComponentSpecsViewer';
import { apiFetch } from '@/lib/api';
import {
  SkeletonCard,
  SkeletonGrid,
  SkeletonLine,
  SkeletonPriceGrid,
} from '@/components/ui/Skeleton';

type View = 'studio' | 'saved-builds' | 'comparison';

// Motion variants shared across the panel.
const panelVariants = {
  hidden: { opacity: 0, x: 20 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.25, ease: 'easeOut' } },
  exit: { opacity: 0, x: -20, transition: { duration: 0.2, ease: 'easeIn' } },
};

const cardVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
};

const staggerChildren = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.1 },
  },
};

const buttonHover = {
  whileHover: { scale: 1.02 },
  whileTap: { scale: 0.96 },
};

export function StudioPanel() {
  // ---- Store hooks ----
  const components = useBuildStore((s) => s.components);
  const accessories = useBuildStore((s) => s.accessories);
  const addAccessory = useBuildStore((s) => s.addAccessory);
  const removeAccessory = useBuildStore((s) => s.removeAccessory);
  const hydrateBuild = useBuildStore((s) => s.hydrateBuild);
  const saveBuild = useBuildStore((s) => s.saveBuild);
  const toggleComponentLock = useBuildStore((s) => s.toggleComponentLock);
  const toggleComponentHidden = useBuildStore((s) => s.toggleComponentHidden);
  const runCompatibilityCheck = useBuildStore((s) => s.runCompatibilityCheck);
  const roomTheme = useUIStore((s) => s.roomTheme);
  const setRoomTheme = useUIStore((s) => s.setRoomTheme);
  const setStage = useBuildStore((s) => s.setStage);
  const showToast = useUIStore((s) => s.showToast);
  const setDrawerContent = useUIStore((s) => s.setDrawerContent);
  const toggleDrawer = useUIStore((s) => s.toggleDrawer);
  const setSceneRoomTheme = useSceneStore((s) => s.setRoomTheme);
  const totals = useBuildTotals();
  const currentBuildId = useBuildStore((s) => s.buildId);
  const isDirty = useBuildStore((s) => s.isDirty);
  const reducedMotion = useUIStore((s) => s.reducedMotion);

  const selectedComponents = Object.values(components).filter((c): c is BuildComponent => c !== null);

  // ---- Phase 5 state ----
  const [savedBuilds, setSavedBuilds] = useState<Build[]>([]);
  const [isLoadingSaved, setIsLoadingSaved] = useState(false);
  const [activeView, setActiveView] = useState<View>('studio');
  const [comparisonBuild, setComparisonBuild] = useState<Build | null>(null);
  const [shareSlug, setShareSlug] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // ---- Catalog state ----
  const [accessoryProducts, setAccessoryProducts] = useState<CatalogProduct[]>([]);
  const [productCache, setProductCache] = useState<Map<string, CatalogProduct>>(new Map());
  const [catalogError, setCatalogError] = useState<string | null>(null);

  useEffect(() => {
    getAccessoryProducts()
      .then(setAccessoryProducts)
      .catch((e) => {
        setCatalogError(`Failed to load accessory catalog: ${e instanceof Error ? e.message : String(e)}`);
        showToast(`Catalog load failed: ${e instanceof Error ? e.message : String(e)}`, 'error');
      });
  }, []);

  useEffect(() => {
    const productIds = new Set<string>();
    selectedComponents.forEach((c) => productIds.add(c.productId));
    accessoryProducts.forEach((a) => productIds.add(a.id));

    const missing = [...productIds].filter((id) => !productCache.has(id));
    if (missing.length > 0) {
      Promise.all(
        missing.map((id) =>
          getProduct(id).then((p) => (p ? [id, p] as [string, CatalogProduct] | null : null)),
        ),
      ).then((results) => {
        const newCache = new Map(productCache);
        results.forEach((r) => r && newCache.set(r[0], r[1]));
        setProductCache(newCache);
      });
    }
  }, [selectedComponents, accessoryProducts]);

  // ---- Helpers ----
  const isAccessorySelected = (productId: string) => accessories.some((a) => a.productId === productId);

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

  const handleExpandAccessory = (productId: string) => {
    getProductSpecs(productId).then((specs) => {
      setDrawerContent(<ComponentSpecsViewer specs={specs ?? null} />);
      toggleDrawer();
    });
  };

  const handleExpandComponent = (productId: string) => {
    getProductSpecs(productId).then((specs) => {
      setDrawerContent(<ComponentSpecsViewer specs={specs ?? null} />);
      toggleDrawer();
    });
  };

  const chooseRoomTheme = (theme: RoomTheme) => {
    setRoomTheme(theme);
    setSceneRoomTheme(theme);
  };

  // ---- Phase 5: Saved builds list ----
  const loadSavedBuilds = async () => {
    setIsLoadingSaved(true);
    try {
      const res = await apiFetch<Build[]>('/api/v1/builds?limit=50');
      const builds = res.data ?? [];
      setSavedBuilds(builds);
      setActiveView('saved-builds');
    } catch (e) {
      const msg = `Failed to load saved builds: ${e instanceof Error ? e.message : String(e)}`;
      showToast(msg, 'error');
    } finally {
      setIsLoadingSaved(false);
    }
  };

  // Phase 5: Hydrate a saved build into the studio for editing (edit config)
  const loadBuildForEdit = async (build: Build) => {
    if (isDirty && !window.confirm('You have unsaved changes. Load this build anyway?')) {
      return;
    }
    try {
      await hydrateBuild(build.id);
      showToast(`Loaded "${build.title}" for editing`, 'success');
      setActiveView('studio');
    } catch (e) {
      const msg = `Failed to load build: ${e instanceof Error ? e.message : String(e)}`;
      showToast(msg, 'error');
    }
  };

  // Phase 5: Delete a saved build
  const deleteSavedBuild = async (id: string) => {
    if (!window.confirm('Delete this saved build?')) return;
    try {
      await apiFetch(`/api/v1/builds/${id}`, { method: 'DELETE' });
      setSavedBuilds((prev) => prev.filter((b) => b.id !== id));
      showToast('Build deleted', 'success');
    } catch (e) {
      const msg = `Failed to delete build: ${e instanceof Error ? e.message : String(e)}`;
      showToast(msg, 'error');
    }
  };

  // ---- Phase 5: Comparison view ----
  const startComparison = (build: Build) => {
    setComparisonBuild(build);
    setActiveView('comparison');
  };

  const stopComparison = () => {
    setComparisonBuild(null);
    setActiveView('studio');
  };

  // ---- Phase 5: Export / Share ----
  const handleExportShare = async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      const slug = currentBuildId ?? (await saveBuild()).toString();
      if (!slug) {
        showToast('No build to share. Save your build first.', 'warning');
        return;
      }
      setShareSlug(slug);
      const link = `${window.location.origin}${window.location.pathname}?build=${slug}`;
      try {
        await navigator.clipboard.writeText(link);
        setCopied(slug);
        showToast('Build link copied to clipboard', 'success');
        setTimeout(() => setCopied(null), 2000);
      } catch (e) {
        showToast('Failed to copy link', 'error');
      }
    } catch (e) {
      const msg = `Failed to save build: ${e instanceof Error ? e.message : String(e)}`;
      setSaveError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSaving(false);
    }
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
      <motion.h1
        variants={cardVariants}
        initial="hidden"
        animate="visible"
        className="text-3xl font-bold mb-6 text-rigverse-neon-violet"
      >
        SETUP STUDIO
      </motion.h1>

      {/* ---- Phase 5: Action Bar ----
          Saved Builds | Compare | Export/Share | Back to Forge | Continue to Showcase ---- */}
      <motion.div
        variants={cardVariants}
        initial="hidden"
        animate="visible"
        className="mb-6 glass-panel p-4 rounded-xl border border-white/10 flex flex-col md:flex-row gap-3 items-start md:items-center justify-between"
      >
        <div className="flex gap-2 flex-wrap">
          <motion.button
            {...buttonHover}
            onClick={loadSavedBuilds}
            disabled={isLoadingSaved}
            className="px-4 py-2 rounded-lg border border-white/10 hover:bg-white/10 transition-all text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoadingSaved ? 'Loading…' : '📦 Saved Builds'}
          </motion.button>
          <motion.button
            {...buttonHover}
            onClick={() => setActiveView('comparison')}
            disabled={!currentBuildId}
            className="px-4 py-2 rounded-lg border border-white/10 hover:bg-white/10 transition-all text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            🔄 Compare Builds
          </motion.button>
          <motion.button
            {...buttonHover}
            onClick={handleExportShare}
            disabled={!currentBuildId && !shareSlug || isSaving}
            className="px-4 py-2 rounded-lg border border-rigverse-neon-cyan/40 text-rigverse-neon-cyan hover:bg-rigverse-neon-cyan/10 transition-all text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? 'Saving…' : '🔗 Export / Share'}
          </motion.button>
          {saveError && (
            <span className="text-xs text-rigrose-500 flex items-center gap-1 mt-1">
              ⚠️ {saveError}
            </span>
          )}
        </div>
        <div className="flex gap-2 flex-wrap w-full md:w-auto justify-end md:justify-start">
          <motion.button
            {...buttonHover}
            onClick={() => setStage(BuildStage.FORGE)}
            className="px-4 py-2 rounded-lg border border-white/10 hover:bg-white/10 transition-all text-sm font-medium"
          >
            ← Back to Forge
          </motion.button>
          <motion.button
            {...buttonHover}
            onClick={handleContinue}
            className="flex-1 md:flex-auto btn-neon text-lg py-4"
          >
            Validate & Continue to Showcase
          </motion.button>
        </div>
      </motion.div>

      {/* ========================================================================
          VIEW TRANSITIONS — studio ↔ saved-builds ↔ comparison
          ======================================================================== */}
      <AnimatePresence mode="wait">
        {activeView === 'studio' && (
          <motion.div
            key="studio"
            variants={panelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="space-y-6"
          >
            {STUDIO_VIEW()}
          </motion.div>
        )}
        {activeView === 'saved-builds' && (
          <motion.div
            key="saved-builds"
            variants={panelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="space-y-6"
          >
            {SAVED_BUILDS_VIEW()}
          </motion.div>
        )}
        {activeView === 'comparison' && comparisonBuild && (
          <motion.div
            key="comparison"
            variants={panelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="space-y-6"
          >
            {COMPARISON_VIEW()}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  // ========================================================================
  // VIEW: STUDIO (default) — components, accessories, room theme, pricing
  // ========================================================================
  function STUDIO_VIEW() {
    return (
      <>
        <div className="mb-8 glass-panel p-6">
          <h2 className="text-xl font-semibold mb-4">Your Components</h2>
          {selectedComponents.length === 0 ? (
            <p className="text-rigverse-muted text-sm">
              No components yet. Go back to the Forge to pick some.
            </p>
          ) : (
            <motion.div variants={staggerChildren} initial="hidden" animate="visible">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {selectedComponents.map((comp) => {
                  const product = productCache.get(comp.productId);
                  return (
                    <motion.div
                      key={comp.category}
                      variants={cardVariants}
                      whileHover={{ y: -4 }}
                      whileTap={{ scale: 0.98 }}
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
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </div>

        <div className="mb-8 glass-panel p-6">
          <h2 className="text-xl font-semibold mb-4">Accessory Catalog</h2>
          {catalogError ? (
            <div className="p-4 rounded-lg border border-rose/50 bg-rose/5 text-rose-400 text-sm mb-4">
              {catalogError}
            </div>
          ) : null}
          <motion.div variants={staggerChildren} initial="hidden" animate="visible">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {accessoryProducts.map((acc) => {
                const selected = isAccessorySelected(acc.id);
                return (
                  <motion.div
                    key={acc.id}
                    variants={cardVariants}
                    whileHover={{ y: -4 }}
                    whileTap={{ scale: 0.98 }}
                    className="p-4 border rounded-lg border-white/10 hover:border-rigverse-neon-violet/30 transition-colors group"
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
                        ${totals.accessoryPrice > 0 && !selected ? 'bg-rigverse-neon-violet/20' : 'bg-white/20'}
                        text-rigverse-neon-violet rounded"
                    >
                      {selected ? 'Added' : 'Add'}
                    </button>
                    <button
                      onClick={() => handleExpandAccessory(acc.id)}
                      className="mt-1 px-3 py-1 text-xs font-semibold transition-all duration-150 bg-rigverse-neon-cyan/10 text-rigverse-neon-cyan border border-rigverse-neon-cyan/50 hover:bg-rigverse-neon-cyan/20 rounded"
                    >
                      EXPAND
                    </button>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        </div>

        <div className="mb-8 glass-panel p-6">
          <h2 className="text-xl font-semibold mb-4">Room Theme</h2>
          <div className="flex gap-2">
            {Object.values(RoomTheme).map((theme) => (
              <motion.button
                key={theme}
                {...buttonHover}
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
              </motion.button>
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

        {/* ---- Phase 5: Export / Share panel ----
            Shows when a build has been saved (has a build id / shareSlug) ---- */}
        {currentBuildId && (
          <div className="mb-8 glass-panel p-6 rounded-xl border border-rigverse-neon-cyan/30 bg-rigverse-neon-cyan/5">
            <h2 className="text-xl font-semibold mb-4 text-rigverse-neon-cyan">🔗 Share Build</h2>
            <p className="text-xs text-rigverse-muted mb-3">
              Share your rig configuration. Anyone with the link can load it into the Studio.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={`${window.location.origin}${window.location.pathname}?build=${currentBuildId}`}
                readOnly
                className="flex-1 px-4 py-2 rounded bg-white/5 border border-white/10 text-sm font-mono text-rigverse-neon-cyan"
              />
              <motion.button
                {...buttonHover}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?build=${currentBuildId}`);
                    setCopied(currentBuildId);
                    showToast('Build link copied to clipboard', 'success');
                    setTimeout(() => setCopied(null), 2000);
                  } catch {
                    showToast('Failed to copy link', 'error');
                  }
                }}
                className="px-4 py-2 rounded bg-rigverse-neon-cyan/20 text-rigverse-neon-cyan border border-rigverse-neon-cyan/50 hover:bg-rigverse-neon-cyan/30 transition-all text-sm font-semibold"
              >
                {copied === currentBuildId ? 'Copied!' : 'Copy Link'}
              </motion.button>
            </div>
            {isDirty && (
              <p className="mt-3 text-xs text-rigverse-neon-amber">
                ⚠️ You have unsaved changes. Click "Validate & Continue to Showcase" to persist.
              </p>
            )}
          </div>
        )}

        <SceneControls />
      </>
    );
  }

  // ========================================================================
  // VIEW: SAVED BUILDS — list of builds from GET /api/v1/builds
  // ========================================================================
  function SAVED_BUILDS_VIEW() {
    return (
      <div className="mb-8">
        <div className="flex items-center justify-between mb-6">
          <motion.h2 variants={cardVariants} initial="hidden" animate="visible" className="text-2xl font-bold text-white">
            Saved Builds
          </motion.h2>
          <motion.button
            {...buttonHover}
            onClick={() => setActiveView('studio')}
            className="px-4 py-2 rounded-lg border border-white/10 hover:bg-white/10 transition-all text-sm font-medium"
          >
            ← Back to Studio
          </motion.button>
        </div>

        {isLoadingSaved ? (
          <div className="glass-panel p-16 text-center">
            <SkeletonGrid count={3} />
            <p className="mt-4 text-rigverse-muted animate-pulse">Loading saved builds…</p>
          </div>
        ) : savedBuilds.length === 0 ? (
          <div className="glass-panel p-16 text-center">
            <p className="text-rigverse-muted text-sm">No saved builds yet.</p>
            <p className="text-xs text-rigverse-muted mt-1">
              Builds saved from the Studio or Showcase will appear here.
            </p>
            <button
              onClick={() => setActiveView('studio')}
              className="mt-6 px-6 py-2 rounded bg-rigverse-neon-violet/20 text-rigverse-neon-violet border border-rigverse-neon-violet hover:bg-rigverse-neon-violet/30 transition-all text-sm font-semibold"
            >
              Back to Studio
            </button>
          </div>
        ) : (
          <motion.div variants={staggerChildren} initial="hidden" animate="visible">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {savedBuilds.map((build) => {
                const comps =
                  build.components as Record<string, BuildComponent | null> | undefined;
                const compCount = comps
                  ? Object.values(comps).filter((c): c is BuildComponent => c !== null).length
                  : 0;
                const accCount = (build.accessories as Accessory[] | undefined)?.length ?? 0;
                const buildTotals =
                  build.totals as { total?: number } | undefined;
                const shareLink = build.shareSlug
                  ? `${window.location.origin}${window.location.pathname}?build=${build.shareSlug}`
                  : null;

                return (
                  <motion.div
                    key={build.id}
                    variants={cardVariants}
                    whileHover={{ y: -6 }}
                    whileTap={{ scale: 0.98 }}
                    className="glass-panel p-5 rounded-xl border border-white/10 hover:border-rigverse-neon-violet/50 transition-all group"
                  >
                    <div className="mb-3">
                      <h3 className="font-semibold text-white group-hover:text-rigverse-neon-violet transition-colors">
                        {build.title}
                      </h3>
                      <p className="text-xs text-rigverse-muted mb-1">
                        {build.stage} • {compCount} components • {accCount} accessories
                      </p>
                      <p className="text-xs text-rigverse-neon-cyan font-mono">
                        {formatINR(buildTotals?.total ?? 0)}
                      </p>
                    </div>
                    <div className="flex flex-col gap-2">
                      <button
                        onClick={() => loadBuildForEdit(build)}
                        className="px-4 py-2 rounded-lg border border-rigverse-neon-violet/50 text-rigverse-neon-violet hover:bg-rigverse-neon-violet/10 transition-all text-sm font-semibold"
                      >
                        ✏️ Edit Config
                      </button>
                      <button
                        onClick={() => startComparison(build)}
                        className="px-4 py-2 rounded-lg border border-white/10 text-rigverse-muted hover:bg-white/10 transition-all text-sm font-semibold"
                      >
                        🔄 Compare
                      </button>
                      {shareLink ? (
                        <button
                          onClick={async (e) => {
                            e.stopPropagation();
                            try {
                              await navigator.clipboard.writeText(shareLink);
                              showToast('Share link copied', 'success');
                            } catch {
                              showToast('Failed to copy link', 'error');
                            }
                          }}
                          className="px-4 py-2 rounded-lg border border-rigverse-neon-cyan/50 text-rigverse-neon-cyan hover:bg-rigverse-neon-cyan/10 transition-all text-sm font-semibold"
                        >
                          🔗 Share Link
                        </button>
                      ) : null}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          void deleteSavedBuild(build.id);
                        }}
                        className="px-4 py-2 rounded-lg border border-white/10 text-rigverse-muted hover:bg-white/10 transition-all text-sm font-semibold"
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
      </div>
    );
  }

  // ========================================================================
  // VIEW: COMPARISON — side-by-side current build vs saved build
  // ========================================================================
  function COMPARISON_VIEW() {
    return (
      <div className="mb-8">
        <div className="flex items-center justify-between mb-6">
          <motion.h2 variants={cardVariants} initial="hidden" animate="visible" className="text-2xl font-bold text-white">
            Build Comparison
          </motion.h2>
          <motion.button
            {...buttonHover}
            onClick={stopComparison}
            className="px-4 py-2 rounded-lg border border-white/10 hover:bg-white/10 transition-all text-sm font-medium"
          >
            ← Back to Studio
          </motion.button>
        </div>

        <motion.div variants={staggerChildren} initial="hidden" animate="visible">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Current build (left) */}
            <motion.div
              variants={cardVariants}
              whileHover={{ y: -4 }}
              className="glass-panel p-6 rounded-xl border border-white/10"
            >
              <h3 className="text-lg font-semibold mb-4 text-rigverse-neon-cyan">Current Build</h3>
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-rigverse-muted uppercase">Components</p>
                  {selectedComponents.length === 0 ? (
                    <p className="text-xs text-rigverse-muted">None</p>
                  ) : (
                    <div className="space-y-2">
                      {selectedComponents.map((comp) => {
                        const product = productCache.get(comp.productId);
                        return (
                          <div key={comp.category} className="flex justify-between text-xs">
                            <span className="text-rigverse-muted">{comp.category}</span>
                            <span className="text-white">{product?.name ?? comp.productId}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="pt-2 border-t border-white/10">
                  <p className="text-xs text-rigverse-muted uppercase">Accessories</p>
                  <p className="text-xs text-rigverse-muted">
                    {accessories.length === 0 ? 'None' : accessories.length + ' item(s)'}
                  </p>
                </div>
                <div className="pt-2 border-t border-white/10">
                  <p className="text-xs text-rigverse-muted uppercase">Total</p>
                  <p className="text-lg font-bold text-rigverse-neon-cyan">{formatINR(totals.total)}</p>
                </div>
              </div>
            </motion.div>

            {/* Compared build (right) */}
            {comparisonBuild && (
            <motion.div
              variants={cardVariants}
              whileHover={{ y: -4 }}
              className="glass-panel p-6 rounded-xl border border-white/10 border-rigverse-neon-violet/30"
            >
              <h3 className="text-lg font-semibold mb-4 text-rigverse-neon-violet">
                {comparisonBuild.title}
              </h3>
              <p className="text-xs text-rigverse-muted mb-4">{comparisonBuild.stage}</p>
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-rigverse-muted uppercase">Components</p>
                  <div className="space-y-2">
                    {Object.entries(
                      comparisonBuild.components as Record<string, BuildComponent | null>,
                    )
                      .map(([cat, comp]) => {
                        if (!comp) return null;
                        const product = productCache.get(comp.productId);
                        const current = selectedComponents.find((c) => c.category === comp.category);
                        const match = current && current.productId === comp.productId;
                        return (
                          <div key={cat} className="flex justify-between text-xs">
                            <span
                              className={`text-xs ${match ? 'text-rigverse-neon-cyan' : 'text-rigverse-muted'}`}
                            >
                              {cat}
                            </span>
                            <span
                              className={`text-xs ${
                                match ? 'text-rigverse-neon-cyan font-medium' : 'text-white'
                              }`}
                            >
                              {product?.name ?? comp.productId}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                </div>
                <div className="pt-2 border-t border-white/10">
                  <p className="text-xs text-rigverse-muted uppercase">Accessories</p>
                  <p className="text-xs text-rigverse-muted">
                    {(comparisonBuild.accessories as Accessory[] | undefined)?.length ?? 0} item(s)
                  </p>
                </div>
                <div className="pt-2 border-t border-white/10">
                  <p className="text-xs text-rigverse-muted uppercase">Total</p>
                  <p className="text-lg font-bold text-rigverse-neon-violet">
                    {formatINR(((comparisonBuild.totals as { total?: number })?.total) ?? 0)}
                  </p>
                  <p className="text-xs text-rigverse-muted mt-1">
                    {((comparisonBuild.totals as { total?: number })?.total ?? 0) > totals.total
                      ? 'Higher than current'
                      : 'Lower than current'}
                  </p>
                </div>
              </div>
            </motion.div>
          )}
          </div>
        </motion.div>
      </div>
    );
  }
}
