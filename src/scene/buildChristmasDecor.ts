import * as THREE from 'three';
import { TOWN_CONFIG, getSlotPosition } from '../config/townConfig';
import { createSoftGlowTexture } from './particles';

const TAU = Math.PI * 2;

export interface ChristmasSkyHandle {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

export interface FestiveStreetsHandle {
  group: THREE.Group;
  update: (dt: number, elapsed: number, scatterRatio: number) => void;
}

const AURORA_VS = `
  varying vec2 vUv;
  uniform float u_time;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.z += sin(uv.x * 9.0 + u_time * 0.42) * 2.2;
    p.x += cos(uv.x * 6.5 - u_time * 0.3) * 1.4;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const AURORA_FS = `
  varying vec2 vUv;
  uniform float u_time;
  uniform float u_shift;
  void main() {
    float wave1 = sin(vUv.x * 11.0 + u_time * 0.45 + u_shift) * 0.5 + 0.5;
    float wave2 = sin(vUv.x * 23.0 - u_time * 0.72 + u_shift * 2.0) * 0.5 + 0.5;
    float rays = pow(wave1 * 0.65 + wave2 * 0.35, 1.4);

    float vFade = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.52, vUv.y);
    float hFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);

    vec3 green = vec3(0.28, 0.92, 0.72);
    vec3 cyan = vec3(0.42, 0.82, 0.95);
    vec3 violet = vec3(0.73, 0.48, 0.96);

    vec3 col = mix(green, cyan, smoothstep(0.18, 0.62, vUv.y));
    col = mix(col, violet, smoothstep(0.55, 0.95, vUv.y));

    float alpha = vFade * hFade * (0.14 + 0.24 * rays);
    gl_FragColor = vec4(col * 1.15, alpha);
  }
