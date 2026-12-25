import * as THREE from 'three';
import { getBoxStyleMeta, getTreeStage } from '../config/townConfig';
import type { GalaxyPhotoItem, GiftBox, OrnamentType, Resident, TreeMessage } from '../types/town';

const TAU = Math.PI * 2;
const TURNS = 4.85;
const BOTTOM = 0.35;

// Deterministic PRNG inspired by zwxll/galaxy-christmas-tree
class RNG {
  private s: number;
  constructor(seed = 2026) {
    this.s = seed | 0 || 1;
  }
  rand(): number {
    let x = this.s;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.s = x;
    return (x >>> 0) / 4294967296;
  }
  between(a: number, b: number) {
    return a + (b - a) * this.rand();
  }
  int(n: number) {
    return Math.floor(this.rand() * n);
  }
  normal(mean = 0, std = 1) {
    const u1 = Math.max(1e-7, this.rand());
    const u2 = this.rand();
    return mean + std * Math.sqrt(-2 * Math.log(u1)) * Math.cos(TAU * u2);
  }
  pick<T>(arr: T[], weights?: number[]): T {
    if (!weights) return arr[this.int(arr.length)];
    let r = this.rand();
    for (let i = 0; i < arr.length; i++) {
      r -= weights[i];
      if (r <= 0) return arr[i];
    }
    return arr[arr.length - 1];
  }
}

function helixPoint(t: number, height: number, baseR: number, shift = 0): [number, number, number] {
  const rem = Math.max(0, 1 - t);
  const r = baseR * Math.pow(rem, 0.9);
  const angle = TAU * TURNS * t + 0.35 + shift;
  const y = BOTTOM + (height - BOTTOM) * t;
  return [r, angle, y];
}

function ribbonWidth(t: number, height: number): number {
  const rem = Math.max(0, 1 - t);
  const wave = 0.21 + 0.065 * Math.pow(Math.sin(t * TAU * 2.4 + 0.6), 2);
  return Math.min(wave * Math.sqrt(rem), (0.5 * (height - BOTTOM)) * rem);
}

// ============================================================
// 10 Sculpted Multi-Part 3D Ornaments (used on tree + preview)
// ============================================================
export function createOrnamentMesh(type: OrnamentType, isLocked = false): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#F6D07A',
    emissive: '#F6D07A',
    emissiveIntensity: 0.28,
    roughness: 0.26,
    metalness: 0.78,
  });

  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.013, 8, 14), goldMat);
  loop.position.y = 0.25;
  g.add(loop);

  if (isLocked) {
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 20, 20),
      new THREE.MeshStandardMaterial({
        color: '#A9C8DC',
        emissive: '#6ED3D8',
        emissiveIntensity: 0.58,
        roughness: 0.22,
        metalness: 0.35,
        transparent: true,
        opacity: 0.85,
      })
    );
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.178, 0.018, 8, 22), goldMat);
    band.rotation.x = Math.PI / 2;
    g.add(orb, band);
    return g;
  }

  if (type === 'snow_globe') {
    const glass = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 22, 22),
      new THREE.MeshStandardMaterial({
        color: '#C2F6FA',
        emissive: '#6ED3D8',
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.52,
        roughness: 0.1,
        metalness: 0.15,
      })
    );
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.145, 0.095, 18), goldMat);
    base.position.y = -0.155;
    const tree = new THREE.Mesh(
      new THREE.ConeGeometry(0.068, 0.16, 10),
      new THREE.MeshStandardMaterial({ color: '#2E6B5E', roughness: 0.78 })
    );
    tree.position.y = -0.025;
    const snow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.098, 0.098, 0.025, 14),
      new THREE.MeshStandardMaterial({ color: '#F2F7FC', roughness: 0.9 })
    );
    snow.position.y = -0.095;
    const topDot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), new THREE.MeshBasicMaterial({ color: '#FFF8EE' }));
    topDot.position.set(0.05, 0.07, 0.04);
    g.add(glass, base, tree, snow, topDot);
  } else if (type === 'gingerbread') {
    const cookieMat = new THREE.MeshStandardMaterial({ color: '#C5834B', roughness: 0.75 });
    const icingMat = new THREE.MeshStandardMaterial({ color: '#FFF8EE', roughness: 0.4 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 14), cookieMat);
    head.scale.set(1, 1, 0.52);
    head.position.y = 0.095;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.17, 14), cookieMat);
    body.scale.set(1, 1, 0.55);
    body.position.y = -0.06;
    const arms = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.34, 10), cookieMat);
    arms.rotation.z = Math.PI / 2;
    arms.position.y = -0.01;
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.14, 10), cookieMat);
    legL.position.set(-0.055, -0.18, 0);
    const legR = legL.clone();
    legR.position.x = 0.055;
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.045), new THREE.MeshStandardMaterial({ color: '#C44545' }));
    bow.position.set(0, 0.005, 0.045);
    [-0.035, 0.035].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), icingMat);
      eye.position.set(ex, 0.11, 0.052);
      g.add(eye);
    });
    [-0.055, -0.11].forEach((by) => {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), icingMat);
      btn.position.set(0, by, 0.052);
      g.add(btn);
    });
    g.add(head, body, arms, legL, legR, bow);
  } else if (type === 'vintage_ticket') {
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.028), new THREE.MeshStandardMaterial({ color: '#F3DFB2', roughness: 0.62 }));
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.346, 0.05, 0.034), new THREE.MeshStandardMaterial({ color: '#A83846', roughness: 0.5 }));
    stripe.position.y = 0.042;
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.016, 0.034), goldMat);
    line.position.y = -0.04;
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.038, 12), new THREE.MeshStandardMaterial({ color: '#C94446' }));
    seal.rotation.x = Math.PI / 2;
    seal.position.set(0.11, -0.04, 0);
    g.add(paper, stripe, line, seal);
    loop.position.y = 0.14;
  } else if (type === 'star_wish') {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 === 0 ? 0.21 : 0.088;
      const x = Math.cos(a) * r;
      const y = -Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const starGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.055, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 });
    starGeo.center();
    const starMesh = new THREE.Mesh(starGeo, goldMat);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 12), new THREE.MeshBasicMaterial({ color: '#FFF8EE' }));
    g.add(starMesh, core);
  } else if (type === 'mini_polaroid') {
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.31, 0.028), new THREE.MeshStandardMaterial({ color: '#FAF3E4', roughness: 0.68 }));
    const photo = new THREE.Mesh(
      new THREE.BoxGeometry(0.195, 0.185, 0.034),
      new THREE.MeshStandardMaterial({ color: '#F5A3BE', emissive: '#A54E70', emissiveIntensity: 0.32, roughness: 0.4 })
    );
    photo.position.y = 0.038;
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.058, 0.048), goldMat);
    clip.position.y = 0.17;
    g.add(card, photo, clip);
    loop.position.y = 0.22;
  } else if (type === 'christmas_bell') {
    const bellGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.01, 0.16),
        new THREE.Vector2(0.08, 0.13),
        new THREE.Vector2(0.12, 0.02),
        new THREE.Vector2(0.19, -0.14),
        new THREE.Vector2(0.17, -0.16),
      ],
      20
    );
    const bell = new THREE.Mesh(bellGeo, goldMat);
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), new THREE.MeshStandardMaterial({ color: '#B57B2C', metalness: 0.85 }));
    clapper.position.y = -0.16;
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.06), new THREE.MeshStandardMaterial({ color: '#C43E46', roughness: 0.5 }));
    bow.position.set(0, 0.16, 0.04);
    g.add(bell, clapper, bow);
  } else if (type === 'candy_cane') {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.02, -0.22, 0),
      new THREE.Vector3(-0.02, 0.1, 0),
      new THREE.Vector3(0.02, 0.2, 0),
      new THREE.Vector3(0.12, 0.18, 0),
      new THREE.Vector3(0.13, 0.09, 0),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.038, 10, false), new THREE.MeshStandardMaterial({ color: '#FFF8EE', roughness: 0.3 }));
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#D43F4A', roughness: 0.35 });
    for (let i = 0; i < 6; i++) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.011, 6, 12), stripeMat);
      band.position.set(-0.02, -0.18 + i * 0.055, 0);
      band.rotation.x = Math.PI / 2 + 0.35;
      g.add(band);
    }
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.05), new THREE.MeshStandardMaterial({ color: '#2E6B5E' }));
    bow.position.set(-0.02, 0.02, 0.04);
    g.add(tube, bow);
  } else if (type === 'crystal_snowflake') {
    const iceMat = new THREE.MeshStandardMaterial({
      color: '#C8F6FF',
      emissive: '#6ED3D8',
      emissiveIntensity: 0.55,
      roughness: 0.12,
      metalness: 0.45,
    });
    for (let i = 0; i < 6; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 3;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.42, 0.028), iceMat);
      const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.024), iceMat);
      t1.position.set(0.042, 0.11, 0);
      t1.rotation.z = -0.8;
      const t2 = t1.clone();
      t2.position.x = -0.042;
      t2.rotation.z = 0.8;
      arm.add(spoke, t1, t2);
      g.add(arm);
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
    g.add(gem);
  } else if (type === 'mini_gift_box') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.22, 0.24),
      new THREE.MeshStandardMaterial({ color: '#A83846', roughness: 0.45 })
    );
    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(0.256, 0.232, 0.05), goldMat);
    const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.232, 0.256), goldMat);
    const bowL = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.016, 8, 12), goldMat);
    bowL.position.set(-0.045, 0.14, 0);
    bowL.rotation.z = 0.5;
    const bowR = bowL.clone();
    bowR.position.x = 0.045;
    bowR.rotation.z = -0.5;
    g.add(box, rib1, rib2, bowL, bowR);
    loop.position.y = 0.22;
  } else {
    // warm_lantern
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.088, 0.2, 6),
      new THREE.MeshStandardMaterial({ color: '#FFE0A3', emissive: '#FFB85C', emissiveIntensity: 0.95, roughness: 0.25 })
    );
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.09, 6), new THREE.MeshStandardMaterial({ color: '#2C3440', roughness: 0.55 }));
    cap.position.y = 0.145;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.05, 6), new THREE.MeshStandardMaterial({ color: '#2C3440' }));
    base.position.y = -0.125;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.22, 0.016), new THREE.MeshStandardMaterial({ color: '#2C3440' }));
      bar.position.set(Math.cos(a) * 0.095, 0, Math.sin(a) * 0.095);
      g.add(bar);
    }
    g.add(body, cap, base);
  }

  return g;
}

