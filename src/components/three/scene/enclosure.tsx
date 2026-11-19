'use client';

import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import * as THREE from 'three';

import type { DeviceSignal } from '@/lib/device/types';

import { roundedBoxGeometry } from './geometry';

/**
 * The FrostX enclosure, built from the product render rather than loaded from a
 * file: a sealed blue-green box with side mounting ears, a rear antenna, a
 * printed logo, an OLED status panel and a ring that repeats the node's state.
 *
 * Everything on the face is driven by live telemetry, so the screen never shows
 * a number the connected node did not send: with no link it stays on dashes.
 */

/* ── proportions, in scene units (1 unit ≈ 10 cm of the real enclosure) ── */
const W = 2.2;
const H = 1.5;
const D = 0.56;
const CORNER = 0.17;
const BEVEL = 0.03;

const BOTTOM = 0.34;
const SHELL_Y = BOTTOM + H / 2;
const FACE = D / 2 + BEVEL;
const HALF_W = W / 2 + BEVEL;

const RING_Y = 0.56;
const DISPLAY_Y = 1.0;

const SIGNAL_COLOUR: Record<DeviceSignal, string> = {
  ok: '#8fcb7a',
  warn: '#ffb35c',
  frost: '#ff5d5d',
  unknown: '#6f809a',
};

/* ── materials ─────────────────────────────────────────────────────────── */

/**
 * The moulded shell. A flat colour would lose the thing that makes the render
 * read as plastic, so the gradient (teal at the base, cyan through the middle,
 * blue at the top, one soft diagonal sheen) is injected into the standard
 * lighting gradient and then lit and reflected like any other surface.
 */
