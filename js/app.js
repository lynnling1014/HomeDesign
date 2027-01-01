import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { A3_PLAN, CAMERA_PRESETS, DESIGN_STYLES, IKEA_MATERIALS } from './catalog.js?v=26';
import { createArchitecture } from './architecture.js?v=26';
import { createApartmentFurniture } from './furniture.js?v=30';

const isMobileViewport = () => window.innerWidth <= 960;

// Application State
const state = {
  styleId: 'japanese_muji',
  materialId: '02',
  doorMode: 'sliding',     // 'sliding' (有拉門版) | 'hinged' (無拉門/推開門版)
  diningLayout: 'island_dining', // 'island_dining' | 'bar_island' | 'study_island' | 'standard_table'
  pcLayout: 'desk_master_vanity', // 'desk_living_island' | 'desk_dual_wall' | 'desk_master_laptop' | 'desk_master_vanity' | 'desk_boyroom_study'
  guestBathMode: 'builder_east_full', // 'builder_east_full' | 'builder_east_stagger' | 'builder_living_south' | 'relocated_hidden' | 'relocated_standard'
  kidsBedMode: 'standard', // 'standard' (SLÄKT 單人床) | 'loft' (SMÅSTAD 架子床＋床下衣櫃書桌)
  doorOpenRatio: 0,        // 0..1
  syncInteriorMat: true,
  stage: 'now',            // 'now' (2027) | 'future' (2037)
  lighting: 'day',         // 'day' | 'sunset' | 'night'
  cutaway: true,
  showDims: !isMobileViewport(),
  activeCam: 'overview',
  useBlenderGlb: false
};

// Three.js Globals
let renderer, scene, camera, controls, composer, gtaoPass, bloomPass;
let archGroup = null;
let furnGroup = null;
let blenderGroup = null;
let animatableDoors = [];
let sunLight, hemiLight, fillLights = [], areaLights = [];
let camAnim = null;

// Walkthrough State & Spline Path (Human Eye-Level Y = 1.56m)
const wt = {
  active: false,
  mode: 'auto',      // 'auto' | 'free'
  hybridEnabled: false,
  currentPhotoSrc: '',
  playing: true,
  progress: 0,       // 0..1
  speed: 0.018,      // full apartment tour ~55 seconds
  prevCutaway: true,
  prevDims: true,
  keys: { w: false, a: false, s: false, d: false, up: false, down: false, left: false, right: false },
  yaw: 0,
  pitch: 0,
  dragging: false,
  lastX: 0,
  lastY: 0,
  posCurve: null,
  lookCurve: null
};

const WT_CHAPTERS = [
  { t: 0.00, label: '實境漫遊：1. 玄關入室' },
  { t: 0.16, label: '實境漫遊：2. 客廳沙發與電視牆' },
  { t: 0.33, label: '實境漫遊：3. 餐廳與線性吊燈' },
  { t: 0.48, label: '實境漫遊：4. 廚房與雙門冰箱電器牆' },
  { t: 0.64, label: '實境漫遊：5. 夫妻主臥與系統衣櫃' },
  { t: 0.80, label: '實境漫遊：6. 5歲女孩房（10年成長配置）' },
  { t: 0.93, label: '實境漫遊：7. 3歲男孩房（10年成長配置）' }
];

function initWalkthroughCurves() {
  // Smooth human eye-height spline gliding through doorways without hitting any walls!
  wt.posCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(5.60, 1.56, 5.45),  // 0.00 Entryway
    new THREE.Vector3(5.52, 1.56, 3.20),  // 0.10 Entering Living
    new THREE.Vector3(4.55, 1.56, 2.30),  // 0.18 Living Room (viewing sofa + wood slat TV wall)
    new THREE.Vector3(3.15, 1.56, 2.05),  // 0.28 Transition to Dining
    new THREE.Vector3(2.45, 1.52, 2.38),  // 0.36 Dining & Linear Acrylic Pendant Light (reference photo angle!)
    new THREE.Vector3(1.55, 1.54, 1.75),  // 0.48 Kitchen aisle viewing Fridge + METOD Appliance Tower
    new THREE.Vector3(2.02, 1.56, 0.25),  // 0.56 Central Hallway
    new THREE.Vector3(2.02, 1.56, -1.15), // 0.62 Hallway outside Master Bed
    new THREE.Vector3(3.05, 1.56, -1.35), // 0.68 Inside Master Bedroom
    new THREE.Vector3(2.02, 1.56, -1.45), // 0.76 Back to Hallway
    new THREE.Vector3(1.85, 1.56, -2.55), // 0.84 Inside Girl's Room
    new THREE.Vector3(1.92, 1.56, -1.10), // 0.90 Back to Hallway
    new THREE.Vector3(0.72, 1.56, -0.78)  // 0.97 Inside Boy's Room
  ]);

  wt.lookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(5.45, 1.52, 2.60),  // Look down Entryway toward Living
    new THREE.Vector3(4.80, 1.58, 1.20),  // Look into Living & Cove Ceiling
    new THREE.Vector3(5.85, 1.48, 1.45),  // Look at Wood-Slat TV Wall & BESTÅ
    new THREE.Vector3(1.65, 1.68, 1.45),  // Look toward Dining & Linear Acrylic Pendant
    new THREE.Vector3(1.25, 1.66, 0.75),  // Look at Wood Veneer Art + Linear Light + Fridge
    new THREE.Vector3(0.85, 1.38, 0.72),  // Look at METOD Rice Cooker, Microwave & Fridge
    new THREE.Vector3(2.05, 1.52, -1.80), // Look down Hallway
    new THREE.Vector3(3.65, 1.42, -1.55), // Turn toward Master Bedroom
    new THREE.Vector3(3.85, 1.25, -2.85), // Look at Master Bed & Headboard
    new THREE.Vector3(1.40, 1.48, -2.80), // Turn toward Girl's Room
    new THREE.Vector3(0.55, 1.28, -3.10), // Look at Girl's Bed, Desk & Wardrobe
    new THREE.Vector3(0.70, 1.42, -0.80), // Turn toward Boy's Room
    new THREE.Vector3(-0.15, 1.22, -0.85) // Look at Boy's Bed, Desk & Wardrobe
  ]);
}

