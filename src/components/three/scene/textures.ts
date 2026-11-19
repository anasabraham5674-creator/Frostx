import { useEffect, useState } from 'react';
import * as THREE from 'three';

/**
 * Scene textures.
 *
 * Photographs come from Wikimedia Commons (see public/scene/CREDITS.md), sized
 * on the server to display resolution and decoded once. The foliage is drawn
 * instead: no suitable potato-leaf photograph under a free licence exists, and a
 * wrong photo placed on a leaf card reads far worse than a drawn vein pattern.
 */
export const SCENE_TEXTURES = {
  sand: '/scene/sand-dry.jpg',
} as const;

export type SceneTexture = keyof typeof SCENE_TEXTURES;

const FALLBACK: Record<SceneTexture, string> = {
  sand: '#c9a878',
};

export interface TextureOptions {
  /** How many times the image repeats across the surface. */
  repeat?: [number, number];
  /** Rotation in radians, for breaking up obvious tiling. */
  rotation?: number;
  /** False for data maps that must not be sRGB-decoded. */
  color?: boolean;
}

THREE.Cache.enabled = true;
const loader = new THREE.TextureLoader();
const decoded = new Map<string, THREE.Texture>();

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.Texture {
  if (typeof document === 'undefined') return new THREE.Texture();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.Texture();
  draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function flatTexture(color: string): THREE.Texture {
  return canvasTexture(2, 2, (ctx) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 2, 2);
  });
}

export function loadTexture(key: SceneTexture, options: TextureOptions = {}): Promise<THREE.Texture> {
  const repeat = options.repeat ?? [1, 1];
  const rotation = options.rotation ?? 0;
  const srgb = options.color !== false;
  const cacheKey = `${key}|${repeat[0]}x${repeat[1]}|${rotation}|${srgb ? 'srgb' : 'linear'}`;

  const ready = decoded.get(cacheKey);
  if (ready) return Promise.resolve(ready);

  return new Promise((resolve) => {
    loader.load(
      SCENE_TEXTURES[key],
      (texture) => {
        texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(repeat[0], repeat[1]);
        texture.center.set(0.5, 0.5);
        texture.rotation = rotation;
        texture.anisotropy = 4;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.needsUpdate = true;
        decoded.set(cacheKey, texture);
        resolve(texture);
      },
      undefined,
      () => resolve(flatTexture(FALLBACK[key])),
    );
  });
}

/** Null until the image is decoded, so materials can fall back to a colour. */
export function useSceneTexture(key: SceneTexture, options: TextureOptions = {}): THREE.Texture | null {
  const [repeatU, repeatV] = options.repeat ?? [1, 1];
  const rotation = options.rotation ?? 0;
  const color = options.color !== false;
  const [texture, setTexture] = useState<THREE.Texture | null>(() => {
    const cacheKey = `${key}|${repeatU}x${repeatV}|${rotation}|${color ? 'srgb' : 'linear'}`;
    return decoded.get(cacheKey) ?? null;
  });

  useEffect(() => {
    let alive = true;
    void loadTexture(key, { repeat: [repeatU, repeatV], rotation, color }).then((next) => {
      if (alive) setTexture(next);
    });
    return () => {
      alive = false;
    };
  }, [key, repeatU, repeatV, rotation, color]);

  return texture;
}

let leafTexture: THREE.Texture | null = null;
const soilTextures = new Map<number, THREE.Texture>();

/**
 * Sandy field soil, drawn rather than photographed.
 *
 * A photograph of a dune read as a beach at this scale; a drawn grain — warm
 * sand, fine grit, a sprinkle of stones, faint wind ripples — reads as worked
 * ground and never tiles into a pattern you can spot.
 */
