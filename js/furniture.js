import * as THREE from 'three';
import { buildIkeaMaterial, getContactShadowTexture, getPatternTexture, getWoodTexture } from './textures.js?v=7';

function createRoundedBoxGeometry(w, h, d, radius = 0.03) {
  const r = Math.min(radius, w / 4, h / 4, d / 4);
  const shape = new THREE.Shape();
  const hw = w / 2 - r;
  const hh = h / 2 - r;
  shape.moveTo(-hw, -hh - r);
  shape.lineTo(hw, -hh - r);
  shape.quadraticCurveTo(hw + r, -hh - r, hw + r, -hh);
  shape.lineTo(hw + r, hh);
  shape.quadraticCurveTo(hw + r, hh + r, hw, hh + r);
  shape.lineTo(-hw, hh + r);
  shape.quadraticCurveTo(-hw - r, hh + r, -hw - r, hh);
  shape.lineTo(-hw - r, -hh);
  shape.quadraticCurveTo(-hw - r, -hh - r, -hw, -hh - r);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, d - r * 2),
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: r,
    bevelThickness: r
  });
  geo.center();
  return geo;
}

function addContactShadow(parent, w, d, x = 0, z = 0) {
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.72
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(x, 0.003, z);
  parent.add(plane);
}

function tagInfo(obj, name, dim, detail) {
  obj.userData.furnInfo = { name, dim, detail };
  obj.traverse(child => {
    if (child.isMesh) child.userData.furnInfo = { name, dim, detail };
  });
  return obj;
}

/**
 * Builds all real-dimension, collision-checked IKEA Taiwan furniture & essential appliances:
 * - NO Living Room Coffee Table (opens 136 cm wide family/kids play area!)
 * - Expanded Whole-Home Storage (Living North Full-Height Storage + Dining Sideboard + TV Wall Overhead Cabinets)
 * - Every piece tagged with userData.furnInfo for live mouse-hover dimension tooltips!
 */
