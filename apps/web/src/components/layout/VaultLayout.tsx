'use client';

import dynamic from 'next/dynamic';
import { TopBar } from './TopBar';
import { LeftRail } from './LeftRail';
import { RightPanel } from './RightPanel';
import { DynamicPricingPanel } from './DynamicPricingPanel';
import { BottomDrawer } from './BottomDrawer';
import { useBuildStore } from '@/stores/build';
import { useUIStore } from '@/stores/ui';

// CentralCanvas imports @react-three/postprocessing, which is not SSR-safe.
// Mount it only on the client to avoid a 500 during initial server render.
const CentralCanvas = dynamic(() => import('./CentralCanvas').then((mod) => mod.CentralCanvas), { ssr: false });

/**
 * The Vault workspace: top bar, component rail, 3D canvas, build/pricing panels and a details drawer.
 * Side panels collapse as the screen narrows so the canvas always keeps room:
 *   < md: canvas only | md: rail + canvas | lg: + build panel | xl: + pricing panel
 */
export function VaultLayout() {
  const stage = useBuildStore((s) => s.stage);
  const setStage = useBuildStore((s) => s.setStage);
  const isDrawerOpen = useUIStore((s) => s.isDrawerOpen);
  const toggleDrawer = useUIStore((s) => s.toggleDrawer);
  const drawerContent = useUIStore((s) => s.drawerContent);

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
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] lg:grid-cols-[260px_minmax(0,1fr)_320px] xl:grid-cols-[280px_minmax(0,1fr)_340px_280px]">
        {/* Left Rail - Component Categories */}
        <div className="hidden min-h-0 overflow-y-auto border-r border-rigverse-border bg-rigverse-panel/50 md:block">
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
        <div className="hidden min-h-0 overflow-y-auto border-l border-rigverse-border bg-rigverse-panel/50 xl:block">
          <DynamicPricingPanel />
        </div>
      </div>

      {/* Bottom Drawer - Expanded details (fixed-position, so it sits outside the grid) */}
      <BottomDrawer isOpen={isDrawerOpen} onClose={toggleDrawer} content={drawerContent} />
    </div>
  );
}
