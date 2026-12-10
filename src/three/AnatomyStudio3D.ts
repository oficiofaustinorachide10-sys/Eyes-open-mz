import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type AnatomyMode = 'brain' | 'vocal';
export type PhonationDemoState = 'repouso' | 'vogal_a' | 'vogal_i' | 'nasal' | 'sonoro' | 'surdo';

export interface AnatomyLayers {
  showBones: boolean;
  showVessels: boolean;
  showFlow4D: boolean;
  xrayContext: boolean;
  autoRotate: boolean;
}

export interface AnatomyStudioCallbacks {
  onSelectPart: (partId: string) => void;
  onWebGLFallback: (reason: string) => void;
}

interface SelectablePartRecord {
  id: string;
  object: THREE.Object3D;
  homePos: THREE.Vector3;
  homeScale: THREE.Vector3;
  inspectOffset: THREE.Vector3;
  inspectScale: number;
  materials: THREE.MeshPhysicalMaterial[];
  baseColors: THREE.Color[];
  baseEmissive: THREE.Color[];
}

interface FlowParticle {
  mesh: THREE.Mesh;
  curve: THREE.CatmullRomCurve3;
  offset: number;
  speed: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software Rasterizer|Mesa OffScreen/i.test(renderer);
  } catch {
    return true;
  }
}