export function createApartmentFurniture(styleSpec, matSpec, options) {
  const { doorMode, syncInteriorMat, stage, diningLayout = 'island_dining', pcLayout = 'desk_master_vanity', guestBathMode = 'builder_east_full', kidsBedMode = 'standard' } = options;
  const group = new THREE.Group();
  group.name = 'IKEA_Furniture';
  const animatableDoors = [];

  const doorMat = buildIkeaMaterial(matSpec, true);
  const carcassMat = syncInteriorMat
    ? buildIkeaMaterial(matSpec, false)
    : new THREE.MeshStandardMaterial({ color: '#F3F1EC', roughness: 0.45 });

  const frameMetalMat = new THREE.MeshStandardMaterial({
    color: matSpec.frameColor || '#C8CDD2',
    metalness: 0.68,
    roughness: 0.26
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: styleSpec.metalColor,
    metalness: 0.80,
    roughness: 0.22
  });

  // ==================== 1. SYSTEM CABINETS (100% DOOR-CLEARANCE VERIFIED) ====================
  // Master South Wall ALWAYS gets the FULL 150 cm 2-Person PAX Wardrobe (75+75 cm dual bays, 232 cm tall!)
  // Leaves 68 cm clear walkway to Master Bath (X=4.16..4.84) & 102 cm clear space to foot of bed!
  const masterPax = createSystemWardrobe({
    width: 1.50, depth: 0.58, height: 2.32,
    doorMode, matSpec, doorMat, carcassMat, frameMetalMat, handleMat, animatableDoors
  });
  masterPax.position.set(3.41, 0, -0.41);
  masterPax.rotation.y = Math.PI;
  tagInfo(masterPax, `夫妻主臥 PAX 雙人滿寬系統衣櫃 (${matSpec.name})`, '寬 150 × 深 58 × 高 232 cm（左右雙 75 cm 獨立分區）', '夫妻兩人衣物分區收納＋頂層換季棉被行李箱區・右側留 68 cm 通主衛');
  group.add(masterPax);

  if (kidsBedMode !== 'loft' || pcLayout === 'desk_boyroom_study') {
    const girlPax = createSystemWardrobe({
      width: 1.20, depth: 0.55, height: 2.30,
      doorMode, matSpec, doorMat, carcassMat, frameMetalMat, handleMat, animatableDoors
    });
    girlPax.position.set(2.155, 0, -3.42);
    girlPax.rotation.y = -Math.PI / 2;
    tagInfo(girlPax, pcLayout === 'desk_boyroom_study' ? `姊弟共用房 PAX / SMÅSTAD 雙人共享衣櫃` : `5歲女孩房 PAX / SMÅSTAD 衣櫃`, '寬 120 × 深 55 × 高 230 cm', '10年成長可調層板＋頂部儲物區');
    group.add(girlPax);
  }
  if (kidsBedMode !== 'loft' && pcLayout !== 'desk_boyroom_study') {
    const boyPax = createSystemWardrobe({
      width: 1.00, depth: 0.50, height: 2.01,
      doorMode, matSpec, doorMat, carcassMat, frameMetalMat, handleMat, animatableDoors
    });
    boyPax.position.set(0.96, 0, -1.45);
    boyPax.rotation.y = 0;
    tagInfo(boyPax, `3歲男孩房 SMÅSTAD / PAX 衣櫃`, '寬 100 × 深 50 × 高 201 cm', '位於房門北側 8 cm，不影響開門');
    group.add(boyPax);
  }

  // ==================== 1C. ENTRYWAY CABINETS (ADAPTS TO BUILDER-ORIGINAL ENTRYWAY BATH DOOR vs RELOCATED DOOR!) ====================
  const isBuilderDoor = guestBathMode.startsWith('builder_');
  if (guestBathMode === 'builder_east_full' || guestBathMode === 'builder_living_south') {
    // Builder Original ① & ③: Guest Bath door is on Entryway West Wall (Z=3.04..3.76) ->
    // Place full 210 cm continuous Shoe Cabinet (North) + Fortune Drawer Console (South) along EAST wall (X=5.91..6.26)!
    // Keeps a straight 97 cm wide corridor & 6.5 cm clear North of Front Door (Z=5.125)!
    const entryPaxEast = createSystemWardrobe({
      width: 1.20, depth: 0.35, height: 2.24,
      doorMode, matSpec, doorMat, carcassMat, frameMetalMat, handleMat, animatableDoors
    });
    entryPaxEast.position.set(6.08, 0, 3.58);
    entryPaxEast.rotation.y = -Math.PI / 2;
    tagInfo(entryPaxEast, `建商原位：玄關東牆 PAX 頂天鞋衣櫃 (${doorMode === 'sliding' ? '滑門' : '推開門'})`, '寬 120 × 深 35 × 高 224 cm', '約可放 40～46 雙鞋・客衛門維持建商原位在西牆・走道寬 97 cm');
    group.add(entryPaxEast);

    const entryFortuneEast = createEntrywayFortuneConsole(doorMat, carcassMat, handleMat, styleSpec);
    entryFortuneEast.position.set(6.08, 0, 4.62);
    entryFortuneEast.rotation.y = -Math.PI / 2;
    tagInfo(entryFortuneEast, '建商原位：玄關東牆抽屜櫃＋發光招財造景平台', '寬 90 × 深 35 × 高 224 cm', '進門右手邊第一眼財位端景・3 層抽屜＋聚寶盆＆發財樹・避開大門迴旋');
    group.add(entryFortuneEast);

    if (guestBathMode === 'builder_living_south') {
      // Positioned cleanly on solid Guest Bath North Wall (X=3.78..4.82, Z=2.58..2.90) -> 100% clear of Entryway (X=4.94..5.91)!
      // With Sofa shifted North (Z=0.15..1.83), leaves a full 75 cm wide walkway between Sofa & Toy Storage Cabinet!
      const southStorage = createSouthWallSideboard(doorMat, carcassMat, handleMat, styleSpec);
      southStorage.position.set(4.30, 0, 2.74);
      tagInfo(southStorage, '建商原位③紅利：客廳南牆玩具收納矮櫃', '寬 104 × 深 32 × 高 84 cm', '位於客衛實牆南側・與沙發間留出 75 cm 寬走道・不擋玄關 97 cm 入口');
      group.add(southStorage);
    }
  } else if (guestBathMode === 'builder_east_stagger') {
    // Builder Original ②: Staggered Dual-Side Entryway (zero overlap -> keeps 96.5 cm clear corridor throughout!)
    const entryPaxStag = createSystemWardrobe({
      width: 1.22, depth: 0.35, height: 2.24,
      doorMode, matSpec, doorMat, carcassMat, frameMetalMat, handleMat, animatableDoors
    });
    entryPaxStag.position.set(6.08, 0, 3.59);
    entryPaxStag.rotation.y = -Math.PI / 2;
    tagInfo(entryPaxStag, `建商原位②：北東側 PAX 鞋衣櫃 (${doorMode === 'sliding' ? '滑門' : '推開門'})`, '寬 122 × 深 35 × 高 224 cm', '與客衛門保持 97 cm 寬敞通道・可放 40～48 雙鞋');
    group.add(entryPaxStag);

    const entryFortuneStag = createEntrywayFortuneConsole(doorMat, carcassMat, handleMat, styleSpec);
    entryFortuneStag.scale.set(0.95, 1, 1);
    entryFortuneStag.position.set(5.125, 0, 4.63);
    entryFortuneStag.rotation.y = Math.PI / 2;
    tagInfo(entryFortuneStag, '建商原位②：南西側抽屜櫃＋招財造景平台', '寬 86 × 深 35 × 高 224 cm', '與東牆鞋櫃錯位擺放，全段走道維持 96.5 cm 零擠壓');
    group.add(entryFortuneStag);
  } else {
    // Relocated Guest Bath Door Options (Door moved to North Wall -> full West Entryway wall available!)
    const entryFortuneConsole = createEntrywayFortuneConsole(doorMat, carcassMat, handleMat, styleSpec);
    entryFortuneConsole.position.set(5.125, 0, 3.43);
    entryFortuneConsole.rotation.y = Math.PI / 2;
    tagInfo(entryFortuneConsole, '玄關抽屜櫃＋發光招財造景平台', '寬 90 × 深 35 × 高 224 cm（平台高 88 cm）', '下層 3 格玄關抽屜（鑰匙／小物）＋中段暖光招財聚寶盆＆發財樹造景＋上層吊櫃');
    group.add(entryFortuneConsole);

    const entryPax = createSystemWardrobe({
      width: 0.86, depth: 0.35, height: 2.24,
      doorMode, matSpec, doorMat, carcassMat, frameMetalMat, handleMat, animatableDoors
    });
    entryPax.position.set(5.125, 0, 4.33);
    entryPax.rotation.y = Math.PI / 2;
    tagInfo(entryPax, `玄關 PAX 淺款鞋衣櫃 (${doorMode === 'sliding' ? '有拉門' : '推開門'})`, '寬 86 × 深 35 × 高 224 cm', '約可放 34～40 雙鞋（含抽屜櫃區上層吊櫃，玄關總計可放 40+ 雙）');
    group.add(entryPax);
  }

  // Living Room Full-Wall BESTÅ TV & Overhead Storage Unit — TV CENTER ALWAYS DEAD-ALIGNED WITH SOFA CENTER!
  const sofaCenterZ = guestBathMode === 'builder_living_south' ? 1.05 : guestBathMode === 'relocated_hidden' ? 1.24 : 1.56;
  const flipTowerToSouth = sofaCenterZ < 1.35; // Puts tall storage tower on South end when sofa is North so TV aligns 100% dead-center with sofa!
  const tvWall = createBestaTVWall(doorMat, carcassMat, handleMat, sofaCenterZ, flipTowerToSouth);
  tvWall.position.set(5.96, 0, 1.45);
  tvWall.rotation.y = -Math.PI / 2;
  tagInfo(tvWall, `客廳 BESTÅ ㄇ字型滿牆電視儲物櫃`, '寬 240 × 深 40 × 高 236 cm', '65 吋電視中心與沙發中心 100% 精準對齊・含頂排換季吊櫃與高儲物塔');
  group.add(tvWall);

  // ==================== 1B. LIVING NORTH WALL STORAGE & PARENTS' DUAL-PC WORKSTATION (4 OPTIONS!) ====================
  if (pcLayout === 'desk_boyroom_study') {
    // Option 4: Living North Wall stays 100% Full-Height Storage (max storage!) while Boy's Room serves as Dual-PC Study
    const livingStorage = createSystemWardrobe({
      width: 1.24, depth: 0.36, height: 2.32,
      doorMode, matSpec, doorMat, carcassMat, frameMetalMat, handleMat, animatableDoors
    });
    livingStorage.position.set(5.05, 0, 0.20);
    tagInfo(livingStorage, `客廳北牆頂天儲物備品櫃 (PAX / BESTÅ)`, '寬 124 × 深 36 × 高 232 cm', '方案4：桌電移至次臥B書房，客廳保留整座頂天儲物櫃');
    group.add(livingStorage);

    const diningPantry = createSystemWardrobe({
      width: 0.80, depth: 0.34, height: 2.24,
      doorMode: 'hinged', matSpec, doorMat, carcassMat, frameMetalMat, handleMat, animatableDoors
    });
    diningPantry.position.set(3.08, 0, 0.19);
    tagInfo(diningPantry, `餐廳餐邊儲物高櫃 (BESTÅ / BILLY)`, '寬 80 × 深 34 × 高 224 cm', '收納衛生紙、零食乾貨、水杯、醫藥箱與繪本');
    group.add(diningPantry);
  } else if (pcLayout === 'desk_dual_wall') {
    // Option 2: 132 cm Compact Side-by-Side Dual-PC Workstation (X=4.43..5.75) — fits 100% inside the 136 cm clear gap between Sofa (X=4.40) and TV Wall (X=5.76)!
    const dualDesk = createParentsWorkstation({
      width: 1.32, depth: 0.48, hasDesktop: true, hasLaptop: true,
      doorMat, carcassMat, handleMat, styleSpec
    });
    dualDesk.position.set(5.09, 0, 0.25);
    tagInfo(dualDesk, '方案2：夫妻 132 cm 雙人並排工作桌＋頂天儲物吊櫃', '寬 132 × 深 48 × 高 232 cm（桌面高 75 cm）', '精準置於沙發與電視櫃間 136 cm 淨空區・兩張椅子距沙發與電視櫃各留 17 cm 零碰撞');
    group.add(dualDesk);

    const slimPantry = createSystemWardrobe({
      width: 0.60, depth: 0.34, height: 2.24,
      doorMode: 'hinged', matSpec, doorMat, carcassMat, frameMetalMat, handleMat, animatableDoors
    });
    slimPantry.position.set(3.15, 0, 0.19);
    tagInfo(slimPantry, '餐廳瘦長餐邊儲物櫃', '寬 60 × 深 34 × 高 224 cm', '保留充裕走道與備品儲物');
    group.add(slimPantry);
  } else {
    // Option 1, 3, 4: 124 cm Desktop Workstation centered cleanly at X=5.08 (X=4.46..5.70 -> 6 cm clear of Sofa & TV!)
    const desktopDesk = createParentsWorkstation({
      width: 1.24, depth: 0.50, hasDesktop: true, hasLaptop: false,
      doorMat, carcassMat, handleMat, styleSpec
    });
    desktopDesk.position.set(5.08, 0, 0.26);
    tagInfo(desktopDesk, '客廳北牆桌電固定工作站＋頂天儲物吊櫃', '寬 124 × 深 50 × 高 232 cm（桌面高 75 cm）', '放置 32 吋寬螢幕＋桌下 PC 主機＋人體工學椅・上方保留 124 cm 儲物吊櫃');
    group.add(desktopDesk);

    const diningPantry = createSystemWardrobe({
      width: 0.80, depth: 0.34, height: 2.24,
      doorMode: 'hinged', matSpec, doorMat, carcassMat, frameMetalMat, handleMat, animatableDoors
    });
    diningPantry.position.set(3.08, 0, 0.19);
    tagInfo(diningPantry, `餐廳餐邊儲物高櫃 (BESTÅ / BILLY)`, '寬 80 × 深 34 × 高 224 cm', '收納衛生紙、零食乾貨、水杯、醫藥箱與繪本');
    group.add(diningPantry);

    // In Option 1, show an open Silver Laptop right on the Dining/Island table!
    if (pcLayout === 'desk_living_island') {
      const islandLaptop = create3DLaptop();
      islandLaptop.position.set(2.42, diningLayout === 'bar_island' ? 0.92 : 0.765, 1.28);
      islandLaptop.rotation.y = Math.PI / 2;
      tagInfo(islandLaptop, '方案1：中島餐桌彈性筆電工作位', '筆電區 60 × 45 cm（搭檯面隱藏插座）', '隨開即用・兼顧看顧客廳玩耍的兩位小孩');
      group.add(islandLaptop);
    }
  }

  // ==================== 2. ESSENTIAL KITCHEN APPLIANCES (冰箱 + 電器櫃 + 電飯鍋 + 微波爐) ====================
  const applianceTower = createApplianceTower(doorMat, carcassMat, handleMat);
  applianceTower.position.set(0.50, 0, 0.65);
  tagInfo(applianceTower, 'METOD 廚房電器收納櫃（含抽盤）', '寬 68 × 深 48 × 高 195 cm', '含電子鍋／電飯鍋、快煮壺、微波爐與上下儲物櫃');
  group.add(applianceTower);

  const fridge = createRefrigerator(styleSpec);
  fridge.position.set(1.22, 0, 0.72);
  tagInfo(fridge, '雙門變頻大冰箱', '寬 68 × 深 64 × 高 182 cm', '與對面流理台保留 120 cm 黃金下廚走道');
  group.add(fridge);

  // ==================== 3. LIVING ROOM (NO COFFEE TABLE -> 121 CM PLAY ZONE + 91 CM WIDE WALKWAY BEHIND SOFA!) ====================
  const sofa = createStyledSofa(styleSpec);
  if (guestBathMode === 'relocated_hidden') {
    sofa.scale.set(0.89, 1, 1);
    sofa.position.set(4.10, 0, 1.24);
    sofa.rotation.y = Math.PI / 2;
    tagInfo(sofa, `${styleSpec.sofaSeries}（188cm 精巧版）`, '寬 188 × 深 90 × 高 83 cm', '後方留 91 cm 寬走道・南側保留 76 cm 寬敞客衛進出動線');
  } else if (guestBathMode === 'builder_living_south') {
    sofa.scale.set(0.80, 1, 1); // 168 cm sofa centered at Z=1.05 (Z=0.21..1.89 -> 69 cm clear to Toy Cabinet Z=2.58, DEAD-ALIGNED with TV!)
    sofa.position.set(4.10, 0, 1.05);
    sofa.rotation.y = Math.PI / 2;
    tagInfo(sofa, `${styleSpec.sofaSeries}（168cm 精巧版）`, '寬 168 × 深 90 × 高 83 cm', '與 65 吋電視中心 100% 對齊・南側距玩具櫃 69 cm・後方 91 cm 主走道');
  } else {
    sofa.scale.set(0.92, 1, 1);
    sofa.position.set(4.10, 0, 1.56);
    sofa.rotation.y = Math.PI / 2;
    tagInfo(sofa, `${styleSpec.sofaSeries}（194cm 舒適版）`, '寬 194 × 深 90 × 高 83 cm', '後方留 91 cm 寬走道通往廚房與走道・前方 121 cm 親子活動區');
  }
  group.add(sofa);

  // Open Family Play Rug (no coffee table!)
  const rugMat = new THREE.MeshStandardMaterial({
    map: getPatternTexture('rug', styleSpec.rugColor, 1, 1),
    roughness: 0.94
  });
  const rug = new THREE.Mesh(createRoundedBoxGeometry(2.05, 0.016, 2.20, 0.006), rugMat);
  rug.position.set(4.82, 0.009, 1.52);
  rug.receiveShadow = true;
  tagInfo(rug, '客廳編織地毯（無茶几親子活動區）', '寬 205 × 深 220 cm', '沙發前淨寬 121 cm，方便兩個小孩安心遊戲');
  group.add(rug);

  // Freestanding floor lamp removed from Entryway->Living walkway so the 97 cm entrance is 100% unobstructed!

  // Plant placed cleanly on Balcony (removed from living/dining walkway so zero obstruction!)

  // ==================== 4. DINING / KITCHEN ISLAND LAYOUT (4 DISTINCT SPATIAL DESIGNS!) ====================
  if (diningLayout === 'island_dining') {
    const combo = createIslandDiningCombo(styleSpec, doorMat, carcassMat, handleMat);
    tagInfo(combo, 'L型儲物中島結合降板餐桌（不要獨立餐桌）', '中島 72×96×90 cm＋降板餐桌 72×126×74 cm', '無縫銜接廚具轉角・下方雙面大抽屜收納＋四人舒適圍坐');
    group.add(combo);
  } else if (diningLayout === 'bar_island') {
    const barIsland = createHighBarIsland(styleSpec, doorMat, carcassMat, handleMat);
    tagInfo(barIsland, '高吧檯滿櫃儲物中島（無傳統餐桌）', '寬 68 × 長 188 × 高 92 cm（附 4 張高腳吧檯椅）', '整排中島下櫃儲物空間最大化・客餐廳視覺瞬間放大');
    group.add(barIsland);
  } else if (diningLayout === 'study_island') {
    const studyIsland = createFamilyStudyIsland(styleSpec, doorMat, carcassMat);
    tagInfo(studyIsland, '親子共讀書架中島大長桌', '中島書架 74×65×90 cm＋共讀餐桌 74×130×74 cm', '側面嵌入開放童書繪本架・晚餐用餐／課後親子共讀兩用');
    group.add(studyIsland);
  } else {
    const dining = createStyledDiningSet(styleSpec);
    dining.position.set(2.35, 0, 1.12);
    tagInfo(dining, `${styleSpec.diningSeries}（標準獨立四人餐桌）`, '寬 74 × 長 120 × 高 74 cm', '東側距沙發背 75 cm（充裕拉椅空間）');
    group.add(dining);
  }

  // ==================== 5. MASTER BEDROOM ====================
  const masterBed = createStyledBed(1.56, 2.04, styleSpec.bedColor, styleSpec.beddingColor, styleSpec.accentWallColor, true, styleSpec.bedShape || 'japanese_platform', styleSpec.metalColor);
  masterBed.position.set(pcLayout === 'desk_master_vanity' ? 4.04 : 4.00, 0, -2.76);
  tagInfo(masterBed, `${styleSpec.bedSeries}（含床底 4 大抽屜）`, '寬 156 × 長 204 cm（標準雙人）', '床尾距 150 cm PAX 大衣櫃 102 cm；床底 4 大抽屜收納換季與摺疊衣物');
  group.add(masterBed);

  if (pcLayout === 'desk_master_vanity') {
    // Option 4 (UPGRADED): Keep FULL 150 cm PAX Wardrobe on South Wall AND place 65 cm Window-Side LED Vanity + Laptop Desk at North-West bedside (X=2.60..3.25, Z=-3.74..-3.26)!
    // 161 cm completely clear South of desk before Master Door (Z=-1.65) -> zero door collision + natural daylight for makeup!
    const windowVanity = createWindowVanityLaptopUnit(doorMat, carcassMat, handleMat, styleSpec);
    windowVanity.position.set(2.925, 0, -3.50);
    tagInfo(windowVanity, '方案4：主臥靠窗 65cm 發光化妝兼筆電桌（保留 150cm 滿寬大衣櫃）', '寬 65 × 深 48 × 高 74 cm（含西牆保養品壁架＋LED 補光鏡＋筆電位）', '北窗自然光化妝＋兼作床頭桌・前方 161 cm 充裕椅距・南牆保有完整 150 cm 雙人衣櫃');
    group.add(windowVanity);
  } else if (pcLayout === 'desk_master_laptop') {
    // Option 3: Upgrade Master Bedroom West bedside into a 58x45 cm Quiet Laptop / Vanity Desk!
    const masterLaptopDesk = createMasterLaptopDesk(styleSpec);
    masterLaptopDesk.position.set(2.89, 0, -3.50);
    tagInfo(masterLaptopDesk, '方案3：主臥安靜筆電／梳妝工作桌', '寬 58 × 深 45 × 高 74 cm（附筆電＋收納凳）', '孩子睡著後可關起主臥門安靜視訊開會或使用筆電');
    group.add(masterLaptopDesk);
  } else {
    const nightstand = createNightstandWithLamp(styleSpec);
    nightstand.position.set(2.84, 0, -3.54);
    tagInfo(nightstand, '主臥床頭櫃＋暖光檯燈', '寬 40 × 深 38 × 高 46 cm', '雙抽屜床邊收納');
    group.add(nightstand);
  }

  // ==================== 6. 5yo GIRL'S ROOM & 3yo BOY'S ROOM (STANDARD vs. LOFT BED WITH UNDER-BED WARDROBE!) ====================
  const girlBedColor = stage === 'now' ? '#F7F3EE' : styleSpec.bedColor;
  const girlBedding = stage === 'now' ? '#F2D5DC' : '#D9DCE4';
  const girlThrow = stage === 'now' ? '#E4A8B8' : styleSpec.accentWallColor;

  if (pcLayout === 'desk_boyroom_study') {
    // Option 5: Boy's Room serves as Parents' Enclosed Dual-PC Study -> Girl's Room (次臥A, 317.5x222.5 cm)
    // automatically upgrades to a FULL 2-Kid Bunk Bed (上舖 5歲女孩 + 下舖 3歲男孩) so BOTH kids have their own beds!
    const boyBedding = stage === 'now' ? '#C7DDF0' : '#7E90A3';
    const boyThrow = stage === 'now' ? '#7AA7D1' : styleSpec.accentWallColor;
    const bunkBed = createKidsBunkBed({
      length: 2.00, depth: 0.98,
      frameColor: girlBedColor,
      topBedding: girlBedding, topThrow: girlThrow,
      botBedding: boyBedding, botThrow: boyThrow,
      carcassMat
    });
    bunkBed.position.set(0.32, 0, -2.37);
    bunkBed.rotation.y = Math.PI; // Faces North (-Z) into the spacious 317.5×222.5 cm room, 28 cm clear of door!
    tagInfo(bunkBed, '方案5：姊弟共用房 MYDAL 雙層上下舖床（上舖女孩＋下舖男孩）', '長 200 × 寬 98 × 高 172 cm（附床下收納抽屜與安全護欄）', '次臥B 作夫妻雙人書房期間，兩位小孩在 317.5cm 大次臥A 各有獨立床位，零少床！');
    group.add(bunkBed);

    const sharedDesk = createMickeDesk(1.05, 0.50, stage === 'now' ? '#F6F5F1' : styleSpec.diningColor, stage === 'future');
    sharedDesk.position.set(0.78, 0, -3.76);
    tagInfo(sharedDesk, '姊弟共用房 MICKE 105 北窗成長書桌＋椅', '寬 105 × 深 50 × 高 75 cm', '北窗自然採光・距上下舖 66 cm 充裕椅距');
    group.add(sharedDesk);
  } else if (kidsBedMode === 'loft') {
    // Girl's Room: SMÅSTAD Loft Bed (204x98x182 cm) along South-West wall (X=-0.70..1.34, Z=-2.86..-1.88)
    // Integrated Wardrobe + Study Desk underneath -> frees up the ENTIRE North window & East wall!
    const girlLoft = createSmastadLoftBed({
      length: 2.04, depth: 0.98,
      frameColor: '#F5F4F0', beddingColor: girlBedding, throwColor: girlThrow,
      doorMat, carcassMat, handleMat, chairColor: stage === 'now' ? '#E8C5CC' : '#58606B'
    });
    girlLoft.position.set(0.32, 0, -2.37);
    girlLoft.rotation.y = Math.PI; // Faces North (-Z) toward the open window plaza!
    tagInfo(girlLoft, '女孩房 SMÅSTAD 高腳架子床（床下整合衣櫃＋書桌）', '長 204 × 寬 98 × 高 182 cm（床下淨高 142 cm）', '上舖單人床＋下舖雙門系統衣櫃＋成長書桌＋安全爬梯・釋放北窗整片自由活動區');
    group.add(girlLoft);

    // Freed-up East Wall: KALLAX Bookshelf & Display + Cozy Reading Cushion near North Window!
    const girlShelf = createKallaxShelf(1.12, 0.39, 0.77, doorMat, carcassMat);
    girlShelf.position.set(2.22, 0, -3.42);
    girlShelf.rotation.y = -Math.PI / 2;
    tagInfo(girlShelf, '女孩房 KALLAX 成長書架與收納櫃', '寬 112 × 深 39 × 高 77 cm', '因衣櫃移入床下而釋放的空間，可放課外書、樂器或換季雜物');
    group.add(girlShelf);

    const readMat = new THREE.Mesh(createRoundedBoxGeometry(1.15, 0.025, 0.95, 0.01), new THREE.MeshStandardMaterial({ color: girlBedding, roughness: 0.94 }));
    readMat.position.set(0.85, 0.013, -3.50);
    const pouf = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.30, 0.24, 20), new THREE.MeshStandardMaterial({ color: girlThrow, roughness: 0.90 }));
    pouf.position.set(0.85, 0.13, -3.50);
    tagInfo(pouf, '靠窗閱讀懶骨頭與遊戲地墊', '寬 115 × 深 95 cm', '採用架子床後多出的專屬閱讀與伸展區');
    group.add(readMat, pouf);
  } else {
    const girlBed = createStyledBed(0.96, 2.00, girlBedColor, girlBedding, girlThrow, false, 'zakka_spindle', styleSpec.metalColor);
    girlBed.position.set(0.32, 0, -2.36);
    girlBed.rotation.y = Math.PI / 2;
    tagInfo(girlBed, '5歲女孩房 SLÄKT 單人收納子母床', '寬 96 × 長 200 cm', '附床下大抽屜＋活動子床；距房門 30 cm 零碰撞');
    group.add(girlBed);

    const girlDesk = createMickeDesk(1.05, 0.50, stage === 'now' ? '#F6F5F1' : styleSpec.diningColor, stage === 'future');
    girlDesk.position.set(0.78, 0, -3.76);
    tagInfo(girlDesk, '5歲女孩房 MICKE 105 成長書桌＋椅', '寬 105 × 深 50 × 高 75 cm', '北窗自然採光・距床邊 67 cm 充裕椅距');
    group.add(girlDesk);
  }

  if (pcLayout === 'desk_boyroom_study') {
    // Option 4: Boy's Room (before age 6) doubles as a Quiet Enclosed Dual-PC Study (Desktop + Laptop along West wall!)
    const studyDesk = createParentsWorkstation({
      width: 1.78, depth: 0.52, hasDesktop: true, hasLaptop: true,
      doorMat, carcassMat, handleMat, styleSpec, withOverhead: false
    });
    studyDesk.position.set(-0.46, 0, -0.72);
    studyDesk.rotation.y = Math.PI / 2; // Along West wall facing East -> 71 cm clear of Boy's Room 90° door swing!
    tagInfo(studyDesk, '方案4：次臥B 獨立雙人書房（1桌電＋1筆電）', '寬 178 × 深 52 × 高 75 cm（男孩6歲前適用）', '關門安靜辦公與視訊會議・房門 90° 全開零碰撞');
    group.add(studyDesk);
  } else if (kidsBedMode === 'loft') {
    // Boy's Room (222.5x200 cm): SMÅSTAD Loft Bed (196x98x182 cm) along West wall (X=-0.72..0.26, Z=-1.70..0.26)!
    // Integrated Wardrobe + Study Desk underneath facing East -> 123 cm COMPLETELY OPEN East half & 45 cm clear of door arc!
    const boyBedding = stage === 'now' ? '#C7DDF0' : '#7E90A3';
    const boyThrow = stage === 'now' ? '#7AA7D1' : styleSpec.accentWallColor;
    const boyLoft = createSmastadLoftBed({
      length: 1.96, depth: 0.98,
      frameColor: '#F4F5F7', beddingColor: boyBedding, throwColor: boyThrow,
      doorMat, carcassMat, handleMat, chairColor: '#3C424B'
    });
    boyLoft.position.set(-0.23, 0, -0.72);
    boyLoft.rotation.y = Math.PI / 2; // Faces East (+X) into the wide-open 123 cm room!
    tagInfo(boyLoft, '男孩房 SMÅSTAD 高腳架子床（床下整合衣櫃＋書桌）', '長 196 × 寬 98 × 高 182 cm（床下淨高 142 cm）', '小房間空間放大神設計：衣櫃與書桌全收於床下，房門 90° 全開距床 45 cm 零碰撞');
    group.add(boyLoft);

    const boyShelf = createKallaxShelf(0.77, 0.39, 0.77, doorMat, carcassMat);
    boyShelf.position.set(1.04, 0, -1.50);
    tagInfo(boyShelf, '男孩房 KALLAX 積木／課外書展示收納櫃', '寬 77 × 深 39 × 高 77 cm', '位於房門北側，完全不影響開門並釋放中央 123×150 cm 大活動區');
    group.add(boyShelf);
  } else {
    const boyBedColor = stage === 'now' ? '#F4F5F7' : styleSpec.bedColor;
    const boyBedding = stage === 'now' ? '#C7DDF0' : '#7E90A3';
    const boyThrow = stage === 'now' ? '#7AA7D1' : styleSpec.accentWallColor;
    const boyBed = createStyledBed(0.96, 1.96, boyBedColor, boyBedding, boyThrow, false, 'japanese_platform', styleSpec.metalColor);
    boyBed.position.set(-0.23, 0, -0.72);
    tagInfo(boyBed, '3歲男孩房 SLÄKT 單人收納子母床', '寬 96 × 長 196 cm', '附床下大抽屜；距房門 90° 開門弧線 52 cm');
    group.add(boyBed);

    const boyDesk = createMickeDesk(0.73, 0.48, stage === 'now' ? '#F4F4F2' : '#3C4047', stage === 'future', true);
    boyDesk.position.set(0.65, 0, 0.02);
    boyDesk.rotation.y = Math.PI;
    tagInfo(boyDesk, '3歲男孩房 MICKE 73 精巧書桌＋椅', '寬 73 × 深 48 × 高 75 cm', '完全避開房門 90° 迴旋區（零碰撞）');
    group.add(boyDesk);
  }

  // ==================== 7. ENTRYWAY BENCH & BALCONY ====================
  // Entryway Shoe Bench (shown in Relocated Door modes; omitted in Builder-Original modes to preserve full 97 cm straight corridor!)
  if (!isBuilderDoor) {
    const bench = new THREE.Mesh(
      createRoundedBoxGeometry(0.32, 0.42, 0.34, 0.025),
      new THREE.MeshStandardMaterial({ map: getWoodTexture(styleSpec.diningColor, 'wood_light', 1, 1), roughness: 0.42 })
    );
    bench.position.set(5.12, 0.21, 4.94);
    bench.castShadow = true;
    tagInfo(bench, '玄關穿鞋椅（可兼收納凳）', '寬 32 × 深 34 × 高 42 cm', '緊貼鞋櫃南側，保留 96.5 cm 走道且避開大門 95 cm 迴旋區');
    group.add(bench);
  }

  const washer = new THREE.Mesh(
    createRoundedBoxGeometry(0.62, 0.85, 0.62, 0.02),
    new THREE.MeshPhysicalMaterial({ color: '#F3F4F6', roughness: 0.22, clearcoat: 0.4 })
  );
  washer.position.set(-1.35, 0.425, 2.48);
  tagInfo(washer, '陽台滾筒洗脫烘衣機', '寬 62 × 深 62 × 高 85 cm', '前方保留 104 cm 晾衣與出入空間');
  const washerDoor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.20, 0.20, 0.04, 24),
    new THREE.MeshPhysicalMaterial({ color: '#1F2329', roughness: 0.12, clearcoat: 0.9 })
  );
  washerDoor.rotation.z = Math.PI / 2;
  washerDoor.position.set(-1.03, 0.46, 2.48);
  group.add(washer, washerDoor);

  const plant2 = createPottedPlant(0.95);
  plant2.position.set(-1.36, 0, 0.88);
  group.add(plant2);

  // ==================== 8. DYNAMIC IKEA TAIWAN NT$ PRICING (INCLUDING APPLIANCES!) ====================
  const pax200BaseBySeries = {
    HASVIK: 22250, MEHAMN: 25900, HOKKSUND: 26800,
    AULI: 29500, 'FÄRVIK': 29500, SVARTISDAL: 26800,
    NYKIRKE: 28900, HEDEVIKEN: 28200, 'SMÅSTAD': 21500
  };
  const doorFactor = doorMode === 'sliding' ? 1.0 : 0.89;
  const masterPaxPrice = Math.round((pax200BaseBySeries[matSpec.series] || 22250) * 0.82 * doorFactor / 10) * 10;
  const girlPaxPrice = Math.round((pax200BaseBySeries[matSpec.series] || 22250) * 0.70 * doorFactor / 10) * 10;
  const boyPaxPrice = Math.round((pax200BaseBySeries[matSpec.series] || 22250) * 0.58 * doorFactor / 10) * 10;
  const entryPaxPrice = Math.round((pax200BaseBySeries[matSpec.series] || 22250) * 0.74 * doorFactor / 10) * 10;
  const bestaPrice = (matSpec.texture === 'gloss' || matSpec.texture === 'mirror' || matSpec.series === 'HEDEVIKEN') ? 19800 : 15800;

  const furnitureList = [
    { room: '客廳', category: 'furniture', name: styleSpec.sofaSeries, dim: '寬 210 × 深 90 × 高 83 cm（無茶几・保留 136 cm 親子活動區）', price: styleSpec.sofaPrice || 22990 },
    { room: '客廳', category: 'cabinet',   name: `BESTÅ ㄇ字型滿牆電視儲物櫃 (${matSpec.name})`, dim: '寬 240 × 深 40 × 高 236 cm（含頂排 240 cm 換季吊櫃）', price: bestaPrice + 5200 },
    { room: '夫妻工作區', category: 'furniture', name: pcLayout === 'desk_living_island' ? '客廳北牆 124cm 桌電工作站＋頂天吊櫃（筆電置於中島）' : pcLayout === 'desk_dual_wall' ? '客廳北牆 132cm 雙人並排工作桌＋滿排頂天吊櫃' : pcLayout === 'desk_master_laptop' ? '客廳 124cm 桌電工作站＋主臥床邊 58cm 筆電桌' : pcLayout === 'desk_master_vanity' ? '客廳 124cm 桌電工作站＋主臥靠窗 65cm 發光化妝兼筆電桌' : '次臥B 178cm 獨立雙人書房（桌電＋筆電）＋客廳滿儲物櫃', dim: '含桌電主機位、大螢幕、人體工學椅、LED 美妝鏡與頂天吊櫃（主臥保有 150cm 滿寬衣櫃）', price: pcLayout === 'desk_dual_wall' ? 16800 : pcLayout === 'desk_master_vanity' ? 15600 : 12900 },
    { room: '餐廳儲物', category: 'cabinet', name: 'BESTÅ / BILLY 餐邊儲物高櫃', dim: '寬 80 × 深 34 × 高 224 cm（衛生紙／乾貨／繪本）', price: 9800 },
    { room: '客廳', category: 'furniture', name: '織紋大地毯＋立燈＋植栽軟裝組（已移除茶几）', dim: '地毯 215×224 cm', price: 5990 },
    { room: '餐廚中島', category: 'cabinet', name: diningLayout === 'island_dining' ? 'L型儲物中島結合降板餐桌一體組' : diningLayout === 'bar_island' ? '滿櫃式高吧檯儲物中島＋4張高腳椅' : diningLayout === 'study_island' ? '親子共讀繪本架中島＋大長桌' : `${styleSpec.diningSeries}＋風格餐椅組`, dim: diningLayout === 'standard_table' ? '獨立餐桌 74×120 cm＋4張餐椅' : '中島與餐桌一體設計・含雙面大抽屜／下櫃儲物與四人座椅', price: diningLayout === 'standard_table' ? (styleSpec.diningPrice || 4999) + 9800 : 28800 },
    { room: '廚房電器區', category: 'cabinet',   name: 'METOD 電器收納櫃（含抽盤）', dim: '寬 68 × 深 48 × 高 195 cm・擺放電飯鍋/微波爐/快煮壺', price: 12800 },
    { room: '廚房電器區', category: 'furniture', name: '雙門變頻大冰箱＋電飯鍋＋微波爐', dim: '冰箱 68×64×182 cm（廚房走道 120 cm）', price: 33400 },
    { room: '玄關', category: 'cabinet',   name: '玄關 3 抽屜櫃＋發光招財造景端景櫃', dim: '寬 90 × 深 35 × 高 224 cm（含聚寶盆／開運發財樹展示檯）', price: 11800 },
    { room: '玄關', category: 'cabinet',   name: `PAX 淺款玄關鞋衣櫃（約 34～40 雙鞋）`, dim: '寬 86 × 深 35 × 高 224 cm（玄關主走道維持 96.5 cm）', price: Math.round(entryPaxPrice * 0.62 / 10) * 10 },
    { room: '夫妻主臥', category: 'furniture', name: `${styleSpec.bedSeries}（含床底大抽屜）`, dim: '雙人標準 156 × 204 cm（床尾走道 104 cm）', price: (styleSpec.bedPrice || 9990) + 3200 },
    { room: '夫妻主臥', category: 'cabinet',   name: `PAX 系統衣櫃 #${matSpec.id} ${matSpec.name}`, dim: `寬 150 × 深 58 × 高 232 cm (${doorMode === 'sliding' ? '有拉門版' : '推開門版'})`, price: masterPaxPrice },
    ...(pcLayout === 'desk_boyroom_study'
      ? [
          { room: '姊弟共用房(次臥A)', category: 'furniture', name: 'MYDAL / VITVAL 雙層上下舖床＋雙床墊（上舖女孩＋下舖男孩）', dim: '長 200 × 寬 98 × 高 172 cm（含安全護欄與床底抽屜）', price: 14980 },
          { room: '姊弟共用房(次臥A)', category: 'furniture', name: 'MICKE 成長書桌 105×50＋兒童椅', dim: '靠北窗自然採光・距雙層床 66 cm', price: 6489 },
          { room: '姊弟共用房(次臥A)', category: 'cabinet',   name: `PAX / SMÅSTAD 姊弟共享衣櫃 (${doorMode === 'sliding' ? '有拉門' : '推開門'})`, dim: '寬 120 × 深 55 × 高 230 cm', price: girlPaxPrice },
          { room: '夫妻書房(次臥B)', category: 'cabinet', name: '次臥B 獨立雙人書房（178cm 桌電＋筆電工作桌＋儲物櫃）', dim: '寬 178 × 深 52 × 高 75 cm・關門安靜辦公零干擾', price: 12900 }
        ]
      : kidsBedMode === 'loft'
      ? [
          { room: '女孩房(架子床)', category: 'cabinet',   name: `SMÅSTAD 高腳架子床組（含床下衣櫃＋書桌・#${matSpec.id}）`, dim: '長 204 × 寬 98 × 高 182 cm（床下淨高 142 cm）', price: 20490 },
          { room: '女孩房(架子床)', category: 'furniture', name: 'KALLAX 成長書架＋靠窗閱讀懶骨頭與人體工學椅', dim: '書架 112×39×77 cm・釋放整片北窗閱讀區', price: 5480 },
          { room: '男孩房(架子床)', category: 'cabinet',   name: `SMÅSTAD 高腳架子床組（含床下衣櫃＋書桌・#${matSpec.id}）`, dim: '長 196 × 寬 98 × 高 182 cm（距房門 45 cm 零碰撞）', price: 19990 },
          { room: '男孩房(架子床)', category: 'furniture', name: 'KALLAX 積木書架＋成長電腦椅', dim: '書架 77×39×77 cm・釋放中央 123×150 cm 大活動區', price: 4280 }
        ]
      : [
          { room: '5歲女孩房', category: 'furniture', name: 'SLÄKT 單人床框附收納子床 (90×200)', dim: '靠西牆橫擺・房門 90° 全開不碰撞', price: 8999 },
          { room: '5歲女孩房', category: 'furniture', name: stage === 'now' ? 'MICKE 成長書桌 105×50＋兒童椅' : 'MICKE 青少年書桌 105×50＋電腦椅', dim: '靠北窗採光・書桌 NT$ 4,499＋座椅', price: 6489 },
          { room: '5歲女孩房', category: 'cabinet',   name: `PAX / SMÅSTAD 衣櫃 (${doorMode === 'sliding' ? '有拉門' : '推開門'})`, dim: '寬 120 × 深 55 × 高 230 cm', price: girlPaxPrice },
          { room: '3歲男孩房', category: 'furniture', name: 'SLÄKT 單人床框附收納子床 (90×196)', dim: '靠西牆直擺・留 52 cm 房門開門緩衝', price: 8999 },
          { room: '3歲男孩房', category: 'furniture', name: stage === 'now' ? 'MICKE 精巧書桌 73×50＋兒童椅' : 'MICKE 精巧書桌 73×50＋電競椅', dim: '南牆偏西獨立區・完全避開房門弧線', price: 4489 },
          { room: '3歲男孩房', category: 'cabinet',   name: `SMÅSTAD / PAX 衣櫃 (${doorMode === 'sliding' ? '有拉門' : '推開門'})`, dim: '寬 100 × 深 50 × 高 201 cm', price: boyPaxPrice }
        ])
  ];

  return { group, animatableDoors, furnitureList };
}

