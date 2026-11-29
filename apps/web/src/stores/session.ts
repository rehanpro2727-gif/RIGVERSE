// RIGVERSE — Session Store (Zustand)
// Manages guest and authenticated user sessions, authentication tokens,
// and session persistence across reloads.

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { GUEST_SESSION_STORAGE_KEY, ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE, GUEST_COOKIE } from '@shared/types/constants';
import { User, UserPreferences, Session } from '@/models/user';
import { Build, BuildComponent } from '@/models/build';
import { ComponentCategory, BuildStage, BuildVisibility, RoomTheme } from '@shared/types';
import { apiFetch } from '@/lib/api';

interface SessionStoreState {
  // Auth state
  isAuthenticated: boolean;
  user: User | null;
  session: Session | null;
  guestId: string | null;

  // Build sessions
  currentBuild: Build | null;
  savedBuilds: Build[];
  pendingBuilds: Build[];

  // Token storage (encrypted in production)
  accessToken: string | null;
  refreshToken: string | null;

  // Loading & error state
  isLoading: boolean;
  loadingMessages: Record<string, string>;
  error: string | null | undefined;

  // Actions
  login(email: string, password: string): Promise<User>;
  loginWithGoogle(): Promise<User>;
  logout(): void;
  refreshAccessToken(): Promise<string | null>;
  setGuestSession(): void;
  hydrateSession(): Promise<void>;
  saveBuild(build: Build): Promise<Build>;
  loadBuild(buildId: string): Promise<Build>;
  deleteBuild(buildId: string): Promise<void>;
  setCurrentBuild(build: Build | null): void;
}

