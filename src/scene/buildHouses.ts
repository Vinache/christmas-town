import * as THREE from 'three';
import { TOWN_CONFIG, getSlotPosition } from '../config/townConfig';
import { getHouseRituals, houseHasChimney } from '../config/houseRituals';
import type { CourtyardDecor, DoorDecor, FootprintCoord, HouseStyle, Resident } from '../types/town';
import { buildExtraArchitecturalMesh } from './buildExtraHouses';
import {
  addRoofSnow,
  amberWindowMat,
  createChimney,
  createIcicles,
  createLantern,
  createMullionedWindow,
  plinthMat,
  snowMat,
} from './housePrimitives';
import { createSoftGlowTexture } from './particles';

export function createDoorDecor(type: DoorDecor): THREE.Group {
  const g = new THREE.Group();
  if (type === 'snowman') {
    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), snowMat);
    b1.position.y = 0.12;
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 12), snowMat);
    b2.position.y = 0.31;
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.088, 0.022, 8, 16),
      new THREE.MeshStandardMaterial({ color: '#A83846', roughness: 0.7 })
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.24;
    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.11, 0.018),
      new THREE.MeshStandardMaterial({ color: '#A83846' })
    );
    tail.position.set(0.06, 0.19, 0.08);
    tail.rotation.z = 0.3;
    const hatBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.105, 0.018, 14),
      new THREE.MeshStandardMaterial({ color: '#272F3C' })
    );
    hatBrim.position.y = 0.39;
    const hatTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.068, 0.1, 14),
      new THREE.MeshStandardMaterial({ color: '#272F3C' })
    );
    hatTop.position.y = 0.445;
    const nose = new THREE.Mesh(
      new THREE.ConeGeometry(0.018, 0.085, 8),
      new THREE.MeshStandardMaterial({ color: '#E07A3D' })
    );
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.315, 0.11);
    g.add(b1, b2, scarf, tail, hatBrim, hatTop, nose);
  } else if (type === 'lantern') {
    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.034, 0.56, 8),
      new THREE.MeshStandardMaterial({ color: '#3E322B' })
    );
    stand.position.y = 0.28;
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.03, 0.03),
      new THREE.MeshStandardMaterial({ color: '#3E322B' })
    );
    arm.position.set(0.07, 0.55, 0);
    const lan = createLantern('#C84446', 1.05);
    lan.position.set(0.13, 0.44, 0);
    g.add(stand, arm, lan);
  } else if (type === 'mailbox') {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.032, 0.44, 8),
      new THREE.MeshStandardMaterial({ color: '#4B3A32' })
    );
    post.position.y = 0.22;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.14, 0.28),
      new THREE.MeshStandardMaterial({ color: '#A83846', roughness: 0.48 })
    );
    box.position.y = 0.45;
    const roof = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.28, 12, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#8F2D3A' })
    );
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.position.y = 0.52;
    const flag = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.12, 0.06),
      new THREE.MeshStandardMaterial({ color: '#F6D07A' })
    );
    flag.position.set(0.11, 0.5, 0.05);
    g.add(post, box, roof, flag);
  } else if (type === 'mulled_wine') {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.11, 0.22, 10),
      new THREE.MeshStandardMaterial({ color: '#4A3124' })
    );
    leg.position.y = 0.11;
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.04, 14),
      new THREE.MeshStandardMaterial({ color: '#6E4632' })
    );
    top.position.y = 0.23;
    const pot = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 12, 12),
      new THREE.MeshStandardMaterial({ color: '#A83846', metalness: 0.35, roughness: 0.35 })
    );
    pot.position.set(-0.04, 0.31, 0);
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.03, 0.06, 10),
      new THREE.MeshStandardMaterial({ color: '#FAF3E4' })
    );
    mug.position.set(0.09, 0.28, 0.04);
    g.add(leg, top, pot, mug);
  } else {
    // Festive mini pine tree
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.045, 0.12, 6),
      new THREE.MeshStandardMaterial({ color: '#543A2B' })
    );
    trunk.position.y = 0.06;
    const c1 = new THREE.Mesh(
      new THREE.ConeGeometry(0.19, 0.24, 9),
      new THREE.MeshStandardMaterial({ color: TOWN_CONFIG.palette.pineDark })
    );
    c1.position.y = 0.22;
    const c2 = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.22, 9),
      new THREE.MeshStandardMaterial({ color: TOWN_CONFIG.palette.pineMid })
    );
    c2.position.y = 0.36;
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.048, 0),
      new THREE.MeshBasicMaterial({ color: TOWN_CONFIG.palette.champagneGold })
    );
    star.position.y = 0.5;
    g.add(trunk, c1, c2, star);
  }
  return g;
}

function createCourtyardDecor(type: CourtyardDecor): THREE.Group {
  const g = new THREE.Group();
  if (type === 'mulled_wine_cart') {
    const cart = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.22, 0.22),
      new THREE.MeshStandardMaterial({ color: '#7D3B3A', roughness: 0.7 })
    );
    cart.position.y = 0.17;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.26), snowMat);
    roof.position.y = 0.45;
    [-0.14, 0.14].forEach((px) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.24, 6), new THREE.MeshStandardMaterial({ color: '#F6D07A' }));
      p.position.set(px, 0.33, 0);
      g.add(p);
    });
    g.add(cart, roof);
  } else if (type === 'mini_hotpot') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.24, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: '#4A362A' })
    );
    base.position.y = 0.06;
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.14, 0.14, 12),
      new THREE.MeshStandardMaterial({ color: '#C95B42', emissive: '#FF8A3D', emissiveIntensity: 0.35 })
    );
    pot.position.y = 0.18;
    g.add(base, pot);
  } else if (type === 'glowing_reindeer') {
    const deerMat = new THREE.MeshStandardMaterial({
      color: '#FCE9B8',
      emissive: '#F6D07A',
      emissiveIntensity: 0.65,
      roughness: 0.4,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.28), deerMat);
    body.position.y = 0.22;
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.08), deerMat);
    neck.position.set(0, 0.34, 0.1);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.12), deerMat);
    head.position.set(0, 0.42, 0.14);
    g.add(body, neck, head);
  } else if (type === 'lucky_cat') {
    const cat = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 12),
      new THREE.MeshStandardMaterial({ color: '#FFF6E8', roughness: 0.5 })
    );
    cat.scale.set(1, 1.25, 0.9);
    cat.position.y = 0.17;
    const bib = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.08, 0.06),
      new THREE.MeshStandardMaterial({ color: '#C44545' })
    );
    bib.position.set(0, 0.18, 0.11);
    g.add(cat, bib);
  } else if (type === 'guitar_campfire') {
    const fire = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.28, 7),
      new THREE.MeshBasicMaterial({ color: '#FFB054' })
    );
    fire.position.y = 0.16;
    const log = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.34, 6),
      new THREE.MeshStandardMaterial({ color: '#4E3524' })
    );
    log.rotation.z = Math.PI / 2;
    log.position.y = 0.05;
    g.add(log, fire);
  } else {
    return createDoorDecor('snowman');
  }
  return g;
}

