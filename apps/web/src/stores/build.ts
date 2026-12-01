// RIGVERSE — Build State Store (Zustand)
// The single source of truth for the configurator state.

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type {
  Accessory,
  BuildComponent,
  BuildTotals,
  CompatibilityReport,
  SceneState,
} from '@/models/build';
import type { ComponentSpecs } from '@/models/product';
import { ComponentCategory, AccessoryCategory, BuildStage } from '@shared/types';
import { usePricingStore } from '@/stores/pricing';
import { useUIStore } from '@/stores/ui';
import { apiFetch } from '@/lib/api';
import { computeTotals } from '@/lib/totals';
import { getProductSpecs } from '@/lib/catalog';
import { getCompatibilityScore, getOverallStatus, runCompatibilityCheck } from '@/lib/engine/check';

interface BuildStoreState {
  // Core state
  buildId: string | null;
  stage: BuildStage;
  components: Record<ComponentCategory, BuildComponent | null>;
  accessories: Accessory[];
  totals: BuildTotals;
  compatReport: CompatibilityReport | null;
  focusedCategory: ComponentCategory | null;
  isHydrating: boolean;
  isDirty: boolean;
  lastSavedAt: number | null;
  sceneState: SceneState;
  createdAt: Date | null;
  updatedAt: Date | null;

  // Actions
  setStage(stage: BuildStage): void;
  selectComponent(category: ComponentCategory, component: BuildComponent): void;
  removeComponent(category: ComponentCategory): void;
  updateComponentPlacement(
    category: ComponentCategory,
    position: [number, number, number],
    rotation: [number, number, number],
    mountPointId?: string,
  ): void;
  toggleComponentLock(category: ComponentCategory): void;
  toggleComponentHidden(category: ComponentCategory): void;
  setFocusedCategory(category: ComponentCategory | null): void;
  addAccessory(accessory: Accessory): void;
  removeAccessory(index: number): void;
  updateAccessoryPlacement(
    index: number,
    position: [number, number, number],
    rotation: [number, number, number],
    zoneId?: string,
  ): void;
  runCompatibilityCheck(): CompatibilityReport;
  recalcTotals(): void;
  resetBuild(): void;
  hydrateBuild(id: string): Promise<void>;
  saveBuild(): Promise<string>; // returns shareSlug
}

const emptyComponents = (): Record<ComponentCategory, BuildComponent | null> => ({
  [ComponentCategory.CPU]: null,
  [ComponentCategory.GPU]: null,
  [ComponentCategory.MOTHERBOARD]: null,
  [ComponentCategory.RAM]: null,
  [ComponentCategory.STORAGE]: null,
  [ComponentCategory.CASE]: null,
  [ComponentCategory.PSU]: null,
  [ComponentCategory.COOLING]: null,
});

const zeroTotals = (): BuildTotals => ({
  componentPrice: 0,
  accessoryPrice: 0,
  subtotal: 0,
  shipping: 0,
  total: 0,
  savingsVsMrp: 0,
  breakdown: {},
});

const defaultSceneState = (): SceneState => ({
  cameraPosition: [0, 0.9, 2.4],
  cameraTarget: [0, 0.45, 0],
  ambientIntensity: 0.35,
  decorItems: [],
  roomTheme: 'dark',
});

const demoComponent = (
  productId: string,
  category: ComponentCategory,
  mountPointId: string,
): BuildComponent => ({
  productId,
  category,
  position: [0, 0, 0],
  rotation: [0, 0, 0],
  mountPointId,
  locked: false,
  hidden: false,
});

type PersistedBuild = Pick<BuildStoreState, 'buildId' | 'components' | 'accessories' | 'sceneState'>;

