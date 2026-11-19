'use client';

import * as THREE from 'three';
import { useMemo } from 'react';

/**
 * The temperature probe itself, drawn once and reused: the same capsule sits in
 * the field next to the plants and on the test board, so the two scenes show
 * the same sensor instead of two different drawings of one.
 */
export function SensorProbe({
  scale = 1,
  rotation = [0, 0, Math.PI / 2] as [number, number, number],
}: {
  scale?: number;
  rotation?: [number, number, number];
}) {
  const cable = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.08, 0.02, 0.06),
      new THREE.Vector3(0.2, -0.02, 0.12),
    ]);
    return new THREE.TubeGeometry(curve, 14, 0.006, 5, false);
  }, []);

  return (
    <group scale={scale} rotation={rotation}>
      {/* stainless capsule */}
      <mesh>
        <cylinderGeometry args={[0.016, 0.016, 0.13, 14]} />
        <meshStandardMaterial color="#cbd4de" roughness={0.24} metalness={0.85} />
      </mesh>
      <mesh position={[0, 0.072, 0]}>
        <sphereGeometry args={[0.016, 14, 10]} />
        <meshStandardMaterial color="#cbd4de" roughness={0.2} metalness={0.85} />
      </mesh>
      {/* heat-shrink collar and the lead */}
      <mesh position={[0, -0.08, 0]}>
        <cylinderGeometry args={[0.022, 0.022, 0.04, 12]} />
        <meshStandardMaterial color="#1b2028" roughness={0.7} />
      </mesh>
      <mesh geometry={cable} position={[0, -0.1, 0]}>
        <meshStandardMaterial color="#12161c" roughness={0.75} />
      </mesh>
    </group>
  );
}
