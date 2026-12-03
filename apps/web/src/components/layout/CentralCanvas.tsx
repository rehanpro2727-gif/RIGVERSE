// RIGVERSE — Central Canvas (Phase 2: R3F wired + interactivity)
// 3D workspace canvas driven by the scene store and build store.
// Features: OrbitControls, clickable hotspots per component, focus highlight,
// stage-synced camera presets, view preset buttons.

'use client';

import * as THREE from 'three';
const RGBA = THREE.RGBAFormat;
import { Canvas, ThreeElements, useFrame, useThree } from '@react-three/fiber';
import { BlendFunction } from 'postprocessing';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import {
  EffectComposer,
  Bloom,
  ChromaticAberration,
  Noise,
  Vignette,
} from '@react-three/postprocessing';
import { useSceneStore, useBuildStore, useUIStore } from '@/hooks/stores';
import { ComponentCategory } from '@shared/types';
import { DEFAULT_DPR_CAP, MAX_TRIANGLE_BUDGET } from '@shared/types/constants';
import { BuildComponent, Accessory } from '@/models/build';
import { SCENES } from '@/stores/scene';
import { getProductSpecs } from '@/lib/catalog';
import { ComponentSpecsViewer } from '@/components/pc-forge/ComponentSpecsViewer';
import { useEffect, useMemo, useRef } from 'react';

// Fiber's three-types.d.ts declares `declare module 'react'` to extend
// JSX.IntrinsicElements with ThreeElements, but tsc isn't picking up that
// augmentation under jsx: preserve + isolatedModules. Re-declare it here so
// mesh, boxGeometry, ambientLight, pointLight, primitive etc. are valid JSX.
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements extends ThreeElements {}
  }
}

type MeshStandardMaterial = THREE.MeshStandardMaterial;

const CATEGORY_COLORS: Record<ComponentCategory, string> = {
  [ComponentCategory.CPU]: '#A5FF00',
  [ComponentCategory.GPU]: '#75E600',
  [ComponentCategory.MOTHERBOARD]: '#A5FF00',
  [ComponentCategory.RAM]: '#75E600',
  [ComponentCategory.STORAGE]: '#A5FF00',
  [ComponentCategory.CASE]: '#75E600',
  [ComponentCategory.PSU]: '#A5FF00',
  [ComponentCategory.COOLING]: '#75E600',
};

const VIEW_PRESETS: Record<string, { position: [number, number, number]; target: [number, number, number]; fov: number }> = {
  Isometric: { position: [2.6, 1.6, 3.2], target: [0, 0.3, 0], fov: 50 },
  Front:     { position: [0, 0.6, 4.2], target: [0, 0.3, 0], fov: 45 },
  Top:       { position: [0, 5.2, 0.6], target: [0, 0.3, 0], fov: 45 },
  Side:      { position: [4.2, 0.6, 0], target: [0, 0.3, 0], fov: 45 },
};

