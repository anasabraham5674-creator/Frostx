'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

import type { Signal } from '@/lib/frost/protection';
import { BlueNode } from './scene/blueNode';
import { Greenhouse } from './scene/greenhouse';
import { ContactShadow, StudioEnvironment } from './scene/lighting';
import { PotatoField } from './scene/potatoField';
import { RidgePlot } from './scene/ridgePlot';
import { FieldSign, WarmWaterPipe, WarmWaterPump } from './scene/warmWater';
import { SandGround } from './scene/sand';
import { preloadSceneTextures } from './scene/textures';
import { useOrbitControls } from './useOrbitControls';

const PALETTE = {
  bg: '#131a27',
  frost: '#9fe8e0',
  sap: '#93c47d',
  ember: '#ffb35c',
  alert: '#ff5d5d',
};

/* ── Sky ─────────────────────────────────────────────────── */

function Stars() {
  const positions = useMemo(() => {
    const count = 260;
    const array = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const r = 26 + Math.random() * 12;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      array[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
      array[i * 3 + 1] = Math.cos(phi) * r * 0.6 + 3;
      array[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
    }
    return array;
  }, []);

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.1} color="#e6eeff" transparent opacity={0.7} sizeAttenuation depthWrite={false} />
    </points>
  );
}

/* A soft vertical gradient for the backdrop: dusk blue fading into the site's ink. */
function useSkyBackdrop(): THREE.CanvasTexture | null {
  return useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, '#1d2c44');
    gradient.addColorStop(0.55, '#141c2c');
    gradient.addColorStop(1, '#0d1220');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);
}

/* ── Water mist from the sprinkler, inside the house ─────── */

function Mist({ strength }: { strength: number }) {
  const ref = useRef<THREE.Points>(null);
  const count = 64;

  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 3.2;
      positions[i * 3 + 1] = 0.2 + Math.random() * 1.1;
      positions[i * 3 + 2] = 0.2 + Math.random() * 2.6;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, []);

  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        color: '#cfe9f2',
        size: 0.045,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      }),
    [],
  );

  useFrame((_, delta) => {
    const points = ref.current;
    if (!points) return;
    material.opacity += (strength * 0.45 - material.opacity) * Math.min(1, delta * 2);
    points.visible = material.opacity > 0.01;
    if (!points.visible) return;

    const attr = geometry.getAttribute('position') as THREE.BufferAttribute;
    const array = attr.array as Float32Array;
    for (let i = 0; i < count; i += 1) {
      array[i * 3 + 1] += delta * (0.14 + (i % 5) * 0.03);
      if (array[i * 3 + 1] > 1.4) array[i * 3 + 1] = 0.2;
    }
    attr.needsUpdate = true;
  });

  return <points ref={ref} geometry={geometry} material={material} />;
}

/* ── Scene ───────────────────────────────────────────────── */

type Focus = [number, number, number];
const HOUSE_FOCUS: Focus = [0, 0.9, 0];
const RIDGE_FOCUS: Focus = [-7, 0.4, 0];

function focusButtonStyle(active: boolean): React.CSSProperties {
  return {
    padding: '4px 10px',
    borderRadius: 6,
    fontSize: 12,
    border: '1px solid rgba(159,232,224,0.4)',
    background: active ? 'rgba(159,232,224,0.25)' : 'rgba(19,26,39,0.6)',
    color: '#e6eeff',
    cursor: 'pointer',
  };
}

