import * as THREE from 'three';
import { buildIkeaMaterial, getContactShadowTexture, getPatternTexture, getWoodTexture } from './textures.js?v=5';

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

/**
 * Builds all real-dimension, collision-checked IKEA Taiwan furniture & essential appliances:
 * - Refrigerator (雙門冰箱) + METOD Appliance Tower (電器櫃含電飯鍋、微波爐、快煮壺)
 * - Genuinely distinct 3D silhouettes per style (Sofas, Tables, Dining+Pendant, Beds, Accent Racks)
 * - Dual-Mode System Wardrobes (Sliding vs. Hinged) + Real NT$ pricing
 */
export function createApartmentFurniture(styleSpec, matSpec, options) {
  const { doorMode, syncInteriorMat, stage } = options;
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
  const masterPax = createSystemWardrobe({
    width: 1.50, depth: 0.58, height: 2.32,
    doorMode, matSpec, doorMat, carcassMat, frameMetalMat, handleMat, animatableDoors
  });
  masterPax.position.set(3.41, 0, -0.41);
  masterPax.rotation.y = Math.PI;
  group.add(masterPax);

  const girlPax = createSystemWardrobe({
    width: 1.20, depth: 0.55, height: 2.30,
    doorMode, matSpec, doorMat, carcassMat, frameMetalMat, handleMat, animatableDoors
  });
  girlPax.position.set(2.155, 0, -3.42);
  girlPax.rotation.y = -Math.PI / 2;
  group.add(girlPax);

  const boyPax = createSystemWardrobe({
    width: 1.00, depth: 0.50, height: 2.01,
    doorMode, matSpec, doorMat, carcassMat, frameMetalMat, handleMat, animatableDoors
  });
  boyPax.position.set(0.96, 0, -1.45);
  boyPax.rotation.y = 0;
  group.add(boyPax);

  const entryPax = createSystemWardrobe({
    width: 1.60, depth: 0.35, height: 2.24,
    doorMode, matSpec, doorMat, carcassMat, frameMetalMat, handleMat, animatableDoors
  });
  entryPax.position.set(5.125, 0, 3.85);
  entryPax.rotation.y = Math.PI / 2;
  group.add(entryPax);

  const tvWall = createBestaTVWall(doorMat, carcassMat, handleMat);
  tvWall.position.set(5.96, 0, 1.45);
  tvWall.rotation.y = -Math.PI / 2;
  group.add(tvWall);

  // ==================== 2. ESSENTIAL KITCHEN APPLIANCES (冰箱 + 電器櫃 + 電飯鍋 + 微波爐) ====================
  // Placed cleanly along Boy's Room South Wall (X: 0.14..1.55, Z: 0.40..1.04)
  // -> 100% clear of Balcony sliding door (X=0) & 118 cm golden aisle to stove/sink (Z=2.24)!
  const applianceTower = createApplianceTower(doorMat, carcassMat, handleMat);
  applianceTower.position.set(0.50, 0, 0.65);
  group.add(applianceTower);

  const fridge = createRefrigerator(styleSpec);
  fridge.position.set(1.22, 0, 0.72);
  group.add(fridge);

  // ==================== 3. LIVING ROOM (STYLE-DISTINCT SOFA, COFFEE TABLE, RUG, DECOR) ====================
  const sofa = createStyledSofa(styleSpec);
  sofa.position.set(3.85, 0, 1.50);
  sofa.rotation.y = Math.PI / 2; // Faces East TV Wall (back at X=3.40)
  group.add(sofa);

  const coffeeTable = createStyledCoffeeTable(styleSpec);
  coffeeTable.position.set(4.88, 0, 1.50);
  group.add(coffeeTable);

  const rugMat = new THREE.MeshStandardMaterial({
    map: getPatternTexture('rug', styleSpec.rugColor, 1, 1),
    roughness: 0.94
  });
  const rug = new THREE.Mesh(createRoundedBoxGeometry(2.25, 0.016, 2.24, 0.006), rugMat);
  rug.position.set(4.65, 0.009, 1.50);
  rug.receiveShadow = true;
  group.add(rug);

  const lamp = createFloorLamp(styleSpec);
  lamp.position.set(3.85, 0, 0.25);
  group.add(lamp);

  const plant1 = createPottedPlant(1.18);
  plant1.position.set(5.76, 0, 0.24);
  group.add(plant1);

  // Style-Specific Extra Accent Piece (IVAR pine rack / Gold Arch Mirror / FJÄLLBO iron rack / Plant stand)
  const extraPiece = createStyleAccentPiece(styleSpec);
  if (extraPiece) {
    extraPiece.position.set(2.92, 0, 0.22);
    group.add(extraPiece);
  }

  // ==================== 4. DINING AREA (STYLE-DISTINCT TABLE, CHAIRS/BENCH, PENDANT) ====================
  // Centered cleanly at X=2.40, Z=1.35 between Fridge (X=1.56) and Sofa Back (X=3.40)
  const dining = createStyledDiningSet(styleSpec);
  dining.position.set(2.40, 0, 1.35);
  group.add(dining);

  // ==================== 5. MASTER BEDROOM (STYLE-DISTINCT HEADBOARD) ====================
  const masterBed = createStyledBed(1.56, 2.04, styleSpec.bedColor, styleSpec.beddingColor, styleSpec.accentWallColor, true, styleSpec.bedShape || 'japanese_platform', styleSpec.metalColor);
  masterBed.position.set(4.00, 0, -2.76);
  group.add(masterBed);

  const nightstand = createNightstandWithLamp(styleSpec);
  nightstand.position.set(2.84, 0, -3.54);
  group.add(nightstand);

  // ==================== 6. 5yo GIRL'S ROOM & 3yo BOY'S ROOM (10-YEAR GROWTH) ====================
  const girlBedColor = stage === 'now' ? '#F7F3EE' : styleSpec.bedColor;
  const girlBedding = stage === 'now' ? '#F2D5DC' : '#D9DCE4';
  const girlThrow = stage === 'now' ? '#E4A8B8' : styleSpec.accentWallColor;
  const girlBed = createStyledBed(0.96, 2.00, girlBedColor, girlBedding, girlThrow, false, 'zakka_spindle', styleSpec.metalColor);
  girlBed.position.set(0.32, 0, -2.36);
  girlBed.rotation.y = Math.PI / 2;
  group.add(girlBed);

  const girlDesk = createMickeDesk(1.05, 0.50, stage === 'now' ? '#F6F5F1' : styleSpec.diningColor, stage === 'future');
  girlDesk.position.set(0.78, 0, -3.76);
  group.add(girlDesk);

  const boyBedColor = stage === 'now' ? '#F4F5F7' : styleSpec.bedColor;
  const boyBedding = stage === 'now' ? '#C7DDF0' : '#7E90A3';
  const boyThrow = stage === 'now' ? '#7AA7D1' : styleSpec.accentWallColor;
  const boyBed = createStyledBed(0.96, 1.96, boyBedColor, boyBedding, boyThrow, false, 'japanese_platform', styleSpec.metalColor);
  boyBed.position.set(-0.23, 0, -0.72);
  group.add(boyBed);

  const boyDesk = createMickeDesk(0.73, 0.48, stage === 'now' ? '#F4F4F2' : '#3C4047', stage === 'future');
  boyDesk.position.set(1.08, 0, 0.02);
  boyDesk.rotation.y = Math.PI;
  group.add(boyDesk);

  // ==================== 7. ENTRYWAY BENCH & BALCONY ====================
  const bench = new THREE.Mesh(
    createRoundedBoxGeometry(0.32, 0.42, 0.72, 0.025),
    new THREE.MeshStandardMaterial({ map: getWoodTexture(styleSpec.diningColor, 'wood_light', 1, 1), roughness: 0.42 })
  );
  bench.position.set(6.04, 0.21, 3.75);
  bench.castShadow = true;
  group.add(bench);

  const washer = new THREE.Mesh(
    createRoundedBoxGeometry(0.62, 0.85, 0.62, 0.02),
    new THREE.MeshPhysicalMaterial({ color: '#F3F4F6', roughness: 0.22, clearcoat: 0.4 })
  );
  washer.position.set(-1.35, 0.425, 2.48);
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
    { room: '客廳', category: 'furniture', name: styleSpec.sofaSeries, dim: '依風格專屬造型（實木框 / L型貴妃 / 拉扣 / 鐵腳）', price: styleSpec.sofaPrice || 22990 },
    { room: '客廳', category: 'cabinet',   name: `BESTÅ 電視收納櫃 (${matSpec.name})`, dim: '寬 240 × 深 40 × 高 192 cm', price: bestaPrice },
    { room: '客廳', category: 'furniture', name: '風格茶几＋織紋地毯＋立燈＋裝飾件', dim: '雙圓子母桌 / 橢圓木桌 / 大理石金框 / 鐵網層架', price: 9490 },
    { room: '餐廳', category: 'furniture', name: styleSpec.diningSeries, dim: '圓餐桌 / 日式長凳組 / 歐式吊燈組 / 工業桌', price: styleSpec.diningPrice || 4999 },
    { room: '餐廳', category: 'furniture', name: '風格餐椅組＋造型主吊燈', dim: '四人座餐椅／長凳＋專屬吊燈', price: 9800 },
    { room: '廚房電器區', category: 'cabinet',   name: 'METOD 電器收納櫃（含抽盤）', dim: '寬 68 × 深 48 × 高 195 cm・擺放電飯鍋/微波爐/快煮壺', price: 12800 },
    { room: '廚房電器區', category: 'furniture', name: '雙門變頻大冰箱＋電飯鍋＋微波爐', dim: '冰箱 68×64×182 cm（走道保留 118 cm 寬）', price: 33400 },
    { room: '玄關', category: 'cabinet',   name: `PAX 淺款玄關鞋衣櫃 (${doorMode === 'sliding' ? '有拉門' : '推開門'})`, dim: '寬 160 × 深 35 × 高 224 cm (避開大門迴旋)', price: entryPaxPrice },
    { room: '夫妻主臥', category: 'furniture', name: styleSpec.bedSeries, dim: '雙人標準 150 × 200 cm（專屬風格床頭板）', price: styleSpec.bedPrice || 9990 },
    { room: '夫妻主臥', category: 'cabinet',   name: `PAX 系統衣櫃 #${matSpec.id} ${matSpec.name}`, dim: `寬 150 × 深 58 × 高 232 cm (${doorMode === 'sliding' ? '有拉門版' : '推開門版'})`, price: masterPaxPrice },
    { room: '5歲女孩房', category: 'furniture', name: 'SLÄKT 單人床框附收納子床 (90×200)', dim: '靠西牆橫擺・房門 90° 全開不碰撞', price: 8999 },
    { room: '5歲女孩房', category: 'furniture', name: stage === 'now' ? 'MICKE 成長書桌 105×50＋兒童椅' : 'MICKE 青少年書桌 105×50＋電腦椅', dim: '靠北窗採光・書桌 NT$ 4,499＋座椅', price: 6489 },
    { room: '5歲女孩房', category: 'cabinet',   name: `PAX / SMÅSTAD 衣櫃 (${doorMode === 'sliding' ? '有拉門' : '推開門'})`, dim: '寬 120 × 深 55 × 高 230 cm', price: girlPaxPrice },
    { room: '3歲男孩房', category: 'furniture', name: 'SLÄKT 單人床框附收納子床 (90×196)', dim: '靠西牆直擺・留 52 cm 房門開門緩衝', price: 8999 },
    { room: '3歲男孩房', category: 'furniture', name: stage === 'now' ? 'MICKE 精巧書桌 73×50＋兒童椅' : 'MICKE 精巧書桌 73×50＋電競椅', dim: '東南角獨立區・書桌 NT$ 2,499＋座椅', price: 4489 },
    { room: '3歲男孩房', category: 'cabinet',   name: `SMÅSTAD / PAX 衣櫃 (${doorMode === 'sliding' ? '有拉門' : '推開門'})`, dim: '寬 100 × 深 50 × 高 201 cm', price: boyPaxPrice }
  ];

  return { group, animatableDoors, furnitureList };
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
    // Protruding Chaise Lounge Extension on Left (North side of living room!)
    const chaiseBase = new THREE.Mesh(createRoundedBoxGeometry(0.76, 0.24, 0.72, 0.05), fabricMat);
    chaiseBase.position.set(-0.62, 0.22, 0.74);
    const chaiseCushion = new THREE.Mesh(createRoundedBoxGeometry(0.74, 0.17, 0.72, 0.055), fabricMat);
    chaiseCushion.position.set(-0.62, 0.40, 0.74);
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
    // Rectangular Dining Table oriented North-South (78 cm wide x 134 cm long) for clean kitchen/living flow!
    addContactShadow(g, 1.25, 1.75);
    const top = new THREE.Mesh(createRoundedBoxGeometry(0.78, 0.04, 1.34, 0.014), woodMat);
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