function ComponentMesh({
  comp,
  category,
  boxSegs,
  focused,
  explosionRef,
  onClick,
  onExpand,
}: {
  comp: BuildComponent;
  category: ComponentCategory;
  boxSegs: number;
  focused: boolean;
  /** Ref holding explosion progress (0 = assembled, 1 = fully exploded) */
  explosionRef: { current: number };
  onClick: (category: ComponentCategory) => void;
  onExpand?: (productId: string) => void;
}) {
  // Memoized so the THREE.Color isn't reallocated on every render of every mesh.
  const color = useMemo(() => new THREE.Color(CATEGORY_COLORS[category]), [category]);
  const emissiveIntensity = focused ? 0.9 : 0.4;
  const meshRef = useRef<THREE.Mesh>(null);

  // Exploded offset: spread outward from origin along the mount direction.
  const [mx, my, mz] = comp.position ?? [0, 0, 0];
  const len = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
  const EXPLODE_DIST = 1.6;
  const targetOffset = [(mx / len) * EXPLODE_DIST, (my / len) * EXPLODE_DIST, (mz / len) * EXPLODE_DIST];

  useFrame(() => {
    if (meshRef.current) {
      // gentle hover breathe on focused component
      const t = performance.now() * 0.002;
      const mat = meshRef.current.material as MeshStandardMaterial;
      mat.emissiveIntensity = THREE.MathUtils.lerp(
        mat.emissiveIntensity,
        focused ? 0.85 + 0.1 * Math.sin(t * 1.5) : emissiveIntensity,
        0.05,
      );
      // Smoothly translate to exploded/assembled position imperatively (no React re-render).
      // Early-out when already at target to avoid needless lerp math each frame.
      const progress = explosionRef.current;
      const tx = mx + targetOffset[0] * progress;
      const ty = my + targetOffset[1] * progress;
      const tz = mz + targetOffset[2] * progress;
      const p = meshRef.current.position;
      if (
        Math.abs(p.x - tx) > 1e-4 ||
        Math.abs(p.y - ty) > 1e-4 ||
        Math.abs(p.z - tz) > 1e-4
      ) {
        p.set(
          THREE.MathUtils.lerp(p.x, tx, 0.12),
          THREE.MathUtils.lerp(p.y, ty, 0.12),
          THREE.MathUtils.lerp(p.z, tz, 0.12),
        );
      }
    }
  });

  return (
    <mesh
      ref={meshRef}
      position={comp.position ?? [0, 0, 0]}
      rotation={comp.rotation ?? [0, 0, 0]}
      castShadow
      receiveShadow
      onPointerDown={() => {
        onClick(category);
        onExpand?.(comp.productId);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        (e.currentTarget as any).userData.hovered = true;
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        (e.currentTarget as any).userData.hovered = false;
      }}
    >
      <boxGeometry args={[0.7, 0.7, 0.7, boxSegs, boxSegs, boxSegs]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={emissiveIntensity} />
    </mesh>
  );
}

function HotspotRing({ category, position, explosionRef }: { category: ComponentCategory; position: [number, number, number]; explosionRef: { current: number } }) {
  const color = CATEGORY_COLORS[category];
  const { camera } = useThree();
  const ringRef = useRef<THREE.Mesh>(null);
  const groupRef = useRef<THREE.Group>(null);

  // Keep the ring facing the camera (billboard) every frame.
  useFrame(() => {
    if (ringRef.current) {
      ringRef.current.lookAt(camera.position);
      ringRef.current.rotation.order = 'YXZ';
    }
  });

  const [px, py, pz] = position;
  const len = Math.sqrt(px * px + py * py + pz * pz) || 1;
  const EXPLODE_DIST = 1.6;
  const targetOffset = [(px / len) * EXPLODE_DIST, (py / len) * EXPLODE_DIST, (pz / len) * EXPLODE_DIST];

  useFrame(() => {
    if (groupRef.current) {
      const progress = explosionRef.current;
      const tx = px + targetOffset[0] * progress;
      const ty = py + 0.62 + targetOffset[1] * progress;
      const tz = pz + targetOffset[2] * progress;
      const p = groupRef.current.position;
      if (
        Math.abs(p.x - tx) > 1e-4 ||
        Math.abs(p.y - ty) > 1e-4 ||
        Math.abs(p.z - tz) > 1e-4
      ) {
        p.set(
          THREE.MathUtils.lerp(p.x, tx, 0.12),
          THREE.MathUtils.lerp(p.y, ty, 0.12),
          THREE.MathUtils.lerp(p.z, tz, 0.12),
        );
      }
    }
  });

  return (
    <group ref={groupRef} position={[px, py + 0.62, pz]}>
      <mesh
        ref={ringRef}
        rotation={[Math.PI / 2, 0, 0]}
        scale={1.35}
      >
        <torusGeometry args={[0.28, 0.035, 16, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} />
      </mesh>
    </group>
  );
}

function AccessoryMesh({ acc, sphereSegs, explosionRef, onExpand }: { acc: Accessory; sphereSegs: number; explosionRef: { current: number }; onExpand?: (productId: string) => void }) {
  const [ax, ay, az] = acc.position;
  const len = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
  const EXPLODE_DIST = 1.6;
  const targetOffset = [(ax / len) * EXPLODE_DIST, (ay / len) * EXPLODE_DIST, (az / len) * EXPLODE_DIST];
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    if (meshRef.current) {
      const progress = explosionRef.current;
      const tx = ax + targetOffset[0] * progress;
      const ty = ay + targetOffset[1] * progress;
      const tz = az + targetOffset[2] * progress;
      const p = meshRef.current.position;
      if (
        Math.abs(p.x - tx) > 1e-4 ||
        Math.abs(p.y - ty) > 1e-4 ||
        Math.abs(p.z - tz) > 1e-4
      ) {
        p.set(
          THREE.MathUtils.lerp(p.x, tx, 0.12),
          THREE.MathUtils.lerp(p.y, ty, 0.12),
          THREE.MathUtils.lerp(p.z, tz, 0.12),
        );
      }
    }
  });

  return (
    <mesh
      ref={meshRef}
      position={acc.position}
      rotation={acc.rotation}
      castShadow
      receiveShadow
      onPointerDown={() => onExpand?.(acc.productId)}
    >
      <sphereGeometry args={[0.3, sphereSegs, sphereSegs]} />
      <meshStandardMaterial color="#A5FF00" emissive="#A5FF00" emissiveIntensity={0.3} />
    </mesh>
  );
}