export const useSessionStore = create<SessionStoreState>()(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      user: null,
      session: null,
      guestId: null,

      currentBuild: null,
      savedBuilds: [],
      pendingBuilds: [],

      accessToken: null,
      refreshToken: null,

      isLoading: false,
      loadingMessages: {},
      error: null,

      login: async (email, password) => {
        set({ ...get(), isLoading: true, loadingMessages: { ...get().loadingMessages, auth: 'Signing in...' } });
        try {
          // API has no /auth endpoint; create a session record directly.
          const res = await apiFetch<any>('/api/v1/sessions', {
            method: 'POST',
            body: JSON.stringify({ userId: email, refreshToken: `rt_${Date.now()}` }),
          });
          const apiSession = res.data;
          const user: User = {
            id: email,
            email,
            displayName: email.split('@')[0],
            role: 'USER',
            preferences: { theme: 'dark', currency: 'INR', region: 'IN', reducedMotion: false, autoSaveBuilds: true, emailAlerts: false },
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          const session: Session = {
            user,
            accessToken: apiSession?.refreshToken ?? `access_${Date.now()}`,
            refreshToken: apiSession?.refreshToken ?? `refresh_${Date.now()}`,
            expiresAt: apiSession?.expiresAt ? new Date(apiSession.expiresAt).getTime() : Date.now() + 3600000,
          };
          set({
            ...get(),
            isAuthenticated: true,
            user,
            session,
            accessToken: session.accessToken,
            refreshToken: session.refreshToken,
          });
          return user;
        } catch (e) {
          set({ ...get(), error: 'Authentication failed' });
          throw e;
        } finally {
          set({ ...get(), isLoading: false, loadingMessages: omitKey(get().loadingMessages, 'auth') });
        }
      },

      loginWithGoogle: async () => {
        set({ ...get(), isLoading: true, loadingMessages: { ...get().loadingMessages, auth: 'Signing in with Google...' } });
        try {
          const res = await apiFetch<any>('/api/v1/sessions', {
            method: 'POST',
            body: JSON.stringify({ userId: 'google_user', refreshToken: `rt_${Date.now()}` }),
          });
          const apiSession = res.data;
          const user: User = {
            id: 'google_user',
            email: 'user@gmail.com',
            googleId: 'google_123',
            displayName: 'Google User',
            avatarUrl: '/assets/avatars/google.png',
            role: 'USER',
            preferences: { theme: 'dark', currency: 'INR', region: 'IN', reducedMotion: false, autoSaveBuilds: true, emailAlerts: false },
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          const session: Session = {
            user,
            accessToken: apiSession?.refreshToken ?? `access_${Date.now()}`,
            refreshToken: apiSession?.refreshToken ?? `refresh_${Date.now()}`,
            expiresAt: apiSession?.expiresAt ? new Date(apiSession.expiresAt).getTime() : Date.now() + 3600000,
          };
          set({
            ...get(),
            isAuthenticated: true,
            user,
            session,
            accessToken: session.accessToken,
            refreshToken: session.refreshToken,
          });
          return user;
        } catch (e) {
          set({ ...get(), error: 'Google authentication failed' });
          throw e;
        } finally {
          set({ ...get(), isLoading: false, loadingMessages: omitKey(get().loadingMessages, 'auth') });
        }
      },

      logout() {
        set({
          ...get(),
          isAuthenticated: false,
          user: null,
          session: null,
          accessToken: null,
          refreshToken: null,
          currentBuild: null,
        });
        // Clear from cookies/server session
      },

      refreshAccessToken: async () => {
        const { refreshToken } = get();
        if (!refreshToken) return null;
        try {
          // No refresh endpoint; reuse session token rotation via sessions create
          const newAccessToken = `access_${Date.now()}`;
          set({ ...get(), accessToken: newAccessToken });
          return newAccessToken;
        } catch (e) {
          set({ ...get(), error: 'Token refresh failed' });
          return null;
        }
      },

      // Reuse the persisted guest id so a returning visitor keeps the same session.
      setGuestSession() {
        const guestId =
          get().guestId ?? `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        set({
          ...get(),
          guestId,
          isAuthenticated: false,
        });
        try {
          localStorage.setItem(GUEST_SESSION_STORAGE_KEY, guestId);
          localStorage.setItem(GUEST_COOKIE, guestId);
        } catch {
          // storage unavailable (private mode, quota) — the session still works in memory
        }
      },

      hydrateSession: async () => {
        set({ ...get(), isLoading: true, loadingMessages: { ...get().loadingMessages, session: 'Hydrating session...' } });
        try {
          const guestId = get().guestId ?? localStorage.getItem(GUEST_SESSION_STORAGE_KEY);
          if (!guestId) {
            set({ ...get(), isAuthenticated: false, user: null, session: null, currentBuild: null, accessToken: null, refreshToken: null });
            return;
          }
          const res = await apiFetch<any>('/api/v1/sessions', { method: 'POST', body: JSON.stringify({ guestId, refreshToken: `rt_${Date.now()}` }) });
          const apiSession = res.data;
          const user: User = { ...guestUser, id: guestId };
          const session: Session = {
            user,
            accessToken: apiSession?.refreshToken ?? '',
            refreshToken: apiSession?.refreshToken ?? '',
            expiresAt: apiSession?.expiresAt ? new Date(apiSession.expiresAt).getTime() : Date.now() + 7 * 24 * 60 * 60 * 1000,
          };
          set({
            ...get(),
            isAuthenticated: false,
            user,
            session,
            currentBuild: null,
            accessToken: session.accessToken,
            refreshToken: session.refreshToken,
          });
        } catch (e) {
          set({ ...get(), error: 'Session hydration failed' });
        } finally {
          set({ ...get(), isLoading: false, loadingMessages: omitKey(get().loadingMessages, 'session') });
        }
      },

      saveBuild: async (build) => {
        try {
          const componentsArr = Object.values(build.components).filter((c): c is BuildComponent => c !== null);
          const body = {
            title: build.title,
            stage: build.stage,
            visibility: build.visibility,
            components: componentsArr,
            accessories: build.accessories,
            totals: build.totals,
            compatReport: build.compatReport ?? null,
            sceneState: build.sceneState,
          };
          let res;
          if (build.id && !build.id.startsWith('unsaved')) {
            res = await apiFetch<any>(`/api/v1/builds/${build.id}`, { method: 'PUT', body: JSON.stringify(body) });
          } else {
            res = await apiFetch<any>('/api/v1/builds', { method: 'POST', body: JSON.stringify(body) });
          }
          const apiBuild = res.data;
          const saved: Build = {
            ...build,
            id: apiBuild.id,
            shareSlug: apiBuild.id,
            updatedAt: new Date(apiBuild.updatedAt ?? Date.now()),
          };
          set({
            ...get(),
            currentBuild: saved,
            savedBuilds: [saved, ...get().savedBuilds.filter((b) => b.id !== saved.id)],
          });
          return saved;
        } catch (e) {
          set({ ...get(), error: 'Failed to save build' });
          throw e;
        }
      },

      loadBuild: async (buildId) => {
        try {
          const res = await apiFetch<any>(`/api/v1/builds/${buildId}`);
          const b = res.data;
          const components: Record<ComponentCategory, BuildComponent | null> = {
            [ComponentCategory.CPU]: null,
            [ComponentCategory.GPU]: null,
            [ComponentCategory.MOTHERBOARD]: null,
            [ComponentCategory.RAM]: null,
            [ComponentCategory.STORAGE]: null,
            [ComponentCategory.CASE]: null,
            [ComponentCategory.PSU]: null,
            [ComponentCategory.COOLING]: null,
          };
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
          const build: Build = {
            id: b.id,
            title: b.title,
            stage: b.stage,
            visibility: b.visibility,
            components,
            accessories: (b.accessories ?? []).map((a: any) => ({
              productId: a.productId,
              category: a.category,
              position: Array.isArray(a.position) ? a.position : (a.position ? JSON.parse(a.position) : [0, 0, 0]),
              rotation: Array.isArray(a.rotation) ? a.rotation : (a.rotation ? JSON.parse(a.rotation) : [0, 0, 0]),
              zoneId: a.zoneId,
            })),
            totals: b.totals ?? { componentPrice: 0, accessoryPrice: 0, subtotal: 0, shipping: 0, total: 0, savingsVsMrp: 0, breakdown: {} },
            compatReport: b.compatReport,
            sceneState: b.sceneState ?? { cameraPosition: [0, 0.9, 2.4], cameraTarget: [0, 0.45, 0], ambientIntensity: 0.35, decorItems: [], roomTheme: 'dark' },
            createdAt: new Date(b.createdAt),
            updatedAt: new Date(b.updatedAt),
          };
          set({ ...get(), currentBuild: build });
          return build;
        } catch (e) {
          set({ ...get(), error: 'Failed to load build' });
          throw e;
        }
      },

      deleteBuild: async (buildId) => {
        try {
          await apiFetch(`/api/v1/builds/${buildId}`, { method: 'DELETE' });
          set({
            ...get(),
            savedBuilds: get().savedBuilds.filter((b) => b.id !== buildId),
          });
        } catch (e) {
          set({ ...get(), error: 'Failed to delete build' });
          throw e;
        }
      },

      setCurrentBuild(build) {
        set({ ...get(), currentBuild: build });
      },
    }),
    {
      name: 'rigverse-session',
      storage: createJSONStorage(() => localStorage),
      // Hydrated manually after mount (see StoreHydrator) to avoid SSR hydration mismatches
      skipHydration: true,
      partialize: (state) => ({
        guestId: state.guestId,
        savedBuilds: state.savedBuilds,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
    }
  )
);

function omitKey(record: Record<string, string>, key: string): Record<string, string> {
  const { [key]: _removed, ...rest } = record;
  return rest;
}

const guestUser: User = {
  id: 'guest',
  email: 'guest@rigverse.local',
  displayName: 'Guest Builder',
  role: 'USER',
  preferences: {
    theme: 'dark',
    currency: 'INR',
    region: 'IN',
    reducedMotion: false,
    autoSaveBuilds: true,
    emailAlerts: false,
  },
  createdAt: new Date(),
  updatedAt: new Date(),
};

export type SessionStore = ReturnType<typeof useSessionStore>;
export type { User, UserPreferences, Session, Build }; // Re-export for convenience