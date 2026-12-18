import * as THREE from 'three';
import { leafSprite, MAPLE } from './paint.js';

export function leafCount(isMobile) {
  return isMobile ? 40 : 120;
}

export function stepLeaf(leaf, dt, bounds) {
  const rot = leaf.rot + leaf.spin * dt;
  let y = leaf.y - leaf.vy * dt;
  const x = leaf.x + Math.sin(rot) * 0.4 * dt;
  if (y < bounds.bottom) y = bounds.top;
  return { ...leaf, x, y, rot };
}

// White maple-leaf sprite; each instance tints it with its own colour.
function mapleTexture() {
  const sprite = leafSprite('#ffffff', 56, 'rgba(0,0,0,.28)');
  if (!sprite) return null;
  const t = new THREE.CanvasTexture(sprite);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Scene hook: instanced falling maple leaves within a depth band.
// Layers never write depth, so renderOrder must place the band between the right layers.
export function createLeaves(scene, count, { zMin = -5, zMax = 4, yMin = -8, yMax = 10, renderOrder = 100 } = {}) {
  const tex = mapleTexture();
  if (tex) tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: tex ? '#ffffff' : '#c8231b', transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.4, 0.4), mat, count);
  const tint = new THREE.Color();
  for (let i = 0; i < count; i++) mesh.setColorAt(i, tint.set(MAPLE[1 + Math.floor(Math.random() * (MAPLE.length - 1))]));
  mesh.renderOrder = renderOrder;
  mesh.frustumCulled = false;
  scene.add(mesh);
  const rand = (a, b) => a + Math.random() * (b - a);
  let leaves = Array.from({ length: count }, () => ({
    x: rand(-14, 14), y: rand(yMin, yMax), z: rand(zMin, zMax), vy: rand(0.4, 1.1), spin: rand(-1.5, 1.5), rot: rand(0, 6.28),
  }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
  const bounds = { top: yMax, bottom: yMin };
  return {
    update(dt) {
      leaves = leaves.map((l, i) => {
        const n = stepLeaf(l, dt, bounds);
        e.set(n.rot * 0.7, n.rot, n.rot * 0.3);
        mesh.setMatrixAt(i, m.compose(p.set(n.x, n.y, n.z), q.setFromEuler(e), s));
        return n;
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// Scene hook: two soft cream mist planes drifting sideways between layers.
export function createMist(scene) {
  // Soft top and bottom (a 1x64 sine ramp), so a band never shows a hard line.
  const fade = new THREE.DataTexture(
    Uint8Array.from({ length: 64 * 4 }, (_, k) => (k % 4 === 3 ? 255 : Math.round(255 * Math.sin((Math.PI * (Math.floor(k / 4) + 0.5)) / 64)))),
    1, 64
  );
  fade.needsUpdate = true;
  // renderOrder 2.5: between trees and sun; 4.5: between portrait and branches
  const planes = [[-23, 2.5], [-9, 4.5]].map(([z, order], i) => {
    const mat = new THREE.MeshBasicMaterial({ color: '#efe2cc', alphaMap: fade, transparent: true, opacity: 0.1, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 6), mat);
    mesh.position.set(0, -3 + i * 1.5, z);
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  });
  let t = 0;
  return {
    update(dt) {
      t += dt;
      planes.forEach((m, i) => { m.position.x = Math.sin(t * 0.1 + i * 2) * 3; });
    },
  };
}
