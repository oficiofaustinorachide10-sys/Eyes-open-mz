import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createClockDialTexture,
  createFeltTexture,
  createPlaqueTexture,
  createWoodTexture,
} from './textures';

export interface ParlorRig {
  isSoftwareGl: boolean;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  hemiLight: THREE.HemisphereLight;
  lampSpot: THREE.SpotLight;
  lampBulbMat: THREE.MeshBasicMaterial;
  feltMat: THREE.MeshPhysicalMaterial;
  shadeMat: THREE.MeshPhysicalMaterial;
  leftClockHands: { min: THREE.Mesh; sec: THREE.Mesh };
  rightClockHands: { min: THREE.Mesh; sec: THREE.Mesh };
  disposeAll: () => void;
}

export function detectSoftwareWebGL(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function createBrassCornerBracket(brassMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, 0.08), brassMat);
  arm1.position.set(0.28, 0, 0);
  const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.65), brassMat);
  arm2.position.set(0, 0, 0.28);
  const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.26, 12), brassMat);
  rivet.position.set(0.08, 0, 0.08);
  g.add(arm1, arm2, rivet);
  return g;
}

function createCaptureTray(
  woodMat: THREE.Material,
  feltMat: THREE.Material,
  brassMat: THREE.Material
): THREE.Group {
  const tray = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 5.2), woodMat);
  base.position.y = 0.04;
  base.castShadow = true;
  base.receiveShadow = true;
  tray.add(base);

  const feltBed = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.02, 4.92), feltMat);
  feltBed.position.y = 0.085;
  feltBed.receiveShadow = true;
  tray.add(feltBed);

  const wallLong1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 5.2), woodMat);
  wallLong1.position.set(-0.69, 0.14, 0);
  const wallLong2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 5.2), woodMat);
  wallLong2.position.set(0.69, 0.14, 0);
  const wallShort1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 0.14), woodMat);
  wallShort1.position.set(0, 0.14, -2.53);
  const wallShort2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 0.14), woodMat);
  wallShort2.position.set(0, 0.14, 2.53);
  tray.add(wallLong1, wallLong2, wallShort1, wallShort2);

  // Brass corner accents
  for (const [x, z] of [[-0.72, -2.56], [0.72, -2.56], [-0.72, 2.56], [0.72, 2.56]]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 12), brassMat);
    cap.position.set(x, 0.14, z);
    tray.add(cap);
  }
  return tray;
}

function createParlorClock(
  woodMat: THREE.Material,
  brassMat: THREE.Material,
  dialTex: THREE.Texture,
  isSoftwareGl: boolean
): {
  group: THREE.Group;
  leftMin: THREE.Mesh;
  leftSec: THREE.Mesh;
  rightMin: THREE.Mesh;
  rightSec: THREE.Mesh;
} {
  const group = new THREE.Group();

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.72), woodMat);
  plinth.position.y = 0.06;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.74, 0.56), woodMat);
  body.position.y = 0.48;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const crownMolding = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.08, 0.62), woodMat);
  crownMolding.position.y = 0.87;
  group.add(crownMolding);

  // Twin clock dials
  const dialMat = new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.35 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef8ff,
    roughness: 0.06,
    metalness: 0.05,
    transparent: true,
    opacity: 0.24,
    clearcoat: 1.0,
    envMapIntensity: 1.6,
  });

  const makeDial = (xOffset: number) => {
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 12, 28), brassMat);
    bezel.position.set(xOffset, 0.48, 0.285);
    group.add(bezel);

    const face = new THREE.Mesh(new THREE.CircleGeometry(0.23, 28), dialMat);
    face.position.set(xOffset, 0.48, 0.284);
    group.add(face);

    const handMat = new THREE.MeshStandardMaterial({ color: 0x102a43, metalness: 0.6, roughness: 0.25 });
    const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.16, 0.01), handMat);
    minHand.geometry.translate(0, 0.065, 0);
    minHand.position.set(xOffset, 0.48, 0.295);
    group.add(minHand);

    const secHand = new THREE.Mesh(
      new THREE.BoxGeometry(0.01, 0.19, 0.01),
      new THREE.MeshStandardMaterial({ color: 0x9b1c1c, roughness: 0.3 })
    );
    secHand.geometry.translate(0, 0.075, 0);
    secHand.position.set(xOffset, 0.48, 0.3);
    group.add(secHand);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.23, 24), glassMat);
    lens.position.set(xOffset, 0.48, 0.312);
    group.add(lens);

    return { minHand, secHand };
  };

  const left = makeDial(-0.38);
  const right = makeDial(0.38);

  // Brass rocker lever on top
  const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.035, 0.08), brassMat);
  rocker.position.set(0, 0.94, 0);
  rocker.rotation.z = 0.09;
  group.add(rocker);

  return {
    group,
    leftMin: left.minHand,
    leftSec: left.secHand,
    rightMin: right.minHand,
    rightSec: right.secHand,
  };
}

