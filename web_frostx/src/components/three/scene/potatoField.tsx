'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

import { ROW_X } from './sand';
import { getLeafTexture } from './textures';

const PER_ROW = 36;
const LEAVES = 11;
const PLANT_COUNT = ROW_X.length * PER_ROW;
const LEAF_COUNT = PLANT_COUNT * LEAVES;

/** A lobed potato leaf drawn as one closed outline: three leaflets, one card. */
export function makeLeafGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.5);
  shape.bezierCurveTo(0.2, -0.44, 0.25, -0.16, 0.1, 0.02);
  shape.bezierCurveTo(0.33, 0.06, 0.35, 0.3, 0.12, 0.36);
  shape.bezierCurveTo(0.25, 0.52, 0.15, 0.78, 0, 0.88);
  shape.bezierCurveTo(-0.15, 0.78, -0.25, 0.52, -0.12, 0.36);
  shape.bezierCurveTo(-0.35, 0.3, -0.33, 0.06, -0.1, 0.02);
  shape.bezierCurveTo(-0.25, -0.16, -0.2, -0.44, 0, -0.5);

  const geometry = new THREE.ShapeGeometry(shape, 14);
  const position = geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    // a curl along both axes so a card never reads as cut paper
    position.setZ(i, -0.42 * x * x - 0.1 * y * y);
  }
  geometry.computeVertexNormals();

  // ShapeGeometry writes UVs in shape units, so the drawn leaf would sample one
  // corner pixel; rescale them across the card's own bounding box.
  const positions = geometry.attributes.position as THREE.BufferAttribute;
  const uvs = geometry.attributes.uv as THREE.BufferAttribute;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  for (let i = 0; i < uvs.count; i += 1) {
    uvs.setXY(i, (positions.getX(i) - minX) / spanX, (positions.getY(i) - minY) / spanY);
  }
  uvs.needsUpdate = true;

  geometry.scale(0.72, 0.82, 0.72);
  return geometry;
}

/**
 * The crop.
 *
 * Potato plants are wide, low rosettes, so each one is a stem plus seven
 * leaflets fanned around it. Every leaf in the plot lives in one InstancedMesh:
 * two draw calls for the crop, and a third for the hoarfrost that settles on
 * the same matrices when the night gets cold.
 */
