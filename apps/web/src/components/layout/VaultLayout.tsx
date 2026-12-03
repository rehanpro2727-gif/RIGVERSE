'use client';

import dynamic from 'next/dynamic';
import { ReactNode, useEffect } from 'react';
import { TopBar } from './TopBar';
import { LeftRail } from './LeftRail';
import { RightPanel } from './RightPanel';
import { DynamicPricingPanel } from './DynamicPricingPanel';
import { BottomDrawer } from './BottomDrawer';
import { useBuildStore } from '@/stores/build';
import { useUIStore } from '@/stores/ui';
import { useBreakpoints } from '@/hooks/stores';
import { motion, AnimatePresence } from 'framer-motion';

// CentralCanvas imports @react-three/postprocessing, which is not SSR-safe.
// Mount it only on the client to avoid a 500 during initial server render.
const CentralCanvas = dynamic(
  () => import('./CentralCanvas').then((mod) => mod.CentralCanvas),
  { ssr: false }
);

export function VaultLayout({ children }: { children: ReactNode }) {
  const stage = useBuildStore((s) => s.stage);
  const setStage = useBuildStore((s) => s.setStage);
  const isDrawerOpen = useUIStore((s) => s.isDrawerOpen);
  const toggleDrawer = useUIStore((s) => s.toggleDrawer);
  const drawerContent = useUIStore((s) => s.drawerContent);
  const isLeftRailOpen = useUIStore((s) => s.isLeftRailOpen);
  const isRightPanelOpen = useUIStore((s) => s.isRightPanelOpen);
  const isPricingOpen = useUIStore((s) => s.isPricingOpen);
  const setLeftRailOpen = useUIStore((s: any) => s.setLeftRailOpen);
  const setRightPanelOpen = useUIStore((s: any) => s.setRightPanelOpen);
  const setPricingOpen = useUIStore((s: any) => s.setPricingOpen);
  const isMobile = useUIStore((s) => s.isMobile);
  const isTablet = useUIStore((s) => s.isTablet);
  const isDesktop = useUIStore((s) => s.isDesktop);

  // Initialize breakpoint detection
  useBreakpoints();

  // Close all mobile drawers when stage changes (mobile UX)
  useEffect(() => {
    if (isMobile) {
      setLeftRailOpen(false);
      setRightPanelOpen(false);
      setPricingOpen(false);
    }
  }, [stage, isMobile, setLeftRailOpen, setRightPanelOpen, setPricingOpen]);

  // Responsive grid: 4-col on desktop, 3-col on tablet (merge pricing into right),
  // 1-col on mobile with side drawers for left/right/pricing.
  const gridCols = isDesktop
    ? 'grid-cols-[280px_1fr_360px_300px]'
    : isTablet
    ? 'grid-cols-[280px_1fr_360px]'
    : 'grid-cols-[1fr]';

  const rightPanelWidth = isDesktop ? 'grid-cols-[280px_1fr_360px_300px]' : isTablet ? 'grid-cols-[280px_1fr_360px]' : 'grid-cols-[1fr]';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-rigverse-bg">
      {/* Background atmosphere */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--rigverse-neon-cyan)_0%,_transparent_70%)] opacity-[0.03]" />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-[radial-gradient(ellipse_at_top,_var(--rigverse-neon-violet)_0%,_transparent_60%)] opacity-[0.05] blur-3xl" />
      </div>

      {/* Top Bar - Stage navigator + global actions */}
      <TopBar stage={stage} onStageChange={setStage} />

      {/* Main responsive grid */}
      <div className={`grid h-full w-full grid-rows-[auto_1fr_auto] ${gridCols}`}>
        {/* Left Rail - Component Categories */}
        <LeftRail className="row-span-2 border-r border-rigverse-border bg-rigverse-panel/50 lg:block hidden" />

        {/* Central Canvas - 3D Workspace */}
        <CentralCanvas
          className="row-span-2 relative overflow-hidden"
          stage={stage}
        />

        {/* Right Panel - Contextual (Build Summary / Compatibility / Properties)} */}
        <RightPanel className="row-span-2 border-l border-rigverse-border bg-rigverse-panel/50 lg:block hidden" stage={stage} />

        {/* Dynamic Pricing - Live price freshness, price chips, savings vs MRP */}
        <DynamicPricingPanel className="row-span-2 border-l border-rigverse-border bg-rigverse-panel/50 lg:block hidden" />

        {/* Bottom Drawer - Expanded Details / Asset Library */}
        <BottomDrawer
          className="col-span-4 border-t border-rigverse-border bg-rigverse-panel/60"
          isOpen={isDrawerOpen}
          onClose={toggleDrawer}
          content={drawerContent}
        />
      </div>

      {/* Mobile side drawers (slide from left/right) */}
      <AnimatePresence>
        {isMobile && isLeftRailOpen && (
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
        {isMobile && isRightPanelOpen && (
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
        {isMobile && isPricingOpen && (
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
        {isMobile && (isLeftRailOpen || isRightPanelOpen || isPricingOpen) && (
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