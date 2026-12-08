import * as THREE from 'three';
import {
  ArticulatedHand,
  HandPose,
  POSE_HOVER_OPEN,
  POSE_PINCH_CHECKER,
  POSE_RELAXED,
  applyHandPose,
  createArticulatedHand,
  lerpPose,
} from './ArticulatedHand';
import { ParlorRig, createParlorEnvironment } from './ParlorEnvironment';
import { createPhotorealisticWoodPBR, createWoodTexture } from './textures';
import { soundEngine } from '../audio/soundEngine';
import { BOARD_THEMES, BoardThemeId, DamasMove } from '../types/game';

const _poseTmp: HandPose = { ...POSE_RELAXED };
const _vecA = new THREE.Vector3();
const _ndc = new THREE.Vector2();
const _hitPoint = new THREE.Vector3();
const _boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.04);

function squareToWorld(idx: number): [number, number] {
  return [(idx & 7) - 3.5, (idx >> 3) - 3.5];
}

function createLatheCheckerGeo(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.41, 0.0),
    new THREE.Vector2(0.43, 0.03),
    new THREE.Vector2(0.43, 0.14),
    new THREE.Vector2(0.39, 0.185),
    new THREE.Vector2(0.32, 0.185),
    new THREE.Vector2(0.3, 0.165),
    new THREE.Vector2(0.24, 0.165),
    new THREE.Vector2(0.22, 0.182),
    new THREE.Vector2(0.14, 0.182),
    new THREE.Vector2(0.12, 0.168),
    new THREE.Vector2(0.0, 0.168),
  ];
  return new THREE.LatheGeometry(pts, 36);
}

interface CachedDamasTextures {
  textures: THREE.Texture[];
  darkMap: THREE.Texture;
  darkNorm: THREE.Texture | null;
  darkRough: THREE.Texture | null;
  lightMap: THREE.Texture;
  lightNorm: THREE.Texture | null;
  lightRough: THREE.Texture | null;
  frameMap: THREE.Texture;
  frameNorm: THREE.Texture | null;
  frameRough: THREE.Texture | null;
}

class SharedPieceAssets {
  checkerGeo: THREE.LatheGeometry;
  trimGeo: THREE.TorusGeometry;
  ringGeo: THREE.RingGeometry;
  crownBandGeo: THREE.CylinderGeometry;
  crownCushionGeo: THREE.SphereGeometry;
  crownProngGeo: THREE.ConeGeometry;
  crownPearlGeo: THREE.SphereGeometry;
  crownGemGeo: THREE.OctahedronGeometry;

  p1Mat: THREE.MeshPhysicalMaterial;
  p1SelMat: THREE.MeshPhysicalMaterial;
  p2Mat: THREE.MeshPhysicalMaterial;
  p2SelMat: THREE.MeshPhysicalMaterial;
  p1TrimMat: THREE.MeshStandardMaterial;
  p2TrimMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  velvetMat: THREE.MeshPhysicalMaterial;
  gemMat: THREE.MeshPhysicalMaterial;
  ringMat: THREE.MeshBasicMaterial;