// ============================================================
// GLSL Shaders adapted from zwxll/galaxy-christmas-tree
// ============================================================
const TREE_VS = /* glsl */ `
uniform float u_time;
uniform float u_pixelScale;
uniform float u_scatter;
uniform float u_pulseAge;
uniform float u_pulseStrength;
uniform vec3 u_pulseOrigin;

attribute vec3 aScatterPos;
attribute vec3 aColor;
attribute float aSize;
attribute float aPhase;
attribute float aKind;
attribute float aSpeed;

varying vec3 vColor;
varying float vPhase;
varying float vKind;
varying float vRipple;

vec2 rot2(vec2 v, float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c) * v;
}

void main() {
  vec3 pTree = position;
  if (aKind > 0.5 && aKind < 4.5) {
    // Gentle spiral tree rotation
    pTree.xz = rot2(pTree.xz, u_time * 0.075);
    pTree.xz += 0.012 * vec2(sin(u_time * 1.1 + aPhase), cos(u_time * 1.0 + aPhase));
  } else if (aKind < 0.5) {
    // Concentric galaxy base rings slowly rotate
    pTree.xz = rot2(pTree.xz, u_time * 0.022);
  }

  float morph = smoothstep(0.0, 1.0, u_scatter);
  vec3 p = pTree;
  if (morph > 0.001) {
    vec3 ps = aScatterPos;
    ps.xz = rot2(ps.xz, u_time * 0.04 + aSpeed * 0.03);
    ps.y += 0.16 * sin(u_time * 0.8 + aPhase);
    p = mix(pTree, ps, morph);
    float swirl = sin(morph * 3.14159265) * 1.4;
    p.xz = rot2(p.xz, swirl * clamp(length(p.xz) * 0.16, 0.15, 1.4));
  }

  vRipple = 0.0;
  if (u_pulseStrength > 0.001) {
    vec3 diff = p - u_pulseOrigin;
    float dist = length(diff);
    float band = exp(-pow((dist - u_pulseAge * 9.5) * 0.85, 2.0));
    float wave = band * exp(-u_pulseAge * 1.4) * u_pulseStrength;
    if (dist > 0.001) p += (diff / dist) * wave * 0.28;
    vRipple += wave * 1.6;
  }

  // Luminous traveling comet boost along spiral ribbon particles
  if (aKind > 0.5 && aKind < 2.5 && morph < 0.85) {
    float hNorm = clamp((pTree.y - 0.35) / 7.5, 0.0, 1.0);
    float c1 = fract(u_time * 0.16);
    float c2 = fract(u_time * 0.16 + 0.5);
    float d1 = hNorm - c1; if (d1 > 0.5) d1 -= 1.0; else if (d1 < -0.5) d1 += 1.0;
    float d2 = hNorm - c2; if (d2 > 0.5) d2 -= 1.0; else if (d2 < -0.5) d2 += 1.0;
    float comet = exp(-pow(d1 * (d1 > 0.0 ? 24.0 : 10.0), 2.0))
                + exp(-pow(d2 * (d2 > 0.0 ? 24.0 : 10.0), 2.0)) * 0.65;
    vRipple += comet * (1.0 - morph) * 0.85;
  }

  vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPos;
  float dist = max(-mvPos.z, 0.5);
  float sz = aSize * u_pixelScale / dist;
  if (vRipple > 0.01) sz *= 1.0 + min(0.6, vRipple * 0.28);
  gl_PointSize = clamp(sz, 1.5, aKind > 3.5 ? 28.0 : 14.0);

  vColor = aColor;
  vPhase = aPhase;
  vKind = aKind;
}
`;

