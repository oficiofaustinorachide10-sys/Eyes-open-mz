import * as THREE from 'three';
import {
  ArticulatedHand,
  HandPose,
  POSE_HOLD_DIE,
  POSE_HOVER_OPEN,
  POSE_PINCH_PAWN,
  POSE_RELAXED,
  applyHandPose,
  createArticulatedHand,
  lerpPose,
} from './ArticulatedHand';
import { ParlorRig, createParlorEnvironment } from './ParlorEnvironment';
import { createDieFaceTexture, createLudoBoardTexture, createWoodTexture } from './textures';
import { LUDO_COLORS, getLudoGridCoord } from '../engines/ludoEngine';

const _poseTmp: HandPose = { ...POSE_RELAXED };
const _ndc = new THREE.Vector2();

function gridToWorld(r: number, c: number): [number, number] {
  const scale = 8.0 / 15.0;
  return [(c - 7) * scale, (r - 7) * scale];
}

function createLathePawnGeo(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.17, 0.0),
    new THREE.Vector2(0.175, 0.04),
    new THREE.Vector2(0.13, 0.08),
    new THREE.Vector2(0.075, 0.16),
    new THREE.Vector2(0.06, 0.3),
    new THREE.Vector2(0.105, 0.34),
    new THREE.Vector2(0.065, 0.37),
    new THREE.Vector2(0.115, 0.44),
    new THREE.Vector2(0.11, 0.51),
    new THREE.Vector2(0.065, 0.555),
    new THREE.Vector2(0.0, 0.565),
  ];
  return new THREE.LatheGeometry(pts, 28);
}

// Map die top face (1..6) to Euler rotation so that face points +Y
const DIE_TARGET_ROT: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  2: [0, 0, Math.PI / 2],
  3: [Math.PI / 2, 0, 0],
  4: [-Math.PI / 2, 0, 0],
  5: [0, 0, -Math.PI / 2],
  6: [Math.PI, 0, 0],
};

export class LudoScene3D {
  private parlor: ParlorRig;
  private pawnGroup = new THREE.Group();
  private highlightGroup = new THREE.Group();
  private dieMesh: THREE.Mesh;
  private hand: ArticulatedHand;
  private pawnGeo: THREE.LatheGeometry;
  private collarGeo: THREE.TorusGeometry;
  private ringGeo: THREE.RingGeometry;
  private pawnMats: THREE.MeshPhysicalMaterial[];
  private pawnMovableMats: THREE.MeshPhysicalMaterial[];
  private goldRingMat: THREE.MeshStandardMaterial;
  private ringMat: THREE.MeshBasicMaterial;
  private raycaster = new THREE.Raycaster();

  private theta = 0;
  private phi = 0.86;
  private dist = 13.6;
  private targetPhi = 0.86;
  private targetTheta = 0;

  private dragState: { x: number; y: number; moved: number } | null = null;
  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private animGen = 0;
  private activeTurn = 0;
  private onPawnClick: (playerIdx: number, tokenIdx: number) => void;
  private onDieClick: () => void;

  private domPointerMove: (e: PointerEvent) => void;
  private domPointerUp: (e: PointerEvent) => void;
  private domResize: () => void;