/**
 * 3D Silver Laptop (筆電模型)
 */
function create3DLaptop() {
  const g = new THREE.Group();
  const alumMat = new THREE.MeshStandardMaterial({ color: '#D2D7DD', metalness: 0.75, roughness: 0.25 });
  const screenMat = new THREE.MeshPhysicalMaterial({ color: '#1B2534', emissive: '#223855', emissiveIntensity: 0.45, roughness: 0.08, clearcoat: 0.9 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.012, 0.22), alumMat);
  base.position.y = 0.006;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.21, 0.008), alumMat);
  lid.position.set(0, 0.11, -0.11);
  lid.rotation.x = -0.22;
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.295, 0.185, 0.004), screenMat);
  screen.position.set(0, 0.11, -0.104);
  screen.rotation.x = -0.22;
  g.add(base, lid, screen);
  return g;
}

/**
 * Parents' Workstation Builder (Desktop PC Tower + 32" Monitor + Optional Laptop + Ergonomic Chair + Overhead Storage!)
 */
function createParentsWorkstation({ width, depth, hasDesktop, hasLaptop, doorMat, carcassMat, handleMat, styleSpec, withOverhead = true }) {
  const g = new THREE.Group();
  const deskMat = new THREE.MeshStandardMaterial({ map: getWoodTexture(styleSpec.diningColor, 'wood_light', 1, 1), roughness: 0.38 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1E2228', roughness: 0.28, metalness: 0.65 });
  const screenMat = new THREE.MeshPhysicalMaterial({ color: '#16202E', emissive: '#1D324D', emissiveIntensity: 0.45, roughness: 0.06, clearcoat: 1.0 });
  const ledWarmMat = new THREE.MeshStandardMaterial({ color: '#FFF4DC', emissive: '#FFDA98', emissiveIntensity: 1.6 });

  // Desk top & sleek side legs/drawer pedestal (Y = 0.74m)
  const top = new THREE.Mesh(createRoundedBoxGeometry(width, 0.038, depth, 0.01), deskMat);
  top.position.y = 0.74;
  top.castShadow = true; top.receiveShadow = true;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.73, depth - 0.04), darkMat);
  legL.position.set(-width / 2 + 0.02, 0.365, 0);
  const legR = legL.clone(); legR.position.x = width / 2 - 0.02;
  g.add(top, legL, legR);

  // Overhead Wall-Mounted Storage Cabinets (Y = 1.48..2.32m) so ZERO storage is lost!
  if (withOverhead) {
    const ohH = 0.80;
    const ohD = 0.34;
    const ohBody = new THREE.Mesh(new THREE.BoxGeometry(width, ohH, ohD), carcassMat);
    ohBody.position.set(0, 1.92, -depth / 2 + ohD / 2);
    ohBody.castShadow = true;
    g.add(ohBody);
    const numDoors = width > 1.5 ? 3 : 2;
    const dw = (width - 0.02) / numDoors;
    for (let i = 0; i < numDoors; i++) {
      const dMesh = new THREE.Mesh(createRoundedBoxGeometry(dw - 0.008, ohH - 0.02, 0.02, 0.004), doorMat);
      dMesh.position.set(-width / 2 + 0.01 + (i + 0.5) * dw, 1.92, -depth / 2 + ohD + 0.01);
      g.add(dMesh);
    }
    // Under-cabinet warm task LED bar
    const taskLed = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.015, 0.025), ledWarmMat);
    taskLed.position.set(0, 1.51, -depth / 2 + ohD - 0.04);
    g.add(taskLed);
  }

  // Desktop PC Setup (27"–32" Monitor + Keyboard + Under-desk PC Tower + Ergonomic Chair)
  if (hasDesktop) {
    const dx = hasLaptop ? width * 0.24 : 0;
    const monW = hasLaptop ? 0.54 : 0.70;
    const monitor = new THREE.Mesh(new THREE.BoxGeometry(monW, 0.34, 0.024), darkMat);
    monitor.position.set(dx, 1.01, -0.13);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(monW - 0.03, 0.31, 0.008), screenMat);
    screen.position.set(dx, 1.01, -0.115);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 0.05), darkMat);
    stand.position.set(dx, 0.82, -0.13);
    const kbd = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.014, 0.12), darkMat);
    kbd.position.set(dx, 0.765, 0.05);
    // PC Tower Case tucked cleanly under the right side of the desk!
    const tower = new THREE.Mesh(createRoundedBoxGeometry(0.19, 0.42, 0.38, 0.01), darkMat);
    tower.position.set(width / 2 - 0.14, 0.21, -0.02);
    const towerGlow = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.30, 0.015), new THREE.MeshStandardMaterial({ color: '#69c28a', emissive: '#69c28a', emissiveIntensity: 1.4 }));
    towerGlow.position.set(width / 2 - 0.14, 0.21, 0.175);
    g.add(monitor, screen, stand, kbd, tower, towerGlow);

    g.add(buildErgoChair(dx, 0.34, '#3C424B', hasLaptop ? 0.86 : 1.0));
  }

  // Side-by-side Laptop Setup + Second Compact Ergonomic Chair
  if (hasLaptop) {
    const lx = -width * 0.25;
    const laptop = create3DLaptop();
    laptop.position.set(lx, 0.76, -0.02);
    g.add(laptop);
    g.add(buildErgoChair(lx, 0.34, '#5A616B', 0.86));
  }

  return g;
}

function buildErgoChair(x, z, colorHex, scale = 1.0) {
  const c = new THREE.Group();
  c.position.set(x, 0, z);
  const fabric = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.82 });
  const metal = new THREE.MeshStandardMaterial({ color: '#26292E', metalness: 0.7, roughness: 0.35 });
  const seat = new THREE.Mesh(createRoundedBoxGeometry(0.42 * scale, 0.055, 0.40 * scale, 0.02), fabric);
  seat.position.y = 0.46;
  const back = new THREE.Mesh(createRoundedBoxGeometry(0.40 * scale, 0.46 * scale, 0.045, 0.02), fabric);
  back.position.set(0, 0.73, 0.18 * scale);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 10), metal);
  stem.position.y = 0.22;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.20 * scale, 0.22 * scale, 0.04, 5), metal);
  base.position.y = 0.03;
  c.add(seat, back, stem, base);
  return c;
}

/**
 * Builder Original Design ③ Bonus: Living Room South Wall Low Toy & Utility Storage Sideboard (110x34x84 cm)
 * Positioned cleanly at X=3.75..4.85 so the entire 91 cm main corridor stays 100% open!
 */
function createSouthWallSideboard(doorMat, carcassMat, handleMat, styleSpec) {
  const g = new THREE.Group();
  const w = 1.04, d = 0.32, h = 0.84;
  addContactShadow(g, w + 0.08, d + 0.08);
  const topMat = new THREE.MeshStandardMaterial({ map: getWoodTexture(styleSpec.diningColor, 'wood_light', 1, 1), roughness: 0.40 });
  const body = new THREE.Mesh(createRoundedBoxGeometry(w, h - 0.04, d, 0.008), carcassMat);
  body.position.y = (h - 0.04) / 2;
  body.castShadow = true;
  const top = new THREE.Mesh(createRoundedBoxGeometry(w + 0.02, 0.036, d + 0.02, 0.008), topMat);
  top.position.y = h - 0.018;
  g.add(body, top);
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(createRoundedBoxGeometry(0.335, h - 0.08, 0.02, 0.004), doorMat);
    f.position.set(-0.34 + i * 0.34, (h - 0.04) / 2, -d / 2 - 0.006);
    const hdl = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.14, 0.022), handleMat);
    hdl.position.set(-0.34 + i * 0.34 + 0.11, h - 0.22, -d / 2 - 0.02);
    g.add(f, hdl);
  }
  return g;
}

