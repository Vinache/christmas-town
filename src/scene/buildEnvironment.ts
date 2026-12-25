import * as THREE from 'three';
import { TOWN_CONFIG, getSlotPosition } from '../config/townConfig';
import { createSoftGlowTexture } from './particles';

export function buildSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(95, 32, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(TOWN_CONFIG.palette.skyTop) },
      midColor: { value: new THREE.Color(TOWN_CONFIG.palette.skyMid) },
      horizonColor: { value: new THREE.Color(TOWN_CONFIG.palette.skyHorizon) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.08, 0.25, h));
        col = mix(col, topColor, smoothstep(0.22, 0.72, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

export function buildDistantStars(): THREE.Points {
  const count = 220;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.44;
    const r = 68 + Math.random() * 14;
    pos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    pos[i * 3 + 1] = Math.cos(phi) * r + 4;
    pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const tex = createSoftGlowTexture(
    'rgba(255,248,238,0.9)',
    'rgba(221,233,245,0.35)',
    'rgba(221,233,245,0)'
  );
  const mat = new THREE.PointsMaterial({
    size: 0.65,
    map: tex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  return new THREE.Points(geo, mat);
}

export function buildEnvironment(hasRing2 = false): THREE.Group {
  const group = new THREE.Group();
  const islandR = hasRing2 ? TOWN_CONFIG.islandRadiusExpanded : TOWN_CONFIG.islandRadius;

  // Main snowy diorama disc (soft blue-white matte snow)
  const snowMat = new THREE.MeshStandardMaterial({
    color: TOWN_CONFIG.palette.snowBase,
    roughness: 0.92,
    metalness: 0.02,
  });

  const ground = new THREE.Mesh(new THREE.CylinderGeometry(islandR, islandR + 1.8, 1.4, 72), snowMat);
  ground.position.y = -0.7;
  ground.receiveShadow = true;
  group.add(ground);

  // Subtle underside rock rim for floating music-box diorama charm
  const baseRockMat = new THREE.MeshStandardMaterial({
    color: '#203048',
    roughness: 0.95,
    metalness: 0.05,
  });
  const baseRock = new THREE.Mesh(new THREE.CylinderGeometry(islandR + 1.75, islandR - 3.5, 2.6, 56), baseRockMat);
  baseRock.position.y = -2.6;
  group.add(baseRock);

  // Central stone plaza beneath Christmas tree
  const plazaMat = new THREE.MeshStandardMaterial({
    color: '#9BAEC2',
    roughness: 0.85,
  });
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.85, 0.08, 48), plazaMat);
  plaza.position.y = 0.02;
  plaza.receiveShadow = true;
  group.add(plaza);

  // Inner golden rim ring around plaza
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(3.58, 0.05, 8, 64),
    new THREE.MeshStandardMaterial({ color: '#D2BC8E', roughness: 0.55, metalness: 0.25 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.06;
  group.add(rim);

  // Ring 1 cobblestone walking path connecting all 10 houses
  const pathMat = new THREE.MeshStandardMaterial({
    color: '#A9BACB',
    roughness: 0.88,
  });
  const ringPath = new THREE.Mesh(
    new THREE.RingGeometry(TOWN_CONFIG.ring1Radius - 2.35, TOWN_CONFIG.ring1Radius - 1.55, 64),
    pathMat
  );
  ringPath.rotation.x = -Math.PI / 2;
  ringPath.position.y = 0.025;
  ringPath.receiveShadow = true;
  group.add(ringPath);

  // Radial paths from plaza to each of the 10 ring slots + vintage streetlamps
  const lampPostMat = new THREE.MeshStandardMaterial({ color: '#27303D', roughness: 0.6, metalness: 0.4 });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: TOWN_CONFIG.palette.champagneSoft });
  const glowTex = createSoftGlowTexture(
    'rgba(255, 224, 163, 0.85)',
    'rgba(246, 208, 122, 0.28)',
    'rgba(246, 208, 122, 0)'
  );

  for (let i = 0; i < TOWN_CONFIG.ring1Slots; i++) {
    const slot = getSlotPosition(0, i);
    const spoke = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 3.1), pathMat);
    spoke.rotation.x = -Math.PI / 2;
    spoke.rotation.z = -slot.angle - Math.PI / 2;
    const midR = 4.65;
    spoke.position.set(Math.cos(slot.angle) * midR, 0.026, Math.sin(slot.angle) * midR);
    group.add(spoke);

    // Vintage streetlamp placed neatly between slots
    const lampAngle = slot.angle + Math.PI / TOWN_CONFIG.ring1Slots;
    const lr = TOWN_CONFIG.ring1Radius - 2.25;
    const lx = Math.cos(lampAngle) * lr;
    const lz = Math.sin(lampAngle) * lr;

    const lamp = new THREE.Group();
    lamp.position.set(lx, 0, lz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 1.35, 8), lampPostMat);
    pole.position.y = 0.68;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 6), lampPostMat);
    cap.position.y = 1.48;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), lampBulbMat);
    bulb.position.y = 1.35;
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    halo.position.y = 1.35;
    halo.scale.set(1.15, 1.15, 1);

    // Festive miniature wreath & red bow on each streetlamp
    const wreath = new THREE.Mesh(
      new THREE.TorusGeometry(0.1, 0.028, 6, 12),
      new THREE.MeshStandardMaterial({ color: '#1F5C48', roughness: 0.78 })
    );
    wreath.position.set(0, 1.12, 0.055);
    const bow = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.048, 0.036),
      new THREE.MeshStandardMaterial({ color: '#CF3642', roughness: 0.45 })
    );
    bow.position.set(0, 1.03, 0.075);

    lamp.add(pole, bulb, cap, halo, wreath, bow);
    group.add(lamp);
  }

  // Ring 2 cobblestone walking path, radial spokes & vintage streetlamps when expanded
  if (hasRing2) {
    const ring2Path = new THREE.Mesh(
      new THREE.RingGeometry(TOWN_CONFIG.ring2Radius - 2.35, TOWN_CONFIG.ring2Radius - 1.55, 72),
      pathMat
    );
    ring2Path.rotation.x = -Math.PI / 2;
    ring2Path.position.y = 0.025;
    ring2Path.receiveShadow = true;
    group.add(ring2Path);

    for (let i = 0; i < TOWN_CONFIG.ring2SlotsPerRing; i++) {
      const slot = getSlotPosition(1, i);
      const spoke = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 3.3), pathMat);
      spoke.rotation.x = -Math.PI / 2;
      spoke.rotation.z = -slot.angle - Math.PI / 2;
      const midR = (TOWN_CONFIG.ring1Radius + TOWN_CONFIG.ring2Radius) / 2 - 0.1;
      spoke.position.set(Math.cos(slot.angle) * midR, 0.026, Math.sin(slot.angle) * midR);
      group.add(spoke);

      const lampAngle = slot.angle + Math.PI / TOWN_CONFIG.ring2SlotsPerRing;
      const lr = TOWN_CONFIG.ring2Radius - 2.25;
      const lx = Math.cos(lampAngle) * lr;
      const lz = Math.sin(lampAngle) * lr;

      const lamp = new THREE.Group();
      lamp.position.set(lx, 0, lz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 1.35, 8), lampPostMat);
      pole.position.y = 0.68;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 6), lampPostMat);
      cap.position.y = 1.48;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), lampBulbMat);
      bulb.position.y = 1.35;
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      halo.position.y = 1.35;
      halo.scale.set(1.15, 1.15, 1);

      const wreath = new THREE.Mesh(
        new THREE.TorusGeometry(0.1, 0.028, 6, 12),
        new THREE.MeshStandardMaterial({ color: '#1F5C48', roughness: 0.78 })
      );
      wreath.position.set(0, 1.12, 0.055);
      const bow = new THREE.Mesh(
        new THREE.BoxGeometry(0.095, 0.048, 0.036),
        new THREE.MeshStandardMaterial({ color: '#CF3642', roughness: 0.45 })
      );
      bow.position.set(0, 1.03, 0.075);

      lamp.add(pole, bulb, cap, halo, wreath, bow);
      group.add(lamp);
    }
  }

  // Perimeter frosted pine trees with twinkling festive fairy lights & stars
  const pineMat = new THREE.MeshStandardMaterial({ color: '#1F433E', roughness: 0.9 });
  const pineSnowMat = new THREE.MeshStandardMaterial({ color: TOWN_CONFIG.palette.snowBase, roughness: 0.9 });
  const bulbMats = ['#FCE9B8', '#FF6370', '#7CE6EE', '#FFB85C'].map(
    (c) => new THREE.MeshBasicMaterial({ color: c })
  );
  const starMat = new THREE.MeshBasicMaterial({ color: '#FFE899' });

  const pineCount = hasRing2 ? 36 : 26;
  const pineBaseR = hasRing2 ? 14.9 : 10.6;
  const pineJitterR = hasRing2 ? 1.1 : 1.15;

  for (let i = 0; i < pineCount; i++) {
    const angle = (i / pineCount) * Math.PI * 2 + (i % 2) * 0.08;
    const r = pineBaseR + (i % 3) * pineJitterR;
    const tx = Math.cos(angle) * r;
    const tz = Math.sin(angle) * r;

    const pine = new THREE.Group();
    const s = 0.7 + ((i * 37) % 10) * 0.06;
    pine.position.set(tx, 0, tz);
    pine.scale.setScalar(s);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.11, 0.45, 6),
      new THREE.MeshStandardMaterial({ color: '#4A372B', roughness: 0.95 })
    );
    trunk.position.y = 0.22;
    pine.add(trunk);

    for (let t = 0; t < 3; t++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.72 - t * 0.16, 0.95 - t * 0.12, 8), pineMat);
      cone.position.y = 0.75 + t * 0.56;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.45 - t * 0.1, 0.34, 8), pineSnowMat);
      cap.position.y = 1.08 + t * 0.56;
      pine.add(cone, cap);

      // Sparkling festive bulbs nestled around foliage tiers
      const bulbsOnTier = t === 0 ? 3 : 2;
      for (let b = 0; b < bulbsOnTier; b++) {
        const ba = (b / bulbsOnTier) * Math.PI * 2 + i * 0.7 + t * 1.1;
        const br = (0.64 - t * 0.14);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.052, 6, 6), bulbMats[(i + b + t) % bulbMats.length]);
        bulb.position.set(Math.cos(ba) * br, 0.56 + t * 0.56, Math.sin(ba) * br);
        pine.add(bulb);
      }
    }
    if (i % 3 === 0) {
      const topStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), starMat);
      topStar.position.y = 2.34;
      pine.add(topStar);
    }
    group.add(pine);
  }

  // Soft snow mound accents on outer edge
  const moundCount = hasRing2 ? 16 : 12;
  const moundBaseR = hasRing2 ? 16.5 : 12.2;
  const moundStepR = hasRing2 ? 0.85 : 0.8;
  for (let i = 0; i < moundCount; i++) {
    const a = (i / moundCount) * Math.PI * 2 + 0.2;
    const r = moundBaseR + (i % 2) * moundStepR;
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1.1 + (i % 3) * 0.35, 16, 10), snowMat);
    mound.scale.set(1.4, 0.32, 1.1);
    mound.position.set(Math.cos(a) * r, -0.05, Math.sin(a) * r);
    group.add(mound);
  }

  return group;
}
