import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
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
import {
  createDieFaceTexture,
  createLudoBoardNormalMap,
  createLudoBoardTexture,
  createPhotorealisticWoodPBR,
  createRealisticDieFacePBR,
  createWoodTexture,
} from './textures';
import { soundEngine } from '../audio/soundEngine';
import { LUDO_COLORS, getLudoGridCoord } from '../engines/ludoEngine';

const _poseTmp: HandPose = { ...POSE_RELAXED };
const _ndc = new THREE.Vector2();
const _hitPoint = new THREE.Vector3();
const _boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.04);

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

const DIE_TARGET_ROT: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  2: [0, 0, Math.PI / 2],
  3: [Math.PI / 2, 0, 0],
  4: [-Math.PI / 2, 0, 0],
  5: [0, 0, -Math.PI / 2],
  6: [Math.PI, 0, 0],
};

const DIE_FACE_ORDER = [5, 2, 1, 6, 4, 3];

interface CachedLudoTextures {
  textures: THREE.Texture[];
  frameMap: THREE.Texture;
  frameNorm: THREE.Texture | null;
  frameRough: THREE.Texture | null;
  boardMap: THREE.Texture;
  boardNorm: THREE.Texture | null;
  dieMaps: THREE.Texture[];
  dieNorms: (THREE.Texture | null)[];
}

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
  private plinthMat: THREE.MeshPhysicalMaterial;
  private boardMat: THREE.MeshPhysicalMaterial;
  private dieMats: THREE.MeshPhysicalMaterial[];
  private textureCache = new Map<'pbr' | 'std', CachedLudoTextures>();
  private raycaster = new THREE.Raycaster();

  private theta = 0;
  private phi = 0.86;
  private dist = 13.6;
  private idealDist = 13.6;
  private targetDist = 13.6;
  private minDist = 6.8;
  private maxDist = 21.0;
  private targetPhi = 0.86;
  private targetTheta = 0;
  private panX = 0;
  private panZ = 0;
  private targetPanX = 0;
  private targetPanZ = 0;
  private panMode = false;

  private activePointers = new Map<number, { x: number; y: number }>();
  private pinchDist = 0;
  private pinchMid: { x: number; y: number } | null = null;
  private dragState: { x: number; y: number; moved: number; isPan: boolean } | null = null;
  private itemDrag: {
    kind: 'die' | 'pawn';
    playerIdx?: number;
    tokenIdx?: number;
    mesh: THREE.Object3D;
    origX: number;
    origY: number;
    origZ: number;
    lastSoundX: number;
    lastSoundZ: number;
    startClientX: number;
    startClientY: number;
    active: boolean;
  } | null = null;

  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private animGen = 0;
  private activeTurn = 0;
  private movableKeys = new Set<string>();
  private onPawnClick: (playerIdx: number, tokenIdx: number) => void;
  private onDieClick: () => void;
  private onLampToggle?: (lampOn: boolean) => void;

  private domPointerDown: (e: PointerEvent) => void;
  private domPointerMove: (e: PointerEvent) => void;
  private domPointerUp: (e: PointerEvent) => void;
  private domPointerCancel: (e: PointerEvent) => void;
  private domWheel: (e: WheelEvent) => void;
  private domContextMenu: (e: MouseEvent) => void;
  private domResize: () => void;

  constructor(
    private container: HTMLElement,
    onPawnClick: (playerIdx: number, tokenIdx: number) => void,
    onDieClick: () => void,
    onLampToggle?: (lampOn: boolean) => void
  ) {
    this.onPawnClick = onPawnClick;
    this.onDieClick = onDieClick;
    this.onLampToggle = onLampToggle;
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

    this.plinthMat = new THREE.MeshPhysicalMaterial({ roughness: 0.35, metalness: 0.06 });
    this.boardMat = new THREE.MeshPhysicalMaterial({ roughness: 0.42, metalness: 0.04 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.22, 8.8), this.plinthMat);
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

    const boardSurface = new THREE.Mesh(new THREE.BoxGeometry(8.02, 0.04, 8.02), this.boardMat);
    boardSurface.position.y = 0.0;
    boardSurface.receiveShadow = true;
    this.parlor.scene.add(boardSurface);

    this.dieMats = DIE_FACE_ORDER.map(
      () =>
        new THREE.MeshPhysicalMaterial({
          roughness: 0.22,
          clearcoat: 0.8,
        })
    );
    this.dieMesh = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.48, 0.48, 5, 0.085), this.dieMats);
    this.dieMesh.position.set(0, 0.26, 0);
    this.dieMesh.castShadow = true;
    this.dieMesh.userData.isDie = true;
    this.parlor.scene.add(this.dieMesh);

    this.parlor.scene.add(this.highlightGroup);
    this.parlor.scene.add(this.pawnGroup);

    this.hand = createArticulatedHand(0xd59672, LUDO_COLORS[0], true);
    this.hand.root.visible = false;
    this.parlor.scene.add(this.hand.root);

    this.applySurfaceMaterials();
    this.updateCamera();
    this.resize();

    const canvas = this.parlor.renderer.domElement;

    this.domPointerDown = (e: PointerEvent) => {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size >= 2) {
        const pts = Array.from(this.activePointers.values());
        this.pinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this.pinchMid = {
          x: (pts[0].x + pts[1].x) * 0.5,
          y: (pts[0].y + pts[1].y) * 0.5,
        };
        this.dragState = null;
        if (this.itemDrag) {
          this.itemDrag.mesh.position.set(this.itemDrag.origX, this.itemDrag.origY, this.itemDrag.origZ);
          this.itemDrag = null;
        }
        return;
      }

      if (this.activePointers.size === 1) {
        const isExplicitPan = this.panMode || e.button === 2 || e.shiftKey;
        if (!isExplicitPan) {
          const rect = canvas.getBoundingClientRect();
          const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          this.raycaster.setFromCamera(_ndc.set(ndcX, ndcY), this.parlor.camera);
          const hits = this.raycaster.intersectObjects([this.dieMesh, this.pawnGroup], true);
          if (hits.length > 0) {
            let obj: THREE.Object3D | null = hits[0].object;
            while (obj) {
              if (obj.userData.isDie) {
                this.itemDrag = {
                  kind: 'die',
                  mesh: this.dieMesh,
                  origX: this.dieMesh.position.x,
                  origY: this.dieMesh.position.y,
                  origZ: this.dieMesh.position.z,
                  lastSoundX: this.dieMesh.position.x,
                  lastSoundZ: this.dieMesh.position.z,
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  active: false,
                };
                return;
              }
              if (
                typeof obj.userData.playerIdx === 'number' &&
                typeof obj.userData.tokenIdx === 'number'
              ) {
                const key = `${obj.userData.playerIdx}-${obj.userData.tokenIdx}`;
                if (this.movableKeys.has(key)) {
                  this.itemDrag = {
                    kind: 'pawn',
                    playerIdx: obj.userData.playerIdx,
                    tokenIdx: obj.userData.tokenIdx,
                    mesh: obj,
                    origX: obj.position.x,
                    origY: obj.position.y,
                    origZ: obj.position.z,
                    lastSoundX: obj.position.x,
                    lastSoundZ: obj.position.z,
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    active: false,
                  };
                  return;
                }
              }
              obj = obj.parent;
            }
          }
        }
        this.dragState = { x: e.clientX, y: e.clientY, moved: 0, isPan: isExplicitPan };
      }
    };

    this.domPointerMove = (e: PointerEvent) => {
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (this.activePointers.size >= 2) {
        const pts = Array.from(this.activePointers.values());
        const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const mid = {
          x: (pts[0].x + pts[1].x) * 0.5,
          y: (pts[0].y + pts[1].y) * 0.5,
        };
        if (this.pinchDist > 0) {
          const delta = d - this.pinchDist;
          this.targetDist = Math.min(
            this.maxDist,
            Math.max(this.minDist, this.targetDist - delta * 0.032)
          );
        }
        if (this.pinchMid) {
          this.applyPanDelta(mid.x - this.pinchMid.x, mid.y - this.pinchMid.y);
        }
        this.pinchDist = d;
        this.pinchMid = mid;
        return;
      }

      if (this.itemDrag) {
        const movedPx =
          Math.abs(e.clientX - this.itemDrag.startClientX) +
          Math.abs(e.clientY - this.itemDrag.startClientY);
        if (movedPx > 6) {
          this.itemDrag.active = true;
        }
        if (this.itemDrag.active) {
          const rect = canvas.getBoundingClientRect();
          const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          this.raycaster.setFromCamera(_ndc.set(ndcX, ndcY), this.parlor.camera);
          if (this.raycaster.ray.intersectPlane(_boardPlane, _hitPoint)) {
            const cx = Math.max(-3.8, Math.min(3.8, _hitPoint.x));
            const cz = Math.max(-3.8, Math.min(3.8, _hitPoint.z));
            const liftY = this.itemDrag.kind === 'die' ? 0.34 : 0.22;
            this.itemDrag.mesh.position.set(cx, liftY, cz);
            if (this.itemDrag.kind === 'die') {
              this.itemDrag.mesh.rotation.x += 0.09;
              this.itemDrag.mesh.rotation.z -= 0.07;
            }
            const slideDelta = Math.hypot(
              cx - this.itemDrag.lastSoundX,
              cz - this.itemDrag.lastSoundZ
            );
            if (slideDelta > 0.08) {
              soundEngine.playDragSlide(Math.min(1.6, slideDelta * 4));
              this.itemDrag.lastSoundX = cx;
              this.itemDrag.lastSoundZ = cz;
            }
          }
        }
        return;
      }

      if (!this.dragState) return;
      const dx = e.clientX - this.dragState.x;
      const dy = e.clientY - this.dragState.y;
      this.dragState.moved += Math.abs(dx) + Math.abs(dy);
      this.dragState.x = e.clientX;
      this.dragState.y = e.clientY;
      if (this.dragState.isPan) {
        this.applyPanDelta(dx, dy);
      } else {
        this.targetTheta -= dx * 0.008;
        this.targetPhi = Math.min(Math.PI - 0.14, Math.max(0.1, this.targetPhi + dy * 0.008));
      }
    };

    this.domPointerUp = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.pinchDist = 0;
        this.pinchMid = null;
      }

      if (this.itemDrag) {
        const drag = this.itemDrag;
        this.itemDrag = null;
        if (drag.kind === 'die') {
          this.dieMesh.position.set(0, 0.26, 0);
          this.onDieClick();
        } else if (
          drag.kind === 'pawn' &&
          typeof drag.playerIdx === 'number' &&
          typeof drag.tokenIdx === 'number'
        ) {
          drag.mesh.position.set(drag.origX, drag.origY, drag.origZ);
          this.onPawnClick(drag.playerIdx, drag.tokenIdx);
        }
        return;
      }

      if (this.dragState && this.dragState.moved < 6) {
        this.handlePick(e);
      }
      this.dragState = null;
    };

    this.domPointerCancel = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.pinchDist = 0;
        this.pinchMid = null;
      }
      if (this.itemDrag) {
        this.itemDrag.mesh.position.set(this.itemDrag.origX, this.itemDrag.origY, this.itemDrag.origZ);
        this.itemDrag = null;
      }
      this.dragState = null;
    };

    this.domWheel = (e: WheelEvent) => {
      e.preventDefault();
      this.targetDist = Math.min(
        this.maxDist,
        Math.max(this.minDist, this.targetDist + e.deltaY * 0.008)
      );
    };

    this.domContextMenu = (e: MouseEvent) => e.preventDefault();
    this.domResize = () => this.resize();
    canvas.addEventListener('pointerdown', this.domPointerDown);
    canvas.addEventListener('wheel', this.domWheel, { passive: false });
    canvas.addEventListener('contextmenu', this.domContextMenu);
    window.addEventListener('pointermove', this.domPointerMove);
    window.addEventListener('pointerup', this.domPointerUp);
    window.addEventListener('pointercancel', this.domPointerCancel);
    window.addEventListener('resize', this.domResize);

    if (!this.parlor.isSoftwareGl) {
      this.parlor.renderer.compile(this.parlor.scene, this.parlor.camera);
    }

    this.startLoop();
  }

  private applyPanDelta(dx: number, dy: number): void {
    const panScale = 0.0014 * this.targetDist;
    const cosT = Math.cos(this.theta);
    const sinT = Math.sin(this.theta);
    const worldDx = (-dx * cosT - dy * sinT) * panScale;
    const worldDz = (dx * sinT - dy * cosT) * panScale;
    this.targetPanX = Math.max(-4.4, Math.min(4.4, this.targetPanX + worldDx));
    this.targetPanZ = Math.max(-4.4, Math.min(4.4, this.targetPanZ + worldDz));
  }

  private getOrBuildTextures(isPhoto: boolean): CachedLudoTextures {
    const key = isPhoto ? 'pbr' : 'std';
    const existing = this.textureCache.get(key);
    if (existing) return existing;

    const maxAniso = this.parlor.renderer.capabilities.getMaxAnisotropy();
    const textures: THREE.Texture[] = [];

    let built: CachedLudoTextures;
    if (isPhoto) {
      const framePbr = createPhotorealisticWoodPBR('#4c2612', '#230e04', maxAniso, 46, false);
      const boardTex = createLudoBoardTexture(maxAniso, true);
      const boardNorm = createLudoBoardNormalMap(maxAniso);
      textures.push(framePbr.map, framePbr.normalMap, framePbr.roughnessMap, boardTex, boardNorm);

      const dieMaps: THREE.Texture[] = [];
      const dieNorms: (THREE.Texture | null)[] = [];
      DIE_FACE_ORDER.forEach((pips) => {
        const diePbr = createRealisticDieFacePBR(pips, maxAniso);
        dieMaps.push(diePbr.map);
        dieNorms.push(diePbr.normalMap);
        textures.push(diePbr.map, diePbr.normalMap);
      });
      built = {
        textures,
        frameMap: framePbr.map,
        frameNorm: framePbr.normalMap,
        frameRough: framePbr.roughnessMap,
        boardMap: boardTex,
        boardNorm,
        dieMaps,
        dieNorms,
      };
    } else {
      const frameTex = createWoodTexture('#4c2612', '#230e04', maxAniso, 22);
      const boardTex = createLudoBoardTexture(maxAniso, false);
      textures.push(frameTex, boardTex);

      const dieMaps: THREE.Texture[] = [];
      const dieNorms: (THREE.Texture | null)[] = [];
      DIE_FACE_ORDER.forEach((pips) => {
        const tex = createDieFaceTexture(pips, maxAniso);
        dieMaps.push(tex);
        dieNorms.push(null);
        textures.push(tex);
      });
      built = {
        textures,
        frameMap: frameTex,
        frameNorm: null,
        frameRough: null,
        boardMap: boardTex,
        boardNorm: null,
        dieMaps,
        dieNorms,
      };
    }

    this.textureCache.set(key, built);
    return built;
  }

  private applySurfaceMaterials(): void {
    const isPhoto = this.parlor.isLampOn();
    const cached = this.getOrBuildTextures(isPhoto);

    this.plinthMat.map = cached.frameMap;
    this.plinthMat.normalMap = cached.frameNorm;
    this.plinthMat.roughnessMap = cached.frameRough;
    this.plinthMat.roughness = isPhoto ? 0.22 : 0.36;
    this.plinthMat.clearcoat = isPhoto ? 0.85 : 0.0;

    this.boardMat.map = cached.boardMap;
    this.boardMat.normalMap = cached.boardNorm;
    this.boardMat.normalScale.set(1.2, 1.2);
    this.boardMat.roughness = isPhoto ? 0.24 : 0.42;
    this.boardMat.clearcoat = isPhoto ? 0.72 : 0.0;
    this.boardMat.clearcoatRoughness = 0.14;

    DIE_FACE_ORDER.forEach((_pips, idx) => {
      this.dieMats[idx].map = cached.dieMaps[idx];
      this.dieMats[idx].normalMap = cached.dieNorms[idx];
      this.dieMats[idx].normalScale.set(1.6, 1.6);
      this.dieMats[idx].roughness = isPhoto ? 0.14 : 0.24;
      this.dieMats[idx].clearcoat = isPhoto ? 1.0 : 0.72;
      this.dieMats[idx].clearcoatRoughness = 0.08;
      this.dieMats[idx].needsUpdate = true;
    });

    this.plinthMat.needsUpdate = true;
    this.boardMat.needsUpdate = true;
  }

  setLampOn(on: boolean): void {
    if (this.parlor.isLampOn() === on) return;
    this.parlor.setLampState(on);
    this.applySurfaceMaterials();
  }

  setPanMode(enabled: boolean): void {
    this.panMode = enabled;
  }

  resetView(): void {
    this.targetPanX = 0;
    this.targetPanZ = 0;
    this.targetDist = this.idealDist;
    this.targetPhi = 0.86;
    this.targetTheta = 0;
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.elapsedTime;

      this.parlor.updateLighting(dt);

      if (
        Math.abs(this.phi - this.targetPhi) > 0.0005 ||
        Math.abs(this.theta - this.targetTheta) > 0.0005 ||
        Math.abs(this.dist - this.targetDist) > 0.002 ||
        Math.abs(this.panX - this.targetPanX) > 0.002 ||
        Math.abs(this.panZ - this.targetPanZ) > 0.002
      ) {
        this.phi = THREE.MathUtils.damp(this.phi, this.targetPhi, 12, dt);
        this.theta = THREE.MathUtils.damp(this.theta, this.targetTheta, 12, dt);
        this.dist = THREE.MathUtils.damp(this.dist, this.targetDist, 10, dt);
        this.panX = THREE.MathUtils.damp(this.panX, this.targetPanX, 12, dt);
        this.panZ = THREE.MathUtils.damp(this.panZ, this.targetPanZ, 12, dt);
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
    const { camera } = this.parlor;
    camera.position.set(
      this.panX + this.dist * Math.sin(this.phi) * Math.sin(this.theta),
      this.dist * Math.cos(this.phi),
      this.panZ + this.dist * Math.sin(this.phi) * Math.cos(this.theta)
    );
    camera.lookAt(this.panX, 0, this.panZ);
  }

  resize(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.parlor.renderer.setSize(w, h);
    this.parlor.camera.aspect = w / h;
    this.parlor.camera.updateProjectionMatrix();
    const ideal = Math.max(12.2, 6.0 / (0.36 * Math.min(this.parlor.camera.aspect, 1.5)));
    this.idealDist = ideal;
    this.dist = ideal;
    this.targetDist = ideal;
    this.updateCamera();
  }

  zoomBy(delta: number): void {
    this.targetDist = Math.min(this.maxDist, Math.max(this.minDist, this.targetDist + delta));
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
      [this.parlor.outletGroup, this.dieMesh, this.pawnGroup, this.highlightGroup],
      true
    );
    if (!hits.length) return;
    let obj: THREE.Object3D | null = hits[0].object;
    while (obj) {
      if (obj.userData.isLampSwitch) {
        const nextOn = !this.parlor.isLampOn();
        this.setLampOn(nextOn);
        soundEngine.play(nextOn ? 'switch_on' : 'switch_off');
        this.onLampToggle?.(nextOn);
        return;
      }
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
    this.movableKeys.clear();
    movableTokens.forEach((t) => this.movableKeys.add(`${activeTurn}-${t}`));

    this.pawnGroup.clear();
    this.highlightGroup.clear();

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

    await this.tween(280, gen, (u) => {
      hand.root.position.lerpVectors(homePos, shakePos, u);
      this.dieMesh.position.lerpVectors(new THREE.Vector3(0, 0.26, 0), new THREE.Vector3(0, 1.15, 0.55), u);
      lerpPose(POSE_RELAXED, POSE_HOLD_DIE, u, _poseTmp);
      applyHandPose(hand, _poseTmp, this.clock.elapsedTime);
    });
    if (gen !== this.animGen) {
      hand.root.visible = false;
      return;
    }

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
        this.dieMesh.position.set(0, 0.26 + bounce, 0.55 * (1 - k));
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

    this.dieMesh.position.set(0, 0.26, 0);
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
    if (gen !== this.animGen) {
      hand.root.visible = false;
      return;
    }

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
      if (gen !== this.animGen) {
        hand.root.visible = false;
        return;
      }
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
    const canvas = this.parlor.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.domPointerDown);
    canvas.removeEventListener('wheel', this.domWheel);
    canvas.removeEventListener('contextmenu', this.domContextMenu);
    window.removeEventListener('pointermove', this.domPointerMove);
    window.removeEventListener('pointerup', this.domPointerUp);
    window.removeEventListener('pointercancel', this.domPointerCancel);
    window.removeEventListener('resize', this.domResize);
    this.textureCache.forEach((entry) => entry.textures.forEach((t) => t.dispose()));
    this.textureCache.clear();
    this.pawnGeo.dispose();
    this.collarGeo.dispose();
    this.ringGeo.dispose();
    this.pawnMats.forEach((m) => m.dispose());
    this.pawnMovableMats.forEach((m) => m.dispose());
    this.goldRingMat.dispose();
    this.ringMat.dispose();
    this.plinthMat.dispose();
    this.boardMat.dispose();
    this.dieMats.forEach((m) => m.dispose());
    this.parlor.disposeAll();
    if (canvas.parentNode === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