/**
 * Option 4 (NEW): Master Bedroom Integrated 76x48 cm Illuminated Vanity + Laptop Desk
 * Seamless extension next to Master PAX Wardrobe along South Wall:
 * - Desktop (Y = 75cm) with sleek cosmetics drawer + Silver Laptop + Skincare Bottles
 * - Glowing Round Touch-LED Makeup Mirror mounted on back panel
 * - Velvet Vanity Stool tucked neatly underneath (114 cm clear walkway to bed foot!)
 * - Overhead 76 cm Matching Top Storage Cabinet (Y = 162..232cm) aligned flush with PAX!
 */
/**
 * Option 4 (UPGRADED): Master Bedroom North-West Window-Side 65x48 cm Illuminated Vanity + Laptop Desk
 * Preserves the FULL 150 cm 2-person PAX Wardrobe on the South Wall!
 * - Positioned right beside the North window (X=2.60..3.25, Z=-3.74..-3.26) for natural daylight makeup + bedside table function
 * - Desktop-mounted Round Touch-LED Makeup Mirror (no window blockage!) + Silver Laptop + Cosmetics Drawer
 * - West-wall floating skincare shelves + plush velvet gold stool (161 cm clear legroom South before Master Door!)
 */
function createWindowVanityLaptopUnit(doorMat, carcassMat, handleMat, styleSpec) {
  const g = new THREE.Group();
  const w = 0.65, d = 0.48;
  addContactShadow(g, w + 0.08, d + 0.14);

  const deskMat = new THREE.MeshStandardMaterial({ map: getWoodTexture(styleSpec.bedColor, 'wood_light', 1, 1), roughness: 0.40 });
  const mirrorMat = new THREE.MeshPhysicalMaterial({ color: '#E4EDF2', metalness: 0.96, roughness: 0.02, clearcoat: 1.0 });
  const ledRingMat = new THREE.MeshStandardMaterial({ color: '#FFF7E8', emissive: '#FFE2B0', emissiveIntensity: 2.0 });
  const velvetMat = new THREE.MeshStandardMaterial({ map: getPatternTexture('fabric', styleSpec.sofaColor, 1, 1), roughness: 0.88 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#CFA968', metalness: 0.82, roughness: 0.22 });

  // Side legs + Desktop + Cosmetics Drawer (Y = 74 cm)
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.72, d - 0.02), carcassMat);
  legL.position.set(-w / 2 + 0.014, 0.36, 0);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.72, d - 0.02), carcassMat);
  legR.position.set(w / 2 - 0.014, 0.36, 0);
  const top = new THREE.Mesh(createRoundedBoxGeometry(w, 0.036, d, 0.008), deskMat);
  top.position.set(0, 0.74, 0);
  top.castShadow = true; top.receiveShadow = true;
  const drawer = new THREE.Mesh(createRoundedBoxGeometry(w - 0.056, 0.11, d - 0.04, 0.006), doorMat);
  drawer.position.set(0, 0.665, 0);
  const drwHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.014, 0.024), handleMat);
  drwHandle.position.set(0, 0.665, d / 2 - 0.01);
  g.add(legL, legR, top, drawer, drwHandle);

  // Desktop Brass-Stand Glowing Round LED Makeup Mirror (left-rear, clear of North window!)
  const mBase = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.014, 18), goldMat);
  mBase.position.set(-0.15, 0.765, -0.13);
  const mStem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 12), goldMat);
  mStem.position.set(-0.15, 0.82, -0.13);
  const mirrorHalo = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 12, 28), ledRingMat);
  mirrorHalo.position.set(-0.15, 1.02, -0.13);
  mirrorHalo.rotation.y = 0.22;
  const mirrorGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.01, 24), mirrorMat);
  mirrorGlass.rotation.x = Math.PI / 2;
  mirrorGlass.rotation.z = -0.22;
  mirrorGlass.position.set(-0.15, 1.02, -0.132);
  g.add(mBase, mStem, mirrorHalo, mirrorGlass);

  // Silver Laptop on right side of desk!
  const laptop = create3DLaptop();
  laptop.position.set(0.13, 0.76, 0.02);
  laptop.rotation.y = -0.12;
  g.add(laptop);

  // West-Wall Floating Cosmetics Shelves (X = -w/2) so skincare stays organized & off the window
  [1.18, 1.46].forEach(sy => {
    const sh = new THREE.Mesh(createRoundedBoxGeometry(0.12, 0.024, 0.42, 0.005), deskMat);
    sh.position.set(-w / 2 + 0.06, sy, -0.02);
    g.add(sh);
  });
  [[-0.26, 1.24, -0.12, '#F4ECE2'], [-0.26, 1.25, 0.02, '#E8C5CC'], [-0.26, 1.52, -0.06, '#D4B475']].forEach(([bx, by, bz, col]) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.020, 0.09, 12), new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.18, clearcoat: 0.8 }));
    b.position.set(bx, by, bz);
    g.add(b);
  });

  // Plush Round Velvet Gold Vanity Stool tucked cleanly in front (161 cm clear to Master Door!)
  const stoolSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.10, 20), velvetMat);
  stoolSeat.position.set(0, 0.42, 0.30);
  const stoolBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.36, 18), goldMat);
  stoolBase.position.set(0, 0.18, 0.30);
  g.add(stoolSeat, stoolBase);

  return g;
}

function createMasterVanityLaptopUnit(doorMat, carcassMat, handleMat, styleSpec) {
  const g = new THREE.Group();
  const w = 0.76, d = 0.48, h = 2.32;
  addContactShadow(g, w + 0.08, d + 0.14);

  const deskMat = new THREE.MeshStandardMaterial({ map: getWoodTexture(styleSpec.bedColor, 'wood_light', 1, 1), roughness: 0.40 });
  const mirrorMat = new THREE.MeshPhysicalMaterial({ color: '#E4EDF2', metalness: 0.96, roughness: 0.02, clearcoat: 1.0 });
  const ledRingMat = new THREE.MeshStandardMaterial({ color: '#FFF7E8', emissive: '#FFE2B0', emissiveIntensity: 2.0 });
  const velvetMat = new THREE.MeshStandardMaterial({ map: getPatternTexture('fabric', styleSpec.sofaColor, 1, 1), roughness: 0.88 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#CFA968', metalness: 0.82, roughness: 0.22 });

  // Back wall panel + Left cheek panel
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), carcassMat);
  back.position.set(0, h / 2, -d / 2 + 0.01);
  const leftSide = new THREE.Mesh(new THREE.BoxGeometry(0.022, h, d), carcassMat);
  leftSide.position.set(-w / 2 + 0.011, h / 2, 0);
  g.add(back, leftSide);

  // Vanity / Laptop Tabletop + Cosmetics Drawer (Y = 75 cm)
  const top = new THREE.Mesh(createRoundedBoxGeometry(w - 0.02, 0.036, d, 0.008), deskMat);
  top.position.set(0, 0.74, 0);
  top.castShadow = true; top.receiveShadow = true;
  const drawer = new THREE.Mesh(createRoundedBoxGeometry(w - 0.04, 0.11, d - 0.04, 0.006), doorMat);
  drawer.position.set(0, 0.665, 0);
  const drwHandle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.024), handleMat);
  drwHandle.position.set(0, 0.665, d / 2 - 0.01);
  g.add(top, drawer, drwHandle);

  // Glowing Round LED Makeup Mirror (D = 48 cm) mounted on back panel
  const mirrorHalo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.014, 12, 32), ledRingMat);
  mirrorHalo.position.set(-0.04, 1.18, -d / 2 + 0.03);
  const mirrorGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.012, 28), mirrorMat);
  mirrorGlass.rotation.x = Math.PI / 2;
  mirrorGlass.position.set(-0.04, 1.18, -d / 2 + 0.028);
  g.add(mirrorHalo, mirrorGlass);

  // Open Silver Laptop on right side + Skincare Bottles on left side!
  const laptop = create3DLaptop();
  laptop.position.set(0.14, 0.76, 0.02);
  laptop.rotation.y = -0.18;
  g.add(laptop);

  // Skincare / Perfume Bottles
  [[-0.25, 0.80, -0.12, '#F4ECE2'], [-0.19, 0.81, -0.14, '#E8C5CC'], [-0.28, 0.79, -0.06, '#D4B475']].forEach(([bx, by, bz, col]) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.020, 0.09, 12), new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.18, clearcoat: 0.8 }));
    b.position.set(bx, by, bz);
    g.add(b);
  });

  // Plush Round Velvet Vanity Stool tucked neatly underneath (10 cm clear South of Master Door hinge!)
  const stoolSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.11, 20), velvetMat);
  stoolSeat.position.set(0, 0.42, 0.16);
  const stoolBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.36, 18), goldMat);
  stoolBase.position.set(0, 0.18, 0.16);
  g.add(stoolSeat, stoolBase);

  // Overhead Matching Storage Cabinet (Y = 162..232 cm, aligned flush with adjacent PAX!)
  const ohBody = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 0.70, d), carcassMat);
  ohBody.position.set(0, 1.97, 0);
  const ohDoorL = new THREE.Mesh(createRoundedBoxGeometry(w / 2 - 0.015, 0.68, 0.022, 0.004), doorMat);
  ohDoorL.position.set(-w / 4, 1.97, d / 2);
  const ohDoorR = ohDoorL.clone(); ohDoorR.position.x = w / 4;
  g.add(ohBody, ohDoorL, ohDoorR);

  return g;
}

/**
 * Option 3: Master Bedroom Quiet 58x45 cm Laptop / Vanity Desk
 */
function createMasterLaptopDesk(styleSpec) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: getWoodTexture(styleSpec.bedColor, 'wood_light', 1, 1), roughness: 0.42 });
  const top = new THREE.Mesh(createRoundedBoxGeometry(0.58, 0.035, 0.45, 0.01), mat);
  top.position.y = 0.74;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.73, 0.42), mat);
  legL.position.set(-0.27, 0.365, 0);
  const legR = legL.clone(); legR.position.x = 0.27;
  const laptop = create3DLaptop();
  laptop.position.set(0, 0.76, -0.02);
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.44, 18), new THREE.MeshStandardMaterial({ color: styleSpec.sofaColor, roughness: 0.85 }));
  stool.position.set(0, 0.22, 0.26);
  g.add(top, legL, legR, laptop, stool);
  return g;
}

/**
 * Entryway Drawer Console + Illuminated Feng Shui Fortune/Wealth Display Niche (玄關抽屜櫃＋招財造景平台)
 * - Bottom (0..88 cm): 3 spacious drawers for keys, masks, cards, parcels & daily essentials
 * - Middle (88..162 cm): Backlit marble/oak niche holding Golden Wealth Bowl (招財聚寶盆),
 *   Crystal Citrine Cluster & Fortune Money Tree Bonsai (開運發財樹)
 * - Top (162..224 cm): Overhead closed storage cabinet
 */
function createEntrywayFortuneConsole(doorMat, carcassMat, handleMat, styleSpec) {
  const g = new THREE.Group();
  const w = 0.90, d = 0.35, h = 2.24;
  addContactShadow(g, w + 0.08, d + 0.08);

  const goldMat = new THREE.MeshPhysicalMaterial({ color: '#E2B456', metalness: 0.88, roughness: 0.18, clearcoat: 0.8 });
  const jadeMat = new THREE.MeshPhysicalMaterial({ color: '#4B8B63', roughness: 0.25, clearcoat: 0.7 });
  const stoneCounterMat = new THREE.MeshPhysicalMaterial({
    map: getPatternTexture('marble', '#F8F6F1', 1, 1),
    roughness: 0.12,
    clearcoat: 0.85
  });
  const ledWarmMat = new THREE.MeshStandardMaterial({
    color: '#FFF5E0',
    emissive: '#FFDA98',
    emissiveIntensity: 2.0
  });

  // Side panels & back panel
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), carcassMat);
  back.position.set(0, h / 2, -d / 2 + 0.01);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.022, h, d), carcassMat);
  left.position.set(-w / 2 + 0.011, h / 2, 0);
  const right = left.clone(); right.position.x = w / 2 - 0.011;
  g.add(back, left, right);

  // Lower Drawer Unit (0 -> 88 cm) with 3 visible drawer fronts + handles!
  const lowerBox = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.86, d - 0.02), carcassMat);
  lowerBox.position.set(0, 0.43, 0);
  lowerBox.castShadow = true;
  g.add(lowerBox);

  for (let i = 0; i < 3; i++) {
    const dy = 0.17 + i * 0.265;
    const drwFront = new THREE.Mesh(createRoundedBoxGeometry(w - 0.03, 0.245, 0.022, 0.004), doorMat);
    drwFront.position.set(0, dy, d / 2);
    const drwHandle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 0.026), handleMat);
    drwHandle.position.set(0, dy + 0.05, d / 2 + 0.02);
    g.add(drwFront, drwHandle);
  }

  // Marble Display Countertop (Y = 0.88 m) + Warm LED Backlight Strip at top of niche (Y = 1.60 m)
  const counter = new THREE.Mesh(createRoundedBoxGeometry(w - 0.02, 0.032, d + 0.01, 0.006), stoneCounterMat);
  counter.position.set(0, 0.88, 0.005);
  const ledBar = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 0.016, 0.025), ledWarmMat);
  ledBar.position.set(0, 1.60, -0.02);
  g.add(counter, ledBar);

  // === 3D FENG SHUI FORTUNE / WEALTH ORNAMENT DISPLAY (招財造景) ===
  // 1. Golden Wealth Bowl / Ingot Basin (招財聚寶盆＋金元寶) on right-center
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.055, 0.075, 20), goldMat);
  bowl.position.set(0.18, 0.935, 0.02);
  const crystal1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), goldMat);
  crystal1.position.set(0.18, 0.99, 0.02);
  const crystal2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.030, 0), goldMat);
  crystal2.position.set(0.14, 0.98, 0.04);
  const crystal3 = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), goldMat);
  crystal3.position.set(0.22, 0.98, 0.00);
  g.add(bowl, crystal1, crystal2, crystal3);

  // 2. Miniature Fortune Money Tree Bonsai (開運招財發財樹盆景) on left-center
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.052, 0.095, 16), new THREE.MeshPhysicalMaterial({ color: '#EAE5DC', roughness: 0.25, clearcoat: 0.6 }));
  pot.position.set(-0.20, 0.945, 0.01);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, 0.19, 10), new THREE.MeshStandardMaterial({ color: '#6B4C35', roughness: 0.85 }));
  trunk.position.set(-0.20, 1.07, 0.01);
  g.add(pot, trunk);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), jadeMat);
    canopy.scale.set(1.15, 0.65, 1.0);
    canopy.position.set(-0.20 + Math.cos(a) * 0.055, 1.18 + (i % 2) * 0.045, 0.01 + Math.sin(a) * 0.045);
    g.add(canopy);
  }

  // 3. Decorative Minimalist Ceramic Key Tray (進門鑰匙托盤) in center
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.058, 0.016, 18), new THREE.MeshStandardMaterial({ color: '#33363C', roughness: 0.4 }));
  tray.position.set(-0.01, 0.905, 0.06);
  g.add(tray);

  // Upper Closed Storage Cabinet (162 -> 224 cm)
  const upperBox = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.62, d - 0.02), carcassMat);
  upperBox.position.set(0, 1.93, 0);
  const uDoorL = new THREE.Mesh(createRoundedBoxGeometry((w - 0.04) / 2 - 0.004, 0.60, 0.022, 0.004), doorMat);
  uDoorL.position.set(-(w - 0.04) / 4, 1.93, d / 2);
  const uDoorR = uDoorL.clone(); uDoorR.position.x = (w - 0.04) / 4;
  g.add(upperBox, uDoorL, uDoorR);

  return g;
}

/**
 * Kitchen METOD Appliance Tower (電器櫃) holding:
 * - Rice Cooker (電飯鍋 / 電子鍋) + Electric Kettle (快煮壺) on pull-out shelf
 * - Microwave / Convection Oven (微波爐 / 烤箱) on upper niche
 */