export const useBuildStore = create<BuildStoreState>()(
  persist(
    (set, get) => {
      // Totals and compatibility depend on the selection, so refresh both after any change.
      const refresh = () => {
        get().recalcTotals();
        get().runCompatibilityCheck();
      };

      return {
        buildId: null,
        stage: BuildStage.FORGE,
        components: emptyComponents(),
        accessories: [],
        totals: zeroTotals(),
        compatReport: null,
        focusedCategory: null,
        isHydrating: false,
        isDirty: false,
        lastSavedAt: null,
        sceneState: defaultSceneState(),
        createdAt: null,
        updatedAt: null,

        setStage(stage) {
          set({ stage });
          // Keep UIStore.stage in sync so TopBar/page reflect the same stage.
          useUIStore.getState().setStage(stage);
        },

        selectComponent(category, component) {
          set((s) => ({ components: { ...s.components, [category]: component }, isDirty: true }));
          refresh();
        },

        removeComponent(category) {
          set((s) => ({ components: { ...s.components, [category]: null }, isDirty: true }));
          refresh();
        },

        updateComponentPlacement(category, position, rotation, mountPointId) {
          const current = get().components[category];
          if (!current) return;
          set((s) => ({
            components: { ...s.components, [category]: { ...current, position, rotation, mountPointId } },
            isDirty: true,
          }));
        },

        toggleComponentLock(category) {
          const current = get().components[category];
          if (!current) return;
          set((s) => ({
            components: { ...s.components, [category]: { ...current, locked: !current.locked } },
            isDirty: true,
          }));
        },

        toggleComponentHidden(category) {
          const current = get().components[category];
          if (!current) return;
          set((s) => ({
            components: { ...s.components, [category]: { ...current, hidden: !current.hidden } },
            isDirty: true,
          }));
          refresh();
        },

        setFocusedCategory(category: ComponentCategory | null) {
          set({ focusedCategory: category });
        },

        addAccessory(accessory) {
          set((s) => ({ accessories: [...s.accessories, accessory], isDirty: true }));
          get().recalcTotals();
        },

        removeAccessory(index) {
          set((s) => ({ accessories: s.accessories.filter((_a, i) => i !== index), isDirty: true }));
          get().recalcTotals();
        },

        updateAccessoryPlacement(index, position, rotation, zoneId) {
          const accessory = get().accessories[index];
          if (!accessory) return;
          set((s) => ({
            accessories: s.accessories.map((a, i) => (i === index ? { ...a, position, rotation, zoneId } : a)),
            isDirty: true,
          }));
        },

        runCompatibilityCheck() {
          // The engine works on specs, so resolve each selected product to its specs (async).
          const state = get();
          const components = state.components;

          // Create an async function to fetch specs and run compatibility
          const runCheck = async () => {
            const specs: Record<string, ComponentSpecs | null> = {};
            for (const [category, comp] of Object.entries(components)) {
              specs[category] = comp && !comp.hidden ? await getProductSpecs(comp.productId) ?? null : null;
            }

            const results = runCompatibilityCheck(specs, {});
            const report: CompatibilityReport = {
              buildId: state.buildId ?? 'unsaved',
              checkedAt: new Date(),
              results,
              overall: getOverallStatus(results),
              score: getCompatibilityScore(results),
            };
            set({ compatReport: report });
            return report;
          };

          // Fire and forget - update store when done
          runCheck();
          // Return current report synchronously (may be stale until async completes)
          return state.compatReport ?? {
            buildId: 'unsaved',
            checkedAt: new Date(),
            results: [],
            overall: 'PASS',
            score: 100,
          };
        },

        recalcTotals() {
          const { components, accessories } = get();
          const snapshots = usePricingStore.getState().snapshots;
          set({ totals: computeTotals(components, accessories, snapshots) });
        },

        resetBuild() {
          set({
            buildId: null,
            stage: BuildStage.FORGE,
            components: emptyComponents(),
            accessories: [],
            totals: zeroTotals(),
            compatReport: null,
            sceneState: defaultSceneState(),
            isHydrating: false,
            isDirty: false,
            lastSavedAt: null,
          });
        },

        hydrateBuild: async (id) => {
          set({ isHydrating: true });
          try {
            const res = await apiFetch<any>(`/api/v1/builds/${id}`);
            const b = res.data;
            const components = emptyComponents();
            for (const c of b.components ?? []) {
              components[c.category as ComponentCategory] = {
                productId: c.productId,
                category: c.category as ComponentCategory,
                position: c.position ? JSON.parse(c.position) : [0, 0, 0],
                rotation: c.rotation ? JSON.parse(c.rotation) : [0, 0, 0],
                mountPointId: c.mountPointId,
                locked: c.locked ?? false,
                hidden: c.hidden ?? false,
              };
            }
            const accessories = (b.accessories ?? []).map((a: any) => ({
              productId: a.productId,
              category: a.category,
              position: Array.isArray(a.position) ? a.position : (a.position ? JSON.parse(a.position) : [0, 0, 0]),
              rotation: Array.isArray(a.rotation) ? a.rotation : (a.rotation ? JSON.parse(a.rotation) : [0, 0, 0]),
              zoneId: a.zoneId,
            }));
            set({
              buildId: b.id ?? id,
              stage: b.stage ?? BuildStage.FORGE,
              components,
              accessories,
              sceneState: b.sceneState ?? defaultSceneState(),
              createdAt: b.createdAt ? new Date(b.createdAt) : new Date(),
              updatedAt: b.updatedAt ? new Date(b.updatedAt) : new Date(),
              isHydrating: false,
              isDirty: false,
              lastSavedAt: b.updatedAt ? new Date(b.updatedAt).getTime() : null,
            });
            // Sync UIStore stage to the hydrated stage so page/TopBar stay consistent.
            useUIStore.getState().setStage(b.stage ?? BuildStage.FORGE);
            refresh();
          } catch (e) {
            set({ isHydrating: false });
            throw e;
          }
        },

        saveBuild: async () => {
          const { buildId, components, accessories, sceneState, stage, totals, compatReport } = get();
          const componentsArr = Object.values(components).filter((c): c is BuildComponent => c !== null);
          const body = {
            title: 'Saved Build',
            stage,
            visibility: 'PRIVATE',
            components: componentsArr,
            accessories,
            totals,
            compatReport: compatReport ?? null,
            sceneState,
          };
          try {
            let res;
            if (buildId) {
              res = await apiFetch<any>(`/api/v1/builds/${buildId}`, { method: 'PUT', body: JSON.stringify(body) });
            } else {
              res = await apiFetch<any>('/api/v1/builds', { method: 'POST', body: JSON.stringify(body) });
            }
            const apiBuild = res.data;
            set({ buildId: apiBuild.id, isDirty: false, lastSavedAt: Date.now(), updatedAt: new Date(apiBuild.updatedAt ?? Date.now()) });
            return apiBuild.id ?? apiBuild.shareSlug ?? '';
          } catch (e) {
            throw e;
          }
        },
      };
    },
    {
      name: 'rigverse-build',
      storage: createJSONStorage(() => localStorage),
      // Hydrated manually after mount (see StoreHydrator) to avoid SSR hydration mismatches
      skipHydration: true,
      partialize: (state): PersistedBuild => ({
        buildId: state.buildId,
        components: state.components,
        accessories: state.accessories,
        sceneState: state.sceneState,
      }),
    },
  ),
);

export type BuildStore = ReturnType<typeof useBuildStore>;