  constructor(c1: string, c2: string) {
    this.checkerGeo = createLatheCheckerGeo();
    this.trimGeo = new THREE.TorusGeometry(0.28, 0.018, 10, 32);
    this.ringGeo = new THREE.RingGeometry(0.18, 0.31, 28);
    this.crownBandGeo = new THREE.CylinderGeometry(0.21, 0.175, 0.095, 24, 1, true);
    this.crownCushionGeo = new THREE.SphereGeometry(0.16, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
    this.crownProngGeo = new THREE.ConeGeometry(0.042, 0.13, 8);
    this.crownPearlGeo = new THREE.SphereGeometry(0.028, 10, 8);
    this.crownGemGeo = new THREE.OctahedronGeometry(0.048, 0);

    const makePieceMat = (hex: string, emissive: number) =>
      new THREE.MeshPhysicalMaterial({
        color: hex,
        roughness: 0.28,
        metalness: 0.08,
        clearcoat: 0.65,
        clearcoatRoughness: 0.18,
        emissive,
      });

    this.p1Mat = makePieceMat(c1, 0x000000);
    this.p1SelMat = makePieceMat(c1, 0x997011);
    this.p2Mat = makePieceMat(c2, 0x000000);
    this.p2SelMat = makePieceMat(c2, 0x997011);

    this.p1TrimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(c1).lerp(new THREE.Color(0xf7df94), 0.55),
      metalness: 0.65,
      roughness: 0.25,
    });
    this.p2TrimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(c2).lerp(new THREE.Color(0xf7df94), 0.55),
      metalness: 0.65,
      roughness: 0.25,
    });

    this.goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd24a,
      metalness: 0.92,
      roughness: 0.18,
      emissive: 0x3b2600,
      side: THREE.DoubleSide,
    });
    this.velvetMat = new THREE.MeshPhysicalMaterial({
      color: 0x801220,
      roughness: 0.85,
      sheen: 0.7,
      sheenColor: new THREE.Color(0xc93b4b),
    });
    this.gemMat = new THREE.MeshPhysicalMaterial({
      color: 0x16c778,
      roughness: 0.1,
      metalness: 0.1,
      clearcoat: 1,
    });
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xf7df94, side: THREE.DoubleSide });
  }

  setPhotorealistic(enabled: boolean): void {
    const mats = [this.p1Mat, this.p1SelMat, this.p2Mat, this.p2SelMat];
    mats.forEach((m) => {
      m.roughness = enabled ? 0.14 : 0.28;
      m.clearcoat = enabled ? 1.0 : 0.65;
      m.clearcoatRoughness = enabled ? 0.08 : 0.18;
      m.needsUpdate = true;
    });
  }

  updateColors(c1: string, c2: string): void {
    this.p1Mat.color.set(c1);
    this.p1SelMat.color.set(c1);
    this.p2Mat.color.set(c2);
    this.p2SelMat.color.set(c2);
    this.p1TrimMat.color.set(c1).lerp(new THREE.Color(0xf7df94), 0.55);
    this.p2TrimMat.color.set(c2).lerp(new THREE.Color(0xf7df94), 0.55);
  }

  dispose(): void {
    this.checkerGeo.dispose();
    this.trimGeo.dispose();
    this.ringGeo.dispose();
    this.crownBandGeo.dispose();
    this.crownCushionGeo.dispose();
    this.crownProngGeo.dispose();
    this.crownPearlGeo.dispose();
    this.crownGemGeo.dispose();
    this.p1Mat.dispose();
    this.p1SelMat.dispose();
    this.p2Mat.dispose();
    this.p2SelMat.dispose();
    this.p1TrimMat.dispose();
    this.p2TrimMat.dispose();
    this.goldMat.dispose();
    this.velvetMat.dispose();
    this.gemMat.dispose();
    this.ringMat.dispose();
  }
}

function createRoyalCrown(assets: SharedPieceAssets): THREE.Group {
  const g = new THREE.Group();

  const band = new THREE.Mesh(assets.crownBandGeo, assets.goldMat);
  band.position.y = 0.048;
  g.add(band);

  const cushion = new THREE.Mesh(assets.crownCushionGeo, assets.velvetMat);
  cushion.scale.set(1, 0.65, 1);
  cushion.position.y = 0.05;
  g.add(cushion);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const prong = new THREE.Mesh(assets.crownProngGeo, assets.goldMat);
    prong.position.set(Math.cos(a) * 0.195, 0.14, Math.sin(a) * 0.195);
    g.add(prong);

    const pearl = new THREE.Mesh(assets.crownPearlGeo, assets.goldMat);
    pearl.position.set(Math.cos(a) * 0.195, 0.215, Math.sin(a) * 0.195);
    g.add(pearl);
  }

  const topGem = new THREE.Mesh(assets.crownGemGeo, assets.gemMat);
  topGem.position.y = 0.175;
  g.add(topGem);

  g.position.y = 0.36;
  return g;
}

export class DamasScene3D {
  private parlor: ParlorRig;
  private squareMeshes: THREE.Mesh[] = [];
  private pieceGroup = new THREE.Group();
  private targetGroup = new THREE.Group();
  private trayGroup = new THREE.Group();
  private hoverTileMesh: THREE.Mesh;
  private hoverTileMat: THREE.MeshBasicMaterial;
  private handP1: ArticulatedHand;
  private handP2: ArticulatedHand;
  private assets: SharedPieceAssets;
  private raycaster = new THREE.Raycaster();

