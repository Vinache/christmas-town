import * as THREE from 'three';
import type { HouseRitualFxType } from '../config/houseRituals';
import { createBootprintMesh, type HouseEntry } from './buildHouses';
import { createSoftGlowTexture } from './particles';

interface ActiveRitual {
  fxType: HouseRitualFxType;
  age: number;
  duration: number;
  group: THREE.Group;
  entry: HouseEntry;
  update: (t: number, dt: number, elapsed: number) => void;
  dispose: () => void;
}

function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh | THREE.Sprite;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      mesh.geometry.dispose();
    }
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else if (mat && typeof mat.dispose === 'function') {
      mat.dispose();
    }
  });
}

function createPetalTexture(inner = '#FFE5F0', outer = '#F58AB0'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.7, outer);
  grad.addColorStop(1, 'rgba(245, 138, 176, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(32, 10);
  ctx.bezierCurveTo(54, 16, 56, 46, 32, 54);
  ctx.bezierCurveTo(8, 46, 10, 16, 32, 10);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createNoteTexture(color = '#FFE08A'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  // Eighth note drawn cleanly on canvas
  ctx.beginPath();
  ctx.ellipse(24, 44, 10, 7, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(31, 14, 5, 30);
  ctx.beginPath();
  ctx.moveTo(34, 14);
  ctx.quadraticCurveTo(50, 18, 46, 34);
  ctx.quadraticCurveTo(42, 24, 34, 22);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export class HouseRitualFxRunner {
  private parent: THREE.Group;
  private active: ActiveRitual[] = [];
  private glowTex: THREE.CanvasTexture;
  private petalTex: THREE.CanvasTexture;
  private noteTex: THREE.CanvasTexture;
  private onSpawnSmoke?: (entry: HouseEntry) => void;
  private onSpawnSnowBurst?: (pos: THREE.Vector3, count: number) => void;

  constructor(
    parent: THREE.Group,
    callbacks?: {
      onSpawnSmoke?: (entry: HouseEntry) => void;
      onSpawnSnowBurst?: (pos: THREE.Vector3, count: number) => void;
    }
  ) {
    this.parent = parent;
    this.onSpawnSmoke = callbacks?.onSpawnSmoke;
    this.onSpawnSnowBurst = callbacks?.onSpawnSnowBurst;
    this.glowTex = createSoftGlowTexture(
      'rgba(255, 232, 168, 0.95)',
      'rgba(246, 184, 96, 0.36)',
      'rgba(246, 184, 96, 0)'
    );
    this.petalTex = createPetalTexture();
    this.noteTex = createNoteTexture();
  }

  public play(entry: HouseEntry, fxType: HouseRitualFxType, accentColor = '#F6D07A') {
    const group = new THREE.Group();
    // Local coordinate frame aligned with the house (front door faces +Z)
    group.position.copy(entry.group.position);
    group.quaternion.copy(entry.group.quaternion);
    this.parent.add(group);

    let ritual: ActiveRitual | null = null;

    switch (fxType) {
      case 'auto_broom_sweep':
        ritual = this.buildAutoBroomSweep(group, entry);
        break;
      case 'chimney_heart_smoke':
        ritual = this.buildChimneyHeartSmoke(group, entry);
        break;
      case 'snow_bootprints_walk':
        ritual = this.buildSnowBootprintsWalk(group, entry);
        break;
      case 'floating_red_lanterns':
        ritual = this.buildFloatingRedLanterns(group, entry, accentColor);
        break;
      case 'neon_pulse_show':
        ritual = this.buildNeonPulseShow(group, entry);
        break;
      case 'golden_cranes_orbit':
        ritual = this.buildGoldenCranesOrbit(group, entry);
        break;
      case 'sakura_snow_petals':
        ritual = this.buildSakuraSnowPetals(group, entry);
        break;
      case 'firecracker_sparkle':
        ritual = this.buildFirecrackerSparkle(group, entry, accentColor);
        break;
      case 'steaming_tea_aroma':
        ritual = this.buildSteamingTeaAroma(group, entry, accentColor);
        break;
      case 'shrine_bell_waves':
        ritual = this.buildShrineBellWaves(group, entry, accentColor);
        break;
      case 'golden_koi_pond_ripple':
        ritual = this.buildGoldenKoiPondRipple(group, entry);
        break;
      case 'azulejo_starlight_tiles':
        ritual = this.buildAzulejoStarlightTiles(group, entry);
        break;
      case 'green_castle_samurai_sparks':
        ritual = this.buildGreenCastleSparks(group, entry);
        break;
      case 'musical_notes_melody':
        ritual = this.buildMusicalNotesMelody(group, entry, accentColor);
        break;
    }

    if (ritual) {
      this.active.push(ritual);
    } else {
      this.parent.remove(group);
    }
  }

  public update(dt: number, elapsed: number) {
    const kept: ActiveRitual[] = [];
    for (const r of this.active) {
      r.age += dt;
      const t = Math.min(1, r.age / r.duration);
      r.update(t, dt, elapsed);
      if (t >= 1) {
        this.parent.remove(r.group);
        r.dispose();
        disposeObjectTree(r.group);
      } else {
        kept.push(r);
      }
    }
    this.active = kept;
  }

  public disposeAll() {
    for (const r of this.active) {
      this.parent.remove(r.group);
      r.dispose();
      disposeObjectTree(r.group);
    }
    this.active = [];
    this.glowTex.dispose();
    this.petalTex.dispose();
    this.noteTex.dispose();
  }

  // ------------------------------------------------------------------
  // 1. Auto Broom Sweep (snow-covered chimney & gable houses)
  // ------------------------------------------------------------------
  private buildAutoBroomSweep(group: THREE.Group, entry: HouseEntry): ActiveRitual {
    // Show roof snow first so the sweep visibly cleans it off
    entry.frontSnowGroup.visible = true;
    entry.sweptGroup.visible = false;
    entry.roofSnowMeshes.forEach((m) => {
      m.visible = true;
      const base = m.userData?.baseScale as THREE.Vector3 | undefined;
      if (base) m.scale.copy(base);
    });

    const broom = new THREE.Group();
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 1.15, 8),
      new THREE.MeshStandardMaterial({ color: '#9E6A3A', roughness: 0.65 })
    );
    handle.position.y = 0.6;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.07, 10),
      new THREE.MeshStandardMaterial({ color: '#F6D07A', emissive: '#F6D07A', emissiveIntensity: 0.45 })
    );
    band.position.y = 0.28;
    const bristles = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.36, 12),
      new THREE.MeshStandardMaterial({ color: '#E8C574', roughness: 0.8 })
    );
    bristles.position.y = 0.14;
    broom.add(handle, band, bristles);
    broom.rotation.z = -0.35;
    group.add(broom);

    let burstTick = 0;
    let cleanedFront = false;
    let cleanedRoofCount = 0;

    return {
      fxType: 'auto_broom_sweep',
      age: 0,
      duration: 2.65,
      group,
      entry,
      update: (t, dt) => {
        if (t < 0.62) {
          // Sweep across roof side-to-side
          const p = t / 0.62;
          const x = Math.sin(p * Math.PI * 5) * 0.88;
          const y = 2.05 - p * 0.55 + Math.abs(Math.cos(p * Math.PI * 5)) * 0.08;
          const z = 0.25 + p * 0.35;
          broom.position.set(x, y, z);
          broom.rotation.z = -0.35 + Math.cos(p * Math.PI * 5) * 0.28;

          const targetCleared = Math.floor(p * entry.roofSnowMeshes.length);
          while (cleanedRoofCount < targetCleared) {
            const m = entry.roofSnowMeshes[cleanedRoofCount];
            if (m) {
              const wp = new THREE.Vector3();
              m.getWorldPosition(wp);
              this.onSpawnSnowBurst?.(wp, 10);
              m.visible = false;
            }
            cleanedRoofCount++;
          }
        } else {
          // Sweep down across front doorstep
          const p = (t - 0.62) / 0.38;
          const x = Math.sin(p * Math.PI * 4) * 0.62;
          broom.position.set(x, 0.24, 1.02 + Math.sin(p * Math.PI) * 0.16);
          broom.rotation.z = -0.25 + Math.cos(p * Math.PI * 4) * 0.3;
          if (!cleanedFront && p > 0.35) {
            cleanedFront = true;
            entry.frontSnowGroup.visible = false;
            entry.sweptGroup.visible = true;
            this.onSpawnSnowBurst?.(entry.frontDoorWorldPos, 24);
          }
        }

        burstTick += dt;
        if (burstTick > 0.11) {
          burstTick = 0;
          const wp = new THREE.Vector3();
          broom.getWorldPosition(wp);
          this.onSpawnSnowBurst?.(wp.add(new THREE.Vector3(0, 0.08, 0)), 6);
        }

        const scaleOut = t > 0.88 ? Math.max(0.01, (1 - t) / 0.12) : 1;
        broom.scale.setScalar(scaleOut);
      },
      dispose: () => {
        entry.frontSnowGroup.visible = false;
        entry.sweptGroup.visible = true;
        entry.roofSnowMeshes.forEach((m) => (m.visible = false));
      },
    };
  }

  // ------------------------------------------------------------------
  // 2. Chimney Heart Smoke (REAL chimney houses only)
  // ------------------------------------------------------------------
  private buildChimneyHeartSmoke(group: THREE.Group, entry: HouseEntry): ActiveRitual {
    const logs: Array<{ mesh: THREE.Mesh; start: THREE.Vector3; end: THREE.Vector3; delay: number }> = [];
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.34, 8),
        new THREE.MeshStandardMaterial({ color: '#6E4226', emissive: '#FF7D33', emissiveIntensity: 0.55 })
      );
      log.rotation.z = Math.PI / 2;
      const start = new THREE.Vector3((i - 1) * 0.35, 0.55, 1.55);
      const end = new THREE.Vector3(0, 0.3, 0.55);
      log.position.copy(start);
      group.add(log);
      logs.push({ mesh: log, start, end, delay: i * 0.22 });
    }

    const warmGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: '#FFAA64',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const localChimney = entry.group.worldToLocal(entry.chimneyWorldPos.clone());
    warmGlow.position.copy(localChimney);
    warmGlow.scale.set(1.2, 1.2, 1);
    group.add(warmGlow);

    let firedSmoke = false;
    let firedSmoke2 = false;

    return {
      fxType: 'chimney_heart_smoke',
      age: 0,
      duration: 2.75,
      group,
      entry,
      update: (t) => {
        for (const l of logs) {
          const lt = THREE.MathUtils.clamp((t * 2.75 - l.delay) / 0.58, 0, 1);
          l.mesh.position.lerpVectors(l.start, l.end, lt);
          l.mesh.position.y += Math.sin(lt * Math.PI) * 0.62;
          l.mesh.rotation.x = lt * Math.PI * 3;
          l.mesh.visible = lt < 1;
        }
        if (!firedSmoke && t > 0.24) {
          firedSmoke = true;
          this.onSpawnSmoke?.(entry);
        }
        if (!firedSmoke2 && t > 0.58) {
          firedSmoke2 = true;
          this.onSpawnSmoke?.(entry);
        }
        const glowAmt = Math.sin(t * Math.PI);
        (warmGlow.material as THREE.SpriteMaterial).opacity = glowAmt * 0.85;
        warmGlow.scale.setScalar(1.1 + glowAmt * 0.75);
      },
      dispose: () => {
        entry.hasFirewood = true;
      },
    };
  }

  // ------------------------------------------------------------------
  // 3. Snow Bootprints Auto-Walk
  // ------------------------------------------------------------------
  private buildSnowBootprintsWalk(group: THREE.Group, entry: HouseEntry): ActiveRitual {
    const steps = [
      { x: -0.22, z: 1.48, angle: -0.18, isLeft: true },
      { x: 0.04, z: 1.38, angle: -0.12, isLeft: false },
      { x: -0.16, z: 1.24, angle: -0.05, isLeft: true },
      { x: 0.1, z: 1.12, angle: 0.08, isLeft: false },
      { x: -0.09, z: 0.98, angle: 0.06, isLeft: true },
      { x: 0.12, z: 0.86, angle: 0.02, isLeft: false },
      { x: -0.05, z: 0.74, angle: 0.0, isLeft: true },
    ];
    const stepMeshes = steps.map((c) => {
      const m = createBootprintMesh(c);
      m.visible = false;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.06, 0.11, 16),
        new THREE.MeshBasicMaterial({
          color: '#AEE4FF',
          transparent: true,
          opacity: 0.7,
          side: THREE.DoubleSide,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(c.x, 0.18, c.z);
      ring.visible = false;
      group.add(ring);
      return { print: m, ring, coord: c };
    });

    let stamped = 0;

    return {
      fxType: 'snow_bootprints_walk',
      age: 0,
      duration: 2.6,
      group,
      entry,
      update: (t) => {
        const shouldShow = Math.min(steps.length, Math.floor(t * (steps.length + 1.4)));
        while (stamped < shouldShow) {
          const item = stepMeshes[stamped];
          const persistent = createBootprintMesh(item.coord);
          entry.footprintsGroup.add(persistent);
          item.ring.visible = true;
          const wp = item.ring.getWorldPosition(new THREE.Vector3());
          this.onSpawnSnowBurst?.(wp, 7);
          stamped++;
        }
        stepMeshes.forEach((s, idx) => {
          if (s.ring.visible) {
            const localAge = Math.max(0, t - idx / (steps.length + 1.4));
            const pulse = 1 + Math.min(1, localAge * 4) * 1.1;
            s.ring.scale.setScalar(pulse);
            (s.ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.75 - localAge * 2.1);
          }
        });
      },
      dispose: () => {},
    };
  }

  // ------------------------------------------------------------------
  // 4. Floating Red Lanterns (孔明灯 / 红灯笼)
  // ------------------------------------------------------------------
  private buildFloatingRedLanterns(group: THREE.Group, entry: HouseEntry, colorHex: string): ActiveRitual {
    const lanterns: Array<{
      g: THREE.Group;
      baseX: number;
      baseZ: number;
      speed: number;
      delay: number;
      phase: number;
    }> = [];
    const bodyGeo = new THREE.CylinderGeometry(0.11, 0.085, 0.24, 12);
    const capGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.03, 10);

    for (let i = 0; i < 10; i++) {
      const lg = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? colorHex : '#F25A3C',
        emissive: '#FF8633',
        emissiveIntensity: 0.95,
        transparent: true,
        opacity: 0.94,
      });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      const top = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ color: '#F6D07A' }));
      top.position.y = 0.13;
      const bot = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ color: '#F6D07A' }));
      bot.position.y = -0.13;
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: '#FFB464',
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      halo.scale.set(0.75, 0.75, 1);
      lg.add(body, top, bot, halo);

      const angle = (i / 10) * Math.PI * 2 + 0.3;
      const rad = 0.75 + (i % 3) * 0.26;
      const baseX = Math.cos(angle) * rad;
      const baseZ = Math.sin(angle) * rad;
      lg.position.set(baseX, 0.65, baseZ);
      group.add(lg);
      lanterns.push({
        g: lg,
        baseX,
        baseZ,
        speed: 1.55 + (i % 3) * 0.38,
        delay: i * 0.09,
        phase: i * 1.4,
      });
    }

    return {
      fxType: 'floating_red_lanterns',
      age: 0,
      duration: 2.9,
      group,
      entry,
      update: (t, _dt, elapsed) => {
        for (const l of lanterns) {
          const lt = THREE.MathUtils.clamp((t - l.delay * 0.35) / 0.85, 0, 1);
          l.g.visible = lt > 0;
          if (lt <= 0) continue;
          const ease = 1 - Math.pow(1 - lt, 1.8);
          l.g.position.set(
            l.baseX + Math.sin(elapsed * 2.2 + l.phase) * 0.24,
            0.55 + ease * 3.8 * (l.speed / 1.8),
            l.baseZ + Math.cos(elapsed * 1.8 + l.phase) * 0.18
          );
          const fade = lt > 0.72 ? Math.max(0, (1 - lt) / 0.28) : 1;
          l.g.scale.setScalar(0.78 + Math.sin(lt * Math.PI) * 0.35);
          l.g.traverse((o) => {
            const m = (o as { material?: THREE.Material }).material as THREE.MeshStandardMaterial | THREE.SpriteMaterial;
            if (m && m.transparent) m.opacity = fade * 0.9;
          });
        }
      },
      dispose: () => {},
    };
  }

  // ------------------------------------------------------------------
  // 5. Neon Pulse Show (香港唐楼 / 东京下町)
  // ------------------------------------------------------------------
  private buildNeonPulseShow(group: THREE.Group, entry: HouseEntry): ActiveRitual {
    const cyanMat = new THREE.MeshBasicMaterial({ color: '#38F4FF', transparent: true, opacity: 0.95 });
    const pinkMat = new THREE.MeshBasicMaterial({ color: '#FF4AA8', transparent: true, opacity: 0.95 });
    const frames: THREE.Mesh[] = [];

    // Vertical & horizontal neon sign frames around front facade
    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.9, 0.08), cyanMat);
    leftBar.position.set(-1.02, 1.35, 0.98);
    const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.9, 0.08), pinkMat);
    rightBar.position.set(1.02, 1.35, 0.98);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.08, 0.08), pinkMat);
    topBar.position.set(0, 2.32, 0.98);
    const signBox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.08), cyanMat);
    signBox.position.set(0.74, 1.92, 1.18);
    frames.push(leftBar, rightBar, topBar, signBox);
    group.add(...frames);

    // Neon glow halos
    const cyanGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: '#4EF6FF',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    cyanGlow.position.set(-0.7, 1.5, 1.15);
    cyanGlow.scale.set(2.2, 2.2, 1);
    const pinkGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: '#FF56B2',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    pinkGlow.position.set(0.7, 1.6, 1.15);
    pinkGlow.scale.set(2.2, 2.2, 1);
    group.add(cyanGlow, pinkGlow);

    // Sparkle streaks
    const sparks: Array<{ sp: THREE.Sprite; vel: THREE.Vector3; base: THREE.Vector3 }> = [];
    for (let i = 0; i < 24; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: i % 2 === 0 ? '#5BF7FF' : '#FF66C4',
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      const base = new THREE.Vector3((Math.random() - 0.5) * 2.0, 0.7 + Math.random() * 1.8, 1.15);
      sp.position.copy(base);
      sp.scale.setScalar(0.24);
      group.add(sp);
      sparks.push({
        sp,
        base,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.5 + Math.random() * 0.8, 0.25 + Math.random() * 0.4),
      });
    }

    return {
      fxType: 'neon_pulse_show',
      age: 0,
      duration: 2.85,
      group,
      entry,
      update: (t) => {
        const pulse = Math.abs(Math.sin(t * Math.PI * 6));
        const fade = t > 0.78 ? Math.max(0, (1 - t) / 0.22) : Math.min(1, t * 5);
        cyanMat.opacity = (0.35 + pulse * 0.65) * fade;
        pinkMat.opacity = (0.35 + (1 - pulse) * 0.65) * fade;
        (cyanGlow.material as THREE.SpriteMaterial).opacity = pulse * 0.82 * fade;
        (pinkGlow.material as THREE.SpriteMaterial).opacity = (1 - pulse) * 0.82 * fade;
        signBox.position.x = 0.74 + Math.sin(t * Math.PI * 4) * 0.06;

        sparks.forEach((s) => {
          s.sp.position.copy(s.base).addScaledVector(s.vel, t * 1.1);
          (s.sp.material as THREE.SpriteMaterial).opacity = (1 - t) * 0.92;
          s.sp.scale.setScalar(0.28 * (1 - t * 0.45));
        });
      },
      dispose: () => {},
    };
  }

  // ------------------------------------------------------------------
  // 6. Golden Cranes Orbit (武汉黄鹤楼)
  // ------------------------------------------------------------------
  private buildGoldenCranesOrbit(group: THREE.Group, entry: HouseEntry): ActiveRitual {
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#FFE084',
      emissive: '#F5A623',
      emissiveIntensity: 0.75,
      metalness: 0.65,
      roughness: 0.28,
      side: THREE.DoubleSide,
    });
    const cranes: Array<{
      root: THREE.Group;
      wingL: THREE.Mesh;
      wingR: THREE.Mesh;
      angleOffset: number;
      radius: number;
      phase: number;
    }> = [];

    for (let i = 0; i < 6; i++) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 4), goldMat);
      body.rotation.x = Math.PI / 2;
      const wingGeo = new THREE.BufferGeometry();
      wingGeo.setAttribute(
        'position',
        new THREE.Float32BufferAttribute([0, 0, -0.06, 0.34, 0.02, 0.02, 0, 0, 0.14], 3)
      );
      wingGeo.computeVertexNormals();
      const wingL = new THREE.Mesh(wingGeo, goldMat);
      const wingR = new THREE.Mesh(wingGeo.clone(), goldMat);
      wingR.scale.x = -1;
      const aura = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: '#FFD97A',
          transparent: true,
          opacity: 0.68,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      aura.scale.set(0.55, 0.55, 1);
      root.add(body, wingL, wingR, aura);
      group.add(root);
      cranes.push({
        root,
        wingL,
        wingR,
        angleOffset: (i / 6) * Math.PI * 2,
        radius: 1.05 + (i % 2) * 0.28,
        phase: i * 0.9,
      });
    }

    const trailSprites: THREE.Sprite[] = [];
    for (let i = 0; i < 20; i++) {
      const ts = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: '#FFE499',
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      ts.scale.setScalar(0.24);
      group.add(ts);
      trailSprites.push(ts);
    }

    return {
      fxType: 'golden_cranes_orbit',
      age: 0,
      duration: 2.95,
      group,
      entry,
      update: (t, _dt, elapsed) => {
        const fade = t > 0.82 ? Math.max(0, (1 - t) / 0.18) : Math.min(1, t * 5);
        cranes.forEach((c) => {
          const ang = c.angleOffset + t * Math.PI * 2.8;
          const r = c.radius + t * 0.35;
          const y = 0.8 + t * 3.1 + Math.sin(elapsed * 5 + c.phase) * 0.12;
          c.root.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
          c.root.rotation.y = -ang;
          c.root.scale.setScalar(fade * 1.12);
          const flap = Math.sin(elapsed * 14 + c.phase) * 0.65;
          c.wingL.rotation.z = flap;
          c.wingR.rotation.z = -flap;
        });

        trailSprites.forEach((ts, idx) => {
          const backT = Math.max(0, t - (idx / trailSprites.length) * 0.25);
          const ang = (idx % 6) * (Math.PI / 3) + backT * Math.PI * 2.8 - 0.18;
          const r = 1.05 + (idx % 2) * 0.28 + backT * 0.35;
          ts.position.set(Math.cos(ang) * r, 0.8 + backT * 3.1, Math.sin(ang) * r);
          (ts.material as THREE.SpriteMaterial).opacity = fade * 0.72 * (1 - idx / trailSprites.length);
        });
      },
      dispose: () => {},
    };
  }

  // ------------------------------------------------------------------
  // 7. Sakura & Snow Petals Vortex (京都 / 东京 / 台湾 / 大阪 / 江苏 / 韩国)
  // ------------------------------------------------------------------
  private buildSakuraSnowPetals(group: THREE.Group, entry: HouseEntry): ActiveRitual {
    const petals: Array<{
      sp: THREE.Sprite;
      angle: number;
      radius: number;
      startY: number;
      fallSpeed: number;
      swirlSpeed: number;
    }> = [];
    for (let i = 0; i < 68; i++) {
      const isSnow = i % 4 === 0;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: isSnow ? this.glowTex : this.petalTex,
          color: isSnow ? '#FFFFFF' : i % 2 === 0 ? '#FFB8D2' : '#FFE0EC',
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
        })
      );
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.45 + Math.random() * 1.45;
      const startY = 1.8 + Math.random() * 2.3;
      const scale = isSnow ? 0.16 : 0.22 + Math.random() * 0.12;
      sp.scale.set(scale, scale * 0.85, 1);
      group.add(sp);
      petals.push({
        sp,
        angle,
        radius,
        startY,
        fallSpeed: 1.05 + Math.random() * 0.95,
        swirlSpeed: 1.6 + Math.random() * 1.6,
      });
    }

    return {
      fxType: 'sakura_snow_petals',
      age: 0,
      duration: 2.9,
      group,
      entry,
      update: (t) => {
        const alpha = t < 0.12 ? t / 0.12 : t > 0.78 ? Math.max(0, (1 - t) / 0.22) : 1;
        for (const p of petals) {
          const ang = p.angle + t * p.swirlSpeed * Math.PI;
          const r = p.radius * (0.85 + Math.sin(t * Math.PI * 2 + p.angle) * 0.22);
          const y = p.startY - t * p.fallSpeed * 1.5;
          p.sp.position.set(Math.cos(ang) * r, Math.max(0.22, y), Math.sin(ang) * r + 0.35);
          (p.sp.material as THREE.SpriteMaterial).opacity = alpha * 0.94;
          (p.sp.material as THREE.SpriteMaterial).rotation = ang * 1.4;
        }
      },
      dispose: () => {},
    };
  }

  // ------------------------------------------------------------------
  // 8. Firecracker Sparkle (广东 / 北京 / 香港 / 中国南方)
  // ------------------------------------------------------------------
  private buildFirecrackerSparkle(group: THREE.Group, entry: HouseEntry, accentHex: string): ActiveRitual {
    const bursts: Array<{
      sp: THREE.Sprite;
      origin: THREE.Vector3;
      vel: THREE.Vector3;
      delay: number;
    }> = [];
    const burstCenters = [
      new THREE.Vector3(-0.65, 1.15, 1.2),
      new THREE.Vector3(0.65, 1.25, 1.2),
      new THREE.Vector3(0, 2.05, 0.9),
      new THREE.Vector3(-0.4, 1.75, 1.05),
      new THREE.Vector3(0.42, 1.7, 1.05),
    ];
    const palette = [accentHex, '#FF5C4D', '#FFE07A', '#FFFFFF'];

    burstCenters.forEach((center, ci) => {
      for (let i = 0; i < 14; i++) {
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.glowTex,
            color: palette[(i + ci) % palette.length],
            transparent: true,
            opacity: 0,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          })
        );
        sp.position.copy(center);
        sp.scale.setScalar(0.26);
        group.add(sp);
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI;
        const spd = 0.8 + Math.random() * 1.25;
        bursts.push({
          sp,
          origin: center.clone(),
          vel: new THREE.Vector3(
            Math.sin(phi) * Math.cos(theta) * spd,
            Math.cos(phi) * spd * 0.9 + 0.35,
            Math.sin(phi) * Math.sin(theta) * spd
          ),
          delay: ci * 0.14,
        });
      }
    });

    return {
      fxType: 'firecracker_sparkle',
      age: 0,
      duration: 2.75,
      group,
      entry,
      update: (t) => {
        for (const b of bursts) {
          const lt = THREE.MathUtils.clamp((t - b.delay) / 0.52, 0, 1);
          if (lt <= 0 || lt >= 1) {
            b.sp.visible = false;
            continue;
          }
          b.sp.visible = true;
          b.sp.position.copy(b.origin).addScaledVector(b.vel, lt * 1.15);
          b.sp.position.y -= lt * lt * 0.65;
          b.sp.scale.setScalar(0.32 * (1 - lt * 0.6));
          (b.sp.material as THREE.SpriteMaterial).opacity = (1 - lt) * 0.98;
        }
      },
      dispose: () => {},
    };
  }

  // ------------------------------------------------------------------
  // 9. Steaming Tea Aroma (京都 / 香港 / 台湾 / 广东 / 江苏 / 北京 / 韩国 / 中国南方)
  // ------------------------------------------------------------------
  private buildSteamingTeaAroma(group: THREE.Group, entry: HouseEntry, accentHex: string): ActiveRitual {
    const cup = new THREE.Group();
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.12, 0.16, 16),
      new THREE.MeshStandardMaterial({ color: '#F7EFE0', roughness: 0.32 })
    );
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.015, 8, 20),
      new THREE.MeshStandardMaterial({ color: '#D4A858', metalness: 0.5, roughness: 0.3 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.08;
    const tea = new THREE.Mesh(
      new THREE.CircleGeometry(0.165, 16),
      new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.35 })
    );
    tea.rotation.x = -Math.PI / 2;
    tea.position.y = 0.075;
    cup.add(bowl, rim, tea);
    cup.position.set(0, 0.55, 1.24);
    group.add(cup);

    const steamWisps: Array<{ sp: THREE.Sprite; offset: number; phase: number }> = [];
    for (let i = 0; i < 18; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: i % 3 === 0 ? accentHex : '#FFF6E8',
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      sp.scale.setScalar(0.32);
      group.add(sp);
      steamWisps.push({ sp, offset: i / 18, phase: i * 1.1 });
    }

    return {
      fxType: 'steaming_tea_aroma',
      age: 0,
      duration: 2.8,
      group,
      entry,
      update: (t) => {
        const pop = t < 0.16 ? t / 0.16 : t > 0.82 ? Math.max(0, (1 - t) / 0.18) : 1;
        cup.scale.setScalar(Math.max(0.01, pop * 1.15));
        cup.position.y = 0.62 + Math.sin(t * Math.PI * 2) * 0.12;
        cup.rotation.y = t * Math.PI * 1.2;

        steamWisps.forEach((w) => {
          const wt = (t * 1.45 + w.offset) % 1;
          w.sp.position.set(
            Math.sin(wt * Math.PI * 3 + w.phase) * (0.12 + wt * 0.28),
            0.78 + wt * 1.95,
            1.24 + Math.cos(wt * Math.PI * 2 + w.phase) * 0.16
          );
          w.sp.scale.setScalar(0.24 + wt * 0.42);
          (w.sp.material as THREE.SpriteMaterial).opacity = pop * Math.sin(wt * Math.PI) * 0.68;
        });
      },
      dispose: () => {},
    };
  }

  // ------------------------------------------------------------------
  // 10. Shrine Bell Waves (京都 / 武汉 / 东京 / 湖南)
  // ------------------------------------------------------------------
  private buildShrineBellWaves(group: THREE.Group, entry: HouseEntry, accentHex: string): ActiveRitual {
    const bell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.15, 0.24, 16),
      new THREE.MeshStandardMaterial({
        color: '#F5CB6E',
        emissive: '#E0A134',
        emissiveIntensity: 0.48,
        metalness: 0.72,
        roughness: 0.25,
      })
    );
    bell.position.set(0, 1.55, 1.22);
    group.add(bell);

    const rings: Array<{ mesh: THREE.Mesh; delay: number }> = [];
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.025, 8, 36),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? accentHex : '#FFF0B8',
          transparent: true,
          opacity: 0,
        })
      );
      ring.position.set(0, 1.48, 1.22);
      group.add(ring);
      rings.push({ mesh: ring, delay: i * 0.19 });
    }

    return {
      fxType: 'shrine_bell_waves',
      age: 0,
      duration: 2.75,
      group,
      entry,
      update: (t) => {
        const fade = t > 0.8 ? Math.max(0, (1 - t) / 0.2) : 1;
        bell.rotation.z = Math.sin(t * Math.PI * 10) * 0.34 * (1 - t * 0.65);
        bell.scale.setScalar(Math.max(0.01, fade));

        rings.forEach((r) => {
          const lt = THREE.MathUtils.clamp((t - r.delay) / 0.62, 0, 1);
          r.mesh.visible = lt > 0 && lt < 1;
          if (!r.mesh.visible) return;
          r.mesh.scale.setScalar(0.6 + lt * 7.2);
          (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - lt) * 0.88;
        });
      },
      dispose: () => {},
    };
  }

  // ------------------------------------------------------------------
  // 11. Golden Koi Pond Ripple (江苏 / 大阪 / 中国江南)
  // ------------------------------------------------------------------
  private buildGoldenKoiPondRipple(group: THREE.Group, entry: HouseEntry): ActiveRitual {
    const ripples: Array<{ mesh: THREE.Mesh; delay: number }> = [];
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(
        new THREE.RingGeometry(0.18, 0.25, 32),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? '#6CE8DF' : '#C8FFF8',
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
        })
      );
      r.rotation.x = -Math.PI / 2;
      r.position.set(0, 0.18, 1.16);
      group.add(r);
      ripples.push({ mesh: r, delay: i * 0.18 });
    }

    const kois: Array<{ mesh: THREE.Group; phase: number; dir: number }> = [];
    for (let i = 0; i < 3; i++) {
      const k = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({
        color: i === 0 ? '#FF6B42' : i === 1 ? '#FFD166' : '#FAF3E4',
        emissive: i === 0 ? '#FF5C33' : '#F5A623',
        emissiveIntensity: 0.45,
      });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.24, 6, 10), mat);
      body.rotation.x = Math.PI / 2;
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.15, 4), mat);
      tail.rotation.x = -Math.PI / 2;
      tail.position.z = -0.22;
      k.add(body, tail);
      group.add(k);
      kois.push({ mesh: k, phase: i * 0.24, dir: i % 2 === 0 ? 1 : -1 });
    }

    return {
      fxType: 'golden_koi_pond_ripple',
      age: 0,
      duration: 2.85,
      group,
      entry,
      update: (t) => {
        ripples.forEach((r) => {
          const lt = THREE.MathUtils.clamp((t - r.delay) / 0.65, 0, 1);
          r.mesh.visible = lt > 0 && lt < 1;
          if (!r.mesh.visible) return;
          r.mesh.scale.setScalar(0.5 + lt * 4.5);
          (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - lt) * 0.85;
        });

        kois.forEach((k) => {
          const lt = THREE.MathUtils.clamp((t - k.phase) / 0.56, 0, 1);
          k.mesh.visible = lt > 0 && lt < 1;
          if (!k.mesh.visible) return;
          const arcY = Math.sin(lt * Math.PI) * 0.92;
          const arcX = (lt - 0.5) * 1.3 * k.dir;
          k.mesh.position.set(arcX, 0.18 + arcY, 1.15);
          k.mesh.rotation.y = k.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
          k.mesh.rotation.x = (lt - 0.5) * Math.PI * 0.9 * k.dir;
        });
      },
      dispose: () => {},
    };
  }

  // ------------------------------------------------------------------
  // 12. Azulejo Starlight Tiles (澳门葡式彩墙)
  // ------------------------------------------------------------------
  private buildAzulejoStarlightTiles(group: THREE.Group, entry: HouseEntry): ActiveRitual {
    const tiles: Array<{ mesh: THREE.Mesh; delay: number; baseY: number }> = [];
    for (let i = 0; i < 16; i++) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const isBlue = (col + row) % 2 === 0;
      const tile = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.11, 0),
        new THREE.MeshBasicMaterial({
          color: isBlue ? '#4DA8E8' : '#FAF3E4',
          transparent: true,
          opacity: 0,
        })
      );
      const baseY = 0.65 + row * 0.44;
      tile.position.set((col - 1.5) * 0.52, baseY, 1.06);
      tile.scale.set(0.9, 0.9, 0.25);
      group.add(tile);
      tiles.push({ mesh: tile, delay: (col + row) * 0.08, baseY });
    }

    return {
      fxType: 'azulejo_starlight_tiles',
      age: 0,
      duration: 2.85,
      group,
      entry,
      update: (t) => {
        tiles.forEach((tile) => {
          const lt = THREE.MathUtils.clamp((t - tile.delay) / 0.55, 0, 1);
          const alpha = lt <= 0 ? 0 : Math.sin(lt * Math.PI);
          (tile.mesh.material as THREE.MeshBasicMaterial).opacity = alpha * 0.95;
          tile.mesh.position.y = tile.baseY + lt * 0.26;
          tile.mesh.rotation.z = lt * Math.PI;
          tile.mesh.scale.setScalar(0.5 + alpha * 0.9);
        });
      },
      dispose: () => {},
    };
  }

  // ------------------------------------------------------------------
  // 13. Green Castle Samurai Sparks (大阪天守阁)
  // ------------------------------------------------------------------
  private buildGreenCastleSparks(group: THREE.Group, entry: HouseEntry): ActiveRitual {
    const sparks: Array<{
      sp: THREE.Sprite;
      angle: number;
      side: number;
      speed: number;
      delay: number;
    }> = [];
    for (let i = 0; i < 42; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: i % 3 === 0 ? '#50E3A4' : i % 3 === 1 ? '#FFD86E' : '#B8FFE0',
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      sp.scale.setScalar(0.28);
      group.add(sp);
      sparks.push({
        sp,
        angle: (i / 42) * Math.PI * 4,
        side,
        speed: 0.95 + Math.random() * 0.75,
        delay: (i % 10) * 0.05,
      });
    }

    return {
      fxType: 'green_castle_samurai_sparks',
      age: 0,
      duration: 2.9,
      group,
      entry,
      update: (t) => {
        for (const s of sparks) {
          const lt = THREE.MathUtils.clamp((t - s.delay) / 0.72, 0, 1);
          if (lt <= 0 || lt >= 1) {
            s.sp.visible = false;
            continue;
          }
          s.sp.visible = true;
          const r = 0.85 * (1 - lt * 0.55) + 0.15;
          const ang = s.angle + lt * Math.PI * 2.5 * s.side;
          s.sp.position.set(
            Math.cos(ang) * r + s.side * 0.35 * (1 - lt),
            0.7 + lt * 2.85 * s.speed,
            Math.sin(ang) * r
          );
          (s.sp.material as THREE.SpriteMaterial).opacity = Math.sin(lt * Math.PI) * 0.95;
          s.sp.scale.setScalar(0.28 + (1 - lt) * 0.14);
        }
      },
      dispose: () => {},
    };
  }

  // ------------------------------------------------------------------
  // 14. Musical Notes Melody (上海 / 山东 / 湖南 / 澳门)
  // ------------------------------------------------------------------
  private buildMusicalNotesMelody(group: THREE.Group, entry: HouseEntry, accentHex: string): ActiveRitual {
    const notes: Array<{ sp: THREE.Sprite; angle: number; delay: number; color: string }> = [];
    const colors = [accentHex, '#FFF2BE', '#9CE6FF', '#FFB8D6'];
    for (let i = 0; i < 14; i++) {
      const color = colors[i % colors.length];
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.noteTex,
          color,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      sp.scale.setScalar(0.42);
      group.add(sp);
      notes.push({ sp, angle: (i / 14) * Math.PI * 2, delay: i * 0.055, color });
    }

    return {
      fxType: 'musical_notes_melody',
      age: 0,
      duration: 2.85,
      group,
      entry,
      update: (t) => {
        for (const n of notes) {
          const lt = THREE.MathUtils.clamp((t - n.delay) / 0.65, 0, 1);
          if (lt <= 0 || lt >= 1) {
            n.sp.visible = false;
            continue;
          }
          n.sp.visible = true;
          const ang = n.angle + lt * Math.PI * 1.9;
          const r = 0.72 + lt * 0.62;
          n.sp.position.set(Math.cos(ang) * r, 0.8 + lt * 2.55, Math.sin(ang) * r + 0.25);
          const alpha = Math.sin(lt * Math.PI);
          (n.sp.material as THREE.SpriteMaterial).opacity = alpha * 0.96;
          n.sp.scale.setScalar(0.32 + alpha * 0.18);
        }
      },
      dispose: () => {},
    };
  }
}