// Phase 6: memoized scene background. The previous inline JSX allocated a new
// THREE.Color / DataTexture / CanvasTexture on every render and never disposed
// them, leaking GPU memory. This builds the texture once per (type, color) pair
// and disposes the previous one on change/unmount.
function SceneBackground({ type, color }: { type: 'hdr' | 'gradient' | 'solid'; color: string }) {
  const texture = useMemo(() => {
    if (type === 'solid') {
      return new THREE.Color(color);
    }
    if (type === 'hdr') {
      const tex = new THREE.DataTexture(
        new Uint8Array([
          0, 0, 0, 255, 64, 64, 64, 255, 128, 128, 128, 255, 192,
          192, 192, 192, 255,
        ]),
        2,
        2,
        RGBA,
      );
      tex.needsUpdate = true;
      return tex;
    }
    // gradient
    const gradCanvas = document.createElement('canvas');
    gradCanvas.width = 2;
    gradCanvas.height = 256;
    const ctx = gradCanvas.getContext('2d')!;
    const top = new THREE.Color(color);
    const bottom = new THREE.Color('#050705');
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, top.getStyle());
    gradient.addColorStop(1, bottom.getStyle());
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 2, 256);
    return new THREE.CanvasTexture(gradCanvas);
  }, [type, color]);

  // Dispose the previous texture when it changes or the component unmounts.
  useEffect(() => {
    return () => {
      if (texture instanceof THREE.Texture) texture.dispose();
    };
  }, [texture]);

  return <primitive object={texture} attach="background" />;
}