// ============================================================
// 21 Iconic Regional Landmark Buildings (facing +Z)
// ============================================================
export function buildArchitecturalMesh(style: HouseStyle): {
  group: THREE.Group;
  chimneyTop: THREE.Vector3;
  roofSnowMeshes: THREE.Object3D[];
} {
  if (
    style !== 'south_china' &&
    style !== 'jiangnan' &&
    style !== 'north_china' &&
    style !== 'japan' &&
    style !== 'korea' &&
    style !== 'europe' &&
    style !== 'north_america'
  ) {
    return buildExtraArchitecturalMesh(style);
  }
  const g = new THREE.Group();
  const roofSnowMeshes: THREE.Object3D[] = [];
  let chimneyTop = new THREE.Vector3(0.45, 2.25, -0.35);

  if (style === 'south_china') {
    // 闽南燕尾脊 × 岭南骑楼 (Terracotta brick + 3-arch arcade + dramatic upturned swallowtail ridge)
    const brickMat = new THREE.MeshStandardMaterial({ color: '#A7453A', roughness: 0.86 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#EAE0CE', roughness: 0.82 });
    const tileMat = new THREE.MeshStandardMaterial({ color: '#2F3B47', roughness: 0.74 });
    const ridgeMat = new THREE.MeshStandardMaterial({ color: '#C94D3B', roughness: 0.6 });

    // Back 2-story core + ground floor recessed under arcade
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.76, 1.38, 1.12), brickMat);
    body.position.set(0, 0.69, -0.14);
    g.add(body);

    // Corner ivory stone quoins
    [-0.86, 0.86].forEach((qx) => {
      for (let i = 0; i < 4; i++) {
        const q = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 1.18), stoneMat);
        q.position.set(qx, 0.22 + i * 0.34, -0.14);
        g.add(q);
      }
    });

    // Lingnan Qilou 3-arch front arcade colonnade
    const arcadeDeck = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.12, 0.56), stoneMat);
    arcadeDeck.position.set(0, 0.72, 0.62);
    g.add(arcadeDeck);

    [-0.82, -0.28, 0.28, 0.82].forEach((px) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.68, 0.15), stoneMat);
      col.position.set(px, 0.34, 0.8);
      g.add(col);
    });
    // Arched lintel accents across the 3 bays
    [-0.55, 0, 0.55].forEach((ax) => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.042, 8, 14, Math.PI), stoneMat);
      arch.position.set(ax, 0.5, 0.8);
      g.add(arch);
    });

    // Recessed door & glowing Manchurian colorful stained glass windows
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.58, 0.06), new THREE.MeshStandardMaterial({ color: '#5A241E' }));
    door.position.set(0, 0.29, 0.43);
    const balcRail = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.18, 0.06), new THREE.MeshStandardMaterial({ color: '#D8C7AF' }));
    balcRail.position.set(0, 0.87, 0.84);
    g.add(door, balcRail);

    const stainCols = ['#FFB85C', '#6ED3D8', '#E06B6B'];
    [-0.5, 0, 0.5].forEach((wx, idx) => {
      const w = createMullionedWindow(
        0.34,
        0.38,
        '#4E2C24',
        2,
        2,
        new THREE.MeshStandardMaterial({
          color: stainCols[idx],
          emissive: stainCols[idx],
          emissiveIntensity: 0.9,
          roughness: 0.25,
        })
      );
      w.position.set(wx, 1.06, 0.44);
      g.add(w);
    });

    // Pitched dual-slope roof
    const frontSlope = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.09, 0.92), tileMat);
    frontSlope.position.set(0, 1.62, 0.22);
    frontSlope.rotation.x = 0.52;
    const backSlope = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.09, 0.92), tileMat);
    backSlope.position.set(0, 1.62, -0.5);
    backSlope.rotation.x = -0.52;
    g.add(frontSlope, backSlope);

    // Signature soaring curved Swallowtail Ridge (燕尾脊) via CatmullRomCurve3
    const ridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.26, 2.26, -0.14),
      new THREE.Vector3(-0.96, 1.96, -0.14),
      new THREE.Vector3(-0.48, 1.84, -0.14),
      new THREE.Vector3(0, 1.81, -0.14),
      new THREE.Vector3(0.48, 1.84, -0.14),
      new THREE.Vector3(0.96, 1.96, -0.14),
      new THREE.Vector3(1.26, 2.26, -0.14),
    ]);
    const swallowRidge = new THREE.Mesh(new THREE.TubeGeometry(ridgeCurve, 28, 0.068, 8, false), ridgeMat);
    g.add(swallowRidge);
    // Forked swallowtail tips at both ends
    [-1, 1].forEach((dir) => {
      const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 6), ridgeMat);
      f1.position.set(dir * 1.33, 2.35, -0.14);
      f1.rotation.z = dir * -0.78;
      const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 6), ridgeMat);
      f2.position.set(dir * 1.3, 2.25, -0.05);
      f2.rotation.z = dir * -1.05;
      g.add(f1, f2);
    });

    // Hanging red lanterns under arcade
    const lanL = createLantern('#D43C3C', 0.92);
    lanL.position.set(-0.55, 0.48, 0.8);
    const lanR = createLantern('#D43C3C', 0.92);
    lanR.position.set(0.55, 0.48, 0.8);
    g.add(lanL, lanR);

    // Sweepable snow pads
    const rs1 = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.08, 0.78), snowMat);
    rs1.position.set(0, 1.69, 0.24);
    rs1.rotation.x = 0.52;
    const rs2 = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.08, 0.78), snowMat);
    rs2.position.set(0, 1.69, -0.52);
    rs2.rotation.x = -0.52;
    addRoofSnow(roofSnowMeshes, rs1, g);
    addRoofSnow(roofSnowMeshes, rs2, g);
    chimneyTop = new THREE.Vector3(0.5, 2.02, -0.3);
  } else if (style === 'jiangnan') {
    // 徽派三叠马头墙 × 江南粉墙黛瓦 (Crisp white walls, 3-tier stepped gables, moon-gate lattice window)
    const plasterMat = new THREE.MeshStandardMaterial({ color: '#F1ECE2', roughness: 0.9 });
    const slateMat = new THREE.MeshStandardMaterial({ color: '#29333E', roughness: 0.72 });
    const darkWood = new THREE.MeshStandardMaterial({ color: '#3F3027', roughness: 0.82 });

    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.64, 1.24, 1.26), plasterMat);
    wall.position.y = 0.62;
    g.add(wall);

    // Lower stone plinth trim around white wall
    const dado = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.22, 1.32), new THREE.MeshStandardMaterial({ color: '#7D8790' }));
    dado.position.y = 0.11;
    g.add(dado);

    // Ink-black tiled sloped roofs
    const fSlope = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.09, 0.88), slateMat);
    fSlope.position.set(0, 1.48, 0.34);
    fSlope.rotation.x = 0.52;
    const bSlope = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.09, 0.88), slateMat);
    bSlope.position.set(0, 1.48, -0.34);
    bSlope.rotation.x = -0.52;
    g.add(fSlope, bSlope);

    // Iconic 3-tier stepped Horse-Head Gable Walls (三叠马头墙) on BOTH sides
    [-0.86, 0.86].forEach((sx) => {
      const tiers = [
        { h: 1.56, d: 1.48, y: 0.78 },
        { h: 1.88, d: 1.0, y: 0.94 },
        { h: 2.22, d: 0.54, y: 1.11 },
      ];
      tiers.forEach((tr) => {
        const gWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, tr.h, tr.d), plasterMat);
        gWall.position.set(sx, tr.y, 0);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, tr.d + 0.14), slateMat);
        cap.position.set(sx, tr.h + 0.04, 0);
        g.add(gWall, cap);
      });
    });

    // Iconic Circular Moon-Gate Lattice Window (月洞花窗) above front doorway
    const moonRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 10, 24), slateMat);
    moonRing.position.set(0.45, 0.92, 0.64);
    const moonPane = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20), amberWindowMat);
    moonPane.position.set(0.45, 0.92, 0.635);
    g.add(moonRing, moonPane);

    const wLeft = createMullionedWindow(0.36, 0.34, '#3F3027', 3, 2);
    wLeft.position.set(-0.46, 0.84, 0.64);
    g.add(wLeft);

    // Arched carved bluestone portal + double wood doors + steps
    const portal = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.12), new THREE.MeshStandardMaterial({ color: '#7D8790' }));
    portal.position.set(0, 0.39, 0.62);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.66, 0.08), darkWood);
    door.position.set(0, 0.33, 0.66);
    const eave = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 0.34), slateMat);
    eave.position.set(0, 0.82, 0.74);
    eave.rotation.x = 0.25;
    g.add(portal, door, eave);

    const lan = createLantern('#FFE0A3', 0.88);
    lan.position.set(-0.32, 0.68, 0.78);
    g.add(lan);

    const rs1 = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 0.78), snowMat);
    rs1.position.set(0, 1.56, 0.36);
    rs1.rotation.x = 0.52;
    const rs2 = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 0.78), snowMat);
    rs2.position.set(0, 1.56, -0.36);
    rs2.rotation.x = -0.52;
    addRoofSnow(roofSnowMeshes, rs1, g);
    addRoofSnow(roofSnowMeshes, rs2, g);
    chimneyTop = new THREE.Vector3(-0.35, 2.08, -0.15);
  } else if (style === 'north_china') {
    // 东北雪乡雪蘑菇 × 原木木刻楞 (Stacked log walls + plush round snow mushroom domes + vermilion gate + couplets + icicles)
    const logMat = new THREE.MeshStandardMaterial({ color: '#7E5438', roughness: 0.88 });
    const logDark = new THREE.MeshStandardMaterial({ color: '#613E28', roughness: 0.9 });
    const timberRoof = new THREE.MeshStandardMaterial({ color: '#4A3428', roughness: 0.82 });

    // Stacked round log rows with protruding notched corners
    for (let i = 0; i < 6; i++) {
      const y = 0.12 + i * 0.175;
      const frontBack = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.16, 1.24), i % 2 === 0 ? logMat : logDark);
      frontBack.position.y = y;
      g.add(frontBack);
      // Crossing corner log ends
      [-0.86, 0.86].forEach((cx) => {
        [-0.58, 0.58].forEach((cz) => {
          const endX = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.22, 8), logMat);
          endX.rotation.z = Math.PI / 2;
          endX.position.set(cx + (cx > 0 ? 0.08 : -0.08), y, cz);
          const endZ = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.22, 8), logDark);
          endZ.rotation.x = Math.PI / 2;
          endZ.position.set(cx, y, cz + (cz > 0 ? 0.08 : -0.08));
          g.add(endX, endZ);
        });
      });
    }

    // Timber base gable roof revealed when snow is swept away!
    const roofL = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.12, 0.96), timberRoof);
    roofL.position.set(0, 1.38, -0.36);
    roofL.rotation.x = -0.46;
    const roofR = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.12, 0.96), timberRoof);
    roofR.position.set(0, 1.38, 0.36);
    roofR.rotation.x = 0.46;
    g.add(roofL, roofR);

    // Signature plump rounded "Snow Mushroom" domes (雪蘑菇) — all sweepable!
    const mush1 = new THREE.Mesh(new THREE.SphereGeometry(1.06, 18, 12), snowMat);
    mush1.scale.set(1.12, 0.44, 0.92);
    mush1.position.set(0, 1.56, 0);
    const mush2 = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 10), snowMat);
    mush2.scale.set(1.18, 0.38, 0.72);
    mush2.position.set(-0.56, 1.44, 0.36);
    const mush3 = mush2.clone();
    mush3.position.set(0.56, 1.44, 0.36);
    const mush4 = new THREE.Mesh(new THREE.SphereGeometry(0.58, 14, 10), snowMat);
    mush4.scale.set(1.4, 0.34, 0.75);
    mush4.position.set(0, 1.34, 0.56);
    addRoofSnow(roofSnowMeshes, mush1, g);
    addRoofSnow(roofSnowMeshes, mush2, g);
    addRoofSnow(roofSnowMeshes, mush3, g);
    addRoofSnow(roofSnowMeshes, mush4, g);

    // Translucent glistening icicles under eaves
    g.add(createIcicles(1.76, 0.8, 1.24, 9));

    // Vermilion double gate + vertical spring couplets (春联) + big red palace lanterns
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.72, 0.08),
      new THREE.MeshStandardMaterial({ color: '#AD2D2F', roughness: 0.48 })
    );
    door.position.set(0, 0.36, 0.64);
    const coupletMat = new THREE.MeshStandardMaterial({ color: '#C93838', emissive: '#591010', emissiveIntensity: 0.25 });
    [-0.32, 0.32].forEach((cx) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.02), coupletMat);
      strip.position.set(cx, 0.38, 0.65);
      g.add(strip);
    });
    const topScroll = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.02), coupletMat);
    topScroll.position.set(0, 0.76, 0.65);
    g.add(door, topScroll);

    const wL = createMullionedWindow(0.32, 0.34, '#6A2E24', 2, 2);
    wL.position.set(-0.58, 0.58, 0.64);
    const wR = createMullionedWindow(0.32, 0.34, '#6A2E24', 2, 2);
    wR.position.set(0.58, 0.58, 0.64);
    const lanL = createLantern('#D93A3A', 1.15);
    lanL.position.set(-0.44, 0.94, 0.8);
    const lanR = createLantern('#D93A3A', 1.15);
    lanR.position.set(0.44, 0.94, 0.8);
    const chim = createChimney(0.58, 1.5, -0.32, '#6A5B56', 0.92);
    g.add(wL, wR, lanL, lanR, chim);
    chimneyTop = new THREE.Vector3(0.58, 2.38, -0.32);
  } else if (style === 'japan') {
    // 白川乡合掌造 (Towering 60° A-frame thatch roof + crossed timber rafters + shoji doors + Yukimi snow-viewing lantern)
    const cedarMat = new THREE.MeshStandardMaterial({ color: '#4E3929', roughness: 0.88 });
    const thatchMat = new THREE.MeshStandardMaterial({ color: '#6E5A42', roughness: 0.95 });

    // Wooden engawa veranda base
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.64, 1.38), cedarMat);
    base.position.y = 0.32;
    g.add(base);

    // Towering 60° steep A-frame triangular prism roof
    const shape = new THREE.Shape();
    shape.moveTo(-1.12, 0);
    shape.lineTo(1.12, 0);
    shape.lineTo(0, 1.98);
    shape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: 1.56, bevelEnabled: false });
    roofGeo.translate(0, 0, -0.78);
    const roofMesh = new THREE.Mesh(roofGeo, thatchMat);
    roofMesh.position.y = 0.56;
    g.add(roofMesh);

    // Dark recessed triangular cedar gable facade showing attic levels
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-0.76, 0);
    gableShape.lineTo(0.76, 0);
    gableShape.lineTo(0, 1.62);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.08, bevelEnabled: false });
    const gableFront = new THREE.Mesh(gableGeo, cedarMat);
    gableFront.position.set(0, 0.6, 0.72);
    g.add(gableFront);

    // Exposed crossed roof ridge beams (合掌木) at peak!
    const beamMat = new THREE.MeshStandardMaterial({ color: '#3B2B1F', roughness: 0.85 });
    [-0.14, 0.14].forEach((bx) => {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.06), beamMat);
      b1.position.set(bx, 2.58, 0.64);
      b1.rotation.z = bx < 0 ? -0.45 : 0.45;
      g.add(b1);
    });
    const ridgeBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.72, 8), beamMat);
    ridgeBeam.rotation.x = Math.PI / 2;
    ridgeBeam.position.set(0, 2.5, 0);
    g.add(ridgeBeam);

    // Shoji glowing grid windows across ground floor + attic tiers
    const shojiMain = createMullionedWindow(0.84, 0.46, '#3B2B1F', 4, 2);
    shojiMain.position.set(0, 0.34, 0.71);
    const attic1 = createMullionedWindow(0.46, 0.28, '#3B2B1F', 3, 1);
    attic1.position.set(0, 1.05, 0.79);
    const attic2 = createMullionedWindow(0.26, 0.22, '#3B2B1F', 2, 1);
    attic2.position.set(0, 1.54, 0.79);
    g.add(shojiMain, attic1, attic2);

    // Split indigo Noren curtain
    const norenMat = new THREE.MeshStandardMaterial({ color: '#26415E', roughness: 0.9 });
    [-0.15, 0, 0.15].forEach((nx) => {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.19, 0.03), norenMat);
      flap.position.set(nx, 0.56, 0.78);
      g.add(flap);
    });

    // Iconic Yukimi-doro snow-viewing stone lantern
    const sLan = new THREE.Group();
    sLan.position.set(0.84, 0, 0.78);
    const sMat = new THREE.MeshStandardMaterial({ color: '#8A939C', roughness: 0.9 });
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 0.28, 6), sMat);
    leg.position.y = 0.14;
    const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 6), amberWindowMat);
    chamber.position.y = 0.34;
    const umbrella = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.12, 6), sMat);
    umbrella.position.y = 0.46;
    const umbSnow = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.06, 6), snowMat);
    umbSnow.position.y = 0.51;
    sLan.add(leg, chamber, umbrella, umbSnow);
    g.add(sLan);

    // Thick sweepable snow slabs hugging both steep 60° slopes
    const snowL = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.12, 1.52), snowMat);
    snowL.position.set(-0.58, 1.56, 0);
    snowL.rotation.z = 1.05;
    const snowR = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.12, 1.52), snowMat);
    snowR.position.set(0.58, 1.56, 0);
    snowR.rotation.z = -1.05;
    addRoofSnow(roofSnowMeshes, snowL, g);
    addRoofSnow(roofSnowMeshes, snowR, g);
    chimneyTop = new THREE.Vector3(0.0, 2.66, 0.0);
  } else if (style === 'korea') {
    // 北村传统韩屋 (Granite base, Maru veranda, sweeping concave Giwa tile roof, Changhoji paper doors, courtyard wall)
    const stoneBaseMat = new THREE.MeshStandardMaterial({ color: '#90969E', roughness: 0.9 });
    const clayMat = new THREE.MeshStandardMaterial({ color: '#E8DDCA', roughness: 0.88 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#583F2E', roughness: 0.82 });
    const giwaMat = new THREE.MeshStandardMaterial({ color: '#334654', roughness: 0.72 });

    // Raised granite masonry foundation (기단) + front steps
    const podium = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.22, 1.44), stoneBaseMat);
    podium.position.y = 0.11;
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.24), stoneBaseMat);
    step1.position.set(0, 0.05, 0.8);
    g.add(podium, step1);

    // Warm clay walls + wide wooden Maru floor deck
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.86, 1.02), clayMat);
    wall.position.set(0, 0.65, -0.04);
    const maru = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.06, 0.38), woodMat);
    maru.position.set(0, 0.25, 0.56);
    g.add(wall, maru);

    // Exposed cylindrical dark chestnut pillars (기둥)
    [-0.78, -0.26, 0.26, 0.78].forEach((px) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.056, 0.9, 10), woodMat);
      col.position.set(px, 0.67, 0.62);
      g.add(col);
    });

    // Changhoji Korean paper lattice doors glowing warmly
    [-0.52, 0, 0.52].forEach((wx, idx) => {
      const win = createMullionedWindow(idx === 1 ? 0.42 : 0.34, idx === 1 ? 0.58 : 0.46, '#4E392C', 3, 3);
      win.position.set(wx, idx === 1 ? 0.58 : 0.64, 0.48);
      g.add(win);
    });

    // Sweeping curved Hanok Giwa tile roof with upturned corners
    const curvedSlope = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.26, 1.18, 0),
      new THREE.Vector3(-0.72, 1.1, 0),
      new THREE.Vector3(0, 1.08, 0),
      new THREE.Vector3(0.72, 1.1, 0),
      new THREE.Vector3(1.26, 1.18, 0),
    ]);
    const eaveBeam = new THREE.Mesh(new THREE.TubeGeometry(curvedSlope, 24, 0.09, 8, false), giwaMat);
    eaveBeam.position.set(0, 0, 0.72);
    const eaveBeamBack = eaveBeam.clone();
    eaveBeamBack.position.z = -0.72;
    g.add(eaveBeam, eaveBeamBack);

    const roofBody = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 1.62, 0.52, 4), giwaMat);
    roofBody.rotation.y = Math.PI / 4;
    roofBody.scale.set(1.22, 1, 0.92);
    roofBody.position.y = 1.38;
    const ridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.98, 1.72, 0),
      new THREE.Vector3(0, 1.62, 0),
      new THREE.Vector3(0.98, 1.72, 0),
    ]);
    const ridge = new THREE.Mesh(new THREE.TubeGeometry(ridgeCurve, 18, 0.075, 8, false), giwaMat);
    g.add(roofBody, ridge);

    // Traditional blue-crimson silk lantern (청사초롱)
    const lan = createLantern('#5D8EA6', 0.88);
    lan.position.set(0.52, 0.92, 0.78);
    g.add(lan);

    const rs = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.54, 0.14, 4), snowMat);
    rs.rotation.y = Math.PI / 4;
    rs.scale.set(1.18, 1, 0.88);
    rs.position.y = 1.54;
    addRoofSnow(roofSnowMeshes, rs, g);
    chimneyTop = new THREE.Vector3(0.55, 1.92, -0.25);
  } else if (style === 'europe') {
    // 阿尔卑斯 / 科尔马半木筋童话屋 (Cantilevered 2nd floor, X-brace half-timber, steep slate roof + dormer + shutters + holly wreath)
    const creamMat = new THREE.MeshStandardMaterial({ color: '#F0E4CF', roughness: 0.88 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#8A837C', roughness: 0.92 });
    const oakMat = new THREE.MeshStandardMaterial({ color: '#4A3121', roughness: 0.82 });
    const slateMat = new THREE.MeshStandardMaterial({ color: '#5A3234', roughness: 0.8 });
    const shutterMat = new THREE.MeshStandardMaterial({ color: '#2F5C52', roughness: 0.78 });

    // Stone ground floor
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.68, 1.18), stoneMat);
    f1.position.y = 0.34;
    // Cantilevered wider 2nd floor (挑出二层)
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.72, 1.38), creamMat);
    f2.position.y = 1.04;
    g.add(f1, f2);

    // Rich dark-oak half-timber framing (vertical, horizontal, diagonal X-braces)
    const hBeam1 = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 1.42), oakMat);
    hBeam1.position.y = 0.7;
    const hBeam2 = hBeam1.clone();
    hBeam2.position.y = 1.38;
    g.add(hBeam1, hBeam2);
    [-0.82, -0.32, 0.32, 0.82].forEach((bx) => {
      const vBeam = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.72, 1.42), oakMat);
      vBeam.position.set(bx, 1.04, 0);
      g.add(vBeam);
    });
    // Diagonal X-braces on front facade
    [-0.57, 0.57].forEach((cx) => {
      const d1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.055, 0.04), oakMat);
      d1.position.set(cx, 1.04, 0.7);
      d1.rotation.z = 0.82;
      const d2 = d1.clone();
      d2.rotation.z = -0.82;
      g.add(d1, d2);
    });

    // Steep storybook burgundy-slate gable roof
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-0.98, 0);
    gableShape.lineTo(0.98, 0);
    gableShape.lineTo(0, 1.24);
    gableShape.closePath();
    const rGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 1.56, bevelEnabled: false });
    rGeo.translate(0, 0, -0.78);
    const roof = new THREE.Mesh(rGeo, slateMat);
    roof.position.y = 1.36;
    g.add(roof);

    // Charming protruding dormer window (老虎窗) on front slope
    const dormer = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.42), creamMat);
    dormer.position.set(0, 1.88, 0.54);
    const dormerRoof = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.28, 4), slateMat);
    dormerRoof.rotation.y = Math.PI / 4;
    dormerRoof.position.set(0, 2.18, 0.54);
    const dormerWin = createMullionedWindow(0.26, 0.24, '#4A3121', 2, 2);
    dormerWin.position.set(0, 1.88, 0.76);
    g.add(dormer, dormerRoof, dormerWin);

    // Second-floor windows with forest-green hinged shutters & flower boxes
    [-0.5, 0.5].forEach((wx) => {
      const w = createMullionedWindow(0.3, 0.34, '#4A3121', 2, 2);
      w.position.set(wx, 1.04, 0.71);
      const sL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.04), shutterMat);
      sL.position.set(wx - 0.21, 1.04, 0.72);
      const sR = sL.clone();
      sR.position.x = wx + 0.21;
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.14), oakMat);
      box.position.set(wx, 0.83, 0.75);
      g.add(w, sL, sR, box);
    });

    // Arched oak front door + Christmas holly wreath
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.54, 0.08), new THREE.MeshStandardMaterial({ color: '#6E3B2B' }));
    door.position.set(0, 0.27, 0.6);
    const wreath = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.03, 8, 16),
      new THREE.MeshStandardMaterial({ color: TOWN_CONFIG.palette.pineMid })
    );
    wreath.position.set(0, 0.38, 0.66);
    const bow = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.05, 0.03),
      new THREE.MeshStandardMaterial({ color: '#C44545' })
    );
    bow.position.set(0, 0.28, 0.67);
    const chim = createChimney(0.56, 1.72, -0.34, '#8B4B40', 0.96);
    g.add(door, wreath, bow, chim);

    // Sweepable steep roof snow blankets
    const rsL = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.11, 1.48), snowMat);
    rsL.position.set(-0.48, 1.98, 0);
    rsL.rotation.z = 0.89;
    const rsR = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.11, 1.48), snowMat);
    rsR.position.set(0.48, 1.98, 0);
    rsR.rotation.z = -0.89;
    addRoofSnow(roofSnowMeshes, rsL, g);
    addRoofSnow(roofSnowMeshes, rsR, g);
    chimneyTop = new THREE.Vector3(0.56, 2.66, -0.34);
  } else {
    // north_america: 北美维多利亚童话木屋 (Tall octagonal corner turret spire + wrap-around white porch + bay window + candy canes)
    const clapMat = new THREE.MeshStandardMaterial({ color: '#4E6A85', roughness: 0.82 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#F2F4F7', roughness: 0.7 });
    const roofMat = new THREE.MeshStandardMaterial({ color: '#2F3B4A', roughness: 0.78 });

    // Main Victorian volume
    const main = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.24, 1.16), clapMat);
    main.position.set(-0.18, 0.62, -0.08);
    g.add(main);

    // Signature tall Octagonal Corner Turret Tower + Conical Spire!
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 1.88, 8), clapMat);
    turret.position.set(0.62, 0.94, 0.18);
    const turretBand = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 8), trimMat);
    turretBand.position.set(0.62, 1.88, 0.18);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.54, 1.05, 8), roofMat);
    spire.position.set(0.62, 2.42, 0.18);
    const finial = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.03, 0.28, 6),
      new THREE.MeshStandardMaterial({ color: '#F6D07A', metalness: 0.7, roughness: 0.3 })
    );
    finial.position.set(0.62, 3.02, 0.18);
    g.add(turret, turretBand, spire, finial);

    // Turret glowing windows
    [0, 0.9, -0.9].forEach((ang) => {
      const tw = createMullionedWindow(0.2, 0.32, '#F2F4F7', 1, 2);
      tw.position.set(0.62 + Math.sin(ang) * 0.43, 1.38, 0.18 + Math.cos(ang) * 0.43);
      tw.rotation.y = ang;
      g.add(tw);
    });

    // Cross-gabled main roof
    const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.92, 4), roofMat);
    mainRoof.rotation.y = Math.PI / 4;
    mainRoof.scale.set(1.15, 1, 0.95);
    mainRoof.position.set(-0.18, 1.66, -0.08);
    g.add(mainRoof);

    // White-railed wrap-around front porch + columns
    const porch = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 0.48), trimMat);
    porch.position.set(-0.1, 0.07, 0.72);
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 0.5), roofMat);
    porchRoof.position.set(-0.1, 0.84, 0.72);
    [-0.8, -0.26, 0.26, 0.6].forEach((px) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.72, 8), trimMat);
      col.position.set(px, 0.46, 0.92);
      g.add(col);
    });
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.04), trimMat);
    railL.position.set(-0.52, 0.32, 0.92);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.6, 0.06), new THREE.MeshStandardMaterial({ color: '#A83846' }));
    door.position.set(0.02, 0.4, 0.52);
    g.add(porch, porchRoof, railL, door);

    // Glowing multi-pane Bay Window showing tiny Christmas tree silhouette inside
    const bayWin = createMullionedWindow(0.54, 0.46, '#F2F4F7', 3, 2);
    bayWin.position.set(-0.46, 0.56, 0.54);
    const insideTree = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.28, 7),
      new THREE.MeshBasicMaterial({ color: '#1F4F44' })
    );
    insideTree.position.set(-0.46, 0.52, 0.57);
    const chim = createChimney(-0.62, 1.4, -0.26, '#8A4E44', 0.95);
    g.add(bayWin, insideTree, chim);

    // Striped candy canes beside porch stairs
    [-0.18, 0.22].forEach((cx) => {
      const cane = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.34, 8),
        new THREE.MeshStandardMaterial({ color: '#D64545', roughness: 0.4 })
      );
      cane.position.set(cx, 0.17, 1.04);
      const hook = new THREE.Mesh(
        new THREE.TorusGeometry(0.045, 0.022, 6, 12, Math.PI),
        new THREE.MeshStandardMaterial({ color: '#FFF8EE', roughness: 0.4 })
      );
      hook.position.set(cx + 0.045, 0.34, 1.04);
      g.add(cane, hook);
    });

    // Sweepable snow layers on spire, main roof & porch roof
    const spireSnow = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.62, 8), snowMat);
    spireSnow.position.set(0.62, 2.66, 0.18);
    const mainSnow = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.62, 4), snowMat);
    mainSnow.rotation.y = Math.PI / 4;
    mainSnow.scale.set(1.14, 1, 0.94);
    mainSnow.position.set(-0.18, 1.84, -0.08);
    const porchSnow = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.06, 0.44), snowMat);
    porchSnow.position.set(-0.1, 0.9, 0.72);
    addRoofSnow(roofSnowMeshes, spireSnow, g);
    addRoofSnow(roofSnowMeshes, mainSnow, g);
    addRoofSnow(roofSnowMeshes, porchSnow, g);
    chimneyTop = new THREE.Vector3(-0.62, 2.34, -0.26);
  }

  return { group: g, chimneyTop, roofSnowMeshes };
}