  constructor(
    private container: HTMLElement,
    onPawnClick: (playerIdx: number, tokenIdx: number) => void,
    onDieClick: () => void
  ) {
    this.onPawnClick = onPawnClick;
    this.onDieClick = onDieClick;
    this.parlor = createParlorEnvironment(container);
    this.pawnGeo = createLathePawnGeo();
    this.collarGeo = new THREE.TorusGeometry(0.105, 0.016, 8, 24);
    this.ringGeo = new THREE.RingGeometry(0.18, 0.26, 24);
    this.pawnMats = LUDO_COLORS.map(
      (col) =>
        new THREE.MeshPhysicalMaterial({
          color: col,
          roughness: 0.22,
          metalness: 0.08,
          clearcoat: 0.85,
          emissive: 0x000000,
        })
    );
    this.pawnMovableMats = LUDO_COLORS.map(
      (col) =>
        new THREE.MeshPhysicalMaterial({
          color: col,
          roughness: 0.22,
          metalness: 0.08,
          clearcoat: 0.85,
          emissive: 0x554200,
        })
    );
    this.goldRingMat = new THREE.MeshStandardMaterial({
      color: 0xf5dc8f,
      metalness: 0.85,
      roughness: 0.2,
    });
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xf7df94, side: THREE.DoubleSide });

    const maxAniso = this.parlor.renderer.capabilities.getMaxAnisotropy();
    const frameTex = createWoodTexture('#4c2612', '#230e04', maxAniso, 22);
    const ludoTex = createLudoBoardTexture(maxAniso);

    // Mahogany board plinth + Brass border + Ludo inlaid surface
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 0.22, 8.8),
      new THREE.MeshStandardMaterial({ map: frameTex, roughness: 0.35 })
    );
    plinth.position.y = -0.11;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    this.parlor.scene.add(plinth);

    const brassTrim = new THREE.Mesh(
      new THREE.BoxGeometry(8.22, 0.08, 8.22),
      new THREE.MeshStandardMaterial({ color: 0xd9b04c, roughness: 0.24, metalness: 0.9 })
    );
    brassTrim.position.y = -0.025;
    this.parlor.scene.add(brassTrim);

    const boardSurface = new THREE.Mesh(
      new THREE.BoxGeometry(8.02, 0.04, 8.02),
      new THREE.MeshStandardMaterial({ map: ludoTex, roughness: 0.42, metalness: 0.04 })
    );
    boardSurface.position.y = 0.0;
    boardSurface.receiveShadow = true;
    this.parlor.scene.add(boardSurface);

    // 3D Ivory & Gold Pip Die (Three.js BoxGeometry material order: +X, -X, +Y, -Y, +Z, -Z)
    // +Y=1, -Y=6, +X=5, -X=2, +Z=4, -Z=3
    const faceOrder = [5, 2, 1, 6, 4, 3];
    const dieMats = faceOrder.map(
      (n) =>
        new THREE.MeshPhysicalMaterial({
          map: createDieFaceTexture(n, maxAniso),
          roughness: 0.22,
          clearcoat: 0.8,
        })
    );
    this.dieMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), dieMats);
    this.dieMesh.position.set(0, 0.25, 0);
    this.dieMesh.castShadow = true;
    this.dieMesh.userData.isDie = true;
    this.parlor.scene.add(this.dieMesh);

    this.parlor.scene.add(this.highlightGroup);
    this.parlor.scene.add(this.pawnGroup);

    this.hand = createArticulatedHand(0xd59672, LUDO_COLORS[0], true);
    this.hand.root.visible = false;
    this.parlor.scene.add(this.hand.root);

    this.updateCamera();
    this.resize();

    const canvas = this.parlor.renderer.domElement;
    canvas.addEventListener('pointerdown', (e) => {
      this.dragState = { x: e.clientX, y: e.clientY, moved: 0 };
    });

    this.domPointerMove = (e: PointerEvent) => {
      if (!this.dragState) return;
      const dx = e.clientX - this.dragState.x;
      const dy = e.clientY - this.dragState.y;
      this.dragState.moved += Math.abs(dx) + Math.abs(dy);
      this.dragState.x = e.clientX;
      this.dragState.y = e.clientY;
      this.targetTheta -= dx * 0.008;
      this.targetPhi = Math.min(Math.PI - 0.14, Math.max(0.1, this.targetPhi + dy * 0.008));
    };

    this.domPointerUp = (e: PointerEvent) => {
      if (this.dragState && this.dragState.moved < 6) {
        this.handlePick(e);
      }
      this.dragState = null;
    };

    this.domResize = () => this.resize();
    window.addEventListener('pointermove', this.domPointerMove);
    window.addEventListener('pointerup', this.domPointerUp);
    window.addEventListener('resize', this.domResize);

    if (!this.parlor.isSoftwareGl) {
      this.parlor.renderer.compile(this.parlor.scene, this.parlor.camera);
    }

    this.startLoop();
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.elapsedTime;

      if (Math.abs(this.phi - this.targetPhi) > 0.0005 || Math.abs(this.theta - this.targetTheta) > 0.0005) {
        this.phi = THREE.MathUtils.damp(this.phi, this.targetPhi, 12, dt);
        this.theta = THREE.MathUtils.damp(this.theta, this.targetTheta, 12, dt);
        this.updateCamera();
      }

      for (let i = 0; i < this.highlightGroup.children.length; i++) {
        const ring = this.highlightGroup.children[i];
        const s = 1 + Math.sin(elapsed * 5 + i) * 0.1;
        ring.scale.set(s, s, 1);
      }

      if (this.activeTurn % 2 === 0) {
        this.parlor.rightClockHands.sec.rotation.z -= dt * 0.35;
      } else {
        this.parlor.leftClockHands.sec.rotation.z -= dt * 0.35;
      }

      this.parlor.renderer.render(this.parlor.scene, this.parlor.camera);
      if (this.parlor.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.parlor.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateCamera(): void {
    const { camera, lampSpot, hemiLight, lampBulbMat, scene } = this.parlor;
    camera.position.set(
      this.dist * Math.sin(this.phi) * Math.sin(this.theta),
      this.dist * Math.cos(this.phi),
      this.dist * Math.sin(this.phi) * Math.cos(this.theta)
    );
    camera.lookAt(0, 0, 0);

    const k = Math.max(0, Math.min(1, (0.82 - this.phi) / 0.52));
    lampSpot.intensity = 1.6 + k * 2.2;
    hemiLight.intensity = 0.62 + k * 0.42;
    lampBulbMat.color.setHex(k > 0.12 ? 0xfff3c6 : 0x6b5d3e);
    if (scene.background instanceof THREE.Color) {
      scene.background.setRGB(0.016 + k * 0.035, 0.065 + k * 0.065, 0.045 + k * 0.045);
    }
  }

  resize(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.parlor.renderer.setSize(w, h);
    this.parlor.camera.aspect = w / h;
    this.parlor.camera.updateProjectionMatrix();
    this.dist = Math.max(13.2, 6.2 / (0.36 * Math.min(this.parlor.camera.aspect, 1.5)));
    this.updateCamera();
  }

  toggleOrientation(): boolean {
    const goTopDown = this.targetPhi > 0.48;
    this.targetPhi = goTopDown ? 0.11 : 0.86;
    if (goTopDown) this.targetTheta = 0;
    return goTopDown;
  }

  private handlePick(e: PointerEvent): void {
    const rect = this.parlor.renderer.domElement.getBoundingClientRect();
    const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_ndc.set(ndcX, ndcY), this.parlor.camera);
    const hits = this.raycaster.intersectObjects(
      [this.dieMesh, this.pawnGroup, this.highlightGroup],
      true
    );
    if (!hits.length) return;
    let obj: THREE.Object3D | null = hits[0].object;
    while (obj) {
      if (obj.userData.isDie) {
        this.onDieClick();
        return;
      }
      if (typeof obj.userData.playerIdx === 'number' && typeof obj.userData.tokenIdx === 'number') {
        this.onPawnClick(obj.userData.playerIdx, obj.userData.tokenIdx);
        return;
      }
      obj = obj.parent;
    }
  }

  private buildPawn(playerIdx: number, movable: boolean): THREE.Group {
    const g = new THREE.Group();
    const mat = movable ? this.pawnMovableMats[playerIdx] : this.pawnMats[playerIdx];

    const body = new THREE.Mesh(this.pawnGeo, mat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const collar = new THREE.Mesh(this.collarGeo, this.goldRingMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.34;
    g.add(collar);

    return g;
  }

  renderState(
    boardState: number[],
    activeTurn: number,
    movableTokens: number[],
    diceValue: number,
    activePlayers: number
  ): void {
    this.activeTurn = activeTurn;
    this.pawnGroup.clear();
    this.highlightGroup.clear();

    // Group tokens sharing the same board coordinate so they fan out cleanly
    const coordBuckets = new Map<string, { p: number; t: number; wx: number; wz: number }[]>();
    for (let p = 0; p < activePlayers; p++) {
      for (let t = 0; t < 4; t++) {
        const prog = boardState[p * 4 + t];
        const [r, c] = getLudoGridCoord(p, t, prog);
        const [wx, wz] = gridToWorld(r, c);
        const key = `${r.toFixed(1)},${c.toFixed(1)}`;
        const arr = coordBuckets.get(key) || [];
        arr.push({ p, t, wx, wz });
        coordBuckets.set(key, arr);
      }
    }

    coordBuckets.forEach((items) => {
      items.forEach((item, k) => {
        let ox = 0;
        let oz = 0;
        if (items.length > 1) {
          const angle = (k / items.length) * Math.PI * 2;
          ox = Math.cos(angle) * 0.13;
          oz = Math.sin(angle) * 0.13;
        }
        const isMovable = item.p === activeTurn && movableTokens.includes(item.t);
        const pawn = this.buildPawn(item.p, isMovable);
        pawn.position.set(item.wx + ox, 0.02, item.wz + oz);
        if (items.length > 1) pawn.scale.setScalar(0.84);
        pawn.userData.playerIdx = item.p;
        pawn.userData.tokenIdx = item.t;
        this.pawnGroup.add(pawn);

        if (isMovable) {
          const ring = new THREE.Mesh(this.ringGeo, this.ringMat);
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(item.wx + ox, 0.032, item.wz + oz);
          ring.userData.playerIdx = item.p;
          ring.userData.tokenIdx = item.t;
          this.highlightGroup.add(ring);
        }
      });
    });

    if (diceValue >= 1 && diceValue <= 6) {
      const [rx, ry, rz] = DIE_TARGET_ROT[diceValue];
      this.dieMesh.rotation.set(rx, ry, rz);
    }
  }

  private tween(ms: number, gen: number, step: (u: number) => void): Promise<void> {
    return new Promise((resolve) => {
      const start = performance.now();
      const frame = (now: number) => {
        if (this.disposed || gen !== this.animGen) {
          resolve();
          return;
        }
        const raw = Math.min(1, (now - start) / ms);
        const smooth = raw * raw * (3 - 2 * raw);
        step(smooth);
        if (raw < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
  }

  async animateDiceToss(playerIdx: number, targetValue: number): Promise<void> {
    const gen = ++this.animGen;
    const hand = this.hand;
    hand.sleeveMat.color.set(LUDO_COLORS[playerIdx]);
    hand.root.visible = true;

    const homePos = new THREE.Vector3(0, 2.2, 5.2);
    const shakePos = new THREE.Vector3(0, 1.35, 1.2);
    hand.root.position.copy(homePos);

    // Hand scoops & shakes die
    await this.tween(280, gen, (u) => {
      hand.root.position.lerpVectors(homePos, shakePos, u);
      this.dieMesh.position.lerpVectors(new THREE.Vector3(0, 0.25, 0), new THREE.Vector3(0, 1.15, 0.55), u);
      lerpPose(POSE_RELAXED, POSE_HOLD_DIE, u, _poseTmp);
      applyHandPose(hand, _poseTmp, this.clock.elapsedTime);
    });
    if (gen !== this.animGen) { hand.root.visible = false; return; }

    // Shake gesture & release tumble onto center
    const [tx, ty, tz] = DIE_TARGET_ROT[targetValue];
    await this.tween(540, gen, (u) => {
      if (u < 0.35) {
        const s = Math.sin(u * 28) * 0.22;
        hand.root.position.set(s, 1.35 + Math.abs(s) * 0.2, 1.2);
        this.dieMesh.position.set(s, 1.15, 0.55);
        this.dieMesh.rotation.set(u * 12, u * 9, u * 7);
        applyHandPose(hand, POSE_HOLD_DIE, this.clock.elapsedTime);
      } else {
        const k = (u - 0.35) / 0.65;
        const bounce = Math.abs(Math.sin(k * Math.PI * 2.5)) * (1 - k) * 0.75;
        this.dieMesh.position.set(0, 0.25 + bounce, 0.55 * (1 - k));
        this.dieMesh.rotation.set(
          tx + (1 - k) * Math.PI * 4,
          ty + (1 - k) * Math.PI * 3,
          tz + (1 - k) * Math.PI * 2
        );
        lerpPose(POSE_HOLD_DIE, POSE_HOVER_OPEN, Math.min(1, k * 2), _poseTmp);
        applyHandPose(hand, _poseTmp, this.clock.elapsedTime);
        hand.root.position.lerpVectors(shakePos, homePos, k);
      }
    });

    this.dieMesh.position.set(0, 0.25, 0);
    this.dieMesh.rotation.set(tx, ty, tz);
    hand.root.visible = false;
  }

  async animatePawnMove(
    playerIdx: number,
    tokenIdx: number,
    fromProg: number,
    toProg: number
  ): Promise<void> {
    const gen = ++this.animGen;
    const pawn = this.pawnGroup.children.find(
      (c) => c.userData.playerIdx === playerIdx && c.userData.tokenIdx === tokenIdx
    );
    if (!pawn) return;

    const hand = this.hand;
    hand.sleeveMat.color.set(LUDO_COLORS[playerIdx]);
    hand.root.visible = true;

    const [sr, sc] = getLudoGridCoord(playerIdx, tokenIdx, fromProg);
    const [sx, sz] = gridToWorld(sr, sc);
    const homePos = new THREE.Vector3(sx, 2.2, sz + 3.6);
    const graspPos = new THREE.Vector3(sx, 0.62, sz + 0.55);

    hand.root.position.copy(homePos);
    await this.tween(240, gen, (u) => {
      hand.root.position.lerpVectors(homePos, graspPos, u);
      lerpPose(POSE_HOVER_OPEN, POSE_PINCH_PAWN, u, _poseTmp);
      applyHandPose(hand, _poseTmp, this.clock.elapsedTime);
    });
    if (gen !== this.animGen) { hand.root.visible = false; return; }

    const steps: [number, number][] = [];
    if (fromProg < 0) {
      const [r, c] = getLudoGridCoord(playerIdx, tokenIdx, 0);
      steps.push(gridToWorld(r, c));
    } else {
      for (let p = fromProg + 1; p <= toProg; p++) {
        const [r, c] = getLudoGridCoord(playerIdx, tokenIdx, p);
        steps.push(gridToWorld(r, c));
      }
    }

    let curX = pawn.position.x;
    let curZ = pawn.position.z;
    for (const [nx, nz] of steps) {
      const startX = curX;
      const startZ = curZ;
      await this.tween(130, gen, (u) => {
        const arc = Math.sin(u * Math.PI) * 0.28;
        const px = startX + (nx - startX) * u;
        const pz = startZ + (nz - startZ) * u;
        pawn.position.set(px, 0.02 + arc, pz);
        hand.root.position.set(px, 0.62 + arc, pz + 0.55);
        applyHandPose(hand, POSE_PINCH_PAWN, this.clock.elapsedTime);
      });
      curX = nx;
      curZ = nz;
      if (gen !== this.animGen) { hand.root.visible = false; return; }
    }

    await this.tween(220, gen, (u) => {
      hand.root.position.lerpVectors(
        new THREE.Vector3(curX, 0.62, curZ + 0.55),
        new THREE.Vector3(curX, 2.2, curZ + 3.6),
        u
      );
      lerpPose(POSE_PINCH_PAWN, POSE_RELAXED, u, _poseTmp);
      applyHandPose(hand, _poseTmp, this.clock.elapsedTime);
    });
    hand.root.visible = false;
  }

  dispose(): void {
    this.disposed = true;
    this.animGen++;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('pointermove', this.domPointerMove);
    window.removeEventListener('pointerup', this.domPointerUp);
    window.removeEventListener('resize', this.domResize);
    this.pawnGeo.dispose();
    this.collarGeo.dispose();
    this.ringGeo.dispose();
    this.pawnMats.forEach((m) => m.dispose());
    this.pawnMovableMats.forEach((m) => m.dispose());
    this.goldRingMat.dispose();
    this.ringMat.dispose();
    this.parlor.disposeAll();
    if (this.parlor.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.parlor.renderer.domElement);
    }
  }
}