function Scene({ signal, cold, label, focus }: { signal: Signal; cold: number; label?: string; focus: Focus }) {
  const pointer = useRef({ x: 0, y: 0 });
  const focusRef = useRef<Focus>(focus);
  focusRef.current = focus;
  const { engaged } = useOrbitControls({
    target: focus,
    minDistance: 2,
    maxDistance: 40,
    minPolar: 0.05,
    maxPolar: 1.5,
    label,
  });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  useFrame((state) => {
    if (engaged.current) return;
    const cam = state.camera;
    cam.position.x += (5.0 + pointer.current.x * 0.5 - cam.position.x) * 0.04;
    cam.position.y += (7.4 - pointer.current.y * 0.3 - cam.position.y) * 0.04;
    cam.lookAt(focusRef.current[0], focusRef.current[1], focusRef.current[2]);
  });

  const backdrop = useSkyBackdrop();

  return (
    <>
      {backdrop ? <primitive attach="background" object={backdrop} /> : <color attach="background" args={[PALETTE.bg]} />}
      <fog attach="fog" args={['#141c2c', 16, 36]} />

      <StudioEnvironment intensity={0.7} />
      <hemisphereLight args={['#b9d4f5', '#3b2c1e', 0.55]} />
      <ambientLight intensity={0.3} color="#c8d6f0" />
      <directionalLight
        position={[-7, 10, -5]}
        intensity={1.7}
        color="#eef5ff"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-camera-near={1}
        shadow-camera-far={40}
        shadow-bias={-0.0008}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[6, 3, 6]} intensity={0.6} color="#ffd6a8" />

      <Stars />
      <SandGround cold={cold} />
      <PotatoField cold={cold} />
      <RidgePlot />
      <WarmWaterPump position={[-8, 0, 8]} />
      <WarmWaterPipe from={[-8, 0.6, 8]} to={[-8, 0.1, 0]} />
      <WarmWaterPipe from={[-8, 0.1, 0]} to={[-8, 0.1, -5.5]} />
      <FieldSign text="طماطم" position={[-2.5, 0, 7.4]} />
      <FieldSign text="بطاطا" position={[-10.5, 0, -2]} />

      <Greenhouse
        radius={4.1}
        length={10.6}
        speed={signal === 'frost' ? 9 : 0}
        tone={signal === 'frost' ? PALETTE.ember : PALETTE.frost}
      />

      <BlueNode signal={signal} position={[0, 0, 6.0]} />
      <Mist strength={signal === 'frost' ? 1 : 0} />
      <ContactShadow width={13} depth={9} opacity={0.26} position={[0, 0.004, 0]} />
    </>
  );
}

export interface FieldSceneProps {
  signal: Signal;
  /** 0–1 how frozen the canopy currently is. */
  cold: number;
  reduceMotion: boolean;
  /** Accessible name for the interactive canvas. */
  label?: string;
}

export default function FieldScene({ signal, cold, reduceMotion, label }: FieldSceneProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const [focusKey, setFocusKey] = useState<'house' | 'ridges'>('house');
  const [visible, setVisible] = useState(true);
  const [animate, setAnimate] = useState(true);

  useEffect(() => {
    preloadSceneTextures();

    const onVisibility = () => setAnimate(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVisibility);

    const el = wrap.current;
    const io = el
      ? new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.02 })
      : null;
    if (el && io) io.observe(el);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      io?.disconnect();
    };
  }, []);

  return (
    <div ref={wrap} style={{ position: 'absolute', inset: 0 }}>
      <div style={{ position: 'absolute', top: 8, left: 8, zIndex: 2, display: 'flex', gap: 6 }}>
        <button type="button" onClick={() => setFocusKey('house')} style={focusButtonStyle(focusKey === 'house')}>البيت</button>
        <button type="button" onClick={() => setFocusKey('ridges')} style={focusButtonStyle(focusKey === 'ridges')}>المصاطب</button>
      </div>
      <Canvas
        dpr={[1, 1.5]}
        frameloop={reduceMotion ? 'demand' : animate && visible ? 'always' : 'never'}
        camera={{ position: [5.0, 7.4, 8.4], fov: 40, near: 0.1, far: 80 }}
        gl={{ antialias: true, powerPreference: 'default' }}
        shadows="percentage"
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
        }}
      >
        <Scene signal={signal} cold={cold} label={label} focus={focusKey === 'house' ? HOUSE_FOCUS : RIDGE_FOCUS} />
      </Canvas>
    </div>
  );
}
