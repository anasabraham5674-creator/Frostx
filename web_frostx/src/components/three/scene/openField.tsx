'use client';

import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

import { makeLeafGeometry } from './potatoField';

/* An open potato plot behind the greenhouse: rows of low rosettes, no sway. */

const ROWS = 6;
const PER_ROW = 24;
const LEAVES = 4;
const COUNT = ROWS * PER_ROW;

export function OpenField() {
  const stemsRef = useRef<THREE.InstancedMesh>(null);
  const leavesRef = useRef<THREE.InstancedMesh>(null);

  const leafGeometry = useMemo(makeLeafGeometry, []);
  const stemGeometry = useMemo(() => new THREE.CylinderGeometry(0.022, 0.034, 0.28, 6), []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const colour = new THREE.Color();
    let leafIndex = 0;

    for (let row = 0; row < ROWS; row += 1) {
      for (let n = 0; n < PER_ROW; n += 1) {
        const index = row * PER_ROW + n;
        const x = -12 + row * 1.2 + Math.sin(n * 1.7 + row) * 0.06;
        const z = -6 + (n * 12) / (PER_ROW - 1);
        const spin = n * 1.37 + row;
        const scale = 0.82 + ((n * 13 + row * 7) % 10) / 42;

        dummy.position.set(x, 0.36, z);
        dummy.rotation.set(0, spin, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        stemsRef.current?.setMatrixAt(index, dummy.matrix);

        for (let l = 0; l < LEAVES; l += 1) {
          const yaw = (l / LEAVES) * Math.PI * 2 + spin;
          dummy.position.set(x + Math.cos(yaw) * 0.035, 0.46 + (l % 2) * 0.05, z + Math.sin(yaw) * 0.035);
          dummy.rotation.set(1.0, yaw + Math.PI / 2, 0, 'YXZ');
          dummy.scale.setScalar(scale * 0.62 * 1.2);
          dummy.updateMatrix();
          leavesRef.current?.setMatrixAt(leafIndex, dummy.matrix);
          colour.setHSL(0.27 + ((l * 5) % 4) / 180, 0.62, 0.34 + ((l * 3) % 5) / 40);
          leavesRef.current?.setColorAt(leafIndex, colour);
          leafIndex += 1;
        }
      }
    }

    if (stemsRef.current) stemsRef.current.instanceMatrix.needsUpdate = true;
    if (leavesRef.current) {
      leavesRef.current.instanceMatrix.needsUpdate = true;
      if (leavesRef.current.instanceColor) leavesRef.current.instanceColor.needsUpdate = true;
    }
  }, []);

  return (
    <group>
      <instancedMesh ref={stemsRef} args={[stemGeometry, undefined, COUNT]} castShadow>
        <meshStandardMaterial color="#456b36" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={leavesRef} args={[leafGeometry, undefined, COUNT * LEAVES]} castShadow>
        <meshStandardMaterial color="#4f7a3c" roughness={0.72} metalness={0} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}
