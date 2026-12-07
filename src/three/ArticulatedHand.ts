import * as THREE from 'three';

export interface FingerRig {
  mcp: THREE.Group;
  pip: THREE.Group;
  dip: THREE.Group;
  baseSpread: number;
  lengthScale: number;
}

export interface ThumbRig {
  cmc: THREE.Group;
  mcp: THREE.Group;
  ip: THREE.Group;
}

export interface ArticulatedHand {
  root: THREE.Group;
  wrist: THREE.Group;
  palm: THREE.Group;
  fingers: FingerRig[]; // [index, middle, ring, pinky]
  thumb: ThumbRig;
  sleeveMat: THREE.MeshStandardMaterial;
  cuffMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshPhysicalMaterial;
}

export interface HandPose {
  indexCurl: number;
  middleCurl: number;
  ringCurl: number;
  pinkyCurl: number;
  thumbOppose: number;
  thumbCurl: number;
  spread: number;
  wristPitch: number;
  wristRoll: number;
  wristYaw: number;
}

export const POSE_RELAXED: HandPose = {
  indexCurl: 0.35,
  middleCurl: 0.42,
  ringCurl: 0.52,
  pinkyCurl: 0.62,
  thumbOppose: 0.4,
  thumbCurl: 0.28,
  spread: 0.04,
  wristPitch: 0.12,
  wristRoll: 0,
  wristYaw: 0,
};

export const POSE_HOVER_OPEN: HandPose = {
  indexCurl: 0.18,
  middleCurl: 0.16,
  ringCurl: 0.24,
  pinkyCurl: 0.34,
  thumbOppose: 0.65,
  thumbCurl: 0.14,
  spread: 0.12,
  wristPitch: 0.25,
  wristRoll: 0.04,
  wristYaw: 0,
};

export const POSE_PINCH_CHECKER: HandPose = {
  indexCurl: 0.78,
  middleCurl: 0.82,
  ringCurl: 0.96,
  pinkyCurl: 1.05,
  thumbOppose: 1.05,
  thumbCurl: 0.66,
  spread: 0.02,
  wristPitch: 0.32,
  wristRoll: -0.06,
  wristYaw: 0,
};

export const POSE_PINCH_PAWN: HandPose = {
  indexCurl: 0.9,
  middleCurl: 0.85,
  ringCurl: 1.15,
  pinkyCurl: 1.25,
  thumbOppose: 1.15,
  thumbCurl: 0.76,
  spread: 0.01,
  wristPitch: 0.38,
  wristRoll: -0.05,
  wristYaw: 0,
};

export const POSE_HOLD_DIE: HandPose = {
  indexCurl: 1.05,
  middleCurl: 1.1,
  ringCurl: 1.15,
  pinkyCurl: 1.18,
  thumbOppose: 1.05,
  thumbCurl: 0.78,
  spread: 0.02,
  wristPitch: 0.1,
  wristRoll: 0.35,
  wristYaw: 0,
};

export function lerpPose(a: HandPose, b: HandPose, t: number, out: HandPose): HandPose {
  const u = Math.max(0, Math.min(1, t));
  out.indexCurl = a.indexCurl + (b.indexCurl - a.indexCurl) * u;
  out.middleCurl = a.middleCurl + (b.middleCurl - a.middleCurl) * u;
  out.ringCurl = a.ringCurl + (b.ringCurl - a.ringCurl) * u;
  out.pinkyCurl = a.pinkyCurl + (b.pinkyCurl - a.pinkyCurl) * u;
  out.thumbOppose = a.thumbOppose + (b.thumbOppose - a.thumbOppose) * u;
  out.thumbCurl = a.thumbCurl + (b.thumbCurl - a.thumbCurl) * u;
  out.spread = a.spread + (b.spread - a.spread) * u;
  out.wristPitch = a.wristPitch + (b.wristPitch - a.wristPitch) * u;
  out.wristRoll = a.wristRoll + (b.wristRoll - a.wristRoll) * u;
  out.wristYaw = a.wristYaw + (b.wristYaw - a.wristYaw) * u;
  return out;
}

export function applyHandPose(hand: ArticulatedHand, pose: HandPose, timeSec = 0): void {
  const breathe = Math.sin(timeSec * 3.1) * 0.018;

  hand.wrist.rotation.set(
    pose.wristPitch + breathe,
    pose.wristYaw,
    pose.wristRoll + Math.cos(timeSec * 2.3) * 0.014
  );

  const curls = [pose.indexCurl, pose.middleCurl, pose.ringCurl, pose.pinkyCurl];
  hand.fingers.forEach((f, idx) => {
    const c = curls[idx] + breathe * 0.7;
    const spreadAngle = f.baseSpread * (1 + pose.spread * 3.2);
    // MCP flexes downward (+X in local palm coordinates where fingers extend along +Z)
    f.mcp.rotation.set(c * 0.85, spreadAngle, 0);
    f.pip.rotation.set(c * 0.95, 0, 0);
    f.dip.rotation.set(c * 0.62, 0, 0);
  });

  // Thumb opposes across palm toward index/middle pinch point
  hand.thumb.cmc.rotation.set(
    0.32 + pose.thumbOppose * 0.42,
    -0.55 + pose.thumbOppose * 0.58,
    0.58 - pose.thumbOppose * 0.28
  );
  hand.thumb.mcp.rotation.set(pose.thumbCurl * 0.55, 0, 0);
  hand.thumb.ip.rotation.set(pose.thumbCurl * 0.72, 0, 0);
}

