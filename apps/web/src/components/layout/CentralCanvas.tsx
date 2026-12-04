// RIGVERSE — Central Canvas
// 3D workspace driven by the scene store and build store.
// Features: OrbitControls, clickable component meshes, focus highlight,
// stage-synced and button-driven camera presets, assembled/exploded view.
//
// R3F hooks (useFrame / useThree) only work in components rendered *inside* <Canvas>,
// so everything that needs them lives in SceneRig / the mesh components below, and the
// outer CentralCanvas only reads stores and renders the DOM overlay.

'use client';

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { BlendFunction } from 'postprocessing';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer, Bloom, ChromaticAberration, Noise, Vignette } from '@react-three/postprocessing';
import { useSceneStore, useBuildStore, useUIStore } from '@/hooks/stores';
import { ComponentCategory } from '@shared/types';
import { DEFAULT_DPR_CAP, MAX_TRIANGLE_BUDGET } from '@shared/types/constants';
import type { BuildComponent, Accessory } from '@/models/build';
import type { CameraPreset, PostFXSettings } from '@/models/scene';
import { SCENES } from '@/stores/scene';
import { getProductSpecs } from '@/lib/catalog';
import {
  DEFAULT_COMPONENT_POSITIONS,
  accessoryFallbackPosition,
  explodedPosition,
  resolvePosition,
  type Vec3,
} from '@/lib/scene-layout';
import { ComponentSpecsViewer } from '@/components/pc-forge/ComponentSpecsViewer';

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

const VIEW_PRESETS: Record<string, CameraPreset> = {
  Isometric: { position: [2.6, 1.6, 3.2], target: [0, 0.3, 0], fov: 50 },
  Front: { position: [0, 0.6, 4.2], target: [0, 0.3, 0], fov: 45 },
  Top: { position: [0, 5.2, 0.6], target: [0, 0.3, 0], fov: 45 },
  Side: { position: [4.2, 0.6, 0], target: [0, 0.3, 0], fov: 45 },
};

const FALLBACK_CAMERA: CameraPreset = { position: [0, 0.9, 2.4], target: [0, 0.45, 0], fov: 50 };

/**
 * The scene is ~3.2 units wide, but a side-panel layout can leave the canvas portrait-shaped,
 * where a vertical-fov camera crops the sides. Dolly the camera back when the aspect is narrow.
 */
function fitScale(width: number, height: number): number {
  const aspect = width / Math.max(1, height);
  return Math.max(1, 1.45 / aspect);
}

function scaledFromTarget(position: Vec3, target: Vec3, k: number): Vec3 {
  return [
    target[0] + (position[0] - target[0]) * k,
    target[1] + (position[1] - target[1]) * k,
    target[2] + (position[2] - target[2]) * k,
  ];
}

/** Ease a mesh towards its exploded/assembled position without re-rendering React. */
function easeToward(obj: THREE.Object3D, goal: Vec3, rate = 0.12) {
  const p = obj.position;
  // Already there: skip the lerp math (runs for every mesh every frame).
  if (Math.abs(p.x - goal[0]) < 1e-4 && Math.abs(p.y - goal[1]) < 1e-4 && Math.abs(p.z - goal[2]) < 1e-4) return;
  p.set(
    THREE.MathUtils.lerp(p.x, goal[0], rate),
    THREE.MathUtils.lerp(p.y, goal[1], rate),
    THREE.MathUtils.lerp(p.z, goal[2], rate),
  );
}

/* -------------------------------------------------------------------------- */
/*  Scene pieces (rendered inside <Canvas>)                                    */
/* -------------------------------------------------------------------------- */