export function PotatoField({ cold }: { cold: number }) {
  const [leafTexture, setLeafTexture] = useState<THREE.Texture | null>(null);
  useEffect(() => setLeafTexture(getLeafTexture()), []);

  const stemsRef = useRef<THREE.InstancedMesh>(null);
  const leavesRef = useRef<THREE.InstancedMesh>(null);
  const frostRef = useRef<THREE.InstancedMesh>(null);
  const tubersRef = useRef<THREE.InstancedMesh>(null);

  const leafGeometry = useMemo(makeLeafGeometry, []);
  const frostGeometry = useMemo(() => makeLeafGeometry(), []);
  const stemGeometry = useMemo(() => new THREE.CylinderGeometry(0.022, 0.034, 0.28, 6), []);

  const leafMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: leafTexture ?? undefined,
        color: leafTexture ? '#ffffff' : '#4f7a3c',
        roughness: 0.72,
        metalness: 0,
        side: THREE.DoubleSide,
      }),
    [leafTexture],
  );

  const frostMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#eaf8ff',
        roughness: 0.9,
        metalness: 0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [],
  );

  const plants = useMemo(
    () =>
      ROW_X.flatMap((x, row) =>
        Array.from({ length: PER_ROW }, (_, n) => ({
          x: x + Math.sin(n * 1.7 + row) * 0.09,
          z: -4.3 + (n * 8.6) / (PER_ROW - 1) + Math.cos(n * 2.1 + row) * 0.05,
          scale: 0.82 + ((n * 13 + row * 7) % 10) / 42,
          spin: n * 1.37 + row,
        })),
      ),
    [],
  );

  const tubers = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        x: ROW_X[i % ROW_X.length] + ((i * 17) % 10) / 26 - 0.18,
        z: -2.2 + ((i * 23) % 46) / 10,
        s: 0.6 + ((i * 11) % 8) / 14,
      })),
    [],
  );

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const colour = new THREE.Color();
    let leafIndex = 0;

    plants.forEach((plant, plantIndex) => {
      const stem = stemsRef.current;
      if (stem) {
        dummy.position.set(plant.x, 0.36, plant.z);
        dummy.rotation.set(0, plant.spin, 0);
        dummy.scale.setScalar(plant.scale);
        dummy.updateMatrix();
        stem.setMatrixAt(plantIndex, dummy.matrix);
      }

      for (let l = 0; l < LEAVES; l += 1) {
        const yaw = (l / LEAVES) * Math.PI * 2 + plant.spin;
        // lean each leaf outward from the stem, not toward the camera
        const tilt = 0.9 + ((l * 37 + plantIndex * 11) % 10) / 14;
        const outward = yaw + Math.PI / 2;
        const lift = 0.46 + (l % 3) * 0.05;

        dummy.position.set(
          plant.x + Math.cos(yaw) * 0.035,
          lift,
          plant.z + Math.sin(yaw) * 0.035,
        );
        dummy.rotation.set(tilt, outward, 0, 'YXZ');
        dummy.scale.setScalar(plant.scale * 0.62 * (1.15 + ((l * 7) % 5) / 16));
        dummy.updateMatrix();

        leavesRef.current?.setMatrixAt(leafIndex, dummy.matrix);
        frostRef.current?.setMatrixAt(leafIndex, dummy.matrix);

        // a little hue variation keeps a field from looking cloned
        colour.setHSL(0.27 + ((l * 5) % 4) / 180, 0.66, 0.36 + ((l * 3) % 5) / 40);
        leavesRef.current?.setColorAt(leafIndex, colour);

        leafIndex += 1;
      }
    });

    if (leavesRef.current) {
      leavesRef.current.instanceMatrix.needsUpdate = true;
      if (leavesRef.current.instanceColor) leavesRef.current.instanceColor.needsUpdate = true;
    }
    if (frostRef.current) frostRef.current.instanceMatrix.needsUpdate = true;
    if (stemsRef.current) stemsRef.current.instanceMatrix.needsUpdate = true;

    const tuberMesh = tubersRef.current;
    if (tuberMesh) {
      tubers.forEach((tuber, i) => {
        dummy.position.set(tuber.x, 0.06, tuber.z);
        dummy.rotation.set(tuber.s * 2, tuber.s * 3, tuber.s);
        dummy.scale.set(tuber.s * 0.5, tuber.s * 0.4, tuber.s * 0.6);
        dummy.updateMatrix();
        tuberMesh.setMatrixAt(i, dummy.matrix);
      });
      tuberMesh.instanceMatrix.needsUpdate = true;
    }
  }, [plants, tubers]);

  // A light breeze: each plant rocks a little out of phase with its neighbours.
  // The sway is a pure function of time, so reduced motion (demand frameloop) freezes it.
  useFrame((state) => {
    const leaves = leavesRef.current;
    const stems = stemsRef.current;
    if (!leaves || !stems) return;
    const t = state.clock.elapsedTime;
    const dummy = new THREE.Object3D();
    const base = new THREE.Object3D();
    plants.forEach((plant, plantIndex) => {
      const gust = Math.sin(t * 0.9 + plant.x * 1.3 + plant.z * 0.7) * 0.05 + Math.sin(t * 2.1 + plantIndex) * 0.015;
      base.position.set(plant.x, 0.36, plant.z);
      base.rotation.set(gust, plant.spin, gust * 0.6, 'YXZ');
      base.scale.setScalar(plant.scale);
      base.updateMatrix();
      stems.setMatrixAt(plantIndex, base.matrix);

      for (let l = 0; l < LEAVES; l += 1) {
        const i = plantIndex * LEAVES + l;
        const yaw = (l / LEAVES) * Math.PI * 2 + plant.spin;
        const tilt = 0.9 + ((l * 37 + plantIndex * 11) % 10) / 14 + gust * 1.5;
        const lift = 0.46 + (l % 3) * 0.05;
        dummy.position.set(plant.x + Math.cos(yaw) * 0.035, lift, plant.z + Math.sin(yaw) * 0.035);
        dummy.rotation.set(tilt, yaw + Math.PI / 2, 0, 'YXZ');
        dummy.scale.setScalar(plant.scale * 0.62 * (1.15 + ((l * 7) % 5) / 16));
        dummy.updateMatrix();
        leaves.setMatrixAt(i, dummy.matrix);
        frostRef.current?.setMatrixAt(i, dummy.matrix);
      }
    });
    leaves.instanceMatrix.needsUpdate = true;
    if (frostRef.current) frostRef.current.instanceMatrix.needsUpdate = true;
    stems.instanceMatrix.needsUpdate = true;
  });

  // The dusting follows the same curve as the leaf tint upstream.
  frostMaterial.opacity = Math.min(0.24, Math.max(0, cold) * 0.24);

  return (
    <group>
      <instancedMesh ref={stemsRef} args={[stemGeometry, undefined, PLANT_COUNT]} castShadow>
        <meshStandardMaterial color="#456b36" roughness={0.9} />
      </instancedMesh>

      <instancedMesh ref={leavesRef} args={[leafGeometry, leafMaterial, LEAF_COUNT]} castShadow receiveShadow />

      <instancedMesh ref={frostRef} args={[frostGeometry, frostMaterial, LEAF_COUNT]} />

      <instancedMesh ref={tubersRef} args={[undefined, undefined, tubers.length]}>
        <sphereGeometry args={[0.11, 12, 10]} />
        <meshStandardMaterial color="#c29257" roughness={0.82} />
      </instancedMesh>
    </group>
  );
}