function createCrystalTumbler(brassMat: THREE.Material, isSoftwareGl: boolean): THREE.Group {
  const g = new THREE.Group();

  const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.04, 28), brassMat);
  coaster.position.y = 0.02;
  coaster.castShadow = true;
  coaster.receiveShadow = true;
  g.add(coaster);

  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4fbff,
    roughness: 0.05,
    metalness: 0.06,
    transparent: true,
    opacity: 0.34,
    clearcoat: 1.0,
    envMapIntensity: 1.8,
  });

  const glassBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.68, 12, 1, false), crystalMat);
  glassBody.position.y = 0.38;
  glassBody.renderOrder = 2;
  g.add(glassBody);

  const liquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.275, 0.235, 0.34, 18),
    new THREE.MeshPhysicalMaterial({
      color: 0xc26c1a,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.85,
      clearcoat: 0.8,
    })
  );
  liquid.position.y = 0.24;
  g.add(liquid);

  return g;
}

function createScorepadAndPen(brassMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();

  const leather = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.06, 1.55),
    new THREE.MeshStandardMaterial({ color: 0x3b1e11, roughness: 0.68 })
  );
  leather.position.y = 0.03;
  leather.castShadow = true;
  g.add(leather);

  const paper = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.05, 1.4),
    new THREE.MeshStandardMaterial({ color: 0xf6eed8, roughness: 0.85 })
  );
  paper.position.y = 0.075;
  g.add(paper);

  const penBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 1.15, 14), brassMat);
  penBody.rotation.z = Math.PI / 2;
  penBody.rotation.y = 0.45;
  penBody.position.set(0.08, 0.13, 0.05);
  penBody.castShadow = true;
  g.add(penBody);

  const penTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.028, 0.14, 12),
    new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.8, roughness: 0.25 })
  );
  penTip.rotation.z = -Math.PI / 2;
  penTip.rotation.y = 0.45;
  penTip.position.set(0.65, 0.13, -0.22);
  g.add(penTip);

  return g;
}