// DOM Elements
const canvas = document.getElementById('webgl-canvas');
const labelsLayer = document.getElementById('labels-layer');
const dimMarkers = [];

function initThree() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  scene = new THREE.Scene();
  scene.background = new THREE.Color('#13161C');

  // Realistic Studio Environment Map (kept subtle so walls never wash out)
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;

  camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(...CAMERA_PRESETS.overview.pos);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI / 2 - 0.03;
  controls.minDistance = 0.8;
  controls.maxDistance = 24;
  controls.target.set(...CAMERA_PRESETS.overview.target);

  setupLights();
  setupPostProcessing();
  setupDimensionLabels();
  initWalkthroughCurves();
  rebuildScene();
  buildUI();
  bindEvents();

  window.addEventListener('resize', onResize);
  animate();

  // Hide loading overlay smoothly
  setTimeout(() => {
    const loader = document.getElementById('loading-overlay');
    if (loader) loader.classList.add('fade-out');
  }, 350);
}

function setupLights() {
  hemiLight = new THREE.HemisphereLight('#FFFFFF', '#6B6257', 0.85);
  scene.add(hemiLight);

  sunLight = new THREE.DirectionalLight('#FFF6E8', 2.2);
  sunLight.position.set(-5.5, 11.5, 4.5);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 30;
  sunLight.shadow.camera.left = -10;
  sunLight.shadow.camera.right = 10;
  sunLight.shadow.camera.top = 10;
  sunLight.shadow.camera.bottom = -10;
  sunLight.shadow.bias = -0.0004;
  scene.add(sunLight);

  // Warm interior ceiling fill lights for each zone
  const interiorCoords = [
    [4.4, 2.6, 1.4],   // Living
    [1.5, 2.6, 1.4],   // Dining
    [3.7, 2.6, -2.0],  // Master Bed
    [0.8, 2.6, -2.9],  // Girl Room
    [0.4, 2.6, -0.7],  // Boy Room
    [5.6, 2.6, 4.5]    // Entry
  ];
  interiorCoords.forEach(([x, y, z]) => {
    const pl = new THREE.PointLight('#FFE8C8', 0.65, 6.5, 1.7);
    pl.position.set(x, y, z);
    scene.add(pl);
    fillLights.push(pl);
  });

  // Real Architectural Area Lights (balanced so walls stay rich & never blow out)
  RectAreaLightUniformsLib.init();
  const linearPendantLight = new THREE.RectAreaLight('#FFE3B8', 1.15, 1.40, 0.14);
  linearPendantLight.position.set(1.35, 2.12, 2.02);
  linearPendantLight.lookAt(1.35, 0.85, 2.02);
  scene.add(linearPendantLight);
  areaLights.push(linearPendantLight);

  const coveNorthLight = new THREE.RectAreaLight('#FFE5BF', 0.65, 5.4, 0.25);
  coveNorthLight.position.set(3.10, 2.66, 0.36);
  coveNorthLight.lookAt(3.10, 2.20, 1.60);
  scene.add(coveNorthLight);
  areaLights.push(coveNorthLight);

  const coveEastLight = new THREE.RectAreaLight('#FFE5BF', 0.60, 2.2, 0.25);
  coveEastLight.position.set(5.84, 2.66, 1.45);
  coveEastLight.lookAt(4.20, 1.80, 1.45);
  scene.add(coveEastLight);
  areaLights.push(coveEastLight);

  applyLightingMood(state.lighting);
}

function setupPostProcessing() {
  // Skip heavy GTAO post-processing on mobile devices so touch orbiting stays silky 60fps!
  if (isMobileViewport()) {
    composer = null;
    return;
  }
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  // GTAO (Ground Truth Ambient Occlusion) for crisp wall-corner & ceiling-seam soft shadows
  gtaoPass = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight);
  gtaoPass.output = GTAOPass.OUTPUT.Default;
  gtaoPass.updateGtaoMaterial({ radius: 0.40, distanceExponent: 1.5, thickness: 1.1, samples: 12 });
  composer.addPass(gtaoPass);

  // High-threshold UnrealBloom so ONLY true glowing LED lamps/strips halo (NEVER white walls!)
  bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.14,  // subtle architectural glow
    0.45,  // soft radius
    1.85   // high threshold prevents white walls/floors from ever glowing
  );
  composer.addPass(bloomPass);

  composer.addPass(new OutputPass());
}

function applyLightingMood(mood) {
  state.lighting = mood;
  if (mood === 'day') {
    scene.background = new THREE.Color('#232933');
    scene.environmentIntensity = 0.42;
    hemiLight.color.set('#FFFFFF');
    hemiLight.groundColor.set('#7A6F62');
    hemiLight.intensity = 0.45;
    sunLight.color.set('#FFF6E8');
    sunLight.intensity = 1.15;
    sunLight.position.set(-5.8, 11.2, 4.2);
    fillLights.forEach(l => { l.intensity = 0.22; l.color.set('#FFEED8'); });
    areaLights.forEach((l, i) => { l.intensity = i === 0 ? 1.15 : 0.60; });
    renderer.toneMappingExposure = 0.88;
  } else if (mood === 'sunset') {
    scene.background = new THREE.Color('#221B1E');
    scene.environmentIntensity = 0.34;
    hemiLight.color.set('#FFD7B0');
    hemiLight.intensity = 0.35;
    sunLight.color.set('#FF9C59');
    sunLight.intensity = 1.25;
    sunLight.position.set(-9.5, 4.5, 3.0);
    fillLights.forEach(l => { l.intensity = 0.48; l.color.set('#FFD6A0'); });
    areaLights.forEach((l, i) => { l.intensity = i === 0 ? 1.65 : 0.90; });
    renderer.toneMappingExposure = 0.88;
  } else {
    scene.background = new THREE.Color('#0E1118');
    scene.environmentIntensity = 0.22;
    hemiLight.color.set('#6E84A8');
    hemiLight.intensity = 0.18;
    sunLight.color.set('#89A7D6');
    sunLight.intensity = 0.18;
    fillLights.forEach(l => { l.intensity = 0.95; l.color.set('#FFDFB0'); });
    areaLights.forEach((l, i) => { l.intensity = i === 0 ? 2.20 : 1.15; });
    renderer.toneMappingExposure = 0.94;
  }
}

