import * as THREE from 'three';

/**
 * A rounded rectangle extruded into a box.
 *
 * Used for the enclosure shell and the raised seed beds. The bevel is what
 * makes an edge catch light like moulded plastic or packed soil instead of
 * breaking like a razor corner.
 */
export function roundedBoxGeometry(
  width: number,
  height: number,
  depth: number,
  radius = 0.02,
  bevel = 0.006,
): THREE.BufferGeometry {
  const w = width / 2;
  const d = depth / 2;
  const r = Math.max(0.001, Math.min(radius, w, d));

  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -d);
  shape.lineTo(w - r, -d);
  shape.quadraticCurveTo(w, -d, w, -d + r);
  shape.lineTo(w, d - r);
  shape.quadraticCurveTo(w, d, w - r, d);
  shape.lineTo(-w + r, d);
  shape.quadraticCurveTo(-w, d, -w, d - r);
  shape.lineTo(-w, -d + r);
  shape.quadraticCurveTo(-w, -d, -w + r, -d);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(height - bevel * 2, 0.004),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.center();
  return geometry;
}