const TREE_FS = /* glsl */ `
uniform float u_time;

varying vec3 vColor;
varying float vPhase;
varying float vKind;
varying float vRipple;

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float rr = dot(p, p);
  if (rr > 1.0) discard;

  float pulse = 0.82 + 0.18 * sin(u_time * 2.2 + vPhase * 5.0);
  float glow = 0.0;

  if (vKind > 3.5) {
    // 4-point cross-ray twinkling starburst
    float crossRay = exp(-abs(p.x) * 20.0) * exp(-abs(p.y) * 2.4)
                   + exp(-abs(p.y) * 20.0) * exp(-abs(p.x) * 2.4);
    glow = 0.95 * exp(-rr * 18.0) + 0.34 * crossRay;
    pulse = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(u_time * 1.9 + vPhase), 4.0);
  } else if (vKind > 2.5) {
    // Pearlescent bauble halo
    glow = 0.95 * exp(-rr * 7.5) + 0.14 * exp(-rr * 2.4);
  } else {
    glow = 0.88 * exp(-rr * 12.0) + 0.06 * exp(-rr * 2.8);
  }

  vec3 col = vColor * glow * pulse;
  if (vRipple > 0.01) {
    col += (vec3(1.0, 0.94, 0.8) * 0.25 + vColor * 0.6) * glow * vRipple;
  }
  gl_FragColor = vec4(col, clamp(glow * pulse, 0.0, 1.0));
}
`;

const RIBBON_VS = /* glsl */ `
uniform float u_time;
attribute float aEdge;
attribute float aProgress;
varying float vEdge;
varying float vProgress;

void main() {
  vec3 p = position;
  float a = u_time * 0.075;
  float c = cos(a);
  float s = sin(a);
  p.xz = mat2(c, -s, s, c) * p.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  vEdge = aEdge;
  vProgress = aProgress;
}
`;

const RIBBON_FS = /* glsl */ `
uniform float u_time;
uniform float u_scatter;
uniform vec3 u_color;
varying float vEdge;
varying float vProgress;

void main() {
  float fadeScatter = 1.0 - smoothstep(0.0, 0.48, u_scatter);
  if (fadeScatter <= 0.001) discard;
  float center = pow(max(0.0, 1.0 - abs(vEdge)), 0.78);
  float shimmer = 0.82 + 0.18 * sin(vProgress * 180.0 - u_time * 1.8);
  float env = smoothstep(0.0, 0.03, vProgress) * (1.0 - smoothstep(0.95, 1.0, vProgress));

  float c1 = fract(u_time * 0.16);
  float c2 = fract(u_time * 0.16 + 0.5);
  float d1 = vProgress - c1; if (d1 > 0.5) d1 -= 1.0; else if (d1 < -0.5) d1 += 1.0;
  float d2 = vProgress - c2; if (d2 > 0.5) d2 -= 1.0; else if (d2 < -0.5) d2 += 1.0;
  float comet = exp(-pow(d1 * 20.0, 2.0)) + exp(-pow(d2 * 20.0, 2.0)) * 0.7;

  float alpha = (0.28 + comet * 0.48) * center * shimmer * env * fadeScatter;
  vec3 col = u_color * alpha + vec3(1.0, 0.96, 0.88) * comet * center * 0.35 * fadeScatter;
  gl_FragColor = vec4(col, alpha);
}
`;

const STAR_VS = /* glsl */ `
uniform float u_pixelScale;
uniform float u_scatter;
uniform float u_scale;

void main() {
  vec3 p = mix(position, vec3(0.0, 4.6, 0.0), smoothstep(0.0, 1.0, u_scatter));
  vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPos;
  gl_PointSize = clamp(u_pixelScale * 1.85 * u_scale / max(-mvPos.z, 0.5), 18.0, 180.0);
}
`;

const STAR_FS = /* glsl */ `
uniform float u_time;

float star5_sdf(vec2 p) {
  const vec2 v0 = vec2(0.0, 1.0);
  const vec2 v1 = vec2(0.27, 0.37);
  const vec2 v2 = vec2(0.95, 0.31);
  const vec2 v3 = vec2(0.44, -0.14);
  const vec2 v4 = vec2(0.59, -0.81);
  const vec2 v5 = vec2(0.0, -0.46);
  const vec2 v6 = vec2(-0.59, -0.81);
  const vec2 v7 = vec2(-0.44, -0.14);
  const vec2 v8 = vec2(-0.95, 0.31);
  const vec2 v9 = vec2(-0.27, 0.37);
  vec2 verts[10];
  verts[0]=v0; verts[1]=v1; verts[2]=v2; verts[3]=v3; verts[4]=v4;
  verts[5]=v5; verts[6]=v6; verts[7]=v7; verts[8]=v8; verts[9]=v9;
  p /= 0.62;
  float d2 = 100.0;
  bool inside = false;
  for (int i = 0; i < 10; i++) {
    vec2 a = verts[i];
    vec2 b = (i == 9) ? verts[0] : verts[i + 1];
    vec2 e = b - a;
    vec2 w = p - a;
    vec2 nearest = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
    d2 = min(d2, dot(nearest, nearest));
    if ((a.y > p.y) != (b.y > p.y)) {
      float cx = a.x + (p.y - a.y) * (b.x - a.x) / (b.y - a.y);
      if (p.x < cx) inside = !inside;
    }
  }
  return 0.62 * sqrt(d2) * (inside ? -1.0 : 1.0);
}

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  vec2 p = vec2(uv.x, -uv.y) * 1.9;
  float sd = star5_sdf(p);
  float cov = 1.0 - smoothstep(-0.02, 0.04, sd);
  float r = length(p);
  float ang = atan(p.y, p.x);
  float rays1 = pow(abs(cos((ang - u_time * 0.14) * 2.0)), 16.0) * exp(-r * 1.5);
  float rays2 = pow(abs(cos((ang + u_time * 0.09 + 0.785) * 2.0)), 24.0) * exp(-r * 2.0) * 0.6;
  float flare = exp(-abs(p.y) * 18.0) * exp(-abs(p.x) * 1.3) * 0.45;
  float halo = exp(-max(sd, 0.0) * 4.5) * 0.45;
  vec3 gold = vec3(1.0, 0.9, 0.66);
  vec3 core = vec3(1.0, 0.98, 0.94);
  vec3 col = mix(gold, core, exp(-dot(p, p) * 4.5)) * cov + gold * (halo + rays1 * 0.5 + rays2 * 0.4) + core * flare;
  float alpha = clamp(cov + halo + rays1 * 0.45 + flare * 0.5, 0.0, 1.0);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col * (0.94 + 0.06 * sin(u_time * 2.2)), alpha);
}
`;