function getActiveStyle() {
  return DESIGN_STYLES.find(s => s.id === state.styleId) || DESIGN_STYLES[0];
}

function getActiveMaterial() {
  return IKEA_MATERIALS.find(m => m.id === state.materialId) || IKEA_MATERIALS[0];
}

function rebuildScene() {
  const styleSpec = getActiveStyle();
  const matSpec = getActiveMaterial();

  if (archGroup) scene.remove(archGroup);
  if (furnGroup) scene.remove(furnGroup);
  if (blenderGroup) blenderGroup.visible = state.useBlenderGlb;

  if (!state.useBlenderGlb) {
    archGroup = createArchitecture(styleSpec, state.cutaway, state.guestBathMode);
    scene.add(archGroup);

    const built = createApartmentFurniture(styleSpec, matSpec, {
      doorMode: state.doorMode,
      diningLayout: state.diningLayout,
      pcLayout: state.pcLayout,
      guestBathMode: state.guestBathMode,
      kidsBedMode: state.kidsBedMode,
      syncInteriorMat: state.syncInteriorMat,
      stage: state.stage
    });
    furnGroup = built.group;
    animatableDoors = built.animatableDoors;
    scene.add(furnGroup);

    applyDoorOpenRatio(state.doorOpenRatio);
    updateInfoDrawer(styleSpec, matSpec, built.furnitureList);
  } else if (blenderGroup) {
    const ceilObj = blenderGroup.getObjectByName('Architectural_Ceiling');
    if (ceilObj) ceilObj.visible = !state.cutaway;
  }
  updateStatusBar(styleSpec, matSpec);
}