function createBestaTVWall(doorMat, carcassMat, handleMat) {
  const g = new THREE.Group();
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

  const tower = new THREE.Mesh(createRoundedBoxGeometry(0.60, 1.90, 0.40, 0.008), carcassMat);
  tower.position.set(-0.90, 0.98, 0);
  const tDoor = new THREE.Mesh(createRoundedBoxGeometry(0.58, 1.86, 0.02, 0.004), doorMat);
  tDoor.position.set(-0.90, 0.98, 0.21);
  const tHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.20, 10), handleMat);
  tHandle.position.set(-0.66, 0.98, 0.23);
  g.add(tower, tDoor, tHandle);

  const tvFrame = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.82, 0.025), new THREE.MeshStandardMaterial({ color: '#14161A', roughness: 0.22, metalness: 0.6 }));
  tvFrame.position.set(0.32, 1.22, -0.15);
  const tvScreen = new THREE.Mesh(new THREE.BoxGeometry(1.41, 0.79, 0.008), new THREE.MeshPhysicalMaterial({ color: '#1B222C', roughness: 0.04, clearcoat: 1.0 }));
  tvScreen.position.set(0.32, 1.22, -0.135);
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

function createMickeDesk(width, depth, colorHex, isTeenStage) {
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
  const chairSeat = new THREE.Mesh(createRoundedBoxGeometry(0.38, 0.045, 0.38, 0.016), chairMat);
  chairSeat.position.set(-0.12, 0.44, 0.36);
  const chairBack = new THREE.Mesh(createRoundedBoxGeometry(0.36, 0.32, 0.04, 0.015), chairMat);
  chairBack.position.set(-0.12, 0.62, 0.54);
  const chairLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 10), new THREE.MeshStandardMaterial({ color: '#333', metalness: 0.7 }));
  chairLeg.position.set(-0.12, 0.21, 0.36);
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
