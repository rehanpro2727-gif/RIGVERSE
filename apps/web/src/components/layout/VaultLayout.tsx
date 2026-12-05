'use client';

import dynamic from 'next/dynamic';
import { useEffect } from 'react';
import { TopBar } from './TopBar';
import { LeftRail } from './LeftRail';
import { RightPanel } from './RightPanel';
import { DynamicPricingPanel } from './DynamicPricingPanel';
import { BottomDrawer } from './BottomDrawer';
import { BuyAllModal } from './BuyAllModal';
import { useBuildStore } from '@/stores/build';
import { useUIStore } from '@/stores/ui';
import { useBreakpoints } from '@/hooks/stores';
import { motion, AnimatePresence } from 'framer-motion';

// CentralCanvas imports @react-three/postprocessing, which is not SSR-safe.
// Mount it only on the client to avoid a 500 during initial server render.
const CentralCanvas = dynamic(() => import('./CentralCanvas').then((mod) => mod.CentralCanvas), { ssr: false });

/**
 * The Vault workspace: top bar, component rail, 3D canvas, build/pricing panels and a details drawer.
 * >= lg (1024px): all panels in a grid | < lg: canvas only, panels open as slide-in drawers.
 */
export function VaultLayout() {
  const stage = useBuildStore((s) => s.stage);
  const setStage = useBuildStore((s) => s.setStage);
  const isDrawerOpen = useUIStore((s) => s.isDrawerOpen);
  const toggleDrawer = useUIStore((s) => s.toggleDrawer);
  const drawerContent = useUIStore((s) => s.drawerContent);
  const isLeftRailOpen = useUIStore((s) => s.isLeftRailOpen);
  const isRightPanelOpen = useUIStore((s) => s.isRightPanelOpen);
  const isPricingOpen = useUIStore((s) => s.isPricingOpen);
  const setLeftRailOpen = useUIStore((s) => s.setLeftRailOpen);
  const setRightPanelOpen = useUIStore((s) => s.setRightPanelOpen);
  const setPricingOpen = useUIStore((s) => s.setPricingOpen);
  const isDesktop = useUIStore((s) => s.isDesktop);
  const isBuyAllOpen = useUIStore((s) => s.isBuyAllOpen);
  const closeBuyAll = useUIStore((s) => s.closeBuyAll);

  // Initialize breakpoint detection
  useBreakpoints();

  // Close the side drawers when the stage changes or the screen grows into the desktop grid.
  useEffect(() => {
    setLeftRailOpen(false);
    setRightPanelOpen(false);
    setPricingOpen(false);
  }, [stage, isDesktop, setLeftRailOpen, setRightPanelOpen, setPricingOpen]);

  return (
    // `isolate` makes this a stacking context, so the -z-10 atmosphere paints above this
    // element's background instead of disappearing behind it.
    <div className="relative isolate flex h-screen w-screen flex-col overflow-hidden bg-rigverse-bg">
      {/* Background atmosphere */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--rigverse-neon-cyan)_0%,_transparent_70%)] opacity-[0.03]" />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-[radial-gradient(ellipse_at_top,_var(--rigverse-neon-violet)_0%,_transparent_60%)] opacity-[0.05] blur-3xl" />
      </div>

      {/* Top Bar - Stage navigator + global actions */}
      <div className="relative z-20 shrink-0">
        <TopBar stage={stage} onStageChange={setStage} />
      </div>

      {/* Workspace: fills the space under the top bar */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)_300px_260px] xl:grid-cols-[280px_minmax(0,1fr)_340px_280px]">
        {/* Left Rail - Component Categories */}
        <div className="hidden min-h-0 overflow-y-auto border-r border-rigverse-border bg-rigverse-panel/50 lg:block">
          <LeftRail />
        </div>

        {/* Central Canvas - 3D Workspace */}
        <div className="relative min-h-0 min-w-0">
          <CentralCanvas stage={stage} />
        </div>

        {/* Right Panel - Contextual (Build Summary / Compatibility / Properties) */}
        <div className="hidden min-h-0 overflow-y-auto border-l border-rigverse-border bg-rigverse-panel/50 lg:block">
          <RightPanel stage={stage} />
        </div>

        {/* Dynamic Pricing - Live price freshness, price chips, savings vs MRP */}
        <div className="hidden min-h-0 overflow-y-auto border-l border-rigverse-border bg-rigverse-panel/50 lg:block">
          <DynamicPricingPanel />
        </div>
      </div>

      {/* Bottom Drawer - Expanded details (fixed-position, so it sits outside the grid) */}
      <BottomDrawer isOpen={isDrawerOpen} onClose={toggleDrawer} content={drawerContent} />

      {/* Buy All Modal */}
      <BuyAllModal isOpen={isBuyAllOpen} onClose={closeBuyAll} />

      {/* Mobile side drawers (slide from left/right) */}
      <AnimatePresence>
        {!isDesktop && isLeftRailOpen && (
          <motion.div
            initial={{ x: -320 }}
            animate={{ x: 0 }}
            exit={{ x: -320 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed inset-y-0 left-0 z-40 w-80 md:w-96 bg-rigverse-panel/95 backdrop-blur border-r border-rigverse-border"
          >
            <div className="h-full flex flex-col">
              <div className="flex items-center justify-between p-4 border-b border-rigverse-border">
                <h3 className="font-semibold">Components</h3>
                <button onClick={() => setLeftRailOpen(false)} className="p-2 rounded-lg hover:bg-white/10">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <LeftRail className="flex-1 overflow-y-auto" />
            </div>
          </motion.div>
        )}
        {!isDesktop && isRightPanelOpen && (
          <motion.div
            initial={{ x: 360 }}
            animate={{ x: 0 }}
            exit={{ x: 360 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed inset-y-0 right-0 z-40 w-96 bg-rigverse-panel/95 backdrop-blur border-l border-rigverse-border"
          >
            <div className="h-full flex flex-col">
              <div className="flex items-center justify-between p-4 border-b border-rigverse-border">
                <h3 className="font-semibold">Context</h3>
                <button onClick={() => setRightPanelOpen(false)} className="p-2 rounded-lg hover:bg-white/10">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <RightPanel className="flex-1 overflow-y-auto" stage={stage} />
            </div>
          </motion.div>
        )}
        {!isDesktop && isPricingOpen && (
          <motion.div
            initial={{ x: 300 }}
            animate={{ x: 0 }}
            exit={{ x: 300 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed inset-y-0 right-0 z-40 w-80 bg-rigverse-panel/95 backdrop-blur border-l border-rigverse-border"
          >
            <div className="h-full flex flex-col">
              <div className="flex items-center justify-between p-4 border-b border-rigverse-border">
                <h3 className="font-semibold">Live Pricing</h3>
                <button onClick={() => setPricingOpen(false)} className="p-2 rounded-lg hover:bg-white/10">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <DynamicPricingPanel className="flex-1 overflow-y-auto" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile backdrop - inside AnimatePresence for proper exit animation */}
      <AnimatePresence>
        {!isDesktop && (isLeftRailOpen || isRightPanelOpen || isPricingOpen) && (
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-30 bg-black/50"
            onClick={() => {
              setLeftRailOpen(false);
              setRightPanelOpen(false);
              setPricingOpen(false);
            }}
          />
        )}
      </AnimatePresence>

      {/* Mobile drawer triggers (only visible on mobile) */}
      <div className="lg:hidden fixed bottom-4 right-4 z-30 flex flex-col gap-2">
        <button
          onClick={() => setLeftRailOpen(true)}
          className="w-12 h-12 rounded-full bg-rigverse-panel/90 backdrop-blur border border-rigverse-border text-rigverse-neon-cyan shadow-xl hover:shadow-[0_0_20px_rgba(165,255,0,0.4)] flex items-center justify-center"
          aria-label="Open Components"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <button
          onClick={() => setRightPanelOpen(true)}
          className="w-12 h-12 rounded-full bg-rigverse-panel/90 backdrop-blur border border-rigverse-border text-rigverse-neon-violet shadow-xl hover:shadow-[0_0_20px_rgba(117,230,0,0.4)] flex items-center justify-center"
          aria-label="Open Context"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </button>
        <button
          onClick={() => setPricingOpen(true)}
          className="w-12 h-12 rounded-full bg-rigverse-panel/90 backdrop-blur border border-rigverse-border text-rigverse-neon-amber shadow-xl hover:shadow-[0_0_20px_rgba(255,186,0,0.4)] flex items-center justify-center"
          aria-label="Open Pricing"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </button>
      </div>
    </div>
  );
}