function createPhalanxMesh(
  rBase: number,
  rTip: number,
  length: number,
  skinMat: THREE.Material,
  nailMat?: THREE.Material
): THREE.Group {
  const seg = new THREE.Group();

  // Joint ball at origin for seamless articulation
  const jointGeo = new THREE.SphereGeometry(rBase * 1.01, 14, 12);
  const jointMesh = new THREE.Mesh(jointGeo, skinMat);
  jointMesh.castShadow = true;
  seg.add(jointMesh);

  // Tapered phalanx shaft along +Z
  const shaftGeo = new THREE.CylinderGeometry(rTip, rBase, length, 14, 1);
  shaftGeo.rotateX(Math.PI / 2);
  shaftGeo.translate(0, 0, length * 0.5);
  const shaft = new THREE.Mesh(shaftGeo, skinMat);
  shaft.scale.set(1, 0.88, 1);
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  seg.add(shaft);

  // Rounded fingertip pad & sculpted glossy fingernail on distal segment
  if (nailMat) {
    const tipGeo = new THREE.SphereGeometry(rTip * 0.98, 14, 12);
    const tip = new THREE.Mesh(tipGeo, skinMat);
    tip.scale.set(1, 0.85, 1.15);
    tip.position.set(0, 0, length);
    tip.castShadow = true;
    seg.add(tip);

    const nailGeo = new THREE.SphereGeometry(rTip * 0.78, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const nail = new THREE.Mesh(nailGeo, nailMat);
    nail.scale.set(0.92, 0.34, 1.35);
    nail.position.set(0, rTip * 0.62, length * 0.68);
    seg.add(nail);
  }

  return seg;
}

export function createArticulatedHand(
  skinHex: number,
  sleeveHex: string | number,
  isPrimaryPlayer: boolean
): ArticulatedHand {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: skinHex,
    roughness: 0.46,
    metalness: 0.0,
    clearcoat: 0.08,
    clearcoatRoughness: 0.65,
    sheen: 0.35,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0xffb899),
  });

  const nailMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4dcd0,
    roughness: 0.2,
    metalness: 0.0,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: sleeveHex,
    roughness: 0.72,
    metalness: 0.04,
  });

  const shirtCuffMat = new THREE.MeshStandardMaterial({
    color: 0xf3efe4,
    roughness: 0.62,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: isPrimaryPlayer ? 0xe5bc54 : 0xb8c4d0,
    roughness: 0.22,
    metalness: 0.9,
  });

  // Forearm + Tailored Sleeve extending behind wrist (-Z)
  const forearmProfile = [
    new THREE.Vector2(0.16, 0),
    new THREE.Vector2(0.175, 0.28),
    new THREE.Vector2(0.21, 0.75),
    new THREE.Vector2(0.24, 1.3),
    new THREE.Vector2(0.01, 1.32),
  ];
  const forearmGeo = new THREE.LatheGeometry(forearmProfile, 20);
  forearmGeo.rotateX(-Math.PI / 2);
  const forearm = new THREE.Mesh(forearmGeo, skinMat);
  forearm.scale.set(1.06, 0.78, 1);
  forearm.position.set(0, 0, -0.06);
  forearm.castShadow = true;
  root.add(forearm);

  // Luxury Wristwatch on wrist
  const strapGeo = new THREE.TorusGeometry(0.185, 0.025, 10, 24);
  const strap = new THREE.Mesh(
    strapGeo,
    new THREE.MeshStandardMaterial({ color: 0x2a180d, roughness: 0.55 })
  );
  strap.scale.set(1.08, 0.8, 1);
  strap.position.set(0, 0, -0.22);
  root.add(strap);

  const watchCase = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 20), goldMat);
  watchCase.position.set(0, 0.15, -0.22);
  root.add(watchCase);

  const watchFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.082, 0.044, 20),
    new THREE.MeshPhysicalMaterial({ color: 0x0b2a1e, roughness: 0.12, clearcoat: 1 })
  );
  watchFace.position.set(0, 0.152, -0.22);
  root.add(watchFace);

  // French White Shirt Cuff
  const shirtCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.225, 0.22, 22), shirtCuffMat);
  shirtCuff.rotation.x = Math.PI / 2;
  shirtCuff.scale.set(1.08, 1, 0.8);
  shirtCuff.position.set(0, 0, -0.44);
  shirtCuff.castShadow = true;
  root.add(shirtCuff);

  // Cufflink
  const cufflink = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 12), goldMat);
  cufflink.rotation.z = Math.PI / 2;
  cufflink.position.set(0.23, 0, -0.42);
  root.add(cufflink);

  // Tailored Jacket Sleeve
  const sleeveGeo = new THREE.CylinderGeometry(0.24, 0.31, 1.55, 24);
  sleeveGeo.rotateX(Math.PI / 2);
  const sleeve = new THREE.Mesh(sleeveGeo, sleeveMat);
  sleeve.scale.set(1.08, 0.84, 1);
  sleeve.position.set(0, 0.02, -1.26);
  sleeve.castShadow = true;
  root.add(sleeve);

  // Wrist Pivot
  const wrist = new THREE.Group();
  wrist.position.set(0, 0, -0.02);
  root.add(wrist);

  const palm = new THREE.Group();
  wrist.add(palm);

  // Sculpted anatomical palm contour via beveled ExtrudeGeometry
  const palmShape = new THREE.Shape();
  palmShape.moveTo(-0.18, 0.0);
  palmShape.quadraticCurveTo(-0.26, 0.22, -0.24, 0.48);
  palmShape.lineTo(0.23, 0.48);
  palmShape.quadraticCurveTo(0.25, 0.2, 0.18, 0.0);
  palmShape.closePath();

  const palmGeo = new THREE.ExtrudeGeometry(palmShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 4,
    curveSegments: 14,
  });
  palmGeo.rotateX(Math.PI / 2);
  palmGeo.translate(0, 0.06, 0);
  const palmMesh = new THREE.Mesh(palmGeo, skinMat);
  palmMesh.castShadow = true;
  palmMesh.receiveShadow = true;
  palm.add(palmMesh);

  // Thenar eminence (fleshy muscle pad below thumb)
  const thenar = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), skinMat);
  thenar.scale.set(1.0, 0.72, 1.55);
  thenar.position.set(-0.16, -0.03, 0.18);
  palm.add(thenar);

  // Hypothenar pad (outer palm cushion)
  const hypothenar = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), skinMat);
  hypothenar.scale.set(0.9, 0.68, 1.6);
  hypothenar.position.set(0.16, -0.025, 0.22);
  palm.add(hypothenar);

  // Dorsal tendon/knuckle bridge details
  for (let i = 0; i < 4; i++) {
    const ridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.24, 4, 8), skinMat);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.set(-0.165 + i * 0.11, 0.045, 0.28);
    palm.add(ridge);
  }

  // 4 Articulated 3-Phalanx Fingers
  const fingerSpecs = [
    { x: -0.175, z: 0.49, spread: -0.045, scale: 0.92, r: 0.048 }, // Index
    { x: -0.058, z: 0.515, spread: -0.01, scale: 1.0, r: 0.05 },   // Middle
    { x: 0.062, z: 0.495, spread: 0.02, scale: 0.93, r: 0.047 },   // Ring
    { x: 0.175, z: 0.455, spread: 0.065, scale: 0.74, r: 0.041 },  // Pinky
  ];

  const fingers: FingerRig[] = fingerSpecs.map((spec) => {
    const mcp = new THREE.Group();
    mcp.position.set(spec.x, 0.005, spec.z);
    palm.add(mcp);

    const len1 = 0.22 * spec.scale;
    const len2 = 0.16 * spec.scale;
    const len3 = 0.13 * spec.scale;

    const prox = createPhalanxMesh(spec.r, spec.r * 0.88, len1, skinMat);
    mcp.add(prox);

    const pip = new THREE.Group();
    pip.position.set(0, 0, len1);
    mcp.add(pip);

    const mid = createPhalanxMesh(spec.r * 0.86, spec.r * 0.78, len2, skinMat);
    pip.add(mid);

    const dip = new THREE.Group();
    dip.position.set(0, 0, len2);
    pip.add(dip);

    const dist = createPhalanxMesh(spec.r * 0.76, spec.r * 0.66, len3, skinMat, nailMat);
    dip.add(dist);

    return {
      mcp,
      pip,
      dip,
      baseSpread: spec.spread,
      lengthScale: spec.scale,
    };
  });

  // Opposable Articulated Thumb
  const cmc = new THREE.Group();
  cmc.position.set(-0.22, -0.02, 0.14);
  palm.add(cmc);

  const thumbBase = createPhalanxMesh(0.06, 0.053, 0.17, skinMat);
  cmc.add(thumbBase);

  const thumbMcp = new THREE.Group();
  thumbMcp.position.set(0, 0, 0.17);
  cmc.add(thumbMcp);

  const thumbMid = createPhalanxMesh(0.052, 0.047, 0.15, skinMat);
  thumbMcp.add(thumbMid);

  const thumbIp = new THREE.Group();
  thumbIp.position.set(0, 0, 0.15);
  thumbMcp.add(thumbIp);

  const thumbDist = createPhalanxMesh(0.046, 0.04, 0.13, skinMat, nailMat);
  thumbIp.add(thumbDist);

  const hand: ArticulatedHand = {
    root,
    wrist,
    palm,
    fingers,
    thumb: { cmc, mcp: thumbMcp, ip: thumbIp },
    sleeveMat,
    cuffMat: goldMat,
    skinMat,
  };

  applyHandPose(hand, POSE_RELAXED, 0);
  if (isPrimaryPlayer) {
    root.rotation.y = Math.PI;
  }

  return hand;
}