export function getSoilTexture(repeat = 16): THREE.Texture {
  const cached = soilTextures.get(repeat);
  if (cached) return cached;

  const texture = canvasTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#c9a87c';
    ctx.fillRect(0, 0, 512, 512);

    // grain: light and dark grit, dense enough to hold up close
    for (let i = 0; i < 5200; i += 1) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 0.6 + Math.random() * 2.1;
      ctx.fillStyle =
        Math.random() > 0.55
          ? `rgba(236, 210, 172, ${0.16 + Math.random() * 0.22})`
          : `rgba(142, 106, 70, ${0.12 + Math.random() * 0.2})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // wind ripples, wide and very faint
    ctx.strokeStyle = 'rgba(166, 130, 90, 0.12)';
    ctx.lineWidth = 6;
    for (let i = 0; i < 24; i += 1) {
      const y = (i / 24) * 512 + Math.sin(i) * 6;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 32) {
        ctx.lineTo(x, y + Math.sin((x / 512) * Math.PI * 2 + i) * 4);
      }
      ctx.stroke();
    }

    // small stones, flat and slightly darker
    for (let i = 0; i < 90; i += 1) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 1.6 + Math.random() * 3.2;
      ctx.fillStyle = `rgba(${150 + Math.random() * 40}, ${122 + Math.random() * 30}, ${94 + Math.random() * 24}, 0.5)`;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.72, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = 8;
  soilTextures.set(repeat, texture);
  return texture;
}

/**
 * A potato leaf surface: base green, mottled cells, midrib and lateral veins.
 * Drawn once at 512 px and reused by every leaf card in the field.
 */
export function getLeafTexture(): THREE.Texture {
  if (leafTexture) return leafTexture;

  leafTexture = canvasTexture(512, 512, (ctx) => {
    // base: deep green, warmer toward the light side of the card
    const base = ctx.createLinearGradient(0, 0, 512, 512);
    base.addColorStop(0, '#74a04d');
    base.addColorStop(0.45, '#568331');
    base.addColorStop(1, '#3c6327');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    // cell mottling
    for (let i = 0; i < 1500; i += 1) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 2 + Math.random() * 15;
      const green = 108 + Math.floor(Math.random() * 58);
      ctx.fillStyle = `rgba(${54 + Math.floor(Math.random() * 38)}, ${green}, ${38 + Math.floor(Math.random() * 30)}, 0.1)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // midrib, brighter along the crest
    const rib = ctx.createLinearGradient(238, 0, 274, 0);
    rib.addColorStop(0, 'rgba(148, 194, 114, 0.5)');
    rib.addColorStop(0.5, 'rgba(208, 234, 172, 0.85)');
    rib.addColorStop(1, 'rgba(148, 194, 114, 0.5)');
    ctx.strokeStyle = rib;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(256, 20);
    ctx.bezierCurveTo(250, 180, 262, 340, 256, 492);
    ctx.stroke();

    // lateral veins, each with short branchlets like a real leaf
    for (let i = 0; i < 8; i += 1) {
      const y = 70 + i * 50;
      for (const dir of [-1, 1]) {
        ctx.strokeStyle = 'rgba(196, 224, 156, 0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(256, y);
        ctx.quadraticCurveTo(256 + dir * 92, y + 14, 256 + dir * 238, y + 76);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(196, 224, 156, 0.28)';
        ctx.lineWidth = 1.6;
        for (let k = 1; k <= 3; k += 1) {
          const t = k / 4;
          const vx = 256 + dir * 238 * t;
          const vy = y + 76 * t * t;
          ctx.beginPath();
          ctx.moveTo(vx, vy);
          ctx.quadraticCurveTo(vx + dir * 16, vy + 20, vx + dir * 26, vy + 36);
          ctx.stroke();
        }
      }
    }

    // dry specks and edge shading: field leaves are never one flat green
    for (let i = 0; i < 28; i += 1) {
      ctx.fillStyle = `rgba(126, 112, 62, ${0.07 + Math.random() * 0.1})`;
      ctx.beginPath();
      ctx.arc(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 5, 0, Math.PI * 2);
      ctx.fill();
    }

    const shade = ctx.createRadialGradient(256, 256, 150, 256, 256, 330);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(18, 34, 14, 0.35)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 512, 512);
  });

  leafTexture.wrapS = THREE.ClampToEdgeWrapping;
  leafTexture.wrapT = THREE.ClampToEdgeWrapping;
  return leafTexture;
}

/** Warm the cache before a canvas mounts, so the first frame is not a grey box. */
export function preloadSceneTextures(): void {
  for (const key of Object.keys(SCENE_TEXTURES) as SceneTexture[]) {
    void loadTexture(key);
  }
}
