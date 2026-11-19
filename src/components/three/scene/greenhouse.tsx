'use client';

import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { FanBank } from './fan';

/**
 * The plastic house: a polythene tunnel over the beds.
 *
 * Built in the order a real one goes up — ground rails, hoops, ridge, film, door
 * — and kept deliberately readable: a clear arch, evenly spaced hoops, and four
 * fans, two on each side, where the air actually needs moving. The film is a
 * thin transparent shell, not glass: it takes light and reflections without
 * hiding the crop behind it.
 */
export function Greenhouse({
  radius = 2.85,
  length = 6.6,
  speed = 0,
  tone = '#9fe8e0',
}: {
  radius?: number;
  length?: number;
  /** Fan blade speed in rad/s. */
  speed?: number;
  tone?: string;
}) {
  const film = useMemo(() => {
    const geometry = new THREE.CylinderGeometry(radius, radius, length, 52, 1, true, 0, Math.PI);
    geometry.rotateX(Math.PI / 2);
    geometry.rotateZ(Math.PI / 2);
    return geometry;
  }, [radius, length]);

  const hoop = useMemo(() => new THREE.TorusGeometry(radius, 0.022, 6, 36, Math.PI), [radius]);
  const hoopCount = Math.max(3, Math.round(length / 1.05) + 1);
  const hoops = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const mesh = hoops.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < hoopCount; i += 1) {
      dummy.position.set(0, 0, -length / 2 + (i * length) / (hoopCount - 1));
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [hoopCount, length]);

  const frame = useMemo(() => {
    const parts = [
      new THREE.BoxGeometry(0.07, 0.07, length).translate(-radius, 0.035, 0),
      new THREE.BoxGeometry(0.07, 0.07, length).translate(radius, 0.035, 0),
      new THREE.BoxGeometry(0.05, 0.05, length).translate(0, radius, 0),
      // purlins: the long rails the film is tied to
      new THREE.BoxGeometry(0.04, 0.04, length).translate(-radius * 0.62, radius * 0.78, 0),
      new THREE.BoxGeometry(0.04, 0.04, length).translate(radius * 0.62, radius * 0.78, 0),
      // the door frame at the near end
      new THREE.BoxGeometry(0.05, 1.95, 0.05).translate(-0.56, 0.98, length / 2),
      new THREE.BoxGeometry(0.05, 1.95, 0.05).translate(0.56, 0.98, length / 2),
      new THREE.BoxGeometry(1.17, 0.05, 0.05).translate(0, 1.95, length / 2),
    ];
    return mergeGeometries(parts.map((part) => part.toNonIndexed()), false) ?? new THREE.BufferGeometry();
  }, [radius, length]);

  // gable walls: a clear arch at the back, and one with the door cut out front
  const walls = useMemo(() => {
    const arch = (withDoor: boolean) => {
      const shape = new THREE.Shape();
      shape.moveTo(-radius, 0);
      shape.absarc(0, 0, radius, Math.PI, 0, true);
      shape.lineTo(radius, 0);
      shape.closePath();

      if (withDoor) {
        const door = new THREE.Path();
        door.moveTo(-0.56, 0.02);
        door.lineTo(0.56, 0.02);
        door.lineTo(0.56, 1.92);
        door.lineTo(-0.56, 1.92);
        door.closePath();
        shape.holes.push(door);
      }

      return new THREE.ShapeGeometry(shape, 36);
    };

    return { front: arch(true), back: arch(false) };
  }, [radius]);

  return (
    <group>
      <mesh geometry={frame} castShadow>
        <meshStandardMaterial color="#c4ced9" roughness={0.38} metalness={0.45} />
      </mesh>

      <instancedMesh ref={hoops} args={[hoop, undefined, hoopCount]} castShadow>
        <meshStandardMaterial color="#aab6c4" roughness={0.45} metalness={0.5} />
      </instancedMesh>

      <mesh geometry={film} position={[0, 0.06, 0]}>
        <meshPhysicalMaterial
          color="#d8eef7"
          transparent
          opacity={0.3}
          roughness={0.12}
          metalness={0}
          side={THREE.DoubleSide}
          depthWrite={false}
          clearcoat={1}
          clearcoatRoughness={0.14}
        />
      </mesh>

      <mesh geometry={walls.front} position={[0, 0, length / 2]}>
        <meshPhysicalMaterial
          color="#eefaff"
          transparent
          opacity={0.42}
          roughness={0.13}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      <mesh geometry={walls.back} position={[0, 0, -length / 2]} rotation={[0, Math.PI, 0]}>
        <meshPhysicalMaterial
          color="#e0f2fa"
          transparent
          opacity={0.45}
          roughness={0.16}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* door flap, propped open so the rows read from outside */}
      <mesh position={[0.58, 0.98, length / 2 + 0.03]} rotation={[0, -0.95, 0]}>
        <planeGeometry args={[1.05, 1.9]} />
        <meshPhysicalMaterial
          color="#d8eef7"
          transparent
          opacity={0.13}
          roughness={0.1}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* cooling plates along the roof, with a spray head above each */}
      {[-0.3, -0.1, 0.1, 0.3].map((f) => (
        <group key={f} position={[0, radius * 0.92, f * length]}>
          <mesh rotation={[0, 0, 0.35]} position={[0.9, 0.08, 0]}>
            <boxGeometry args={[1.1, 0.02, 0.5]} />
            <meshStandardMaterial color="#cfd9e4" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh rotation={[0, 0, -0.35]} position={[-0.9, 0.08, 0]}>
            <boxGeometry args={[1.1, 0.02, 0.5]} />
            <meshStandardMaterial color="#cfd9e4" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <sphereGeometry args={[0.04, 10, 8]} />
            <meshStandardMaterial color="#9fe8e0" emissive="#9fe8e0" emissiveIntensity={0.6} toneMapped={false} />
          </mesh>
        </group>
      ))}

      <FanBank radius={radius} length={length} speed={speed} tone={tone} />
    </group>
  );
}