export interface HouseEntry {
  resident: Resident;
  group: THREE.Group;
  hitTarget: THREE.Object3D;
  halo: THREE.Sprite;
  chimneyWorldPos: THREE.Vector3;
  frontDoorWorldPos: THREE.Vector3;
  mailboxWorldPos: THREE.Vector3;
  frontSnowGroup: THREE.Group;
  sweptGroup: THREE.Group;
  roofSnowMeshes: THREE.Object3D[];
  snowHitTarget: THREE.Mesh;
  groundStampPlane: THREE.Mesh;
  footprintsGroup: THREE.Group;
  mailboxLetterGroup: THREE.Group;
  mailboxGlowSprite: THREE.Sprite;
  hasUnreadMail: boolean;
  hasChimney: boolean;
  hasFirewood: boolean;
}

export interface EmptySlotEntry {
  ringIndex: number;
  slotIndex: number;
  group: THREE.Group;
  beacon: THREE.Mesh;
}

export function createBootprintMesh(coord: FootprintCoord): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color: '#4F6780',
    roughness: 0.94,
  });
  const print = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.024, 12), mat);
  print.scale.set(0.76, 1, 1.56);
  print.position.set(coord.x, 0.16, coord.z);
  print.rotation.y = coord.angle;
  return print;
}

