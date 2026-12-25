import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { TOWN_CONFIG } from '../config/townConfig';
import { buildArchitecturalMesh, createDoorDecor } from '../scene/buildHouses';
import { createOrnamentMesh } from '../scene/buildChristmasTree';
import type { DoorDecor, HouseStyle, OrnamentType } from '../types/town';

interface ThreePreviewCanvasProps {
  mode: 'house' | 'decor' | 'ornament';
  houseStyle?: HouseStyle;
  doorDecor?: DoorDecor;
  ornamentType?: OrnamentType;
  height?: number;
  label?: string;
}

export function ThreePreviewCanvas({
  mode,
  houseStyle = 'jiangnan',
  doorDecor = 'snowman',
  ornamentType = 'snow_globe',
  height = 190,
  label,
}: ThreePreviewCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stageGroupRef = useRef<THREE.Group | null>(null);
  const dragRef = useRef({ dragging: false, lastX: 0, rotY: mode === 'house' ? 0.5 : 0.25 });

  // Create WebGL renderer once per preview stage
  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const width = Math.max(180, container.clientWidth || 320);
    const camera = new THREE.PerspectiveCamera(
      mode === 'house' ? 34 : 32,
      width / height,
      0.1,
      50
    );

    if (mode === 'house') {
      camera.position.set(0, 2.55, 6.4);
      camera.lookAt(0, 1.18, 0);
    } else if (mode === 'decor') {
      camera.position.set(0, 0.65, 1.85);
      camera.lookAt(0, 0.28, 0);
    } else {
      camera.position.set(0, 0.12, 1.35);
      camera.lookAt(0, 0.04, 0);
    }

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight('#B4D0EE', '#1E2C45', 1.15);
    const key = new THREE.DirectionalLight('#FFE4B8', 1.35);
    key.position.set(3.5, 5, 4);
    const rim = new THREE.DirectionalLight('#86C6E8', 0.65);
    rim.position.set(-4, 2.5, -3);
    scene.add(hemi, key, rim);

    const stageGroup = new THREE.Group();
    stageGroupRef.current = stageGroup;
    scene.add(stageGroup);

    const dom = renderer.domElement;
    const onDown = (e: PointerEvent) => {
      dragRef.current.dragging = true;
      dragRef.current.lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current.dragging) return;
      const dx = e.clientX - dragRef.current.lastX;
      dragRef.current.lastX = e.clientX;
      dragRef.current.rotY += dx * 0.012;
    };
    const onUp = () => {
      dragRef.current.dragging = false;
    };
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(160, container.clientWidth || 320);
      camera.aspect = w / height;
      camera.updateProjectionMatrix();
      renderer.setSize(w, height);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!dragRef.current.dragging) {
        dragRef.current.rotY += dt * (mode === 'ornament' ? 0.85 : 0.42);
      }
      stageGroup.rotation.y = dragRef.current.rotY;
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (dom.parentElement === container) {
        container.removeChild(dom);
      }
    };
  }, [mode, height]);

  // Swap actual 3D model cleanly whenever selection changes
  useEffect(() => {
    const group = stageGroupRef.current;
    if (!group) return;
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }

    if (mode === 'house') {
      dragRef.current.rotY = mode === 'house' ? 0.36 : 0.25;
      const snowMat = new THREE.MeshStandardMaterial({ color: TOWN_CONFIG.palette.snowBase, roughness: 0.9 });
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(1.48, 1.6, 0.14, 28),
        new THREE.MeshStandardMaterial({ color: '#8EA2B6', roughness: 0.88 })
      );
      plinth.position.y = 0.05;
      const snowTop = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.48, 0.06, 28), snowMat);
      snowTop.position.y = 0.12;
      const { group: arch } = buildArchitecturalMesh(houseStyle);
      arch.position.y = 0.14;
      const decor = createDoorDecor(doorDecor);
      decor.position.set(0.84, 0.14, 0.72);
      group.add(plinth, snowTop, arch, decor);
    } else if (mode === 'decor') {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.52, 0.08, 24),
        new THREE.MeshStandardMaterial({ color: TOWN_CONFIG.palette.snowBase, roughness: 0.88 })
      );
      base.position.y = 0;
      const decor = createDoorDecor(doorDecor);
      decor.position.y = 0.04;
      decor.scale.setScalar(1.38);
      group.add(base, decor);
    } else {
      const orn = createOrnamentMesh(ornamentType, false);
      orn.scale.setScalar(1.55);
      group.add(orn);
    }
  }, [mode, houseStyle, doorDecor, ornamentType]);

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height,
        borderRadius: 14,
        overflow: 'hidden',
        border: '1px solid rgba(246, 208, 122, 0.28)',
        background:
          'radial-gradient(circle at 50% 35%, rgba(44, 72, 110, 0.55) 0%, rgba(10, 17, 32, 0.92) 78%)',
        cursor: 'grab',
      }}
    >
      <div ref={hostRef} style={{ width: '100%', height: '100%' }} />
      {label && (
        <div
          style={{
            position: 'absolute',
            left: 10,
            bottom: 8,
            padding: '3px 9px',
            borderRadius: 999,
            background: 'rgba(8, 13, 25, 0.72)',
            border: '1px solid rgba(246, 208, 122, 0.22)',
            fontSize: 11,
            color: '#FCE9B8',
            pointerEvents: 'none',
          }}
        >
          {label}
        </div>
      )}
    </div>
  );
}