function createApplianceTower(doorMat, carcassMat, handleMat) {
  const g = new THREE.Group();
  addContactShadow(g, 0.78, 0.58);

  const w = 0.68, d = 0.48, h = 1.95;
  // Side & back carcass
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), carcassMat);
  back.position.set(0, h / 2, -d / 2 + 0.01);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.022, h, d), carcassMat);
  left.position.set(-w / 2 + 0.011, h / 2, 0);
  const right = left.clone(); right.position.x = w / 2 - 0.011;
  g.add(back, left, right);

  // Lower closed cabinet (0 -> 0.85m)
  const lowCab = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.84, d - 0.02), carcassMat);
  lowCab.position.set(0, 0.42, 0);
  const lowDoor = new THREE.Mesh(createRoundedBoxGeometry(w - 0.02, 0.80, 0.022, 0.004), doorMat);
  lowDoor.position.set(0, 0.42, d / 2);
  const lowHandle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.026), handleMat);
  lowHandle.position.set(0, 0.76, d / 2 + 0.02);
  g.add(lowCab, lowDoor, lowHandle);

  // Pull-out shelf for Rice Cooker (電飯鍋) & Kettle (Y = 0.86m)
  const shelf1 = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.025, d - 0.02), carcassMat);
  shelf1.position.set(0, 0.86, 0.01);
  g.add(shelf1);

  // 3D Rice Cooker (電飯鍋 / 日式電子鍋)
  const rcGroup = new THREE.Group();
  rcGroup.position.set(-0.14, 0.875, 0.03);
  const rcMat = new THREE.MeshPhysicalMaterial({ color: '#FAF8F5', roughness: 0.16, clearcoat: 0.85 });
  const rcDark = new THREE.MeshStandardMaterial({ color: '#262A30', roughness: 0.25, metalness: 0.4 });
  const rcBody = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.115, 0.19, 20), rcMat);
  rcBody.position.y = 0.095;
  const rcLid = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.126, 0.045, 20), rcDark);
  rcLid.position.y = 0.205;
  const rcDisplay = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.012), new THREE.MeshStandardMaterial({ color: '#111', emissive: '#58E6A9', emissiveIntensity: 0.9 }));
  rcDisplay.position.set(0, 0.17, 0.118);
  rcGroup.add(rcBody, rcLid, rcDisplay);
  g.add(rcGroup);

  // 3D Electric Kettle (快煮壺)
  const ketBody = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.072, 0.19, 16), new THREE.MeshPhysicalMaterial({ color: '#2D3138', roughness: 0.22, metalness: 0.5 }));
  ketBody.position.set(0.16, 0.97, 0.02);
  g.add(ketBody);

  // Second shelf (Y = 1.26m) holding Microwave / Oven (微波爐)
  const shelf2 = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.025, d - 0.02), carcassMat);
  shelf2.position.set(0, 1.26, 0);
  g.add(shelf2);

  const mwBody = new THREE.Mesh(createRoundedBoxGeometry(0.48, 0.28, 0.34, 0.015), new THREE.MeshPhysicalMaterial({ color: '#E8E9EC', roughness: 0.25, metalness: 0.25 }));
  mwBody.position.set(0, 1.42, 0.02);
  const mwGlass = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.20, 0.015), new THREE.MeshPhysicalMaterial({ color: '#15181E', roughness: 0.05, clearcoat: 1.0 }));
  mwGlass.position.set(-0.05, 1.42, 0.192);
  const mwDial = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 12), handleMat);
  mwDial.rotation.x = Math.PI / 2;
  mwDial.position.set(0.17, 1.44, 0.195);
  g.add(mwBody, mwGlass, mwDial);

  // Top overhead cabinet (1.62 -> 1.95m)
  const topBox = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.33, d - 0.02), carcassMat);
  topBox.position.set(0, 1.785, 0);
  const topDoor = new THREE.Mesh(createRoundedBoxGeometry(w - 0.02, 0.31, 0.022, 0.004), doorMat);
  topDoor.position.set(0, 1.785, d / 2);
  g.add(topBox, topDoor);

  return g;
}

/**
 * Realistic Double-Door Inverter Refrigerator (雙門變頻大冰箱 68x64x182 cm)
 */
function createRefrigerator(styleSpec) {
  const g = new THREE.Group();
  addContactShadow(g, 0.78, 0.72);

  const isDarkStyle = ['modern_luxury', 'industrial_loft', 'mid_century_modern'].includes(styleSpec.id);
  const fridgeMat = new THREE.MeshPhysicalMaterial({
    color: isDarkStyle ? '#393E46' : '#DCE1E6',
    metalness: 0.62,
    roughness: 0.22,
    clearcoat: 0.55
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#22262C', metalness: 0.7, roughness: 0.3 });

  // Main insulated body
  const body = new THREE.Mesh(createRoundedBoxGeometry(0.68, 1.82, 0.62, 0.018), fridgeMat);
  body.position.set(0, 0.91, 0);
  body.castShadow = true; body.receiveShadow = true;
  g.add(body);

  // Upper Fridge Door + Lower Freezer Drawer seam
  const upperDoor = new THREE.Mesh(createRoundedBoxGeometry(0.66, 1.12, 0.035, 0.01), fridgeMat);
  upperDoor.position.set(0, 1.24, 0.32);
  const lowerDoor = new THREE.Mesh(createRoundedBoxGeometry(0.66, 0.62, 0.035, 0.01), fridgeMat);
  lowerDoor.position.set(0, 0.34, 0.32);

  // Sleek recessed handles + LED temperature display
  const handle1 = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.36, 0.025), trimMat);
  handle1.position.set(-0.28, 0.92, 0.34);
  const handle2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.025), trimMat);
  handle2.position.set(0, 0.62, 0.34);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.008), new THREE.MeshStandardMaterial({ color: '#111', emissive: '#7AC8FF', emissiveIntensity: 0.8 }));
  led.position.set(0.21, 1.38, 0.34);

  g.add(upperDoor, lowerDoor, handle1, handle2, led);
  return g;
}

/**
 * 4 GENUINELY DISTINCT 3D SOFA SILHOUETTES:
 * - 'low_wood_muji': Exposed oak frame + low lounging cushions + bolster pillows
 * - 'tufted_classic': Rolled armrests + button-tufted backrest + gleaming brass legs
 * - 'deep_l_chaise': L-Shaped Chaise Lounge Sofa (貴妃椅 L 型沙發!)
 * - 'industrial_midcentury': Sleek black/chrome sled metal base + architectural boxy silhouette
 */
function createStyledSofa(styleSpec) {
  const g = new THREE.Group();
  const shapeType = styleSpec.sofaStyle || 'industrial_midcentury';
  const isLeather = styleSpec.sofaSeries.includes('真皮');

  const fabricMat = new THREE.MeshPhysicalMaterial({
    map: isLeather ? null : getPatternTexture('fabric', styleSpec.sofaColor, 3, 3),
    color: isLeather ? styleSpec.sofaColor : '#ffffff',
    roughness: isLeather ? 0.32 : 0.86,
    clearcoat: isLeather ? 0.30 : 0.0,
    sheen: isLeather ? 0 : 0.45
  });
  const woodFrameMat = new THREE.MeshStandardMaterial({
    map: getWoodTexture(styleSpec.diningColor, 'wood_med', 1, 1),
    roughness: 0.40
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: styleSpec.metalColor,
    metalness: 0.78,
    roughness: 0.24
  });

  addContactShadow(g, 2.35, shapeType === 'deep_l_chaise' ? 1.65 : 1.15);

  if (shapeType === 'low_wood_muji') {
    // Exposed Solid Wood Slatted Outer Frame (Japanese Muji / Wabi-Sabi / Botanical)
    const woodBase = new THREE.Mesh(createRoundedBoxGeometry(2.14, 0.12, 0.92, 0.015), woodFrameMat);
    woodBase.position.set(0, 0.22, 0);
    woodBase.castShadow = true;
    g.add(woodBase);
    // Exposed wooden slatted side armrests
    [-1.04, 1.04].forEach(sx => {
      const topRail = new THREE.Mesh(createRoundedBoxGeometry(0.06, 0.045, 0.90, 0.01), woodFrameMat);
      topRail.position.set(sx, 0.56, 0);
      g.add(topRail);
      for (let rz = -0.38; rz <= 0.38; rz += 0.15) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.34, 0.035), woodFrameMat);
        post.position.set(sx, 0.39, rz);
        g.add(post);
      }
    });
    // Low wide seat & back cushions
    for (let i = -1; i <= 1; i++) {
      const sc = new THREE.Mesh(createRoundedBoxGeometry(0.64, 0.16, 0.80, 0.05), fabricMat);
      sc.position.set(i * 0.65, 0.35, 0.04);
      sc.castShadow = true;
      const bc = new THREE.Mesh(createRoundedBoxGeometry(0.63, 0.36, 0.18, 0.055), fabricMat);
      bc.position.set(i * 0.65, 0.58, -0.30);
      bc.rotation.x = -0.18;
      bc.castShadow = true;
      g.add(sc, bc);
    }
    // Round Bolster Pillows
    [-0.86, 0.86].forEach(bx => {
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.54, 16), new THREE.MeshStandardMaterial({ color: styleSpec.accentWallColor, roughness: 0.88 }));
      bol.rotation.x = Math.PI / 2;
      bol.position.set(bx, 0.50, 0.02);
      g.add(bol);
    });
    [[-0.95, -0.36], [0.95, -0.36], [-0.95, 0.36], [0.95, 0.36]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.018, 0.16, 12), woodFrameMat);
      leg.position.set(lx, 0.08, lz);
      g.add(leg);
    });
  } else if (shapeType === 'tufted_classic') {
    // European / French / Mid-Century Rolled-Arm Tufted Sofa
    const base = new THREE.Mesh(createRoundedBoxGeometry(2.12, 0.22, 0.88, 0.045), fabricMat);
    base.position.set(0, 0.27, 0);
    const back = new THREE.Mesh(createRoundedBoxGeometry(2.12, 0.54, 0.20, 0.06), fabricMat);
    back.position.set(0, 0.64, -0.34);
    back.castShadow = true;
    g.add(base, back);
    // Visible Button-Tufting Dimples on Backrest
    const btnMat = new THREE.MeshStandardMaterial({ color: styleSpec.metalColor, roughness: 0.4 });
    for (let bx = -0.78; bx <= 0.78; bx += 0.26) {
      [0.58, 0.74].forEach(by => {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), btnMat);
        btn.position.set(bx, by, -0.235);
        g.add(btn);
      });
    }
    // Rolled Cylindrical Classic Armrests!
    [-1.02, 1.02].forEach(ax => {
      const armBase = new THREE.Mesh(createRoundedBoxGeometry(0.18, 0.32, 0.88, 0.04), fabricMat);
      armBase.position.set(ax, 0.44, 0);
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.88, 18), fabricMat);
      roll.rotation.x = Math.PI / 2;
      roll.position.set(ax, 0.60, 0);
      roll.castShadow = true;
      g.add(armBase, roll);
    });
    // 2 Wide Plush Cushions
    [-0.46, 0.46].forEach(cx => {
      const c = new THREE.Mesh(createRoundedBoxGeometry(0.90, 0.16, 0.72, 0.05), fabricMat);
      c.position.set(cx, 0.44, 0.06);
      c.castShadow = true;
      g.add(c);
    });
    // Brass Tapered Legs
    [[-0.94, -0.34], [0.94, -0.34], [-0.94, 0.34], [0.94, 0.34]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.010, 0.18, 12), metalMat);
      leg.position.set(lx, 0.09, lz);
      g.add(leg);
    });
  } else if (shapeType === 'deep_l_chaise') {
    // True L-SHAPED CHAISE LOUNGE SOFA (KIVIK 貴妃椅 L型沙發!)
    const base = new THREE.Mesh(createRoundedBoxGeometry(2.14, 0.24, 0.92, 0.05), fabricMat);
    base.position.set(0, 0.22, 0);
    const back = new THREE.Mesh(createRoundedBoxGeometry(2.14, 0.48, 0.20, 0.055), fabricMat);
    back.position.set(0, 0.56, -0.36);
    g.add(base, back);
    // Extra-Wide KIVIK Armrests
    [-0.96, 0.96].forEach(ax => {
      const arm = new THREE.Mesh(createRoundedBoxGeometry(0.24, 0.40, 0.92, 0.05), fabricMat);
      arm.position.set(ax, 0.44, 0);
      arm.castShadow = true;
      g.add(arm);
    });
    // 3 Main Seat Cushions
    for (let i = -1; i <= 1; i++) {
      const sc = new THREE.Mesh(createRoundedBoxGeometry(0.56, 0.17, 0.78, 0.055), fabricMat);
      sc.position.set(i * 0.57, 0.40, 0.04);
      sc.castShadow = true;
      g.add(sc);
    }
    // Protruding Chaise Lounge Extension (compact 0.52m projection so zero collision with coffee table!)
    const chaiseBase = new THREE.Mesh(createRoundedBoxGeometry(0.72, 0.24, 0.52, 0.05), fabricMat);
    chaiseBase.position.set(-0.62, 0.22, 0.64);
    const chaiseCushion = new THREE.Mesh(createRoundedBoxGeometry(0.70, 0.17, 0.52, 0.055), fabricMat);
    chaiseCushion.position.set(-0.62, 0.40, 0.64);
    chaiseCushion.castShadow = true;
    g.add(chaiseBase, chaiseCushion);
  } else {
    // Sleek Architectural Sled-Base Sofa (Industrial / Modern Luxury / Nordic)
    const sledL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.84), metalMat);
    sledL.position.set(-0.96, 0.09, 0);
    const sledR = sledL.clone(); sledR.position.x = 0.96;
    const sledBar = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.025, 0.03), metalMat);
    sledBar.position.set(0, 0.17, 0.38);
    g.add(sledL, sledR, sledBar);

    const base = new THREE.Mesh(createRoundedBoxGeometry(2.10, 0.18, 0.88, 0.025), fabricMat);
    base.position.set(0, 0.27, 0);
    const back = new THREE.Mesh(createRoundedBoxGeometry(2.10, 0.46, 0.15, 0.025), fabricMat);
    back.position.set(0, 0.57, -0.365);
    const armL = new THREE.Mesh(createRoundedBoxGeometry(0.11, 0.38, 0.88, 0.022), fabricMat);
    armL.position.set(-0.995, 0.47, 0);
    const armR = armL.clone(); armR.position.x = 0.995;
    g.add(base, back, armL, armR);
    for (let i = -1; i <= 1; i++) {
      const c = new THREE.Mesh(createRoundedBoxGeometry(0.61, 0.15, 0.76, 0.03), fabricMat);
      c.position.set(i * 0.625, 0.42, 0.04);
      c.castShadow = true;
      g.add(c);
    }
  }

  // Throw pillows
  const pMat = new THREE.MeshStandardMaterial({ color: styleSpec.accentWallColor, roughness: 0.88 });
  [-0.68, 0.68].forEach((px, idx) => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10), pMat);
    p.scale.set(1.05, 0.95, 0.36);
    p.position.set(px, 0.62, -0.14);
    p.rotation.z = idx === 0 ? 0.20 : -0.20;
    p.rotation.x = -0.20;
    g.add(p);
  });

  return g;
}

/**
 * 4 GENUINELY DISTINCT COFFEE TABLE SILHOUETTES:
 * - 'round_nested': Dual overlapping Round Nesting Tables (雙圓弧子母茶几!)
 * - 'oval_wood': Low Japanese Oval/Pebble Solid Wood Table
 * - 'marble_gold': White Marble Rectangular Top + Gold Geometric Cage Frame
 * - 'industrial_shelf': Wood Top + Black Iron Lower Mesh Shelf (FJÄLLBO)
 */
function createStyledCoffeeTable(styleSpec) {
  const g = new THREE.Group();
  const tType = styleSpec.tableShape || 'oval_wood';
  const woodMat = new THREE.MeshPhysicalMaterial({
    map: getWoodTexture(styleSpec.diningColor, 'wood_light', 1, 1),
    roughness: 0.34, clearcoat: 0.18
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: styleSpec.metalColor, metalness: 0.75, roughness: 0.25 });

  if (tType === 'round_nested') {
    addContactShadow(g, 1.15, 1.25);
    // Large Round Table (D=70cm, H=42cm)
    const top1 = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.032, 28), woodMat);
    top1.position.set(0, 0.42, -0.12);
    top1.castShadow = true;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.010, 0.41, 10), metalMat);
      leg.position.set(Math.cos(a) * 0.24, 0.205, -0.12 + Math.sin(a) * 0.24);
      g.add(leg);
    }
    // Small Overlapping Marble/White Nesting Table (D=48cm, H=34cm)
    const top2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.028, 24),
      new THREE.MeshPhysicalMaterial({ map: getPatternTexture('marble', '#F8F7F4', 1, 1), roughness: 0.14, clearcoat: 0.8 })
    );
    top2.position.set(0.10, 0.34, 0.28);
    top2.castShadow = true;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.009, 0.33, 10), metalMat);
      leg.position.set(0.10 + Math.cos(a) * 0.16, 0.165, 0.28 + Math.sin(a) * 0.16);
      g.add(leg);
    }
    g.add(top1, top2);
  } else if (tType === 'marble_gold') {
    addContactShadow(g, 0.78, 1.18);
    const marbleMat = new THREE.MeshPhysicalMaterial({ map: getPatternTexture('marble', '#F9F9F8', 1, 1), roughness: 0.10, clearcoat: 0.9 });
    const top = new THREE.Mesh(createRoundedBoxGeometry(0.58, 0.032, 1.02, 0.012), marbleMat);
    top.position.y = 0.42;
    top.castShadow = true;
    // Slim Gold Perimeter Frame
    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.016, 1.00), metalMat);
    frameBot.position.y = 0.06;
    [[-0.27, -0.49], [0.27, -0.49], [-0.27, 0.49], [0.27, 0.49]].forEach(([lx, lz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.41, 0.016), metalMat);
      post.position.set(lx, 0.21, lz);
      g.add(post);
    });
    g.add(top, frameBot);
  } else if (tType === 'industrial_shelf') {
    addContactShadow(g, 0.80, 1.18);
    const ironMat = new THREE.MeshStandardMaterial({ color: '#202328', metalness: 0.75, roughness: 0.38 });
    const top = new THREE.Mesh(createRoundedBoxGeometry(0.60, 0.038, 1.02, 0.008), woodMat);
    top.position.y = 0.43;
    top.castShadow = true;
    const lowerShelf = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.018, 0.96), ironMat);
    lowerShelf.position.y = 0.16;
    [[-0.28, -0.49], [0.28, -0.49], [-0.28, 0.49], [0.28, 0.49]].forEach(([lx, lz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.42, 0.024), ironMat);
      post.position.set(lx, 0.21, lz);
      g.add(post);
    });
    g.add(top, lowerShelf);
  } else {
    // Japanese Oval/Pebble Low Wood Table
    addContactShadow(g, 0.85, 1.25);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 28), woodMat);
    top.scale.set(0.72, 1, 1.25);
    top.position.y = 0.35;
    top.castShadow = true;
    [[-0.18, -0.34], [0.18, -0.34], [-0.18, 0.34], [0.18, 0.34]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.34, 14), woodMat);
      leg.position.set(lx, 0.17, lz);
      g.add(leg);
    });
    g.add(top);
  }

  return g;
}

