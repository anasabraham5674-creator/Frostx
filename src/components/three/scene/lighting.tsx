'use client';

import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';

/**
 * A small gradient room baked into a prefiltered environment map.
 *
 * Real products read as real because of what they reflect. This gives the
 * shells and metal something to mirror (a dark sky, a lit floor, one warm card)
 * without shipping an HDR file, and without the dynamic shadows that would cost
 * more than the whole scene.
 */
export function StudioEnvironment({ intensity = 0.85 }: { intensity?: number }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);

  useEffect(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 48;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
    sky.addColorStop(0, '#0a1017');
    sky.addColorStop(0.5, '#20304a');
    sky.addColorStop(0.58, '#55637a');
    sky.addColorStop(1, '#101620');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // the soft box: one bright rectangle is enough to shape an edge
    ctx.fillStyle = 'rgba(255, 232, 196, 0.85)';
    ctx.fillRect(10, 8, 22, 12);
    ctx.fillStyle = 'rgba(150, 210, 255, 0.5)';
    ctx.fillRect(62, 12, 18, 10);

    const source = new THREE.CanvasTexture(canvas);
    source.mapping = THREE.EquirectangularReflectionMapping;
    source.colorSpace = THREE.SRGBColorSpace;

    const pmrem = new THREE.PMREMGenerator(gl);
    const target = pmrem.fromEquirectangular(source);
    source.dispose();
    pmrem.dispose();

    scene.environment = target.texture;
    (scene as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = intensity;

    return () => {
      scene.environment = null;
      target.dispose();
    };
  }, [gl, scene, intensity]);

  return null;
}

/** Backwards-compatible alias: the same environment, tuned brighter. */
export function StudioLights({ intensity = 0.85 }: { intensity?: number }) {
  return <StudioEnvironment intensity={intensity} />;
}

/**
 * A baked contact shadow: a radial gradient on a plane. Cheaper and steadier
 * than a shadow map, and it keeps the objects from floating.
 */
export function ContactShadow({
  width = 6,
  depth = 4,
  opacity = 0.5,
  position = [0, 0.004, 0] as [number, number, number],
}: {
  width?: number;
  depth?: number;
  opacity?: number;
  position?: [number, number, number];
}) {
  const texture = useContactShadowTexture();

  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-1}>
      <planeGeometry args={[width, depth]} />
      <meshBasicMaterial map={texture} transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function useContactShadowTexture(): THREE.Texture {
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (canvas) {
    canvas.width = 256;
    canvas.height = 256;
  }
  const ctx = canvas?.getContext('2d') ?? null;
  if (canvas && ctx) {
    const gradient = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
    gradient.addColorStop(0, 'rgba(0,0,0,0.9)');
    gradient.addColorStop(0.5, 'rgba(0,0,0,0.4)');
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
  }
  const texture = new THREE.CanvasTexture(canvas ?? new THREE.Texture());
  texture.needsUpdate = true;
  return texture;
}
