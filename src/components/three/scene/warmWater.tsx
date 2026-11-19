'use client';

import { useMemo } from 'react';
import * as THREE from 'three';

/*
 * WarmWater (تدفئة المياه): a warm-water pump and pipes feeding the fields.
 */

const PIPE_COLOR = '#c96a4a';

export function WarmWaterPump({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow position={[0, 0.55, 0]}>
        <boxGeometry args={[1.2, 1.1, 1.4]} />
        <meshStandardMaterial color="#2d4a6a" roughness={0.5} metalness={0.4} />
      </mesh>
      <mesh castShadow position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 0.3, 16]} />
        <meshStandardMaterial color={PIPE_COLOR} roughness={0.4} />
      </mesh>
      <FieldSign text="مضخة الماء الدافئ" position={[0, 0, 0.9]} />
    </group>
  );
}

/* An upright sign with text drawn on a canvas, used for each field's name. */
export function FieldSign({ text, position }: { text: string; position: [number, number, number] }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(19,26,39,0.85)';
      ctx.fillRect(0, 0, 1024, 256);
      ctx.fillStyle = '#9fe8e0';
      ctx.font = 'bold 110px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 512, 132);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [text]);

  return (
    <group position={position}>
      <mesh position={[0, 0.75, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 1.5, 8]} />
        <meshStandardMaterial color="#5a4632" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.7, 0]}>
        <planeGeometry args={[3.2, 0.8]} />
        <meshBasicMaterial map={texture} transparent side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

export function WarmWaterPipe({ from, to }: { from: [number, number, number]; to: [number, number, number] }) {
  const start = new THREE.Vector3(...from);
  const end = new THREE.Vector3(...to);
  const length = start.distanceTo(end);
  const mid = start.clone().add(end).multiplyScalar(0.5);
  const dir = end.clone().sub(start).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

  return (
    <mesh castShadow position={mid} quaternion={quat}>
      <cylinderGeometry args={[0.035, 0.035, length, 8]} />
      <meshStandardMaterial color={PIPE_COLOR} roughness={0.4} />
    </mesh>
  );
}