  private theta = 0;
  private phi = 0.88;
  private dist = 13.8;
  private idealDist = 13.8;
  private targetDist = 13.8;
  private minDist = 6.8;
  private maxDist = 21.0;
  private targetPhi = 0.88;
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
  private pieceDrag: {
    fromIdx: number;
    validDests: Set<number>;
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
  private activeTurn = 1;
  private colors: [string, string] = ['#f7df94', '#007168'];
  private capturedCounts: [number, number] = [0, 0];
  private lastBoardRenderKey = '';
  private currentThemeId: BoardThemeId = 'esmeralda';
  private movableStarts = new Set<number>();
  private currentLegalMoves: DamasMove[] = [];
  private showHints = false;
  private selectedSquareIdx = -1;

  private darkMat: THREE.MeshPhysicalMaterial;
  private lightMat: THREE.MeshPhysicalMaterial;
  private frameMat: THREE.MeshPhysicalMaterial;
  private textureCache = new Map<string, CachedDamasTextures>();

  private onSquareClick: (idx: number) => void;
  private onOrientationChange?: (isTopDown: boolean) => void;
  private onPieceDrop?: (fromIdx: number, toIdx: number) => void;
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
    onSquareClick: (idx: number) => void,
    onOrientationChange?: (isTopDown: boolean) => void,
    onPieceDrop?: (fromIdx: number, toIdx: number) => void,
    onLampToggle?: (lampOn: boolean) => void
  ) {
    this.onSquareClick = onSquareClick;
    this.onOrientationChange = onOrientationChange;
    this.onPieceDrop = onPieceDrop;
    this.onLampToggle = onLampToggle;

    this.parlor = createParlorEnvironment(container);
    this.assets = new SharedPieceAssets(this.colors[0], this.colors[1]);

    this.darkMat = new THREE.MeshPhysicalMaterial({ roughness: 0.42, metalness: 0.04 });
    this.lightMat = new THREE.MeshPhysicalMaterial({ roughness: 0.4, metalness: 0.04 });
    this.frameMat = new THREE.MeshPhysicalMaterial({ roughness: 0.34, metalness: 0.08 });

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd9b04c,
      roughness: 0.25,
      metalness: 0.9,
    });

    const boardPlinth = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.22, 8.9), this.frameMat);
    boardPlinth.position.y = -0.12;
    boardPlinth.castShadow = true;
    boardPlinth.receiveShadow = true;
    this.parlor.scene.add(boardPlinth);

    const brassInlay = new THREE.Mesh(new THREE.BoxGeometry(8.22, 0.08, 8.22), brassMat);
    brassInlay.position.y = -0.025;
    this.parlor.scene.add(brassInlay);

    const sqGeo = new THREE.BoxGeometry(0.985, 0.06, 0.985);
    for (let i = 0; i < 64; i++) {
      const r = i >> 3;
      const c = i & 7;
      const isDark = (r + c) % 2 === 1;
      const sqMesh = new THREE.Mesh(sqGeo, isDark ? this.darkMat : this.lightMat);
      sqMesh.position.set(c - 3.5, 0.0, r - 3.5);
      sqMesh.receiveShadow = true;
      sqMesh.userData.squareIndex = i;
      this.squareMeshes.push(sqMesh);
      this.parlor.scene.add(sqMesh);
    }

    this.hoverTileMat = new THREE.MeshBasicMaterial({
      color: 0xf7df94,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    this.hoverTileMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), this.hoverTileMat);
    this.hoverTileMesh.rotation.x = -Math.PI / 2;
    this.hoverTileMesh.position.y = 0.036;
    this.hoverTileMesh.visible = false;
    this.parlor.scene.add(this.hoverTileMesh);

    this.parlor.scene.add(this.targetGroup);
    this.parlor.scene.add(this.pieceGroup);
    this.parlor.scene.add(this.trayGroup);

    this.handP1 = createArticulatedHand(0xcf906a, this.colors[0], true);
    this.handP2 = createArticulatedHand(0xe8be9e, this.colors[1], false);
    this.handP1.root.visible = false;
    this.handP2.root.visible = false;
    this.parlor.scene.add(this.handP1.root, this.handP2.root);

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
        this.hoverTileMesh.visible = false;
        if (this.pieceDrag) {
          this.pieceDrag.mesh.position.set(
            this.pieceDrag.origX,
            this.pieceDrag.origY,
            this.pieceDrag.origZ
          );
          this.pieceDrag = null;
          this.rebuildTargetRings(this.selectedSquareIdx);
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
          const hits = this.raycaster.intersectObjects([this.pieceGroup], true);
          if (hits.length > 0) {
            let obj: THREE.Object3D | null = hits[0].object;
            while (obj && obj.userData.squareIndex === undefined) {
              obj = obj.parent;
            }
            if (obj && typeof obj.userData.squareIndex === 'number') {
              const sqIdx = obj.userData.squareIndex;
              if (this.movableStarts.has(sqIdx)) {
                const validDests = new Set(
                  this.currentLegalMoves
                    .filter((m) => m.p[0] === sqIdx)
                    .map((m) => m.p[m.p.length - 1])
                );
                this.pieceDrag = {
                  fromIdx: sqIdx,
                  validDests,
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
          }
        }

        this.dragState = { x: e.clientX, y: e.clientY, moved: 0, isPan: isExplicitPan };
      }
    };

    this.domPointerMove = (e: PointerEvent) => {
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      // Two-finger pinch zoom + simultaneous midpoint pan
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

      // Dragging a movable checker across the board
      if (this.pieceDrag) {
        const movedPx =
          Math.abs(e.clientX - this.pieceDrag.startClientX) +
          Math.abs(e.clientY - this.pieceDrag.startClientY);
        if (movedPx > 6 && !this.pieceDrag.active) {
          this.pieceDrag.active = true;
          this.rebuildTargetRings(this.pieceDrag.fromIdx, true);
        }
        if (this.pieceDrag.active) {
          const rect = canvas.getBoundingClientRect();
          const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          this.raycaster.setFromCamera(_ndc.set(ndcX, ndcY), this.parlor.camera);
          if (this.raycaster.ray.intersectPlane(_boardPlane, _hitPoint)) {
            const clampedX = Math.max(-3.9, Math.min(3.9, _hitPoint.x));
            const clampedZ = Math.max(-3.9, Math.min(3.9, _hitPoint.z));
            this.pieceDrag.mesh.position.set(clampedX, 0.26, clampedZ);

            const hoverCol = Math.max(0, Math.min(7, Math.round(clampedX + 3.5)));
            const hoverRow = Math.max(0, Math.min(7, Math.round(clampedZ + 3.5)));
            const hoverIdx = hoverRow * 8 + hoverCol;
            if (hoverIdx !== this.pieceDrag.fromIdx) {
              const [hx, hz] = squareToWorld(hoverIdx);
              this.hoverTileMesh.position.set(hx, 0.036, hz);
              this.hoverTileMat.color.setHex(
                this.pieceDrag.validDests.has(hoverIdx) ? 0x34d399 : 0xef4444
              );
              this.hoverTileMesh.visible = true;
            } else {
              this.hoverTileMesh.visible = false;
            }

            const slideDelta = Math.hypot(
              clampedX - this.pieceDrag.lastSoundX,
              clampedZ - this.pieceDrag.lastSoundZ
            );
            if (slideDelta > 0.075) {
              soundEngine.playDragSlide(Math.min(1.7, slideDelta * 4.2));
              this.pieceDrag.lastSoundX = clampedX;
              this.pieceDrag.lastSoundZ = clampedZ;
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

      if (this.pieceDrag) {
        const pd = this.pieceDrag;
        this.pieceDrag = null;
        this.hoverTileMesh.visible = false;
        if (!pd.active) {
          pd.mesh.position.set(pd.origX, pd.origY, pd.origZ);
          this.onSquareClick(pd.fromIdx);
        } else {
          const dropCol = Math.max(0, Math.min(7, Math.round(pd.mesh.position.x + 3.5)));
          const dropRow = Math.max(0, Math.min(7, Math.round(pd.mesh.position.z + 3.5)));
          const toIdx = dropRow * 8 + dropCol;
          pd.mesh.position.set(pd.origX, pd.origY, pd.origZ);
          if (toIdx !== pd.fromIdx && pd.validDests.has(toIdx) && this.onPieceDrop) {
            this.onPieceDrop(pd.fromIdx, toIdx);
          } else {
            this.rebuildTargetRings(this.selectedSquareIdx);
            this.onSquareClick(pd.fromIdx);
          }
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
      this.hoverTileMesh.visible = false;
      if (this.pieceDrag) {
        this.pieceDrag.mesh.position.set(
          this.pieceDrag.origX,
          this.pieceDrag.origY,
          this.pieceDrag.origZ
        );
        this.pieceDrag = null;
        this.rebuildTargetRings(this.selectedSquareIdx);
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

  private getOrBuildTextures(themeId: BoardThemeId, isPhoto: boolean): CachedDamasTextures {
    const cacheKey = `${themeId}:${isPhoto ? 'pbr' : 'std'}`;
    const existing = this.textureCache.get(cacheKey);
    if (existing) return existing;

    const theme = BOARD_THEMES.find((t) => t.id === themeId) || BOARD_THEMES[0];
    const maxAniso = this.parlor.renderer.capabilities.getMaxAnisotropy();

    let built: CachedDamasTextures;
    if (isPhoto) {
      const darkPbr = createPhotorealisticWoodPBR(
        theme.darkSquare[0],
        theme.darkSquare[1],
        maxAniso,
        42,
        true
      );
      const lightPbr = createPhotorealisticWoodPBR(
        theme.lightSquare[0],
        theme.lightSquare[1],
        maxAniso,
        42,
        true
      );
      const framePbr = createPhotorealisticWoodPBR(
        theme.frameWood[0],
        theme.frameWood[1],
        maxAniso,
        48,
        false
      );
      built = {
        textures: [
          darkPbr.map,
          darkPbr.normalMap,
          darkPbr.roughnessMap,
          lightPbr.map,
          lightPbr.normalMap,
          lightPbr.roughnessMap,
          framePbr.map,
          framePbr.normalMap,
          framePbr.roughnessMap,
        ],
        darkMap: darkPbr.map,
        darkNorm: darkPbr.normalMap,
        darkRough: darkPbr.roughnessMap,
        lightMap: lightPbr.map,
        lightNorm: lightPbr.normalMap,
        lightRough: lightPbr.roughnessMap,
        frameMap: framePbr.map,
        frameNorm: framePbr.normalMap,
        frameRough: framePbr.roughnessMap,
      };
    } else {
      const darkTex = createWoodTexture(theme.darkSquare[0], theme.darkSquare[1], maxAniso, 16);
      const lightTex = createWoodTexture(theme.lightSquare[0], theme.lightSquare[1], maxAniso, 16);
      const frameTex = createWoodTexture(theme.frameWood[0], theme.frameWood[1], maxAniso, 22);
      built = {
        textures: [darkTex, lightTex, frameTex],
        darkMap: darkTex,
        darkNorm: null,
        darkRough: null,
        lightMap: lightTex,
        lightNorm: null,
        lightRough: null,
        frameMap: frameTex,
        frameNorm: null,
        frameRough: null,
      };
    }
    this.textureCache.set(cacheKey, built);
    return built;
  }

  private applySurfaceMaterials(): void {
    const theme = BOARD_THEMES.find((t) => t.id === this.currentThemeId) || BOARD_THEMES[0];
    const isPhoto = this.parlor.isLampOn();
    const cached = this.getOrBuildTextures(this.currentThemeId, isPhoto);

    this.darkMat.map = cached.darkMap;
    this.darkMat.normalMap = cached.darkNorm;
    this.darkMat.roughnessMap = cached.darkRough;
    this.darkMat.normalScale.set(1.25, 1.25);
    this.darkMat.roughness = isPhoto ? 0.24 : 0.44;
    this.darkMat.clearcoat = isPhoto ? 0.78 : 0.0;
    this.darkMat.clearcoatRoughness = 0.14;

    this.lightMat.map = cached.lightMap;
    this.lightMat.normalMap = cached.lightNorm;
    this.lightMat.roughnessMap = cached.lightRough;
    this.lightMat.normalScale.set(1.25, 1.25);
    this.lightMat.roughness = isPhoto ? 0.24 : 0.42;
    this.lightMat.clearcoat = isPhoto ? 0.78 : 0.0;
    this.lightMat.clearcoatRoughness = 0.14;

    this.frameMat.map = cached.frameMap;
    this.frameMat.normalMap = cached.frameNorm;
    this.frameMat.roughnessMap = cached.frameRough;
    this.frameMat.normalScale.set(1.15, 1.15);
    this.frameMat.roughness = isPhoto ? 0.22 : 0.36;
    this.frameMat.clearcoat = isPhoto ? 0.85 : 0.0;
    this.frameMat.clearcoatRoughness = 0.12;

    this.darkMat.needsUpdate = true;
    this.lightMat.needsUpdate = true;
    this.frameMat.needsUpdate = true;
    this.assets.setPhotorealistic(isPhoto);

    this.parlor.feltMat.color.set(theme.feltHex);
    this.parlor.shadeMat.color.set(theme.feltHex);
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
    this.targetPhi = 0.88;
    this.targetTheta = 0;
    this.onOrientationChange?.(false);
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

      for (let i = 0; i < this.targetGroup.children.length; i++) {
        const ring = this.targetGroup.children[i];
        ring.position.y = 0.04 + Math.sin(elapsed * 4 + i) * 0.008;
      }

      if (this.activeTurn === 1) {
        this.parlor.rightClockHands.sec.rotation.z -= dt * 0.35;
        this.parlor.rightClockHands.min.rotation.z -= dt * 0.025;
      } else {
        this.parlor.leftClockHands.sec.rotation.z -= dt * 0.35;
        this.parlor.leftClockHands.min.rotation.z -= dt * 0.025;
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
    const ideal = Math.max(12.2, 6.0 / (0.37 * Math.min(this.parlor.camera.aspect, 1.55)));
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
    this.targetPhi = goTopDown ? 0.11 : 0.88;
    if (goTopDown) this.targetTheta = 0;
    this.onOrientationChange?.(goTopDown);
    return goTopDown;
  }

  setPerspectiveSide(viewerSide: 1 | -1): void {
    this.targetTheta = viewerSide === 1 ? 0 : Math.PI;
  }

  setColors(c1: string, c2: string): void {
    this.colors = [c1, c2];
    this.assets.updateColors(c1, c2);
    this.handP1.sleeveMat.color.set(c1);
    this.handP2.sleeveMat.color.set(c2);
    this.lastBoardRenderKey = '';
  }

  setTheme(themeId: BoardThemeId): void {
    this.currentThemeId = themeId;
    this.applySurfaceMaterials();
  }

  private handlePick(e: PointerEvent): void {
    const rect = this.parlor.renderer.domElement.getBoundingClientRect();
    const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_ndc.set(ndcX, ndcY), this.parlor.camera);
    const hits = this.raycaster.intersectObjects(
      [this.parlor.outletGroup, ...this.squareMeshes, this.pieceGroup, this.targetGroup],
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
      if (typeof obj.userData.squareIndex === 'number') {
        this.onSquareClick(obj.userData.squareIndex);
        return;
      }
      obj = obj.parent;
    }
  }

  private buildCheckerPiece(value: number, selected: boolean): THREE.Group {
    const isP1 = value > 0;
    const isKing = Math.abs(value) === 2;
    const mat = isP1
      ? selected
        ? this.assets.p1SelMat
        : this.assets.p1Mat
      : selected
      ? this.assets.p2SelMat
      : this.assets.p2Mat;
    const trimMat = isP1 ? this.assets.p1TrimMat : this.assets.p2TrimMat;

    const g = new THREE.Group();
    const disc1 = new THREE.Mesh(this.assets.checkerGeo, mat);
    disc1.position.y = 0.03;
    disc1.castShadow = true;
    disc1.receiveShadow = true;
    g.add(disc1);

    const trim = new THREE.Mesh(this.assets.trimGeo, trimMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.215;
    g.add(trim);

    if (isKing) {
      const disc2 = new THREE.Mesh(this.assets.checkerGeo, mat);
      disc2.position.y = 0.21;
      disc2.castShadow = true;
      g.add(disc2);
      g.add(createRoyalCrown(this.assets));
    }

    return g;
  }

  private rebuildTargetRings(sourceIdx: number, forceShow = false): void {
    this.targetGroup.clear();
    if ((!this.showHints && !forceShow) || sourceIdx < 0) return;

    const dests = new Set(
      this.currentLegalMoves
        .filter((m) => m.p[0] === sourceIdx)
        .map((m) => m.p[m.p.length - 1])
    );
    dests.forEach((idx) => {
      const [x, z] = squareToWorld(idx);
      const ring = new THREE.Mesh(this.assets.ringGeo, this.assets.ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.04, z);
      ring.userData.squareIndex = idx;
      this.targetGroup.add(ring);
    });
  }

  renderBoard(
    board: number[],
    selectedIdx: number,
    legalMoves: DamasMove[],
    turn: number,
    showMoveHints = false,
    canInteract = true
  ): void {
    this.activeTurn = turn;
    this.currentLegalMoves = legalMoves;
    this.showHints = showMoveHints;
    this.selectedSquareIdx = selectedIdx;
    this.movableStarts.clear();
    if (canInteract) {
      legalMoves.forEach((m) => this.movableStarts.add(m.p[0]));
    }

    const renderKey = `${board.join(',')}|${selectedIdx}|${showMoveHints ? 1 : 0}|${turn}|${canInteract ? 1 : 0}`;
    if (renderKey === this.lastBoardRenderKey) return;
    this.lastBoardRenderKey = renderKey;

    this.pieceGroup.clear();
    this.rebuildTargetRings(selectedIdx, selectedIdx >= 0);

    let p1Count = 0;
    let p2Count = 0;
    for (let i = 0; i < 64; i++) {
      const val = board[i];
      if (!val) continue;
      if (val > 0) p1Count++;
      else p2Count++;

      const [x, z] = squareToWorld(i);
      const piece = this.buildCheckerPiece(val, i === selectedIdx);
      piece.position.set(x, i === selectedIdx ? 0.16 : 0.0, z);
      piece.userData.squareIndex = i;
      this.pieceGroup.add(piece);
    }

    const capP2 = Math.max(0, 12 - p2Count);
    const capP1 = Math.max(0, 12 - p1Count);
    if (capP1 !== this.capturedCounts[0] || capP2 !== this.capturedCounts[1]) {
      this.capturedCounts = [capP1, capP2];
      this.rebuildCapturedTrays(capP1, capP2);
    }
  }

  private rebuildCapturedTrays(capP1: number, capP2: number): void {
    this.trayGroup.clear();
    for (let k = 0; k < capP2; k++) {
      const piece = this.buildCheckerPiece(-1, false);
      const row = k % 5;
      const layer = Math.floor(k / 5);
      piece.position.set(
        5.7 + (layer % 2 === 0 ? -0.18 : 0.18),
        -0.06 + Math.floor(layer / 2) * 0.18,
        -2.2 + row * 0.9
      );
      this.trayGroup.add(piece);
    }
    for (let k = 0; k < capP1; k++) {
      const piece = this.buildCheckerPiece(1, false);
      const row = k % 5;
      const layer = Math.floor(k / 5);
      piece.position.set(
        -5.7 + (layer % 2 === 0 ? -0.18 : 0.18),
        -0.06 + Math.floor(layer / 2) * 0.18,
        -1.8 + row * 0.9
      );
      this.trayGroup.add(piece);
    }
  }

  cancelAnimations(): void {
    this.animGen++;
    this.handP1.root.visible = false;
    this.handP2.root.visible = false;
  }

  private tween(ms: number, gen: number, step: (u: number, dt: number) => void): Promise<void> {
    return new Promise((resolve) => {
      const start = performance.now();
      let prev = start;
      const frame = (now: number) => {
        if (this.disposed || gen !== this.animGen) {
          resolve();
          return;
        }
        const raw = Math.min(1, (now - start) / ms);
        const smooth = raw * raw * (3 - 2 * raw);
        const dt = (now - prev) / 1000;
        prev = now;
        step(smooth, dt);
        if (raw < 1) {
          requestAnimationFrame(frame);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }

  private async glideHand(
    hand: ArticulatedHand,
    fromPos: THREE.Vector3,
    toPos: THREE.Vector3,
    fromPose: HandPose,
    toPose: HandPose,
    ms: number,
    gen: number,
    arcY = 0
  ): Promise<void> {
    await this.tween(ms, gen, (u) => {
      _vecA.lerpVectors(fromPos, toPos, u);
      if (arcY !== 0) {
        _vecA.y += Math.sin(u * Math.PI) * arcY;
      }
      hand.root.position.copy(_vecA);

      lerpPose(fromPose, toPose, u, _poseTmp);
      const velFactor = Math.sin(u * Math.PI);
      _poseTmp.wristRoll += (toPos.x - fromPos.x) * 0.03 * velFactor;
      _poseTmp.wristPitch += velFactor * 0.08;
      applyHandPose(hand, _poseTmp, this.clock.elapsedTime);
    });
  }

  async animateMove(move: DamasMove, side: number, movePieceWithHand: boolean): Promise<void> {
    const gen = this.animGen;
    const isP1 = side === 1;
    const hand = isP1 ? this.handP1 : this.handP2;
    const zOffset = isP1 ? 0.56 : -0.56;
    const homePos = new THREE.Vector3(isP1 ? 1.5 : -1.5, 2.3, isP1 ? 6.8 : -6.8);

    hand.root.visible = true;
    hand.root.position.copy(homePos);
    applyHandPose(hand, POSE_RELAXED, this.clock.elapsedTime);

    const movingMesh = this.pieceGroup.children.find(
      (c) => c.userData.squareIndex === move.p[0]
    );

    if (movePieceWithHand && movingMesh) {
      const [sx, sz] = squareToWorld(move.p[0]);
      const hoverPos = new THREE.Vector3(sx, 1.05, sz + zOffset);
      const graspPos = new THREE.Vector3(sx, 0.34, sz + zOffset);

      await this.glideHand(hand, homePos, hoverPos, POSE_RELAXED, POSE_HOVER_OPEN, 320, gen, 0.35);
      if (gen !== this.animGen) return;

      await this.glideHand(hand, hoverPos, graspPos, POSE_HOVER_OPEN, POSE_PINCH_CHECKER, 180, gen);
      if (gen !== this.animGen) return;

      let curPos = graspPos.clone();
      for (const destIdx of move.p.slice(1)) {
        const [tx, tz] = squareToWorld(destIdx);
        const px = movingMesh.position.x;
        const pz = movingMesh.position.z;
        const nextGrasp = new THREE.Vector3(tx, 0.34, tz + zOffset);
        await this.tween(380, gen, (u) => {
          const arcH = 0.52 * Math.sin(u * Math.PI);
          const nx = px + (tx - px) * u;
          const nz = pz + (tz - pz) * u;
          movingMesh.position.set(nx, arcH, nz);
          hand.root.position.set(nx, 0.34 + arcH, nz + zOffset);

          lerpPose(POSE_PINCH_CHECKER, POSE_PINCH_CHECKER, 1, _poseTmp);
          _poseTmp.wristRoll += (tx - px) * 0.04 * Math.sin(u * Math.PI);
          applyHandPose(hand, _poseTmp, this.clock.elapsedTime);
        });
        curPos = nextGrasp;
        if (gen !== this.animGen) return;
      }

      const releasePos = new THREE.Vector3(curPos.x, 1.15, curPos.z);
      await this.glideHand(hand, curPos, releasePos, POSE_PINCH_CHECKER, POSE_HOVER_OPEN, 170, gen);
      curPos = releasePos;
      if (gen !== this.animGen) return;

      for (const capIdx of move.c) {
        const capMesh = this.pieceGroup.children.find((c) => c.userData.squareIndex === capIdx);
        if (!capMesh) continue;
        const [cx, cz] = squareToWorld(capIdx);
        const capHover = new THREE.Vector3(cx, 1.0, cz + zOffset);
        const capGrasp = new THREE.Vector3(cx, 0.34, cz + zOffset);
        const trayX = isP1 ? 5.7 : -5.7;
        const trayZ = isP1 ? 0.1 : -0.5;
        const trayDrop = new THREE.Vector3(trayX, 0.45, trayZ + zOffset);

        await this.glideHand(hand, curPos, capHover, POSE_HOVER_OPEN, POSE_HOVER_OPEN, 230, gen, 0.25);
        await this.glideHand(hand, capHover, capGrasp, POSE_HOVER_OPEN, POSE_PINCH_CHECKER, 140, gen);
        if (gen !== this.animGen) return;

        await this.tween(340, gen, (u) => {
          const arcH = 0.65 * Math.sin(u * Math.PI);
          const nx = cx + (trayX - cx) * u;
          const nz = cz + (trayZ - cz) * u;
          capMesh.position.set(nx, arcH, nz);
          hand.root.position.set(nx, 0.34 + arcH, nz + zOffset);
          applyHandPose(hand, POSE_PINCH_CHECKER, this.clock.elapsedTime);
        });
        capMesh.visible = false;
        curPos = trayDrop;
      }

      await this.glideHand(hand, curPos, homePos, POSE_HOVER_OPEN, POSE_RELAXED, 300, gen, 0.3);
    } else {
      if (movingMesh) {
        for (const destIdx of move.p.slice(1)) {
          const [tx, tz] = squareToWorld(destIdx);
          const px = movingMesh.position.x;
          const pz = movingMesh.position.z;
          await this.tween(240, gen, (u) => {
            movingMesh.position.set(px + (tx - px) * u, 0.44 * Math.sin(u * Math.PI), pz + (tz - pz) * u);
          });
          if (gen !== this.animGen) return;
        }
      }

      if (move.c.length > 0) {
        let curPos = homePos.clone();
        for (const capIdx of move.c) {
          const capMesh = this.pieceGroup.children.find((c) => c.userData.squareIndex === capIdx);
          if (!capMesh) continue;
          const [cx, cz] = squareToWorld(capIdx);
          const capHover = new THREE.Vector3(cx, 1.0, cz + zOffset);
          const capGrasp = new THREE.Vector3(cx, 0.34, cz + zOffset);
          const trayX = isP1 ? 5.7 : -5.7;
          const trayZ = isP1 ? 0.1 : -0.5;
          const trayDrop = new THREE.Vector3(trayX, 0.45, trayZ + zOffset);

          await this.glideHand(hand, curPos, capHover, POSE_RELAXED, POSE_HOVER_OPEN, 240, gen, 0.3);
          await this.glideHand(hand, capHover, capGrasp, POSE_HOVER_OPEN, POSE_PINCH_CHECKER, 140, gen);
          if (gen !== this.animGen) return;

          await this.tween(320, gen, (u) => {
            const arcH = 0.62 * Math.sin(u * Math.PI);
            const nx = cx + (trayX - cx) * u;
            const nz = cz + (trayZ - cz) * u;
            capMesh.position.set(nx, arcH, nz);
            hand.root.position.set(nx, 0.34 + arcH, nz + zOffset);
            applyHandPose(hand, POSE_PINCH_CHECKER, this.clock.elapsedTime);
          });
          capMesh.visible = false;
          curPos = trayDrop;
        }
        await this.glideHand(hand, curPos, homePos, POSE_HOVER_OPEN, POSE_RELAXED, 280, gen, 0.25);
      }
    }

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
    this.hoverTileMesh.geometry.dispose();
    this.hoverTileMat.dispose();
    this.assets.dispose();
    this.parlor.disposeAll();
    if (canvas.parentNode === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