function toggleBlenderGlbMode(btn) {
  state.useBlenderGlb = !state.useBlenderGlb;
  btn.classList.toggle('active', state.useBlenderGlb);

  if (state.useBlenderGlb && !blenderGroup) {
    const loader = new GLTFLoader();
    loader.load(
      'assets/a3_cycles_scene.glb?v=28',
      gltf => {
        blenderGroup = gltf.scene;
        blenderGroup.traverse(obj => {
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        scene.add(blenderGroup);
        rebuildScene();
      },
      undefined,
      err => {
        console.error('GLB load failed:', err);
        state.useBlenderGlb = false;
        btn.classList.remove('active');
        alert('尚未找到 assets/a3_cycles_scene.glb，請確認 Blender 匯出已完成！');
      }
    );
  } else {
    rebuildScene();
  }
}

function applyDoorOpenRatio(ratio) {
  state.doorOpenRatio = ratio;
  animatableDoors.forEach(d => {
    if (d.type === 'sliding') {
      d.obj.position.x = THREE.MathUtils.lerp(d.closedX, d.openX, ratio);
    } else if (d.type === 'hinged') {
      const maxRad = THREE.MathUtils.degToRad(95);
      d.obj.rotation.y = d.direction * maxRad * ratio;
    }
  });
}

const AISLE_DIMENSIONS = [
  { name: '玄關主走道', dim: '97 cm', pos: [5.50, 0.15, 3.85] },
  { name: '客廳↔廚房主走道', dim: '91 cm', pos: [3.20, 0.15, 1.75] },
  { name: '餐桌北側迴轉廣場', dim: '98 cm', pos: [2.25, 0.15, 0.85] },
  { name: '客廳無茶几活動區', dim: '121 cm', pos: [5.15, 0.15, 1.52] },
  { name: '廚房黃金走道', dim: '120 cm', pos: [1.15, 0.15, 1.65] },
  { name: '中央走廊', dim: '83 cm', pos: [2.02, 0.15, -0.75] },
  { name: '主臥床尾走道', dim: '104 cm', pos: [3.65, 0.15, -1.25] },
  { name: '主衛入口走道', dim: '68 cm', pos: [4.50, 0.15, -0.55] },
  { name: '女孩房書桌過道', dim: '67 cm', pos: [0.85, 0.15, -3.15] },
  { name: '男孩房開門淨空', dim: '52 cm', pos: [0.60, 0.15, -0.75] },
  { name: '陽台出入淨寬', dim: '104 cm', pos: [-0.75, 0.15, 1.70] }
];

function setupDimensionLabels() {
  labelsLayer.innerHTML = '';
  dimMarkers.length = 0;

  Object.values(A3_PLAN.rooms).forEach(r => {
    const el = document.createElement('div');
    el.className = 'dim-label';
    el.innerHTML = `<strong>${r.name}</strong>${r.dimText}`;
    labelsLayer.appendChild(el);
    dimMarkers.push({
      el,
      pos: new THREE.Vector3((r.x0 + r.x1) / 2, 0.25, (r.z0 + r.z1) / 2)
    });
  });

  // Add Green 3D Aisle Width Badges directly on every walkway!
  AISLE_DIMENSIONS.forEach(a => {
    const el = document.createElement('div');
    el.className = 'dim-label aisle-badge';
    el.innerHTML = `<strong>↔ ${a.dim}</strong>${a.name}`;
    labelsLayer.appendChild(el);
    dimMarkers.push({
      el,
      pos: new THREE.Vector3(...a.pos)
    });
  });

  // Populate Right Panel Aisle Width & Shoe Storage Summary
  const aisleDiv = document.getElementById('info-aisle-list');
  if (aisleDiv) {
    aisleDiv.innerHTML = `
      <div class="aisle-pill"><span>玄關鞋櫃預估容量</span><strong>45～52 雙鞋＋污衣</strong></div>
      <div class="aisle-pill"><span>全室新增儲物高櫃</span><strong>+3 座頂天儲物</strong></div>
      ${AISLE_DIMENSIONS.map(a => `<div class="aisle-pill"><span>${a.name}</span><strong>${a.dim}</strong></div>`).join('')}
    `;
  }
}

function updateDimensionLabels() {
  labelsLayer.style.display = state.showDims ? 'block' : 'none';
  if (!state.showDims) return;

  const w = window.innerWidth;
  const h = window.innerHeight;
  const v = new THREE.Vector3();

  dimMarkers.forEach(m => {
    v.copy(m.pos).project(camera);
    if (v.z > 1) {
      m.el.style.display = 'none';
      return;
    }
    m.el.style.display = 'block';
    m.el.style.left = `${(v.x * 0.5 + 0.5) * w}px`;
    m.el.style.top = `${(-v.y * 0.5 + 0.5) * h}px`;
  });
}

function flyToCamera(presetKey) {
  const preset = CAMERA_PRESETS[presetKey];
  if (!preset) return;
  state.activeCam = presetKey;
  camAnim = {
    startPos: camera.position.clone(),
    endPos: new THREE.Vector3(...preset.pos),
    startTarget: controls.target.clone(),
    endTarget: new THREE.Vector3(...preset.target),
    t: 0
  };
}

function buildUI() {
  // 12 Design Style Buttons
  const styleGrid = document.getElementById('style-grid');
  styleGrid.innerHTML = '';
  DESIGN_STYLES.forEach(s => {
    const btn = document.createElement('button');
    btn.className = `style-btn${s.id === state.styleId ? ' active' : ''}`;
    btn.dataset.styleId = s.id;
    btn.innerHTML = `
      <span class="s-name">${s.name}</span>
      <div class="style-swatches">
        ${s.swatches.map(c => `<span style="background:${c}"></span>`).join('')}
      </div>
    `;
    btn.addEventListener('click', () => {
      state.styleId = s.id;
      state.materialId = s.defaultMaterial;
      syncActiveUI();
      rebuildScene();
    });
    styleGrid.appendChild(btn);
  });

  // 18 Numbered IKEA Material & Color Swatches
  const matList = document.getElementById('material-list');
  matList.innerHTML = '';
  IKEA_MATERIALS.forEach(m => {
    const btn = document.createElement('button');
    btn.className = `mat-item${m.id === state.materialId ? ' active' : ''}`;
    btn.dataset.matId = m.id;
    const chipClass = m.texture === 'mirror' ? 'mirror' : m.texture === 'gloss' ? 'gloss' : '';
    btn.innerHTML = `
      <span class="mat-num">#${m.id}</span>
      <span class="mat-chip ${chipClass}" style="background:${m.color}"></span>
      <div class="mat-meta">
        <strong>${m.name}</strong>
        <small>${m.subtitle}</small>
      </div>
    `;
    btn.addEventListener('click', () => {
      state.materialId = m.id;
      syncActiveUI();
      rebuildScene();
    });
    matList.appendChild(btn);
  });
}

function syncActiveUI() {
  document.querySelectorAll('.style-btn').forEach(el => {
    el.classList.toggle('active', el.dataset.styleId === state.styleId);
  });
  document.querySelectorAll('.mat-item').forEach(el => {
    el.classList.toggle('active', el.dataset.matId === state.materialId);
  });
  document.querySelectorAll('#door-mode-toggle .mode-card').forEach(el => {
    el.classList.toggle('active', el.dataset.mode === state.doorMode);
  });
  document.querySelectorAll('#dining-layout-toggle .mode-card').forEach(el => {
    el.classList.toggle('active', el.dataset.layout === state.diningLayout);
  });
  document.querySelectorAll('#pc-layout-toggle .mode-card').forEach(el => {
    el.classList.toggle('active', el.dataset.pc === state.pcLayout);
  });
  document.querySelectorAll('#guestbath-layout-toggle .mode-card').forEach(el => {
    el.classList.toggle('active', el.dataset.gb === state.guestBathMode);
  });
  document.querySelectorAll('#kidsbed-layout-toggle .mode-card').forEach(el => {
    el.classList.toggle('active', el.dataset.kb === state.kidsBedMode);
  });
  document.querySelectorAll('#stage-toggle button').forEach(el => {
    el.classList.toggle('active', el.dataset.stage === state.stage);
  });
}

function updateInfoDrawer(styleSpec, matSpec, furnitureList) {
  document.getElementById('info-style-title').textContent = styleSpec.name;
  document.getElementById('info-style-en').textContent = styleSpec.en;
  document.getElementById('info-style-desc').textContent = styleSpec.desc;

  const doorLabel = state.doorMode === 'sliding'
    ? '有拉門版（PAX 滑門軌道系統）'
    : '無拉門版（平開門／推開門＋把手）';

  document.getElementById('info-material-detail').innerHTML = `
    <div><strong>編號與名稱：</strong>#${matSpec.id} ${matSpec.name}</div>
    <div><strong>門片版本：</strong>${doorLabel}</div>
    <div><strong>表面與光澤：</strong>${matSpec.glossDesc}</div>
    <div><strong>內部層板同步：</strong>${state.syncInteriorMat ? '已同步套用同款材質於側板／背板／層板' : '標準白色 PAX 櫃框'}</div>
  `;

  const growthUl = document.getElementById('info-growth-list');
  growthUl.innerHTML = styleSpec.growthTips.map(t => `<li>${t}</li>`).join('');

  const furnTotal = furnitureList.filter(f => f.category === 'furniture').reduce((sum, f) => sum + f.price, 0);
  const cabTotal = furnitureList.filter(f => f.category === 'cabinet').reduce((sum, f) => sum + f.price, 0);
  const grandTotal = furnTotal + cabTotal;
  const fmt = n => `NT$ ${n.toLocaleString('zh-TW')}`;

  const furnDiv = document.getElementById('info-furniture-list');
  furnDiv.innerHTML = `
    <div class="budget-summary">
      <div class="budget-total">
        <span>全室預估總價</span>
        <strong>${fmt(grandTotal)}</strong>
      </div>
      <div class="budget-split">
        <span>系統櫃體：${fmt(cabTotal)}</span>
        <span>活動家具：${fmt(furnTotal)}</span>
      </div>
      <div class="budget-note">※ 參考 IKEA 台灣官網售價，隨風格、門片材質與拉門／推開門即時試算</div>
    </div>
    ${furnitureList.map(f => `
      <div class="furn-row">
        <div class="furn-top">
          <span class="f-room">${f.room}</span>
          <span class="f-price">${fmt(f.price)}</span>
        </div>
        <div class="f-name">${f.name}</div>
        <div class="f-dim">${f.dim}</div>
      </div>
    `).join('')}
  `;
}

function updateStatusBar(styleSpec, matSpec) {
  document.getElementById('status-style').textContent = `風格：${styleSpec.name}`;
  document.getElementById('status-door').textContent = state.doorMode === 'sliding'
    ? '版本：有拉門版 (PAX 滑門)'
    : '版本：無拉門版 (推開門)';
  document.getElementById('status-mat').textContent = `材質：#${matSpec.id} ${matSpec.name}`;
  document.getElementById('status-stage').textContent = state.stage === 'now'
    ? '階段：2027 現在 (5歲女孩 / 3歲男孩)'
    : '階段：2037 十年後 (15歲 / 13歲青少年)';
}

function bindEvents() {
  // Camera Presets
  document.querySelectorAll('#camera-presets .cam-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#camera-presets .cam-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      flyToCamera(btn.dataset.cam);
    });
  });

  // Door Mode Toggle (Sliding vs Hinged)
  document.querySelectorAll('#door-mode-toggle .mode-card').forEach(btn => {
    btn.addEventListener('click', () => {
      state.doorMode = btn.dataset.mode;
      syncActiveUI();
      rebuildScene();
    });
  });

  // Kitchen/Dining Spatial Layout Toggle (Island-Dining Combo / High Bar Island / Family Study Island / Standard Table)
  document.querySelectorAll('#dining-layout-toggle .mode-card').forEach(btn => {
    btn.addEventListener('click', () => {
      state.diningLayout = btn.dataset.layout;
      syncActiveUI();
      rebuildScene();
    });
  });

  // Parents' Dual-PC (Desktop + Laptop) Layout Toggle
  document.querySelectorAll('#pc-layout-toggle .mode-card').forEach(btn => {
    btn.addEventListener('click', () => {
      state.pcLayout = btn.dataset.pc;
      syncActiveUI();
      rebuildScene();
    });
  });

  // Guest Bathroom Door Mode Toggle (Builder Original Position + Hidden Door vs Standard Door)
  document.querySelectorAll('#guestbath-layout-toggle .mode-card').forEach(btn => {
    btn.addEventListener('click', () => {
      state.guestBathMode = btn.dataset.gb;
      syncActiveUI();
      rebuildScene();
    });
  });

  // Kids' Room Bed Mode Toggle (Standard SLÄKT vs. SMÅSTAD Loft Bed with Under-Bed Wardrobe & Desk!)
  document.querySelectorAll('#kidsbed-layout-toggle .mode-card').forEach(btn => {
    btn.addEventListener('click', () => {
      state.kidsBedMode = btn.dataset.kb;
      syncActiveUI();
      rebuildScene();
    });
  });

  // Door Open Slider
  const slider = document.getElementById('door-open-slider');
  const valLabel = document.getElementById('door-open-val');
  slider.addEventListener('input', () => {
    const pct = Number(slider.value);
    valLabel.textContent = pct === 0 ? '0%（關閉）' : pct === 100 ? '100%（全開）' : `${pct}%`;
    applyDoorOpenRatio(pct / 100);
  });

  // Sync Interior Material Checkbox
  document.getElementById('sync-interior-mat').addEventListener('change', e => {
    state.syncInteriorMat = e.target.checked;
    rebuildScene();
  });

  // 10-Year Growth Stage Toggle
  document.querySelectorAll('#stage-toggle button').forEach(btn => {
    btn.addEventListener('click', () => {
      state.stage = btn.dataset.stage;
      syncActiveUI();
      rebuildScene();
    });
  });

  // Lighting Mood Toggle
  document.querySelectorAll('#lighting-toggle button').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#lighting-toggle button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      applyLightingMood(btn.dataset.light);
    });
  });

  // Top Action Toggles
  const btnCutaway = document.getElementById('btn-cutaway');
  btnCutaway.addEventListener('click', () => {
    state.cutaway = !state.cutaway;
    btnCutaway.classList.toggle('active', state.cutaway);
    rebuildScene();
  });

  const btnDims = document.getElementById('btn-dims');
  btnDims.addEventListener('click', () => {
    state.showDims = !state.showDims;
    btnDims.classList.toggle('active', state.showDims);
  });

  const blueprintModal = document.getElementById('blueprint-modal');
  const btnBlueprint = document.getElementById('btn-blueprint');
  btnBlueprint.addEventListener('click', () => {
    const hidden = blueprintModal.classList.toggle('hidden');
    btnBlueprint.classList.toggle('active', !hidden);
  });
  document.getElementById('close-blueprint').addEventListener('click', () => {
    blueprintModal.classList.add('hidden');
    btnBlueprint.classList.remove('active');
  });

  const leftPanel = document.getElementById('left-panel');
  const rightPanel = document.getElementById('right-panel');
  const btnLeft = document.getElementById('btn-left-panel');
  const btnInfo = document.getElementById('btn-info');

  // On mobile phones (<= 960px), start with BOTH panels collapsed so the 3D apartment is 100% visible!
  if (isMobileViewport()) {
    leftPanel.classList.add('hidden');
    rightPanel.classList.add('hidden');
    if (btnLeft) btnLeft.classList.remove('active');
    if (btnInfo) btnInfo.classList.remove('active');
    btnDims.classList.remove('active');
  }

  if (btnLeft) {
    btnLeft.addEventListener('click', () => {
      const hidden = leftPanel.classList.toggle('hidden');
      btnLeft.classList.toggle('active', !hidden);
      if (!hidden && isMobileViewport()) {
        rightPanel.classList.add('hidden');
        btnInfo.classList.remove('active');
      }
    });
  }

  btnInfo.addEventListener('click', () => {
    const hidden = rightPanel.classList.toggle('hidden');
    btnInfo.classList.toggle('active', !hidden);
    if (!hidden && isMobileViewport()) {
      leftPanel.classList.add('hidden');
      if (btnLeft) btnLeft.classList.remove('active');
    }
  });

  const closeLeftMobile = document.getElementById('close-left-mobile');
  if (closeLeftMobile) {
    closeLeftMobile.addEventListener('click', () => {
      leftPanel.classList.add('hidden');
      if (btnLeft) btnLeft.classList.remove('active');
    });
  }
  const closeRightMobile = document.getElementById('close-right-mobile');
  if (closeRightMobile) {
    closeRightMobile.addEventListener('click', () => {
      rightPanel.classList.add('hidden');
      btnInfo.classList.remove('active');
    });
  }

  // ==================== WALKTHROUGH CONTROLS ====================
  const wtHud = document.getElementById('walkthrough-hud');
  const btnWalkthrough = document.getElementById('btn-walkthrough');
  const btnWtAuto = document.getElementById('wt-mode-auto');
  const btnWtFree = document.getElementById('wt-mode-free');
  const btnWtPlay = document.getElementById('wt-play-pause');
  const btnWtExit = document.getElementById('wt-exit');
  const btnWtHybrid = document.getElementById('wt-hybrid-toggle');
  const btnWtQuickDoor = document.getElementById('wt-quick-door');
  const wtScrubber = document.getElementById('wt-scrubber');

  if (btnWtHybrid) {
    btnWtHybrid.addEventListener('click', () => {
      wt.hybridEnabled = !wt.hybridEnabled;
      btnWtHybrid.classList.toggle('active', wt.hybridEnabled);
      btnWtHybrid.textContent = wt.hybridEnabled ? '✨ 實景融合：開' : '✨ 實景融合：關';
      updateHybridPhotorealOverlay(wt.progress);
    });
  }

  if (btnWtQuickDoor) {
    btnWtQuickDoor.addEventListener('click', () => {
      state.doorMode = state.doorMode === 'sliding' ? 'hinged' : 'sliding';
      syncActiveUI();
      rebuildScene();
      updateHybridPhotorealOverlay(wt.progress);
    });
  }

  document.querySelectorAll('#wt-style-strip button').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetStyle = DESIGN_STYLES.find(s => s.id === btn.dataset.style);
      if (!targetStyle) return;
      state.styleId = targetStyle.id;
      state.materialId = targetStyle.defaultMaterial;
      syncActiveUI();
      rebuildScene();
      document.querySelectorAll('#wt-style-strip button').forEach(b => b.classList.toggle('active', b === btn));
      updateHybridPhotorealOverlay(wt.progress);
    });
  });

  // Subtle 3D mouse parallax on photorealistic overlay so it feels alive and dimensional!
  window.addEventListener('pointermove', e => {
    if (!wt.active || !wt.hybridEnabled) return;
    const photoImg = document.getElementById('wt-photo-img');
    if (!photoImg) return;
    const nx = (e.clientX / window.innerWidth - 0.5) * -22;
    const ny = (e.clientY / window.innerHeight - 0.5) * -14;
    photoImg.style.transform = `scale(1.07) translate(${nx.toFixed(1)}px, ${ny.toFixed(1)}px)`;
  });

  function enterWalkthrough() {
    if (wt.active) return;
    wt.active = true;
    wt.mode = 'auto';
    wt.playing = true;
    wt.progress = 0;
    wt.prevCutaway = state.cutaway;
    wt.prevDims = state.showDims;

    // Enable full ceiling + cove lighting + linear acrylic pendant!
    state.cutaway = false;
    state.showDims = false;
    btnCutaway.classList.remove('active');
    btnDims.classList.remove('active');
    camera.fov = 52;
    camera.updateProjectionMatrix();
    controls.enabled = false;

    document.body.classList.add('walkthrough-active');
    wtHud.classList.remove('hidden');
    btnWtAuto.classList.add('active');
    btnWtFree.classList.remove('active');
    btnWtPlay.textContent = '⏸ 暫停';
    rebuildScene();
    applyWalkthroughAutoPose(0);
  }

  function exitWalkthrough() {
    if (!wt.active) return;
    wt.active = false;
    state.cutaway = wt.prevCutaway;
    state.showDims = wt.prevDims;
    btnCutaway.classList.toggle('active', state.cutaway);
    btnDims.classList.toggle('active', state.showDims);
    camera.fov = 42;
    camera.updateProjectionMatrix();
    controls.enabled = true;

    document.body.classList.remove('walkthrough-active');
    wtHud.classList.add('hidden');
    const stageEl = document.getElementById('wt-photo-stage');
    if (stageEl) stageEl.classList.remove('visible');
    rebuildScene();
    flyToCamera('overview');
  }

  btnWalkthrough.addEventListener('click', enterWalkthrough);
  const btnWalkthroughLeft = document.getElementById('btn-walkthrough-left');
  if (btnWalkthroughLeft) btnWalkthroughLeft.addEventListener('click', enterWalkthrough);
  btnWtExit.addEventListener('click', exitWalkthrough);

  btnWtAuto.addEventListener('click', () => {
    wt.mode = 'auto';
    wt.playing = true;
    btnWtAuto.classList.add('active');
    btnWtFree.classList.remove('active');
    btnWtPlay.textContent = '⏸ 暫停';
  });

  btnWtFree.addEventListener('click', () => {
    wt.mode = 'free';
    wt.playing = false;
    btnWtFree.classList.add('active');
    btnWtAuto.classList.remove('active');
    // Sync free-look yaw/pitch from current camera direction
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    wt.yaw = Math.atan2(-dir.x, -dir.z);
    wt.pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.8, 0.8));
    document.getElementById('wt-zone-label').textContent = '自由漫遊模式（眼高 156 cm）';
    const stageEl = document.getElementById('wt-photo-stage');
    if (stageEl) stageEl.classList.remove('visible');
  });

  btnWtPlay.addEventListener('click', () => {
    if (wt.mode !== 'auto') {
      wt.mode = 'auto';
      btnWtAuto.classList.add('active');
      btnWtFree.classList.remove('active');
    }
    wt.playing = !wt.playing;
    btnWtPlay.textContent = wt.playing ? '⏸ 暫停' : '▶ 繼續';
  });

  wtScrubber.addEventListener('input', () => {
    wt.mode = 'auto';
    wt.progress = Number(wtScrubber.value) / 1000;
    applyWalkthroughAutoPose(wt.progress);
  });

  document.querySelectorAll('#wt-chapters button').forEach(btn => {
    btn.addEventListener('click', () => {
      wt.mode = 'auto';
      btnWtAuto.classList.add('active');
      btnWtFree.classList.remove('active');
      wt.progress = Number(btn.dataset.t);
      applyWalkthroughAutoPose(wt.progress);
    });
  });

  // WASD / Arrow Keys for Free Walking
  window.addEventListener('keydown', e => {
    if (!wt.active) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { exitWalkthrough(); return; }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      if (wt.mode === 'auto') btnWtFree.click();
      if (k === 'w' || k === 'arrowup') wt.keys.w = true;
      if (k === 's' || k === 'arrowdown') wt.keys.s = true;
      if (k === 'a' || k === 'arrowleft') wt.keys.a = true;
      if (k === 'd' || k === 'arrowright') wt.keys.d = true;
    }
  });
  window.addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    if (k === 'w' || k === 'arrowup') wt.keys.w = false;
    if (k === 's' || k === 'arrowdown') wt.keys.s = false;
    if (k === 'a' || k === 'arrowleft') wt.keys.a = false;
    if (k === 'd' || k === 'arrowright') wt.keys.d = false;
  });

  // Mouse drag to look around 360° in Walkthrough mode
  canvas.addEventListener('pointerdown', e => {
    if (!wt.active) return;
    if (wt.mode === 'auto') btnWtFree.click();
    wt.dragging = true;
    wt.lastX = e.clientX;
    wt.lastY = e.clientY;
  });
  window.addEventListener('pointermove', e => {
    if (!wt.active || !wt.dragging) return;
    const dx = e.clientX - wt.lastX;
    const dy = e.clientY - wt.lastY;
    wt.lastX = e.clientX;
    wt.lastY = e.clientY;
    wt.yaw -= dx * 0.0042;
    wt.pitch = THREE.MathUtils.clamp(wt.pitch - dy * 0.0036, -0.75, 0.85);
  });
  window.addEventListener('pointerup', () => { wt.dragging = false; });

  // ==================== RAYCASTER MOUSE-HOVER FURNITURE DIMENSION TOOLTIP ====================
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const hoverTooltip = document.getElementById('hover-tooltip');
  const htName = document.getElementById('ht-name');
  const htDim = document.getElementById('ht-dim');
  const htDetail = document.getElementById('ht-detail');

  canvas.addEventListener('pointermove', e => {
    if (!hoverTooltip || wt.active || state.useBlenderGlb || !furnGroup) {
      if (hoverTooltip) hoverTooltip.classList.add('hidden');
      return;
    }
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(furnGroup.children, true);
    const hitWithInfo = hits.find(h => h.object && h.object.userData && h.object.userData.furnInfo);
    if (hitWithInfo) {
      const info = hitWithInfo.object.userData.furnInfo;
      htName.textContent = info.name;
      htDim.textContent = `📐 尺寸：${info.dim}`;
      htDetail.textContent = info.detail || '';
      hoverTooltip.style.left = `${Math.min(e.clientX, window.innerWidth - 295)}px`;
      hoverTooltip.style.top = `${Math.min(e.clientY, window.innerHeight - 110)}px`;
      hoverTooltip.classList.remove('hidden');
      canvas.style.cursor = 'pointer';
    } else {
      hoverTooltip.classList.add('hidden');
      canvas.style.cursor = 'grab';
    }
  });
  canvas.addEventListener('pointerleave', () => {
    if (hoverTooltip) hoverTooltip.classList.add('hidden');
  });

  // ==================== PHOTOREALISTIC RENDER GALLERY & SPLIT COMPARISON ====================
  const galleryModal = document.getElementById('render-gallery-modal');
  const openGallery = () => galleryModal && galleryModal.classList.remove('hidden');
  const closeGallery = () => galleryModal && galleryModal.classList.add('hidden');

  const btnGalTop = document.getElementById('btn-gallery-top');
  const btnGalLeft = document.getElementById('btn-gallery-left');
  const btnGalClose = document.getElementById('close-gallery');
  const btnBlender = document.getElementById('btn-blender-glb');
  if (btnBlender) btnBlender.addEventListener('click', () => toggleBlenderGlbMode(btnBlender));
  if (btnGalTop) btnGalTop.addEventListener('click', openGallery);
  if (btnGalLeft) btnGalLeft.addEventListener('click', openGallery);
  if (btnGalClose) btnGalClose.addEventListener('click', closeGallery);

  const splitRange = document.getElementById('split-range');
  const splitClip = document.getElementById('split-clip');
  const splitDivider = document.getElementById('split-divider');
  if (splitRange && splitClip && splitDivider) {
    splitRange.addEventListener('input', () => {
      const pct = Number(splitRange.value);
      splitClip.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
      splitDivider.style.left = `${pct}%`;
    });
  }

  const lightbox = document.getElementById('render-lightbox');
  const lbImg = document.getElementById('lightbox-img');
  const lbCap = document.getElementById('lightbox-caption');
  document.querySelectorAll('.render-card').forEach(card => {
    card.addEventListener('click', () => {
      lbImg.src = card.dataset.src;
      lbCap.textContent = card.dataset.title;
      lightbox.classList.remove('hidden');
    });
  });
  const btnLbClose = document.getElementById('close-lightbox');
  if (btnLbClose) btnLbClose.addEventListener('click', () => lightbox.classList.add('hidden'));
  if (lightbox) lightbox.addEventListener('click', e => { if (e.target === lightbox) lightbox.classList.add('hidden'); });
}