/** Drives the explosion progress, the OrbitControls and animated camera moves. */
function SceneRig({ explosionRef }: { explosionRef: { current: number } }) {
  const { camera, gl } = useThree();
  const size = useThree((st) => st.size);
  const controlsRef = useRef<OrbitControls | null>(null);
  const goal = useRef({ position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 50, active: false });
  const preset = useSceneStore((s) => s.activeCameraPreset ?? s.scene?.camera ?? FALLBACK_CAMERA);

  // Create the controls once per camera/renderer and snap to the current preset.
  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enablePan = false;
    controls.minDistance = 1.2;
    controls.maxDistance = 16;
    // Grabbing the scene cancels any camera animation that is still running.
    const cancel = () => {
      goal.current.active = false;
    };
    controls.addEventListener('start', cancel);

    const start = useSceneStore.getState().activeCameraPreset ?? useSceneStore.getState().scene?.camera ?? FALLBACK_CAMERA;
    const { clientWidth: width, clientHeight: height } = gl.domElement;
    camera.position.set(...scaledFromTarget(start.position, start.target, fitScale(width, height)));
    controls.target.set(...start.target);
    if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      (camera as THREE.PerspectiveCamera).fov = start.fov;
      (camera as THREE.PerspectiveCamera).updateProjectionMatrix();
    }
    controls.update();

    controlsRef.current = controls;
    return () => {
      controls.removeEventListener('start', cancel);
      controls.dispose();
      controlsRef.current = null;
    };
  }, [camera, gl]);

  // A new preset (stage change or a view button) starts a smooth move.
  useEffect(() => {
    goal.current.position.set(...scaledFromTarget(preset.position, preset.target, fitScale(size.width, size.height)));
    goal.current.target.set(...preset.target);
    goal.current.fov = preset.fov;
    goal.current.active = true;
  }, [preset, size.width, size.height]);

  useFrame(() => {
    const target = useSceneStore.getState().viewMode === 'exploded' ? 1 : 0;
    explosionRef.current = THREE.MathUtils.lerp(explosionRef.current, target, 0.08);

    const controls = controlsRef.current;
    if (!controls) return;
    const g = goal.current;
    if (g.active) {
      camera.position.lerp(g.position, 0.08);
      controls.target.lerp(g.target, 0.08);
      const cam = camera as THREE.PerspectiveCamera;
      if (cam.isPerspectiveCamera && Math.abs(cam.fov - g.fov) > 0.01) {
        cam.fov = THREE.MathUtils.lerp(cam.fov, g.fov, 0.08);
        cam.updateProjectionMatrix();
      }
      if (camera.position.distanceTo(g.position) < 0.01 && controls.target.distanceTo(g.target) < 0.01) {
        g.active = false;
      }
    }
    controls.update();
  });

  return null;
}

/** Scene background: solid colour, vertical gradient or a placeholder stepped ramp. */
function SceneBackground({ type, color }: { type: 'hdr' | 'gradient' | 'solid'; color: string }) {
  const { scene } = useThree();

  useEffect(() => {
    const previous = scene.background;
    let texture: THREE.Texture | null = null;

    if (type === 'solid') {
      scene.background = new THREE.Color(color);
    } else if (type === 'hdr') {
      // 2x2 RGBA ramp (16 bytes). Stands in for a real HDRI until one is loaded.
      texture = new THREE.DataTexture(
        new Uint8Array([0, 0, 0, 255, 64, 64, 64, 255, 128, 128, 128, 255, 192, 192, 192, 255]),
        2,
        2,
        THREE.RGBAFormat,
      );
      texture.magFilter = THREE.LinearFilter;
      texture.minFilter = THREE.LinearFilter;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.needsUpdate = true;
      scene.background = texture;
    } else {
      const canvas = document.createElement('canvas');
      canvas.width = 2;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const gradient = ctx.createLinearGradient(0, 0, 0, 256);
        gradient.addColorStop(0, new THREE.Color(color).getStyle());
        gradient.addColorStop(1, '#050705');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 2, 256);
      }
      texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      scene.background = texture;
    }

    return () => {
      texture?.dispose();
      scene.background = previous;
    };
  }, [scene, type, color]);

  return null;
}

function PostEffects({ fx }: { fx: PostFXSettings }) {
  const caOffset = useMemo(() => new THREE.Vector2(0.0015, 0), []);

  const effects: JSX.Element[] = [];
  if (fx.bloom) {
    effects.push(
      <Bloom
        key="bloom"
        blendFunction={BlendFunction.NORMAL}
        intensity={fx.bloomIntensity}
        luminanceThreshold={0.1}
        luminanceSmoothing={0.95}
      />,
    );
  }
  if (fx.chromaticAberration) {
    effects.push(<ChromaticAberration key="ca" offset={caOffset} radialModulation modulationOffset={0.15} />);
  }
  if (fx.filmGrain) {
    effects.push(<Noise key="noise" blendFunction={BlendFunction.SCREEN} opacity={0.04} />);
  }
  if (fx.vignette) {
    effects.push(<Vignette key="vignette" blendFunction={BlendFunction.NORMAL} eskil={false} darkness={0.7} offset={0.25} />);
  }
  if (effects.length === 0) return null;

  return <EffectComposer>{effects}</EffectComposer>;
}