function createProceduralTissueTexture(
  kind: 'cortex' | 'bone' | 'muscle' | 'lung' | 'cartilage'
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  if (kind === 'cortex') {
    ctx.fillStyle = '#d79991';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#909090';
    bCtx.fillRect(0, 0, size, size);

    // Organic gyri folds and sulci dark creases + fine pial capillaries
    for (let i = 0; i < 62; i++) {
      const startX = (i * 73) % size;
      const startY = ((i * 139) % size);
      ctx.beginPath();
      bCtx.beginPath();
      ctx.moveTo(startX, startY);
      bCtx.moveTo(startX, startY);
      for (let s = 1; s <= 5; s++) {
        const nx = startX + Math.sin(i * 1.7 + s * 1.1) * 65;
        const ny = startY + s * 36 + Math.cos(i + s) * 18;
        ctx.quadraticCurveTo(nx + 15, ny - 15, nx, ny);
        bCtx.quadraticCurveTo(nx + 15, ny - 15, nx, ny);
      }
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(130, 42, 46, 0.55)' : 'rgba(155, 86, 82, 0.48)';
      ctx.lineWidth = i % 3 === 0 ? 3.5 : 8;
      ctx.lineCap = 'round';
      ctx.stroke();

      bCtx.strokeStyle = 'rgba(25, 25, 25, 0.72)';
      bCtx.lineWidth = 7;
      bCtx.lineCap = 'round';
      bCtx.stroke();
    }
    // Delicate crimson capillaries
    for (let v = 0; v < 28; v++) {
      ctx.beginPath();
      const vx = (v * 97) % size;
      const vy = (v * 53) % size;
      ctx.moveTo(vx, vy);
      ctx.bezierCurveTo(vx + 45, vy + 12, vx + 30, vy + 70, vx + 90, vy + 85);
      ctx.strokeStyle = v % 4 === 0 ? 'rgba(37, 99, 235, 0.45)' : 'rgba(185, 28, 28, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  } else if (kind === 'bone') {
    ctx.fillStyle = '#ebe3d0';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 950; i++) {
      const x = (i * 197) % size;
      const y = (i * 313) % size;
      const r = 1 + (i % 3);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(190, 178, 150, 0.35)' : 'rgba(255, 252, 244, 0.32)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = i % 2 === 0 ? 'rgba(65, 65, 65, 0.35)' : 'rgba(195, 195, 195, 0.3)';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else if (kind === 'muscle') {
    ctx.fillStyle = '#be4f58';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 6) {
      ctx.strokeStyle = y % 12 === 0 ? 'rgba(235, 145, 150, 0.38)' : 'rgba(128, 30, 42, 0.42)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.35, y + 6, size * 0.65, y - 6, size, y);
      ctx.stroke();

      bCtx.strokeStyle = y % 12 === 0 ? 'rgba(200, 200, 200, 0.45)' : 'rgba(55, 55, 55, 0.45)';
      bCtx.lineWidth = 2.5;
      bCtx.beginPath();
      bCtx.moveTo(0, y);
      bCtx.bezierCurveTo(size * 0.35, y + 6, size * 0.65, y - 6, size, y);
      bCtx.stroke();
    }
  } else if (kind === 'lung') {
    ctx.fillStyle = '#d47c85';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#7c7c7c';
    bCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 320; i++) {
      const x = (i * 151) % size;
      const y = (i * 227) % size;
      const rad = 8 + (i % 10);
      ctx.strokeStyle = 'rgba(125, 42, 56, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.stroke();

      bCtx.fillStyle = 'rgba(180, 180, 180, 0.3)';
      bCtx.beginPath();
      bCtx.arc(x, y, rad * 0.75, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else {
    // cartilage
    ctx.fillStyle = '#c8d7e8';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#888888';
    bCtx.fillRect(0, 0, size, size);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;

  return { map, bump };
}

export class AnatomyStudio3D {
  private container: HTMLElement;
  private callbacks: AnatomyStudioCallbacks;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;

  private rootGroup = new THREE.Group();
  private contextGroup = new THREE.Group();
  private boneGroup = new THREE.Group();
  private vesselGroup = new THREE.Group();
  private flowGroup = new THREE.Group();
  private pedestalMesh: THREE.Mesh;

  private parts = new Map<string, SelectablePartRecord>();
  private clickableObjects: THREE.Object3D[] = [];
  private bloodParticles: FlowParticle[] = [];
  private signalParticles: FlowParticle[] = [];

  private texturesToDispose: THREE.Texture[] = [];
  private geometriesToDispose: THREE.BufferGeometry[] = [];
  private materialsToDispose: THREE.Material[] = [];

  private mode: AnatomyMode = 'brain';
  private selectedPartId: string | null = null;
  private extractedPartId: string | null = null;
  private phonationState: PhonationDemoState = 'repouso';
  private layers: AnatomyLayers = {
    showBones: true,
    showVessels: true,
    showFlow4D: true,
    xrayContext: false,
    autoRotate: false,
  };

  // Vocal tract animated references
  private vocalDynamicRefs: {
    lungs?: THREE.Object3D;
    diaphragm?: THREE.Object3D;
    vocalFoldLeft?: THREE.Object3D;
    vocalFoldRight?: THREE.Object3D;
    tongue?: THREE.Object3D;
    softPalate?: THREE.Object3D;
    uvula?: THREE.Object3D;
    lipsUpper?: THREE.Object3D;
    lipsLower?: THREE.Object3D;
    jaw?: THREE.Object3D;
  } = {};

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = new THREE.Vector2();
  private clock = new THREE.Clock();
  private rafId = 0;
  private disposed = false;
  private isSoftwareGL = false;
  private resizeObserver: ResizeObserver;

  // Reusable math temporaries (zero per-frame GC allocation)
  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpTargetPos = new THREE.Vector3();
  private readonly tmpTargetScale = new THREE.Vector3();
  private readonly desiredCameraTarget = new THREE.Vector3(0, 0, 0);

  constructor(container: HTMLElement, mode: AnatomyMode, callbacks: AnatomyStudioCallbacks) {
    this.container = container;
    this.mode = mode;
    this.callbacks = callbacks;
    this.isSoftwareGL = detectSoftwareWebGL();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#071222');

    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 320);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    this.camera.position.set(3.2, 0.85, 5.2);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGL,
        powerPreference: 'high-performance',
      });
    } catch {
      this.callbacks.onWebGLFallback('Contexto WebGL não disponível neste dispositivo.');
      // Create minimal dummy objects so class invariants stay safe until disposed
      this.renderer = null as unknown as THREE.WebGLRenderer;
      this.controls = null as unknown as OrbitControls;
      this.pmremGenerator = null as unknown as THREE.PMREMGenerator;
      this.envRT = null as unknown as THREE.WebGLRenderTarget;
      this.pedestalMesh = new THREE.Mesh();
      this.resizeObserver = new ResizeObserver(() => {});
      return;
    }

    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isSoftwareGL ? 1 : 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.72;

    // Surgical three-point lighting
    const keyLight = new THREE.DirectionalLight(0xfff5e9, 2.2);
    keyLight.position.set(4.5, 5.5, 5.0);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 1.05);
    fillLight.position.set(-5.0, 2.0, 2.5);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 1.35);
    rimLight.position.set(0, 3.0, -5.5);
    this.scene.add(rimLight);

    this.scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.55));

    // Inspection Pedestal (visible cleanly when a piece is extracted)
    const pedGeo = new THREE.CylinderGeometry(0.95, 1.12, 0.08, 48);
    const pedMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f2744,
      metalness: 0.4,
      roughness: 0.25,
      clearcoat: 0.8,
      transparent: true,
      opacity: 0.88,
    });
    this.geometriesToDispose.push(pedGeo);
    this.materialsToDispose.push(pedMat);
    this.pedestalMesh = new THREE.Mesh(pedGeo, pedMat);
    this.pedestalMesh.position.set(0, -1.05, 2.55);
    this.pedestalMesh.visible = false;
    this.scene.add(this.pedestalMesh);

    this.rootGroup.add(this.contextGroup);
    this.rootGroup.add(this.boneGroup);
    this.rootGroup.add(this.vesselGroup);
    this.rootGroup.add(this.flowGroup);
    this.scene.add(this.rootGroup);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 10.5;

    this.buildAnatomy();

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.animate();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometriesToDispose.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materialsToDispose.push(m);
    return m;
  }

  private clearSceneGroups(): void {
    this.parts.clear();
    this.clickableObjects = [];
    this.bloodParticles = [];
    this.signalParticles = [];
    this.vocalDynamicRefs = {};

    [this.contextGroup, this.boneGroup, this.vesselGroup, this.flowGroup].forEach((grp) => {
      while (grp.children.length > 0) {
        grp.remove(grp.children[0]);
      }
    });

    // Also remove any extracted parts detached directly onto rootGroup
    for (let i = this.rootGroup.children.length - 1; i >= 0; i--) {
      const ch = this.rootGroup.children[i];
      if (
        ch !== this.contextGroup &&
        ch !== this.boneGroup &&
        ch !== this.vesselGroup &&
        ch !== this.flowGroup
      ) {
        this.rootGroup.remove(ch);
      }
    }
  }

  private registerPart(
    id: string,
    object: THREE.Object3D,
    inspectOffset = new THREE.Vector3(0, 0.1, 2.55),
    inspectScale = 1.55
  ): void {
    const materials: THREE.MeshPhysicalMaterial[] = [];
    const baseColors: THREE.Color[] = [];
    const baseEmissive: THREE.Color[] = [];

    object.traverse((child) => {
      child.userData.partId = id;
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        this.clickableObjects.push(mesh);
        const mat = mesh.material;
        if (mat instanceof THREE.MeshPhysicalMaterial) {
          materials.push(mat);
          baseColors.push(mat.color.clone());
          baseEmissive.push(mat.emissive.clone());
        }
      }
    });

    this.rootGroup.add(object);
    this.parts.set(id, {
      id,
      object,
      homePos: object.position.clone(),
      homeScale: object.scale.clone(),
      inspectOffset,
      inspectScale,
      materials,
      baseColors,
      baseEmissive,
    });
  }

  private buildTube(
    points: THREE.Vector3[],
    radius: number,
    mat: THREE.Material,
    tubularSegments = 36
  ): THREE.Mesh {
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = this.trackGeo(new THREE.TubeGeometry(curve, tubularSegments, radius, 12, false));
    return new THREE.Mesh(geo, mat);
  }

  private addVascularFlowPath(points: THREE.Vector3[], isArtery: boolean, count = 6, radius = 0.025): void {
    const curve = new THREE.CatmullRomCurve3(points);
    const tubeGeo = this.trackGeo(new THREE.TubeGeometry(curve, 36, radius, 10, false));
    const tubeMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: isArtery ? 0xb91c1c : 0x1d4ed8,
        emissive: isArtery ? 0x3b0707 : 0x0b1c48,
        roughness: 0.25,
        clearcoat: 0.65,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.vesselGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

    const cellGeo = this.trackGeo(new THREE.SphereGeometry(radius * 1.15, 10, 10));
    const cellMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: isArtery ? 0xf87171 : 0x60a5fa,
      })
    );

    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(cellGeo, cellMat);
      this.vesselGroup.add(m);
      this.bloodParticles.push({
        mesh: m,
        curve,
        offset: i / count,
        speed: isArtery ? 0.24 : 0.16,
      });
    }
  }

  private addFlowParticles(points: THREE.Vector3[], colorHex: number, count = 8, speed = 0.28, size = 0.042): void {
    const curve = new THREE.CatmullRomCurve3(points);
    const pGeo = this.trackGeo(new THREE.SphereGeometry(size, 12, 12));
    const pMat = this.trackMat(new THREE.MeshBasicMaterial({ color: colorHex }));
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(pGeo, pMat);
      this.flowGroup.add(m);
      this.signalParticles.push({
        mesh: m,
        curve,
        offset: i / count,
        speed,
      });
    }
  }

  private buildAnatomy(): void {
    this.clearSceneGroups();

    if (this.mode === 'brain') {
      this.buildBrainAnatomy();
      this.camera.position.set(2.9, 0.75, 4.4);
    } else {
      this.buildVocalAnatomy();
      this.camera.position.set(3.2, 0.2, 4.9);
    }

    this.applyLayerVisibility();
    this.refreshSelectionVisuals();
  }

  private buildBrainAnatomy(): void {
    const cortexTex = createProceduralTissueTexture('cortex');
    const boneTex = createProceduralTissueTexture('bone');
    this.texturesToDispose.push(cortexTex.map, cortexTex.bump, boneTex.map, boneTex.bump);

    const cortexMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: cortexTex.map,
        bumpMap: cortexTex.bump,
        bumpScale: 0.045,
        roughness: 0.44,
        clearcoat: 0.42,
        clearcoatRoughness: 0.28,
      })
    );

    const rightHemiMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: cortexTex.map,
        bumpMap: cortexTex.bump,
        bumpScale: 0.03,
        roughness: 0.5,
        transparent: true,
        opacity: 0.35,
      })
    );

    const boneMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: boneTex.map,
        bumpMap: boneTex.bump,
        bumpScale: 0.025,
        color: 0xece4d0,
        roughness: 0.65,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
      })
    );

    // 1. Cranial Bone Cutaway Shell (Right hemisphere cranium + base + facial/orbital arch)
    const skullVaultGeo = this.trackGeo(
      new THREE.SphereGeometry(1.42, 40, 32, -Math.PI * 0.52, Math.PI * 1.05, 0.15, Math.PI * 0.76)
    );
    const skullVault = new THREE.Mesh(skullVaultGeo, boneMat);
    skullVault.scale.set(0.92, 1.02, 1.18);
    skullVault.position.set(-0.08, 0.05, 0);
    this.boneGroup.add(skullVault);

    const skullBaseGeo = this.trackGeo(new THREE.CylinderGeometry(1.05, 0.72, 0.28, 32));
    const skullBase = new THREE.Mesh(skullBaseGeo, boneMat);
    skullBase.position.set(0, -1.08, -0.05);
    this.boneGroup.add(skullBase);

    // 2. Left Cerebral Hemisphere (organic multi-lobe base)
    const leftHemisphereGeo = this.trackGeo(new THREE.SphereGeometry(1.05, 48, 36));
    const leftHemisphere = new THREE.Mesh(leftHemisphereGeo, cortexMat);
    leftHemisphere.scale.set(0.56, 0.92, 1.18);
    leftHemisphere.position.set(0.32, 0.08, 0.0);
    this.contextGroup.add(leftHemisphere);

    // Temporal lobe protrusion on left hemisphere
    const tempLobeGeo = this.trackGeo(new THREE.SphereGeometry(0.54, 32, 24));
    const tempLobe = new THREE.Mesh(tempLobeGeo, cortexMat);
    tempLobe.scale.set(0.55, 0.62, 1.25);
    tempLobe.position.set(0.54, -0.34, 0.12);
    tempLobe.rotation.x = 0.22;
    this.contextGroup.add(tempLobe);

    // Right Hemisphere translucent ghost for anatomical proportion
    const rightHemi = new THREE.Mesh(leftHemisphereGeo, rightHemiMat);
    rightHemi.scale.set(0.54, 0.9, 1.16);
    rightHemi.position.set(-0.34, 0.08, 0.0);
    this.contextGroup.add(rightHemi);

    // Cerebellum & Brainstem
    const cerebellumMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xb97a78,
        bumpMap: cortexTex.bump,
        bumpScale: 0.05,
        roughness: 0.52,
        clearcoat: 0.25,
      })
    );
    const cerebGeo = this.trackGeo(new THREE.SphereGeometry(0.46, 28, 22));
    const cereb = new THREE.Mesh(cerebGeo, cerebellumMat);
    cereb.scale.set(1.2, 0.72, 0.85);
    cereb.position.set(0, -0.78, -0.68);
    this.contextGroup.add(cereb);

    const stemMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0xe6d5cc, roughness: 0.45, clearcoat: 0.3 })
    );
    const stemGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.14, 0.95, 20));
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.set(0, -0.95, -0.18);
    stem.rotation.x = 0.18;
    this.contextGroup.add(stem);

    // 3. Detailed Arterial & Venous Pia Mater Network + 4D Blood Flow
    // Middle cerebral artery fanning across left lateral cortex
    this.addVascularFlowPath(
      [
        new THREE.Vector3(0.12, -1.1, 0.15),
        new THREE.Vector3(0.42, -0.4, 0.35),
        new THREE.Vector3(0.68, 0.05, 0.42),
        new THREE.Vector3(0.64, 0.56, 0.22),
        new THREE.Vector3(0.32, 0.92, -0.05),
      ],
      true,
      6,
      0.022
    );
    this.addVascularFlowPath(
      [
        new THREE.Vector3(0.42, -0.4, 0.35),
        new THREE.Vector3(0.68, -0.18, -0.12),
        new THREE.Vector3(0.62, 0.22, -0.62),
        new THREE.Vector3(0.28, 0.64, -0.78),
      ],
      true,
      5,
      0.018
    );
    // Superior sagittal venous sinus + cortical vein drainage
    this.addVascularFlowPath(
      [
        new THREE.Vector3(0.0, 0.85, 0.82),
        new THREE.Vector3(0.0, 1.06, 0.15),
        new THREE.Vector3(0.0, 0.88, -0.72),
        new THREE.Vector3(0.16, -0.12, -0.95),
        new THREE.Vector3(0.22, -1.12, -0.25),
      ],
      false,
      7,
      0.025
    );
    this.addVascularFlowPath(
      [
        new THREE.Vector3(0.66, -0.12, -0.3),
        new THREE.Vector3(0.55, 0.35, -0.15),
        new THREE.Vector3(0.18, 0.95, 0.05),
      ],
      false,
      4,
      0.016
    );

    // 4. Seven Clickable & Extractable Functional Regions on Left Hemisphere
    const makeRegionMesh = (
      color: number,
      pos: [number, number, number],
      scale: [number, number, number],
      geoKind: 'lobe' | 'strip' | 'tract' = 'lobe'
    ) => {
      const grp = new THREE.Group();
      grp.position.set(...pos);

      const mat = this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color,
          map: cortexTex.map,
          bumpMap: cortexTex.bump,
          bumpScale: 0.04,
          roughness: 0.38,
          clearcoat: 0.55,
        })
      );

      if (geoKind === 'lobe') {
        const g = this.trackGeo(new THREE.SphereGeometry(0.24, 28, 22));
        const m = new THREE.Mesh(g, mat);
        m.scale.set(...scale);
        grp.add(m);
        // Embedded micro-vessel loop so extracted piece also shows realistic vascularity!
        const microPts = [
          new THREE.Vector3(-0.12 * scale[0], -0.12 * scale[1], 0.14 * scale[2]),
          new THREE.Vector3(0.06 * scale[0], 0.04 * scale[1], 0.22 * scale[2]),
          new THREE.Vector3(0.14 * scale[0], 0.14 * scale[1], 0.1 * scale[2]),
        ];
        const vMat = this.trackMat(
          new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.25, clearcoat: 0.7 })
        );
        grp.add(this.buildTube(microPts, 0.012, vMat, 16));
      } else if (geoKind === 'strip') {
        const stripCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.08, -0.32, 0.06),
          new THREE.Vector3(0.05, 0.0, 0.02),
          new THREE.Vector3(-0.06, 0.34, -0.05),
        ]);
        const g = this.trackGeo(new THREE.TubeGeometry(stripCurve, 28, 0.11, 14, false));
        const m = new THREE.Mesh(g, mat);
        m.scale.set(...scale);
        grp.add(m);
      } else {
        // Arcuate fasciculus C-shaped white matter axon fiber bundle
        const bundleMat = this.trackMat(
          new THREE.MeshPhysicalMaterial({
            color,
            roughness: 0.28,
            clearcoat: 0.65,
            emissive: 0x0e7490,
            emissiveIntensity: 0.22,
          })
        );
        const offsets = [
          [0, 0],
          [0.03, 0.03],
          [-0.03, -0.02],
          [0.02, -0.03],
        ];
        offsets.forEach(([ox, oy]) => {
          const c = [
            new THREE.Vector3(0.0 + ox, -0.22 + oy, -0.35),
            new THREE.Vector3(0.04 + ox, 0.24 + oy, -0.28),
            new THREE.Vector3(0.05 + ox, 0.36 + oy, 0.08),
            new THREE.Vector3(0.02 + ox, 0.12 + oy, 0.42),
          ];
          grp.add(this.buildTube(c, 0.035, bundleMat, 36));
        });
      }
      return grp;
    };

    // Coordinate layout on left hemisphere (+Z = anterior/frontal, -Z = posterior/occipital, +X = lateral left)
    this.registerPart('broca', makeRegionMesh(0x0284c7, [0.68, -0.02, 0.56], [0.65, 0.95, 1.05]));
    this.registerPart('wernicke', makeRegionMesh(0x0d9488, [0.74, -0.14, -0.36], [0.6, 0.92, 1.15]));
    this.registerPart('auditory', makeRegionMesh(0x2563eb, [0.78, -0.12, -0.02], [0.55, 0.72, 0.92]));
    this.registerPart('motor', makeRegionMesh(0xd97706, [0.64, 0.36, 0.16], [0.85, 1.05, 0.85], 'strip'));
    this.registerPart('prefrontal', makeRegionMesh(0x4f46e5, [0.52, 0.32, 0.88], [0.85, 1.05, 1.05]));
    this.registerPart('angular', makeRegionMesh(0x7c3aed, [0.68, 0.24, -0.62], [0.65, 0.95, 0.98]));
    this.registerPart('arcuate', makeRegionMesh(0x06b6d4, [0.5, 0.14, 0.05], [1, 1, 1], 'tract'));

    // 5. 4D Language Network Signal Flow (Auditory -> Wernicke -> Angular -> Arcuate -> Broca -> Motor)
    this.addFlowParticles(
      [
        new THREE.Vector3(0.84, -0.12, -0.02),
        new THREE.Vector3(0.82, -0.14, -0.36),
        new THREE.Vector3(0.74, 0.24, -0.62),
        new THREE.Vector3(0.62, 0.44, -0.18),
        new THREE.Vector3(0.64, 0.34, 0.24),
        new THREE.Vector3(0.74, -0.02, 0.56),
        new THREE.Vector3(0.7, 0.36, 0.16),
      ],
      0x38bdf8,
      10,
      0.22,
      0.044
    );
  }

  private buildVocalAnatomy(): void {
    const boneTex = createProceduralTissueTexture('bone');
    const muscleTex = createProceduralTissueTexture('muscle');
    const lungTex = createProceduralTissueTexture('lung');
    const cartTex = createProceduralTissueTexture('cartilage');
    this.texturesToDispose.push(
      boneTex.map,
      boneTex.bump,
      muscleTex.map,
      muscleTex.bump,
      lungTex.map,
      lungTex.bump,
      cartTex.map,
      cartTex.bump
    );

    const boneMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: boneTex.map,
        bumpMap: boneTex.bump,
        bumpScale: 0.025,
        color: 0xf0e7d4,
        roughness: 0.58,
      })
    );
    const muscleMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: muscleTex.map,
        bumpMap: muscleTex.bump,
        bumpScale: 0.035,
        roughness: 0.4,
        clearcoat: 0.38,
      })
    );
    const mucosaMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xd9737a,
        roughness: 0.32,
        clearcoat: 0.65,
      })
    );
    const cartilageMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: cartTex.map,
        color: 0xbcd0e4,
        roughness: 0.36,
        clearcoat: 0.45,
      })
    );
    const lungMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: lungTex.map,
        bumpMap: lungTex.bump,
        bumpScale: 0.045,
        roughness: 0.52,
        clearcoat: 0.3,
      })
    );

    // Translucent sagittal head & neck contour silhouette for orientation
    const headShellMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.11,
        roughness: 0.4,
        side: THREE.DoubleSide,
      })
    );
    const headShell = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.95, 32, 24)), headShellMat);
    headShell.scale.set(0.75, 1.05, 0.95);
    headShell.position.set(0, 1.15, 0.05);
    this.contextGroup.add(headShell);

    // Bones: Cervical Vertebrae C1-C7 + Mandible + Hyoid Bone + Sternum Ribs
    for (let v = 0; v < 7; v++) {
      const vert = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.14, 0.15, 0.12, 16)), boneMat);
      vert.position.set(0, 0.45 - v * 0.18, -0.45);
      this.boneGroup.add(vert);
    }
    // Mandible U-jaw
    const jawGroup = new THREE.Group();
    const jawCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.36, 0.95, -0.06),
      new THREE.Vector3(-0.32, 0.58, 0.45),
      new THREE.Vector3(0.0, 0.54, 0.68),
      new THREE.Vector3(0.32, 0.58, 0.45),
      new THREE.Vector3(0.36, 0.95, -0.06),
    ]);
    jawGroup.add(new THREE.Mesh(this.trackGeo(new THREE.TubeGeometry(jawCurve, 28, 0.065, 10, false)), boneMat));
    this.boneGroup.add(jawGroup);
    this.vocalDynamicRefs.jaw = jawGroup;

    // Hyoid horseshoe bone
    const hyoidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.18, 0.26, 0.02),
      new THREE.Vector3(0, 0.24, 0.25),
      new THREE.Vector3(0.18, 0.26, 0.02),
    ]);
    this.boneGroup.add(new THREE.Mesh(this.trackGeo(new THREE.TubeGeometry(hyoidCurve, 20, 0.028, 8, false)), boneMat));

    // Arterial & Venous Neck/Thoracic Vasculature (Carotid & Jugular + Pulmonary trunks)
    this.addVascularFlowPath(
      [
        new THREE.Vector3(-0.24, -1.05, 0.12),
        new THREE.Vector3(-0.22, -0.2, 0.02),
        new THREE.Vector3(-0.22, 0.62, -0.1),
        new THREE.Vector3(-0.2, 1.25, -0.08),
      ],
      true,
      6,
      0.026
    );
    this.addVascularFlowPath(
      [
        new THREE.Vector3(0.26, 1.22, -0.12),
        new THREE.Vector3(0.28, 0.55, -0.12),
        new THREE.Vector3(0.26, -0.2, 0.0),
        new THREE.Vector3(0.22, -1.05, 0.14),
      ],
      false,
      6,
      0.026
    );

    // --- ALL 17 CLICKABLE & EXTRACTABLE STRUCTURES ---
    // 1. Pulmoes (Left + Right lungs)
    const lungsGrp = new THREE.Group();
    lungsGrp.position.set(0, -1.35, -0.04);
    const lGeo = this.trackGeo(new THREE.SphereGeometry(0.46, 28, 24));
    const lungL = new THREE.Mesh(lGeo, lungMat.clone());
    lungL.scale.set(0.82, 1.35, 0.92);
    lungL.position.set(0.48, 0, 0);
    const lungR = new THREE.Mesh(lGeo, lungMat.clone());
    lungR.scale.set(0.88, 1.38, 0.94);
    lungR.position.set(-0.48, 0, 0);
    lungsGrp.add(lungL, lungR);
    this.vocalDynamicRefs.lungs = lungsGrp;
    this.registerPart('pulmoes', lungsGrp, new THREE.Vector3(0, -0.1, 2.55), 1.15);

    // 2. Diafragma
    const diagGrp = new THREE.Group();
    diagGrp.position.set(0, -1.96, -0.02);
    const diagGeo = this.trackGeo(new THREE.SphereGeometry(0.88, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.44));
    const diagMesh = new THREE.Mesh(diagGeo, muscleMat.clone());
    diagMesh.scale.set(1.08, 0.45, 0.72);
    diagGrp.add(diagMesh);
    this.vocalDynamicRefs.diaphragm = diagGrp;
    this.registerPart('diafragma', diagGrp, new THREE.Vector3(0, -0.1, 2.55), 1.15);

    // 3. Bronquios
    const broncGrp = new THREE.Group();
    broncGrp.position.set(0, -0.96, -0.04);
    const bMat = cartilageMat.clone();
    broncGrp.add(
      this.buildTube([new THREE.Vector3(0, 0.14, 0), new THREE.Vector3(0.32, -0.16, 0.02), new THREE.Vector3(0.5, -0.36, 0)], 0.072, bMat, 20),
      this.buildTube([new THREE.Vector3(0, 0.14, 0), new THREE.Vector3(-0.32, -0.16, 0.02), new THREE.Vector3(-0.5, -0.36, 0)], 0.072, bMat, 20)
    );
    this.registerPart('bronquios', broncGrp, new THREE.Vector3(0, 0.05, 2.55), 1.45);

    // 4. Traqueia (cartilage rings + tube)
    const traqGrp = new THREE.Group();
    traqGrp.position.set(0, -0.52, -0.02);
    const traqTubeMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0xd9848b, roughness: 0.35, transparent: true, opacity: 0.72 })
    );
    traqGrp.add(new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.78, 20)), traqTubeMat));
    const ringMat = cartilageMat.clone();
    const ringGeo = this.trackGeo(new THREE.TorusGeometry(0.122, 0.018, 10, 24));
    for (let r = 0; r < 10; r++) {
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.34 + r * 0.075;
      traqGrp.add(ring);
    }
    this.registerPart('traqueia', traqGrp, new THREE.Vector3(0, 0.05, 2.55), 1.55);

    // 5. Laringe (Thyroid & Cricoid cartilages + Epiglottis)
    const larGrp = new THREE.Group();
    larGrp.position.set(0, 0.02, 0.06);
    const larMat = cartilageMat.clone();
    const thyroidShield = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.16, 0.13, 0.28, 6, 1, true, -Math.PI * 0.65, Math.PI * 1.3)), larMat);
    const cricoid = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.13, 0.028, 12, 24)), larMat);
    cricoid.rotation.x = Math.PI / 2;
    cricoid.position.y = -0.15;
    const epiglottis = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.09, 16, 12)), larMat);
    epiglottis.scale.set(0.9, 1.35, 0.25);
    epiglottis.position.set(0, 0.2, -0.05);
    epiglottis.rotation.x = -0.32;
    larGrp.add(thyroidShield, cricoid, epiglottis);
    this.registerPart('laringe', larGrp, new THREE.Vector3(0, 0.05, 2.55), 2.1);

    // 6. Pregas Vocais
    const vfGrp = new THREE.Group();
    vfGrp.position.set(0, 0.02, 0.05);
    const vfMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0xfef3c7, roughness: 0.28, clearcoat: 0.72 })
    );
    const vfGeo = this.trackGeo(new THREE.CapsuleGeometry(0.022, 0.14, 8, 12));
    const vfLeft = new THREE.Mesh(vfGeo, vfMat);
    vfLeft.rotation.x = Math.PI / 2;
    vfLeft.position.set(0.035, 0, 0);
    const vfRight = new THREE.Mesh(vfGeo, vfMat.clone());
    vfRight.rotation.x = Math.PI / 2;
    vfRight.position.set(-0.035, 0, 0);
    vfGrp.add(vfLeft, vfRight);
    this.vocalDynamicRefs.vocalFoldLeft = vfLeft;
    this.vocalDynamicRefs.vocalFoldRight = vfRight;
    this.registerPart('pregas_vocais', vfGrp, new THREE.Vector3(0, 0.08, 2.55), 3.1);

    // 7. Glote (aperture space ring)
    const gloteGrp = new THREE.Group();
    gloteGrp.position.set(0, 0.04, 0.05);
    const gloteMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0x06b6d4, emissive: 0x0891b2, emissiveIntensity: 0.35, roughness: 0.25 })
    );
    const gloteMesh = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.07, 0.014, 10, 24)), gloteMat);
    gloteMesh.rotation.x = Math.PI / 2;
    gloteMesh.scale.set(0.7, 1.35, 1);
    gloteGrp.add(gloteMesh);
    this.registerPart('glote', gloteGrp, new THREE.Vector3(0, 0.08, 2.55), 3.0);

    // 8. Faringe
    const farGrp = new THREE.Group();
    farGrp.position.set(0, 0.56, -0.18);
    const farMat = mucosaMat.clone();
    farMat.transparent = true;
    farMat.opacity = 0.68;
    farMat.side = THREE.DoubleSide;
    farGrp.add(new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.15, 0.13, 0.72, 20, 1, true, Math.PI * 0.35, Math.PI * 1.3)), farMat));
    this.registerPart('faringe', farGrp, new THREE.Vector3(0, 0.05, 2.55), 1.8);

    // 9. Cavidade Oral
    const oralGrp = new THREE.Group();
    oralGrp.position.set(0, 0.78, 0.32);
    const oralMat = mucosaMat.clone();
    oralMat.transparent = true;
    oralMat.opacity = 0.42;
    const oralArch = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.28, 24, 18)), oralMat);
    oralArch.scale.set(1.0, 0.65, 1.25);
    oralGrp.add(oralArch);
    this.registerPart('cavidade_oral', oralGrp, new THREE.Vector3(0, 0.05, 2.55), 1.85);

    // 10. Cavidade Nasal
    const nasalGrp = new THREE.Group();
    nasalGrp.position.set(0, 1.18, 0.36);
    const nasalMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({ color: 0xe27b88, roughness: 0.35, clearcoat: 0.55, transparent: true, opacity: 0.78 })
    );
    const nasalChamber = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.24, 24, 18)), nasalMat);
    nasalChamber.scale.set(0.68, 0.72, 1.45);
    nasalGrp.add(nasalChamber);
    this.registerPart('cavidade_nasal', nasalGrp, new THREE.Vector3(0, 0.05, 2.55), 1.9);

    // 11. Lingua (striated muscular articulator)
    const tongueGrp = new THREE.Group();
    tongueGrp.position.set(0, 0.7, 0.32);
    const tMesh = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.24, 28, 20)), muscleMat.clone());
    tMesh.scale.set(0.88, 0.52, 1.45);
    tongueGrp.add(tMesh);
    this.vocalDynamicRefs.tongue = tongueGrp;
    this.registerPart('lingua', tongueGrp, new THREE.Vector3(0, 0.06, 2.55), 2.1);

    // 12. Dentes (Upper + Lower incisors/molars)
    const teethGrp = new THREE.Group();
    teethGrp.position.set(0, 0.78, 0.64);
    const toothMat = this.trackMat(new THREE.MeshPhysicalMaterial({ color: 0xfefce8, roughness: 0.18, clearcoat: 0.85 }));
    const toothGeo = this.trackGeo(new THREE.BoxGeometry(0.045, 0.068, 0.036));
    for (let t = -3; t <= 3; t++) {
      const ang = t * 0.22;
      const up = new THREE.Mesh(toothGeo, toothMat);
      up.position.set(Math.sin(ang) * 0.18, 0.045, Math.cos(ang) * 0.12 - 0.1);
      up.rotation.y = ang;
      const dn = new THREE.Mesh(toothGeo, toothMat);
      dn.position.set(Math.sin(ang) * 0.17, -0.045, Math.cos(ang) * 0.11 - 0.1);
      dn.rotation.y = ang;
      teethGrp.add(up, dn);
    }
    this.registerPart('dentes', teethGrp, new THREE.Vector3(0, 0.06, 2.55), 2.3);

    // 13. Labios
    const lipsGrp = new THREE.Group();
    lipsGrp.position.set(0, 0.78, 0.74);
    const lipMat = this.trackMat(new THREE.MeshPhysicalMaterial({ color: 0xc95b67, roughness: 0.35, clearcoat: 0.45 }));
    const lipUpper = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.036, 0.18, 8, 12)), lipMat);
    lipUpper.rotation.z = Math.PI / 2;
    lipUpper.position.y = 0.045;
    const lipLower = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.036, 0.18, 8, 12)), lipMat.clone());
    lipLower.rotation.z = Math.PI / 2;
    lipLower.position.y = -0.045;
    lipsGrp.add(lipUpper, lipLower);
    this.vocalDynamicRefs.lipsUpper = lipUpper;
    this.vocalDynamicRefs.lipsLower = lipLower;
    this.registerPart('labios', lipsGrp, new THREE.Vector3(0, 0.06, 2.55), 2.4);

    // 14. Alveolos
    const alvGrp = new THREE.Group();
    alvGrp.position.set(0, 0.87, 0.54);
    const alvMesh = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.14, 0.032, 10, 20, Math.PI)), mucosaMat.clone());
    alvMesh.rotation.x = Math.PI / 2;
    alvGrp.add(alvMesh);
    this.registerPart('alveolos', alvGrp, new THREE.Vector3(0, 0.06, 2.55), 2.5);

    // 15. Palato Duro (vaulted bone palate)
    const hdPalGrp = new THREE.Group();
    hdPalGrp.position.set(0, 0.96, 0.36);
    const hdPalMesh = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.22, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.42)), boneMat.clone());
    hdPalMesh.scale.set(0.95, 0.42, 1.32);
    hdPalGrp.add(hdPalMesh);
    this.registerPart('palato_duro', hdPalGrp, new THREE.Vector3(0, 0.06, 2.55), 2.2);

    // 16. Palato Mole
    const sfPalGrp = new THREE.Group();
    sfPalGrp.position.set(0, 0.94, 0.08);
    const sfPalMesh = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.26, 0.045, 0.24)), muscleMat.clone());
    sfPalMesh.rotation.x = 0.45;
    sfPalGrp.add(sfPalMesh);
    this.vocalDynamicRefs.softPalate = sfPalGrp;
    this.registerPart('palato_mole', sfPalGrp, new THREE.Vector3(0, 0.06, 2.55), 2.4);

    // 17. Uvula
    const uvGrp = new THREE.Group();
    uvGrp.position.set(0, 0.82, -0.02);
    const uvMesh = new THREE.Mesh(this.trackGeo(new THREE.CapsuleGeometry(0.026, 0.07, 8, 12)), mucosaMat.clone());
    uvGrp.add(uvMesh);
    this.vocalDynamicRefs.uvula = uvGrp;
    this.registerPart('uvula', uvGrp, new THREE.Vector3(0, 0.08, 2.55), 3.2);

    // 4D Airflow Streamline (Lungs -> Bronchi -> Trachea -> Glottis -> Oral/Nasal Exit)
    this.addFlowParticles(
      [
        new THREE.Vector3(0, -1.45, 0),
        new THREE.Vector3(0, -0.75, 0),
        new THREE.Vector3(0, 0.02, 0.05),
        new THREE.Vector3(0, 0.65, -0.05),
        new THREE.Vector3(0, 0.85, 0.35),
        new THREE.Vector3(0, 0.78, 0.88),
      ],
      0x22d3ee,
      12,
      0.34,
      0.034
    );
  }

  public setMode(mode: AnatomyMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.selectedPartId = null;
    this.extractedPartId = null;
    this.buildAnatomy();
  }

  public setSelectedPart(partId: string | null): void {
    this.selectedPartId = partId;
    this.refreshSelectionVisuals();
  }

  public setExtractedPart(partId: string | null): void {
    this.extractedPartId = partId;
    if (partId) {
      this.selectedPartId = partId;
    }
    this.pedestalMesh.visible = Boolean(partId);
    if (partId) {
      this.desiredCameraTarget.set(0, 0.1, 2.55);
    } else {
      this.desiredCameraTarget.set(0, 0, 0);
    }
    this.refreshSelectionVisuals();
  }

  public setPhonationState(state: PhonationDemoState): void {
    this.phonationState = state;
  }

  public updateLayers(next: Partial<AnatomyLayers>): void {
    this.layers = { ...this.layers, ...next };
    this.applyLayerVisibility();
  }

  public resetCamera(): void {
    if (this.extractedPartId) {
      this.camera.position.set(1.85, 0.55, 4.9);
      this.desiredCameraTarget.set(0, 0.1, 2.55);
    } else if (this.mode === 'brain') {
      this.camera.position.set(2.9, 0.75, 4.4);
      this.desiredCameraTarget.set(0, 0, 0);
    } else {
      this.camera.position.set(3.2, 0.2, 4.9);
      this.desiredCameraTarget.set(0, 0, 0);
    }
  }

  private applyLayerVisibility(): void {
    this.boneGroup.visible = this.layers.showBones;
    this.vesselGroup.visible = this.layers.showVessels;
    this.flowGroup.visible = this.layers.showFlow4D;
    this.controls.autoRotate = this.layers.autoRotate;
    this.controls.autoRotateSpeed = 1.6;
  }

  private refreshSelectionVisuals(): void {
    const dimOthers = Boolean(this.extractedPartId || this.layers.xrayContext);
    this.parts.forEach((rec, id) => {
      const isSelected = id === this.selectedPartId;
      const isExtracted = id === this.extractedPartId;
      rec.materials.forEach((mat, idx) => {
        if (isSelected || isExtracted) {
          mat.emissive.setHex(0x0ea5e9);
          mat.emissiveIntensity = isExtracted ? 0.22 : 0.35;
          mat.opacity = 1.0;
          mat.transparent = false;
        } else {
          mat.emissive.copy(rec.baseEmissive[idx] || new THREE.Color(0x000000));
          mat.emissiveIntensity = 0.08;
          if (dimOthers) {
            mat.transparent = true;
            mat.opacity = 0.22;
          } else {
            mat.transparent = false;
            mat.opacity = 1.0;
          }
        }
      });
    });
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.rafId);
  };

  private onContextRestored = (): void => {
    this.animate();
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownPos.set(e.clientX, e.clientY);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.renderer) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableObjects, false);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  private onPointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return; // Was orbit drag, not click

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableObjects, false);
    if (hits.length > 0) {
      const partId = hits[0].object.userData.partId as string | undefined;
      if (partId) {
        this.callbacks.onSelectPart(partId);
      }
    }
  };

  private handleResize(): void {
    if (!this.renderer || this.disposed) return;
    const w = Math.max(this.container.clientWidth, 280);
    const h = Math.max(this.container.clientHeight, 280);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const delta = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    // Smooth camera target transition for extracted piece inspection
    this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.desiredCameraTarget.x, 6, delta);
    this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.desiredCameraTarget.y, 6, delta);
    this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.desiredCameraTarget.z, 6, delta);

    // Smoothly glide extracted piece out to inspection pedestal (and back home when released)
    this.parts.forEach((rec, id) => {
      const isExtracted = id === this.extractedPartId;
      if (isExtracted) {
        this.tmpTargetPos.copy(rec.inspectOffset);
        this.tmpTargetScale.copy(rec.homeScale).multiplyScalar(rec.inspectScale);
      } else {
        this.tmpTargetPos.copy(rec.homePos);
        this.tmpTargetScale.copy(rec.homeScale);
      }
      rec.object.position.x = THREE.MathUtils.damp(rec.object.position.x, this.tmpTargetPos.x, 7, delta);
      rec.object.position.y = THREE.MathUtils.damp(rec.object.position.y, this.tmpTargetPos.y, 7, delta);
      rec.object.position.z = THREE.MathUtils.damp(rec.object.position.z, this.tmpTargetPos.z, 7, delta);

      rec.object.scale.x = THREE.MathUtils.damp(rec.object.scale.x, this.tmpTargetScale.x, 7, delta);
      rec.object.scale.y = THREE.MathUtils.damp(rec.object.scale.y, this.tmpTargetScale.y, 7, delta);
      rec.object.scale.z = THREE.MathUtils.damp(rec.object.scale.z, this.tmpTargetScale.z, 7, delta);
    });

    // 4D Blood Corpuscle Animation along arterial & venous trees
    if (this.layers.showVessels) {
      for (let i = 0; i < this.bloodParticles.length; i++) {
        const bp = this.bloodParticles[i];
        const t = (elapsed * bp.speed + bp.offset) % 1;
        bp.curve.getPoint(t, this.tmpVec);
        bp.mesh.position.copy(this.tmpVec);
      }
    }

    // 4D Neural / Airflow Pulse Animation
    if (this.layers.showFlow4D) {
      for (let i = 0; i < this.signalParticles.length; i++) {
        const sp = this.signalParticles[i];
        const t = (elapsed * sp.speed + sp.offset) % 1;
        sp.curve.getPoint(t, this.tmpVec);
        sp.mesh.position.copy(this.tmpVec);
      }
    }

    // 4D Vocal Tract Articulation & Breathing Animation
    if (this.mode === 'vocal') {
      const breath = Math.sin(elapsed * 2.1);
      if (this.vocalDynamicRefs.lungs && this.extractedPartId !== 'pulmoes') {
        const lungScale = 1 + breath * 0.045;
        this.vocalDynamicRefs.lungs.scale.set(lungScale, 1 + breath * 0.03, lungScale);
      }
      if (this.vocalDynamicRefs.diaphragm && this.extractedPartId !== 'diafragma') {
        this.vocalDynamicRefs.diaphragm.position.y = -1.96 - breath * 0.045;
      }

      // Vocal fold oscillation (adducted & vibrating when sonoro / vowel / nasal, abducted when surdo)
      const isVoiced =
        this.phonationState === 'sonoro' ||
        this.phonationState === 'vogal_a' ||
        this.phonationState === 'vogal_i' ||
        this.phonationState === 'nasal';
      if (this.vocalDynamicRefs.vocalFoldLeft && this.vocalDynamicRefs.vocalFoldRight) {
        const vib = isVoiced ? Math.sin(elapsed * 46) * 0.008 : 0;
        const gap = this.phonationState === 'surdo' ? 0.068 : isVoiced ? 0.022 + vib : 0.045;
        this.vocalDynamicRefs.vocalFoldLeft.position.x = gap;
        this.vocalDynamicRefs.vocalFoldRight.position.x = -gap;
      }

      // Tongue & Jaw positioning
      if (this.vocalDynamicRefs.tongue && this.extractedPartId !== 'lingua') {
        const targetY = this.phonationState === 'vogal_i' ? 0.77 : this.phonationState === 'vogal_a' ? 0.62 : 0.7;
        const targetZ = this.phonationState === 'vogal_i' ? 0.41 : this.phonationState === 'vogal_a' ? 0.25 : 0.32;
        this.vocalDynamicRefs.tongue.position.y = THREE.MathUtils.damp(this.vocalDynamicRefs.tongue.position.y, targetY, 6, delta);
        this.vocalDynamicRefs.tongue.position.z = THREE.MathUtils.damp(this.vocalDynamicRefs.tongue.position.z, targetZ, 6, delta);
      }

      // Velum & Uvula lowering for nasal articulation
      if (this.vocalDynamicRefs.softPalate && this.extractedPartId !== 'palato_mole') {
        const targetRot = this.phonationState === 'nasal' ? 0.14 : 0.45;
        this.vocalDynamicRefs.softPalate.rotation.x = THREE.MathUtils.damp(
          this.vocalDynamicRefs.softPalate.rotation.x,
          targetRot,
          6,
          delta
        );
      }

      // Lips opening for vowel A vs spreading for I
      if (this.vocalDynamicRefs.lipsUpper && this.vocalDynamicRefs.lipsLower) {
        const openGap = this.phonationState === 'vogal_a' ? 0.075 : this.phonationState === 'vogal_i' ? 0.048 : 0.038;
        this.vocalDynamicRefs.lipsUpper.position.y = THREE.MathUtils.damp(
          this.vocalDynamicRefs.lipsUpper.position.y,
          openGap,
          6,
          delta
        );
        this.vocalDynamicRefs.lipsLower.position.y = THREE.MathUtils.damp(
          this.vocalDynamicRefs.lipsLower.position.y,
          -openGap,
          6,
          delta
        );
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    if (this.renderer) {
      const dom = this.renderer.domElement;
      dom.removeEventListener('pointerdown', this.onPointerDown);
      dom.removeEventListener('pointerup', this.onPointerUp);
      dom.removeEventListener('pointermove', this.onPointerMove);
      dom.removeEventListener('webglcontextlost', this.onContextLost);
      dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    }
    this.controls?.dispose();
    this.envRT?.dispose();
    this.pmremGenerator?.dispose();
    this.geometriesToDispose.forEach((g) => g.dispose());
    this.materialsToDispose.forEach((m) => m.dispose());
    this.texturesToDispose.forEach((t) => t.dispose());
    this.renderer?.dispose();
  }
}