function applyWalkthroughAutoPose(t) {
  const clamped = THREE.MathUtils.clamp(t, 0, 1);
  const pos = wt.posCurve.getPointAt(clamped);
  const look = wt.lookCurve.getPointAt(clamped);
  // Subtle human walking head-bob
  const bob = wt.playing ? Math.sin(clamped * Math.PI * 36) * 0.014 : 0;
  camera.position.set(pos.x, pos.y + bob, pos.z);
  camera.lookAt(look);

  const scrubber = document.getElementById('wt-scrubber');
  if (scrubber) scrubber.value = Math.round(clamped * 1000);

  let currentChapter = WT_CHAPTERS[0];
  for (const ch of WT_CHAPTERS) {
    if (clamped >= ch.t - 0.01) currentChapter = ch;
  }
  const labelEl = document.getElementById('wt-zone-label');
  if (labelEl) labelEl.textContent = currentChapter.label;
  document.querySelectorAll('#wt-chapters button').forEach(b => {
    b.classList.toggle('active', Number(b.dataset.t) === currentChapter.t);
  });

  updateHybridPhotorealOverlay(clamped);
}

/**
 * Hybrid Walkthrough Engine:
 * Smoothly crossfades magazine-grade photorealistic renders at key room stations
 * (Living/Dining/Kitchen, Master Bedroom Sliding vs. Hinged, Kids' Growth Room)
 * while seamlessly returning to 3D WebGL when traversing hallways & doorways!
 */
