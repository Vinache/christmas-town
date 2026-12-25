import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import * as THREE from 'three';
import { TOWN_CONFIG, formatCityLabel, getHouseStyleMeta, getSlotPosition, getTreeStage } from '../config/townConfig';
import { getHouseRitualBySlot, type HouseRitualFxType } from '../config/houseRituals';
import type { GalaxyPhotoItem, GiftBox, PhotoScreenRect, Resident, TreeMessage } from '../types/town';
import { buildChristmasTree, type ChristmasTreeHandle } from './buildChristmasTree';
import {
  buildChristmasSkyEffects,
  buildFestiveStreets,
  type ChristmasSkyHandle,
  type FestiveStreetsHandle,
} from './buildChristmasDecor';
import { buildDistantStars, buildEnvironment, buildSkyDome } from './buildEnvironment';
import { buildTownHouses, type EmptySlotEntry, type HouseEntry } from './buildHouses';
import { HouseRitualFxRunner } from './houseRitualsFx';
import { FireworkFilamentSystem, LightWaveEffect, SnowSystem, createSoftGlowTexture } from './particles';

export interface TownSceneHandle {
  captureSnapshot: () => string | null;
  focusHouse: (residentId: string, elevatedForAction?: boolean) => void;
  focusTree: () => void;
  resetCamera: () => void;
  triggerShake: () => void;
  triggerCelebration: () => void;
  spawnButterflies: () => void;
  setGalaxyScatter: (scatter: boolean) => void;
  playHouseRitual: (residentId: string, fxType: HouseRitualFxType, accentColor?: string) => void;
  getGalaxyPhotoRect: (photoIndex: number) => PhotoScreenRect | null;
  pulseGalaxyPhoto: (photoIndex: number) => void;
  triggerHouseEffect: (
    residentId: string,
    effect: 'sweep_snow' | 'add_firewood' | 'footprints' | 'leave_note'
  ) => void;
}

interface TownSceneProps {
  residents: Resident[];
  treeMessages: TreeMessage[];
  gifts: GiftBox[];
  galaxyPhotos: GalaxyPhotoItem[];
  highlightEmptySlots: boolean;
  selectedSlot: { ringIndex: number; slotIndex: number } | null;
  focusedHouseId: string | null;
  galaxyMode: boolean;
  activeGalaxyPhotoIndex: number | null;
  onGalaxyModeChange: (next: boolean) => void;
  onSelectGalaxyPhoto: (photoIndex: number, originRect: PhotoScreenRect | null) => void;
  onSelectHouse: (resident: Resident) => void;
  onSelectTree: (initialTab?: 'messages' | 'gifts' | 'memories', focusMessageId?: string) => void;
  onSelectEmptySlot: (ringIndex: number, slotIndex: number) => void;
}

interface LabelPos {
  id: string;
  nickname: string;
  realName: string;
  city: string;
  locationLabel: string;
  styleTag: string;
  x: number;
  y: number;
  visible: boolean;
  isFocused: boolean;
}

interface SmokePuff {
  sprite: THREE.Sprite;
  age: number;
  life: number;
  driftX: number;
  driftZ: number;
  riseSpeed: number;
  startScale: number;
  endScale: number;
}

interface BurstParticle {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  gravity: number;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
}

interface FlyingEnvelope {
  mesh: THREE.Mesh;
  start: THREE.Vector3;
  end: THREE.Vector3;
  age: number;
  duration: number;
  entry: HouseEntry;
}

function createHeartSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#F5A3BE';
  ctx.beginPath();
  const x = size / 2;
  const y = size / 2 + 2;
  ctx.moveTo(x, y + 12);
  ctx.bezierCurveTo(x - 22, y - 2, x - 22, y - 22, x, y - 10);
  ctx.bezierCurveTo(x + 22, y - 22, x + 22, y - 2, x, y + 12);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export const TownScene = forwardRef<TownSceneHandle, TownSceneProps>(function TownScene(
  {
    residents,
    treeMessages,
    gifts,
    galaxyPhotos,
    highlightEmptySlots,
    selectedSlot,
    focusedHouseId,
    galaxyMode,
    activeGalaxyPhotoIndex,
    onGalaxyModeChange,
    onSelectGalaxyPhoto,
    onSelectHouse,
    onSelectTree,
    onSelectEmptySlot,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const envGroupRef = useRef<THREE.Group | null>(null);
  const skyEffectsRef = useRef<ChristmasSkyHandle | null>(null);
  const festiveStreetsRef = useRef<FestiveStreetsHandle | null>(null);
  const treeRef = useRef<ChristmasTreeHandle | null>(null);
  const housesGroupRef = useRef<THREE.Group | null>(null);
  const houseEntriesRef = useRef<HouseEntry[]>([]);
  const emptySlotEntriesRef = useRef<EmptySlotEntry[]>([]);
  const fireworksRef = useRef<FireworkFilamentSystem | null>(null);
  const lightWaveRef = useRef<LightWaveEffect | null>(null);
  const fxGroupRef = useRef<THREE.Group | null>(null);
  const ritualRunnerRef = useRef<HouseRitualFxRunner | null>(null);
  const smokePuffsRef = useRef<SmokePuff[]>([]);
  const burstParticlesRef = useRef<BurstParticle[]>([]);
  const flyingEnvelopesRef = useRef<FlyingEnvelope[]>([]);
  const smokeTexRef = useRef<THREE.CanvasTexture | null>(null);
  const snowBurstTexRef = useRef<THREE.CanvasTexture | null>(null);
  const heartTexRef = useRef<THREE.CanvasTexture | null>(null);

  const [labels, setLabels] = useState<LabelPos[]>([]);

  const camState = useRef({
    radius: TOWN_CONFIG.camera.overviewRadius,
    theta: 0.45,
    polar: TOWN_CONFIG.camera.overviewPolar,
    target: new THREE.Vector3(0, TOWN_CONFIG.camera.overviewTargetY, 0),
    desiredRadius: TOWN_CONFIG.camera.overviewRadius,
    desiredTheta: 0.45,
    desiredPolar: TOWN_CONFIG.camera.overviewPolar,
    desiredTarget: new THREE.Vector3(0, TOWN_CONFIG.camera.overviewTargetY, 0),
    velTheta: 0,
    isDragging: false,
    autoRotate: true,
    lastInteractAt: 0,
    focusLocked: false,
  });

  const residentsRef = useRef(residents);
  residentsRef.current = residents;
  const hasRing2 =
    residents.filter((r) => r.ringIndex === 0).length >= TOWN_CONFIG.ring1Slots ||
    residents.some((r) => r.ringIndex >= 1);
  const hasRing2Ref = useRef(hasRing2);
  hasRing2Ref.current = hasRing2;
  const getOverviewRadius = () =>
    hasRing2Ref.current ? TOWN_CONFIG.camera.overviewRadiusExpanded : TOWN_CONFIG.camera.overviewRadius;
  const callbacksRef = useRef({
    onSelectHouse,
    onSelectTree,
    onSelectEmptySlot,
    onGalaxyModeChange,
    onSelectGalaxyPhoto,
  });
  callbacksRef.current = {
    onSelectHouse,
    onSelectTree,
    onSelectEmptySlot,
    onGalaxyModeChange,
    onSelectGalaxyPhoto,
  };
  const focusedHouseIdRef = useRef(focusedHouseId);
  focusedHouseIdRef.current = focusedHouseId;
  const galaxyModeRef = useRef(galaxyMode);
  galaxyModeRef.current = galaxyMode;

  useEffect(() => {
    treeRef.current?.setScatterTarget(galaxyMode ? 1 : 0);
  }, [galaxyMode]);

  const spawnSnowBurstAt = (pos: THREE.Vector3, count = 14) => {
    const fxGroup = fxGroupRef.current;
    const tex = snowBurstTexRef.current;
    if (!fxGroup || !tex) return;
    for (let i = 0; i < count; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: tex,
          transparent: true,
          opacity: 0.94,
          depthWrite: false,
        })
      );
      sp.position.copy(pos).add(
        new THREE.Vector3((Math.random() - 0.5) * 0.28, (Math.random() - 0.3) * 0.16, (Math.random() - 0.5) * 0.28)
      );
      fxGroup.add(sp);
      burstParticlesRef.current.push({
        sprite: sp,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 1.9,
          0.7 + Math.random() * 1.0,
          (Math.random() - 0.5) * 1.9
        ),
        gravity: 2.3,
        age: 0,
        life: 0.72 + Math.random() * 0.38,
        startScale: 0.24,
        endScale: 0.05,
      });
    }
  };

  const spawnChimneyFirewoodBurst = (entry: HouseEntry) => {
    const fxGroup = fxGroupRef.current;
    if (!fxGroup) return;
    entry.hasFirewood = true;
    if (smokeTexRef.current) {
      for (let i = 0; i < 8; i++) {
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: smokeTexRef.current,
            transparent: true,
            opacity: 0.68,
            depthWrite: false,
          })
        );
        sp.position.copy(entry.chimneyWorldPos).add(new THREE.Vector3(0, i * 0.14, 0));
        fxGroup.add(sp);
        smokePuffsRef.current.push({
          sprite: sp,
          age: 0,
          life: 3.5 + Math.random() * 0.8,
          driftX: (Math.random() - 0.5) * 0.24,
          driftZ: (Math.random() - 0.5) * 0.24,
          riseSpeed: 0.74 + Math.random() * 0.25,
          startScale: 0.35,
          endScale: 1.28,
        });
      }
    }
    if (heartTexRef.current) {
      for (let i = 0; i < 10; i++) {
        const hp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: heartTexRef.current,
            transparent: true,
            opacity: 0.96,
            depthWrite: false,
          })
        );
        hp.position.copy(entry.chimneyWorldPos).add(
          new THREE.Vector3((Math.random() - 0.5) * 0.22, i * 0.1, (Math.random() - 0.5) * 0.22)
        );
        fxGroup.add(hp);
        burstParticlesRef.current.push({
          sprite: hp,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 0.5,
            0.95 + Math.random() * 0.62,
            (Math.random() - 0.5) * 0.5
          ),
          gravity: -0.1,
          age: 0,
          life: 2.1 + Math.random() * 0.7,
          startScale: 0.28,
          endScale: 0.15,
        });
      }
    }
  };

  const focusHouseImpl = (residentId: string, elevatedForAction = false) => {
    const r = residentsRef.current.find((item) => item.id === residentId);
    if (!r) return;
    const pos = getSlotPosition(r.ringIndex, r.slotIndex);
    const cs = camState.current;
    cs.focusLocked = true;
    cs.autoRotate = false;
    cs.desiredTarget.set(pos.x * 0.95, elevatedForAction ? 0.95 : 1.05, pos.z * 0.95);
    const dir = new THREE.Vector3(-pos.x, 0, -pos.z).normalize();
    const angleFromTargetToCam = Math.atan2(dir.x, dir.z);
    cs.desiredTheta = angleFromTargetToCam + (elevatedForAction ? 0.18 : 0.24);
    cs.desiredPolar = elevatedForAction ? 0.88 : 1.04;
    cs.desiredRadius = elevatedForAction ? 5.85 : 6.8;
  };

  const focusTreeImpl = () => {
    const stage = getTreeStage(residentsRef.current.length);
    const cs = camState.current;
    cs.focusLocked = true;
    cs.autoRotate = false;
    cs.desiredTarget.set(0, stage.height * 0.44, 0);
    cs.desiredRadius = 11.4;
    cs.desiredPolar = 1.12;
  };

  const resetCameraImpl = () => {
    const cs = camState.current;
    cs.focusLocked = false;
    cs.autoRotate = true;
    cs.desiredTarget.set(0, TOWN_CONFIG.camera.overviewTargetY, 0);
    cs.desiredRadius = getOverviewRadius();
    cs.desiredPolar = TOWN_CONFIG.camera.overviewPolar;
  };

  const computePhotoScreenRect = (photoIndex: number): PhotoScreenRect | null => {
    const frame = treeRef.current?.photoFrames[photoIndex];
    const camera = cameraRef.current;
    const renderer = rendererRef.current;
    if (!frame || !camera || !renderer) return null;

    frame.updateWorldMatrix(true, false);
    const rect = renderer.domElement.getBoundingClientRect();
    const projectLocal = (lx: number, ly: number, lz: number) => {
      const v = new THREE.Vector3(lx, ly, lz).applyMatrix4(frame.matrixWorld).project(camera);
      return {
        x: rect.left + (v.x * 0.5 + 0.5) * rect.width,
        y: rect.top + (-v.y * 0.5 + 0.5) * rect.height,
        z: v.z,
      };
    };
    const center = projectLocal(0, 0, 0);
    if (!Number.isFinite(center.z) || center.z > 1 || center.z < -1) return null;

    const tl = projectLocal(-0.71, 0.54, 0);
    const tr = projectLocal(0.71, 0.54, 0);
    const bl = projectLocal(-0.71, -0.54, 0);
    const br = projectLocal(0.71, -0.54, 0);
    const pts = [tl, tr, bl, br];
    if (pts.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return null;

    const minX = Math.min(...pts.map((p) => p.x));
    const maxX = Math.max(...pts.map((p) => p.x));
    const minY = Math.min(...pts.map((p) => p.y));
    const maxY = Math.max(...pts.map((p) => p.y));
    const rawAngle = (Math.atan2(tr.y - tl.y, tr.x - tl.x) * 180) / Math.PI;
    const rotateDeg = THREE.MathUtils.clamp(Number.isFinite(rawAngle) ? rawAngle : 0, -22, 22);

    return {
      x: minX,
      y: minY,
      width: Math.max(48, maxX - minX),
      height: Math.max(36, maxY - minY),
      rotateDeg,
    };
  };

  useImperativeHandle(ref, () => ({
    captureSnapshot: () => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (!renderer || !scene || !camera) return null;
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/png');
    },
    focusHouse: focusHouseImpl,
    focusTree: focusTreeImpl,
    resetCamera: resetCameraImpl,
    triggerShake: () => {
      treeRef.current?.shake();
      if (fireworksRef.current) {
        const h = treeRef.current?.currentHeight ?? 5.8;
        fireworksRef.current.spawnCluster(new THREE.Vector3(0, h * 0.72, 0), 34, 1.05);
      }
    },
    triggerCelebration: () => {
      lightWaveRef.current?.trigger();
      treeRef.current?.triggerPulse();
      treeRef.current?.spawnButterflies(10);
      if (fireworksRef.current) {
        const h = treeRef.current?.currentHeight ?? 6;
        fireworksRef.current.spawnCluster(new THREE.Vector3(0, h + 0.6, 0), 42, 1.25);
        setTimeout(() => {
          fireworksRef.current?.spawnCluster(new THREE.Vector3(2.8, h * 0.9, 1.5), 32, 1.1);
          fireworksRef.current?.spawnCluster(new THREE.Vector3(-2.6, h * 0.85, -1.8), 32, 1.1);
        }, 420);
      }
    },
    spawnButterflies: () => {
      treeRef.current?.spawnButterflies(9);
    },
    setGalaxyScatter: (scatter: boolean) => {
      treeRef.current?.setScatterTarget(scatter ? 1 : 0);
    },
    playHouseRitual: (residentId, fxType, accentColor) => {
      const entry = houseEntriesRef.current.find((h) => h.resident.id === residentId);
      if (!entry || !ritualRunnerRef.current) return;
      ritualRunnerRef.current.play(entry, fxType, accentColor);
    },
    getGalaxyPhotoRect: computePhotoScreenRect,
    pulseGalaxyPhoto: (photoIndex: number) => {
      const frame = treeRef.current?.photoFrames[photoIndex];
      if (!frame || !treeRef.current) return;
      frame.updateWorldMatrix(true, false);
      const wp = new THREE.Vector3();
      frame.getWorldPosition(wp);
      treeRef.current.triggerPulse(wp);
      fireworksRef.current?.spawnCluster(wp, 12, 0.45);
    },
    triggerHouseEffect: (residentId, effect) => {
      const entry = houseEntriesRef.current.find((h) => h.resident.id === residentId);
      const fxGroup = fxGroupRef.current;
      if (!entry || !fxGroup) return;

      if (effect === 'leave_note') {
        const envMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.18, 0.03),
          new THREE.MeshBasicMaterial({ color: '#FAF3E4' })
        );
        const start = entry.mailboxWorldPos.clone().add(new THREE.Vector3(0, 1.8, 0));
        envMesh.position.copy(start);
        fxGroup.add(envMesh);
        flyingEnvelopesRef.current.push({
          mesh: envMesh,
          start,
          end: entry.mailboxWorldPos.clone(),
          age: 0,
          duration: 0.85,
          entry,
        });
        return;
      }

      const ritual = getHouseRitualBySlot(entry.resident.houseStyle, effect);
      ritualRunnerRef.current?.play(entry, ritual.fxType, ritual.accentColor);
    },
  }));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#0F1A30', 0.0125);
    sceneRef.current = scene;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.5, 160);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;
    container.appendChild(renderer.domElement);

    const hemiLight = new THREE.HemisphereLight('#90B0D8', '#1A2438', 0.96);
    scene.add(hemiLight);

    const moonLight = new THREE.DirectionalLight('#D2E4F8', 1.0);
    moonLight.position.set(14, 24, 10);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(1024, 1024);
    const d = 21;
    moonLight.shadow.camera.left = -d;
    moonLight.shadow.camera.right = d;
    moonLight.shadow.camera.top = d;
    moonLight.shadow.camera.bottom = -d;
    scene.add(moonLight);

    const treeGlowLight = new THREE.PointLight('#90E2FF', 2.4, 24, 1.4);
    treeGlowLight.position.set(0, 3.8, 0);
    scene.add(treeGlowLight);

    const rimFill = new THREE.DirectionalLight('#7B9CC4', 0.38);
    rimFill.position.set(-16, 10, -14);
    scene.add(rimFill);

    scene.add(buildSkyDome(), buildDistantStars());

    const skyEffects = buildChristmasSkyEffects();
    skyEffectsRef.current = skyEffects;
    scene.add(skyEffects.group);

    const snow = new SnowSystem(680);
    scene.add(snow.points);

    const fireworks = new FireworkFilamentSystem();
    fireworksRef.current = fireworks;
    scene.add(fireworks.group);

    const lightWave = new LightWaveEffect();
    lightWaveRef.current = lightWave;
    scene.add(lightWave.mesh);

    const fxGroup = new THREE.Group();
    fxGroupRef.current = fxGroup;
    scene.add(fxGroup);

    smokeTexRef.current = createSoftGlowTexture(
      'rgba(240, 245, 252, 0.56)',
      'rgba(218, 228, 240, 0.24)',
      'rgba(218, 228, 240, 0)'
    );
    snowBurstTexRef.current = createSoftGlowTexture(
      'rgba(255, 255, 255, 0.96)',
      'rgba(221, 233, 245, 0.55)',
      'rgba(221, 233, 245, 0)'
    );
    heartTexRef.current = createHeartSpriteTexture();

    const ritualRunner = new HouseRitualFxRunner(fxGroup, {
      onSpawnSmoke: (entry) => spawnChimneyFirewoodBurst(entry),
      onSpawnSnowBurst: (pos, count) => spawnSnowBurstAt(pos, count),
    });
    ritualRunnerRef.current = ritualRunner;

    // Multi-touch & Pointer Gesture Controller
    const dom = renderer.domElement;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let movedDist = 0;
    let lastTapTime = 0;
    let lastTapPos = { x: 0, y: 0 };
    let longPressTimer: number | null = null;
    const activePointers = new Map<number, { x: number; y: number }>();
    let lastPinchDist = 0;
    let initialPinchDist = 0;
    let lastPanMid = { x: 0, y: 0 };

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const setRay = (clientX: number, clientY: number) => {
      const rect = dom.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
    };

    const performPick = (clientX: number, clientY: number, isDoubleTap = false) => {
      setRay(clientX, clientY);

      // Galaxy Memory Mode: ONLY floating photos are interactive; clicking the center tree does nothing!
      if (galaxyModeRef.current) {
        if (treeRef.current) {
          treeRef.current.photoGalleryGroup.updateMatrixWorld(true);
          const photoHits = raycaster.intersectObjects(treeRef.current.photoMeshes, true);
          if (photoHits.length > 0) {
            const pIdx = Number(photoHits[0].object.userData?.photoIndex);
            if (Number.isFinite(pIdx)) {
              const originRect = computePhotoScreenRect(pIdx);
              treeRef.current.triggerPulse(photoHits[0].point);
              fireworksRef.current?.spawnCluster(photoHits[0].point, 14, 0.52);
              callbacksRef.current.onSelectGalaxyPhoto(pIdx, originRect);
              return;
            }
          }
        }
        if (isDoubleTap) resetCameraImpl();
        return;
      }

      const pickTargets: THREE.Object3D[] = [];
      for (const h of houseEntriesRef.current) pickTargets.push(h.hitTarget);
      for (const s of emptySlotEntriesRef.current) pickTargets.push(s.group);
      if (treeRef.current) {
        for (const o of treeRef.current.ornamentMeshes) pickTargets.push(o.mesh);
        for (const g of treeRef.current.giftMeshes) pickTargets.push(g.mesh);
        pickTargets.push(...treeRef.current.hitMeshes);
      }
      const hits = raycaster.intersectObjects(pickTargets, true);
      if (hits.length === 0) {
        if (isDoubleTap) resetCameraImpl();
        return;
      }

      const data = hits[0].object.userData || {};
      if (data.kind === 'tree' && isDoubleTap) {
        callbacksRef.current.onGalaxyModeChange(!galaxyModeRef.current);
        treeRef.current?.triggerPulse(hits[0].point);
        return;
      }
      if (data.kind === 'house' && data.residentId) {
        const found = residentsRef.current.find((r) => r.id === data.residentId);
        if (found) callbacksRef.current.onSelectHouse(found);
      } else if (data.kind === 'slot') {
        callbacksRef.current.onSelectEmptySlot(Number(data.ringIndex || 0), Number(data.slotIndex || 0));
      } else if (data.kind === 'ornament') {
        callbacksRef.current.onSelectTree('messages', String(data.messageId || ''));
      } else if (data.kind === 'gift') {
        treeRef.current?.spawnButterflies(7);
        callbacksRef.current.onSelectTree('gifts');
      } else if (data.kind === 'tree') {
        treeRef.current?.triggerPulse(hits[0].point);
        callbacksRef.current.onSelectTree('messages');
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (longPressTimer) {
        window.clearTimeout(longPressTimer);
        longPressTimer = null;
      }

      if (activePointers.size === 1) {
        downX = lastX = e.clientX;
        downY = lastY = e.clientY;
        movedDist = 0;

        camState.current.isDragging = true;
        camState.current.autoRotate = false;
        camState.current.lastInteractAt = performance.now();

        // Long-press (~480ms) sends a starlight pulse wave across the Galaxy Tree
        longPressTimer = window.setTimeout(() => {
          if (movedDist < TOWN_CONFIG.camera.dragThresholdPx) {
            setRay(downX, downY);
            if (treeRef.current) {
              const hit = raycaster.intersectObjects(treeRef.current.hitMeshes, true)[0];
              if (hit) {
                treeRef.current.triggerPulse(hit.point);
                fireworksRef.current?.spawnCluster(hit.point, 26, 0.95);
              }
            }
          }
        }, 480);
      } else if (activePointers.size === 2) {
        camState.current.isDragging = false;
        const pts = Array.from(activePointers.values());
        lastPinchDist = initialPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        lastPanMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      }
      dom.setPointerCapture?.(e.pointerId);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!activePointers.has(e.pointerId)) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 2) {
        if (longPressTimer) {
          window.clearTimeout(longPressTimer);
          longPressTimer = null;
        }
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };

        // Two-finger pinch/spread zooms camera & triggers Galaxy Scatter when spread wide!
        if (lastPinchDist > 0) {
          const delta = (lastPinchDist - dist) * 0.048;
          camState.current.desiredRadius = THREE.MathUtils.clamp(
            camState.current.desiredRadius + delta,
            TOWN_CONFIG.camera.minDistance,
            TOWN_CONFIG.camera.maxDistance
          );
          if (initialPinchDist > 0 && dist / initialPinchDist > 1.55 && !galaxyModeRef.current) {
            callbacksRef.current.onGalaxyModeChange(true);
            initialPinchDist = dist;
          } else if (initialPinchDist > 0 && dist / initialPinchDist < 0.62 && galaxyModeRef.current) {
            callbacksRef.current.onGalaxyModeChange(false);
            initialPinchDist = dist;
          }
        }
        lastPinchDist = dist;

        // Two-finger lateral pan
        const pdx = mid.x - lastPanMid.x;
        const pdy = mid.y - lastPanMid.y;
        lastPanMid = mid;
        const panScale = 0.014;
        const sinT = Math.sin(camState.current.theta);
        const cosT = Math.cos(camState.current.theta);
        camState.current.desiredTarget.x = THREE.MathUtils.clamp(
          camState.current.desiredTarget.x - (pdx * cosT) * panScale,
          -6,
          6
        );
        camState.current.desiredTarget.z = THREE.MathUtils.clamp(
          camState.current.desiredTarget.z + (pdx * sinT) * panScale,
          -6,
          6
        );
        camState.current.desiredTarget.y = THREE.MathUtils.clamp(
          camState.current.desiredTarget.y + pdy * panScale,
          0.4,
          4.5
        );
        return;
      }

      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      movedDist += Math.hypot(dx, dy);

      if (movedDist > TOWN_CONFIG.camera.dragThresholdPx && longPressTimer) {
        window.clearTimeout(longPressTimer);
        longPressTimer = null;
      }

      if (camState.current.isDragging) {
        const rotSpeed = 0.0058;
        camState.current.desiredTheta -= dx * rotSpeed;
        camState.current.velTheta = -dx * rotSpeed * 0.72;
        camState.current.desiredPolar = THREE.MathUtils.clamp(
          camState.current.desiredPolar - dy * 0.0045,
          TOWN_CONFIG.camera.minPolar,
          TOWN_CONFIG.camera.maxPolar
        );
        camState.current.lastInteractAt = performance.now();
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
      if (longPressTimer) {
        window.clearTimeout(longPressTimer);
        longPressTimer = null;
      }
      if (activePointers.size === 0) {
        camState.current.isDragging = false;
        lastPinchDist = 0;
        initialPinchDist = 0;
        camState.current.lastInteractAt = performance.now();

        if (movedDist < TOWN_CONFIG.camera.dragThresholdPx) {
          const now = performance.now();
          const isDouble =
            now - lastTapTime < 310 &&
            Math.hypot(downX - lastTapPos.x, downY - lastTapPos.y) < 28;
          lastTapTime = now;
          lastTapPos = { x: downX, y: downY };
          performPick(downX, downY, isDouble);
        }
      }
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      camState.current.desiredRadius = THREE.MathUtils.clamp(
        camState.current.desiredRadius + e.deltaY * 0.012,
        TOWN_CONFIG.camera.minDistance,
        TOWN_CONFIG.camera.maxDistance
      );
      camState.current.lastInteractAt = performance.now();
    };

    dom.addEventListener('pointerdown', handlePointerDown);
    dom.addEventListener('pointermove', handlePointerMove);
    dom.addEventListener('pointerup', handlePointerUp);
    dom.addEventListener('pointercancel', handlePointerUp);
    dom.addEventListener('wheel', handleWheel, { passive: false });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      if (w < h && !camState.current.focusLocked) {
        camState.current.desiredRadius = Math.min(35, getOverviewRadius() * (h / w) * 0.78);
      }
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let smokeTimer = 0;
    let labelTick = 0;
    const projVec = new THREE.Vector3();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      const cs = camState.current;
      if (!cs.isDragging) {
        cs.desiredTheta += cs.velTheta;
        cs.velTheta *= Math.pow(0.04, dt);
        if (Math.abs(cs.velTheta) < 0.0001) cs.velTheta = 0;

        if (!cs.focusLocked && now - cs.lastInteractAt > TOWN_CONFIG.camera.idleResumeMs) {
          cs.autoRotate = true;
        }
        if (cs.autoRotate) {
          cs.desiredTheta += TOWN_CONFIG.camera.autoRotateSpeed * dt;
        }
      }

      const smooth = 1 - Math.exp(-5.5 * dt);
      cs.theta += (cs.desiredTheta - cs.theta) * smooth;
      cs.polar += (cs.desiredPolar - cs.polar) * smooth;
      cs.radius += (cs.desiredRadius - cs.radius) * smooth;
      cs.target.lerp(cs.desiredTarget, smooth);

      camera.position.set(
        cs.target.x + cs.radius * Math.sin(cs.polar) * Math.sin(cs.theta),
        cs.target.y + cs.radius * Math.cos(cs.polar),
        cs.target.z + cs.radius * Math.sin(cs.polar) * Math.cos(cs.theta)
      );
      camera.lookAt(cs.target);

      snow.update(dt, elapsed);
      skyEffectsRef.current?.update(dt, elapsed);
      festiveStreetsRef.current?.update(dt, elapsed, galaxyModeRef.current ? 1 : 0);
      const stage = getTreeStage(residentsRef.current.length);
      treeGlowLight.intensity = stage.ambientGlowIntensity * 1.15;
      treeRef.current?.update(dt, elapsed);
      fireworks.update(dt, stage.fireworkIntervalSec, treeRef.current?.currentHeight ?? 5.8);
      lightWave.update(dt);

      for (const h of houseEntriesRef.current) {
        const isFocused = h.resident.id === focusedHouseIdRef.current;
        const targetOp = isFocused ? 0.85 : 0.4 + Math.sin(elapsed * 1.4 + h.resident.slotIndex) * 0.06;
        (h.halo.material as THREE.SpriteMaterial).opacity +=
          (targetOp - (h.halo.material as THREE.SpriteMaterial).opacity) * 0.1;

        if (h.hasUnreadMail) {
          h.mailboxLetterGroup.position.y = 0.52 + Math.sin(elapsed * 3.4 + h.resident.slotIndex) * 0.04;
          (h.mailboxGlowSprite.material as THREE.SpriteMaterial).opacity =
            0.55 + Math.sin(elapsed * 3.2 + h.resident.slotIndex) * 0.26;
        }
      }
      for (const s of emptySlotEntriesRef.current) {
        s.beacon.scale.setScalar(0.88 + Math.sin(elapsed * 3.0 + s.slotIndex) * 0.18);
      }

      // Chimney smoke puffs (STRICTLY only on houses with real chimneys!)
      smokeTimer += dt;
      if (smokeTimer > 0.48 && houseEntriesRef.current.length > 0 && smokeTexRef.current) {
        smokeTimer = 0;
        const chimneyHouses = houseEntriesRef.current.filter((h) => h.hasChimney);
        if (chimneyHouses.length > 0) {
          const warmHouses = chimneyHouses.filter((h) => h.hasFirewood);
          const pool = warmHouses.length > 0 && Math.random() < 0.72 ? warmHouses : chimneyHouses;
          const picked = pool[Math.floor(Math.random() * pool.length)];
          if (smokePuffsRef.current.length < 44) {
            const sp = new THREE.Sprite(
              new THREE.SpriteMaterial({
                map: smokeTexRef.current,
                transparent: true,
                opacity: picked.hasFirewood ? 0.6 : 0.36,
                depthWrite: false,
              })
            );
            sp.position.copy(picked.chimneyWorldPos);
            const startScale = picked.hasFirewood ? 0.35 : 0.24;
            sp.scale.setScalar(startScale);
            fxGroup.add(sp);
            smokePuffsRef.current.push({
              sprite: sp,
              age: 0,
              life: picked.hasFirewood ? 4.0 : 3.2,
              driftX: (Math.random() - 0.5) * 0.2,
              driftZ: (Math.random() - 0.5) * 0.2,
              riseSpeed: picked.hasFirewood ? 0.62 : 0.44,
              startScale,
              endScale: picked.hasFirewood ? 1.24 : 0.88,
            });
          }
        }
      }
      const keptSmoke: SmokePuff[] = [];
      for (const p of smokePuffsRef.current) {
        p.age += dt;
        if (p.age >= p.life) {
          fxGroup.remove(p.sprite);
          p.sprite.material.dispose();
          continue;
        }
        const t = p.age / p.life;
        p.sprite.position.y += p.riseSpeed * dt;
        p.sprite.position.x += p.driftX * dt;
        p.sprite.position.z += p.driftZ * dt;
        p.sprite.scale.setScalar(p.startScale + t * (p.endScale - p.startScale));
        (p.sprite.material as THREE.SpriteMaterial).opacity = (1 - t) * 0.54;
        keptSmoke.push(p);
      }
      smokePuffsRef.current = keptSmoke;

      // Burst particles (snow puffs & hearts)
      const keptBursts: BurstParticle[] = [];
      for (const b of burstParticlesRef.current) {
        b.age += dt;
        if (b.age >= b.life) {
          fxGroup.remove(b.sprite);
          b.sprite.material.dispose();
          continue;
        }
        const t = b.age / b.life;
        b.vel.y -= b.gravity * dt;
        b.sprite.position.addScaledVector(b.vel, dt);
        b.sprite.scale.setScalar(b.startScale + t * (b.endScale - b.startScale));
        (b.sprite.material as THREE.SpriteMaterial).opacity = (1 - t) * 0.92;
        keptBursts.push(b);
      }
      burstParticlesRef.current = keptBursts;

      // Flying envelopes
      const keptEnv: FlyingEnvelope[] = [];
      for (const env of flyingEnvelopesRef.current) {
        env.age += dt;
        const t = Math.min(1, env.age / env.duration);
        env.mesh.position.lerpVectors(env.start, env.end, t);
        env.mesh.position.y += Math.sin(t * Math.PI) * 0.45;
        env.mesh.rotation.y += dt * 5;
        if (t >= 1) {
          fxGroup.remove(env.mesh);
          env.mesh.geometry.dispose();
          (env.mesh.material as THREE.Material).dispose();
          env.entry.mailboxLetterGroup.visible = true;
          env.entry.hasUnreadMail = true;
          (env.entry.mailboxGlowSprite.material as THREE.SpriteMaterial).opacity = 0.85;
        } else {
          keptEnv.push(env);
        }
      }
      flyingEnvelopesRef.current = keptEnv;

      ritualRunner.update(dt, elapsed);

      renderer.render(scene, camera);

      // Update projected house nameplates (hidden behind central tree)
      labelTick += dt;
      if (labelTick >= 0.065) {
        labelTick = 0;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const camDistCenter = Math.hypot(camera.position.x, camera.position.z);
        const hasFocused = Boolean(focusedHouseIdRef.current);
        const nextLabels: LabelPos[] = houseEntriesRef.current.map((entry) => {
          const pos = entry.group.position;
          const isFocused = entry.resident.id === focusedHouseIdRef.current;
          projVec.set(pos.x, isFocused ? 3.2 : 3.05, pos.z);
          projVec.project(camera);
          const inFront = projVec.z < 1 && projVec.z > -1;
          let sx = (projVec.x * 0.5 + 0.5) * w;
          let sy = (-projVec.y * 0.5 + 0.5) * h;
          if (isFocused) {
            sx = Math.max(110, Math.min(w - 110, sx));
            sy = Math.max(108, Math.min(h - 190, sy));
          }
          const dist = camera.position.distanceTo(pos);
          const dotBehindCenter =
            (pos.x * -camera.position.x + pos.z * -camera.position.z) /
            Math.max(1, camDistCenter * Math.hypot(pos.x, pos.z));
          const treeOccluded = dist > camDistCenter + 2.2 && dotBehindCenter > 0.72;
          return {
            id: entry.resident.id,
            nickname: entry.resident.nickname,
            realName: entry.resident.realName || '',
            city: entry.resident.checkinCity,
            locationLabel: formatCityLabel(entry.resident.checkinCountry, entry.resident.checkinCity),
            styleTag: getHouseStyleMeta(entry.resident.houseStyle).shortTag,
            x: sx,
            y: sy,
            visible: hasFocused
              ? !galaxyModeRef.current && isFocused && inFront
              : !galaxyModeRef.current &&
                inFront &&
                !treeOccluded &&
                dist < 42 &&
                sx > 24 &&
                sx < w - 24 &&
                sy > 24 &&
                sy < h - 24,
            isFocused,
          };
        });
        setLabels(nextLabels);
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      if (longPressTimer) window.clearTimeout(longPressTimer);
      window.removeEventListener('resize', handleResize);
      dom.removeEventListener('pointerdown', handlePointerDown);
      dom.removeEventListener('pointermove', handlePointerMove);
      dom.removeEventListener('pointerup', handlePointerUp);
      dom.removeEventListener('pointercancel', handlePointerUp);
      dom.removeEventListener('wheel', handleWheel);
      ritualRunner.disposeAll();
      ritualRunnerRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Rebuild island environment dynamically when Ring 2 unlocks
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (envGroupRef.current) scene.remove(envGroupRef.current);
    if (festiveStreetsRef.current) scene.remove(festiveStreetsRef.current.group);
    const env = buildEnvironment(hasRing2);
    scene.add(env);
    envGroupRef.current = env;
    const streets = buildFestiveStreets(hasRing2);
    scene.add(streets.group);
    festiveStreetsRef.current = streets;
    if (!camState.current.focusLocked) {
      camState.current.desiredRadius = getOverviewRadius();
    }
  }, [hasRing2]);

  // Rebuild Galaxy Particle Christmas Tree whenever residents, messages, gifts, or photos change
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (treeRef.current) scene.remove(treeRef.current.group);
    const handle = buildChristmasTree(residents.length, treeMessages, gifts, residents, galaxyPhotos);
    handle.setScatterTarget(galaxyModeRef.current ? 1 : 0);
    handle.setHiddenPhotoIndex(activeGalaxyPhotoIndex);
    scene.add(handle.group);
    treeRef.current = handle;
  }, [residents.length, treeMessages, gifts, residents, galaxyPhotos]);

  useEffect(() => {
    treeRef.current?.setHiddenPhotoIndex(activeGalaxyPhotoIndex);
  }, [activeGalaxyPhotoIndex]);

  // Rebuild houses whenever residents or slot selection changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (housesGroupRef.current) scene.remove(housesGroupRef.current);
    const built = buildTownHouses(residents, highlightEmptySlots, selectedSlot);
    scene.add(built.group);
    housesGroupRef.current = built.group;
    houseEntriesRef.current = built.houses;
    emptySlotEntriesRef.current = built.emptySlots;
  }, [residents, highlightEmptySlots, selectedSlot]);

  return (
    <div
      className="town-canvas-wrap"
      ref={containerRef}
      style={{ cursor: 'grab' }}
    >
      <div className="town-labels-layer" aria-hidden="true">
        {labels.map(
          (l) =>
            l.visible && (
              <div
                key={l.id}
                className={`town-nameplate ${l.isFocused ? 'is-focused' : ''}`}
                style={{ transform: `translate(-50%, -100%) translate(${l.x}px, ${l.y}px)` }}
              >
                {l.isFocused ? (
                  <>
                    <div className="town-nameplate-title-row">
                      <span className="town-nameplate-name">{l.nickname}</span>
                      {l.realName && (
                        <span className="town-nameplate-realname">（{l.realName}）</span>
                      )}
                    </div>
                    <div className="town-nameplate-meta-row">
                      <span className="town-nameplate-location">
                        <MapPin size={12} />
                        {l.locationLabel}
                      </span>
                      <span className="town-nameplate-style">· {l.styleTag}</span>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="town-nameplate-name">{l.nickname}</span>
                    {l.city && <span className="town-nameplate-city">{l.city}</span>}
                  </>
                )}
              </div>
            )
        )}
      </div>
    </div>
  );
});
