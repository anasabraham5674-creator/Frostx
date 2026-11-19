'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * A greenhouse fan, built part by part: pressed metal ring, short shroud, motor
 * can, hub, a safety grille and five pitched blades.
 *
 * The static parts are merged into one geometry, so a fan costs three draw
 * calls — shell, blades, status ring — no matter how much detail it has.
 */
function housing(radius: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    new THREE.TorusGeometry(radius, radius * 0.06, 10, 40),
    new THREE.CylinderGeometry(radius, radius * 1.03, 0.14, 40, 1, true)
      .rotateX(Math.PI / 2)
      .translate(0, 0, -0.07),
    new THREE.CylinderGeometry(radius * 0.26, radius * 0.32, 0.13, 18)
      .rotateX(Math.PI / 2)
      .translate(0, 0, -0.13),
    new THREE.SphereGeometry(radius * 0.14, 16, 12).translate(0, 0, 0.03),
  ];

  // safety grille: three rings and eight radial spokes
  for (const t of [0.36, 0.64, 0.9]) {
    parts.push(new THREE.TorusGeometry(radius * t, radius * 0.011, 5, 32).translate(0, 0, 0.075));
  }
  for (let i = 0; i < 8; i += 1) {
    parts.push(
      new THREE.BoxGeometry(radius * 0.012, radius * 1.8, radius * 0.008)
        .translate(0, 0, 0.07)
        .rotateZ((i * Math.PI) / 4),
    );
  }

  return mergeGeometries(parts.map((part) => part.toNonIndexed()), false) ?? new THREE.BufferGeometry();
}

/** One paddle blade, pitched so the fan moves air instead of slicing it. */
function blade(radius: number): THREE.BufferGeometry {
  const w = radius * 0.52;
  const h = radius * 0.3;
  const shape = new THREE.Shape();
  shape.moveTo(radius * 0.14, -h * 0.34);
  shape.bezierCurveTo(w * 0.34, -h, w * 0.94, -h * 0.58, w, 0);
  shape.bezierCurveTo(w * 0.9, h * 0.6, w * 0.3, h * 0.94, radius * 0.14, h * 0.34);
  shape.quadraticCurveTo(radius * 0.1, 0, radius * 0.14, -h * 0.34);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: radius * 0.022,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geometry.rotateX(0.34);
  return geometry;
}

export function Fan({
  position,
  rotation = [0, 0, 0],
  radius = 0.4,
  speed = 0,
  tone = '#9fe8e0',
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  radius?: number;
  /** Blade speed in radians per second; eases to it, so it never snaps on. */
  speed?: number;
  tone?: string;
}) {
  const shell = useMemo(() => housing(radius), [radius]);
  const paddle = useMemo(() => blade(radius), [radius]);
  const blades = useRef<THREE.InstancedMesh>(null);
  const current = useRef(0);

  useEffect(() => {
    const mesh = blades.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 5; i += 1) {
      dummy.position.set(0, 0, 0);
      dummy.rotation.set(0, 0, (i * Math.PI * 2) / 5);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [paddle]);

  useFrame((_, delta) => {
    current.current += (speed - current.current) * Math.min(1, delta * 2.4);
    if (blades.current) blades.current.rotation.z += current.current * delta;
  });

  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={shell}>
        <meshStandardMaterial color="#c9d3de" roughness={0.36} metalness={0.62} side={THREE.DoubleSide} />
      </mesh>

      <instancedMesh ref={blades} args={[paddle, undefined, 5]}>
        <meshStandardMaterial color="#edf3f9" roughness={0.4} metalness={0.28} />
      </instancedMesh>

      <mesh position={[0, 0, 0.08]}>
        <torusGeometry args={[radius * 1.02, radius * 0.022, 8, 44]} />
        <meshStandardMaterial color={tone} emissive={tone} emissiveIntensity={0.85} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Two fans on one side wall: one at the back and one at the front. */
export function FanBank({
  radius,
  length,
  speed,
  tone,
}: {
  radius: number;
  length: number;
  speed: number;
  tone: string;
}) {
  const fanRadius = Math.min(0.46, radius * 0.17);
  const height = radius * 0.42;
  const x = Math.sqrt(Math.max(0.01, radius * radius - height * height)) - 0.03;
  const z = length * 0.26;

  return (
    <group>
      <Fan position={[x, height, -z]} rotation={[0, -Math.PI / 2, 0]} radius={fanRadius} speed={speed} tone={tone} />
      <Fan position={[x, height, z]} rotation={[0, -Math.PI / 2, 0]} radius={fanRadius} speed={speed} tone={tone} />
    </group>
  );
}