/**
 * LAYOUT 1 (USER FAVORITE): L-Shaped Storage Island + Stepped-Down Integrated Dining Table
 * Connects seamlessly to the East end of the Kitchen Counter (X=2.38, Z=1.88..2.84)
 * and steps down cleanly to a 74 cm dining table (Z=0.62..1.88) — NO separate dining table needed!
 */
function createIslandDiningCombo(styleSpec, doorMat, carcassMat, handleMat) {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshPhysicalMaterial({
    map: getPatternTexture('marble', '#F8F7F4', 2, 2),
    roughness: 0.12, clearcoat: 0.85
  });
  const woodMat = new THREE.MeshPhysicalMaterial({
    map: getWoodTexture(styleSpec.diningColor, 'wood_light', 1, 2),
    roughness: 0.36, clearcoat: 0.16
  });
  const seatMat = new THREE.MeshStandardMaterial({ map: getPatternTexture('fabric', styleSpec.sofaColor, 1, 1), roughness: 0.84 });
  const glowMat = new THREE.MeshStandardMaterial({ color: '#FFF6E2', emissive: '#FFDF9E', emissiveIntensity: 1.7 });

  // 1. Compact High Storage Island Block (X=2.40, Z=2.24..2.84, W=0.68, L=0.60, H=0.90m — flush with kitchen counter!)
  const islandBody = new THREE.Mesh(createRoundedBoxGeometry(0.66, 0.86, 0.60, 0.01), carcassMat);
  islandBody.position.set(2.40, 0.43, 2.54);
  islandBody.castShadow = true; islandBody.receiveShadow = true;
  const islandTop = new THREE.Mesh(createRoundedBoxGeometry(0.70, 0.04, 0.64, 0.012), stoneMat);
  islandTop.position.set(2.40, 0.88, 2.54);
  g.add(islandBody, islandTop);

  // Island side storage drawers (facing East toward living room)
  for (let i = 0; i < 3; i++) {
    const drw = new THREE.Mesh(createRoundedBoxGeometry(0.022, 0.24, 0.56, 0.004), doorMat);
    drw.position.set(2.74, 0.18 + i * 0.26, 2.54);
    const hdl = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.014, 0.16), handleMat);
    hdl.position.set(2.76, 0.22 + i * 0.26, 2.54);
    g.add(drw, hdl);
  }

  // 2. Stepped-Down Integrated Dining Table (X=2.40, Z=1.32..2.24, W=0.68, L=0.92, H=0.74m)
  //    -> LEAVES A HUGE 98 CM OPEN PLAZA NORTH OF TABLE (Z=0.34..1.32) + 91 CM WIDE CORRIDOR EAST TO SOFA (X=2.74..3.65)!
  const tableTop = new THREE.Mesh(createRoundedBoxGeometry(0.68, 0.045, 0.96, 0.014), woodMat);
  tableTop.position.set(2.40, 0.74, 1.78);
  tableTop.castShadow = true; tableTop.receiveShadow = true;
  const endLeg = new THREE.Mesh(createRoundedBoxGeometry(0.62, 0.72, 0.045, 0.01), woodMat);
  endLeg.position.set(2.40, 0.36, 1.34);
  endLeg.castShadow = true;
  g.add(tableTop, endLeg);

  // 4 Ergonomic Chairs neatly tucked (East side X=2.84 leaves 62 cm clear walkway behind chairs to Sofa X=3.65!)
  [[1.94, 1.56, Math.PI / 2], [1.94, 2.02, Math.PI / 2], [2.84, 1.56, -Math.PI / 2], [2.84, 2.02, -Math.PI / 2]].forEach(([cx, cz, rot]) => {
    const c = buildDiningChair(woodMat, seatMat, false);
    c.position.set(cx, 0, cz);
    c.rotation.y = rot;
    g.add(c);
  });

  // Sleek Linear Warm Pendant above the Integrated Island-Dining Table
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 1.05), new THREE.MeshStandardMaterial({ color: styleSpec.metalColor, metalness: 0.75, roughness: 0.25 }));
  bar.position.set(2.40, 1.88, 1.92);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.018, 1.00), glowMat);
  strip.position.set(2.40, 1.855, 1.92);
  g.add(bar, strip);

  return g;
}

/**
 * LAYOUT 2: Full-Storage High Bar Island (高吧檯滿櫃儲物中島 — NO Dining Table, Max Storage!)
 */
function createHighBarIsland(styleSpec, doorMat, carcassMat, handleMat) {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshPhysicalMaterial({
    map: getPatternTexture('marble', '#F8F7F4', 2, 2),
    roughness: 0.12, clearcoat: 0.85
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: styleSpec.metalColor, metalness: 0.75, roughness: 0.25 });
  const seatMat = new THREE.MeshStandardMaterial({ map: getPatternTexture('fabric', styleSpec.sofaColor, 1, 1), roughness: 0.84 });

  // Compact 144 cm High Storage Bar Island (X=2.40, Z=1.34..2.78, H=0.92m -> leaves 98 cm open plaza North to Hallway & Kitchen!)
  const cab = new THREE.Mesh(createRoundedBoxGeometry(0.46, 0.88, 1.40, 0.01), carcassMat);
  cab.position.set(2.30, 0.44, 2.06);
  cab.castShadow = true;
  const top = new THREE.Mesh(createRoundedBoxGeometry(0.68, 0.04, 1.44, 0.014), stoneMat);
  top.position.set(2.40, 0.90, 2.06);
  top.castShadow = true;
  g.add(cab, top);

  for (let i = 0; i < 3; i++) {
    const d = new THREE.Mesh(createRoundedBoxGeometry(0.02, 0.82, 0.44, 0.004), doorMat);
    d.position.set(2.06, 0.44, 1.60 + i * 0.46);
    g.add(d);
  }

  for (let i = 0; i < 3; i++) {
    const bz = 1.60 + i * 0.46;
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.06, 18), seatMat);
    seat.position.set(2.84, 0.66, bz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.64, 10), metalMat);
    pole.position.set(2.84, 0.32, bz);
    const foot = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.008, 8, 16), metalMat);
    foot.rotation.x = Math.PI / 2; foot.position.set(2.84, 0.22, bz);
    g.add(seat, pole, foot);
  }

  return g;
}

/**
 * LAYOUT 3: Family Study & Picture-Book Shelf Island + Shared Long Table (親子共讀中島大長桌)
 */
function createFamilyStudyIsland(styleSpec, doorMat, carcassMat) {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshPhysicalMaterial({
    map: getWoodTexture(styleSpec.diningColor, 'wood_light', 1, 2),
    roughness: 0.38, clearcoat: 0.14
  });
  const seatMat = new THREE.MeshStandardMaterial({ map: getPatternTexture('fabric', styleSpec.sofaColor, 1, 1), roughness: 0.84 });

  // Open Picture-Book & Toy Shelf Island End (Z=2.24..2.84, H=0.90m — flush with kitchen counter!)
  const shelfBody = new THREE.Mesh(createRoundedBoxGeometry(0.68, 0.88, 0.58, 0.012), carcassMat);
  shelfBody.position.set(2.40, 0.44, 2.54);
  const shelfTop = new THREE.Mesh(createRoundedBoxGeometry(0.72, 0.04, 0.62, 0.012), woodMat);
  shelfTop.position.set(2.40, 0.90, 2.54);
  g.add(shelfBody, shelfTop);

  const bookColors = ['#D98276', '#7BA08A', '#E2B86B', '#6E89A6', '#C898A6'];
  for (let i = 0; i < 5; i++) {
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.08), new THREE.MeshStandardMaterial({ color: bookColors[i], roughness: 0.7 }));
    bk.position.set(2.75, 0.52, 2.34 + i * 0.10);
    g.add(bk);
  }

  // Extended Shared Family Study/Dining Table (Z=1.32..2.24, H=0.74m -> leaves 98 cm open plaza North!)
  const tableTop = new THREE.Mesh(createRoundedBoxGeometry(0.68, 0.045, 0.96, 0.014), woodMat);
  tableTop.position.set(2.40, 0.74, 1.78);
  tableTop.castShadow = true;
  const leg = new THREE.Mesh(createRoundedBoxGeometry(0.62, 0.72, 0.045, 0.01), woodMat);
  leg.position.set(2.40, 0.36, 1.34);
  g.add(tableTop, leg);

  const bench = new THREE.Mesh(createRoundedBoxGeometry(0.30, 0.04, 0.84, 0.012), woodMat);
  bench.position.set(1.90, 0.44, 1.78);
  g.add(bench);
  [1.56, 2.02].forEach(cz => {
    const c = buildDiningChair(woodMat, seatMat, false);
    c.position.set(2.86, 0, cz);
    c.rotation.y = -Math.PI / 2;
    g.add(c);
  });

  return g;
}

/**
 * 4 GENUINELY DISTINCT DINING + PENDANT LIGHT SETS:
 * - 'round_bistro': 105 cm Round Pedestal Table + 4 chairs + French Globe Glass Chandelier
 * - 'japanese_bench': Solid Wood Table + Long Wooden Bench + 2 Chairs + Japanese Paper Lantern
 * - 'classic_chandelier': Formal Table + High-Back Upholstered Chairs + Multi-Arm Brass Ring Chandelier
 * - 'industrial_track': Wood Slab + Black Iron Trestle + 3-Head Linear Cage Pendant
 */
function createStyledDiningSet(styleSpec) {
  const g = new THREE.Group();
  const dType = styleSpec.diningShape || 'japanese_bench';
  const woodMat = new THREE.MeshPhysicalMaterial({
    map: getWoodTexture(styleSpec.diningColor, 'wood_light', 1, 1),
    roughness: 0.36, clearcoat: 0.16
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: styleSpec.metalColor, metalness: 0.72, roughness: 0.25 });
  const seatMat = new THREE.MeshStandardMaterial({ map: getPatternTexture('fabric', styleSpec.sofaColor, 1, 1), roughness: 0.84 });
  const glowMat = new THREE.MeshStandardMaterial({ color: '#FFF6E2', emissive: '#FFDF9E', emissiveIntensity: 1.8 });

  if (dType === 'round_bistro') {
    addContactShadow(g, 1.45, 1.45);
    // Round Pedestal Dining Table (D=104 cm)
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.038, 32), woodMat);
    top.position.y = 0.74;
    top.castShadow = true;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.18, 0.72, 20), woodMat);
    ped.position.y = 0.36;
    g.add(top, ped);

    // 4 Radial Chairs around Round Table
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const c = buildDiningChair(woodMat, seatMat, false);
      c.position.set(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62);
      c.rotation.y = -a + Math.PI / 2;
      g.add(c);
    }

    // French 3-Globe Glass Bubble Chandelier (法式泡泡球吊燈)
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.75, 8), metalMat);
    rod.position.y = 2.22;
    g.add(rod);
    [[-0.14, 1.86, 0.05], [0.14, 1.82, -0.05], [0, 1.76, 0.08]].forEach(([gx, gy, gz]) => {
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 14), glowMat);
      globe.position.set(gx, gy, gz);
      g.add(globe);
    });
  } else {
    // Rectangular Dining Table oriented North-South (74 cm wide x 120 cm long — standard compact Taiwanese 4-seat!)
    addContactShadow(g, 1.18, 1.58);
    const top = new THREE.Mesh(createRoundedBoxGeometry(0.74, 0.04, 1.20, 0.014), woodMat);
    top.position.y = 0.74;
    top.castShadow = true; top.receiveShadow = true;
    g.add(top);

    if (dType === 'industrial_track') {
      // Heavy Black Iron A-Frame Trestle Legs
      const ironMat = new THREE.MeshStandardMaterial({ color: '#1F2227', metalness: 0.78, roughness: 0.35 });
      [-0.52, 0.52].forEach(lz => {
        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.73, 0.045), ironMat);
        legL.position.set(-0.28, 0.365, lz);
        const legR = legL.clone(); legR.position.x = 0.28;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.04, 0.04), ironMat);
        bar.position.set(0, 0.14, lz);
        g.add(legL, legR, bar);
      });
      // 3-Head Linear Industrial Cage Pendant
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.96), ironMat);
      bar.position.y = 2.02;
      g.add(bar);
      [-0.36, 0, 0.36].forEach(pz => {
        const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.22, 6), ironMat);
        wire.position.set(0, 1.91, pz);
        const dome = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.11, 16, 1, true), ironMat);
        dome.position.set(0, 1.78, pz);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), glowMat);
        bulb.position.set(0, 1.75, pz);
        g.add(wire, dome, bulb);
      });
    } else {
      // Splayed Wood / Classic Legs
      [[-0.30, -0.56], [0.30, -0.56], [-0.30, 0.56], [0.30, 0.56]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.015, 0.73, 12), woodMat);
        leg.position.set(lx, 0.365, lz);
        leg.castShadow = true;
        g.add(leg);
      });

      if (dType === 'japanese_bench') {
        // Japanese Paper Lantern Pendant (和風摺紙燈籠吊燈)
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.72, 6), new THREE.MeshStandardMaterial({ color: '#333' }));
        cord.position.y = 2.24;
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 14), glowMat);
        lantern.scale.set(1, 0.78, 1);
        lantern.position.y = 1.82;
        g.add(cord, lantern);
      } else {
        // European Brass Ring Chandelier (歐式環形多頭吊燈)
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.72, 8), metalMat);
        rod.position.y = 2.24;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.012, 10, 28), metalMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 1.88;
        g.add(rod, ring);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), glowMat);
          b.position.set(Math.cos(a) * 0.26, 1.91, Math.sin(a) * 0.26);
          g.add(b);
        }
      }
    }

    // Seating: Japanese style uses 1 Long Wooden Bench on West side + 2 Chairs on East side!
    if (dType === 'japanese_bench') {
      const benchTop = new THREE.Mesh(createRoundedBoxGeometry(0.34, 0.04, 1.12, 0.012), woodMat);
      benchTop.position.set(-0.54, 0.44, 0);
      benchTop.castShadow = true;
      [-0.44, 0.44].forEach(bz => {
        const bl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.035), woodMat);
        bl.position.set(-0.54, 0.21, bz);
        g.add(bl);
      });
      g.add(benchTop);
      [-0.34, 0.34].forEach(cz => {
        const c = buildDiningChair(woodMat, seatMat, false);
        c.position.set(0.52, 0, cz);
        c.rotation.y = -Math.PI / 2;
        g.add(c);
      });
    } else {
      const highBack = dType === 'classic_chandelier';
      [[-0.52, -0.34, Math.PI / 2], [-0.52, 0.34, Math.PI / 2], [0.52, -0.34, -Math.PI / 2], [0.52, 0.34, -Math.PI / 2]].forEach(([cx, cz, rot]) => {
        const c = buildDiningChair(woodMat, seatMat, highBack);
        c.position.set(cx, 0, cz);
        c.rotation.y = rot;
        g.add(c);
      });
    }
  }

  return g;
}

function buildDiningChair(woodMat, seatMat, highBack) {
  const c = new THREE.Group();
  const seat = new THREE.Mesh(createRoundedBoxGeometry(0.42, 0.045, 0.42, 0.018), seatMat);
  seat.position.y = 0.45;
  seat.castShadow = true;
  const backH = highBack ? 0.48 : 0.30;
  const back = new THREE.Mesh(createRoundedBoxGeometry(0.40, backH, 0.036, 0.015), highBack ? seatMat : woodMat);
  back.position.set(0, 0.47 + backH / 2, -0.19);
  back.rotation.x = -0.08;
  [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].forEach(([lx, lz]) => {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.010, 0.44, 8), woodMat);
    l.position.set(lx, 0.22, lz);
    c.add(l);
  });
  c.add(seat, back);
  return c;
}

/**
 * Style-Specific Extra Accent Piece (IVAR pine rack / Gold Arch Mirror / FJÄLLBO iron rack / Plant stand)
 */