function getLivingRenderForStyle(styleId) {
  return { src: 'renders/cycles_03_living_front.png?v=27', label: 'Blender Cycles 100% A3 精準格局光追｜客廳正面視角' };
}

function updateHybridPhotorealOverlay(t) {
  const stageEl = document.getElementById('wt-photo-stage');
  const imgEl = document.getElementById('wt-photo-img');
  const capEl = document.getElementById('wt-photo-caption');
  const doorBtn = document.getElementById('wt-quick-door');
  if (!stageEl || !imgEl) return;

  if (!wt.active || !wt.hybridEnabled || wt.mode !== 'auto') {
    stageEl.classList.remove('visible');
    return;
  }

  let match = null;
  let isMaster = false;

  if (t >= 0.00 && t <= 0.12) {
    match = { src: 'renders/cycles_02_entryway.png?v=27', label: 'Blender Cycles A3 精準光追｜玄關入室（建商原位隱藏門＋招財鞋櫃）' };
  } else if (t >= 0.15 && t <= 0.29) {
    match = { src: 'renders/cycles_03_living_front.png?v=27', label: 'Blender Cycles A3 精準光追｜客廳正對齊電視牆＋北牆桌電區' };
  } else if (t >= 0.31 && t <= 0.44) {
    match = { src: 'renders/cycles_04_island_dining.png?v=27', label: 'Blender Cycles A3 精準光追｜L 型中島結合降板餐桌＋壓克力線性吊燈' };
  } else if (t >= 0.46 && t <= 0.57) {
    match = { src: 'renders/cycles_05_kitchen_appliances.png?v=27', label: 'Blender Cycles A3 精準光追｜廚房、雙門冰箱與 METOD 電器櫃' };
  } else if (t >= 0.62 && t <= 0.76) {
    isMaster = true;
    match = state.doorMode === 'sliding'
      ? { src: 'renders/cycles_06_master_sliding.png?v=28', label: 'Blender Cycles A3 夫妻主臥｜150cm 雙人滿寬 PAX 大衣櫃（有拉門版）' }
      : { src: 'renders/cycles_07_master_hinged.png?v=28', label: 'Blender Cycles A3 夫妻主臥｜150cm 雙人滿寬 PAX 大衣櫃（推開門開啟）' };
  } else if (t >= 0.79 && t <= 0.89) {
    match = { src: 'renders/cycles_08_girl_room.png?v=27', label: 'Blender Cycles A3 5歲女孩房｜10年成長配置（SLÄKT＋MICKE＋SMÅSTAD）' };
  } else if (t >= 0.91 && t <= 1.00) {
    match = { src: 'renders/cycles_09_boy_room.png?v=27', label: 'Blender Cycles A3 3歲男孩房｜零碰撞精算（房門 90° 全開不撞桌椅）' };
  }

  if (match) {
    if (wt.currentPhotoSrc !== match.src) {
      wt.currentPhotoSrc = match.src;
      imgEl.src = match.src;
    }
    if (capEl) capEl.textContent = match.label;
    if (doorBtn) {
      doorBtn.classList.toggle('hidden', !isMaster);
      doorBtn.textContent = state.doorMode === 'sliding' ? '🚪 切換為推開門實景' : '🚪 切換為有拉門實景';
    }
    stageEl.classList.add('visible');
  } else {
    stageEl.classList.remove('visible');
  }
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) composer.setSize(window.innerWidth, window.innerHeight);
}

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (wt.active) {
    if (wt.mode === 'auto') {
      if (wt.playing) {
        wt.progress = (wt.progress + dt * wt.speed) % 1.0;
      }
      applyWalkthroughAutoPose(wt.progress);
    } else {
      // Free eye-level walking (WASD / Arrows + 360° mouse look)
      const euler = new THREE.Euler(wt.pitch, wt.yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(euler);

      const moveSpeed = 1.85 * dt;
      const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), wt.yaw);
      const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), wt.yaw);
      if (wt.keys.w) camera.position.addScaledVector(forward, moveSpeed);
      if (wt.keys.s) camera.position.addScaledVector(forward, -moveSpeed);
      if (wt.keys.d) camera.position.addScaledVector(right, moveSpeed);
      if (wt.keys.a) camera.position.addScaledVector(right, -moveSpeed);
      camera.position.y = 1.56;
    }
  } else {
    if (camAnim) {
      camAnim.t = Math.min(1, camAnim.t + 0.045);
      const ease = 1 - Math.pow(1 - camAnim.t, 3);
      camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
      controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
      if (camAnim.t >= 1) camAnim = null;
    }
    controls.update();
  }

  updateDimensionLabels();
  if (composer) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
}

initThree();
