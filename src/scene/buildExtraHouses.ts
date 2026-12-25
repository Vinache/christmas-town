import * as THREE from 'three';
import type { HouseStyle } from '../types/town';
import {
  addRoofSnow,
  amberWindowMat,
  createChimney,
  createIcicles,
  createLantern,
  createMullionedWindow,
  snowMat,
} from './housePrimitives';

export interface ExtraArchResult {
  group: THREE.Group;
  chimneyTop: THREE.Vector3;
  roofSnowMeshes: THREE.Object3D[];
}

function createSolidSemiArch(
  radius: number,
  depth: number,
  material: THREE.Material
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-radius, 0);
  shape.absarc(0, 0, radius, Math.PI, 0, true);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 24 });
  geo.translate(0, 0, -depth / 2);
  return new THREE.Mesh(geo, material);
}

export function buildExtraArchitecturalMesh(style: HouseStyle): ExtraArchResult {
  const g = new THREE.Group();
  const roofSnowMeshes: THREE.Object3D[] = [];
  let chimneyTop = new THREE.Vector3(0.45, 2.25, -0.35);

  if (style === 'guangdong') {
    // 广东 · 西关镬耳屋 (Wok-ear twin curved gable walls + blue brick + 趟拢门 + Manchurian stained windows)
    const blueBrickMat = new THREE.MeshStandardMaterial({ color: '#586675', roughness: 0.88 });
    const wainscotMat = new THREE.MeshStandardMaterial({ color: '#8E6850', roughness: 0.86 });
    const limeMat = new THREE.MeshStandardMaterial({ color: '#F0ECE2', roughness: 0.78 });
    const tileMat = new THREE.MeshStandardMaterial({ color: '#2B3540', roughness: 0.76 });
    const redWoodMat = new THREE.MeshStandardMaterial({ color: '#8C2D26', roughness: 0.65 });

    // Main body + lower stone wainscot
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.24, 1.18), blueBrickMat);
    body.position.set(0, 0.62, 0);
    const wainscot = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.34, 1.22), wainscotMat);
    wainscot.position.set(0, 0.17, 0);
    g.add(body, wainscot);

    // Pitched dark tile roof
    const frontSlope = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.08, 0.84), tileMat);
    frontSlope.position.set(0, 1.48, 0.32);
    frontSlope.rotation.x = 0.56;
    const backSlope = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.08, 0.84), tileMat);
    backSlope.position.set(0, 1.48, -0.32);
    backSlope.rotation.x = -0.56;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.1, 0.12), limeMat);
    ridge.position.set(0, 1.72, 0);
    g.add(frontSlope, backSlope, ridge);

    // Signature twin towering solid curved Wok-Ear (镬耳) side gable walls
    [-0.82, 0.82].forEach((gx) => {
      const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.54, 1.24), blueBrickMat);
      lowerWall.position.set(gx, 0.77, 0);
      const ear = createSolidSemiArch(0.56, 0.14, blueBrickMat);
      ear.rotation.y = Math.PI / 2;
      ear.position.set(gx, 1.54, 0);
      // White lime curved crest outline (镬耳白边)
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.045, 8, 24, Math.PI), limeMat);
      rim.rotation.y = Math.PI / 2;
      rim.position.set(gx, 1.54, 0);
      const frontEdge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.54, 0.06), limeMat);
      frontEdge.position.set(gx, 0.77, 0.62);
      const backEdge = frontEdge.clone();
      backEdge.position.z = -0.62;
      g.add(lowerWall, ear, rim, frontEdge, backEdge);
    });

    // Iconic Xiguan 趟拢门 (recessed red door + 5 horizontal wooden sliding bars)
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.08), limeMat);
    doorFrame.position.set(0, 0.39, 0.6);
    const innerDoor = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.68, 0.06),
      new THREE.MeshStandardMaterial({ color: '#4B1F1C', emissive: '#FFB85C', emissiveIntensity: 0.25 })
    );
    innerDoor.position.set(0, 0.36, 0.61);
    g.add(doorFrame, innerDoor);
    for (let i = 0; i < 5; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 8), redWoodMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 0.16 + i * 0.11, 0.65);
      g.add(bar);
    }

    // Colorful Manchurian stained-glass windows (满洲窗)
    const stainColors = ['#6ED3D8', '#FFB85C', '#E06B6B'];
    [-0.48, 0.48].forEach((wx, i) => {
      const mat = new THREE.MeshStandardMaterial({
        color: stainColors[i],
        emissive: stainColors[i],
        emissiveIntensity: 0.92,
        roughness: 0.25,
      });
      const win = createMullionedWindow(0.32, 0.38, '#3B231E', 2, 2, mat);
      win.position.set(wx, 0.92, 0.6);
      g.add(win);
    });
    const upperMid = createMullionedWindow(
      0.34,
      0.24,
      '#3B231E',
      3,
      1,
      new THREE.MeshStandardMaterial({ color: '#FFB85C', emissive: '#FFB85C', emissiveIntensity: 0.95 })
    );
    upperMid.position.set(0, 1.0, 0.6);
    g.add(upperMid);

    // Front granite canopy + twin red lanterns
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.07, 0.34), tileMat);
    canopy.position.set(0, 0.82, 0.72);
    canopy.rotation.x = 0.24;
    const lL = createLantern('#D13A34', 0.82);
    lL.position.set(-0.38, 0.62, 0.8);
    const lR = createLantern('#D13A34', 0.82);
    lR.position.set(0.38, 0.62, 0.8);
    g.add(canopy, lL, lR);

    // Sweepable snow
    const sF = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 0.74), snowMat);
    sF.position.set(0, 1.54, 0.32);
    sF.rotation.x = 0.56;
    const sB = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 0.74), snowMat);
    sB.position.set(0, 1.54, -0.32);
    sB.rotation.x = -0.56;
    addRoofSnow(roofSnowMeshes, sF, g);
    addRoofSnow(roofSnowMeshes, sB, g);
    chimneyTop = new THREE.Vector3(0.45, 2.02, -0.2);
  } else if (style === 'hunan') {
    // 湖南 · 湘西吊脚楼 (Stilt timber posts + cantilevered gallery balcony + upturned double dark-tile eaves)
    const woodDarkMat = new THREE.MeshStandardMaterial({ color: '#5B3A26', roughness: 0.88 });
    const woodWarmMat = new THREE.MeshStandardMaterial({ color: '#7D4E32', roughness: 0.82 });
    const tileMat = new THREE.MeshStandardMaterial({ color: '#2B333C', roughness: 0.76 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#757E87', roughness: 0.92 });

    // Sloped stone foundation terrace
    const baseStone = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.24, 1.18), stoneMat);
    baseStone.position.set(0, 0.12, -0.04);
    g.add(baseStone);

    // Tall stilt posts (吊脚高柱) supporting elevated cabin
    [-0.72, -0.24, 0.24, 0.72].forEach((px) => {
      [0.48, -0.44].forEach((pz) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.78, 8), woodDarkMat);
        post.position.set(px, 0.42, pz);
        g.add(post);
      });
    });
    // Cross beams bracing stilts
    const brace1 = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.06, 0.06), woodDarkMat);
    brace1.position.set(0, 0.44, 0.48);
    const brace2 = brace1.clone();
    brace2.position.z = -0.44;
    g.add(brace1, brace2);

    // Lower deck + main elevated 2-story timber cabin
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.1, 1.38), woodDarkMat);
    deck.position.set(0, 0.78, 0.06);
    const cabin1 = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.72, 0.94), woodWarmMat);
    cabin1.position.set(0, 1.18, -0.08);
    const cabin2 = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.56, 0.86), woodWarmMat);
    cabin2.position.set(0, 1.84, -0.08);
    g.add(deck, cabin1, cabin2);

    // Cantilevered front 美人靠 railing balcony
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.05, 0.06), woodDarkMat);
    railTop.position.set(0, 1.08, 0.72);
    const railSideL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 1.36), woodDarkMat);
    railSideL.position.set(-0.91, 1.08, 0.06);
    const railSideR = railSideL.clone();
    railSideR.position.x = 0.91;
    g.add(railTop, railSideL, railSideR);
    for (let i = -8; i <= 8; i++) {
      const bal = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.28, 0.03), woodDarkMat);
      bal.position.set(i * 0.11, 0.94, 0.72);
      g.add(bal);
    }

    // Wooden stairs ascending to gallery
    for (let s = 0; s < 4; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.16), woodDarkMat);
      step.position.set(0, 0.2 + s * 0.18, 0.92 - s * 0.12);
      g.add(step);
    }

    // Glowing lattice windows on both levels
    [-0.36, 0.36].forEach((wx) => {
      const w1 = createMullionedWindow(0.34, 0.34, '#3F2719', 2, 2);
      w1.position.set(wx, 1.2, 0.4);
      const w2 = createMullionedWindow(0.32, 0.28, '#3F2719', 2, 2);
      w2.position.set(wx, 1.84, 0.36);
      g.add(w1, w2);
    });
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.48, 0.05), woodDarkMat);
    door.position.set(0, 1.06, 0.4);
    g.add(door);

    // Double-tier sweeping dark-tile roofs with upturned flying corners
    const eave1 = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.09, 1.48), tileMat);
    eave1.position.set(0, 1.56, 0.02);
    const roofL = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.08, 0.78), tileMat);
    roofL.position.set(0, 2.24, 0.24);
    roofL.rotation.x = 0.56;
    const roofR = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.08, 0.78), tileMat);
    roofR.position.set(0, 2.24, -0.36);
    roofR.rotation.x = -0.56;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.09, 0.11), tileMat);
    ridge.position.set(0, 2.48, -0.06);
    g.add(eave1, roofL, roofR, ridge);

    // Upturned flying corner tips (飞檐)
    [
      [-0.92, 2.12, 0.56],
      [0.92, 2.12, 0.56],
      [-0.92, 2.12, -0.68],
      [0.92, 2.12, -0.68],
    ].forEach(([cx, cy, cz]) => {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 6), tileMat);
      tip.position.set(cx, cy + 0.08, cz);
      tip.rotation.z = cx > 0 ? -0.65 : 0.65;
      g.add(tip);
    });

    // Warm lanterns under lower eaves + tiny red chili accent
    [-0.68, 0.68].forEach((lx) => {
      const l = createLantern('#D96B3A', 0.85);
      l.position.set(lx, 1.38, 0.72);
      g.add(l);
    });

    // Sweepable snow
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.07, 0.68), snowMat);
    s1.position.set(0, 2.31, 0.24);
    s1.rotation.x = 0.56;
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.07, 0.68), snowMat);
    s2.position.set(0, 2.31, -0.36);
    s2.rotation.x = -0.56;
    const s3 = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.06, 0.26), snowMat);
    s3.position.set(0, 1.62, 0.64);
    addRoofSnow(roofSnowMeshes, s1, g);
    addRoofSnow(roofSnowMeshes, s2, g);
    addRoofSnow(roofSnowMeshes, s3, g);
    chimneyTop = new THREE.Vector3(0.42, 2.48, -0.08);
  } else if (style === 'jiangsu') {
    // 江苏 · 苏州园林亭榭 (White plaster + moon-gate lattice window + double-eave flying roof + frozen jade pond)
    const plasterMat = new THREE.MeshStandardMaterial({ color: '#F2EEE5', roughness: 0.86 });
    const timberMat = new THREE.MeshStandardMaterial({ color: '#453024', roughness: 0.78 });
    const tileMat = new THREE.MeshStandardMaterial({ color: '#2B3642', roughness: 0.74 });
    const pondMat = new THREE.MeshStandardMaterial({
      color: '#5F96AB',
      emissive: '#3F7D94',
      emissiveIntensity: 0.16,
      roughness: 0.18,
      metalness: 0.18,
    });

    // Small frozen garden pond slab & Taihu rock in front right
    const pond = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.06, 20), pondMat);
    pond.scale.set(1.25, 1, 0.82);
    pond.position.set(0.42, 0.03, 0.78);
    const taihu = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.18, 0),
      new THREE.MeshStandardMaterial({ color: '#89949E', roughness: 0.9 })
    );
    taihu.scale.set(0.9, 1.4, 0.8);
    taihu.position.set(-0.62, 0.22, 0.74);
    g.add(pond, taihu);

    // Pavilion stone terrace & body
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.16, 1.18), new THREE.MeshStandardMaterial({ color: '#9DAAB8' }));
    base.position.set(0, 0.08, -0.08);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.06, 0.98), plasterMat);
    body.position.set(0, 0.69, -0.08);
    g.add(base, body);

    // Dark timber corner columns
    [-0.68, 0.68].forEach((cx) => {
      [0.42, -0.58].forEach((cz) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 1.08, 8), timberMat);
        col.position.set(cx, 0.69, cz);
        g.add(col);
      });
    });

    // Signature glowing Circular Moon-Gate Lattice Window (月洞花窗)
    const moonRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 8, 28), timberMat);
    moonRing.position.set(-0.08, 0.72, 0.43);
    const moonGlow = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), amberWindowMat);
    moonGlow.position.set(-0.08, 0.72, 0.425);
    const latH = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.025, 0.03), timberMat);
    latH.position.set(-0.08, 0.72, 0.445);
    const latV = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.58, 0.03), timberMat);
    latV.position.set(-0.08, 0.72, 0.445);
    const diamond = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 6, 4), timberMat);
    diamond.position.set(-0.08, 0.72, 0.445);
    g.add(moonRing, moonGlow, latH, latV, diamond);

    // Front curving 美人靠 timber bench
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.22), timberMat);
    bench.position.set(-0.1, 0.32, 0.52);
    g.add(bench);

    // Side glowing windows
    const sideW = createMullionedWindow(0.42, 0.4, '#453024', 2, 2);
    sideW.rotation.y = Math.PI / 2;
    sideW.position.set(0.72, 0.72, -0.08);
    const sideWL = sideW.clone();
    sideWL.position.x = -0.72;
    g.add(sideW, sideWL);

    // Double-tier sweeping Suzhou pavilion roof
    const lowerEave = new THREE.Mesh(new THREE.ConeGeometry(1.36, 0.42, 4), tileMat);
    lowerEave.rotation.y = Math.PI / 4;
    lowerEave.scale.set(1.16, 1, 0.92);
    lowerEave.position.set(0, 1.42, -0.08);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.68), plasterMat);
    neck.position.set(0, 1.62, -0.08);
    const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(1.06, 0.64, 4), tileMat);
    upperRoof.rotation.y = Math.PI / 4;
    upperRoof.scale.set(1.14, 1, 0.92);
    upperRoof.position.set(0, 2.04, -0.08);
    const finial = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#E8C574', metalness: 0.5, roughness: 0.35 })
    );
    finial.position.set(0, 2.4, -0.08);
    g.add(lowerEave, neck, upperRoof, finial);

    const lan = createLantern('#FCE9B8', 0.76);
    lan.position.set(0.56, 1.12, 0.48);
    g.add(lan);

    // Sweepable snow
    const sLow = new THREE.Mesh(new THREE.ConeGeometry(1.32, 0.26, 4), snowMat);
    sLow.rotation.y = Math.PI / 4;
    sLow.scale.set(1.14, 1, 0.9);
    sLow.position.set(0, 1.5, -0.08);
    const sHigh = new THREE.Mesh(new THREE.ConeGeometry(0.98, 0.42, 4), snowMat);
    sHigh.rotation.y = Math.PI / 4;
    sHigh.scale.set(1.12, 1, 0.9);
    sHigh.position.set(0, 2.14, -0.08);
    addRoofSnow(roofSnowMeshes, sLow, g);
    addRoofSnow(roofSnowMeshes, sHigh, g);
    chimneyTop = new THREE.Vector3(0, 2.44, -0.08);
  } else if (style === 'shanghai') {
    // 上海 · 石库门洋房 (Alternating grey/red brick + carved cream baroque arched pediment + black doors & brass rings + mansard dormer)
    const brickSlateMat = new THREE.MeshStandardMaterial({ color: '#5D6875', roughness: 0.86 });
    const brickRedMat = new THREE.MeshStandardMaterial({ color: '#A64A3E', roughness: 0.84 });
    const creamMat = new THREE.MeshStandardMaterial({ color: '#EDE4D3', roughness: 0.76 });
    const mansardMat = new THREE.MeshStandardMaterial({ color: '#2F3946', roughness: 0.72 });
    const brassMat = new THREE.MeshStandardMaterial({ color: '#E8BE5E', metalness: 0.7, roughness: 0.28 });

    // Main 2-story body with alternating red/grey horizontal brick bands
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.48, 1.06), brickSlateMat);
    body.position.set(0, 0.74, -0.06);
    g.add(body);
    for (let b = 0; b < 4; b++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.14, 1.08), brickRedMat);
      band.position.set(0, 0.22 + b * 0.36, -0.06);
      g.add(band);
    }

    // Iconic Shikumen carved stone entrance portal (巴洛克半圆门头)
    [-0.36, 0.36].forEach((px) => {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.84, 0.12), creamMat);
      pilaster.position.set(px, 0.42, 0.5);
      g.add(pilaster);
    });
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.1, 0.14), creamMat);
    lintel.position.set(0, 0.86, 0.51);
    const pediment = createSolidSemiArch(0.42, 0.12, creamMat);
    pediment.position.set(0, 0.9, 0.51);
    const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.16), creamMat);
    keystone.position.set(0, 1.26, 0.52);
    g.add(lintel, pediment, keystone);

    // Heavy black lacquer double doors + golden brass knockers (乌漆大门与铜环)
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.78, 0.06),
      new THREE.MeshStandardMaterial({ color: '#1E2228', roughness: 0.45 })
    );
    door.position.set(0, 0.39, 0.48);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.78, 0.07), brassMat);
    seam.position.set(0, 0.39, 0.485);
    [-0.1, 0.1].forEach((kx) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 12), brassMat);
      ring.position.set(kx, 0.42, 0.525);
      g.add(ring);
    });
    g.add(door, seam);

    // 2nd floor tall French glowing windows + wrought-iron balcony
    [-0.5, 0.5].forEach((wx) => {
      const w = createMullionedWindow(0.38, 0.46, '#EDE4D3', 2, 3);
      w.position.set(wx, 1.04, 0.48);
      g.add(w);
    });
    const balcFloor = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.06, 0.24), creamMat);
    balcFloor.position.set(0, 0.82, 0.58);
    const balcRail = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.18, 0.03),
      new THREE.MeshStandardMaterial({ color: '#1F262E', wireframe: true })
    );
    balcRail.position.set(0, 0.94, 0.68);
    g.add(balcFloor, balcRail);

    // Steep French Mansard slate roof + glowing dormer window (老虎窗)
    const mansard = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 1.18, 0.62, 4), mansardMat);
    mansard.rotation.y = Math.PI / 4;
    mansard.scale.set(1.16, 1, 0.86);
    mansard.position.set(0, 1.78, -0.06);
    const dormer = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.34), creamMat);
    dormer.position.set(0, 1.76, 0.44);
    const dWin = createMullionedWindow(0.28, 0.24, '#3A2820', 2, 2);
    dWin.position.set(0, 1.76, 0.62);
    const dCap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.18, 4), mansardMat);
    dCap.rotation.y = Math.PI / 4;
    dCap.position.set(0, 2.02, 0.44);
    const chim = createChimney(0.56, 1.88, -0.22, '#924238', 0.72);
    g.add(mansard, dormer, dWin, dCap, chim);

    // Sweepable snow
    const sTop = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.08, 0.86), snowMat);
    sTop.position.set(0, 2.11, -0.06);
    const sSlope = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.06, 0.44), snowMat);
    sSlope.position.set(0, 1.84, 0.36);
    sSlope.rotation.x = 0.78;
    addRoofSnow(roofSnowMeshes, sTop, g);
    addRoofSnow(roofSnowMeshes, sSlope, g);
    chimneyTop = new THREE.Vector3(0.56, 2.52, -0.22);
  } else if (style === 'shandong') {
    // 山东 · 青岛红瓦黄墙德式尖塔楼 (Red pitched tile roof + butter-yellow plaster + corner red turret + granite base)
    const yellowMat = new THREE.MeshStandardMaterial({ color: '#EAC87F', roughness: 0.84 });
    const redTileMat = new THREE.MeshStandardMaterial({ color: '#C64734', roughness: 0.68 });
    const graniteMat = new THREE.MeshStandardMaterial({ color: '#788088', roughness: 0.94 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#4E3728', roughness: 0.8 });

    // Granite plinth wall
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.34, 1.14), graniteMat);
    base.position.set(-0.08, 0.17, -0.06);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.06, 1.08), yellowMat);
    body.position.set(-0.08, 0.86, -0.06);
    g.add(base, body);

    // Signature Qingdao Red-roofed Octagonal Corner Turret
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 1.72, 8), yellowMat);
    turret.position.set(0.62, 0.86, 0.16);
    const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.34, 8), graniteMat);
    tBase.position.set(0.62, 0.17, 0.16);
    const tRoof = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.96, 8), redTileMat);
    tRoof.position.set(0.62, 2.18, 0.16);
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.032, 0.34, 6), trimMat);
    spire.position.set(0.62, 2.74, 0.16);
    g.add(turret, tBase, tRoof, spire);

    // Steep red-tile main pitched roof
    const mainL = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 0.92), redTileMat);
    mainL.position.set(-0.18, 1.66, 0.26);
    mainL.rotation.x = 0.72;
    const mainR = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 0.92), redTileMat);
    mainR.position.set(-0.18, 1.66, -0.38);
    mainR.rotation.x = -0.72;
    g.add(mainL, mainR);

    // Gable front cross-timber triangle + arched porch door + warm windows
    const porch = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.66, 0.26), graniteMat);
    porch.position.set(-0.1, 0.33, 0.56);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.54, 0.06), trimMat);
    door.position.set(-0.1, 0.28, 0.68);
    const win1 = createMullionedWindow(0.38, 0.38, '#4E3728', 2, 2);
    win1.position.set(-0.56, 0.88, 0.5);
    const win2 = createMullionedWindow(0.36, 0.34, '#4E3728', 2, 2);
    win2.position.set(-0.1, 1.06, 0.5);
    const tWin = createMullionedWindow(0.24, 0.32, '#4E3728', 2, 2);
    tWin.position.set(0.62, 1.24, 0.57);
    const tWin2 = createMullionedWindow(0.22, 0.28, '#4E3728', 1, 2);
    tWin2.position.set(0.62, 0.68, 0.57);
    const chim = createChimney(-0.62, 1.54, -0.26, '#8F3E34', 0.82);
    g.add(porch, door, win1, win2, tWin, tWin2, chim);

    // Sweepable snow on red roof & turret spire
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.07, 0.78), snowMat);
    s1.position.set(-0.18, 1.74, 0.26);
    s1.rotation.x = 0.72;
    const s2 = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.58, 8), snowMat);
    s2.position.set(0.62, 2.38, 0.16);
    addRoofSnow(roofSnowMeshes, s1, g);
    addRoofSnow(roofSnowMeshes, s2, g);
    chimneyTop = new THREE.Vector3(-0.62, 2.28, -0.26);
  } else if (style === 'wuhan') {
    // 武汉 · 黄鹤楼飞檐重阁 (3-tier octagonal golden-glazed flying eaves + vermilion lacquer columns + white marble balustrade)
    const marbleMat = new THREE.MeshStandardMaterial({ color: '#E8EDF2', roughness: 0.82 });
    const redMat = new THREE.MeshStandardMaterial({ color: '#AD2E2A', roughness: 0.6 });
    const goldTileMat = new THREE.MeshStandardMaterial({
      color: '#E3A939',
      emissive: '#8A5612',
      emissiveIntensity: 0.2,
      roughness: 0.36,
      metalness: 0.38,
    });
    const goldBrightMat = new THREE.MeshStandardMaterial({ color: '#F6D07A', metalness: 0.72, roughness: 0.24 });

    // White carved marble octagonal plinth
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.24, 0.26, 8), marbleMat);
    plinth.position.y = 0.13;
    g.add(plinth);

    const tiers = [
      { y: 0.26, coreR: 0.82, coreH: 0.62, eaveR: 1.24, eaveH: 0.28 },
      { y: 0.96, coreR: 0.62, coreH: 0.56, eaveR: 1.0, eaveH: 0.26 },
      { y: 1.62, coreR: 0.44, coreH: 0.5, eaveR: 0.78, eaveH: 0.24 },
    ];

    tiers.forEach((tier, ti) => {
      // Glowing octagonal core wall + vermilion columns
      const core = new THREE.Mesh(
        new THREE.CylinderGeometry(tier.coreR, tier.coreR * 1.04, tier.coreH, 8),
        amberWindowMat
      );
      core.position.y = tier.y + tier.coreH / 2;
      g.add(core);

      for (let c = 0; c < 8; c++) {
        const ang = (c / 8) * Math.PI * 2 + Math.PI / 8;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, tier.coreH + 0.04, 8), redMat);
        col.position.set(Math.cos(ang) * (tier.coreR + 0.02), tier.y + tier.coreH / 2, Math.sin(ang) * (tier.coreR + 0.02));
        g.add(col);
      }

      // Golden glazed flying octagonal eave roof
      const eave = new THREE.Mesh(new THREE.ConeGeometry(tier.eaveR, tier.eaveH, 8), goldTileMat);
      eave.position.y = tier.y + tier.coreH + tier.eaveH / 2 - 0.02;
      g.add(eave);

      // 8 upturned corner tips around each golden eave
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + Math.PI / 8;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 6), goldBrightMat);
        tip.position.set(Math.cos(ang) * tier.eaveR * 0.96, tier.y + tier.coreH + 0.04, Math.sin(ang) * tier.eaveR * 0.96);
        tip.rotation.z = -Math.cos(ang) * 0.6;
        tip.rotation.x = Math.sin(ang) * 0.6;
        g.add(tip);
      }

      // Snow cap layer on each golden roof tier
      const sRing = new THREE.Mesh(new THREE.ConeGeometry(tier.eaveR * 0.9, tier.eaveH * 0.62, 8), snowMat);
      sRing.position.y = tier.y + tier.coreH + tier.eaveH * 0.62;
      addRoofSnow(roofSnowMeshes, sRing, g);

      // Mini hanging golden lanterns on ground tier
      if (ti === 0) {
        [-0.55, 0.55].forEach((lx) => {
          const l = createLantern('#FFB85C', 0.72);
          l.position.set(lx, 0.78, 0.94);
          g.add(l);
        });
      }
    });

    // Gleaming golden top spire (宝顶)
    const capCone = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.42, 8), goldTileMat);
    capCone.position.y = 2.38;
    const baoding = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.06, 0.36, 8), goldBrightMat);
    baoding.position.y = 2.72;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), goldBrightMat);
    orb.position.y = 2.66;
    g.add(capCone, baoding, orb);
    chimneyTop = new THREE.Vector3(0, 2.86, 0);
  } else if (style === 'beijing') {
    // 北京 · 四合院朱红垂花门 (Grey-brick courtyard walls + bright vermilion doors with golden studs + painted beam + carved stone drums)
    const greyBrickMat = new THREE.MeshStandardMaterial({ color: '#6E7782', roughness: 0.9 });
    const tileMat = new THREE.MeshStandardMaterial({ color: '#39424D', roughness: 0.78 });
    const vermilionMat = new THREE.MeshStandardMaterial({ color: '#B82A2A', roughness: 0.55 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#F0C45A', metalness: 0.65, roughness: 0.28 });
    const jadeBeamMat = new THREE.MeshStandardMaterial({ color: '#2F6C5F', roughness: 0.6 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#BCC4CD', roughness: 0.85 });

    // Grey courtyard main house + side wing walls
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.76, 1.18, 1.02), greyBrickMat);
    body.position.set(0, 0.59, -0.14);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.96, 0.66), greyBrickMat);
    wingL.position.set(-0.82, 0.48, 0.52);
    const wingR = wingL.clone();
    wingR.position.x = 0.82;
    g.add(body, wingL, wingR);

    // Classic grey Hard-gable roof (硬山筒瓦顶)
    const frontSlope = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.1, 0.82), tileMat);
    frontSlope.position.set(0, 1.44, 0.16);
    frontSlope.rotation.x = 0.54;
    const backSlope = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.1, 0.82), tileMat);
    backSlope.position.set(0, 1.44, -0.44);
    backSlope.rotation.x = -0.54;
    const mainRidge = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.12, 0.12), tileMat);
    mainRidge.position.set(0, 1.66, -0.14);
    g.add(frontSlope, backSlope, mainRidge);

    // Painted green/blue/gold beam (苏式彩绘) + Chuihua hanging lotus columns (垂花柱)
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 0.48), tileMat);
    porchRoof.position.set(0, 1.08, 0.64);
    porchRoof.rotation.x = 0.25;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.11, 0.1), jadeBeamMat);
    beam.position.set(0, 0.94, 0.72);
    g.add(porchRoof, beam);
    [-0.42, 0.42].forEach((cx) => {
      const dropCol = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.24, 8), vermilionMat);
      dropCol.position.set(cx, 0.8, 0.74);
      const lotus = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), goldMat);
      lotus.position.set(cx, 0.68, 0.74);
      g.add(dropCol, lotus);
    });

    // Bright vermilion double doors studded with 3x3 gleaming golden studs
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 0.07), vermilionMat);
    door.position.set(0, 0.41, 0.4);
    g.add(door);
    [-0.24, -0.12, 0.12, 0.24].forEach((sx) => {
      [0.24, 0.42, 0.6].forEach((sy) => {
        const stud = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), goldMat);
        stud.position.set(sx, sy, 0.44);
        g.add(stud);
      });
    });

    // Pair of carved stone drum piers (青石抱鼓门墩)
    [-0.46, 0.46].forEach((dx) => {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 12), stoneMat);
      drum.rotation.z = Math.PI / 2;
      drum.position.set(dx, 0.18, 0.74);
      const drumBase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.22), stoneMat);
      drumBase.position.set(dx, 0.06, 0.74);
      g.add(drum, drumBase);
    });

    // Glowing courtyard windows + big red palace lanterns
    [-0.58, 0.58].forEach((wx) => {
      const w = createMullionedWindow(0.32, 0.36, '#7C2828', 2, 2);
      w.position.set(wx, 0.68, 0.38);
      const lan = createLantern('#D92C2C', 0.92);
      lan.position.set(wx * 0.78, 0.78, 0.88);
      g.add(w, lan);
    });

    // Sweepable snow
    const sF = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.07, 0.72), snowMat);
    sF.position.set(0, 1.51, 0.16);
    sF.rotation.x = 0.54;
    const sB = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.07, 0.72), snowMat);
    sB.position.set(0, 1.51, -0.44);
    sB.rotation.x = -0.54;
    addRoofSnow(roofSnowMeshes, sF, g);
    addRoofSnow(roofSnowMeshes, sB, g);
    chimneyTop = new THREE.Vector3(0.45, 1.88, -0.14);
  } else if (style === 'hongkong') {
    // 香港 · 港风转角唐楼 (Rounded corner Tong Lau + green steel balconies + shuttered shopfront + glowing dual-color NEON SIGNS!)
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#DCD4C4', roughness: 0.86 });
    const trimGreenMat = new THREE.MeshStandardMaterial({ color: '#6E9484', roughness: 0.76 });
    const shutterMat = new THREE.MeshStandardMaterial({ color: '#4B5E5B', roughness: 0.7 });
    const neonCyanMat = new THREE.MeshBasicMaterial({ color: '#5EF2FF' });
    const neonPinkMat = new THREE.MeshBasicMaterial({ color: '#FF5EA8' });
    const neonGoldMat = new THREE.MeshBasicMaterial({ color: '#FFE066' });

    // Rounded corner 3-story Tong Lau silhouette
    const mainBlock = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.08, 1.12), concreteMat);
    mainBlock.position.set(-0.08, 1.04, -0.06);
    const cornerCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 2.08, 18), concreteMat);
    cornerCyl.position.set(0.32, 1.04, 0.06);
    g.add(mainBlock, cornerCyl);

    // Mint-green floor balcony ledges + wrought iron grilles
    [0.72, 1.38, 2.04].forEach((ly, li) => {
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 1.24), trimGreenMat);
      ledge.position.set(-0.04, ly, 0.02);
      const curveLedge = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 18), trimGreenMat);
      curveLedge.position.set(0.32, ly, 0.06);
      g.add(ledge, curveLedge);

      if (li < 2) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.18, 0.04), trimGreenMat);
        rail.position.set(-0.1, ly + 0.14, 0.62);
        g.add(rail);
      }
    });

    // Ground floor glowing arcade shopfront + shutter box
    const shopWin = createMullionedWindow(0.84, 0.52, '#344542', 3, 1);
    shopWin.position.set(-0.14, 0.36, 0.52);
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.12), shutterMat);
    shutter.position.set(-0.14, 0.65, 0.54);
    g.add(shopWin, shutter);

    // Glowing residential windows on floors 2 & 3
    [-0.44, 0.02, 0.42].forEach((wx) => {
      [1.06, 1.72].forEach((wy) => {
        const w = createMullionedWindow(0.28, 0.36, '#435C52', 2, 2);
        w.position.set(wx, wy, 0.52 + (wx > 0.2 ? 0.04 : 0));
        g.add(w);
      });
    });

    // Iconic protruding Hong Kong NEON SIGNS (发光双色霓虹招牌)
    const vSignFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.94, 0.38), new THREE.MeshStandardMaterial({ color: '#1A2430' }));
    vSignFrame.position.set(-0.98, 1.44, 0.32);
    const vBracket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.04), shutterMat);
    vBracket.position.set(-0.82, 1.78, 0.32);
    const vBracket2 = vBracket.clone();
    vBracket2.position.y = 1.1;
    const vBorderF = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.86, 0.3), neonCyanMat);
    vBorderF.position.set(-0.98, 1.44, 0.32);
    const vCore = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.72, 0.18), new THREE.MeshBasicMaterial({ color: '#0A2538' }));
    vCore.position.set(-0.98, 1.44, 0.32);
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.05), neonPinkMat);
    vBar.position.set(-0.98, 1.44, 0.32);
    g.add(vSignFrame, vBracket, vBracket2, vBorderF, vCore, vBar);

    const hSign = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.08), neonPinkMat);
    hSign.position.set(0.46, 1.0, 0.82);
    const hInner = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.09), neonGoldMat);
    hInner.position.set(0.46, 1.0, 0.82);
    const hPost = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.26), shutterMat);
    hPost.position.set(0.32, 1.0, 0.68);
    g.add(hSign, hInner, hPost);

    // Rooftop water tank + sweepable roof snow
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 0.36), shutterMat);
    tank.position.set(-0.34, 2.26, -0.2);
    g.add(tank);

    const sRoof = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.08, 1.08), snowMat);
    sRoof.position.set(-0.08, 2.12, -0.06);
    const sCurve = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.08, 18), snowMat);
    sCurve.position.set(0.32, 2.12, 0.06);
    addRoofSnow(roofSnowMeshes, sRoof, g);
    addRoofSnow(roofSnowMeshes, sCurve, g);
    chimneyTop = new THREE.Vector3(-0.34, 2.46, -0.2);
  } else if (style === 'macau') {
    // 澳门 · 葡式彩墙山花 (Mint-green & butter-yellow walls + baroque scalloped parapet + azulejo blue-white tiles)
    const mintMat = new THREE.MeshStandardMaterial({ color: '#78B6A0', roughness: 0.82 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: '#EED68C', roughness: 0.82 });
    const whiteTrimMat = new THREE.MeshStandardMaterial({ color: '#FAF6EE', roughness: 0.72 });
    const greenShutterMat = new THREE.MeshStandardMaterial({ color: '#2F6655', roughness: 0.7 });
    const azulejoBlue = new THREE.MeshStandardMaterial({ color: '#2F6BA8', roughness: 0.5 });
    const terracottaMat = new THREE.MeshStandardMaterial({ color: '#C25F46', roughness: 0.76 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.38, 1.08), mintMat);
    body.position.set(0, 0.69, -0.06);
    const frontFace = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.36, 0.08), yellowMat);
    frontFace.position.set(0, 0.68, 0.48);
    g.add(body, frontFace);

    // Alternating blue & white Portuguese azulejo tile dado band (葡国青花瓷砖腰线)
    for (let i = 0; i < 10; i++) {
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.16, 0.05),
        i % 2 === 0 ? azulejoBlue : whiteTrimMat
      );
      tile.position.set(-0.68 + i * 0.15, 0.14, 0.53);
      g.add(tile);
    }

    // Crisp white baroque pilasters + cornice
    [-0.76, -0.26, 0.26, 0.76].forEach((px) => {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.38, 0.06), whiteTrimMat);
      pil.position.set(px, 0.69, 0.52);
      g.add(pil);
    });
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.1, 1.18), whiteTrimMat);
    cornice.position.set(0, 1.4, -0.06);
    g.add(cornice);

    // Signature scalloped Baroque gable parapet (葡式雕花弧形山墙)
    const parapetArch = createSolidSemiArch(0.54, 0.1, whiteTrimMat);
    parapetArch.position.set(0, 1.44, 0.48);
    const parapetIn = createSolidSemiArch(0.42, 0.115, mintMat);
    parapetIn.position.set(0, 1.44, 0.48);
    const crest = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#F6D07A', metalness: 0.6, roughness: 0.3 })
    );
    crest.position.set(0, 2.02, 0.48);
    g.add(parapetArch, parapetIn, crest);

    // Arched glowing door & shuttered green Portuguese windows
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.64, 0.06), greenShutterMat);
    door.position.set(0, 0.42, 0.52);
    [-0.5, 0.5].forEach((wx) => {
      const w = createMullionedWindow(0.3, 0.42, '#FAF6EE', 2, 2);
      w.position.set(wx, 0.88, 0.52);
      const sL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.04), greenShutterMat);
      sL.position.set(wx - 0.2, 0.88, 0.54);
      const sR = sL.clone();
      sR.position.x = wx + 0.2;
      g.add(w, sL, sR);
    });
    const topW = createMullionedWindow(0.28, 0.32, '#FAF6EE', 2, 2);
    topW.position.set(0, 1.06, 0.52);
    g.add(door, topW);

    // Terracotta barrel-tile pitched roof behind parapet
    const roofF = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.08, 0.66), terracottaMat);
    roofF.position.set(0, 1.62, 0.16);
    roofF.rotation.x = 0.5;
    const roofB = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.08, 0.66), terracottaMat);
    roofB.position.set(0, 1.62, -0.34);
    roofB.rotation.x = -0.5;
    g.add(roofF, roofB);

    const sF = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.07, 0.58), snowMat);
    sF.position.set(0, 1.69, 0.16);
    sF.rotation.x = 0.5;
    const sB = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.07, 0.58), snowMat);
    sB.position.set(0, 1.69, -0.34);
    sB.rotation.x = -0.5;
    addRoofSnow(roofSnowMeshes, sF, g);
    addRoofSnow(roofSnowMeshes, sB, g);
    chimneyTop = new THREE.Vector3(0.42, 1.94, -0.18);
  } else if (style === 'taiwan') {
    // 台湾 · 九份山城茶楼 (Stepped hillside stone stairs + multi-tier weathered wood teahouse + cascading red lantern array!)
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#6E7884', roughness: 0.92 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#5E3D2B', roughness: 0.86 });
    const darkRoofMat = new THREE.MeshStandardMaterial({ color: '#27303A', roughness: 0.78 });
    const goldPlaqueMat = new THREE.MeshStandardMaterial({ color: '#E3B964', roughness: 0.45, metalness: 0.3 });

    // Terraced stone steps climbing hillside
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.28, 1.18), stoneMat);
    terrace.position.set(0, 0.14, -0.06);
    g.add(terrace);
    for (let i = 0; i < 4; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.16), stoneMat);
      st.position.set(-0.56, 0.05 + i * 0.08, 0.88 - i * 0.14);
      g.add(st);
    }

    // 2.5-story staggered Jiufen hillside timber teahouse
    const floor1 = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.74, 0.96), woodMat);
    floor1.position.set(0.06, 0.65, -0.06);
    const floor2 = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.68, 1.02), woodMat);
    floor2.position.set(0.04, 1.38, -0.06);
    const attic = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.46, 0.78), woodMat);
    attic.position.set(0.24, 1.96, -0.14);
    g.add(floor1, floor2, attic);

    // Wide warm glowing tea gallery windows across levels
    const w1 = createMullionedWindow(0.86, 0.44, '#3B2518', 4, 2);
    w1.position.set(0.2, 0.68, 0.44);
    const w2 = createMullionedWindow(1.16, 0.4, '#3B2518', 5, 2);
    w2.position.set(0.06, 1.4, 0.46);
    const w3 = createMullionedWindow(0.58, 0.28, '#3B2518', 3, 1);
    w3.position.set(0.24, 1.94, 0.26);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.04), goldPlaqueMat);
    plaque.position.set(-0.66, 1.38, 0.5);
    g.add(w1, w2, w3, plaque);

    // Staggered black-tile sloped eaves
    const eave1 = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.08, 0.42), darkRoofMat);
    eave1.position.set(0.04, 1.08, 0.5);
    eave1.rotation.x = 0.34;
    const eave2 = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.09, 1.24), darkRoofMat);
    eave2.position.set(0.04, 1.78, -0.04);
    const topRoofF = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.09, 0.68), darkRoofMat);
    topRoofF.position.set(0.24, 2.34, 0.08);
    topRoofF.rotation.x = 0.52;
    const topRoofB = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.09, 0.68), darkRoofMat);
    topRoofB.position.set(0.24, 2.34, -0.36);
    topRoofB.rotation.x = -0.52;
    g.add(eave1, eave2, topRoofF, topRoofB);

    // Signature cascading rows of 10 glowing vermilion Jiufen lanterns (九份大红灯笼阵)
    for (let i = 0; i < 6; i++) {
      const l = createLantern('#E0322B', 0.72);
      l.position.set(-0.7 + i * 0.29, 1.62, 0.62);
      g.add(l);
    }
    for (let i = 0; i < 4; i++) {
      const l = createLantern('#DF3C30', 0.68);
      l.position.set(-0.34 + i * 0.32, 0.94, 0.72);
      g.add(l);
    }

    // Sweepable snow
    const sTop = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.07, 0.58), snowMat);
    sTop.position.set(0.24, 2.41, 0.08);
    sTop.rotation.x = 0.52;
    const sMid = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.06, 0.34), snowMat);
    sMid.position.set(0.04, 1.85, 0.44);
    addRoofSnow(roofSnowMeshes, sTop, g);
    addRoofSnow(roofSnowMeshes, sMid, g);
    chimneyTop = new THREE.Vector3(0.24, 2.54, -0.14);
  } else if (style === 'tokyo') {
    // 东京 · 浅草雷门町屋 (Dark cedar lattice + vermilion Kaminarimon gate frame + giant central red lantern + noren curtains)
    const cedarMat = new THREE.MeshStandardMaterial({ color: '#39312D', roughness: 0.88 });
    const vermilionMat = new THREE.MeshStandardMaterial({ color: '#C9322B', roughness: 0.5 });
    const slateMat = new THREE.MeshStandardMaterial({ color: '#242E3B', roughness: 0.74 });
    const norenMat = new THREE.MeshStandardMaterial({ color: '#28456A', roughness: 0.86 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#E9BE5F', metalness: 0.55, roughness: 0.3 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.38, 1.04), cedarMat);
    body.position.set(0, 0.69, -0.1);
    g.add(body);

    // Kaminarimon-inspired vermilion front gate frame
    [-0.58, 0.58].forEach((px) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.96, 12), vermilionMat);
      col.position.set(px, 0.48, 0.58);
      g.add(col);
    });
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.14, 0.16), vermilionMat);
    lintel.position.set(0, 0.96, 0.58);
    g.add(lintel);

    // Iconic GIANT glowing red Kaminarimon lantern (雷门大提灯)
    const giantLan = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 18, 14),
      new THREE.MeshStandardMaterial({ color: '#E0342C', emissive: '#D62820', emissiveIntensity: 0.82, roughness: 0.38 })
    );
    giantLan.scale.set(0.95, 1.15, 0.95);
    giantLan.position.set(0, 0.56, 0.62);
    const lCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.06, 14), new THREE.MeshStandardMaterial({ color: '#1F1B1A' }));
    lCap.position.set(0, 0.85, 0.62);
    const lBot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.14, 0.07, 14), goldMat);
    lBot.position.set(0, 0.27, 0.62);
    g.add(giantLan, lCap, lBot);

    // Indigo noren flaps flanking entrance + glowing upper shoji windows
    [-0.36, 0.36].forEach((nx) => {
      const noren = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.04), norenMat);
      noren.position.set(nx, 0.68, 0.46);
      g.add(noren);
    });
    const topShoji = createMullionedWindow(1.18, 0.38, '#2B221E', 6, 2);
    topShoji.position.set(0, 1.16, 0.44);
    g.add(topShoji);

    // Layered dark pitched roof + crisp gold crest trim
    const roofF = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.1, 0.82), slateMat);
    roofF.position.set(0, 1.64, 0.2);
    roofF.rotation.x = 0.52;
    const roofB = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.1, 0.82), slateMat);
    roofB.position.set(0, 1.64, -0.4);
    roofB.rotation.x = -0.52;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.12), goldMat);
    ridge.position.set(0, 1.88, -0.1);
    const gateCap = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.09, 0.44), slateMat);
    gateCap.position.set(0, 1.06, 0.62);
    gateCap.rotation.x = 0.26;
    g.add(roofF, roofB, ridge, gateCap);

    // Sweepable snow
    const sF = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.07, 0.72), snowMat);
    sF.position.set(0, 1.71, 0.2);
    sF.rotation.x = 0.52;
    const sB = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.07, 0.72), snowMat);
    sB.position.set(0, 1.71, -0.4);
    sB.rotation.x = -0.52;
    addRoofSnow(roofSnowMeshes, sF, g);
    addRoofSnow(roofSnowMeshes, sB, g);
    chimneyTop = new THREE.Vector3(0.45, 2.02, -0.1);
  } else if (style === 'osaka') {
    // 大阪 · 大阪城天守阁 (Battered stone ishigaki base + white plaster tiers + black-gold top + verdigris copper roofs + golden Shachihoko!)
    const stoneWallMat = new THREE.MeshStandardMaterial({ color: '#6E7884', roughness: 0.94 });
    const whiteWallMat = new THREE.MeshStandardMaterial({ color: '#F3EFE6', roughness: 0.82 });
    const blackLacquerMat = new THREE.MeshStandardMaterial({ color: '#22272F', roughness: 0.55 });
    const copperGreenMat = new THREE.MeshStandardMaterial({ color: '#458A77', roughness: 0.6 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#F2C96B', metalness: 0.72, roughness: 0.24 });

    // Battered trapezoidal stone castle wall (石垣)
    const ishigaki = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.24, 0.62, 4), stoneWallMat);
    ishigaki.rotation.y = Math.PI / 4;
    ishigaki.scale.set(1.18, 1, 0.98);
    ishigaki.position.y = 0.31;
    g.add(ishigaki);

    // Tier 1: White plaster wall + verdigris green roof
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.52, 1.06), whiteWallMat);
    t1.position.y = 0.88;
    const r1 = new THREE.Mesh(new THREE.ConeGeometry(1.24, 0.32, 4), copperGreenMat);
    r1.rotation.y = Math.PI / 4;
    r1.scale.set(1.18, 1, 0.96);
    r1.position.y = 1.24;
    g.add(t1, r1);

    // Tier 2: Receding white wall + green roof
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.44, 0.82), whiteWallMat);
    t2.position.y = 1.48;
    const r2 = new THREE.Mesh(new THREE.ConeGeometry(0.96, 0.28, 4), copperGreenMat);
    r2.rotation.y = Math.PI / 4;
    r2.scale.set(1.18, 1, 0.96);
    r2.position.y = 1.82;
    g.add(t2, r2);

    // Tier 3: Signature black-lacquer & gold top floor (黑漆描金顶层)
    const t3 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.38, 0.58), blackLacquerMat);
    t3.position.y = 2.02;
    const goldBand = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 0.61), goldMat);
    goldBand.position.y = 2.12;
    const r3 = new THREE.Mesh(new THREE.ConeGeometry(0.74, 0.38, 4), copperGreenMat);
    r3.rotation.y = Math.PI / 4;
    r3.scale.set(1.18, 1, 0.96);
    r3.position.y = 2.4;
    const ridgeTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.08), goldMat);
    ridgeTop.position.y = 2.56;
    g.add(t3, goldBand, r3, ridgeTop);

    // Pair of gleaming golden Shachihoko (金鯱)
    [-0.24, 0.24].forEach((sx) => {
      const shachi = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.19, 8), goldMat);
      shachi.position.set(sx, 2.66, 0);
      shachi.rotation.z = sx > 0 ? -0.35 : 0.35;
      g.add(shachi);
    });

    // Warm glowing castle slit windows on front
    [-0.36, 0, 0.36].forEach((wx) => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.05), amberWindowMat);
      w.position.set(wx, 0.9, 0.54);
      g.add(w);
    });
    [-0.24, 0.24].forEach((wx) => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.05), amberWindowMat);
      w.position.set(wx, 1.48, 0.42);
      g.add(w);
    });
    const wTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.05), amberWindowMat);
    wTop.position.set(0, 2.02, 0.3);
    g.add(wTop);

    // Sweepable snow on castle copper roofs
    const s1 = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.18, 4), snowMat);
    s1.rotation.y = Math.PI / 4;
    s1.scale.set(1.16, 1, 0.94);
    s1.position.y = 1.32;
    const s2 = new THREE.Mesh(new THREE.ConeGeometry(0.88, 0.16, 4), snowMat);
    s2.rotation.y = Math.PI / 4;
    s2.scale.set(1.16, 1, 0.94);
    s2.position.y = 1.88;
    const s3 = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.24, 4), snowMat);
    s3.rotation.y = Math.PI / 4;
    s3.scale.set(1.16, 1, 0.94);
    s3.position.y = 2.48;
    addRoofSnow(roofSnowMeshes, s1, g);
    addRoofSnow(roofSnowMeshes, s2, g);
    addRoofSnow(roofSnowMeshes, s3, g);
    chimneyTop = new THREE.Vector3(0, 2.74, 0);
  } else if (style === 'kyoto') {
    // 京都 · 祗园红壳町家 × 朱红鸟居 (Red-ochre timber lattice + cypress bark roof + mini vermilion Torii gate!)
    const redOchreMat = new THREE.MeshStandardMaterial({ color: '#99402D', roughness: 0.8 });
    const charcoalMat = new THREE.MeshStandardMaterial({ color: '#2E2A28', roughness: 0.88 });
    const barkRoofMat = new THREE.MeshStandardMaterial({ color: '#4B362B', roughness: 0.86 });
    const toriiRedMat = new THREE.MeshStandardMaterial({ color: '#CC382B', roughness: 0.52 });
    const whitePaperMat = new THREE.MeshStandardMaterial({ color: '#FFF6E3', emissive: '#FFE2A8', emissiveIntensity: 0.65 });

    // 2-story Gion Machiya body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.32, 0.94), redOchreMat);
    body.position.set(0, 0.66, -0.18);
    const wainscot = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.34, 0.96), charcoalMat);
    wainscot.position.set(0, 0.17, -0.18);
    g.add(body, wainscot);

    // Fine vertical wooden lattice bars (红壳格子) & glowing shoji
    const shojiMain = createMullionedWindow(1.14, 0.44, '#6E2A1E', 6, 2);
    shojiMain.position.set(0, 0.62, 0.3);
    const shojiTop = createMullionedWindow(1.02, 0.34, '#6E2A1E', 5, 1);
    shojiTop.position.set(0, 1.12, 0.3);
    g.add(shojiMain, shojiTop);

    // Graceful curved dark-brown cypress-bark roof (桧皮葺)
    const rF = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.09, 0.78), barkRoofMat);
    rF.position.set(0, 1.56, 0.12);
    rF.rotation.x = 0.48;
    const rB = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.09, 0.78), barkRoofMat);
    rB.position.set(0, 1.56, -0.46);
    rB.rotation.x = -0.48;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.09, 0.1), barkRoofMat);
    ridge.position.set(0, 1.76, -0.17);
    g.add(rF, rB, ridge);

    // Round white Kyoto paper lanterns (丸提灯)
    [-0.58, 0.58].forEach((lx) => {
      const mLan = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), whitePaperMat);
      mLan.position.set(lx, 0.92, 0.38);
      g.add(mLan);
    });

    // Unmistakable miniature Vermilion Torii Gate (朱红鸟居) in front!
    [-0.36, 0.36].forEach((tx) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.94, 10), toriiRedMat);
      post.position.set(tx, 0.47, 0.74);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.16, 10), charcoalMat);
      foot.position.set(tx, 0.08, 0.74);
      g.add(post, foot);
    });
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.065, 0.06), toriiRedMat);
    nuki.position.set(0, 0.76, 0.74);
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 0.12), charcoalMat);
    kasagi.position.set(0, 0.96, 0.74);
    const kasagiRed = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.09), toriiRedMat);
    kasagiRed.position.set(0, 0.91, 0.74);
    g.add(nuki, kasagi, kasagiRed);

    // Sweepable snow
    const sF = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.07, 0.68), snowMat);
    sF.position.set(0, 1.63, 0.12);
    sF.rotation.x = 0.48;
    const sB = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.07, 0.68), snowMat);
    sB.position.set(0, 1.63, -0.46);
    sB.rotation.x = -0.48;
    addRoofSnow(roofSnowMeshes, sF, g);
    addRoofSnow(roofSnowMeshes, sB, g);
    chimneyTop = new THREE.Vector3(0.45, 1.94, -0.17);
  } else if (style === 'sapporo') {
    // 札幌 · 北海道红砖钟楼雪屋 (Red-brick Former Gov + Clock Tower white gable + octagonal cupola spire + icicles)
    const redBrickMat = new THREE.MeshStandardMaterial({ color: '#A64236', roughness: 0.86 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#F2F5F8', roughness: 0.76 });
    const slateRoofMat = new THREE.MeshStandardMaterial({ color: '#2E435A', roughness: 0.72 });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#F6D07A', metalness: 0.65, roughness: 0.25 });

    // Classic red-brick base with crisp white corner pilasters
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.24, 1.12), redBrickMat);
    body.position.set(0, 0.62, -0.04);
    g.add(body);
    [-0.78, 0.78].forEach((px) => {
      [0.5, -0.58].forEach((pz) => {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.28, 0.1), whiteMat);
        pil.position.set(px, 0.64, pz);
        g.add(pil);
      });
    });

    // Multi-pane glowing windows + front arched red door
    [-0.48, 0.48].forEach((wx) => {
      const w = createMullionedWindow(0.32, 0.42, '#F2F5F8', 2, 2);
      w.position.set(wx, 0.68, 0.54);
      g.add(w);
    });
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.56, 0.06), whiteMat);
    door.position.set(0, 0.28, 0.54);
    const doorInner = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.07), amberWindowMat);
    doorInner.position.set(0, 0.28, 0.545);
    g.add(door, doorInner);

    // Steep Nordic slate roof + sparkling eaves icicles
    const roofF = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.1, 0.88), slateRoofMat);
    roofF.position.set(0, 1.56, 0.28);
    roofF.rotation.x = 0.68;
    const roofB = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.1, 0.88), slateRoofMat);
    roofB.position.set(0, 1.56, -0.36);
    roofB.rotation.x = -0.68;
    const icicles = createIcicles(1.56, 0.62, 1.24, 7);
    g.add(roofF, roofB, icicles);

    // Iconic Sapporo white Clock Tower gable & glowing circular clock face!
    const clockBox = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.66, 0.42), whiteMat);
    clockBox.position.set(0, 1.48, 0.36);
    const clockFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.22, 24),
      new THREE.MeshBasicMaterial({ color: '#FFF7DF' })
    );
    clockFace.position.set(0, 1.52, 0.58);
    const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 24), slateRoofMat);
    clockRim.position.set(0, 1.52, 0.58);
    const handH = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.12, 0.02), new THREE.MeshBasicMaterial({ color: '#1F2A38' }));
    handH.position.set(0, 1.56, 0.59);
    const handM = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.02), new THREE.MeshBasicMaterial({ color: '#1F2A38' }));
    handM.position.set(0.05, 1.52, 0.59);
    g.add(clockBox, clockFace, clockRim, handH, handM);

    // White octagonal domed cupola spire (八角圆顶尖塔)
    const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.46, 8), whiteMat);
    cupola.position.set(0, 2.02, -0.04);
    const dome = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.52, 8), slateRoofMat);
    dome.position.set(0, 2.48, -0.04);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), goldMat);
    finial.position.set(0, 2.76, -0.04);
    const chim = createChimney(-0.56, 1.48, -0.24, '#8A342B', 0.78);
    g.add(cupola, dome, finial, chim);

    // Thick sweepable Hokkaido snow caps
    const sF = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 0.78), snowMat);
    sF.position.set(0, 1.64, 0.28);
    sF.rotation.x = 0.68;
    const sB = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.1, 0.78), snowMat);
    sB.position.set(0, 1.64, -0.36);
    sB.rotation.x = -0.68;
    const sDome = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.36, 8), snowMat);
    sDome.position.set(0, 2.56, -0.04);
    addRoofSnow(roofSnowMeshes, sF, g);
    addRoofSnow(roofSnowMeshes, sB, g);
    addRoofSnow(roofSnowMeshes, sDome, g);
    chimneyTop = new THREE.Vector3(-0.56, 2.18, -0.24);
  }

  return { group: g, chimneyTop, roofSnowMeshes };
}