function ComponentMesh({
  comp,
  category,
  basePosition,
  boxSegs,
  focused,
  explosionRef,
  onSelect,
  onExpand,
}: {
  comp: BuildComponent;
  category: ComponentCategory;
  basePosition: Vec3;
  boxSegs: number;
  focused: boolean;
  /** 0 = assembled, 1 = fully exploded. */
  explosionRef: { current: number };
  onSelect: (category: ComponentCategory) => void;
  onExpand: (productId: string) => void;
}) {
  const color = useMemo(() => new THREE.Color(CATEGORY_COLORS[category]), [category]);
  const meshRef = useRef<THREE.Mesh>(null);
  const hovered = useRef(false);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = performance.now() * 0.002;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    const goal = focused ? 0.85 + 0.1 * Math.sin(t * 1.5) : hovered.current ? 0.7 : 0.4;
    mat.emissiveIntensity = THREE.MathUtils.lerp(mat.emissiveIntensity, goal, 0.1);
    easeToward(mesh, explodedPosition(basePosition, explosionRef.current));
  });

  return (
    <mesh
      ref={meshRef}
      position={basePosition}
      rotation={comp.rotation ?? [0, 0, 0]}
      castShadow
      receiveShadow
      onPointerDown={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        onSelect(category);
        onExpand(comp.productId);
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        hovered.current = true;
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        hovered.current = false;
        document.body.style.cursor = '';
      }}
    >
      <boxGeometry args={[0.7, 0.7, 0.7, boxSegs, boxSegs, boxSegs]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} />
    </mesh>
  );
}

function HotspotRing({
  category,
  basePosition,
  explosionRef,
}: {
  category: ComponentCategory;
  basePosition: Vec3;
  explosionRef: { current: number };
}) {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const group = groupRef.current;
    if (group) {
      const p = explodedPosition(basePosition, explosionRef.current);
      easeToward(group, [p[0], p[1] + 0.62, p[2]]);
    }
    // Billboard: keep the ring facing the camera.
    ringRef.current?.lookAt(camera.position);
  });

  return (
    <group ref={groupRef} position={[basePosition[0], basePosition[1] + 0.62, basePosition[2]]}>
      {/* raycast disabled so the ring never blocks clicks on the part behind it */}
      <mesh ref={ringRef} scale={1.35} raycast={() => null}>
        <torusGeometry args={[0.28, 0.035, 16, 32]} />
        <meshBasicMaterial color={CATEGORY_COLORS[category]} transparent opacity={0.9} />
      </mesh>
    </group>
  );
}

function AccessoryMesh({
  acc,
  basePosition,
  sphereSegs,
  explosionRef,
  onExpand,
}: {
  acc: Accessory;
  basePosition: Vec3;
  sphereSegs: number;
  explosionRef: { current: number };
  onExpand: (productId: string) => void;
}) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    if (meshRef.current) easeToward(meshRef.current, explodedPosition(basePosition, explosionRef.current));
  });

  return (
    <mesh
      ref={meshRef}
      position={basePosition}
      rotation={acc.rotation}
      castShadow
      receiveShadow
      onPointerDown={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        onExpand(acc.productId);
      }}
    >
      <sphereGeometry args={[0.3, sphereSegs, sphereSegs]} />
      <meshStandardMaterial color="#A5FF00" emissive="#A5FF00" emissiveIntensity={0.3} />
    </mesh>
  );
}

/* -------------------------------------------------------------------------- */
/*  Public component                                                           */
/* -------------------------------------------------------------------------- */