function createShellMaterial(): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    roughness: 0.34,
    metalness: 0.16,
    clearcoat: 0.5,
    clearcoatRoughness: 0.3,
  });

  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vShell;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvShell = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vShell;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float t = clamp((vShell.y - ${BOTTOM.toFixed(3)}) / ${H.toFixed(3)}, 0.0, 1.0);
          vec3 low  = vec3(0.035, 0.290, 0.300);
          vec3 mid  = vec3(0.055, 0.430, 0.520);
          vec3 high = vec3(0.060, 0.230, 0.440);
          vec3 tint = mix(low, mid, smoothstep(0.0, 0.62, t));
          tint = mix(tint, high, smoothstep(0.48, 1.0, t));
          float band = sin((vShell.x * 0.55 - vShell.y) * 1.15 + 1.1) * 0.5 + 0.5;
          tint += smoothstep(0.62, 0.98, band) * 0.13;
          diffuseColor.rgb = tint;
        }`,
      );
  };
  // One program for every shell mesh, so the ears share the body's shading.
  material.customProgramCacheKey = () => 'frostx-enclosure-shell';

  return material;
}

/* ── canvas textures: the printed face ─────────────────────────────────── */

function canvas2d(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

function traced(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** The circular mark: a mint leaf whose veins are circuit traces. */
function logoTexture(): THREE.Texture {
  const { canvas, ctx } = canvas2d(512, 512);
  if (ctx) {
    ctx.clearRect(0, 0, 512, 512);

    ctx.beginPath();
    ctx.arc(256, 256, 226, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(226, 247, 255, 0.92)';
    ctx.lineWidth = 14;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(256, 256, 205, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(226, 247, 255, 0.22)';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(256, 104);
    ctx.bezierCurveTo(152, 168, 160, 306, 256, 396);
    ctx.bezierCurveTo(352, 306, 360, 168, 256, 104);
    ctx.closePath();
    const fill = ctx.createLinearGradient(180, 120, 330, 380);
    fill.addColorStop(0, '#f4fcff');
    fill.addColorStop(1, '#b6e5f1');
    ctx.fillStyle = fill;
    ctx.fill();

    ctx.strokeStyle = '#12506d';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(256, 386);
    ctx.lineTo(256, 132);
    ctx.stroke();

    [182, 228, 274, 318].forEach((y, i) => {
      const dir = i % 2 === 0 ? 1 : -1;
      const endX = 256 + dir * (36 + i * 8);
      ctx.beginPath();
      ctx.moveTo(256, y);
      ctx.lineTo(256 + dir * 36, y - 20);
      ctx.lineTo(endX, y - 20);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(endX, y - 20, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#12506d';
      ctx.fill();
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** The printed wordmark under the mark. */
function wordmarkTexture(): THREE.Texture {
  const { canvas, ctx } = canvas2d(512, 128);
  if (ctx) {
    ctx.clearRect(0, 0, 512, 128);
    ctx.font = '700 76px system-ui, "Segoe UI", Helvetica, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ecf9ff';

    const glyphs = [...'FROSTX'];
    const spacing = 15;
    const widths = glyphs.map((glyph) => ctx.measureText(glyph).width);
    const total = widths.reduce((sum, width) => sum + width, 0) + spacing * (glyphs.length - 1);

    let x = (512 - total) / 2;
    glyphs.forEach((glyph, i) => {
      ctx.fillText(glyph, x, 66);
      x += widths[i] + spacing;
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** The lid seam printed around the front face. */
function seamTexture(): THREE.Texture {
  const { canvas, ctx } = canvas2d(512, 346);
  if (ctx) {
    ctx.clearRect(0, 0, 512, 346);
    traced(ctx, 9, 9, 494, 328, 34);
    ctx.strokeStyle = 'rgba(6, 26, 30, 0.5)';
    ctx.lineWidth = 6;
    ctx.stroke();

    traced(ctx, 16, 16, 480, 314, 29);
    ctx.strokeStyle = 'rgba(196, 240, 248, 0.16)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/* ── the live OLED ─────────────────────────────────────────────────────── */

interface ScreenValues {
  time: string;
  temp: string;
  risk: string;
  heater: string;
  pump: string;
  link: string;
  linkOk: boolean;
  riskColour: string;
}

function drawScreen(ctx: CanvasRenderingContext2D, values: ScreenValues) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#081b20');
  bg.addColorStop(1, '#040f13');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '600 20px ui-monospace, "SFMono-Regular", Menlo, monospace';
  ctx.fillStyle = '#5c9a8a';
  ctx.fillText('FROSTX · NODE', 34, 38);

  ctx.textAlign = 'right';
  ctx.fillStyle = values.linkOk ? '#7ee0a8' : '#b07a56';
  ctx.fillText(values.link, w - 34, 38);

  ctx.strokeStyle = 'rgba(96, 170, 156, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, 60);
  ctx.lineTo(w - 24, 60);
  ctx.stroke();

  const rows: [string, string, string][] = [
    ['TIME', values.time, '#cdf8e6'],
    ['AMBIENT', values.temp, '#cdf8e6'],
    ['RISK', values.risk, values.riskColour],
    ['HEATER', values.heater, '#cdf8e6'],
    ['PUMP', values.pump, '#cdf8e6'],
  ];

  let y = 92;
  for (const [label, value, colour] of rows) {
    ctx.textAlign = 'left';
    ctx.font = '500 19px ui-monospace, "SFMono-Regular", Menlo, monospace';
    ctx.fillStyle = 'rgba(104, 168, 152, 0.95)';
    ctx.fillText(label, 34, y);

    ctx.textAlign = 'right';
    ctx.font = '600 22px ui-monospace, "SFMono-Regular", Menlo, monospace';
    ctx.fillStyle = colour;
    ctx.fillText(value, w - 34, y);

    y += 40;
  }

  ctx.textAlign = 'left';
  ctx.font = '500 15px ui-monospace, "SFMono-Regular", Menlo, monospace';
  ctx.fillStyle = 'rgba(104, 168, 152, 0.7)';
  ctx.fillText('CANOPY 1.4 m · SHT31 · DS18B20', 34, h - 24);
}

function Screen({ values }: { values: ScreenValues }) {
  const texture = useMemo(() => {
    const { canvas } = canvas2d(640, 320);
    const next = new THREE.CanvasTexture(canvas);
    next.colorSpace = THREE.SRGBColorSpace;
    next.anisotropy = 4;
    return next;
  }, []);

  // Drawn before the first paint, so the panel never flashes empty.
  useLayoutEffect(() => {
    const canvas = texture.image as HTMLCanvasElement | undefined;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    drawScreen(ctx, values);
    texture.needsUpdate = true;
  }, [texture, values]);

  return (
    <mesh position={[0, DISPLAY_Y, FACE + 0.022]}>
      <planeGeometry args={[0.98, 0.49]} />
      <meshStandardMaterial
        map={texture}
        emissiveMap={texture}
        emissive="#ffffff"
        emissiveIntensity={0.85}
        roughness={0.24}
        metalness={0}
      />
    </mesh>
  );
}

/* ── the ring that repeats the node's state ───────────────────────────── */

function StatusRing({ colour, pulse }: { colour: string; pulse: boolean }) {
  const material = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    if (!material.current) return;
    const beat = pulse ? 0.55 + Math.sin(state.clock.elapsedTime * 3.4) * 0.45 : 1;
    material.current.emissiveIntensity = 0.45 + 1.5 * beat;
  });

  return (
    <group position={[0, RING_Y, FACE]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.018]}>
        <cylinderGeometry args={[0.152, 0.152, 0.045, 32]} />
        <meshStandardMaterial color="#08171a" roughness={0.62} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0, 0.008]}>
        <torusGeometry args={[0.152, 0.032, 18, 48]} />
        <meshStandardMaterial
          ref={material}
          color={colour}
          emissive={colour}
          emissiveIntensity={1.4}
          roughness={0.3}
          metalness={0.1}
          toneMapped={false}
        />
      </mesh>
      <pointLight color={colour} intensity={0.42} distance={1.2} position={[0, 0, 0.22]} />
    </group>
  );
}

/* ── hardware on the face and the base ────────────────────────────────── */

/** A speaker: three rings of holes, as drilled in the render. */
function Speaker() {
  const holes = useMemo(() => {
    const points: [number, number][] = [[0, 0]];
    for (const [radius, count] of [
      [0.062, 6],
      [0.115, 12],
    ] as const) {
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2 + radius;
        points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
      }
    }
    return points;
  }, []);

  return (
    <group position={[0.63, RING_Y, FACE + 0.002]}>
      {holes.map(([x, y], i) => (
        <mesh key={i} position={[x, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.013, 0.013, 0.012, 10]} />
          <meshStandardMaterial color="#05100f" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

/** A cable gland: hex nut, rubber boot, and the cable it seals. */
function Gland({ x }: { x: number }) {
  return (
    <group position={[x, 0, 0.02]}>
      <mesh position={[0, 0.32, 0]}>
        <cylinderGeometry args={[0.088, 0.088, 0.055, 6]} />
        <meshStandardMaterial color="#8f9aa3" roughness={0.34} metalness={0.85} />
      </mesh>
      <mesh position={[0, 0.235, 0]}>
        <cylinderGeometry args={[0.072, 0.062, 0.12, 16]} />
        <meshStandardMaterial color="#14181d" roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.056, 0.05, 0.055, 16]} />
        <meshStandardMaterial color="#1b2026" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.075, 0]}>
        <cylinderGeometry args={[0.029, 0.029, 0.11, 14]} />
        <meshStandardMaterial color="#0b0d10" roughness={0.85} />
      </mesh>
    </group>
  );
}

/** The mains terminal block hanging from the bottom right. */
function TerminalBlock() {
  return (
    <group position={[0.74, 0.21, 0.01]}>
      <mesh>
        <boxGeometry args={[0.4, 0.24, 0.34]} />
        <meshStandardMaterial color="#2f7d4a" roughness={0.55} />
      </mesh>
      {[-0.12, 0, 0.12].map((x) => (
        <mesh key={x} position={[x, 0.02, 0.172]}>
          <boxGeometry args={[0.07, 0.15, 0.012]} />
          <meshStandardMaterial color="#10251a" roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0, 0.13, 0]}>
        <boxGeometry args={[0.42, 0.02, 0.36]} />
        <meshStandardMaterial color="#3f9460" roughness={0.5} />
      </mesh>
    </group>
  );
}

/** The antenna, leaning back off its bulkhead connector. */
function Antenna() {
  return (
    <group position={[0.74, BOTTOM + H, -0.06]}>
      <mesh position={[0, 0.012, 0]}>
        <cylinderGeometry args={[0.082, 0.082, 0.05, 6]} />
        <meshStandardMaterial color="#9aa4ad" roughness={0.32} metalness={0.88} />
      </mesh>
      <mesh position={[0, 0.062, 0]}>
        <cylinderGeometry args={[0.046, 0.046, 0.075, 18]} />
        <meshStandardMaterial color="#1a1d21" roughness={0.45} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.108, 0]}>
        <sphereGeometry args={[0.048, 16, 14]} />
        <meshStandardMaterial color="#101215" roughness={0.4} metalness={0.3} />
      </mesh>

      <group position={[0, 0.1, 0]} rotation={[-0.12, 0, -0.09]}>
        <mesh position={[0, 0.4, 0]}>
          <cylinderGeometry args={[0.014, 0.031, 0.8, 14]} />
          <meshStandardMaterial color="#14171b" roughness={0.38} metalness={0.28} />
        </mesh>
        <mesh position={[0, 0.815, 0]}>
          <sphereGeometry args={[0.016, 12, 10]} />
          <meshStandardMaterial color="#14171b" roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

/* ── the model ─────────────────────────────────────────────────────────── */

export interface EnclosureModelProps {
  signal: DeviceSignal;
  t: number | null;
  ts: number;
  pump: boolean;
  fan: boolean;
  connected: boolean;
  /** Set once the visitor takes the camera; the turntable then stands down. */
  engaged: RefObject<boolean>;
}

export function EnclosureModel({
  signal,
  t,
  ts,
  pump,
  fan,
  connected,
  engaged,
}: EnclosureModelProps) {
  const spin = useRef<THREE.Group>(null);
  const shell = useMemo(createShellMaterial, []);
  const shellGeometry = useMemo(() => roundedBoxGeometry(W, H, D, CORNER, BEVEL), []);
  const bezelGeometry = useMemo(() => roundedBoxGeometry(1.06, 0.56, 0.04, 0.075, 0.008), []);
  const logo = useMemo(logoTexture, []);
  const wordmark = useMemo(wordmarkTexture, []);
  const seam = useMemo(seamTexture, []);

  /** The mounting ear, with the keyhole slot cut through it. */
  const earGeometry = useMemo(() => {
    const outline = new THREE.Shape();
    const w = 0.52;
    const h = 0.86;
    const r = 0.22;
    outline.moveTo(-w / 2 + r, -h / 2);
    outline.lineTo(w / 2 - r, -h / 2);
    outline.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    outline.lineTo(w / 2, h / 2 - r);
    outline.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    outline.lineTo(-w / 2 + r, h / 2);
    outline.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    outline.lineTo(-w / 2, -h / 2 + r);
    outline.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);

    const sw = 0.13;
    const sh = 0.42;
    const sr = sw / 2;
    const slot = new THREE.Path();
    slot.moveTo(-sw / 2 + sr, -sh / 2);
    slot.lineTo(sw / 2 - sr, -sh / 2);
    slot.quadraticCurveTo(sw / 2, -sh / 2, sw / 2, -sh / 2 + sr);
    slot.lineTo(sw / 2, sh / 2 - sr);
    slot.quadraticCurveTo(sw / 2, sh / 2, sw / 2 - sr, sh / 2);
    slot.lineTo(-sw / 2 + sr, sh / 2);
    slot.quadraticCurveTo(-sw / 2, sh / 2, -sw / 2, sh / 2 - sr);
    slot.lineTo(-sw / 2, -sh / 2 + sr);
    slot.quadraticCurveTo(-sw / 2, -sh / 2, -sw / 2 + sr, -sh / 2);
    outline.holes.push(slot);

    const geometry = new THREE.ExtrudeGeometry(outline, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
      curveSegments: 14,
    });
    geometry.rotateY(Math.PI / 2);
    geometry.center();
    return geometry;
  }, []);

  const values = useMemo<ScreenValues>(() => {
    const live = connected;
    const clock =
      live && ts > 0 ? new Date(ts).toLocaleTimeString('en-GB', { hour12: false }) : '--:--:--';
    const risk = !live
      ? '--'
      : signal === 'frost'
        ? 'CRITICAL'
        : signal === 'warn'
          ? 'MODERATE'
          : signal === 'ok'
            ? 'LOW'
            : '--';

    return {
      time: clock,
      temp: live && t !== null ? `${t.toFixed(1)} °C` : '--.- °C',
      risk,
      heater: !live ? '--' : fan ? 'ON' : 'OFF',
      pump: !live ? '--' : pump ? 'ON' : 'STANDBY',
      link: live ? 'LINK OK' : 'NO LINK',
      linkOk: live,
      riskColour: SIGNAL_COLOUR[live ? signal : 'unknown'],
    };
  }, [connected, ts, t, signal, pump, fan]);

  const colour = SIGNAL_COLOUR[connected ? signal : 'unknown'];

  useFrame((_, delta) => {
    if (spin.current && !engaged.current) spin.current.rotation.y += delta * 0.24;
  });

  return (
    <group ref={spin}>
      {/* shell */}
      <mesh geometry={shellGeometry} material={shell} position={[0, SHELL_Y, 0]} />

      {/* mounting ears, left and right */}
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          geometry={earGeometry}
          material={shell}
          position={[side * (HALF_W + 0.052), SHELL_Y, 0]}
        />
      ))}

      {/* lid seam */}
      <mesh position={[0, SHELL_Y, FACE + 0.002]}>
        <planeGeometry args={[W - 0.02, H - 0.02]} />
        <meshBasicMaterial map={seam} transparent depthWrite={false} toneMapped={false} />
      </mesh>

      {/* printed mark and wordmark */}
      <mesh position={[0, 1.6, FACE + 0.004]}>
        <planeGeometry args={[0.5, 0.5]} />
        <meshBasicMaterial map={logo} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.31, FACE + 0.004]}>
        <planeGeometry args={[0.92, 0.23]} />
        <meshBasicMaterial map={wordmark} transparent depthWrite={false} toneMapped={false} />
      </mesh>

      {/* OLED panel and its bezel */}
      <mesh geometry={bezelGeometry} position={[0, DISPLAY_Y, FACE - 0.01]}>
        <meshStandardMaterial color="#0a1418" roughness={0.42} metalness={0.25} />
      </mesh>
      <Screen values={values} />

      {/* state ring and speaker */}
      <StatusRing colour={colour} pulse={connected && (signal === 'warn' || signal === 'frost')} />
      <Speaker />

      {/* base hardware */}
      {[-0.82, -0.47, -0.12, 0.23].map((x) => (
        <Gland key={x} x={x} />
      ))}
      <TerminalBlock />

      <Antenna />
    </group>
  );
}
