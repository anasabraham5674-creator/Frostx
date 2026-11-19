'use client';

import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { roundedBoxGeometry } from './geometry';
import { getSoilTexture } from './textures';

/** The four planting rows, in scene units (roughly 0.7 m apart in the field). */
export const ROW_X = [-2.1, -0.7, 0.7, 2.1];

const BED_W = 1.05;
const BED_H = 0.22;
const BED_L = 8.6;

/** Ground sprinklers: a short riser and a spray head between each pair of rows. */
const SPRINKLERS = [-1.4, 0, 1.4].flatMap((x) => [-3.2, 0, 3.2].map((z) => [x, z] as const));

/**
 * El Oued soil.
 *
 * The ground is drawn sand, not a photograph, so the grain stays believable up
 * close and never tiles into a visible pattern. The beds are raised furrows of
 * the same soil with a single thin edge line on each — the schematic touch that
 * makes the four rows read at a glance without pretending to be a survey.
 */
export function SandGround({ cold }: { cold: number }) {
  const soil = useMemo(() => getSoilTexture(16), []);
  const bedSoil = useMemo(() => getSoilTexture(2.6), []);
  const ridge = useMemo(() => roundedBoxGeometry(BED_W, BED_H, BED_L, 0.1, 0.02), []);

  const outline = useMemo(() => {
    const edge = new THREE.EdgesGeometry(new THREE.BoxGeometry(BED_W, BED_H, BED_L));
    const parts = ROW_X.map((x) => edge.clone().translate(x, BED_H / 2, 0));
    return mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
  }, []);

  // the sand lightens a little as the night frosts over
  const bedTint = useMemo(() => {
    const base = new THREE.Color('#e3c9a2');
    return base.lerp(new THREE.Color('#eef6ff'), Math.min(1, Math.max(0, cold)) * 0.22).getStyle();
  }, [cold]);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[44, 44]} />
        <meshStandardMaterial map={soil} color="#ffffff" roughness={1} metalness={0} />
      </mesh>

      {ROW_X.map((x) => (
        <mesh key={x} geometry={ridge} position={[x, BED_H / 2, 0]} castShadow receiveShadow>
          <meshStandardMaterial map={bedSoil} color={bedTint} roughness={0.97} metalness={0} />
        </mesh>
      ))}

      {SPRINKLERS.map(([x, z]) => (
        <group key={`${x}-${z}`} position={[x, 0, z]}>
          <mesh position={[0, 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.05, 0.4, 10]} />
            <meshStandardMaterial color="#9aa6b4" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.44, 0]}>
            <cylinderGeometry args={[0.13, 0.11, 0.1, 14]} />
            <meshStandardMaterial color="#2f6fa8" metalness={0.4} roughness={0.35} />
          </mesh>
        </group>
      ))}

      <lineSegments geometry={outline} position={[0, 0.012, 0]}>
        <lineBasicMaterial color="#9fe8e0" transparent opacity={0.2} depthWrite={false} />
      </lineSegments>
    </group>
  );
}