export function buildTownHouses(
  residents: Resident[],
  highlightEmptySlots: boolean,
  selectedSlot: { ringIndex: number; slotIndex: number } | null
): {
  group: THREE.Group;
  houses: HouseEntry[];
  emptySlots: EmptySlotEntry[];
} {
  const group = new THREE.Group();
  const houses: HouseEntry[] = [];
  const emptySlots: EmptySlotEntry[] = [];
  const glowTex = createSoftGlowTexture(
    'rgba(255, 210, 130, 0.72)',
    'rgba(255, 184, 92, 0.22)',
    'rgba(255, 184, 92, 0)'
  );

  const occupiedKeys = new Set(residents.map((r) => `${r.ringIndex}-${r.slotIndex}`));

  for (const r of residents) {
    const pos = getSlotPosition(r.ringIndex, r.slotIndex);
    const houseGroup = new THREE.Group();
    houseGroup.position.set(pos.x, 0, pos.z);
    houseGroup.lookAt(0, 0, 0);
    houseGroup.userData = { kind: 'house', residentId: r.id };

    const ds = r.doorstepState || {
      snowSweptAt: null,
      firewoodAddedAt: null,
      footprintsAt: null,
      footprintCoords: [],
      mailboxNotes: [],
    };
    const styleRituals = getHouseRituals(r.houseStyle);
    const hasSweepRitual = styleRituals.some((rt) => rt.fxType === 'auto_broom_sweep');
    const hasFootprintRitual = styleRituals.some((rt) => rt.fxType === 'snow_bootprints_walk');
    const hasChimney = houseHasChimney(r.houseStyle);

    // Unified circular snow-rimmed stone plinth
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.46, 1.58, 0.14, 28), plinthMat);
    plinth.position.y = 0.05;
    plinth.receiveShadow = true;
    const snowRim = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.48, 0.06, 28), snowMat);
    snowRim.position.y = 0.12;
    houseGroup.add(plinth, snowRim);

    // Invisible snow ground plane for interactive footprint stamping
    const groundStampPlane = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 0.02, 24),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    groundStampPlane.position.y = 0.16;
    houseGroup.add(groundStampPlane);

    // Redesigned architectural landmark
    const { group: arch, chimneyTop, roofSnowMeshes } = buildArchitecturalMesh(r.houseStyle);
    arch.position.y = 0.14;
    arch.traverse((obj) => {
      obj.userData = { ...obj.userData, kind: 'house', residentId: r.id };
    });
    if (ds.snowSweptAt && hasSweepRitual) {
      roofSnowMeshes.forEach((m) => {
        m.visible = false;
      });
    }
    houseGroup.add(arch);

    // Selected door decor beside front path
    const decor = createDoorDecor(r.frontDecor);
    decor.position.set(0.92, 0.14, 0.78);
    houseGroup.add(decor);

    // Gifted 3D courtyard decors
    r.courtyardDecors.slice(0, 4).forEach((cd, idx) => {
      const cMesh = createCourtyardDecor(cd.type);
      const offsetX = idx % 2 === 0 ? -0.96 : 0.96;
      const offsetZ = idx < 2 ? 0.56 : 0.08;
      cMesh.position.set(offsetX, 0.14, offsetZ);
      houseGroup.add(cMesh);
    });

    // Doorstep Mailbox
    const mailboxGroup = new THREE.Group();
    mailboxGroup.position.set(-0.84, 0.14, 0.9);
    const mbPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.032, 0.44, 6),
      new THREE.MeshStandardMaterial({ color: '#4B3A32', roughness: 0.85 })
    );
    mbPost.position.y = 0.22;
    const mbBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.16, 0.3),
      new THREE.MeshStandardMaterial({ color: '#A83846', roughness: 0.52 })
    );
    mbBox.position.y = 0.46;
    const mbRoof = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.3, 12, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#8F2D3A', roughness: 0.55 })
    );
    mbRoof.rotation.z = Math.PI / 2;
    mbRoof.rotation.y = Math.PI / 2;
    mbRoof.position.y = 0.54;
    const mbFlag = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.14, 0.08),
      new THREE.MeshStandardMaterial({ color: '#F6D07A', emissive: '#F6D07A', emissiveIntensity: 0.35 })
    );
    mbFlag.position.set(0.12, 0.52, 0.05);

    const hasNotes = ds.mailboxNotes.length > 0;
    const hasUnreadMail = ds.mailboxNotes.some((n) => !n.read);

    const mailboxLetterGroup = new THREE.Group();
    mailboxLetterGroup.position.set(0, 0.5, 0.19);
    const letterPaper = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.11, 0.02),
      new THREE.MeshStandardMaterial({
        color: '#FAF3E4',
        emissive: hasUnreadMail ? '#FFE0A3' : '#000000',
        emissiveIntensity: hasUnreadMail ? 0.45 : 0,
        roughness: 0.7,
      })
    );
    const waxSeal = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 8, 8),
      new THREE.MeshStandardMaterial({ color: '#C94446', emissive: '#A83846', emissiveIntensity: 0.4 })
    );
    waxSeal.position.set(0, 0, 0.015);
    mailboxLetterGroup.add(letterPaper, waxSeal);
    mailboxLetterGroup.rotation.x = -0.32;
    mailboxLetterGroup.visible = hasNotes;

    const mailboxGlowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        opacity: hasUnreadMail ? 0.78 : 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    mailboxGlowSprite.position.set(0, 0.62, 0.2);
    mailboxGlowSprite.scale.set(0.68, 0.68, 1);

    mailboxGroup.add(mbPost, mbBox, mbRoof, mbFlag, mailboxLetterGroup, mailboxGlowSprite);
    houseGroup.add(mailboxGroup);

    // Entrance Snow Drift vs Swept Stone Slabs
    const frontSnowGroup = new THREE.Group();
    const drift1 = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 8), snowMat);
    drift1.scale.set(1.3, 0.18, 0.85);
    drift1.position.set(0, 0.16, 1.0);
    frontSnowGroup.add(drift1);
    frontSnowGroup.visible = !(ds.snowSweptAt && hasSweepRitual);
    houseGroup.add(frontSnowGroup);

    const sweptGroup = new THREE.Group();
    const slabMat = new THREE.MeshStandardMaterial({ color: '#7D8E9F', roughness: 0.78 });
    [0.82, 1.02, 1.22].forEach((sz, si) => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.42 - si * 0.02, 0.04, 0.15), slabMat);
      slab.position.set(0, 0.155, sz);
      sweptGroup.add(slab);
    });
    [-0.46, 0.46].forEach((bx) => {
      const bank = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), snowMat);
      bank.scale.set(0.95, 0.42, 1.85);
      bank.position.set(bx, 0.17, 1.02);
      sweptGroup.add(bank);
    });
    sweptGroup.visible = Boolean(ds.snowSweptAt && hasSweepRitual);
    houseGroup.add(sweptGroup);

    // Persisted stamped snow footprints (only on houses with snow footprint ritual)
    const footprintsGroup = new THREE.Group();
    const fpList: FootprintCoord[] = !hasFootprintRitual
      ? []
      : Array.isArray(ds.footprintCoords) && ds.footprintCoords.length > 0
      ? ds.footprintCoords
      : ds.footprintsAt
      ? [
          { x: -0.1, z: 1.38, angle: 0.1, isLeft: true },
          { x: 0.1, z: 1.24, angle: -0.1, isLeft: false },
          { x: -0.08, z: 1.1, angle: 0.08, isLeft: true },
          { x: 0.09, z: 0.96, angle: -0.08, isLeft: false },
        ]
      : [];
    fpList.forEach((c) => footprintsGroup.add(createBootprintMesh(c)));
    houseGroup.add(footprintsGroup);

    // Subtle warm window aura
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    halo.position.set(0, 1.05, 0.84);
    halo.scale.set(2.5, 2.1, 1);
    houseGroup.add(halo);

    // Generous click hit box
    const hitBox = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 2.6, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.y = 1.2;
    hitBox.userData = { kind: 'house', residentId: r.id };
    houseGroup.add(hitBox);

    group.add(houseGroup);
    houseGroup.updateMatrixWorld(true);
    const chimneyWorldPos = chimneyTop.clone().add(new THREE.Vector3(0, 0.14, 0)).applyMatrix4(houseGroup.matrixWorld);
    const frontDoorWorldPos = new THREE.Vector3(0, 0.24, 1.02).applyMatrix4(houseGroup.matrixWorld);
    const mailboxWorldPos = new THREE.Vector3(-0.84, 0.68, 1.0).applyMatrix4(houseGroup.matrixWorld);

    houses.push({
      resident: r,
      group: houseGroup,
      hitTarget: hitBox,
      halo,
      chimneyWorldPos,
      frontDoorWorldPos,
      mailboxWorldPos,
      frontSnowGroup,
      sweptGroup,
      roofSnowMeshes,
      snowHitTarget: drift1,
      groundStampPlane,
      footprintsGroup,
      mailboxLetterGroup,
      mailboxGlowSprite,
      hasUnreadMail,
      hasChimney,
      hasFirewood: hasChimney && Boolean(ds.firewoodAddedAt),
    });
  }

  // Empty ring slots (max 20 residents = 10 inner + 10 outer)
  const renderRings: number[] = [];
  if (residents.length < TOWN_CONFIG.maxResidents) {
    renderRings.push(0);
    if (
      residents.filter((r) => r.ringIndex === 0).length >= TOWN_CONFIG.ring1Slots ||
      residents.some((r) => r.ringIndex >= 1)
    ) {
      renderRings.push(1);
    }
  }

  for (const ringIndex of renderRings) {
    const total = ringIndex === 0 ? TOWN_CONFIG.ring1Slots : TOWN_CONFIG.ring2SlotsPerRing;
    for (let slotIndex = 0; slotIndex < total; slotIndex++) {
      if (occupiedKeys.has(`${ringIndex}-${slotIndex}`)) continue;
      const pos = getSlotPosition(ringIndex, slotIndex);
      const isSelected =
        selectedSlot?.ringIndex === ringIndex && selectedSlot?.slotIndex === slotIndex;

      const sGroup = new THREE.Group();
      sGroup.position.set(pos.x, 0, pos.z);
      sGroup.lookAt(0, 0, 0);

      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.06, 1.16, 0.08, 20),
        new THREE.MeshStandardMaterial({
          color: isSelected ? '#F6D07A' : highlightEmptySlots ? '#9BC8DC' : '#C9D8E6',
          emissive: isSelected ? '#F6D07A' : highlightEmptySlots ? '#6ED3D8' : '#1E3554',
          emissiveIntensity: isSelected ? 0.55 : highlightEmptySlots ? 0.35 : 0.05,
          roughness: 0.85,
          transparent: true,
          opacity: isSelected ? 0.92 : highlightEmptySlots ? 0.72 : 0.45,
        })
      );
      pad.position.y = 0.04;
      pad.userData = { kind: 'slot', ringIndex, slotIndex };

      const stake = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.035, 0.45, 6),
        new THREE.MeshStandardMaterial({ color: '#5A4638' })
      );
      stake.position.set(0, 0.24, 0);
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(isSelected ? 0.14 : 0.085, 10, 10),
        new THREE.MeshBasicMaterial({
          color: isSelected ? '#FCE9B8' : highlightEmptySlots ? '#6ED3D8' : '#FFE0A3',
        })
      );
      beacon.position.set(0, 0.5, 0);

      const hit = new THREE.Mesh(
        new THREE.CylinderGeometry(1.22, 1.22, 1.2, 12),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.y = 0.5;
      hit.userData = { kind: 'slot', ringIndex, slotIndex };

      sGroup.add(pad, stake, beacon, hit);
      group.add(sGroup);
      emptySlots.push({ ringIndex, slotIndex, group: sGroup, beacon });
    }
  }

  return { group, houses, emptySlots };
}