`;

function buildReindeer(isLead: boolean, glowTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: '#7D4E32', roughness: 0.82 });
  const antlerMat = new THREE.MeshStandardMaterial({
    color: '#F6D07A',
    emissive: '#A87822',
    emissiveIntensity: 0.25,
    metalness: 0.45,
    roughness: 0.35,
  });

  // Body & neck & head facing +Z
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.56), furMat);
  body.position.set(0, 0.28, 0);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.14), furMat);
  neck.position.set(0, 0.44, 0.26);
  neck.rotation.x = 0.28;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.26), furMat);
  head.position.set(0, 0.58, 0.36);
  g.add(body, neck, head);

  // 4 legs
  [
    [-0.08, 0.12, 0.2],
    [0.08, 0.12, 0.2],
    [-0.08, 0.12, -0.2],
    [0.08, 0.12, -0.2],
  ].forEach(([lx, ly, lz], idx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.28, 6), furMat);
    leg.position.set(lx, ly, lz);
    leg.rotation.x = idx < 2 ? -0.35 : 0.35;
    g.add(leg);
  });

  // Branching golden antlers
  [-0.06, 0.06].forEach((ax) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.28, 5), antlerMat);
    stem.position.set(ax, 0.72, 0.32);
    stem.rotation.z = ax > 0 ? -0.35 : 0.35;
    stem.rotation.x = -0.25;
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.16, 5), antlerMat);
    branch.position.set(ax * 1.8, 0.78, 0.36);
    branch.rotation.z = ax > 0 ? -0.9 : 0.9;
    g.add(stem, branch);
  });

  // Glowing ruby red Rudolph nose on lead reindeer!
  if (isLead) {
    const nose = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#FF3E4D' })
    );
    nose.position.set(0, 0.58, 0.51);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: '#FF5462',
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    halo.position.copy(nose.position);
    halo.scale.set(0.55, 0.55, 1);
    g.add(nose, halo);
  }
  return g;
}

function buildSantaSleigh(glowTex: THREE.CanvasTexture): THREE.Group {
  const sleigh = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({
    color: '#B82936',
    emissive: '#420B12',
    emissiveIntensity: 0.28,
    roughness: 0.42,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#F6D07A',
    emissive: '#7E5A18',
    emissiveIntensity: 0.25,
    metalness: 0.65,
    roughness: 0.28,
  });

  // Runners
  [-0.36, 0.36].forEach((rx) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 1.38), goldMat);
    bar.position.set(rx, 0.04, 0);
    const curl = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 6, 12, Math.PI), goldMat);
    curl.rotation.y = Math.PI / 2;
    curl.position.set(rx, 0.16, 0.68);
    sleigh.add(bar, curl);
  });

  // Main sleigh body
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 1.12), redMat);
  base.position.set(0, 0.26, -0.04);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.46, 0.12), redMat);
  back.position.set(0, 0.48, -0.56);
  back.rotation.x = -0.22;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.06, 1.14), goldMat);
  trim.position.set(0, 0.44, -0.04);
  sleigh.add(base, back, trim);

  // Santa Claus figure
  const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.21, 0.42, 10), redMat);
  coat.position.set(0, 0.54, 0.16);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 10, 10),
    new THREE.MeshStandardMaterial({ color: '#FAD5BA', roughness: 0.7 })
  );
  head.position.set(0, 0.82, 0.16);
  const beard = new THREE.Mesh(
    new THREE.ConeGeometry(0.1, 0.18, 8),
    new THREE.MeshStandardMaterial({ color: '#FFF8EE', roughness: 0.9 })
  );
  beard.rotation.x = Math.PI + 0.15;
  beard.position.set(0, 0.74, 0.25);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 10), redMat);
  hat.position.set(0, 0.98, 0.14);
  hat.rotation.x = -0.25;
  const pom = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#FFF8EE' })
  );
  pom.position.set(0, 1.09, 0.04);
  sleigh.add(coat, head, beard, hat, pom);

  // Toy sack & festive gift boxes stacked in back of sleigh
  const sack = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.28, 1),
    new THREE.MeshStandardMaterial({ color: '#A36A3C', roughness: 0.88 })
  );
  sack.position.set(-0.08, 0.62, -0.32);
  const gBox1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.2, 0.22),
    new THREE.MeshStandardMaterial({ color: '#2E8B6E', roughness: 0.5 })
  );
  gBox1.position.set(0.18, 0.54, -0.26);
  const gBox2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.16, 0.18),
    new THREE.MeshStandardMaterial({ color: '#FCE9B8', roughness: 0.45 })
  );
  gBox2.position.set(0.16, 0.7, -0.24);
  sleigh.add(sack, gBox1, gBox2);

  // Warm headlamp lantern on sleigh bow
  const bowLamp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: '#FFE6A8',
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  bowLamp.position.set(0, 0.42, 0.62);
  bowLamp.scale.set(1.2, 1.2, 1);
  sleigh.add(bowLamp);

  // 3 Reindeer team pulling sleigh forward along +Z
  const reindeerZ = [1.45, 2.38, 3.32];
  reindeerZ.forEach((rz, idx) => {
    const r = buildReindeer(idx === 2, glowTex);
    r.position.set(idx === 1 ? 0.18 : idx === 0 ? -0.18 : 0, 0.12, rz);
    sleigh.add(r);
  });

  // Golden harness reins linking sleigh to reindeer
  const reinMat = new THREE.LineBasicMaterial({ color: '#F6D07A', transparent: true, opacity: 0.78 });
  [-0.22, 0.22].forEach((rx) => {
    const pts = [
      new THREE.Vector3(rx, 0.44, 0.52),
      new THREE.Vector3(rx * 0.7, 0.48, 1.45),
      new THREE.Vector3(rx * 0.6, 0.48, 2.38),
      new THREE.Vector3(0, 0.52, 3.32),
    ];
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    sleigh.add(new THREE.Line(lineGeo, reinMat));
  });

  sleigh.scale.setScalar(0.95);
  return sleigh;
}

export function buildChristmasSkyEffects(): ChristmasSkyHandle {
  const group = new THREE.Group();
  const glowTex = createSoftGlowTexture(
    'rgba(255, 250, 232, 0.96)',
    'rgba(246, 208, 122, 0.42)',
    'rgba(246, 208, 122, 0)'
  );

  // 1. Two Flowing Aurora Borealis Curtains
  const auroraUniforms: Array<{ u_time: { value: number }; u_shift: { value: number } }> = [];
  [
    { r: 46, y: 19.5, arc: Math.PI * 1.15, start: -Math.PI * 0.85, h: 17, shift: 0 },
    { r: 54, y: 23.0, arc: Math.PI * 0.95, start: -Math.PI * 0.35, h: 15, shift: 2.4 },
  ].forEach((cfg) => {
    const u = { u_time: { value: 0 }, u_shift: { value: cfg.shift } };
    auroraUniforms.push(u);
    const geo = new THREE.CylinderGeometry(cfg.r, cfg.r, cfg.h, 64, 4, true, cfg.start, cfg.arc);
    const mat = new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: AURORA_VS,
      fragmentShader: AURORA_FS,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const curtain = new THREE.Mesh(geo, mat);
    curtain.position.y = cfg.y;
    group.add(curtain);
  });

  // 2. Luminous Winter Full Moon with warm soft halo
  const moonPos = new THREE.Vector3(-24, 26, -42);
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(2.55, 24, 20),
    new THREE.MeshBasicMaterial({ color: '#FFF6DE' })
  );
  moon.position.copy(moonPos);
  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: '#FCE9B8',
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  moonHalo.position.copy(moonPos);
  moonHalo.scale.set(17, 17, 1);
  group.add(moon, moonHalo);

  // 3. Flying Santa Sleigh + 3 Reindeer Team + Golden Stardust Trail
  const sleigh = buildSantaSleigh(glowTex);
  group.add(sleigh);

  const trailSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 32; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: i % 3 === 0 ? '#9EE8F5' : '#FFE39E',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    group.add(sp);
    trailSprites.push(sp);
  }

  // 4. Two Periodic Wishing Shooting Stars
  interface ShootingStar {
    group: THREE.Group;
    head: THREE.Sprite;
    line: THREE.Line;
    active: boolean;
    age: number;
    duration: number;
    cooldown: number;
    start: THREE.Vector3;
    dir: THREE.Vector3;
  }
  const shootingStars: ShootingStar[] = [0, 1].map((idx) => {
    const sg = new THREE.Group();
    const head = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: '#FFF9E8',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    head.scale.set(1.6, 1.6, 1);
    const lGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-4.5, 2.2, 0),
    ]);
    const lMat = new THREE.LineBasicMaterial({
      color: '#FCE9B8',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    const line = new THREE.Line(lGeo, lMat);
    sg.add(head, line);
    group.add(sg);
    return {
      group: sg,
      head,
      line,
      active: false,
      age: 0,
      duration: 1.35,
      cooldown: 2.2 + idx * 3.8,
      start: new THREE.Vector3(),
      dir: new THREE.Vector3(1, -0.45, 0),
    };
  });

  return {
    group,
    update: (dt: number, elapsed: number) => {
      auroraUniforms.forEach((u) => {
        u.u_time.value = elapsed;
      });

      // Gentle sleigh orbit high across the winter sky
      const orbitR = 16.8;
      const speed = 0.16;
      const angle = elapsed * speed + 0.6;
      const sy = 10.6 + Math.sin(elapsed * 0.9) * 0.85;
      sleigh.position.set(Math.cos(angle) * orbitR, sy, Math.sin(angle) * orbitR);
      const nextA = angle + 0.05;
      const ny = 10.6 + Math.sin((elapsed + 0.3) * 0.9) * 0.85;
      sleigh.lookAt(Math.cos(nextA) * orbitR, ny, Math.sin(nextA) * orbitR);

      // Update sparkling stardust trail behind sleigh
      trailSprites.forEach((sp, i) => {
        const lag = (i + 1) * 0.032;
        const ta = angle - lag;
        const tTime = elapsed - lag / speed;
        const jitterY = Math.sin(tTime * 3.2 + i * 1.9) * 0.28;
        const jitterR = Math.cos(i * 2.4 + elapsed * 1.8) * 0.28;
        sp.position.set(
          Math.cos(ta) * (orbitR + jitterR),
          10.6 + Math.sin(tTime * 0.9) * 0.85 + jitterY + 0.2,
          Math.sin(ta) * (orbitR + jitterR)
        );
        const fade = 1 - i / trailSprites.length;
        const twinkle = 0.68 + 0.32 * Math.sin(elapsed * 6.5 + i * 1.7);
        (sp.material as THREE.SpriteMaterial).opacity = fade * 0.82 * twinkle;
        const sc = 0.22 + fade * 0.56;
        sp.scale.set(sc, sc, 1);
      });

      // Update shooting stars
      shootingStars.forEach((s) => {
        if (!s.active) {
          s.cooldown -= dt;
          if (s.cooldown <= 0) {
            s.active = true;
            s.age = 0;
            const ang = Math.random() * TAU;
            s.start.set(Math.cos(ang) * 32 - 8, 28 + Math.random() * 10, Math.sin(ang) * 32 - 8);
            s.dir.set(16 + Math.random() * 10, -(6 + Math.random() * 5), (Math.random() - 0.5) * 14).normalize();
            s.cooldown = 4.5 + Math.random() * 4.2;
          }
          return;
        }
        s.age += dt;
        const t = s.age / s.duration;
        if (t >= 1) {
          s.active = false;
          (s.head.material as THREE.SpriteMaterial).opacity = 0;
          (s.line.material as THREE.LineBasicMaterial).opacity = 0;
          return;
        }
        const cur = s.start.clone().addScaledVector(s.dir, s.age * 28);
        const tail = cur.clone().addScaledVector(s.dir, -5.8);
        s.head.position.copy(cur);
        const posArr = s.line.geometry.attributes.position as THREE.BufferAttribute;
        posArr.setXYZ(0, cur.x, cur.y, cur.z);
        posArr.setXYZ(1, tail.x, tail.y, tail.z);
        posArr.needsUpdate = true;
        const alpha = Math.sin(t * Math.PI);
        (s.head.material as THREE.SpriteMaterial).opacity = alpha * 0.92;
        (s.line.material as THREE.LineBasicMaterial).opacity = alpha * 0.65;
      });
    },
  };
}

function createFestiveCandyCane(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: '#D63844', roughness: 0.36 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#FFF7EB', roughness: 0.4 });
  const segs = 6;
  for (let i = 0; i < segs; i++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.14, 10),
      i % 2 === 0 ? redMat : whiteMat
    );
    seg.position.y = 0.07 + i * 0.14;
    g.add(seg);
  }
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.048, 8, 16, Math.PI), redMat);
  hook.position.set(0.12, 0.91, 0);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), whiteMat);
  tip.position.set(0.24, 0.88, 0);
  g.add(hook, tip);
  g.scale.setScalar(scale);
  return g;
}

function createStreetSnowman(): THREE.Group {
  const g = new THREE.Group();
  const snowMat = new THREE.MeshStandardMaterial({ color: '#EFF5FC', roughness: 0.88 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: '#C93842', roughness: 0.72 });
  const hatMat = new THREE.MeshStandardMaterial({ color: '#222832', roughness: 0.75 });
  const noseMat = new THREE.MeshStandardMaterial({ color: '#F07F34', roughness: 0.55 });

  const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), snowMat);
  b1.position.y = 0.2;
  const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), snowMat);
  b2.position.y = 0.52;
  const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), snowMat);
  b3.position.y = 0.76;
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.032, 6, 14), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.66;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.03), scarfMat);
  tail.position.set(0.08, 0.56, 0.11);
  tail.rotation.z = -0.25;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.025, 14), hatMat);
  brim.position.y = 0.86;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.18, 14), hatMat);
  crown.position.y = 0.96;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.106, 0.106, 0.03, 14), scarfMat);
  band.position.y = 0.89;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.11, 8), noseMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.76, 0.15);
  g.add(b1, b2, b3, scarf, tail, brim, crown, band, nose);
  return g;
}

function createGlowingReindeerSculpture(glowTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#FFE299',
    emissive: '#F6B84A',
    emissiveIntensity: 0.72,
    roughness: 0.25,
    metalness: 0.45,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.5), goldMat);
  body.position.set(0, 0.36, 0);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.12), goldMat);
  neck.position.set(0, 0.52, 0.22);
  neck.rotation.x = 0.25;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.22), goldMat);
  head.position.set(0, 0.66, 0.3);
  g.add(body, neck, head);

  [
    [-0.07, 0.16, 0.18],
    [0.07, 0.16, 0.18],
    [-0.07, 0.16, -0.18],
    [0.07, 0.16, -0.18],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.32, 6), goldMat);
    leg.position.set(lx, ly, lz);
    g.add(leg);
  });
  [-0.05, 0.05].forEach((ax) => {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.016, 0.24, 5), goldMat);
    ant.position.set(ax, 0.8, 0.27);
    ant.rotation.z = ax > 0 ? -0.35 : 0.35;
    g.add(ant);
  });
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: '#FFD97E',
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  halo.position.set(0, 0.48, 0.05);
  halo.scale.set(1.3, 1.3, 1);
  g.add(halo);
  return g;
}

function createMarketStall(glowTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#6E472D', roughness: 0.86 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#B83440', roughness: 0.55 });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#FAF0DE', roughness: 0.65 });
  const snowMat = new THREE.MeshStandardMaterial({ color: '#E4EEF8', roughness: 0.9 });

  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.44, 0.56), woodMat);
  counter.position.set(0, 0.22, 0);
  g.add(counter);

  [-0.52, 0.52].forEach((px) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.06), woodMat);
    p.position.set(px, 0.72, -0.22);
    const pf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.06), woodMat);
    pf.position.set(px, 0.66, 0.22);
    g.add(p, pf);
  });

  // Striped red & cream sloped awning
  for (let i = 0; i < 6; i++) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.21, 0.05, 0.76),
      i % 2 === 0 ? redMat : creamMat
    );
    stripe.position.set(-0.525 + i * 0.21, 1.04, 0.02);
    stripe.rotation.x = 0.22;
    g.add(stripe);
  }
  const awningSnow = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.05, 0.28), snowMat);
  awningSnow.position.set(0, 1.11, -0.18);
  awningSnow.rotation.x = 0.22;
  g.add(awningSnow);

  // Tiny hanging warm bulbs under awning + counter treats
  [-0.42, -0.14, 0.14, 0.42].forEach((bx) => {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#FFE3A0' })
    );
    bulb.position.set(bx, 0.94, 0.36);
    g.add(bulb);
  });
  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.04, 0.09, 8),
    new THREE.MeshStandardMaterial({ color: '#D4424A', roughness: 0.4 })
  );
  mug.position.set(-0.22, 0.48, 0.08);
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.15, 0.18),
    new THREE.MeshStandardMaterial({ color: '#2B7A62', roughness: 0.5 })
  );
  box.position.set(0.26, 0.52, 0.02);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: '#FFCE7A',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  glow.position.set(0, 0.72, 0.24);
  glow.scale.set(1.5, 1.2, 1);
  g.add(mug, box, glow);
  return g;
}

function createParkBench(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#7D4F30', roughness: 0.85 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#252E3A', roughness: 0.55, metalness: 0.45 });
  const snowMat = new THREE.MeshStandardMaterial({ color: '#E8F0F8', roughness: 0.9 });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.045, 0.24), woodMat);
  seat.position.set(0, 0.24, 0);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.04), woodMat);
  back.position.set(0, 0.4, -0.11);
  back.rotation.x = -0.15;
  [-0.3, 0.3].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.22), ironMat);
    leg.position.set(lx, 0.12, 0);
    g.add(leg);
  });
  const snowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.025, 0.14), snowMat);
  snowStrip.position.set(0, 0.275, -0.02);
  g.add(seat, back, snowStrip);
  return g;
}

function buildMiniTrain(glowTex: THREE.CanvasTexture): {
  trainRoot: THREE.Group;
  steamPuffs: THREE.Sprite[];
  locoPos: THREE.Vector3;
} {
  const trainRoot = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: '#B52D3A', roughness: 0.42 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#F2C96B', metalness: 0.65, roughness: 0.28 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#212730', roughness: 0.6 });
  const greenMat = new THREE.MeshStandardMaterial({ color: '#245F52', roughness: 0.52 });

  const cars: Array<{ group: THREE.Group; offsetAngle: number }> = [];

  // Car 0: Red & Gold Steam Locomotive
  const loco = new THREE.Group();
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.72), darkMat);
  chassis.position.y = 0.1;
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.42, 12), redMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 0.24, 0.12);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.28), redMat);
  cab.position.set(0, 0.3, -0.2);
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.34), goldMat);
  cabRoof.position.set(0, 0.48, -0.2);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.18, 10), darkMat);
  stack.position.set(0, 0.42, 0.26);
  const cow = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 4), goldMat);
  cow.rotation.x = Math.PI / 2;
  cow.rotation.y = Math.PI / 4;
  cow.position.set(0, 0.1, 0.4);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#FFF0BA' })
  );
  lamp.position.set(0, 0.26, 0.36);
  const lampHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: '#FFE099',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  lampHalo.position.set(0, 0.26, 0.42);
  lampHalo.scale.set(0.65, 0.65, 1);
  loco.add(chassis, boiler, cab, cabRoof, stack, cow, lamp, lampHalo);
  cars.push({ group: loco, offsetAngle: 0 });
  trainRoot.add(loco);

  // Car 1: Gift Flatcar
  const giftCar = new THREE.Group();
  const base1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.56), greenMat);
  base1.position.y = 0.1;
  giftCar.add(base1);
  [
    { x: -0.07, z: 0.12, c: '#C93842' },
    { x: 0.08, z: 0.1, c: '#F6D07A' },
    { x: 0, z: -0.1, c: '#5B9BC0' },
  ].forEach((b, i) => {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14 + (i % 2) * 0.06, 0.14),
      new THREE.MeshStandardMaterial({ color: b.c, roughness: 0.45 })
    );
    box.position.set(b.x, 0.21 + (i % 2) * 0.03, b.z);
    giftCar.add(box);
  });
  cars.push({ group: giftCar, offsetAngle: -0.175 });
  trainRoot.add(giftCar);

  // Car 2: Mini Christmas Tree Car
  const treeCar = new THREE.Group();
  const base2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.52), redMat);
  base2.position.y = 0.1;
  const pine1 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 8), greenMat);
  pine1.position.y = 0.28;
  const pine2 = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 8), greenMat);
  pine2.position.y = 0.44;
  const star = new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#FFE599' })
  );
  star.position.y = 0.57;
  treeCar.add(base2, pine1, pine2, star);
  cars.push({ group: treeCar, offsetAngle: -0.34 });
  trainRoot.add(treeCar);

  // Little rising white steam puffs
  const steamTex = createSoftGlowTexture(
    'rgba(248, 251, 255, 0.72)',
    'rgba(220, 232, 246, 0.3)',
    'rgba(220, 232, 246, 0)'
  );
  const steamPuffs: THREE.Sprite[] = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: steamTex,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      })
    );
    trainRoot.add(sp);
    steamPuffs.push(sp);
  }

  trainRoot.userData = { cars };
  return { trainRoot, steamPuffs, locoPos: new THREE.Vector3() };
}

export function buildFestiveStreets(hasRing2: boolean): FestiveStreetsHandle {
  const group = new THREE.Group();
  const glowTex = createSoftGlowTexture(
    'rgba(255, 236, 178, 0.92)',
    'rgba(246, 208, 122, 0.32)',
    'rgba(246, 208, 122, 0)'
  );
  const bulbColors = ['#FCE9B8', '#FF5A67', '#7CE6EE', '#FFB85C'];
  const wireMat = new THREE.LineBasicMaterial({ color: '#1F4A40', transparent: true, opacity: 0.8 });

  // 1. Catenary overhead fairy-light garlands between streetlamps (Ring 1 & Ring 2)
  const addLampGarlands = (slotCount: number, radius: number, ringIdx: number) => {
    for (let i = 0; i < slotCount; i++) {
      const a1 = getSlotPosition(ringIdx, i).angle + Math.PI / slotCount;
      const a2 = getSlotPosition(ringIdx, (i + 1) % slotCount).angle + Math.PI / slotCount;
      let delta = a2 - a1;
      if (delta > Math.PI) delta -= TAU;
      if (delta < -Math.PI) delta += TAU;
      const aMid = a1 + delta * 0.5;

      const p1 = new THREE.Vector3(Math.cos(a1) * radius, 1.42, Math.sin(a1) * radius);
      const pMid = new THREE.Vector3(Math.cos(aMid) * (radius + 0.04), 1.1, Math.sin(aMid) * (radius + 0.04));
      const p2 = new THREE.Vector3(Math.cos(a2) * radius, 1.42, Math.sin(a2) * radius);

      const curve = new THREE.CatmullRomCurve3([p1, pMid, p2]);
      const wireGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(12));
      group.add(new THREE.Line(wireGeo, wireMat));

      for (let b = 1; b <= 5; b++) {
        const pt = curve.getPoint(b / 6);
        const col = bulbColors[(i + b) % bulbColors.length];
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.036, 7, 7),
          new THREE.MeshBasicMaterial({ color: col })
        );
        bulb.position.copy(pt);
        group.add(bulb);
      }
    }
  };
  addLampGarlands(TOWN_CONFIG.ring1Slots, TOWN_CONFIG.ring1Radius - 2.25, 0);
  if (hasRing2) {
    addLampGarlands(TOWN_CONFIG.ring2SlotsPerRing, TOWN_CONFIG.ring2Radius - 2.25, 1);
  }

  // 2. Miniature Circular Christmas Express Track + Animated Steam Train
  const trackGroup = new THREE.Group();
  const trackR = 4.38;
  const railMat = new THREE.MeshStandardMaterial({ color: '#C8A86C', metalness: 0.65, roughness: 0.35 });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: '#4E3524', roughness: 0.9 });

  [trackR - 0.1, trackR + 0.1].forEach((rr) => {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.016, 6, 72), railMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 0.055;
    trackGroup.add(rail);
  });
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * TAU;
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 0.28), sleeperMat);
    tie.position.set(Math.cos(a) * trackR, 0.038, Math.sin(a) * trackR);
    tie.rotation.y = -a + Math.PI / 2;
    trackGroup.add(tie);
  }

  const { trainRoot, steamPuffs } = buildMiniTrain(glowTex);
  trackGroup.add(trainRoot);
  group.add(trackGroup);

  // 3. Giant Candy Canes framing central plaza (midway between spokes)
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10) * TAU - Math.PI / 2;
    const cc = createFestiveCandyCane(0.68);
    cc.position.set(Math.cos(a) * 3.72, 0.03, Math.sin(a) * 3.72);
    cc.rotation.y = -a + Math.PI / 2;
    group.add(cc);
  }

  // 4. Park benches facing central tree (midway between inner houses)
  for (let i = 0; i < 5; i++) {
    const a = ((i * 2 + 0.5) / 10) * TAU - Math.PI / 2;
    const bench = createParkBench();
    bench.position.set(Math.cos(a) * 6.0, 0.03, Math.sin(a) * 6.0);
    bench.lookAt(0, 0.03, 0);
    group.add(bench);
  }

  // 5. Outer open-pocket Christmas Market Stalls, Snowmen & Glowing Reindeer
  const outerR = hasRing2 ? 13.85 : 9.45;
  const propsRing = hasRing2 ? 1 : 0;
  const slotCount = hasRing2 ? TOWN_CONFIG.ring2SlotsPerRing : TOWN_CONFIG.ring1Slots;

  // 3 cozy Christmas market booths
  [0, 3, 7].forEach((slotIdx) => {
    const a = getSlotPosition(propsRing, slotIdx).angle + Math.PI / slotCount;
    const stall = createMarketStall(glowTex);
    stall.position.set(Math.cos(a) * outerR, 0.02, Math.sin(a) * outerR);
    stall.lookAt(0, 0.02, 0);
    group.add(stall);
  });

  // 4 cheerful snowmen
  [1, 4, 6, 9].forEach((slotIdx) => {
    const a = getSlotPosition(propsRing, slotIdx).angle + Math.PI / slotCount;
    const sm = createStreetSnowman();
    sm.position.set(Math.cos(a) * (outerR - 0.1), 0.02, Math.sin(a) * (outerR - 0.1));
    sm.lookAt(0, 0.02, 0);
    group.add(sm);
  });

  // 3 glowing golden reindeer sculptures
  [2, 5, 8].forEach((slotIdx) => {
    const a = getSlotPosition(propsRing, slotIdx).angle + Math.PI / slotCount;
    const deer = createGlowingReindeerSculpture(glowTex);
    deer.position.set(Math.cos(a) * (outerR - 0.05), 0.02, Math.sin(a) * (outerR - 0.05));
    deer.rotation.y = -a + Math.PI * 0.25;
    group.add(deer);
  });

  const cars = trainRoot.userData.cars as Array<{ group: THREE.Group; offsetAngle: number }>;

  return {
    group,
    update: (_dt: number, elapsed: number, scatterRatio: number) => {
      const showSurfaceProps = scatterRatio < 0.4;
      trackGroup.visible = showSurfaceProps;

      if (showSurfaceProps) {
        const baseAngle = elapsed * 0.26;
        cars.forEach(({ group: car, offsetAngle }) => {
          const a = baseAngle + offsetAngle;
          car.position.set(Math.cos(a) * trackR, 0.015, Math.sin(a) * trackR);
          const nextA = a + 0.05;
          car.lookAt(Math.cos(nextA) * trackR, 0.015, Math.sin(nextA) * trackR);
        });

        // Trailing white steam puffs rising above locomotive smokestack
        steamPuffs.forEach((sp, i) => {
          const phase = (elapsed * 1.4 + i * 0.28) % 1.0;
          const lagA = baseAngle - phase * 0.16;
          sp.position.set(
            Math.cos(lagA) * trackR,
            0.52 + phase * 0.92,
            Math.sin(lagA) * trackR
          );
          const sc = 0.16 + phase * 0.34;
          sp.scale.set(sc, sc, 1);
          (sp.material as THREE.SpriteMaterial).opacity = (1 - phase) * 0.56;
        });
      }
    },
  };
}
