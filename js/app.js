import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { A3_PLAN, CAMERA_PRESETS, DESIGN_STYLES, IKEA_MATERIALS } from './catalog.js?v=5';
import { createArchitecture } from './architecture.js?v=5';
import { createApartmentFurniture } from './furniture.js?v=5';

// Application State
const state = {
  styleId: 'japanese_muji',
  materialId: '02',
  doorMode: 'sliding',     // 'sliding' (有拉門版) | 'hinged' (無拉門/推開門版)
  doorOpenRatio: 0,        // 0..1
  syncInteriorMat: true,
  stage: 'now',            // 'now' (2027) | 'future' (2037)
  lighting: 'day',         // 'day' | 'sunset' | 'night'
  cutaway: true,
  showDims: true,
  activeCam: 'overview'
};

// Three.js Globals
let renderer, scene, camera, controls;
let archGroup = null;
let furnGroup = null;
let animatableDoors = [];
let sunLight, hemiLight, fillLights = [];
let camAnim = null;

// Walkthrough State & Spline Path (Human Eye-Level Y = 1.56m)
const wt = {
  active: false,
  mode: 'auto',      // 'auto' | 'free'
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

  // Realistic Studio Environment Map for crisp Mirror / High-Gloss / Glass reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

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

  applyLightingMood(state.lighting);
}

function applyLightingMood(mood) {
  state.lighting = mood;
  if (mood === 'day') {
    scene.background = new THREE.Color('#272E3A');
    hemiLight.color.set('#FFFFFF');
    hemiLight.groundColor.set('#8A7E6E');
    hemiLight.intensity = 1.05;
    sunLight.color.set('#FFF7EA');
    sunLight.intensity = 2.45;
    sunLight.position.set(-5.8, 11.2, 4.2);
    fillLights.forEach(l => { l.intensity = 0.72; l.color.set('#FFF0DC'); });
    renderer.toneMappingExposure = 1.18;
  } else if (mood === 'sunset') {
    scene.background = new THREE.Color('#261F22');
    hemiLight.color.set('#FFD7B0');
    hemiLight.intensity = 0.72;
    sunLight.color.set('#FF9C59');
    sunLight.intensity = 2.55;
    sunLight.position.set(-9.5, 4.5, 3.0);
    fillLights.forEach(l => { l.intensity = 1.25; l.color.set('#FFD8A6'); });
    renderer.toneMappingExposure = 1.12;
  } else {
    scene.background = new THREE.Color('#0E1118');
    hemiLight.color.set('#6E84A8');
    hemiLight.intensity = 0.35;
    sunLight.color.set('#89A7D6');
    sunLight.intensity = 0.40;
    fillLights.forEach(l => { l.intensity = 2.25; l.color.set('#FFDFB0'); });
    renderer.toneMappingExposure = 1.18;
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

  archGroup = createArchitecture(styleSpec, state.cutaway);
  scene.add(archGroup);

  const built = createApartmentFurniture(styleSpec, matSpec, {
    doorMode: state.doorMode,
    syncInteriorMat: state.syncInteriorMat,
    stage: state.stage
  });
  furnGroup = built.group;
  animatableDoors = built.animatableDoors;
  scene.add(furnGroup);

  applyDoorOpenRatio(state.doorOpenRatio);
  updateInfoDrawer(styleSpec, matSpec, built.furnitureList);
  updateStatusBar(styleSpec, matSpec);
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

  const rightPanel = document.getElementById('right-panel');
  const btnInfo = document.getElementById('btn-info');
  btnInfo.addEventListener('click', () => {
    const hidden = rightPanel.classList.toggle('hidden');
    btnInfo.classList.toggle('active', !hidden);
  });

  // ==================== WALKTHROUGH CONTROLS ====================
  const wtHud = document.getElementById('walkthrough-hud');
  const btnWalkthrough = document.getElementById('btn-walkthrough');
  const btnWtAuto = document.getElementById('wt-mode-auto');
  const btnWtFree = document.getElementById('wt-mode-free');
  const btnWtPlay = document.getElementById('wt-play-pause');
  const btnWtExit = document.getElementById('wt-exit');
  const wtScrubber = document.getElementById('wt-scrubber');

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
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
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
  renderer.render(scene, camera);
}

initThree();