export interface ChristmasTreeHandle {
  group: THREE.Group;
  hitMeshes: THREE.Object3D[];
  ornamentMeshes: Array<{ mesh: THREE.Object3D; message: TreeMessage }>;
  giftMeshes: Array<{ mesh: THREE.Object3D; gift: GiftBox }>;
  photoMeshes: THREE.Object3D[];
  photoFrames: THREE.Group[];
  photoGalleryGroup: THREE.Group;
  currentHeight: number;
  shake: () => void;
  setScatterTarget: (scatter: number) => void;
  setHiddenPhotoIndex: (idx: number | null) => void;
  triggerPulse: (origin?: THREE.Vector3) => void;
  spawnButterflies: (count?: number) => void;
  update: (dt: number, elapsed: number) => void;
}

interface Butterfly {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  age: number;
  life: number;
  angle: number;
  radius: number;
  speed: number;
  rise: number;
}

export function buildChristmasTree(
  residentCount: number,
  messages: TreeMessage[],
  gifts: GiftBox[],
  residents: Resident[] = [],
  galaxyPhotos: GalaxyPhotoItem[] = []
): ChristmasTreeHandle {
  const stage = getTreeStage(residentCount);
  const height = stage.height + 0.4;
  const baseRadius = stage.baseRadius + 0.12;
  const group = new THREE.Group();
  group.userData = { kind: 'tree' };

  const treeBody = new THREE.Group();
  group.add(treeBody);

  const hitMeshes: THREE.Object3D[] = [];
  const ornamentMeshes: Array<{ mesh: THREE.Object3D; message: TreeMessage }> = [];
  const giftMeshes: Array<{ mesh: THREE.Object3D; gift: GiftBox }> = [];

  // Invisible tapered hit cone for clean click/double-tap/long-press picking
  const hitCone = new THREE.Mesh(
    new THREE.ConeGeometry(baseRadius * 0.92, height, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitCone.position.y = height / 2 + 0.25;
  hitCone.userData = { kind: 'tree' };
  group.add(hitCone);
  hitMeshes.push(hitCone);

  // Subtle translucent inner evergreen core silhouette (helps tree read richly behind luminous particles)
  const coreCone = new THREE.Mesh(
    new THREE.ConeGeometry(baseRadius * 0.62, height * 0.88, 16),
    new THREE.MeshStandardMaterial({
      color: '#0D2630',
      emissive: '#113A4A',
      emissiveIntensity: 0.42,
      roughness: 0.9,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
  );
  coreCone.position.y = height * 0.48;
  treeBody.add(coreCone);

  // Particle density scales gracefully across the 5 growth stages
  const rng = new RNG(2026);
  const countScale = 0.28 + stage.stage * 0.18; // Stage 1 ~0.46 -> Stage 5 ~1.18
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const deviceFactor = isMobile ? 0.6 : 1.0;
  const n = (base: number) => Math.max(8, Math.round(base * countScale * deviceFactor));

  const positions: number[] = [];
  const scatterPositions: number[] = [];
  const colors: number[] = [];
  const sizes: number[] = [];
  const phases: number[] = [];
  const kinds: number[] = [];
  const speeds: number[] = [];

  const pal = [
    new THREE.Color('#8EDEE2'), // ice cyan-blue (primary galaxy tree hue)
    new THREE.Color('#D5F3FF'), // frost silver-blue
    new THREE.Color('#F6D07A'), // champagne gold
    new THREE.Color('#F5A3BE'), // pearl rose
    new THREE.Color('#FFF8EE'), // pure star white
  ];

  const addPt = (
    x: number,
    y: number,
    z: number,
    col: THREE.Color,
    gain: number,
    size: number,
    kind: number,
    speed = 0
  ) => {
    positions.push(x, y, z);
    const angle = Math.atan2(z, x) + rng.normal(0, 0.7) + y * 0.22;
    const baseR = kind === 0 ? rng.between(4.5, 9.5) : rng.between(3.0, 9.8);
    const phi = rng.between(-0.6, 0.7);
    scatterPositions.push(
      Math.cos(phi) * baseR * Math.cos(angle),
      3.8 + Math.sin(phi) * baseR * 0.55,
      Math.cos(phi) * baseR * Math.sin(angle)
    );
    colors.push(col.r * gain, col.g * gain, col.b * gain);
    sizes.push(size);
    phases.push(rng.between(0, TAU));
    kinds.push(kind);
    speeds.push(speed);
  };

  // 1. Galaxy Base Concentric Ripple Rings on the central stone plaza
  const rings = [1.5, 2.0, 2.55, 3.1, 3.55];
  for (let i = 0; i < n(4200); i++) {
    const rBase = rings[rng.int(rings.length)];
    const a = rng.between(0, TAU);
    const r = rBase + 0.05 * Math.sin(4 * a + rBase) + rng.normal(0, 0.06);
    const col = rng.pick([pal[0], pal[1], pal[2]], [0.52, 0.3, 0.18]);
    addPt(r * Math.cos(a), 0.11 + Math.abs(rng.normal(0, 0.02)), r * Math.sin(a), col, rng.between(0.42, 0.85), rng.between(0.45, 0.9), 0);
  }

  // 2. Main Helical Spiral Ribbon Particles (kind 1)
  for (let i = 0; i < n(9800); i++) {
    const t = Math.pow(rng.rand(), 0.72);
    const [r0, a0, y0] = helixPoint(t, height, baseRadius);
    const w = ribbonWidth(t, height);
    const across = rng.between(-1, 1);
    const r = r0 - across * w * 0.36 + rng.normal(0, 0.03 * Math.sqrt(1 - t));
    const y = y0 + across * w + rng.normal(0, 0.025);
    const col = rng.pick([pal[0], pal[1], pal[2], pal[3]], [0.46, 0.28, 0.16, 0.1]);
    addPt(r * Math.cos(a0), y, r * Math.sin(a0), col, rng.between(0.5, 1.0), rng.between(0.42, 0.88), 1);
  }

  // 3. Bright Spiral Edge Filaments (kind 2)
  for (let i = 0; i < n(3400); i++) {
    const t = Math.pow(rng.rand(), 0.78);
    const [r0, a0, y0] = helixPoint(t, height, baseRadius);
    const w = ribbonWidth(t, height);
    const across = rng.pick([-0.75, 0.0, 0.75]) + rng.normal(0, 0.08);
    const r = r0 - across * w * 0.36;
    const y = y0 + across * w;
    addPt(r * Math.cos(a0), y, r * Math.sin(a0), pal[2], rng.between(0.75, 1.15), rng.between(0.48, 0.92), 2);
  }

  // 4. Drooping Pine Tassel Cascades (kind 1)
  for (let i = 0; i < n(4600); i++) {
    const t = Math.pow(rng.rand(), 0.85) * 0.94;
    const [r0, a0, y0] = helixPoint(t, height, baseRadius);
    const drop = (0.2 + 0.32 * (1 - t)) * Math.pow(rng.rand(), 0.65);
    const r = r0 + drop * 0.2 + rng.normal(0, 0.08);
    const y = Math.max(0.2, y0 - drop + rng.normal(0, 0.06));
    const col = rng.pick([pal[0], pal[1]], [0.65, 0.35]);
    addPt(r * Math.cos(a0), y, r * Math.sin(a0), col, rng.between(0.35, 0.78), rng.between(0.36, 0.76), 1);
  }

  // 5. Inner Volumetric Galaxy Fill (kind 1)
  for (let i = 0; i < n(4400); i++) {
    const t = Math.pow(rng.rand(), 1.2) * 0.97;
    const [mr, , y] = helixPoint(t, height, baseRadius);
    const r = mr * Math.sqrt(rng.between(0.06, 0.98));
    const a = rng.between(0, TAU);
    const col = rng.pick([pal[0], pal[1], pal[3]], [0.5, 0.35, 0.15]);
    addPt(r * Math.cos(a), y, r * Math.sin(a), col, rng.between(0.32, 0.72), rng.between(0.38, 0.8), 1);
  }

  // 6. Luminous Pearlescent Bauble Orbs (kind 3)
  for (let i = 0; i < n(260); i++) {
    const t = Math.pow(rng.rand(), 1.35) * 0.92;
    const [mr, , y] = helixPoint(t, height, baseRadius);
    const r = mr * rng.between(0.45, 1.0);
    const a = rng.between(0, TAU);
    const col = rng.pick([pal[2], pal[3], pal[0], pal[4]], [0.34, 0.26, 0.24, 0.16]);
    addPt(r * Math.cos(a), y, r * Math.sin(a), col, 1.05, rng.between(1.3, 2.25), 3, rng.between(0.2, 0.9));
  }

  // 7. Cross-ray Twinkling Starbursts (kind 4)
  for (let i = 0; i < n(95); i++) {
    const t = Math.pow(rng.rand(), 1.15) * 0.94;
    const [mr, , y] = helixPoint(t, height, baseRadius);
    const r = mr * rng.between(0.65, 1.08);
    const a = rng.between(0, TAU);
    addPt(r * Math.cos(a), y, r * Math.sin(a), rng.pick([pal[4], pal[2]]), 1.2, rng.between(2.2, 3.6), 4, rng.between(0.4, 1.4));
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  pGeo.setAttribute('aScatterPos', new THREE.Float32BufferAttribute(scatterPositions, 3));
  pGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
  pGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  pGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
  pGeo.setAttribute('aKind', new THREE.Float32BufferAttribute(kinds, 1));
  pGeo.setAttribute('aSpeed', new THREE.Float32BufferAttribute(speeds, 1));

  const treeUniforms = {
    u_time: { value: 0 },
    u_pixelScale: { value: 240 },
    u_scatter: { value: 0 },
    u_pulseAge: { value: 10 },
    u_pulseStrength: { value: 0 },
    u_pulseOrigin: { value: new THREE.Vector3(0, height * 0.5, 0) },
  };
  const pMat = new THREE.ShaderMaterial({
    uniforms: treeUniforms,
    vertexShader: TREE_VS,
    fragmentShader: TREE_FS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const particlePoints = new THREE.Points(pGeo, pMat);
  particlePoints.frustumCulled = false;
  treeBody.add(particlePoints);

  // Dual Flowing Translucent Silk RibbonMeshes
  const ribPos: number[] = [];
  const ribEdge: number[] = [];
  const ribProg: number[] = [];
  const ribIdx: number[] = [];
  const samples = 260;
  for (let track = 0; track < 2; track++) {
    const offset = ribPos.length / 3;
    const shift = track * Math.PI;
    for (let i = 0; i < samples; i++) {
      const t = i / (samples - 1);
      const [r0, a0, y0] = helixPoint(t, height, baseRadius, shift);
      const w = ribbonWidth(t, height) * (track === 0 ? 1.0 : 0.68);
      for (const side of [-1, 1]) {
        const r = r0 - side * w * 0.34;
        const y = y0 + side * w;
        ribPos.push(r * Math.cos(a0), y, r * Math.sin(a0));
        ribEdge.push(side);
        ribProg.push(t);
      }
    }
    for (let i = 0; i < samples - 1; i++) {
      const b = offset + i * 2;
      ribIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const ribGeo = new THREE.BufferGeometry();
  ribGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribPos, 3));
  ribGeo.setAttribute('aEdge', new THREE.Float32BufferAttribute(ribEdge, 1));
  ribGeo.setAttribute('aProgress', new THREE.Float32BufferAttribute(ribProg, 1));
  ribGeo.setIndex(ribIdx);
  const ribUniforms = {
    u_time: { value: 0 },
    u_scatter: { value: 0 },
    u_color: { value: new THREE.Color('#B5ECFF') },
  };
  const ribMat = new THREE.ShaderMaterial({
    uniforms: ribUniforms,
    vertexShader: RIBBON_VS,
    fragmentShader: RIBBON_FS,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const ribbonMesh = new THREE.Mesh(ribGeo, ribMat);
  ribbonMesh.frustumCulled = false;
  treeBody.add(ribbonMesh);

  // SDF 5-Pointed Apex Starlight + 3 Delicate Spinning Gyroscope Orbital Rings
  const apexY = height + 0.14;
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, apexY, 0], 3));
  const starUniforms = {
    u_time: { value: 0 },
    u_pixelScale: { value: 240 },
    u_scatter: { value: 0 },
    u_scale: { value: stage.starScale * 0.62 },
  };
  const starPoints = new THREE.Points(
    starGeo,
    new THREE.ShaderMaterial({
      uniforms: starUniforms,
      vertexShader: STAR_VS,
      fragmentShader: STAR_FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  treeBody.add(starPoints);

  const orbitalGroup = new THREE.Group();
  orbitalGroup.position.set(0, apexY, 0);
  // Real gleaming 3D sculpted golden crystal star topper
  const topStarMat = new THREE.MeshStandardMaterial({
    color: '#FFE599',
    emissive: '#F6BA4A',
    emissiveIntensity: 0.95,
    metalness: 0.65,
    roughness: 0.2,
  });
  const topStar3D = new THREE.Group();
  const spikeV = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), topStarMat);
  spikeV.scale.set(0.65, 2.35, 0.45);
  const spikeH = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), topStarMat);
  spikeH.scale.set(2.2, 0.62, 0.45);
  const spikeD1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), topStarMat);
  spikeD1.scale.set(0.45, 1.55, 0.45);
  spikeD1.rotation.z = Math.PI / 4;
  const spikeD2 = spikeD1.clone();
  spikeD2.rotation.z = -Math.PI / 4;
  topStar3D.add(spikeV, spikeH, spikeD1, spikeD2);
  topStar3D.scale.setScalar(stage.starScale * 0.9);
  orbitalGroup.add(topStar3D);

  const orbitMat = new THREE.MeshBasicMaterial({
    color: '#AEEAF7',
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const orbRings: THREE.Mesh[] = [];
  [
    { rx: 0.45, ry: 0.2, rz: 0, s: 0.72 * stage.starScale },
    { rx: -0.5, ry: 0.8, rz: 0.35, s: 0.88 * stage.starScale },
    { rx: 1.15, ry: 0.1, rz: -0.45, s: 1.04 * stage.starScale },
  ].forEach((cfg) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(cfg.s, 0.012, 8, 48), orbitMat);
    ring.rotation.set(cfg.rx, cfg.ry, cfg.rz);
    orbitalGroup.add(ring);
    orbRings.push(ring);
  });
  treeBody.add(orbitalGroup);

  // Orbiting Resident & Memory Photo Planes — DOUBLE-SIDED & CLICKABLE in Galaxy Scatter mode!
  const photoGalleryGroup = new THREE.Group();
  const photoMats: THREE.MeshBasicMaterial[] = [];
  const photoMeshes: THREE.Object3D[] = [];
  const texLoader = new THREE.TextureLoader();

  const resolvedPhotos: GalaxyPhotoItem[] =
    galaxyPhotos.length > 0
      ? galaxyPhotos.slice(0, 36)
      : [
          ...residents
            .filter((r) => r.photoUrl)
            .map((r) => ({
              id: r.id,
              imageUrl: r.photoUrl!,
              title: r.nickname,
              caption: r.photoCaption || r.bioMessage,
              authorName: r.nickname,
              authorRealName: r.realName,
              city: r.checkinCity,
              date: '',
              sourceLabel: '居民拍立得',
            })),
        ].slice(0, 36);

  const photoFrames: THREE.Group[] = [];
  const useTwoPhotoTiers = resolvedPhotos.length > 14;
  resolvedPhotos.forEach((item, idx) => {
    const tierIndex = useTwoPhotoTiers ? idx % 2 : 0;
    const itemsInTier = useTwoPhotoTiers
      ? Math.ceil((resolvedPhotos.length - tierIndex) / 2)
      : resolvedPhotos.length;
    const posInTier = useTwoPhotoTiers ? Math.floor(idx / 2) : idx;
    const angleShift = tierIndex === 1 ? Math.PI / Math.max(1, itemsInTier) : 0;
    const a = (posInTier / Math.max(1, itemsInTier)) * TAU + angleShift;
    const rad = useTwoPhotoTiers ? (tierIndex === 0 ? 5.4 : 7.45) : 5.5 + (idx % 2) * 1.15;
    const baseY = useTwoPhotoTiers
      ? tierIndex === 0
        ? 2.65 + Math.sin(idx * 1.4) * 0.75
        : 4.45 + Math.cos(idx * 1.3) * 0.85
      : 3.35 + Math.sin(idx * 1.7) * 1.35;
    const tex = texLoader.load(item.imageUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    const imgMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      side: THREE.FrontSide,
    });
    const borderMat = new THREE.MeshBasicMaterial({
      color: '#FAF3E4',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    photoMats.push(imgMat, borderMat);

    const frame = new THREE.Group();
    const border = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 1.08), borderMat);
    // Front face photo
    const imgFront = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.94), imgMat);
    imgFront.position.z = 0.018;
    // Back face photo (prevents blank white rectangles when viewed from behind!)
    const imgBack = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.94), imgMat);
    imgBack.position.z = -0.018;
    imgBack.rotation.y = Math.PI;

    [border, imgFront, imgBack].forEach((m) => {
      m.userData = { kind: 'galaxy_photo', photoIndex: idx };
      photoMeshes.push(m);
    });

    frame.add(border, imgFront, imgBack);
    frame.position.set(Math.cos(a) * rad, baseY, Math.sin(a) * rad);
    frame.lookAt(0, baseY, 0);
    frame.rotateY(Math.PI);
    photoFrames.push(frame);
    photoGalleryGroup.add(frame);
  });
  group.add(photoGalleryGroup);

  // Real sculpted hanging 3D ornaments from treeMessages
  messages.slice(0, 48).forEach((msg) => {
    const isLocked = Boolean(msg.unlockAt && new Date(msg.unlockAt).getTime() > Date.now());
    const h = msg.treeAnchor?.heightRatio ?? 0.45;
    const theta = msg.treeAnchor?.theta ?? 0;
    const y = BOTTOM + 0.35 + h * (height - BOTTOM - 0.85);
    const r = baseRadius * (1 - h * 0.8) + 0.22;

    const orb = createOrnamentMesh(msg.ornamentType, isLocked);
    orb.scale.setScalar(0.86);
    orb.position.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
    orb.lookAt(0, y, 0);
    orb.rotateY(Math.PI);
    orb.traverse((c) => {
      c.userData = { kind: 'ornament', messageId: msg.id };
    });
    treeBody.add(orb);
    ornamentMeshes.push({ mesh: orb, message: msg });
  });

  // Built-in lush festive ornaments & gleaming baubles spiraling the tree
  const festiveDecorGroup = new THREE.Group();
  const baublePalette = ['#D93848', '#F6D07A', '#74E2EC', '#F5A3BE', '#2C9E76', '#FFB85C'];
  const capGoldMat = new THREE.MeshStandardMaterial({ color: '#F6D07A', metalness: 0.72, roughness: 0.25 });
  const festiveCount = 18 + stage.stage * 4;
  const decoTypes: OrnamentType[] = ['christmas_bell', 'candy_cane', 'crystal_snowflake', 'mini_gift_box', 'warm_lantern'];

  for (let i = 0; i < festiveCount; i++) {
    const t = 0.08 + (i / festiveCount) * 0.84;
    const theta = i * 2.39996 + 0.4; // golden angle spacing for rich even distribution
    const y = BOTTOM + t * (height - BOTTOM - 0.55);
    const r = baseRadius * Math.pow(Math.max(0.05, 1 - t), 0.9) * 0.94 + 0.08;

    if (i % 4 === 0) {
      const miniOrn = createOrnamentMesh(decoTypes[(i / 4) % decoTypes.length], false);
      miniOrn.scale.setScalar(0.54);
      miniOrn.position.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
      miniOrn.lookAt(0, y, 0);
      miniOrn.rotateY(Math.PI);
      miniOrn.traverse((c) => {
        c.userData = { kind: 'tree' };
      });
      festiveDecorGroup.add(miniOrn);
    } else {
      const col = baublePalette[i % baublePalette.length];
      const bRad = 0.1 + (1 - t) * 0.055;
      const bGroup = new THREE.Group();
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(bRad, 12, 10),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.32,
          metalness: 0.58,
          roughness: 0.22,
        })
      );
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(bRad * 0.28, bRad * 0.34, bRad * 0.32, 8), capGoldMat);
      cap.position.y = bRad * 0.95;
      sphere.userData = cap.userData = { kind: 'tree' };
      bGroup.add(sphere, cap);
      bGroup.position.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
      festiveDecorGroup.add(bGroup);
    }
  }
  treeBody.add(festiveDecorGroup);

  const baseGiftsGroup = new THREE.Group();
  group.add(baseGiftsGroup);

  // Gift boxes clustered warmly beneath the tree (2 concentric rings for up to 28 boxes)
  const displayGifts = gifts.length > 0 ? gifts.slice(0, 28) : [];
  displayGifts.forEach((gift, idx) => {
    const style = getBoxStyleMeta(gift.boxStyle);
    const inInner = idx < 12;
    const innerCount = Math.min(12, displayGifts.length);
    const outerCount = Math.max(1, displayGifts.length - 12);
    const angle = inInner
      ? (idx / Math.max(1, innerCount)) * TAU + 0.35
      : ((idx - 12) / outerCount) * TAU + 0.25;
    const dist = inInner ? 1.9 + (idx % 2) * 0.32 : 2.75 + (idx % 2) * 0.34;
    const boxW = 0.48 + (idx % 3) * 0.08;
    const boxH = 0.36 + ((idx + 1) % 2) * 0.14;
    const boxD = 0.48 + ((idx + 2) % 3) * 0.06;

    const gGroup = new THREE.Group();
    gGroup.position.set(Math.cos(angle) * dist, boxH / 2 + 0.05, Math.sin(angle) * dist);
    gGroup.rotation.y = angle + 0.5;
    gGroup.userData = { kind: 'gift', giftId: gift.id };

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(boxW, boxH, boxD),
      new THREE.MeshStandardMaterial({
        color: style.body,
        roughness: 0.5,
        opacity: gift.openedAt ? 0.6 : 1,
        transparent: Boolean(gift.openedAt),
      })
    );
    const ribMat = new THREE.MeshStandardMaterial({ color: style.ribbon, roughness: 0.35, metalness: 0.35 });
    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(boxW + 0.025, boxH + 0.02, 0.085), ribMat);
    const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.085, boxH + 0.02, boxD + 0.025), ribMat);
    body.userData = rib1.userData = rib2.userData = { kind: 'gift', giftId: gift.id };
    gGroup.add(body, rib1, rib2);

    if (!gift.openedAt) {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.024, 6, 12), ribMat);
      bow.position.y = boxH / 2 + 0.05;
      bow.rotation.x = Math.PI / 2;
      gGroup.add(bow);
    }
    baseGiftsGroup.add(gGroup);
    giftMeshes.push({ mesh: gGroup, gift });
  });

  // Supplement with abundant decorative wrapped presents so tree base always feels lush
  const fillerCount = Math.max(0, 14 - displayGifts.length);
  const fillerPalettes = [
    { c: '#A83846', r: '#F6D07A' },
    { c: '#245B50', r: '#FCE9B8' },
    { c: '#4D7FA0', r: '#FFF8EE' },
    { c: '#DFC592', r: '#A83846' },
    { c: '#B56B7A', r: '#FCE9B8' },
    { c: '#2E7D6A', r: '#F6D07A' },
  ];
  for (let i = 0; i < fillerCount; i++) {
    const p = fillerPalettes[i % fillerPalettes.length];
    const outer = i % 3 === 0;
    const a = ((i + 0.35) / Math.max(1, fillerCount)) * TAU + (outer ? 0.12 : 0.45);
    const dist = outer ? 2.68 + (i % 2) * 0.24 : 1.72 + (i % 2) * 0.42;
    const bw = 0.36 + (i % 3) * 0.1;
    const bh = 0.28 + ((i + 1) % 3) * 0.1;
    const bd = 0.36 + ((i + 2) % 2) * 0.1;

    const g = new THREE.Group();
    g.position.set(Math.cos(a) * dist, bh / 2 + 0.05, Math.sin(a) * dist);
    g.rotation.y = a + i * 0.3;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      new THREE.MeshStandardMaterial({ color: p.c, roughness: 0.5 })
    );
    const rMat = new THREE.MeshStandardMaterial({ color: p.r, roughness: 0.35, metalness: 0.35 });
    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.02, bh + 0.018, 0.068), rMat);
    const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.068, bh + 0.018, bd + 0.02), rMat);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 12), rMat);
    bow.position.y = bh / 2 + 0.04;
    bow.rotation.x = Math.PI / 2;
    body.userData = rib1.userData = rib2.userData = bow.userData = { kind: 'tree' };
    g.add(body, rib1, rib2, bow);
    baseGiftsGroup.add(g);
  }

  // Luminous Butterfly Easter Egg Group
  const butterflyGroup = new THREE.Group();
  group.add(butterflyGroup);
  const butterflies: Butterfly[] = [];

  const spawnButterflies = (count = 8) => {
    const wingGeo = new THREE.PlaneGeometry(0.24, 0.18);
    wingGeo.translate(0.12, 0, 0);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#98EEFF' : '#FCE9B8',
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const bGroup = new THREE.Group();
      const lw = new THREE.Mesh(wingGeo, mat);
      const rw = new THREE.Mesh(wingGeo, mat);
      rw.scale.x = -1;
      bGroup.add(lw, rw);
      const angle = (i / count) * TAU + Math.random() * 0.4;
      bGroup.position.set(Math.cos(angle) * 1.8, 0.6, Math.sin(angle) * 1.8);
      butterflyGroup.add(bGroup);
      butterflies.push({
        group: bGroup,
        leftWing: lw,
        rightWing: rw,
        age: 0,
        life: 5.5 + Math.random() * 2.5,
        angle,
        radius: 1.8 + Math.random() * 1.6,
        speed: 0.7 + Math.random() * 0.6,
        rise: 0.7 + Math.random() * 0.55,
      });
    }
  };

  let scatterCurrent = 0;
  let scatterTarget = 0;
  let hiddenPhotoIndex: number | null = null;
  let shakeTimer = 0;
  let pulseAge = 10;
  let pulseStrength = 0;

  return {
    group,
    hitMeshes,
    ornamentMeshes,
    giftMeshes,
    photoMeshes,
    photoFrames,
    photoGalleryGroup,
    currentHeight: height,
    shake: () => {
      shakeTimer = 1.0;
      pulseAge = 0;
      pulseStrength = 1.0;
    },
    setScatterTarget: (s: number) => {
      scatterTarget = THREE.MathUtils.clamp(s, 0, 1);
    },
    setHiddenPhotoIndex: (idx: number | null) => {
      hiddenPhotoIndex = idx;
      photoFrames.forEach((f, i) => {
        f.visible = hiddenPhotoIndex !== i;
      });
    },
    triggerPulse: (origin?: THREE.Vector3) => {
      if (origin) treeUniforms.u_pulseOrigin.value.copy(origin);
      else treeUniforms.u_pulseOrigin.value.set(0, height * 0.5, 0);
      pulseAge = 0;
      pulseStrength = 1.0;
    },
    spawnButterflies,
    update: (dt: number, elapsed: number) => {
      scatterCurrent += (scatterTarget - scatterCurrent) * (1 - Math.exp(-3.4 * dt));
      if (pulseStrength > 0.001) {
        pulseAge += dt;
        if (pulseAge > 3.5) pulseStrength = 0;
      }

      const dprScale = Math.min(window.devicePixelRatio || 1, 2) * (window.innerHeight * 0.25);
      treeUniforms.u_time.value = elapsed;
      treeUniforms.u_scatter.value = scatterCurrent;
      treeUniforms.u_pixelScale.value = dprScale;
      treeUniforms.u_pulseAge.value = pulseAge;
      treeUniforms.u_pulseStrength.value = pulseStrength;

      ribUniforms.u_time.value = elapsed;
      ribUniforms.u_scatter.value = scatterCurrent;

      starUniforms.u_time.value = elapsed;
      starUniforms.u_scatter.value = scatterCurrent;
      starUniforms.u_pixelScale.value = dprScale;

      // Gyroscope rings & 3D crystal star spin gracefully around the top star
      topStar3D.rotation.y += dt * 0.65;
      topStar3D.visible = scatterCurrent < 0.72;
      orbRings.forEach((r, idx) => {
        r.rotation.z += dt * (0.45 + idx * 0.2);
        r.rotation.x += dt * (0.22 - idx * 0.08);
      });
      orbitalGroup.position.y = THREE.MathUtils.lerp(apexY, 4.6, scatterCurrent);

      // Core cone, gifts, festive baubles & hanging ornaments hide during Galaxy Photo Mode
      (coreCone.material as THREE.MeshStandardMaterial).opacity = 0.36 * (1 - scatterCurrent);
      festiveDecorGroup.visible = scatterCurrent < 0.45;
      ornamentMeshes.forEach((o) => {
        o.mesh.visible = scatterCurrent < 0.5;
      });
      baseGiftsGroup.visible = scatterCurrent < 0.35;

      // Photo gallery ring rotates & glows during Galaxy Scatter
      photoGalleryGroup.rotation.y += dt * 0.14;
      const targetPhotoOpacity = THREE.MathUtils.smoothstep(scatterCurrent, 0.28, 0.88);
      photoMats.forEach((m) => {
        m.opacity = targetPhotoOpacity;
      });

      // Elastic sway on shake
      if (shakeTimer > 0) {
        shakeTimer = Math.max(0, shakeTimer - dt);
        const amp = Math.sin(shakeTimer * Math.PI * 10) * 0.08 * shakeTimer;
        treeBody.rotation.z = amp;
      } else {
        treeBody.rotation.z *= 0.9;
      }

      // Update fluttering luminous butterflies
      const keptButterflies: Butterfly[] = [];
      for (const b of butterflies) {
        b.age += dt;
        if (b.age >= b.life) {
          butterflyGroup.remove(b.group);
          continue;
        }
        const t = b.age / b.life;
        b.angle += dt * b.speed;
        const r = b.radius + Math.sin(b.age * 1.4) * 0.45;
        b.group.position.set(
          Math.cos(b.angle) * r,
          0.6 + b.age * b.rise,
          Math.sin(b.angle) * r
        );
        b.group.rotation.y = -b.angle;
        const flap = Math.sin(b.age * 18) * 0.85;
        b.leftWing.rotation.y = flap;
        b.rightWing.rotation.y = -flap;
        ((b.leftWing.material as THREE.MeshBasicMaterial)).opacity = (1 - t) * 0.92;
        keptButterflies.push(b);
      }
      butterflies.length = 0;
      butterflies.push(...keptButterflies);
    },
  };
}