export function CentralCanvas({ className, stage }: { className?: string; stage?: string }) {
  const scene = useSceneStore((s) => s.scene);
  const lightingRig = useSceneStore((s) => s.lightingRig);
  const postFx = useSceneStore((s) => s.postFx);
  const dprCap = useSceneStore((s) => s.dprCap);
  const triangleBudget = useSceneStore((s) => s.triangleBudget);
  const components = useBuildStore((s) => s.components);
  const accessories = useBuildStore((s) => s.accessories);
  const focusedCategory = useBuildStore((s) => s.focusedCategory);
  const setFocusedCategory = useBuildStore((s) => s.setFocusedCategory);
  const setCameraPreset = useSceneStore((s) => s.setCameraPreset);
  const updateSceneState = useSceneStore((s) => s.updateSceneState);
  const viewMode = useSceneStore((s) => s.viewMode);
  const setViewMode = useSceneStore((s) => s.setViewMode);
  const setDrawerContent = useUIStore((s) => s.setDrawerContent);
  const toggleDrawer = useUIStore((s) => s.toggleDrawer);

  const handleExpandComponent = async (productId: string) => {
    const specs = await getProductSpecs(productId);
    setDrawerContent(<ComponentSpecsViewer specs={specs ?? null} />);
    toggleDrawer();
  };

  const handleExpandAccessory = async (productId: string) => {
    const specs = await getProductSpecs(productId);
    setDrawerContent(<ComponentSpecsViewer specs={specs ?? null} />);
    toggleDrawer();
  };

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  // Explosion progress: 0 = assembled at mount positions, 1 = fully exploded outward.
  // Kept in a ref + state so useFrame mutates it imperatively without re-rendering
  // React every frame; ComponentMesh reads it directly via its own internal lerp.
  const explosionRef = useRef(0);

  // Smoothly animate explosion progress toward target based on viewMode.
  useFrame(() => {
    const target = viewMode === 'exploded' ? 1 : 0;
    explosionRef.current = THREE.MathUtils.lerp(explosionRef.current, target, 0.08);
  });

  const budgetFactor = Math.min(16, Math.max(1, Math.round((triangleBudget ?? MAX_TRIANGLE_BUDGET) / 50000)));
  const boxSegs = Math.min(8, Math.ceil(budgetFactor / 2));
  const sphereSegs = Math.min(32, Math.ceil(budgetFactor * 2));

  const cameraPreset = scene?.camera ?? { position: [0, 0.9, 2.4], target: [0, 0.45, 0], fov: 50 };
  const bgColor = scene?.environment.color ?? '#050705';
  const envType = scene?.environment.type ?? 'gradient';

  const key = lightingRig?.key ?? { intensity: 2.2, color: '#A5FF00', position: [2.5, 3, 2.5] };
  const fill = lightingRig?.fill ?? { intensity: 0.8, color: '#75E600', position: [-2.5, 2, 1.5] };
  const rim = lightingRig?.rim ?? { intensity: 1.5, color: '#A5FF00', position: [0, 2.5, -2.5] };
  const ambient = lightingRig?.ambient ?? { intensity: 0.35, color: '#1A1A2E' };

  // Sync camera preset when stage changes.
  useEffect(() => {
    if (!scene) return;
    const preset = SCENES[stage as 'forge' | 'studio' | 'showcase'] ?? scene;
    const cam = preset.camera;
    setCameraPreset({ position: cam.position, target: cam.target, fov: cam.fov });
    updateSceneState({ cameraPosition: cam.position, cameraTarget: cam.target });
  }, [stage, scene, setCameraPreset, updateSceneState]);

  // Imperative OrbitControls setup (not an Object3D, so it can't be a JSX child).
  const { camera, gl } = useThree();
  useEffect(() => {
    if (!canvasRef.current || !camera) return;
    const controls = new OrbitControls(camera, canvasRef.current);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enableZoom = true;
    controls.enablePan = false;
    controls.autoRotate = false;
    controls.minDistance = 1.2;
    controls.maxDistance = 9;
    controls.target.set(...cameraPreset.target);
    controlsRef.current = controls;
    return () => controls.dispose();
  }, [camera, cameraPreset]);

  // Pump damping each frame.
  useFrame(() => {
    if (controlsRef.current) controlsRef.current.update();
  });

  return (
    <div className={['relative h-full w-full bg-rigverse-bg overflow-hidden', className].filter(Boolean).join(' ')}>
      <Canvas
        ref={canvasRef}
        camera={{ position: cameraPreset.position, fov: cameraPreset.fov, lookAt: cameraPreset.target }}
        dpr={dprCap ?? DEFAULT_DPR_CAP}
        shadows
      >
        <ambientLight intensity={ambient.intensity} color={ambient.color} />
        <pointLight intensity={key.intensity} color={key.color} position={key.position} castShadow />
        <pointLight intensity={fill.intensity} color={fill.color} position={fill.position} />
        <pointLight intensity={rim.intensity} color={rim.color} position={rim.position} />

        {/* Environment background — memoized + disposed to avoid GPU texture leaks */}
        <SceneBackground type={envType} color={bgColor} />

        {postFx.bloom || postFx.chromaticAberration || postFx.filmGrain || postFx.vignette ? (
          <EffectComposer>
            {postFx.bloom && (
              <Bloom
                blendFunction={BlendFunction.NORMAL}
                intensity={postFx.bloomIntensity}
                luminanceThreshold={0.1}
                luminanceSmoothing={0.95}
              />
            )}
            {postFx.chromaticAberration && (
              <ChromaticAberration offset={[0.0015, 0]} radialModulation />
            )}
            {postFx.filmGrain && (
              <Noise blendFunction={BlendFunction.SCREEN} opacity={0.04} />
            )}
            {postFx.vignette && (
              <Vignette
                blendFunction={BlendFunction.NORMAL}
                eskil={false}
                darkness={0.7}
                offset={0.25}
              />
            )}
          </EffectComposer>
        ) : null}

        {Object.entries(components).map(([category, comp]) => {
          if (!comp || comp.hidden) return null;
          const cat = category as ComponentCategory;
          return (
            <group key={comp.productId}>
              <ComponentMesh
                comp={comp}
                category={cat}
                boxSegs={boxSegs}
                focused={focusedCategory === cat}
                explosionRef={explosionRef}
                onClick={setFocusedCategory}
                onExpand={handleExpandComponent}
              />
              <HotspotRing category={cat} position={comp.position ?? [0, 0, 0]} explosionRef={explosionRef} />
            </group>
          );
        })}

        {accessories.map((acc) => (
          <AccessoryMesh key={acc.productId} acc={acc} sphereSegs={sphereSegs} explosionRef={explosionRef} onExpand={handleExpandAccessory} />
        ))}
      </Canvas>

      {/* View preset buttons overlay */}
      <div className="absolute top-4 right-4 z-20 flex flex-col gap-2">
        <h2 className="text-xs font-semibold text-rigverse-muted uppercase tracking-wider ml-2 mb-1">Views</h2>
        {Object.entries(VIEW_PRESETS).map(([name, preset]) => (
          <button
            key={name}
            onClick={() => {
              const c = controlsRef.current;
              if (!c) return;
              c.target.set(...preset.target);
              const pos = preset.position;
              c.object.position.set(pos[0], pos[1], pos[2]);
              c.update();
              setCameraPreset({ position: preset.position, target: preset.target, fov: preset.fov });
            }}
            className="w-10 h-10 rounded-lg border border-white/10 bg-white/[0.03] text-[10px] font-semibold text-rigverse-muted hover:bg-white/10 hover:text-white hover:border-white/30 transition-all flex items-center justify-center"
          >
            {name}
          </button>
        ))}
        {/* Assembled / Exploded toggle */}
        <button
          onClick={() => setViewMode(viewMode === 'assembled' ? 'exploded' : 'assembled')}
          className={`w-10 h-10 rounded-lg border border-white/10 bg-white/[0.03] text-[10px] font-semibold text-rigverse-muted hover:bg-white/10 hover:text-white hover:border-white/30 transition-all flex items-center justify-center ${viewMode === 'exploded' ? 'bg-rigverse-neon-cyan/20 border-rigverse-neon-cyan/50 text-rigverse-neon-cyan' : ''}`}
        >
          {viewMode === 'assembled' ? 'Explode' : 'Assemble'}
        </button>
      </div>

      {/* Focus chip */}
      {focusedCategory && (
        <div className="absolute bottom-6 left-4 z-20 glass-panel px-3 py-1.5 rounded-full border border-rigverse-border/50 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: CATEGORY_COLORS[focusedCategory] }} />
          <span className="text-[10px] font-semibold text-white uppercase tracking-wider">{focusedCategory}</span>
        </div>
      )}
    </div>
  );
}