export function createParlorEnvironment(container: HTMLElement): ParlorRig {
  const isSoftwareGl = detectSoftwareWebGL();
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    const notice = document.createElement('div');
    notice.style.cssText =
      'display:flex;align-items:center;justify-content:center;height:100%;padding:24px;text-align:center;color:#f7df94;font-size:14px;';
    notice.textContent =
      'O teu navegador está com WebGL desativado. Ativa a aceleração de hardware para ver o tabuleiro 3D.';
    container.appendChild(notice);
    throw err;
  }
  const isMobileViewport = typeof window !== 'undefined' && window.innerWidth < 768;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobileViewport ? 1.25 : 1.5)
  );
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });
  container.appendChild(renderer.domElement);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05160f);
  scene.fog = new THREE.FogExp2(0x05160f, 0.02);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 110);

  // Studio 3-point + Overhead Parlor Lamp lighting
  const hemiLight = new THREE.HemisphereLight(0xfff5dc, 0x0b2419, 0.65);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xcbe8ff, 0.45);
  rimLight.position.set(-8, 9, -8);
  scene.add(rimLight);

  const underLight = new THREE.PointLight(0xffd796, 0.85, 26);
  underLight.position.set(0, -6.5, 0);
  scene.add(underLight);

  const lampSpot = new THREE.SpotLight(0xffe1a4, 2.2, 42, 0.72, 0.52);
  lampSpot.position.set(0, 7.6, 0);
  if (!isSoftwareGl) {
    lampSpot.castShadow = true;
    lampSpot.shadow.mapSize.set(1024, 1024);
    lampSpot.shadow.bias = -0.0004;
    lampSpot.shadow.normalBias = 0.02;
  }
  scene.add(lampSpot);

  // Materials & Procedural Textures
  const mahoganyTex = createWoodTexture('#5d2f16', '#2a1106', maxAniso, 28);
  const mahoganyMat = new THREE.MeshStandardMaterial({
    map: mahoganyTex,
    roughness: 0.36,
    metalness: 0.06,
  });

  const darkWalnutTex = createWoodTexture('#3a1e10', '#180a04', maxAniso, 24);
  const walnutMat = new THREE.MeshStandardMaterial({
    map: darkWalnutTex,
    roughness: 0.42,
    metalness: 0.05,
  });

  const feltTex = createFeltTexture(maxAniso);
  const feltMat = new THREE.MeshPhysicalMaterial({
    map: feltTex,
    roughness: 0.92,
    metalness: 0.0,
    sheen: 0.6,
    sheenRoughness: 0.85,
    sheenColor: new THREE.Color(0x1f6e4b),
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9b04c,
    roughness: 0.24,
    metalness: 0.92,
  });

  // Overhead Banker/Parlor Lamp
  const lampCord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 7, 10),
    new THREE.MeshStandardMaterial({ color: 0x171412, roughness: 0.75 })
  );
  lampCord.position.y = 11.1;
  scene.add(lampCord);

  const lampCap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.28, 20), brassMat);
  lampCap.position.y = 7.72;
  scene.add(lampCap);

  const shadeMat = new THREE.MeshPhysicalMaterial({
    color: 0x114933,
    roughness: 0.25,
    metalness: 0.22,
    clearcoat: 0.7,
    side: THREE.DoubleSide,
  });
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.75, 32, 1, true), shadeMat);
  lampShade.position.y = 7.36;
  scene.add(lampShade);

  const shadeRim = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.032, 12, 36), brassMat);
  shadeRim.rotation.x = Math.PI / 2;
  shadeRim.position.y = 6.99;
  scene.add(shadeRim);

  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff0be });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 16), lampBulbMat);
  bulb.position.y = 7.05;
  scene.add(bulb);

  // Room Floor (far below table for parallax)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 70),
    new THREE.MeshStandardMaterial({ color: 0x05140d, roughness: 0.88 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -3.4;
  scene.add(floor);

  // Luxury Parlor Game Table (14.4 x 11.4 surface)
  const tableApron = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.72, 11.6), mahoganyMat);
  tableApron.position.y = -0.58;
  tableApron.receiveShadow = true;
  scene.add(tableApron);

  const tableFeltTop = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.08, 10.8), feltMat);
  tableFeltTop.position.y = -0.19;
  tableFeltTop.receiveShadow = true;
  scene.add(tableFeltTop);

  // Outer brass table rail trim
  const trimN = new THREE.Mesh(new THREE.BoxGeometry(14.7, 0.14, 0.14), brassMat);
  trimN.position.set(0, -0.2, -5.8);
  const trimS = trimN.clone();
  trimS.position.z = 5.8;
  const trimW = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 11.6), brassMat);
  trimW.position.set(-7.3, -0.2, 0);
  const trimE = trimW.clone();
  trimE.position.x = 7.3;
  scene.add(trimN, trimS, trimW, trimE);

  // 4 Corner Brass Brackets
  const cornerSigns: [number, number, number][] = [
    [-7.3, -5.8, 0],
    [7.3, -5.8, -Math.PI / 2],
    [7.3, 5.8, Math.PI],
    [-7.3, 5.8, Math.PI / 2],
  ];
  for (const [cx, cz, rot] of cornerSigns) {
    const br = createBrassCornerBracket(brassMat);
    br.position.set(cx, -0.24, cz);
    br.rotation.y = rot;
    scene.add(br);
  }

  // Turned Pedestal & Engraved Signature Plaque underneath
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 2.4, 28), walnutMat);
  ped.position.y = -2.1;
  scene.add(ped);

  const plaquePlate = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.06, 1.8), brassMat);
  plaquePlate.position.y = -0.96;
  scene.add(plaquePlate);

  const plaqueTex = createPlaqueTexture(maxAniso);
  const plaqueFace = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 1.3),
    new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.32, metalness: 0.65 })
  );
  plaqueFace.rotation.x = Math.PI / 2;
  plaqueFace.position.y = -0.995;
  scene.add(plaqueFace);

  // Twin Carved Wooden Capture Trays on table felt (left & right of board)
  const leftTray = createCaptureTray(walnutMat, feltMat, brassMat);
  leftTray.position.set(-5.7, -0.15, 0);
  scene.add(leftTray);

  const rightTray = createCaptureTray(walnutMat, feltMat, brassMat);
  rightTray.position.set(5.7, -0.15, 0);
  scene.add(rightTray);

  // Real Parlor Props seated flush on table felt (y = -0.15)
  const clockDialTex = createClockDialTexture(maxAniso);
  const parlorClock = createParlorClock(walnutMat, brassMat, clockDialTex, isSoftwareGl);
  parlorClock.group.position.set(-5.5, -0.15, -4.1);
  parlorClock.group.rotation.y = 0.42;
  scene.add(parlorClock.group);

  const tumbler = createCrystalTumbler(brassMat, isSoftwareGl);
  tumbler.position.set(5.65, -0.15, -4.05);
  scene.add(tumbler);

  const scorepad = createScorepadAndPen(brassMat);
  scorepad.position.set(5.65, -0.15, 3.85);
  scorepad.rotation.y = -0.25;
  scene.add(scorepad);

  const disposeAll = () => {
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    renderer.dispose();
  };

  return {
    isSoftwareGl,
    renderer,
    scene,
    camera,
    hemiLight,
    lampSpot,
    lampBulbMat,
    feltMat,
    shadeMat,
    leftClockHands: { min: parlorClock.leftMin, sec: parlorClock.leftSec },
    rightClockHands: { min: parlorClock.rightMin, sec: parlorClock.rightSec },
    disposeAll,
  };
}
