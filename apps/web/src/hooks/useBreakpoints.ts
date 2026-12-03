// RIGVERSE — Breakpoint Detection Hook
// Detects mobile/tablet/desktop and updates UI store accordingly.

import { useEffect } from 'react';
import { useUIStore } from '@/stores/ui';

export function useBreakpoints() {
  const setDeviceBreakpoints = useUIStore((s) => s.setDeviceBreakpoints);

  useEffect(() => {
    const update = () => {
      const w = window.innerWidth;
      setDeviceBreakpoints(w < 768, w >= 768 && w < 1024, w >= 1024);
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [setDeviceBreakpoints]);
}