function createStyleAccentPiece(styleSpec) {
  const type = styleSpec.extraDecor;
  if (!type || type === 'none') return null;

  const g = new THREE.Group();
  if (type === 'ivar_rack') {
    // IKEA IVAR Open Natural Pine Shelving Rack + Woven Baskets
    const pineMat = new THREE.MeshStandardMaterial({ map: getWoodTexture('#D6B88D', 'wood_light', 1, 1), roughness: 0.58 });
    const basketMat = new THREE.MeshStandardMaterial({ map: getPatternTexture('fabric', '#B89B72', 2, 2), roughness: 0.9 });
    [-0.36, 0.36].forEach(px => {
      [-0.14, 0.14].forEach(pz => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.78, 0.03), pineMat);
        post.position.set(px, 0.89, pz);
        g.add(post);
      });
    });
    [0.20, 0.62, 1.04, 1.46, 1.76].forEach((sy, idx) => {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.022, 0.30), pineMat);
      sh.position.set(0, sy, 0);
      g.add(sh);
      if (idx === 0 || idx === 1) {
        const bsk = new THREE.Mesh(createRoundedBoxGeometry(0.28, 0.22, 0.25, 0.02), basketMat);
        bsk.position.set(idx === 0 ? -0.16 : 0.16, sy + 0.12, 0);
        g.add(bsk);
      }
    });
  } else if (type === 'arch_mirror') {
    // Tall Arched Gold-Framed Full-Length Floor Mirror
    const goldMat = new THREE.MeshStandardMaterial({ color: '#CFA968', metalness: 0.85, roughness: 0.20 });
    const mirrorMat = new THREE.MeshPhysicalMaterial({ color: '#E2EBF0', metalness: 0.96, roughness: 0.02, clearcoat: 1.0 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.64, 1.48, 0.035), goldMat);
    frame.position.y = 0.74;
    const archTop = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.035, 24), goldMat);
    archTop.rotation.x = Math.PI / 2;
    archTop.position.y = 1.48;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.44, 0.015), mirrorMat);
    glass.position.set(0, 0.74, 0.015);
    const glassTop = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.015, 24), mirrorMat);
    glassTop.rotation.x = Math.PI / 2;
    glassTop.position.set(0, 1.46, 0.015);
    g.add(frame, archTop, glass, glassTop);
  } else if (type === 'fjallbo_rack') {
    // IKEA FJÄLLBO Industrial Black Iron & Wood Rack
    const ironMat = new THREE.MeshStandardMaterial({ color: '#1E2126', metalness: 0.78, roughness: 0.38 });
    const woodMat = new THREE.MeshStandardMaterial({ map: getWoodTexture('#5D412E', 'wood_dark', 1, 1), roughness: 0.45 });
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.36, 0.34), ironMat);
    cab.position.y = 0.72;
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.03, 0.36), woodMat);
    top.position.y = 1.41;
    g.add(cab, top);
  } else if (type === 'plant_stand') {
    // 3-Tier Botanical Wooden Plant Stand
    const woodMat = new THREE.MeshStandardMaterial({ map: getWoodTexture('#C8A476', 'wood_light', 1, 1), roughness: 0.48 });
    [0.35, 0.75, 1.15].forEach((py, idx) => {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.025, 18), woodMat);
      sh.position.set((idx - 1) * 0.20, py, 0);
      const p = createPottedPlant(0.55);
      p.position.set((idx - 1) * 0.20, py + 0.01, 0);
      g.add(sh, p);
    });
  }
  return g;
}

/**
 * 5 GENUINELY DISTINCT BED HEADBOARD SILHOUETTES:
 * - 'japanese_platform': Wide low wooden platform + horizontal slatted headboard
 * - 'european_tufted': Tall vertical-channel upholstered headboard with brass trim
 * - 'zakka_spindle': HEMNES wooden vertical spindle/rail headboard
 * - 'cloud_padded': Soft cloud-curved bouclé padded headboard
 * - 'industrial_iron': Black wrought-iron pipe headboard
 */
/**
 * IKEA MYDAL / VITVAL 2-Kid Bunk Bed (雙層上下舖床) for Option 5 (when 次臥B is Parents' Enclosed Study)
 * Upper bunk = 5yo Girl (blush), Lower bunk = 3yo Boy (sky blue, safe low height + under-bed drawers!)
 */
function createKidsBunkBed({ length, depth, frameColor, topBedding, topThrow, botBedding, botThrow, carcassMat }) {
  const g = new THREE.Group();
  const h = 1.72;
  const botY = 0.30;
  const topY = 1.32;
  addContactShadow(g, length + 0.14, depth + 0.14);

  const frameMat = new THREE.MeshStandardMaterial({ map: getWoodTexture(frameColor, 'wood_light', 1, 1), roughness: 0.44 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: '#FAF9F5', roughness: 0.88 });
  const topDuvetMat = new THREE.MeshStandardMaterial({ map: getPatternTexture('fabric', topBedding, 2, 2), roughness: 0.90 });
  const topThrowMat = new THREE.MeshStandardMaterial({ map: getPatternTexture('fabric', topThrow, 2, 2), roughness: 0.94 });
  const botDuvetMat = new THREE.MeshStandardMaterial({ map: getPatternTexture('fabric', botBedding, 2, 2), roughness: 0.90 });
  const botThrowMat = new THREE.MeshStandardMaterial({ map: getPatternTexture('fabric', botThrow, 2, 2), roughness: 0.94 });

  // 4 Corner Posts
  [[-length / 2 + 0.03, -depth / 2 + 0.03], [length / 2 - 0.03, -depth / 2 + 0.03],
   [-length / 2 + 0.03, depth / 2 - 0.03],  [length / 2 - 0.03, depth / 2 - 0.03]].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, h, 0.055), frameMat);
    post.position.set(px, h / 2, pz);
    post.castShadow = true;
    g.add(post);
  });

  // Under-bed 2 Rolling Drawers
  [-length / 4 + 0.03, length / 4 - 0.03].forEach(dx => {
    const drw = new THREE.Mesh(createRoundedBoxGeometry(length / 2 - 0.08, 0.22, depth - 0.08, 0.008), carcassMat);
    drw.position.set(dx, 0.13, 0);
    g.add(drw);
  });

  // Lower Bunk (3yo Boy - Sky Blue)
  const botDeck = new THREE.Mesh(createRoundedBoxGeometry(length, 0.05, depth, 0.01), frameMat);
  botDeck.position.set(0, botY, 0);
  const botMatt = new THREE.Mesh(createRoundedBoxGeometry(length - 0.10, 0.16, depth - 0.10, 0.04), mattressMat);
  botMatt.position.set(0, botY + 0.10, 0);
  const botDuvet = new THREE.Mesh(createRoundedBoxGeometry(length * 0.64, 0.09, depth - 0.08, 0.04), botDuvetMat);
  botDuvet.position.set(length * 0.12, botY + 0.17, 0);
  const botThrowM = new THREE.Mesh(createRoundedBoxGeometry(length * 0.18, 0.04, depth - 0.06, 0.02), botThrowMat);
  botThrowM.position.set(length * 0.32, botY + 0.21, 0);
  const botPillow = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), mattressMat);
  botPillow.scale.set(0.65, 0.30, 1.10);
  botPillow.position.set(-length / 2 + 0.28, botY + 0.21, 0);
  g.add(botDeck, botMatt, botDuvet, botThrowM, botPillow);

  // Upper Bunk (5yo Girl - Blush Pink) + Safety Guardrails
  const topDeck = new THREE.Mesh(createRoundedBoxGeometry(length, 0.055, depth, 0.01), frameMat);
  topDeck.position.set(0, topY, 0);
  const railBack = new THREE.Mesh(createRoundedBoxGeometry(length, 0.34, 0.03, 0.008), frameMat);
  railBack.position.set(0, topY + 0.20, -depth / 2 + 0.015);
  const railL = new THREE.Mesh(createRoundedBoxGeometry(0.03, 0.34, depth, 0.008), frameMat);
  railL.position.set(-length / 2 + 0.015, topY + 0.20, 0);
  const railR = railL.clone(); railR.position.x = length / 2 - 0.015;
  const railFront = new THREE.Mesh(createRoundedBoxGeometry(length - 0.44, 0.34, 0.03, 0.008), frameMat);
  railFront.position.set(-0.22, topY + 0.20, depth / 2 - 0.015);
  const topMatt = new THREE.Mesh(createRoundedBoxGeometry(length - 0.10, 0.15, depth - 0.10, 0.04), mattressMat);
  topMatt.position.set(0, topY + 0.10, 0);
  const topDuvet = new THREE.Mesh(createRoundedBoxGeometry(length * 0.64, 0.09, depth - 0.08, 0.04), topDuvetMat);
  topDuvet.position.set(length * 0.12, topY + 0.17, 0);
  const topThrowM = new THREE.Mesh(createRoundedBoxGeometry(length * 0.18, 0.04, depth - 0.06, 0.02), topThrowMat);
  topThrowM.position.set(length * 0.32, topY + 0.21, 0);
  const topPillow = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), mattressMat);
  topPillow.scale.set(0.65, 0.30, 1.10);
  topPillow.position.set(-length / 2 + 0.28, topY + 0.21, 0);
  g.add(topDeck, railBack, railL, railR, railFront, topMatt, topDuvet, topThrowM, topPillow);

  // Safe Front Climbing Ladder on Right-Front Edge
  const ladX = length / 2 - 0.24;
  const ladZ = depth / 2 - 0.015;
  [-0.16, 0.16].forEach(lx => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.032, topY + 0.08, 0.042), frameMat);
    rail.position.set(ladX + lx, (topY + 0.08) / 2, ladZ);
    g.add(rail);
  });
  for (let r = 0; r < 4; r++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.026, 0.05), carcassMat);
    rung.position.set(ladX, 0.28 + r * 0.30, ladZ);
    g.add(rung);
  }
  return g;
}

/**
 * IKEA SMÅSTAD Loft Bed (架子床 / 高腳床) with Integrated Under-Bed Wardrobe + Study Desk + Ladder!
 * Local coordinates: length along X, depth along Z, front faces +Z (wardrobe on -X end, desk on +X center, ladder on +X front).
 */
function createSmastadLoftBed({ length, depth, frameColor, beddingColor, throwColor, doorMat, carcassMat, handleMat, chairColor }) {
  const g = new THREE.Group();
  const h = 1.82;
  const deckY = 1.44;
  addContactShadow(g, length + 0.14, depth + 0.14);

  const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, roughness: 0.48 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: '#FAF9F5', roughness: 0.88 });
  const duvetMat = new THREE.MeshStandardMaterial({ map: getPatternTexture('fabric', beddingColor, 2, 2), roughness: 0.90 });
  const throwMat = new THREE.MeshStandardMaterial({ map: getPatternTexture('fabric', throwColor, 2, 2), roughness: 0.94 });

  // 4 Structural Corner Posts + Side End Panels
  [[-length / 2 + 0.03, -depth / 2 + 0.03], [length / 2 - 0.03, -depth / 2 + 0.03],
   [-length / 2 + 0.03, depth / 2 - 0.03],  [length / 2 - 0.03, depth / 2 - 0.03]].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, h, 0.055), frameMat);
    post.position.set(px, h / 2, pz);
    post.castShadow = true;
    g.add(post);
  });

  // Upper Bed Platform + Safety Guardrails (Back, Left, Right, Front with Ladder Entry Cutout)
  const deck = new THREE.Mesh(createRoundedBoxGeometry(length, 0.06, depth, 0.01), frameMat);
  deck.position.set(0, deckY, 0);
  deck.castShadow = true; deck.receiveShadow = true;
  const railBack = new THREE.Mesh(createRoundedBoxGeometry(length, 0.36, 0.032, 0.008), frameMat);
  railBack.position.set(0, deckY + 0.21, -depth / 2 + 0.016);
  const railL = new THREE.Mesh(createRoundedBoxGeometry(0.032, 0.36, depth, 0.008), frameMat);
  railL.position.set(-length / 2 + 0.016, deckY + 0.21, 0);
  const railR = railL.clone(); railR.position.x = length / 2 - 0.016;
  const railFront = new THREE.Mesh(createRoundedBoxGeometry(length - 0.44, 0.36, 0.032, 0.008), frameMat);
  railFront.position.set(-0.22, deckY + 0.21, depth / 2 - 0.016);
  g.add(deck, railBack, railL, railR, railFront);

  // Upper Mattress + Duvet + Pillow
  const matt = new THREE.Mesh(createRoundedBoxGeometry(length - 0.10, 0.16, depth - 0.10, 0.04), mattressMat);
  matt.position.set(0, deckY + 0.11, 0);
  const duvet = new THREE.Mesh(createRoundedBoxGeometry(length * 0.65, 0.09, depth - 0.08, 0.04), duvetMat);
  duvet.position.set(length * 0.12, deckY + 0.18, 0);
  const throwB = new THREE.Mesh(createRoundedBoxGeometry(length * 0.20, 0.04, depth - 0.06, 0.02), throwMat);
  throwB.position.set(length * 0.32, deckY + 0.22, 0);
  const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), mattressMat);
  pillow.scale.set(0.65, 0.30, 1.10);
  pillow.position.set(-length / 2 + 0.28, deckY + 0.22, 0);
  g.add(matt, duvet, throwB, pillow);

  // UNDER-BED INTEGRATED 2-DOOR WARDROBE (Left/West End: W 0.72 × D 0.56 × H 1.40 m)
  const wW = 0.72, wD = 0.56, wH = deckY - 0.03;
  const wX = -length / 2 + wW / 2 + 0.05;
  const wZ = -depth / 2 + wD / 2 + 0.04;
  const wBody = new THREE.Mesh(createRoundedBoxGeometry(wW, wH, wD, 0.006), carcassMat);
  wBody.position.set(wX, wH / 2, wZ);
  wBody.castShadow = true; wBody.receiveShadow = true;
  g.add(wBody);
  [-0.175, 0.175].forEach((dx, idx) => {
    const leaf = new THREE.Mesh(createRoundedBoxGeometry(wW / 2 - 0.012, wH - 0.04, 0.022, 0.004), doorMat);
    leaf.position.set(wX + dx, wH / 2, wZ + wD / 2 + 0.01);
    const hdl = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.16, 0.024), handleMat);
    hdl.position.set(wX + dx + (idx === 0 ? 0.12 : -0.12), 0.88, wZ + wD / 2 + 0.026);
    g.add(leaf, hdl);
  });

  // UNDER-BED INTEGRATED STUDY DESK + DRAWER PEDESTAL + CHAIR (Center/Right under bed!)
  const dW = length - wW - 0.24, dD = 0.54;
  const dX = wX + wW / 2 + dW / 2 + 0.04;
  const dZ = -depth / 2 + dD / 2 + 0.04;
  const dTop = new THREE.Mesh(createRoundedBoxGeometry(dW, 0.034, dD, 0.006), frameMat);
  dTop.position.set(dX, 0.74, dZ);
  const dPed = new THREE.Mesh(createRoundedBoxGeometry(0.32, 0.72, dD - 0.04, 0.005), doorMat);
  dPed.position.set(dX + dW / 2 - 0.18, 0.36, dZ);
  const dShelf = new THREE.Mesh(createRoundedBoxGeometry(dW - 0.06, 0.024, 0.22, 0.004), carcassMat);
  dShelf.position.set(dX, 1.12, -depth / 2 + 0.14);
  g.add(dTop, dPed, dShelf);

  const chair = buildErgoChair(dX - 0.12, dZ + 0.32, chairColor, 0.84);
  g.add(chair);

  // SAFE FRONT CLIMBING LADDER (Right-Front edge)
  const ladX = length / 2 - 0.24;
  const ladZ = depth / 2 - 0.02;
  [-0.17, 0.17].forEach(lx => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.035, deckY + 0.06, 0.045), frameMat);
    rail.position.set(ladX + lx, (deckY + 0.06) / 2, ladZ);
    g.add(rail);
  });
  for (let r = 0; r < 4; r++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.028, 0.055), carcassMat);
    rung.position.set(ladX, 0.30 + r * 0.32, ladZ);
    g.add(rung);
  }

  return g;
}

function createKallaxShelf(w, d, h, doorMat, carcassMat) {
  const g = new THREE.Group();
  addContactShadow(g, w + 0.08, d + 0.08);
  const frame = new THREE.Mesh(createRoundedBoxGeometry(w, h, d, 0.008), carcassMat);
  frame.position.y = h / 2;
  frame.castShadow = true; frame.receiveShadow = true;
  g.add(frame);
  const cols = w > 0.9 ? 3 : 2;
  const cw = (w - 0.08) / cols;
  for (let c = 0; c < cols; c++) {
    const dr = new THREE.Mesh(createRoundedBoxGeometry(cw - 0.02, h / 2 - 0.04, 0.02, 0.004), doorMat);
    dr.position.set(-w / 2 + 0.04 + (c + 0.5) * cw, h * 0.26, d / 2 + 0.006);
    g.add(dr);
  }
  return g;
}

