'use client';

import { useMemo } from 'react';
import * as THREE from 'three';

import type { Signal } from '@/lib/frost/protection';
import { roundedBoxGeometry } from './geometry';

const RING: Record<Signal, string> = {
  ok: '#8fcb7a',
  warn: '#ffb35c',
  frost: '#ff5d5d',
  unknown: '#6f809a',
};

/**
 * The node, in the colour it will ship in.
 *
 * Same blue shell as the product render, with the one thing that must not be
 * decorative: the ring takes the colour of the state the node is actually in.
 */
export function BlueNode({
  signal,
  position,
}: {
  signal: Signal;
  position: [number, number, number];
}) {
  const shell = useMemo(() => roundedBoxGeometry(0.54, 0.4, 0.34, 0.06, 0.012), []);
  const ring = RING[signal];

  return (
    <group position={position} scale={1.9}>
      {/* darker base plate so it sits on the ground */}
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[0.58, 0.06, 0.38]} />
        <meshStandardMaterial color="#0d1b26" roughness={0.5} metalness={0.3} />
      </mesh>

      <mesh geometry={shell} position={[0, 0.24, 0]}>
        <meshStandardMaterial color="#1f6f9e" roughness={0.3} metalness={0.14} />
      </mesh>

      {/* screen */}
      <mesh position={[0, 0.27, 0.177]}>
        <planeGeometry args={[0.32, 0.13]} />
        <meshStandardMaterial color="#061419" emissive="#123f36" emissiveIntensity={0.55} roughness={0.22} />
      </mesh>

      {/* state ring */}
      <mesh position={[0, 0.24, 0.176]}>
        <torusGeometry args={[0.068, 0.011, 8, 32]} />
        <meshStandardMaterial color={ring} emissive={ring} emissiveIntensity={1.7} toneMapped={false} />
      </mesh>

      {/* power supply beside the node */}
      <mesh position={[-0.42, 0.14, 0]}>
        <boxGeometry args={[0.2, 0.26, 0.26]} />
        <meshStandardMaterial color="#2b3440" roughness={0.5} metalness={0.4} />
      </mesh>
      <mesh position={[-0.42, 0.28, 0.135]}>
        <boxGeometry args={[0.12, 0.03, 0.005]} />
        <meshStandardMaterial color="#8fcb7a" emissive="#8fcb7a" emissiveIntensity={1} toneMapped={false} />
      </mesh>

      {/* cooling plates across the top */}
      {[-0.16, -0.05, 0.06, 0.17].map((x) => (
        <mesh key={x} position={[x, 0.46, 0]}>
          <boxGeometry args={[0.07, 0.012, 0.3]} />
          <meshStandardMaterial color="#cfd9e4" metalness={0.8} roughness={0.25} />
        </mesh>
      ))}

      {/* spray nozzles above the plates */}
      {[-0.12, 0, 0.12].map((x) => (
        <group key={x} position={[x, 0.5, 0]}>
          <mesh position={[0, 0.04, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.08, 8]} />
            <meshStandardMaterial color="#9aa6b4" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.09, 0]}>
            <coneGeometry args={[0.02, 0.03, 8]} />
            <meshStandardMaterial color="#9fe8e0" emissive="#9fe8e0" emissiveIntensity={0.6} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* antenna */}
      <mesh position={[0.18, 0.52, -0.06]}>
        <cylinderGeometry args={[0.008, 0.008, 0.3, 6]} />
        <meshStandardMaterial color="#c9d3de" metalness={0.7} roughness={0.3} />
      </mesh>
      <mesh position={[0.18, 0.68, -0.06]}>
        <sphereGeometry args={[0.02, 12, 10]} />
        <meshStandardMaterial color={ring} emissive={ring} emissiveIntensity={1.2} toneMapped={false} />
      </mesh>
    </group>
  );
}
