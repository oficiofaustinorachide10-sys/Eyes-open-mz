import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import type { CutPlaneMode } from '../types/lab';

export type AnatomyMode = 'brain' | 'vocal';
export type PhonationDemoState = 'repouso' | 'vogal_a' | 'vogal_i' | 'nasal' | 'sonoro' | 'surdo';

export interface ArticulatoryPose {
  tongueHeight: number; // 0..1
  tongueAdvance: number; // 0..1
  lipRounding: number; // 0..1
  velumLowered: boolean;
  voiced: boolean;
}

export interface AnatomyLayers {
  showBones: boolean;
  showVessels: boolean;
  showFlow4D: boolean;
  showOuterCortex: boolean;
  showRightHemisphere: boolean;
  xrayContext: boolean;
  autoRotate: boolean;
  cutPlane: CutPlaneMode;
}

export interface AnatomyStudioCallbacks {
  onSelectPart: (partId: string) => void;
  onWebGLFallback: (reason: string) => void;
  onLoadProgress?: (percent: number, loading: boolean, errorMsg?: string) => void;
}

interface MeshRecord {
  mesh: THREE.Mesh;
  normName: string;
  partId: string | null;
  category:
    | 'cortex'
    | 'sulcus'
    | 'white_matter'
    | 'cerebellum'
    | 'brainstem'
    | 'deep_nuclei'
    | 'artery'
    | 'vein'
    | 'bone'
    | 'cartilage'
    | 'muscle'
    | 'mucosa'
    | 'tooth'
    | 'bronchi'
    | 'ligament';
  isRightHemi: boolean;
  isOuterCortex: boolean;
  baseMat: THREE.MeshPhysicalMaterial;
  baseColor: THREE.Color;
  baseEmissive: THREE.Color;
  baseEmissiveIntensity: number;
  baseOpacity: number;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  baseScale: THREE.Vector3;
  worldCenter: THREE.Vector3;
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

function normalizeNodeName(name: string): string {
  return (name || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function resolveBrainPartId(normName: string): string | null {
  if (/opercular part of inferior frontal gyrus\.l|triangular part of inferior frontal gyrus\.l/.test(normName)) {
    return 'broca';
  }
  if (/superior temporal gyrus \(lateral part\)\.l|temporal plane\.l/.test(normName)) {
    return 'wernicke';
  }
  if (/transverse temporal gyri\.l|acoustic radiation\.l/.test(normName)) {
    return 'auditory';
  }
  if (/angular gyrus\.l/.test(normName)) {
    return 'angular';
  }
  if (/arcuate fasciculus\.l|superior longitudinal fasciculus iii\.l/.test(normName)) {
    return 'arcuate';
  }
  if (
    /middle frontal gyrus\.l|superior frontal gyrus\.l|orbital part of inferior frontal gyrus\.l|transverse frontopolar gyrus.*\.l/.test(
      normName
    )
  ) {
    return 'prefrontal';
  }
  if (/precentral gyrus\.l|corticobulbar tract\.l/.test(normName)) {
    return 'motor';
  }
  return null;
}

function resolveVocalPartId(normName: string): string | null {
  if (normName === 'diaphragm') return 'diafragma';
  if (normName === 'trachea') return 'traqueia';
  if (normName === 'tongue') return 'lingua';
  if (normName === 'lip') return 'labios';
  if (normName === 'uvular muscle') return 'uvula';
  if (/tooth/.test(normName)) return 'dentes';
  if (/gingiva/.test(normName)) return 'cavidade_oral';
  if (/bronch/.test(normName)) return 'bronquios';
  if (/pulmonary|lingular/.test(normName)) return 'pulmoes';
  if (/vocal ligament|vocalis/.test(normName)) return 'pregas_vocais';
  if (/thyro-arytenoid|posterior crico-arytenoid|lateral crico-arytenoid|transverse arytenoid|oblique arytenoid/.test(normName)) {
    return 'glote';
  }
  if (/thyroid cartilage|cricoid cartilage|epiglottis|arytenoid cartilage|conus elasticus|cricothyroid|thyrohyoid/.test(normName)) {
    return 'laringe';
  }
  if (/pharyngeal|palatopharyngeus|salpingopharyngeus|stylopharyngeus/.test(normName)) return 'faringe';
  if (/nasal concha|nasal cartilage|vomer|ethmoid|nasal bone/.test(normName)) return 'cavidade_nasal';
  if (/maxilla/.test(normName)) return 'alveolos';
  if (/palatine bone/.test(normName)) return 'palato_duro';
  if (/levator veli palatini|tensor veli palatini/.test(normName)) return 'palato_mole';
  return null;
}

function classifyBrainMesh(normName: string): {
  category: MeshRecord['category'];
  isRightHemi: boolean;
  isOuterCortex: boolean;
} {
  const isRightHemi = /\.r$/.test(normName);

  if (/artery|branches/.test(normName)) {
    return { category: 'artery', isRightHemi, isOuterCortex: false };
  }
  if (/sinus|plexus/.test(normName)) {
    return { category: 'vein', isRightHemi, isOuterCortex: false };
  }
  if (
    /white matter|fasciculus|corpus callosum|commissure|fornix|radiation|tract|cingulate|septum pellucidum/.test(
      normName
    )
  ) {
    return { category: 'white_matter', isRightHemi, isOuterCortex: false };
  }
  if (/cerebell|flocculus|tonsil|lobule|vermis|culmen|declive|folium|pyramis|tuber|uvula|nodule|lingula/.test(normName)) {
    return { category: 'cerebellum', isRightHemi, isOuterCortex: false };
  }
  if (/pons|midbrain|medulla|pyramid|olive|peduncle|colliculus|aqueduct|ventricle|nerve/.test(normName)) {
    return { category: 'brainstem', isRightHemi, isOuterCortex: false };
  }
  if (
    /hippocampus|thalamus|putamen|caudate|globus|nucleus|hypothalamus|amygdala|substantia|geniculate|mamillary|pineal|adenohypophysis|neurohypophysis|basolateral|corticomedial|pulvinar|habenula|stria/.test(
      normName
    )
  ) {
    return { category: 'deep_nuclei', isRightHemi, isOuterCortex: false };
  }
  if (/sulcus|sulci|lat_fis|fissure/.test(normName)) {
    return { category: 'sulcus', isRightHemi, isOuterCortex: true };
  }
  return { category: 'cortex', isRightHemi, isOuterCortex: !/insula|falx|tentorium/.test(normName) };
}

function classifyVocalMesh(normName: string): MeshRecord['category'] {
  if (/artery|vein|pulmonary trunk/.test(normName)) {
    return /vein/.test(normName) ? 'vein' : 'artery';
  }
  if (/tooth/.test(normName)) return 'tooth';
  if (
    /vertebra|atlas|axis|mandible|hyoid|sternum|manubrium|rib|frontal bone|parietal bone|temporal bone|occipital bone|sphenoid bone|maxilla|palatine|vomer|ethmoid|nasal bone/.test(
      normName
    )
  ) {
    return 'bone';
  }
  if (/cartilage|epiglottis|trachea/.test(normName)) return 'cartilage';
  if (/bronch/.test(normName)) return 'bronchi';
  if (/vocal ligament|ligament|membrane|conus elasticus|raphe/.test(normName)) return 'ligament';
  if (/gingiva|lip|nasal concha/.test(normName)) return 'mucosa';
  return 'muscle';
}

function makeTissueMaterial(category: MeshRecord['category']): {
  mat: THREE.MeshPhysicalMaterial;
  baseColor: THREE.Color;
  baseEmissive: THREE.Color;
  baseEmissiveIntensity: number;
  baseOpacity: number;
} {
  let colorHex = 0xd6a39e;
  let emissiveHex = 0x000000;
  let emissiveInt = 0;
  let roughness = 0.48;
  let clearcoat = 0.25;
  let clearcoatRoughness = 0.35;
  let opacity = 1.0;

  switch (category) {
    case 'cortex':
      colorHex = 0xd6a19c;
      roughness = 0.44;
      clearcoat = 0.38;
      clearcoatRoughness = 0.3;
      break;
    case 'sulcus':
      colorHex = 0x9c6564;
      roughness = 0.56;
      clearcoat = 0.2;
      break;
    case 'white_matter':
      colorHex = 0xf2eee7;
      roughness = 0.34;
      clearcoat = 0.45;
      break;
    case 'cerebellum':
      colorHex = 0xbd8482;
      roughness = 0.52;
      clearcoat = 0.22;
      break;
    case 'brainstem':
      colorHex = 0xe6dcd2;
      roughness = 0.46;
      clearcoat = 0.25;
      break;
    case 'deep_nuclei':
      colorHex = 0xc98a82;
      roughness = 0.42;
      clearcoat = 0.3;
      break;
    case 'artery':
      colorHex = 0xb91c1c;
      emissiveHex = 0x2b0505;
      emissiveInt = 0.2;
      roughness = 0.28;
      clearcoat = 0.65;
      break;
    case 'vein':
      colorHex = 0x1d4ed8;
      emissiveHex = 0x071538;
      emissiveInt = 0.18;
      roughness = 0.3;
      clearcoat = 0.58;
      break;
    case 'bone':
      colorHex = 0xe9e1cf;
      roughness = 0.58;
      clearcoat = 0.18;
      break;
    case 'tooth':
      colorHex = 0xfefce8;
      roughness = 0.16;
      clearcoat = 0.85;
      break;
    case 'cartilage':
      colorHex = 0xbcd0e4;
      roughness = 0.38;
      clearcoat = 0.42;
      break;
    case 'bronchi':
      colorHex = 0xc97b84;
      roughness = 0.45;
      clearcoat = 0.32;
      break;
    case 'ligament':
      colorHex = 0xf5ecd2;
      roughness = 0.3;
      clearcoat = 0.6;
      break;
    case 'mucosa':
      colorHex = 0xd6747d;
      roughness = 0.34;
      clearcoat = 0.55;
      break;
    case 'muscle':
      colorHex = 0xb94a54;
      roughness = 0.42;
      clearcoat = 0.35;
      break;
  }

  const mat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity: emissiveInt,
    roughness,
    clearcoat,
    clearcoatRoughness,
    side: THREE.DoubleSide,
  });

  return {
    mat,
    baseColor: new THREE.Color(colorHex),
    baseEmissive: new THREE.Color(emissiveHex),
    baseEmissiveIntensity: emissiveInt,
    baseOpacity: opacity,
  };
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

  private gltfLoader: GLTFLoader;
  private dracoLoader: DRACOLoader;

  private modelGroup = new THREE.Group();
  private flowGroup = new THREE.Group();

  private meshRecords: MeshRecord[] = [];
  private partCentroids = new Map<string, THREE.Vector3>();
  private clickableMeshes: THREE.Mesh[] = [];
  private signalParticles: FlowParticle[] = [];

  private geometriesToDispose: THREE.BufferGeometry[] = [];
  private materialsToDispose: THREE.Material[] = [];

  private mode: AnatomyMode = 'brain';
  private selectedPartId: string | null = null;
  private isolatedPartId: string | null = null;
  private phonationState: PhonationDemoState = 'repouso';
  private articulatoryPose: ArticulatoryPose | null = null;

  private layers: AnatomyLayers = {
    showBones: true,
    showVessels: true,
    showFlow4D: true,
    showOuterCortex: true,
    showRightHemisphere: true,
    xrayContext: false,
    autoRotate: false,
    cutPlane: 'none',
  };

  private activeClipPlanes: THREE.Plane[] = [];
  private readonly sagittalClip = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.02);
  private readonly coronalClip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.08);
  private readonly axialClip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0.12);

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = new THREE.Vector2();
  private clock = new THREE.Clock();
  private rafId = 0;
  private loadSeq = 0;
  private disposed = false;
  private isSoftwareGL = false;
  private resizeObserver: ResizeObserver;

  private readonly tmpVec = new THREE.Vector3();
  private readonly desiredCameraTarget = new THREE.Vector3(0, 0, 0);

  constructor(
    container: HTMLElement,
    mode: AnatomyMode,
    callbacks: AnatomyStudioCallbacks,
    initialCutPlane: CutPlaneMode = 'none'
  ) {
    this.container = container;
    this.mode = mode;
    this.callbacks = callbacks;
    this.layers.cutPlane = initialCutPlane;
    this.isSoftwareGL = detectSoftwareWebGL();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#071222');

    const w = Math.max(container.clientWidth, 280);
    const h = Math.max(container.clientHeight, 260);

    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.05, 80);
    this.camera.position.set(2.9, 0.65, 3.6);

    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('./draco/');
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGL,
        powerPreference: 'high-performance',
      });
    } catch {
      this.callbacks.onWebGLFallback('Contexto WebGL indisponível neste navegador.');
      this.renderer = null as unknown as THREE.WebGLRenderer;
      this.controls = null as unknown as OrbitControls;
      this.pmremGenerator = null as unknown as THREE.PMREMGenerator;
      this.envRT = null as unknown as THREE.WebGLRenderTarget;
      this.resizeObserver = new ResizeObserver(() => {});
      return;
    }

    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isSoftwareGL ? 1 : 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.localClippingEnabled = true;

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.75;

    // Three-point clinical surgical lighting
    const keyLight = new THREE.DirectionalLight(0xfff6ed, 2.1);
    keyLight.position.set(4.5, 5.2, 4.8);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 1.05);
    fillLight.position.set(-4.8, 1.8, 2.5);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 1.25);
    rimLight.position.set(0.2, 2.8, -5.0);
    this.scene.add(rimLight);

    this.scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.55));

    this.scene.add(this.modelGroup);
    this.scene.add(this.flowGroup);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.9;
    this.controls.maxDistance = 9.5;

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    void this.loadModeModel();
    this.animate();
  }

  private clearLoadedModel(): void {
    this.meshRecords = [];
    this.partCentroids.clear();
    this.clickableMeshes = [];
    this.signalParticles = [];

    while (this.modelGroup.children.length > 0) {
      this.modelGroup.remove(this.modelGroup.children[0]);
    }
    while (this.flowGroup.children.length > 0) {
      this.flowGroup.remove(this.flowGroup.children[0]);
    }

    this.geometriesToDispose.forEach((g) => g.dispose());
    this.materialsToDispose.forEach((m) => m.dispose());
    this.geometriesToDispose = [];
    this.materialsToDispose = [];
  }

  private async loadModeModel(): Promise<void> {
    const seq = ++this.loadSeq;
    this.clearLoadedModel();
    this.callbacks.onLoadProgress?.(5, true);

    const url = this.mode === 'brain' ? './models/brain.glb' : './models/vocal-tract.glb';

    try {
      const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
        this.gltfLoader.load(
          url,
          (loaded) => resolve(loaded),
          (evt) => {
            if (evt.total > 0 && seq === this.loadSeq) {
              const pct = Math.min(95, Math.max(8, Math.round((evt.loaded / evt.total) * 100)));
              this.callbacks.onLoadProgress?.(pct, true);
            }
          },
          (err) => reject(err)
        );
      });

      if (this.disposed || seq !== this.loadSeq) return;

      const root = gltf.scene;
      // Normalize & center model bounds to ~2.75 units (brain) or ~3.3 units (vocal)
      const rawBox = new THREE.Box3().setFromObject(root);
      const rawSize = rawBox.getSize(new THREE.Vector3());
      const rawCenter = rawBox.getCenter(new THREE.Vector3());
      const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z) || 1;
      const targetSpan = this.mode === 'brain' ? 2.65 : 3.35;
      const scaleFactor = targetSpan / maxDim;

      root.scale.setScalar(scaleFactor);
      root.position.set(
        -rawCenter.x * scaleFactor,
        -rawCenter.y * scaleFactor,
        -rawCenter.z * scaleFactor
      );
      root.updateMatrixWorld(true);

      const partSums = new Map<string, { sum: THREE.Vector3; count: number }>();
      const meshWorldBox = new THREE.Box3();

      root.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        this.geometriesToDispose.push(mesh.geometry);

        // Dispose original imported material(s) cleanly
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else if (mesh.material) {
          mesh.material.dispose();
        }

        const normName = normalizeNodeName(mesh.name || mesh.parent?.name || '');
        const partId =
          this.mode === 'brain' ? resolveBrainPartId(normName) : resolveVocalPartId(normName);

        let category: MeshRecord['category'];
        let isRightHemi = false;
        let isOuterCortex = false;

        if (this.mode === 'brain') {
          const cls = classifyBrainMesh(normName);
          category = cls.category;
          isRightHemi = cls.isRightHemi;
          isOuterCortex = cls.isOuterCortex;
        } else {
          category = classifyVocalMesh(normName);
        }

        const matData = makeTissueMaterial(category);
        this.materialsToDispose.push(matData.mat);
        mesh.material = matData.mat;

        meshWorldBox.setFromObject(mesh);
        const worldCenter = meshWorldBox.getCenter(new THREE.Vector3());

        // Pivot correction: move mesh origin? No—keep exact GLB hierarchy transforms intact,
        // store base local pos/rot/scale for smooth articulatory micro-offsets in vocal mode.
        const record: MeshRecord = {
          mesh,
          normName,
          partId,
          category,
          isRightHemi,
          isOuterCortex,
          baseMat: matData.mat,
          baseColor: matData.baseColor,
          baseEmissive: matData.baseEmissive,
          baseEmissiveIntensity: matData.baseEmissiveIntensity,
          baseOpacity: matData.baseOpacity,
          basePos: mesh.position.clone(),
          baseRot: mesh.rotation.clone(),
          baseScale: mesh.scale.clone(),
          worldCenter,
        };

        if (partId) {
          mesh.userData.partId = partId;
          this.clickableMeshes.push(mesh);
          const acc = partSums.get(partId) || { sum: new THREE.Vector3(), count: 0 };
          acc.sum.add(worldCenter);
          acc.count += 1;
          partSums.set(partId, acc);
        }

        this.meshRecords.push(record);
      });

      partSums.forEach((acc, pid) => {
        this.partCentroids.set(pid, acc.sum.clone().divideScalar(acc.count));
      });

      this.modelGroup.add(root);
      this.buildDynamic4DFlowStreams();
      this.resetCamera();
      this.applyLayersAndVisuals();
      this.callbacks.onLoadProgress?.(100, false);
    } catch {
      if (this.disposed || seq !== this.loadSeq) return;
      const errMsg =
        'Modelo anatómico 3D de alta resolução (GLB) indisponível neste momento.';
      this.callbacks.onLoadProgress?.(0, false, errMsg);
      this.callbacks.onWebGLFallback(errMsg);
    }
  }

  private addFlowStream(
    points: THREE.Vector3[],
    colorHex: number,
    count: number,
    speed: number,
    radius: number
  ): void {
    if (points.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(points);
    const pGeo = new THREE.SphereGeometry(radius, 10, 10);
    const pMat = new THREE.MeshBasicMaterial({ color: colorHex });
    this.geometriesToDispose.push(pGeo);
    this.materialsToDispose.push(pMat);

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

  private buildDynamic4DFlowStreams(): void {
    if (this.mode === 'brain') {
      const pts: THREE.Vector3[] = [];
      const order = ['auditory', 'wernicke', 'angular', 'arcuate', 'broca', 'motor'];
      for (const id of order) {
        const c = this.partCentroids.get(id);
        if (c) pts.push(c.clone());
      }
      if (pts.length >= 3) {
        this.addFlowStream(pts, 0x38bdf8, 12, 0.24, 0.026);
      }
    } else {
      const bronc = this.partCentroids.get('bronquios');
      const traq = this.partCentroids.get('traqueia');
      const vf = this.partCentroids.get('pregas_vocais');
      const far = this.partCentroids.get('faringe');
      const ling = this.partCentroids.get('lingua');
      const lips = this.partCentroids.get('labios');
      const velum = this.partCentroids.get('palato_mole');
      const nasal = this.partCentroids.get('cavidade_nasal');

      const oralPath = [bronc, traq, vf, far, ling, lips].filter(Boolean) as THREE.Vector3[];
      if (oralPath.length >= 3) {
        this.addFlowStream(oralPath, 0x22d3ee, 14, 0.34, 0.022);
      }
      const nasalPath = [vf, far, velum, nasal].filter(Boolean) as THREE.Vector3[];
      if (nasalPath.length >= 3) {
        this.addFlowStream(nasalPath, 0x67e8f9, 8, 0.28, 0.018);
      }
    }
  }

  public setMode(mode: AnatomyMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.selectedPartId = null;
    this.isolatedPartId = null;
    void this.loadModeModel();
  }

  public setSelectedPart(partId: string | null): void {
    this.selectedPartId = partId;
    if (partId && this.isolatedPartId && this.isolatedPartId !== partId) {
      this.isolatedPartId = partId;
    }
    this.updateCameraTarget();
    this.applyLayersAndVisuals();
  }

  public setExtractedPart(partId: string | null): void {
    this.isolatedPartId = partId;
    if (partId) {
      this.selectedPartId = partId;
    }
    this.updateCameraTarget();
    this.applyLayersAndVisuals();
  }

  public setPhonationState(state: PhonationDemoState): void {
    this.phonationState = state;
  }

  public setArticulatoryPose(pose: ArticulatoryPose | null): void {
    this.articulatoryPose = pose;
  }

  public updateLayers(next: Partial<AnatomyLayers>): void {
    this.layers = { ...this.layers, ...next };
    this.applyLayersAndVisuals();
  }

  private updateCameraTarget(): void {
    if (this.isolatedPartId) {
      const c = this.partCentroids.get(this.isolatedPartId);
      if (c) {
        this.desiredCameraTarget.copy(c);
        return;
      }
    }
    this.desiredCameraTarget.set(0, 0, 0);
  }

  public resetCamera(): void {
    if (this.mode === 'brain') {
      // +X is left hemisphere (language dominant), +Z is anterior frontal lobe
      this.camera.position.set(2.9, 0.65, 1.9);
    } else if (this.layers.cutPlane === 'sagittal') {
      // Lateral sagittal cross-section view looking directly at +X side
      this.camera.position.set(3.4, 0.35, 0.55);
    } else {
      this.camera.position.set(3.1, 0.35, 2.75);
    }
    this.desiredCameraTarget.set(0, 0, 0);
  }

  private applyLayersAndVisuals(): void {
    if (!this.renderer) return;

    this.flowGroup.visible = this.layers.showFlow4D;
    this.controls.autoRotate = this.layers.autoRotate;
    this.controls.autoRotateSpeed = 1.4;

    if (this.layers.cutPlane === 'sagittal') {
      this.activeClipPlanes = [this.sagittalClip];
    } else if (this.layers.cutPlane === 'coronal') {
      this.activeClipPlanes = [this.coronalClip];
    } else if (this.layers.cutPlane === 'axial') {
      this.activeClipPlanes = [this.axialClip];
    } else {
      this.activeClipPlanes = [];
    }

    const activeIsolate = this.isolatedPartId;
    const isBrainArcuateSelected = this.mode === 'brain' && this.selectedPartId === 'arcuate';

    for (let i = 0; i < this.meshRecords.length; i++) {
      const rec = this.meshRecords[i];
      const mat = rec.baseMat;

      // Visibility rules
      let visible = true;
      if (this.mode === 'brain') {
        if (!this.layers.showVessels && (rec.category === 'artery' || rec.category === 'vein')) {
          visible = false;
        }
        if (!this.layers.showRightHemisphere && rec.isRightHemi) {
          visible = false;
        }
        if (
          !this.layers.showOuterCortex &&
          rec.isOuterCortex &&
          rec.partId !== this.selectedPartId
        ) {
          visible = false;
        }
      } else {
        if (!this.layers.showBones && rec.category === 'bone') {
          visible = false;
        }
        if (!this.layers.showVessels && (rec.category === 'artery' || rec.category === 'vein')) {
          visible = false;
        }
      }
      rec.mesh.visible = visible;
      if (!visible) continue;

      const isSelected = Boolean(this.selectedPartId && rec.partId === this.selectedPartId);
      const isDeep =
        rec.category === 'white_matter' ||
        rec.category === 'deep_nuclei' ||
        rec.partId === 'pregas_vocais' ||
        rec.partId === 'lingua' ||
        rec.partId === 'uvula';

      // Clip outer structures cleanly, preserving deep/selected structures unless sagittal vocal cut
      if (this.activeClipPlanes.length > 0) {
        if (this.mode === 'vocal' && this.layers.cutPlane === 'sagittal') {
          const keepUncut =
            rec.partId === 'lingua' ||
            rec.partId === 'pregas_vocais' ||
            rec.partId === 'uvula' ||
            rec.partId === 'traqueia' ||
            rec.partId === 'laringe';
          mat.clippingPlanes = keepUncut ? null : this.activeClipPlanes;
        } else {
          mat.clippingPlanes = isDeep || isSelected ? null : this.activeClipPlanes;
        }
      } else {
        mat.clippingPlanes = null;
      }

      // Highlighting & Isolation / X-ray transparency (in-situ — zero artificial floating)
      if (isSelected) {
        mat.color.copy(rec.baseColor).lerp(new THREE.Color(0x22d3ee), 0.36);
        mat.emissive.setHex(0x0284c7);
        mat.emissiveIntensity = activeIsolate ? 0.55 : 0.42;
        mat.transparent = false;
        mat.opacity = 1.0;
        mat.depthWrite = true;
      } else if (activeIsolate || this.layers.xrayContext || isBrainArcuateSelected) {
        mat.color.copy(rec.baseColor);
        mat.emissive.copy(rec.baseEmissive);
        mat.emissiveIntensity = rec.baseEmissiveIntensity;

        const lowOpacity = activeIsolate
          ? 0.08
          : isBrainArcuateSelected && rec.isOuterCortex
            ? 0.16
            : 0.22;
        mat.transparent = true;
        mat.opacity = lowOpacity;
        mat.depthWrite = false;
      } else {
        mat.color.copy(rec.baseColor);
        mat.emissive.copy(rec.baseEmissive);
        mat.emissiveIntensity = rec.baseEmissiveIntensity;
        mat.transparent = false;
        mat.opacity = rec.baseOpacity;
        mat.depthWrite = true;
      }
      mat.needsUpdate = true;
    }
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
    if (!this.renderer || this.clickableMeshes.length === 0) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  private onPointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
    if (hits.length > 0) {
      const visibleHit = hits.find((h) => h.object.visible);
      const partId = visibleHit?.object.userData.partId as string | undefined;
      if (partId) {
        this.callbacks.onSelectPart(partId);
      }
    }
  };

  private handleResize(): void {
    if (!this.renderer || this.disposed) return;
    const w = Math.max(this.container.clientWidth, 260);
    const h = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const delta = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    this.controls.target.x = THREE.MathUtils.damp(
      this.controls.target.x,
      this.desiredCameraTarget.x,
      6,
      delta
    );
    this.controls.target.y = THREE.MathUtils.damp(
      this.controls.target.y,
      this.desiredCameraTarget.y,
      6,
      delta
    );
    this.controls.target.z = THREE.MathUtils.damp(
      this.controls.target.z,
      this.desiredCameraTarget.z,
      6,
      delta
    );

    if (this.layers.showFlow4D) {
      for (let i = 0; i < this.signalParticles.length; i++) {
        const sp = this.signalParticles[i];
        const t = (elapsed * sp.speed + sp.offset) % 1;
        sp.curve.getPoint(t, this.tmpVec);
        sp.mesh.position.copy(this.tmpVec);
      }
    }

    // 4D Real-Time Physiology & Articulation on Real BodyParts3D Meshes
    if (this.mode === 'vocal' && this.meshRecords.length > 0) {
      const breath = Math.sin(elapsed * 2.0);
      const pose = this.articulatoryPose;
      const isVoiced = pose
        ? pose.voiced
        : this.phonationState === 'sonoro' ||
          this.phonationState === 'vogal_a' ||
          this.phonationState === 'vogal_i' ||
          this.phonationState === 'nasal';
      const velumLowered = pose ? pose.velumLowered : this.phonationState === 'nasal';

      const tongueHeight = pose
        ? pose.tongueHeight
        : this.phonationState === 'vogal_i'
          ? 0.85
          : this.phonationState === 'vogal_a'
            ? 0.12
            : 0.45;
      const tongueAdvance = pose
        ? pose.tongueAdvance
        : this.phonationState === 'vogal_i'
          ? 0.85
          : this.phonationState === 'vogal_a'
            ? 0.35
            : 0.5;
      const lipRound = pose ? pose.lipRounding : this.phonationState === 'vogal_a' ? 0.1 : 0.25;

      for (let i = 0; i < this.meshRecords.length; i++) {
        const rec = this.meshRecords[i];
        const m = rec.mesh;

        if (rec.normName === 'diaphragm') {
          m.position.y = rec.basePos.y - breath * 0.025;
        } else if (rec.category === 'bronchi') {
          const bs = 1 + breath * 0.018;
          m.scale.set(rec.baseScale.x * bs, rec.baseScale.y * (1 + breath * 0.012), rec.baseScale.z * bs);
        } else if (/vocal ligament|vocalis/.test(rec.normName)) {
          const vib = isVoiced ? Math.sin(elapsed * 44) * 0.006 : 0;
          const xOffset = this.phonationState === 'surdo' && !pose
            ? (rec.normName.startsWith('left') ? 0.018 : -0.018)
            : isVoiced
              ? (rec.normName.startsWith('left') ? -0.006 + vib : 0.006 - vib)
              : 0;
          m.position.x = THREE.MathUtils.damp(m.position.x, rec.basePos.x + xOffset, 10, delta);
        } else if (rec.normName === 'tongue') {
          const dy = (tongueHeight - 0.5) * 0.085;
          const dz = (tongueAdvance - 0.5) * 0.085;
          m.position.y = THREE.MathUtils.damp(m.position.y, rec.basePos.y + dy, 7, delta);
          m.position.z = THREE.MathUtils.damp(m.position.z, rec.basePos.z + dz, 7, delta);
        } else if (rec.normName === 'uvular muscle' || /levator veli palatini|tensor veli palatini/.test(rec.normName)) {
          const velumDrop = velumLowered ? -0.045 : 0.015;
          m.position.y = THREE.MathUtils.damp(m.position.y, rec.basePos.y + velumDrop, 7, delta);
        } else if (rec.normName === 'mandible' || /lower .* tooth/.test(rec.normName)) {
          const jawOpen = -(1 - tongueHeight) * 0.065;
          m.position.y = THREE.MathUtils.damp(m.position.y, rec.basePos.y + jawOpen, 7, delta);
        } else if (rec.normName === 'lip') {
          const protrude = lipRound * 0.04;
          m.position.z = THREE.MathUtils.damp(m.position.z, rec.basePos.z + protrude, 7, delta);
        }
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
    this.dracoLoader.dispose();
    this.envRT?.dispose();
    this.pmremGenerator?.dispose();
    this.clearLoadedModel();
    this.renderer?.dispose();
  }
}
