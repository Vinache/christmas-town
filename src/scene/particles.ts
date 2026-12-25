import * as THREE from 'three';
import { TOWN_CONFIG } from '../config/townConfig';

export function createSoftGlowTexture(
  innerColor = 'rgba(255, 248, 238, 1)',
  midColor = 'rgba(246, 208, 122, 0.4)',
  outerColor = 'rgba(246, 208, 122, 0)'
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.28, midColor);
  g.addColorStop(1, outerColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createStarSpriteTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  const halo = ctx.createRadialGradient(c, c, 0, c, c, c);
  halo.addColorStop(0, 'rgba(255, 248, 238, 0.95)');
  halo.addColorStop(0.14, 'rgba(252, 233, 184, 0.65)');
  halo.addColorStop(0.4, 'rgba(245, 163, 190, 0.16)');
  halo.addColorStop(1, 'rgba(245, 163, 190, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(c, c);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    const len = i % 2 === 0 ? c * 0.88 : c * 0.48;
    const width = i % 2 === 0 ? 5.5 : 3;
    const rg = ctx.createLinearGradient(0, 0, 0, -len);
    rg.addColorStop(0, 'rgba(255, 248, 238, 0.92)');
    rg.addColorStop(0.5, 'rgba(246, 208, 122, 0.45)');
    rg.addColorStop(1, 'rgba(246, 208, 122, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(-width, 0);
    ctx.lineTo(0, -len);
    ctx.lineTo(width, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Gentle multi-depth snowfall
export class SnowSystem {
  readonly points: THREE.Points;
  private positions: Float32Array;
  private speeds: Float32Array;
  private drifts: Float32Array;
  private count: number;
  private bounds = 24;

  constructor(count = 680) {
    this.count = count;
    this.positions = new Float32Array(count * 3);
    this.speeds = new Float32Array(count);
    this.drifts = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      this.positions[i * 3] = (Math.random() - 0.5) * this.bounds * 2;
      this.positions[i * 3 + 1] = Math.random() * 18;
      this.positions[i * 3 + 2] = (Math.random() - 0.5) * this.bounds * 2;
      this.speeds[i] = 0.55 + Math.random() * 0.85;
      this.drifts[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));

    const tex = createSoftGlowTexture(
      'rgba(242, 247, 252, 0.95)',
      'rgba(221, 233, 245, 0.42)',
      'rgba(221, 233, 245, 0)'
    );
    const mat = new THREE.PointsMaterial({
      size: 0.24,
      map: tex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    this.points = new THREE.Points(geo, mat);
  }

  update(dt: number, elapsed: number) {
    const pos = this.positions;
    for (let i = 0; i < this.count; i++) {
      const ix = i * 3;
      pos[ix + 1] -= this.speeds[i] * dt;
      pos[ix] += Math.sin(elapsed * 0.45 + this.drifts[i]) * 0.22 * dt;
      pos[ix + 2] += Math.cos(elapsed * 0.35 + this.drifts[i]) * 0.16 * dt;
      if (pos[ix + 1] < 0) {
        pos[ix + 1] = 17 + Math.random() * 2;
        pos[ix] = (Math.random() - 0.5) * this.bounds * 2;
        pos[ix + 2] = (Math.random() - 0.5) * this.bounds * 2;
      }
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}

// Restrained arcing firework filaments inspired by the reference plan
interface FilamentParticle {
  origin: THREE.Vector3;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  life: number;
  color: THREE.Color;
  isWhiteTip: boolean;
}

const FIREWORK_PALETTE = [
  new THREE.Color(TOWN_CONFIG.palette.iceCyan),
  new THREE.Color(TOWN_CONFIG.palette.pearlPink),
  new THREE.Color(TOWN_CONFIG.palette.champagneGold),
  new THREE.Color(TOWN_CONFIG.palette.pearlWhite),
];

function pickFireworkColor(): { color: THREE.Color; isWhiteTip: boolean } {
  const r = Math.random();
  if (r < 0.4) return { color: FIREWORK_PALETTE[0], isWhiteTip: false };
  if (r < 0.7) return { color: FIREWORK_PALETTE[1], isWhiteTip: false };
  if (r < 0.94) return { color: FIREWORK_PALETTE[2], isWhiteTip: false };
  return { color: FIREWORK_PALETTE[3], isWhiteTip: true };
}

export class FireworkFilamentSystem {
  readonly group = new THREE.Group();
  private filaments: FilamentParticle[] = [];
  private lineMesh: THREE.LineSegments;
  private maxSegments = 520;
  private posAttr: THREE.BufferAttribute;
  private colAttr: THREE.BufferAttribute;
  private tipPoints: THREE.Points;
  private tipPosAttr: THREE.BufferAttribute;
  private tipColAttr: THREE.BufferAttribute;
  private spawnTimer = 1.6;

  constructor() {
    const lineGeo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(new Float32Array(this.maxSegments * 2 * 3), 3);
    this.colAttr = new THREE.BufferAttribute(new Float32Array(this.maxSegments * 2 * 3), 3);
    lineGeo.setAttribute('position', this.posAttr);
    lineGeo.setAttribute('color', this.colAttr);
    lineGeo.setDrawRange(0, 0);

    const lineMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.lineMesh = new THREE.LineSegments(lineGeo, lineMat);
    this.lineMesh.frustumCulled = false;

    const tipGeo = new THREE.BufferGeometry();
    this.tipPosAttr = new THREE.BufferAttribute(new Float32Array(this.maxSegments * 3), 3);
    this.tipColAttr = new THREE.BufferAttribute(new Float32Array(this.maxSegments * 3), 3);
    tipGeo.setAttribute('position', this.tipPosAttr);
    tipGeo.setAttribute('color', this.tipColAttr);
    tipGeo.setDrawRange(0, 0);

    const tipTex = createSoftGlowTexture(
      'rgba(255,255,255,0.9)',
      'rgba(255,248,238,0.35)',
      'rgba(255,248,238,0)'
    );
    const tipMat = new THREE.PointsMaterial({
      size: 0.22,
      map: tipTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.tipPoints = new THREE.Points(tipGeo, tipMat);
    this.tipPoints.frustumCulled = false;

    this.group.add(this.lineMesh, this.tipPoints);
  }

  spawnCluster(center: THREE.Vector3, count = 26, speedScale = 1.0) {
    const baseChoice = pickFireworkColor();
    // Main bloom + 2 smaller companion blooms (restrained density so never overexposed)
    const blooms = [
      { offset: new THREE.Vector3(0, 0, 0), rays: Math.round(count * 0.56), scale: 1.0 },
      {
        offset: new THREE.Vector3((Math.random() - 0.5) * 1.1, 0.35, (Math.random() - 0.5) * 1.1),
        rays: Math.round(count * 0.24),
        scale: 0.65,
      },
      {
        offset: new THREE.Vector3((Math.random() - 0.5) * 1.1, -0.25, (Math.random() - 0.5) * 1.1),
        rays: Math.round(count * 0.2),
        scale: 0.6,
      },
    ];

    for (const b of blooms) {
      const origin = center.clone().add(b.offset);
      for (let i = 0; i < b.rays; i++) {
        if (this.filaments.length >= this.maxSegments) break;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = (0.7 + Math.random() * 0.9) * b.scale * speedScale;
        const vel = new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed * 0.72 + 0.35,
          Math.sin(phi) * Math.sin(theta) * speed
        );
        const isWhiteTip = Math.random() < 0.18;
        const color = isWhiteTip
          ? baseChoice.color.clone().lerp(FIREWORK_PALETTE[3], 0.35)
          : baseChoice.color.clone();
        this.filaments.push({
          origin: origin.clone(),
          pos: origin.clone(),
          vel,
          age: 0,
          life: 1.55 + Math.random() * 0.9,
          color,
          isWhiteTip,
        });
      }
    }
  }

  update(dt: number, intervalSec: number, treeHeight: number) {
    if (intervalSec > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = intervalSec * (0.78 + Math.random() * 0.44);
        const angle = Math.random() * Math.PI * 2;
        const r = 1.6 + Math.random() * 1.9;
        const y = treeHeight * (0.48 + Math.random() * 0.42);
        this.spawnCluster(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r), 24, 0.95);
      }
    }

    const posArr = this.posAttr.array as Float32Array;
    const colArr = this.colAttr.array as Float32Array;
    const tipPosArr = this.tipPosAttr.array as Float32Array;
    const tipColArr = this.tipColAttr.array as Float32Array;

    let count = 0;
    const alive: FilamentParticle[] = [];

    for (const f of this.filaments) {
      f.age += dt;
      if (f.age >= f.life) continue;
      // Air drag & gentle gravity
      const drag = Math.exp(-1.15 * dt);
      f.vel.multiplyScalar(drag);
      f.vel.y -= 0.72 * dt;
      f.pos.addScaledVector(f.vel, dt);

      const t = f.age / f.life;
      // Smooth fade-in over first 0.4s (prevents center glare), then soft decay
      const fadeIn = Math.min(1, 0.14 + (f.age / 0.42) * 0.86);
      const fadeOut = Math.pow(1 - t, 1.35);
      const intensity = fadeIn * fadeOut * 0.88;

      const tail = f.pos.clone().addScaledVector(f.vel, -0.45);
      const baseIdx = count * 6;
      // Tail dimmer (~8%) so filaments dissolve naturally
      posArr[baseIdx] = tail.x;
      posArr[baseIdx + 1] = tail.y;
      posArr[baseIdx + 2] = tail.z;
      colArr[baseIdx] = f.color.r * intensity * 0.14;
      colArr[baseIdx + 1] = f.color.g * intensity * 0.14;
      colArr[baseIdx + 2] = f.color.b * intensity * 0.14;

      // Head glowing cleanly
      posArr[baseIdx + 3] = f.pos.x;
      posArr[baseIdx + 4] = f.pos.y;
      posArr[baseIdx + 5] = f.pos.z;
      colArr[baseIdx + 3] = f.color.r * intensity;
      colArr[baseIdx + 4] = f.color.g * intensity;
      colArr[baseIdx + 5] = f.color.b * intensity;

      const tIdx = count * 3;
      tipPosArr[tIdx] = f.pos.x;
      tipPosArr[tIdx + 1] = f.pos.y;
      tipPosArr[tIdx + 2] = f.pos.z;
      const tipBright = f.isWhiteTip ? intensity * 0.65 : intensity * 0.48;
      tipColArr[tIdx] = f.color.r * tipBright;
      tipColArr[tIdx + 1] = f.color.g * tipBright;
      tipColArr[tIdx + 2] = f.color.b * tipBright;

      alive.push(f);
      count++;
    }

    this.filaments = alive;
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
    this.tipPosAttr.needsUpdate = true;
    this.tipColAttr.needsUpdate = true;
    this.lineMesh.geometry.setDrawRange(0, count * 2);
    this.tipPoints.geometry.setDrawRange(0, count);
  }
}

// Expanding champagne-gold reunion wave along snow plaza
export class LightWaveEffect {
  readonly mesh: THREE.Mesh;
  private active = false;
  private age = 0;
  private duration = 2.6;

  constructor() {
    const geo = new THREE.RingGeometry(0.85, 1.05, 64);
    const mat = new THREE.MeshBasicMaterial({
      color: TOWN_CONFIG.palette.champagneGold,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.y = 0.08;
  }

  trigger() {
    this.active = true;
    this.age = 0;
  }

  update(dt: number) {
    if (!this.active) return;
    this.age += dt;
    const t = this.age / this.duration;
    if (t >= 1) {
      this.active = false;
      (this.mesh.material as THREE.MeshBasicMaterial).opacity = 0;
      return;
    }
    const scale = 1 + t * 13;
    this.mesh.scale.set(scale, scale, 1);
    (this.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.55;
  }
}