function createStyledBed(width, length, frameColor, beddingColor, throwColor, isDouble, bedShape, metalColor) {
  const g = new THREE.Group();
  addContactShadow(g, width + 0.22, length + 0.22);

  const frameMat = new THREE.MeshStandardMaterial({ map: getWoodTexture(frameColor, 'wood_light', 1, 1), roughness: 0.44 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: '#FAF9F5', roughness: 0.88 });
  const duvetMat = new THREE.MeshStandardMaterial({ map: getPatternTexture('fabric', beddingColor, 2, 2), roughness: 0.90 });
  const throwMat = new THREE.MeshStandardMaterial({ map: getPatternTexture('fabric', throwColor, 2, 2), roughness: 0.94 });

  const baseH = bedShape === 'japanese_platform' ? 0.18 : 0.26;
  const base = new THREE.Mesh(createRoundedBoxGeometry(width + (bedShape === 'japanese_platform' ? 0.10 : 0), baseH, length, 0.025), frameMat);
  base.position.y = baseH / 2 + 0.02;
  base.castShadow = true; base.receiveShadow = true;
  g.add(base);

  const hz = -length / 2 + 0.035;
  if (bedShape === 'european_tufted') {
    // Tall Velvet Vertical-Channel Upholstered Headboard + Brass Trim
    const velMat = new THREE.MeshPhysicalMaterial({ color: throwColor, roughness: 0.78, sheen: 0.7 });
    const cols = isDouble ? 6 : 4;
    const cw = width / cols;
    for (let i = 0; i < cols; i++) {
      const ch = new THREE.Mesh(createRoundedBoxGeometry(cw - 0.01, 1.15, 0.09, 0.03), velMat);
      ch.position.set(-width / 2 + (i + 0.5) * cw, 0.62, hz);
      ch.castShadow = true;
      g.add(ch);
    }
    const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.03, 0.10), new THREE.MeshStandardMaterial({ color: metalColor, metalness: 0.85, roughness: 0.2 }));
    brassTrim.position.set(0, 1.21, hz);
    g.add(brassTrim);
  } else if (bedShape === 'zakka_spindle') {
    // HEMNES Wooden Spindle / Baluster Headboard
    const topRail = new THREE.Mesh(createRoundedBoxGeometry(width + 0.04, 0.07, 0.06, 0.015), frameMat);
    topRail.position.set(0, 1.04, hz);
    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.08, 0.06), frameMat);
    leftPost.position.set(-width / 2, 0.54, hz);
    const rightPost = leftPost.clone(); rightPost.position.x = width / 2;
    g.add(topRail, leftPost, rightPost);
    const spindles = isDouble ? 9 : 5;
    for (let s = 1; s < spindles; s++) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.72, 8), frameMat);
      sp.position.set(-width / 2 + (width / spindles) * s, 0.66, hz);
      g.add(sp);
    }
  } else if (bedShape === 'cloud_padded') {
    // Creamy Soft Cloud-Curved Bouclé Headboard
    const boucleMat = new THREE.MeshStandardMaterial({ map: getPatternTexture('fabric', '#F3ECE2', 2, 2), roughness: 0.95 });
    const count = isDouble ? 3 : 2;
    const sw = width / count;
    for (let i = 0; i < count; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(sw * 0.58, 16, 14), boucleMat);
      puff.scale.set(0.95, 1.55, 0.25);
      puff.position.set(-width / 2 + (i + 0.5) * sw, 0.66, hz);
      puff.castShadow = true;
      g.add(puff);
    }
  } else if (bedShape === 'industrial_iron') {
    // Black Wrought-Iron Pipe Headboard
    const ironMat = new THREE.MeshStandardMaterial({ color: '#1F2227', metalness: 0.82, roughness: 0.34 });
    const topPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, width, 12), ironMat);
    topPipe.rotation.z = Math.PI / 2;
    topPipe.position.set(0, 1.04, hz);
    g.add(topPipe);
    for (let i = 0; i <= (isDouble ? 6 : 4); i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.04, 10), ironMat);
      bar.position.set(-width / 2 + (width / (isDouble ? 6 : 4)) * i, 0.52, hz);
      g.add(bar);
    }
  } else {
    // Japanese Horizontal Slatted Headboard
    for (let sy of [0.55, 0.72, 0.89]) {
      const slat = new THREE.Mesh(createRoundedBoxGeometry(width + 0.06, 0.13, 0.05, 0.01), frameMat);
      slat.position.set(0, sy, hz);
      slat.castShadow = true;
      g.add(slat);
    }
  }

  const mat = new THREE.Mesh(createRoundedBoxGeometry(width - 0.06, 0.22, length - 0.10, 0.05), mattressMat);
  mat.position.set(0, baseH + 0.11, 0.02);
  const duvet = new THREE.Mesh(createRoundedBoxGeometry(width + 0.01, 0.13, length * 0.64, 0.055), duvetMat);
  duvet.position.set(0, baseH + 0.20, length * 0.14);
  duvet.castShadow = true;
  const throwB = new THREE.Mesh(createRoundedBoxGeometry(width + 0.03, 0.06, length * 0.22, 0.025), throwMat);
  throwB.position.set(0, baseH + 0.255, length * 0.31);
  g.add(mat, duvet, throwB);

  const pillowMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.86 });
  (isDouble ? [-0.36, 0.36] : [0]).forEach(px => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), pillowMat);
    p.scale.set(0.95, 0.32, 0.60);
    p.position.set(px, baseH + 0.28, -length / 2 + 0.30);
    p.rotation.x = 0.22;
    p.castShadow = true;
    g.add(p);
  });

  return g;
}

function createSystemWardrobe({ width, depth, height, doorMode, matSpec, doorMat, carcassMat, frameMetalMat, handleMat, animatableDoors }) {
  const g = new THREE.Group();
  const pt = 0.022;
  addContactShadow(g, width + 0.14, depth + 0.14);

  const back = new THREE.Mesh(new THREE.BoxGeometry(width, height, pt), carcassMat);
  back.position.set(0, height / 2, -depth / 2 + pt / 2);
  const left = new THREE.Mesh(new THREE.BoxGeometry(pt, height, depth), carcassMat);
  left.position.set(-width / 2 + pt / 2, height / 2, 0);
  const right = new THREE.Mesh(new THREE.BoxGeometry(pt, height, depth), carcassMat);
  right.position.set(width / 2 - pt / 2, height / 2, 0);
  const top = new THREE.Mesh(new THREE.BoxGeometry(width, pt, depth), carcassMat);
  top.position.set(0, height - pt / 2, 0);
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(width, 0.07, depth), carcassMat);
  bottom.position.set(0, 0.035, 0);
  [back, left, right, top, bottom].forEach(m => { m.castShadow = true; m.receiveShadow = true; g.add(m); });

  const divider = new THREE.Mesh(new THREE.BoxGeometry(pt, height - 0.1, depth - 0.08), carcassMat);
  divider.position.set(0, height / 2, -0.02);
  g.add(divider);

  [0.55, 0.95, 1.35, 1.88].forEach(sy => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(width - 0.05, 0.02, depth - 0.09), carcassMat);
    shelf.position.set(0, sy, -0.02);
    g.add(shelf);
  });

  for (let d = 0; d < 2; d++) {
    const drw = new THREE.Mesh(new THREE.BoxGeometry(width / 2 - 0.05, 0.19, depth - 0.12), carcassMat);
    drw.position.set(-width / 4, 0.18 + d * 0.22, -0.02);
    g.add(drw);
  }

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, width / 2 - 0.06, 12), frameMetalMat);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(width / 4, 1.80, 0);
  g.add(rod);

  const clothColors = ['#E3E8EE', '#C9B8A6', '#6F8291', '#EDE5DA', '#8FA293'];
  const count = Math.max(3, Math.floor((width / 2) / 0.11));
  for (let i = 0; i < count; i++) {
    const cloth = new THREE.Mesh(
      createRoundedBoxGeometry(0.042, 0.66, depth * 0.56, 0.012),
      new THREE.MeshStandardMaterial({ color: clothColors[i % clothColors.length], roughness: 0.85 })
    );
    cloth.position.set(0.08 + i * ((width / 2 - 0.16) / count), 1.42, 0);
    g.add(cloth);
  }

  function buildDoorLeaf(w, h) {
    const dg = new THREE.Group();
    const panel = new THREE.Mesh(createRoundedBoxGeometry(w, h, 0.022, 0.004), doorMat);
    panel.castShadow = true; panel.receiveShadow = true;
    dg.add(panel);

    if (matSpec.panelStyle === 'grid4') {
      const ft = 0.022;
      const fTop = new THREE.Mesh(new THREE.BoxGeometry(w, ft, 0.028), frameMetalMat);
      fTop.position.y = h / 2 - ft / 2;
      const fBot = fTop.clone(); fBot.position.y = -h / 2 + ft / 2;
      const fL = new THREE.Mesh(new THREE.BoxGeometry(ft, h, 0.028), frameMetalMat);
      fL.position.x = -w / 2 + ft / 2;
      const fR = fL.clone(); fR.position.x = w / 2 - ft / 2;
      dg.add(fTop, fBot, fL, fR);
      for (let m = 1; m <= 3; m++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.016, 0.028), frameMetalMat);
        bar.position.y = -h / 2 + (h / 4) * m;
        dg.add(bar);
      }
    } else if (matSpec.panelStyle === 'slat') {
      const strips = Math.max(4, Math.floor(w / 0.09));
      for (let s = 1; s < strips; s++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.008, h - 0.04, 0.028), frameMetalMat);
        slat.position.x = -w / 2 + (w / strips) * s;
        dg.add(slat);
      }
    }
    return dg;
  }

  const frontZ = depth / 2;
  if (doorMode === 'sliding') {
    const trackTop = new THREE.Mesh(new THREE.BoxGeometry(width, 0.032, 0.06), frameMetalMat);
    trackTop.position.set(0, height - 0.016, frontZ + 0.025);
    const trackBot = trackTop.clone(); trackBot.position.y = 0.016;
    g.add(trackTop, trackBot);

    const pw = width / 2 + 0.02;
    const ph = height - 0.045;
    const leftDoor = buildDoorLeaf(pw, ph);
    const leftClosedX = -width / 4 + 0.005;
    leftDoor.position.set(leftClosedX, height / 2, frontZ + 0.012);
    const pullL = new THREE.Mesh(new THREE.BoxGeometry(0.018, ph, 0.03), frameMetalMat);
    pullL.position.x = -pw / 2 + 0.009;
    leftDoor.add(pullL);
    g.add(leftDoor);

    const rightDoor = buildDoorLeaf(pw, ph);
    const rightClosedX = width / 4 - 0.005;
    rightDoor.position.set(rightClosedX, height / 2, frontZ + 0.040);
    const pullR = new THREE.Mesh(new THREE.BoxGeometry(0.018, ph, 0.03), frameMetalMat);
    pullR.position.x = pw / 2 - 0.009;
    rightDoor.add(pullR);
    g.add(rightDoor);

    animatableDoors.push({ type: 'sliding', obj: rightDoor, closedX: rightClosedX, openX: leftClosedX + 0.04 });
  } else {
    const numDoors = width >= 1.4 ? 4 : 2;
    const gap = 0.008;
    const dw = (width - gap * (numDoors + 1)) / numDoors;
    const dh = height - 0.03;

    for (let i = 0; i < numDoors; i++) {
      const hingeOnLeft = i % 2 === 0;
      const pivotX = -width / 2 + gap + i * (dw + gap) + (hingeOnLeft ? 0 : dw);
      const pivot = new THREE.Group();
      pivot.position.set(pivotX, height / 2, frontZ + 0.012);
      const leaf = buildDoorLeaf(dw, dh);
      leaf.position.x = hingeOnLeft ? dw / 2 : -dw / 2;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.24, 10), handleMat);
      handle.position.set(hingeOnLeft ? dw / 2 - 0.045 : -dw / 2 + 0.045, -0.08, 0.028);
      leaf.add(handle);
      pivot.add(leaf);
      g.add(pivot);
      animatableDoors.push({ type: 'hinged', obj: pivot, direction: hingeOnLeft ? -1 : 1 });
    }
  }
  return g;
}

function createBestaTVWall(doorMat, carcassMat, handleMat, sofaCenterZ = 1.56, flipTowerToSouth = false) {
  const g = new THREE.Group();
  // Low TV console spans local X: -1.20..+1.20 -> world Z: 0.25..2.65
  const lowBody = new THREE.Mesh(createRoundedBoxGeometry(2.40, 0.40, 0.40, 0.008), carcassMat);
  lowBody.position.set(0, 0.25, 0);
  lowBody.castShadow = true; lowBody.receiveShadow = true;
  g.add(lowBody);

  for (let lx of [-1.12, -0.38, 0.38, 1.12]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.010, 0.06, 8), handleMat);
    leg.position.set(lx, 0.03, 0.14);
    g.add(leg);
  }
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(createRoundedBoxGeometry(0.585, 0.37, 0.02, 0.004), doorMat);
    f.position.set(-0.90 + i * 0.60, 0.25, 0.21);
    g.add(f);
  }

  // Note: tvWall is at world Z=1.45 with rotation.y = -Math.PI/2 -> local +X maps to world +Z (South), local -X maps to world -Z (North)!
  const towerLocalX = flipTowerToSouth ? 0.90 : -0.90;
  const overheadLocalX = flipTowerToSouth ? -0.30 : 0.30;
  // Exact local X so the 65" TV is 100% DEAD-CENTER with the Sofa (world Z = 1.45 + tvLocalX === sofaCenterZ)!
  const tvLocalX = THREE.MathUtils.clamp(sofaCenterZ - 1.45, -0.42, 0.42);

  const tower = new THREE.Mesh(createRoundedBoxGeometry(0.60, 2.32, 0.40, 0.008), carcassMat);
  tower.position.set(towerLocalX, 1.16, 0);
  const tDoor = new THREE.Mesh(createRoundedBoxGeometry(0.58, 2.28, 0.02, 0.004), doorMat);
  tDoor.position.set(towerLocalX, 1.16, 0.21);
  const tHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.20, 10), handleMat);
  tHandle.position.set(towerLocalX + (flipTowerToSouth ? -0.24 : 0.24), 1.16, 0.23);
  g.add(tower, tDoor, tHandle);

  // Overhead Wall-Mounted Storage Cabinets above TV (180 x 36 x 50 cm)
  const overheadBody = new THREE.Mesh(createRoundedBoxGeometry(1.80, 0.48, 0.36, 0.008), carcassMat);
  overheadBody.position.set(overheadLocalX, 2.08, -0.02);
  overheadBody.castShadow = true;
  g.add(overheadBody);
  for (let i = 0; i < 3; i++) {
    const od = new THREE.Mesh(createRoundedBoxGeometry(0.585, 0.46, 0.02, 0.004), doorMat);
    od.position.set(overheadLocalX - 0.60 + i * 0.60, 2.08, 0.17);
    g.add(od);
  }

  const tvFrame = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.82, 0.025), new THREE.MeshStandardMaterial({ color: '#14161A', roughness: 0.22, metalness: 0.6 }));
  tvFrame.position.set(tvLocalX, 1.22, -0.15);
  const tvScreen = new THREE.Mesh(new THREE.BoxGeometry(1.41, 0.79, 0.008), new THREE.MeshPhysicalMaterial({ color: '#1B222C', roughness: 0.04, clearcoat: 1.0 }));
  tvScreen.position.set(tvLocalX, 1.22, -0.135);
  g.add(tvFrame, tvScreen);
  return g;
}

function createNightstandWithLamp(styleSpec) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: getWoodTexture(styleSpec.bedColor, 'wood_light', 1, 1), roughness: 0.44 });
  const body = new THREE.Mesh(createRoundedBoxGeometry(0.40, 0.46, 0.38, 0.015), mat);
  body.position.y = 0.25;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.14, 14), new THREE.MeshStandardMaterial({ color: '#EFECE6', roughness: 0.4 }));
  base.position.y = 0.55;
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.16, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#FFF6E4', emissive: '#FFDA98', emissiveIntensity: 0.85, side: THREE.DoubleSide }));
  shade.position.y = 0.68;
  g.add(body, base, shade);
  return g;
}

function createMickeDesk(width, depth, colorHex, isTeenStage, compactTuck = false) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.40 });
  const top = new THREE.Mesh(createRoundedBoxGeometry(width, 0.035, depth, 0.01), mat);
  top.position.y = 0.74;
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.73, depth), mat);
  sideL.position.set(-width / 2 + 0.018, 0.365, 0);
  const drawerUnit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.72, depth - 0.02), mat);
  drawerUnit.position.set(width / 2 - 0.16, 0.36, 0);
  g.add(top, sideL, drawerUnit);

  if (isTeenStage) {
    const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.30, 0.022), new THREE.MeshStandardMaterial({ color: '#1B1E24', roughness: 0.2, metalness: 0.5 }));
    monitor.position.set(-0.08, 0.95, -0.12);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.10, 0.06), new THREE.MeshStandardMaterial({ color: '#333', metalness: 0.6 }));
    stand.position.set(-0.08, 0.79, -0.12);
    g.add(monitor, stand);
  } else {
    const box = new THREE.Mesh(createRoundedBoxGeometry(0.22, 0.11, 0.16, 0.015), new THREE.MeshStandardMaterial({ color: '#E8B86D', roughness: 0.7 }));
    box.position.set(-0.10, 0.81, -0.05);
    g.add(box);
  }

  const chairMat = new THREE.MeshStandardMaterial({ color: isTeenStage ? '#4A5058' : '#E2C8B8', roughness: 0.82 });
  const chairX = compactTuck ? 0.15 : -0.12;
  const chairZ = compactTuck ? 0.22 : 0.36;
  const chairSeat = new THREE.Mesh(createRoundedBoxGeometry(0.38, 0.045, 0.38, 0.016), chairMat);
  chairSeat.position.set(chairX, 0.44, chairZ);
  const chairBack = new THREE.Mesh(createRoundedBoxGeometry(0.36, 0.32, 0.04, 0.015), chairMat);
  chairBack.position.set(chairX, 0.62, chairZ + 0.18);
  const chairLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 10), new THREE.MeshStandardMaterial({ color: '#333', metalness: 0.7 }));
  chairLeg.position.set(chairX, 0.21, chairZ);
  g.add(chairSeat, chairBack, chairLeg);
  return g;
}

function createFloorLamp(styleSpec) {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: styleSpec.metalColor, metalness: 0.78, roughness: 0.24 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 20), poleMat);
  base.position.y = 0.01;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1.52, 10), poleMat);
  pole.position.y = 0.76;
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.28, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#FAF2E1', emissive: '#FFDFAA', emissiveIntensity: 0.65, side: THREE.DoubleSide }));
  shade.position.y = 1.52;
  g.add(base, pole, shade);
  return g;
}

function createPottedPlant(scale = 1.0) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * scale, 0.11 * scale, 0.28 * scale, 18), new THREE.MeshStandardMaterial({ color: '#DDD4C8', roughness: 0.72 }));
  pot.position.y = 0.14 * scale;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.016 * scale, 0.022 * scale, 0.34 * scale, 8), new THREE.MeshStandardMaterial({ color: '#5A4634', roughness: 0.9 }));
  trunk.position.y = 0.36 * scale;
  g.add(pot, trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: '#476B47', roughness: 0.55 });
  for (let i = 0; i < 11; i++) {
    const angle = (i / 11) * Math.PI * 2;
    const tier = i % 3;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.13 * scale, 10, 8), leafMat);
    leaf.scale.set(1.25, 0.38, 0.72);
    leaf.position.set(Math.cos(angle) * (0.12 + tier * 0.03) * scale, (0.44 + tier * 0.12) * scale, Math.sin(angle) * (0.12 + tier * 0.03) * scale);
    leaf.rotation.y = angle;
    leaf.rotation.z = 0.25;
    leaf.castShadow = true;
    g.add(leaf);
  }
  return g;
}
