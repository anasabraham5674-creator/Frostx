'use client';

import { Canvas } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

import { EnclosureModel } from '@/components/three/scene/enclosure';
import { ContactShadow, StudioEnvironment } from '@/components/three/scene/lighting';
import { useOrbitControls } from '@/components/three/useOrbitControls';
import type { DeviceSignal } from '@/lib/device/types';

function Orbit({ engaged, label }: { engaged: React.RefObject<boolean>; label?: string }) {
  useOrbitControls({
    target: [0, 1.3, 0],
    minDistance: 3,
    maxDistance: 12,
    label,
    engagedRef: engaged,
  });
  return null;
}

/**
 * The enclosure stage for the node page.
 *
 * The model is the design itself, drawn in three.js rather than imported, and
 * its screen and ring are fed from the connected node — so the panel shows the
 * live reading, or dashes when nothing is attached. Camera and lighting match
 * the rest of the site's product views.
 */
export function EnclosureViewer({
  signal,
  t,
  ts,
  pump,
  fan,
  connected,
  label,
}: {
  signal: DeviceSignal;
  t: number | null;
  ts: number;
  pump: boolean;
  fan: boolean;
  connected: boolean;
  label?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const engaged = useRef(false);
  const [active, setActive] = useState(true);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      setActive(rect.bottom > -160 && rect.top < vh + 160);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <figure ref={wrap} style={{ margin: 0, display: 'grid', gap: '0.5rem' }}>
      <div
        style={{
          position: 'relative',
          aspectRatio: '16 / 10',
          minHeight: '22rem',
          borderRadius: '4px',
          border: '1px solid var(--line)',
          overflow: 'hidden',
          background: 'radial-gradient(120% 90% at 50% 16%, #1c2836 0%, #0d141d 68%)',
        }}
      >
        <Canvas
          dpr={[1, 1.5]}
          frameloop={active ? 'always' : 'demand'}
          camera={{ position: [3.9, 3.35, 5.5], fov: 34 }}
          gl={{ antialias: true, alpha: true }}
          onCreated={({ gl, camera }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.1;
            // The orbit hook only re-aims the camera while gesturing, so the
            // first frame has to point it at the pivot itself.
            camera.lookAt(0, 1.3, 0);
          }}
        >
          <StudioEnvironment intensity={1.05} />
          <ambientLight intensity={0.5} color="#c9d8ee" />
          <directionalLight position={[3.5, 5, 3]} intensity={2.2} color="#fff4e6" />
          <directionalLight position={[-3, 2.5, -2.5]} intensity={0.7} color="#9fc4dd" />

          <EnclosureModel
            signal={signal}
            t={t}
            ts={ts}
            pump={pump}
            fan={fan}
            connected={connected}
            engaged={engaged}
          />

          <ContactShadow width={4.2} depth={3.2} opacity={0.45} position={[0, 0.001, 0]} />
          <Orbit engaged={engaged} label={label} />
        </Canvas>
      </div>
    </figure>
  );
}
