'use client';

import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

import { makeLeafGeometry } from './potatoField';

/*
 * RidgePlot (مصاطب البطاطا): raised soil ridges, each planted with a row of
 * multi-stem potato plants, and tubers visible in the soil beside them.
 * Same technique as the main crop: instanced leaves and stems, one draw call each.
 */

const RIDGES = 5;
const PLANTS_PER_RIDGE = 14;
const STEMS = 3;
const LEAVES = 5;
const PLANT_COUNT = RIDGES * PLANTS_PER_RIDGE * STEMS;
const LEAF_COUNT = PLANT_COUNT * LEAVES;
const TUBER_COUNT = RIDGES * PLANTS_PER_RIDGE;

export function RidgePlot() {
  const stemsRef = useRef<THREE.InstancedMesh>(null);
  const leavesRef = useRef<THREE.InstancedMesh>(null);
  const tubersRef = useRef<THREE.InstancedMesh>(null);

  const leafGeometry = useMemo(makeLeafGeometry, []);
  const stemGeometry = useMemo(() => new THREE.CylinderGeometry(0.02, 0.03, 0.3, 6), []);
  const tuberGeometry = useMemo(() => new THREE.SphereGeometry(0.1, 10, 8), []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const colour = new THREE.Color();
    let stemIndex = 0;
    let leafIndex = 0;

    for (let r = 0; r < RIDGES; r += 1) {
      const ridgeX = -9.2 + r * 1.1;
      for (let n = 0; n < PLANTS_PER_RIDGE; n += 1) {
        const z = -6.5 + (n * 13) / (PLANTS_PER_RIDGE - 1);
        const spin = n * 1.9 + r;

        for (let s = 0; s < STEMS; s += 1) {
          const sx = ridgeX + Math.cos(s * 2.1) * 0.12;
          const sz = z + Math.sin(s * 2.1) * 0.12;
          const scale = 0.8 + ((n + s + r) % 4) / 16;
          dummy.position.set(sx, 0.4, sz);
          dummy.rotation.set(0, spin + s, 0);
          dummy.scale.setScalar(scale);
          dummy.updateMatrix();
          stemsRef.current?.setMatrixAt(stemIndex, dummy.matrix);
          stemIndex += 1;

          for (let l = 0; l < LEAVES; l += 1) {
            const yaw = (l / LEAVES) * Math.PI * 2 + spin + s;
            dummy.position.set(sx + Math.cos(yaw) * 0.03, 0.52 + (l % 2) * 0.06, sz + Math.sin(yaw) * 0.03);
            dummy.rotation.set(1.05, yaw + Math.PI / 2, 0, 'YXZ');
            dummy.scale.setScalar(scale * 0.55);
            dummy.updateMatrix();
            leavesRef.current?.setMatrixAt(leafIndex, dummy.matrix);
            colour.setHSL(0.3, 0.6, 0.33 + ((l * 3 + s) % 5) / 40);
            leavesRef.current?.setColorAt(leafIndex, colour);
            leafIndex += 1;
          }
        }
      }
    }

    let tuber = 0;
    for (let r = 0; r < RIDGES; r += 1) {
      const ridgeX = -9.2 + r * 1.1;
      for (let n = 0; n < PLANTS_PER_RIDGE; n += 1) {
        const z = -6.5 + (n * 13) / (PLANTS_PER_RIDGE - 1);
        dummy.position.set(ridgeX + ((n * 7) % 5) / 30 - 0.07, 0.08, z + 0.12);
        dummy.rotation.set(n, r, 0.4);
        dummy.scale.set(0.6, 0.45, 0.7);
        dummy.updateMatrix();
        tubersRef.current?.setMatrixAt(tuber, dummy.matrix);
        tuber += 1;
      }
    }

    if (stemsRef.current) stemsRef.current.instanceMatrix.needsUpdate = true;
    if (leavesRef.current) {
      leavesRef.current.instanceMatrix.needsUpdate = true;
      if (leavesRef.current.instanceColor) leavesRef.current.instanceColor.needsUpdate = true;
    }
    if (tubersRef.current) tubersRef.current.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <group>
      {Array.from({ length: RIDGES }, (_, r) => (
        <mesh key={r} position={[-9.2 + r * 1.1, 0.04, 0]} receiveShadow>
          <boxGeometry args={[0.7, 0.14, 13.4]} />
          <meshStandardMaterial color="#6b4a2e" roughness={0.95} />
        </mesh>
      ))}
      <instancedMesh ref={stemsRef} args={[stemGeometry, undefined, PLANT_COUNT]} castShadow>
        <meshStandardMaterial color="#456b36" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={leavesRef} args={[leafGeometry, undefined, LEAF_COUNT]} castShadow>
        <meshStandardMaterial color="#4f7a3c" roughness={0.72} metalness={0} side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={tubersRef} args={[tuberGeometry, undefined, TUBER_COUNT]} castShadow>
        <meshStandardMaterial color="#c29257" roughness={0.82} />
      </instancedMesh>
    </group>
  );
}