export function CentralCanvas({ className, stage }: { className?: string; stage?: string }) {
  const scene = useSceneStore((s) => s.scene);
  const lightingRig = useSceneStore((s) => s.lightingRig);
  const postFx = useSceneStore((s) => s.postFx);
  const dprCap = useSceneStore((s) => s.dprCap);
  const triangleBudget = useSceneStore((s) => s.triangleBudget);
  const viewMode = useSceneStore((s) => s.viewMode);
  const setViewMode = useSceneStore((s) => s.setViewMode);
  const setCameraPreset = useSceneStore((s) => s.setCameraPreset);
  const updateSceneState = useSceneStore((s) => s.updateSceneState);
  const components = useBuildStore((s) => s.components);
  const accessories = useBuildStore((s) => s.accessories);
  const focusedCategory = useBuildStore((s) => s.focusedCategory);
  const setFocusedCategory = useBuildStore((s) => s.setFocusedCategory);
  const setDrawerContent = useUIStore((s) => s.setDrawerContent);
  const toggleDrawer = useUIStore((s) => s.toggleDrawer);
  const showToast = useUIStore((s) => s.showToast);

  // Explosion progress lives in a ref so meshes can ease towards it every frame without re-rendering React.
  const explosionRef = useRef(0);

  const openSpecs = async (productId: string) => {
    try {
      const specs = await getProductSpecs(productId);
      setDrawerContent(<ComponentSpecsViewer specs={specs ?? null} />);
      // toggleDrawer would close an already open drawer, so only toggle when it is shut.
      if (!useUIStore.getState().isDrawerOpen) toggleDrawer();
    } catch {
      showToast('Could not load product details.', 'error');
    }
  };

  // BuildStage values are upper-case ('FORGE'); SCENES keys are lower-case.
  useEffect(() => {
    const preset = SCENES[(stage ?? 'forge').toLowerCase() as keyof typeof SCENES]?.camera;
    if (!preset) return;
    setCameraPreset(preset);
    updateSceneState({ cameraPosition: preset.position, cameraTarget: preset.target });
  }, [stage, setCameraPreset, updateSceneState]);

  const budgetFactor = Math.min(16, Math.max(1, Math.round((triangleBudget ?? MAX_TRIANGLE_BUDGET) / 50000)));
  const boxSegs = Math.min(8, Math.ceil(budgetFactor / 2));
  const sphereSegs = Math.min(32, Math.max(8, Math.ceil(budgetFactor * 2)));

  const initialCamera = scene?.camera ?? FALLBACK_CAMERA;
  const key = lightingRig?.key ?? { intensity: 2.2, color: '#A5FF00', position: [2.5, 3, 2.5] as Vec3 };
  const fill = lightingRig?.fill ?? { intensity: 0.8, color: '#75E600', position: [-2.5, 2, 1.5] as Vec3 };
  const rim = lightingRig?.rim ?? { intensity: 1.5, color: '#A5FF00', position: [0, 2.5, -2.5] as Vec3 };
  const ambient = lightingRig?.ambient ?? { intensity: 0.35, color: '#1A1A2E' };

  return (
    <div className={['relative h-full w-full bg-rigverse-bg overflow-hidden', className].filter(Boolean).join(' ')}>
      <Canvas
        camera={{ position: initialCamera.position, fov: initialCamera.fov }}
        dpr={Math.min(dprCap ?? DEFAULT_DPR_CAP, DEFAULT_DPR_CAP)}
        shadows="percentage"
      >
        <SceneRig explosionRef={explosionRef} />
        <SceneBackground type={scene?.environment.type ?? 'gradient'} color={scene?.environment.color ?? '#050705'} />

        <ambientLight intensity={ambient.intensity} color={ambient.color} />
        <pointLight intensity={key.intensity} color={key.color} position={key.position} castShadow />
        <pointLight intensity={fill.intensity} color={fill.color} position={fill.position} />
        <pointLight intensity={rim.intensity} color={rim.color} position={rim.position} />

        <PostEffects fx={postFx} />

        {Object.entries(components).map(([category, comp]) => {
          if (!comp || comp.hidden) return null;
          const cat = category as ComponentCategory;
          const basePosition = resolvePosition(comp.position, DEFAULT_COMPONENT_POSITIONS[cat]);
          return (
            <group key={comp.productId}>
              <ComponentMesh
                comp={comp}
                category={cat}
                basePosition={basePosition}
                boxSegs={boxSegs}
                focused={focusedCategory === cat}
                explosionRef={explosionRef}
                onSelect={setFocusedCategory}
                onExpand={openSpecs}
              />
              <HotspotRing category={cat} basePosition={basePosition} explosionRef={explosionRef} />
            </group>
          );
        })}

        {accessories.map((acc, index) => (
          <AccessoryMesh
            key={`${acc.productId}-${index}`}
            acc={acc}
            basePosition={resolvePosition(acc.position, accessoryFallbackPosition(index, accessories.length))}
            sphereSegs={sphereSegs}
            explosionRef={explosionRef}
            onExpand={openSpecs}
          />
        ))}
      </Canvas>

      {/* View preset buttons overlay */}
      <div className="absolute top-4 right-4 z-20 flex flex-col gap-2">
        <h2 className="text-xs font-semibold text-rigverse-muted uppercase tracking-wider ml-2 mb-1">Views</h2>
        {Object.entries(VIEW_PRESETS).map(([name, preset]) => (
          <button
            key={name}
            type="button"
            // Pass a copy so choosing the same view twice still counts as a change.
            onClick={() => setCameraPreset({ ...preset })}
            className="min-w-[4.5rem] h-9 px-2 rounded-lg border border-white/10 bg-white/[0.03] text-[10px] font-semibold text-rigverse-muted hover:bg-white/10 hover:text-white hover:border-white/30 transition-all flex items-center justify-center"
          >
            {name}
          </button>
        ))}
        {/* Assembled / Exploded toggle */}
        <button
          type="button"
          onClick={() => setViewMode(viewMode === 'assembled' ? 'exploded' : 'assembled')}
          className={`min-w-[4.5rem] h-9 px-2 rounded-lg border text-[10px] font-semibold hover:bg-white/10 hover:text-white hover:border-white/30 transition-all flex items-center justify-center ${
            viewMode === 'exploded'
              ? 'bg-rigverse-neon-cyan/20 border-rigverse-neon-cyan/50 text-rigverse-neon-cyan'
              : 'bg-white/[0.03] border-white/10 text-rigverse-muted'
          }`}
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
