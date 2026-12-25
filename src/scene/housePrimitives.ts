import * as THREE from 'three';
import { TOWN_CONFIG } from '../config/townConfig';

export const amberWindowMat = new THREE.MeshStandardMaterial({
  color: TOWN_CONFIG.palette.amberWarm,
  emissive: TOWN_CONFIG.palette.amberWindow,
  emissiveIntensity: 1.05,
  roughness: 0.25,
});

export const snowMat = new THREE.MeshStandardMaterial({
  color: TOWN_CONFIG.palette.snowBase,
  roughness: 0.88,
  metalness: 0.02,
});

export const plinthMat = new THREE.MeshStandardMaterial({
  color: '#8EA2B6',
  roughness: 0.88,
});

export const iceMat = new THREE.MeshStandardMaterial({
  color: '#CFF2FA',
  emissive: '#6ED3D8',
  emissiveIntensity: 0.14,
  transparent: true,
  opacity: 0.72,
  roughness: 0.12,
  metalness: 0.15,
});

export function createMullionedWindow(
  w: number,
  h: number,
  frameColor = '#4A3528',
  cols = 2,
  rows = 2,
  paneMat: THREE.Material = amberWindowMat
): THREE.Group {
  const g = new THREE.Group();
  const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.045), paneMat);
  const fMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.75 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.035, 0.07), fMat);
  top.position.y = h / 2 + 0.01;
  const bot = top.clone();
  bot.position.y = -h / 2 - 0.01;
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.035, h + 0.04, 0.07), fMat);
  left.position.x = -w / 2 - 0.01;
  const right = left.clone();
  right.position.x = w / 2 + 0.01;
  g.add(pane, top, bot, left, right);

  for (let c = 1; c < cols; c++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.018, h, 0.062), fMat);
    bar.position.x = -w / 2 + (w * c) / cols;
    g.add(bar);
  }
  for (let r = 1; r < rows; r++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.018, 0.062), fMat);
    bar.position.y = -h / 2 + (h * r) / rows;
    g.add(bar);
  }
  return g;
}

export function createLantern(color = '#C94446', scale = 1): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 12, 10),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.85, roughness: 0.35 })
  );
  body.scale.set(1, 0.85, 1);
  const goldMat = new THREE.MeshStandardMaterial({ color: '#F6D07A', roughness: 0.35, metalness: 0.5 });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.03, 10), goldMat);
  cap.position.y = 0.08;
  const bot = cap.clone();
  bot.position.y = -0.08;
  const tassel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.02, 0.09, 6),
    new THREE.MeshStandardMaterial({ color: '#B53038' })
  );
  tassel.position.y = -0.14;
  g.add(body, cap, bot, tassel);
  g.scale.setScalar(scale);
  return g;
}

export function createChimney(x: number, y: number, z: number, color = '#7C4B42', h = 0.88): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const stack = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, h, 0.28),
    new THREE.MeshStandardMaterial({ color, roughness: 0.88 })
  );
  stack.position.y = h / 2 - 0.15;
  const rim = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.08, 0.36),
    new THREE.MeshStandardMaterial({ color: '#5E3832', roughness: 0.8 })
  );
  rim.position.y = h - 0.14;
  const snowCap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.38), snowMat);
  snowCap.position.y = h - 0.07;
  g.add(stack, rim, snowCap);
  return g;
}

export function createIcicles(width: number, z: number, y: number, count = 6): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const x = -width / 2 + (i / (count - 1)) * width;
    const len = 0.12 + (i % 3) * 0.06;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.024, len, 6), iceMat);
    cone.rotation.x = Math.PI;
    cone.position.set(x, y - len / 2, z);
    g.add(cone);
  }
  return g;
}

export function addRoofSnow(
  list: THREE.Object3D[],
  mesh: THREE.Object3D,
  parent: THREE.Object3D
) {
  mesh.userData = { ...mesh.userData, isRoofSnow: true, baseScale: mesh.scale.clone() };
  parent.add(mesh);
  list.push(mesh);
}
