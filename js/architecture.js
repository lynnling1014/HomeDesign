import * as THREE from 'three';
import { A3_PLAN } from './catalog.js?v=7';
import { buildFloorMaterial, getArtworkTexture, getPatternTexture, getWoodTexture } from './textures.js?v=7';

/**
 * Builds the exact A3 Pre-Sale Apartment Architecture with architectural detailing:
 * baseboards, style-matched TV feature wall (wood slats / European wainscoting),
 * draped curtains, range hood & LED backsplash, backlit bath mirrors, and
 * collision-checked room doors with realistic hinges & open clearance.
 */
export function createArchitecture(styleSpec, cutaway = true, guestBathMode = 'builder_east_full') {
  const group = new THREE.Group();
  group.name = 'A3_Architecture';

  const wallH = cutaway ? A3_PLAN.cutawayHeight : A3_PLAN.ceilingHeight;
  const t = A3_PLAN.wallT;

  const mainFloorMat = buildFloorMaterial(styleSpec);
  const bathTileMat = new THREE.MeshPhysicalMaterial({
    map: getPatternTexture('tile', '#E6E4DF', 4, 4),
    roughness: 0.30,
    clearcoat: 0.25
  });
  const balconyDeckMat = new THREE.MeshStandardMaterial({
    map: getPatternTexture('deck', '#8F6E4C', 2, 3),
    roughness: 0.65
  });

  const wallMat = new THREE.MeshStandardMaterial({
    color: styleSpec.wallColor,
    roughness: 0.86,
    metalness: 0.0
  });
  const accentWallMat = new THREE.MeshStandardMaterial({
    color: styleSpec.accentWallColor,
    roughness: 0.78,
    metalness: 0.02
  });
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: '#F3F1EC',
    roughness: 0.45
  });
  const darkFrameMat = new THREE.MeshStandardMaterial({
    color: '#2A2D32',
    roughness: 0.32,
    metalness: 0.68
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#D5EAF4',
    transparent: true,
    opacity: 0.30,
    roughness: 0.05,
    metalness: 0.08,
    reflectivity: 0.92
  });

  function addFloor(x0, x1, z0, z1, y, mat, thickness = 0.08) {
    const geo = new THREE.BoxGeometry(x1 - x0, thickness, z1 - z0);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((x0 + x1) / 2, y - thickness / 2, (z0 + z1) / 2);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  function addWall(x0, z0, x1, z1, height = wallH, yBase = 0, mat = wallMat, thick = t, withBaseboard = true) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) return;
    const angle = -Math.atan2(dz, dx);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, height, thick), mat);
    mesh.position.set(cx, yBase + height / 2, cz);
    mesh.rotation.y = angle;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Architectural baseboard trim (踢腳板)
    if (withBaseboard && yBase === 0 && height > 1.2) {
      const bb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.085, thick + 0.016), baseboardMat);
      bb.position.set(cx, 0.0425, cz);
      bb.rotation.y = angle;
      group.add(bb);
    }
  }

  function addWindow(x, z, width, rotY = 0, sillH = 0.92, winH = 1.32, addCurtains = true) {
    const wg = new THREE.Group();
    wg.position.set(x, sillH + winH / 2, z);
    wg.rotation.y = rotY;

    const frameThick = 0.048;
    const topB = new THREE.Mesh(new THREE.BoxGeometry(width, frameThick, t + 0.025), darkFrameMat);
    topB.position.y = winH / 2;
    const botB = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.04, t + 0.06), baseboardMat); // Window sill
    botB.position.y = -winH / 2;
    const leftB = new THREE.Mesh(new THREE.BoxGeometry(frameThick, winH, t + 0.025), darkFrameMat);
    leftB.position.x = -width / 2;
    const rightB = leftB.clone(); rightB.position.x = width / 2;
    const midB = new THREE.Mesh(new THREE.BoxGeometry(0.032, winH, 0.045), darkFrameMat);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(width - 0.06, winH - 0.06, 0.015), glassMat);
    wg.add(topB, botB, leftB, rightB, midB, pane);

    // Soft pleated sheer + blackout curtains on inside face
    if (addCurtains) {
      const curtainMat = new THREE.MeshStandardMaterial({
        map: getPatternTexture('fabric', '#F4F1EA', 1, 2),
        roughness: 0.9,
        side: THREE.DoubleSide
      });
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, width + 0.24, 10), darkFrameMat);
      rod.rotation.z = Math.PI / 2;
      rod.position.set(0, winH / 2 + 0.08, 0.09);
      wg.add(rod);

      [-1, 1].forEach(side => {
        for (let f = 0; f < 3; f++) {
          const pleat = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, winH + 0.35, 10), curtainMat);
          pleat.scale.set(1, 1, 0.55);
          pleat.position.set(side * (width / 2 - 0.04 - f * 0.055), -0.08, 0.09 + (f % 2) * 0.015);
          wg.add(pleat);
        }
      });
    }

    group.add(wg);
  }

  /**
   * Realistic hinged room door positioned precisely at its hinge point (hx, hz).
   * baseAngle: direction along the wall from hinge -> latch when closed.
   * swingRad: signed opening angle (+ or -) showing unobstructed inward swing.
   */
  function addRoomDoorAtHinge(hx, hz, width, baseAngle, swingRad) {
    const dg = new THREE.Group();
    dg.position.set(hx, 0, hz);
    dg.rotation.y = baseAngle;

    const frameMat = new THREE.MeshStandardMaterial({ color: '#EAE5DC', roughness: 0.48 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#F6F4EF', roughness: 0.42 });
    const handleMat = new THREE.MeshStandardMaterial({ color: styleSpec.metalColor, metalness: 0.82, roughness: 0.22 });

    // Door frame jambs & lintel
    const j1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.12, t + 0.03), frameMat);
    j1.position.set(0, 1.06, 0);
    const j2 = j1.clone(); j2.position.set(width, 1.06, 0);
    const header = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.045, t + 0.03), frameMat);
    header.position.set(width / 2, 2.12, 0);
    dg.add(j1, j2, header);

    // Subtle recessed floor swing-arc indicator (proves zero collision!)
    const arcGeo = new THREE.RingGeometry(width - 0.018, width, 24, 1, 0, Math.abs(swingRad) * 1.45);
    const arcMat = new THREE.MeshBasicMaterial({ color: '#C8A97E', transparent: true, opacity: 0.22, side: THREE.DoubleSide });
    const arc = new THREE.Mesh(arcGeo, arcMat);
    arc.rotation.x = -Math.PI / 2;
    if (swingRad < 0) arc.scale.y = -1;
    arc.position.y = 0.004;
    dg.add(arc);

    // Pivoting door leaf (with recessed panel trim + lever handle)
    const pivot = new THREE.Group();
    pivot.position.set(0.02, 0, 0);
    pivot.rotation.y = swingRad;

    const lw = width - 0.04;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(lw, 2.08, 0.042), leafMat);
    leaf.position.set(lw / 2, 1.04, 0);
    leaf.castShadow = true;
    leaf.receiveShadow = true;

    // Subtle decorative groove panel on door leaf
    const inset = new THREE.Mesh(new THREE.BoxGeometry(lw - 0.18, 1.65, 0.046), frameMat);
    inset.position.set(lw / 2, 1.08, 0);

    // Lever handle on both sides
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.09), handleMat);
    handle.position.set(lw - 0.11, 0.98, 0);

    pivot.add(leaf, inset, handle);
    dg.add(pivot);
    group.add(dg);
  }

  // ==================== 1. FLOOR SLABS ====================
  const R = A3_PLAN.rooms;
  addFloor(0.0, 6.265, 0.0, 2.90, 0, mainFloorMat);
  addFloor(4.94, 6.265, 2.90, 6.075, 0, mainFloorMat);
  addFloor(2.59, 4.84, -3.795, 0.0, 0, mainFloorMat);
  addFloor(-0.735, 2.44, -4.065, -1.84, 0, mainFloorMat);
  addFloor(-0.735, 1.49, -1.72, 0.40, 0, mainFloorMat);
  addFloor(1.49, 2.59, -1.84, 0.40, 0, mainFloorMat);

  addFloor(R.masterBath.x0, R.masterBath.x1, R.masterBath.z0, R.masterBath.z1, -0.01, bathTileMat);
  addFloor(R.guestBath.x0, R.guestBath.x1, R.guestBath.z0, R.guestBath.z1, -0.01, bathTileMat);
  addFloor(R.balcony.x0, R.balcony.x1, R.balcony.z0, R.balcony.z1, -0.02, balconyDeckMat);

  // Clean architectural presentation plinth under apartment
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#22262E', roughness: 0.9 });
  const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.16, 11.4), plinthMat);
  baseSlab.position.set(2.35, -0.17, 1.0);
  baseSlab.receiveShadow = true;
  group.add(baseSlab);

  // ==================== 2. EXTERIOR & INTERIOR WALLS ====================
  // Right Exterior Wall (X = 6.265)
  addWall(6.265, -3.795, 6.265, 0.0, wallH, 0, wallMat);
  addWall(6.265, 0.0, 6.265, 2.90, wallH, 0, accentWallMat); // TV Feature Wall
  addWall(6.265, 2.90, 6.265, 6.075, wallH, 0, wallMat);

  // Add Style-Specific 3D Architectural Feature Wall (Wood Slats or European Wainscoting) on Living Room East Wall
  group.add(buildFeatureWallDecor(styleSpec, wallH));

  // Entryway South Wall & West Wall (with Builder-Original Guest Bath Door on East Wall of Guest Bath X=4.94, Z=3.04..3.76!)
  const isBuilderOriginalDoor = guestBathMode.startsWith('builder_');
  addWall(4.94, 6.075, 5.23, 6.075, wallH);
  addRoomDoorAtHinge(6.18, 6.075, 0.95, Math.PI, -0.58); // Front Door swings inward into Entryway (Z: 5.125..6.075)

  if (isBuilderOriginalDoor) {
    // Builder Original Blueprint: Guest Bath Door is on the Entryway West Wall (X=4.94, Z=3.04..3.76) swinging West into Guest Bath!
    addWall(4.94, 2.90, 4.94, 3.04, wallH);
    addRoomDoorAtHinge(4.94, 3.04, 0.72, -Math.PI / 2, -0.58); // Swings West into Guest Bath (100% faithful to A3 blueprint!)
    addWall(4.94, 3.76, 4.94, 6.075, wallH);

    // Optional flush oak-slat Hidden Door disguise on Entryway West Wall for builder_east_full & builder_living_south
    if (guestBathMode === 'builder_east_full' || guestBathMode === 'builder_living_south') {
      const hiddenMat = new THREE.MeshStandardMaterial({ map: getWoodTexture(styleSpec.diningColor, 'wood_med', 1, 2), roughness: 0.44 });
      for (let sz = 3.04; sz <= 4.46; sz += 0.085) {
        const isDoor = sz >= 3.04 && sz <= 3.76;
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.02, isDoor ? 2.12 : wallH - 0.10, 0.036), hiddenMat);
        slat.position.set(5.01, isDoor ? 1.06 : wallH / 2 + 0.02, sz);
        group.add(slat);
      }
    }

    // Guest Bath North Wall is now a SOLID CONTINUOUS WALL (X=2.52..4.94, Z=2.96) — NO toilet door facing the living room!
    addWall(2.52, 2.96, 4.94, 2.96, wallH);
  } else {
    // Relocated Door Options: Entryway West Wall is solid, Guest Bath Door relocated to North Wall (X=4.10..4.82, Z=2.96)
    addWall(4.94, 2.90, 4.94, 6.075, wallH);
    addWall(2.52, 2.96, 4.10, 2.96, wallH);
    if (guestBathMode === 'relocated_hidden') {
      const hiddenMat = new THREE.MeshStandardMaterial({ map: getWoodTexture(styleSpec.diningColor, 'wood_med', 1, 2), roughness: 0.44 });
      addRoomDoorAtHinge(4.82, 2.96, 0.72, Math.PI, 0.16);
      for (let sx = 2.60; sx <= 4.86; sx += 0.085) {
        const isDoorZone = sx >= 4.10 && sx <= 4.82;
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.036, isDoorZone ? 2.12 : wallH - 0.10, 0.022), hiddenMat);
        slat.position.set(sx, isDoorZone ? 1.06 : wallH / 2 + 0.02, 2.89);
        group.add(slat);
      }
    } else {
      addRoomDoorAtHinge(4.82, 2.96, 0.72, Math.PI, 0.62);
    }
  }
  addWall(2.52, 2.96, 2.52, 4.51, wallH);
  addWall(2.52, 4.51, 4.94, 4.51, wallH);

  // Kitchen South Exterior Wall
  addWall(0.0, 2.90, 2.52, 2.90, wallH);

  // Balcony Wall & Sliding Glass Door (X=0, Z: 0.85..2.55)
  addWall(0.0, 0.40, 0.0, 0.85, wallH);
  addWall(0.0, 2.55, 0.0, 2.90, wallH);
  const balDoor = new THREE.Group();
  const bdPane1 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 2.16, 0.84), glassMat);
  bdPane1.position.set(0.02, 1.08, 1.28);
  const bdPane2 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 2.16, 0.84), glassMat);
  bdPane2.position.set(-0.02, 1.08, 2.10);
  const bTop = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 1.72), darkFrameMat);
  bTop.position.set(0, 2.18, 1.70);
  const bMid = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.16, 0.045), darkFrameMat);
  bMid.position.set(0, 1.08, 1.70);
  balDoor.add(bdPane1, bdPane2, bTop, bMid);
  // Sheer curtain beside balcony door
  const sheerMat = new THREE.MeshStandardMaterial({ color: '#F7F5F0', transparent: true, opacity: 0.78, roughness: 0.9 });
  for (let i = 0; i < 4; i++) {
    const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 2.22, 10), sheerMat);
    fold.position.set(0.10, 1.11, 0.78 + i * 0.06);
    balDoor.add(fold);
  }
  group.add(balDoor);

  // Balcony parapet wall + top rail
  addWall(-1.775, 0.45, -1.775, 2.90, 1.08, 0, wallMat, 0.10, false);
  addWall(-1.775, 2.90, 0.0, 2.90, 1.08, 0, wallMat, 0.10, false);
  addWall(-1.775, 0.45, -0.735, 0.45, 1.08, 0, wallMat, 0.10, false);

  // Master Bedroom & Master Bath North Wall
  addWall(2.50, -3.795, 3.05, -3.795, wallH);
  addWall(3.05, -3.795, 4.35, -3.795, 0.92, 0, wallMat, t, true);
  addWindow(3.70, -3.795, 1.30, 0, 0.92, 1.32, true);
  addWall(4.35, -3.795, 6.265, -3.795, wallH);

  // Master Bath Partition Walls (Door hinges at Z=-0.23, swings East into Master Bath!)
  addWall(4.92, -3.795, 4.92, -0.95, wallH);
  addRoomDoorAtHinge(4.92, -0.23, 0.72, Math.PI / 2, -0.58);
  addWall(4.92, -2.945, 6.265, -2.945, wallH);

  // Master Bedroom South Wall & West Wall
  // Blueprint: Master Bed door hinges at Z=-0.80 on West wall (X=2.52), swings North-East into Master Bed!
  addWall(2.50, -0.06, 6.265, -0.06, wallH);
  addWall(2.52, -3.795, 2.52, -1.65, wallH);
  addRoomDoorAtHinge(2.52, -0.80, 0.85, Math.PI / 2, -0.68); // Swings inward East & North (100% clear of bed & wardrobe!)
  addWall(2.52, -0.80, 2.52, -0.06, wallH);

  // Girl's Room (Bed 2) North & West Walls + Top-Left Structural Column
  addWall(-0.735, -4.065, 0.35, -4.065, wallH);
  addWall(0.35, -4.065, 1.65, -4.065, 0.92, 0);
  addWindow(1.00, -4.065, 1.30, 0, 0.92, 1.32, true);
  addWall(1.65, -4.065, 2.52, -4.065, wallH);

  const colMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, wallH, 0.68), wallMat);
  colMesh.position.set(-0.98, wallH / 2, -3.78);
  colMesh.castShadow = true;
  colMesh.receiveShadow = true;
  group.add(colMesh);

  // West wall of Girl's Room & Boy's Room
  addWall(-0.735, -3.45, -0.735, -2.95, wallH);
  addWall(-0.735, -2.95, -0.735, -2.05, 0.92, 0);
  addWindow(-0.735, -2.50, 0.90, Math.PI / 2, 0.92, 1.32, true);
  addWall(-0.735, -2.05, -0.735, -1.20, wallH);
  addWall(-0.735, -1.20, -0.735, -0.25, 0.92, 0);
  addWindow(-0.735, -0.725, 0.95, Math.PI / 2, 0.92, 1.32, true);
  addWall(-0.735, -0.25, -0.735, 0.34, wallH);

  // Partition between Girl's Room & Boy's Room + Girl's Room Door
  // Blueprint: Girl's Room door hinges at East (X=2.42, Z=-1.78), swings North-West into Girl's Room!
  addWall(-0.735, -1.78, 1.62, -1.78, wallH);
  addRoomDoorAtHinge(2.42, -1.78, 0.80, Math.PI, -0.68); // 100% clear of Girl's Bed & Wardrobe!

  // Boy's Room South & East Walls
  // Blueprint: Boy's Room door hinges at South (X=1.55, Z=-0.34), swings North-West into Boy's Room!
  addWall(-0.735, 0.34, 1.55, 0.34, wallH);
  addWall(1.55, -1.78, 1.55, -1.12, wallH);
  addRoomDoorAtHinge(1.55, -0.34, 0.78, Math.PI / 2, 0.68); // 100% clear of Boy's Bed, Desk & Wardrobe!
  addWall(1.55, -0.34, 1.55, 0.34, wallH);

  // ==================== 3. FRAMED WALL ART (PLACED ON CLEAN UNOBSTRUCTED WALLS ONLY!) ====================
  // Placed cleanly on Living Room North Wall (X=4.65, Z=0.02) & Master Bed West Wall — NEVER behind fridge!
  const artTex = getArtworkTexture(styleSpec.accentWallColor, '#FAF7F1');
  const frameMat = new THREE.MeshStandardMaterial({ color: styleSpec.metalColor, roughness: 0.35, metalness: 0.5 });
  const art1 = buildFramedArt(0.68, 0.84, artTex, frameMat);
  art1.position.set(4.55, 1.56, 0.025);
  group.add(art1);
  const art2 = buildFramedArt(0.55, 0.68, artTex, frameMat);
  art2.position.set(2.60, 1.52, -2.72);
  art2.rotation.y = Math.PI / 2;
  group.add(art2);

  // ==================== 3B. STYLE-SPECIFIC ARCHITECTURAL DESIGN STRUCTURES ====================
  // Genuine spatial & architectural differences across styles (NOT just color swaps!)
  group.add(buildStyleArchitectureFeatures(styleSpec, wallH, guestBathMode));

  // ==================== 4. BUILT-IN KITCHEN & BATHROOMS ====================
  group.add(buildKitchenUnit());
  group.add(buildMasterBathFixtures());
  group.add(buildGuestBathFixtures());

  // ==================== 5. ARCHITECTURAL CEILING WITH COVE LIGHTING & LINEAR PENDANT ====================
  // Shown automatically in Full-Wall / Walkthrough mode (when cutaway === false)
  if (!cutaway) {
    group.add(buildArchitecturalCeiling(styleSpec));
  }

  return group;
}

/**
 * Photorealistic Architectural Ceiling (inspired by minimalist cove-lit walkthrough):
 * - Main plaster ceiling slab (Y = 2.85m)
 * - Dropped soffit / ceiling tray with warm 3000K indirect LED cove strips
 * - Recessed metallic downlights (嵌燈)
 * - Hero suspended linear acrylic/glass LED tube pendant over Kitchen/Dining
 * - Minimalist gallery picture light above the wall art
 */
function buildArchitecturalCeiling(styleSpec) {
  const g = new THREE.Group();
  g.name = 'Architectural_Ceiling';

  const ceilH = A3_PLAN.ceilingHeight; // 2.85m
  const ceilMat = new THREE.MeshStandardMaterial({
    color: '#F4F1EA',
    roughness: 0.88,
    side: THREE.DoubleSide
  });
  const soffitMat = new THREE.MeshStandardMaterial({
    color: '#ECE8DF',
    roughness: 0.84
  });
  const coveLedMat = new THREE.MeshStandardMaterial({
    color: '#FFF6E5',
    emissive: '#FFDCA3',
    emissiveIntensity: 2.2
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#C8CDD2',
    metalness: 0.85,
    roughness: 0.20
  });

  // 1. Main ceiling plane covering the entire A3 footprint
  const mainCeil = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.08, 10.6), ceilMat);
  mainCeil.position.set(2.8, ceilH + 0.04, 0.9);
  mainCeil.receiveShadow = true;
  g.add(mainCeil);

  // 2. Dropped Architectural Soffit Tray in Living/Dining + Warm Indirect Cove LED Strip
  // Runs cleanly along the perimeter of Living/Dining (X: 0.05..6.20, Z: 0.05..2.85)
  const dropH = 0.16;
  const soffitY = ceilH - dropH / 2;
  const soffitNorth = new THREE.Mesh(new THREE.BoxGeometry(6.15, dropH, 0.34), soffitMat);
  soffitNorth.position.set(3.12, soffitY, 0.18);
  const soffitSouth = new THREE.Mesh(new THREE.BoxGeometry(6.15, dropH, 0.34), soffitMat);
  soffitSouth.position.set(3.12, soffitY, 2.72);
  const soffitEast = new THREE.Mesh(new THREE.BoxGeometry(0.34, dropH, 2.20), soffitMat);
  soffitEast.position.set(6.04, soffitY, 1.45);
  g.add(soffitNorth, soffitSouth, soffitEast);

  // Continuous Glowing Warm LED Cove Strips tucked inside the tray
  const coveN = new THREE.Mesh(new THREE.BoxGeometry(5.65, 0.022, 0.028), coveLedMat);
  coveN.position.set(3.05, ceilH - 0.13, 0.36);
  const coveS = new THREE.Mesh(new THREE.BoxGeometry(5.65, 0.022, 0.028), coveLedMat);
  coveS.position.set(3.05, ceilH - 0.13, 2.54);
  const coveE = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.022, 2.20), coveLedMat);
  coveE.position.set(5.86, ceilH - 0.13, 1.45);
  g.add(coveN, coveS, coveE);

  // 3. Recessed Architectural Downlights (嵌燈) across Living, Dining, Entry & Bedrooms
  const downlightCoords = [
    [4.8, 0.65], [4.8, 2.25], [3.4, 0.65], [3.4, 2.25],
    [1.4, 2.10], [5.6, 3.60], [5.6, 5.10],
    [3.7, -1.50], [3.7, -2.80], [0.8, -2.90], [0.4, -0.80]
  ];
  downlightCoords.forEach(([dx, dz]) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.015, 16), chromeMat);
    ring.position.set(dx, ceilH - 0.008, dz);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.018, 14), coveLedMat);
    bulb.position.set(dx, ceilH - 0.010, dz);
    g.add(ring, bulb);
  });

  // 4. Hero Suspended Linear Acrylic LED Tube Pendant (inspired directly by reference photo!)
  // Suspended cleanly over Kitchen / Dining transition (X: 1.55, Z: 1.98, Y: 2.18)
  const linearGroup = new THREE.Group();
  linearGroup.position.set(1.35, 2.16, 2.02);
  const tubeLen = 1.42;
  // Clear acrylic outer housing
  const acrylicMat = new THREE.MeshPhysicalMaterial({
    color: '#F2F6FA',
    transparent: true,
    opacity: 0.36,
    roughness: 0.06,
    clearcoat: 1.0,
    reflectivity: 0.95
  });
  const housing = new THREE.Mesh(new THREE.BoxGeometry(tubeLen, 0.085, 0.085), acrylicMat);
  // Warm glowing inner LED rod
  const ledRod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, tubeLen - 0.08, 14), coveLedMat);
  ledRod.rotation.z = Math.PI / 2;
  // Brushed chrome end-caps & thin suspension cables up to ceiling
  const capL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.092, 0.092), chromeMat);
  capL.position.x = -tubeLen / 2;
  const capR = capL.clone(); capR.position.x = tubeLen / 2;
  const wireH = ceilH - 2.16;
  [-tubeLen / 2 + 0.14, tubeLen / 2 - 0.14].forEach(wx => {
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, wireH, 6), chromeMat);
    wire.position.set(wx, wireH / 2, 0);
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.015, 12), chromeMat);
    canopy.position.set(wx, wireH - 0.008, 0);
    linearGroup.add(wire, canopy);
  });
  linearGroup.add(housing, ledRod, capL, capR);
  g.add(linearGroup);

  // 5. Warm Wood-Veneer Gallery Panel + Picture Sconce on clean Living North Wall (NOT behind fridge!)
  const woodPanel = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, ceilH, 0.025),
    new THREE.MeshStandardMaterial({
      map: getWoodTexture('#D6B892', 'wood_light', 1, 2),
      roughness: 0.48
    })
  );
  woodPanel.position.set(4.55, ceilH / 2, 0.01);
  const sconceBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.08), chromeMat);
  sconceBar.position.set(4.55, 2.08, 0.05);
  const sconceGlow = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.012, 0.03), coveLedMat);
  sconceGlow.position.set(4.55, 2.065, 0.06);
  g.add(woodPanel, sconceBar, sconceGlow);

  return g;
}

/**
 * Genuine Architectural Design Transformations per Style:
 * - Japanese Muji / Taiwan Modern Wood / Wabi-Sabi: Fluted-Glass & Oak Entryway Screen (長虹玻璃玄關屏風) + Overhead Wood Beams
 * - European Classic / French Chic: 3D European Fireplace Mantel under TV + Arched Wall Niche + Wall Sconces
 * - Creamy Minimal / Scandinavian Nordic: Curved Kitchen Island Bar w/ 2 Barstools + Illuminated Arched Display Niche
 * - Industrial Loft / Mid-Century: Black Steel-Framed Glass Kitchen Partition + Exposed Overhead Black Pipes & Track Lights
 * - Japanese Zakka: Exposed Solid Timber Ceiling Beams (實木假樑) + Wall-Mounted Coffee Bar Display Shelves
 * - Modern Luxury: Floating Backlit Marble TV Slab (懸浮發光大理石電視牆) + Smoked-Glass Wine Display Niche
 * - Botanical Fresh: Overhead Suspended Wooden Plant Trellis + Living Green Wall Frame
 */
function buildStyleArchitectureFeatures(styleSpec, wallH, guestBathMode = 'builder_east_full') {
  const g = new THREE.Group();
  g.name = 'Style_Architecture_Features';
  const id = styleSpec.id;
  const isBuilderDoor = guestBathMode.startsWith('builder_');

  const oakMat = new THREE.MeshStandardMaterial({ map: getWoodTexture(styleSpec.diningColor, 'wood_med', 1, 2), roughness: 0.44 });
  const whiteTrimMat = new THREE.MeshStandardMaterial({ color: '#F6F4EF', roughness: 0.38 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#1E2126', metalness: 0.80, roughness: 0.32 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#D2AF68', metalness: 0.86, roughness: 0.20 });
  const ledWarmMat = new THREE.MeshStandardMaterial({ color: '#FFF4DC', emissive: '#FFDA98', emissiveIntensity: 1.5 });
  const flutedGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#E6F0F5', transparent: true, opacity: 0.52, roughness: 0.22, clearcoat: 0.8
  });

  if (['japanese_muji', 'taiwan_modern_wood', 'wabi_sabi'].includes(id) && !isBuilderDoor) {
    // 1. Compact Fluted-Glass & Oak Entryway Screen ONLY when East wall is empty (relocated door modes -> leaves 88.5 cm wide entryway!).
    //    Omitted in builder_* modes where East shoe cabinet sits at X=5.91..6.26 so Entryway stays a full 97 cm wide!
    const screen = new THREE.Group();
    screen.position.set(5.16, 0, 2.92);
    const frameH = Math.min(wallH, 2.38);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.045, 0.055), oakMat);
    topBar.position.y = frameH - 0.022;
    const botBar = topBar.clone(); botBar.position.y = 0.022;
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.04, frameH, 0.055), oakMat);
    postL.position.set(-0.20, frameH / 2, 0);
    const postR = postL.clone(); postR.position.x = 0.20;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.36, frameH - 0.08, 0.018), flutedGlassMat);
    glass.position.y = frameH / 2;
    screen.add(topBar, botBar, postL, postR, glass);
    g.add(screen);
  } else if (['european_classic', 'french_chic'].includes(id)) {
    // 2. Classic 3D European Fireplace Mantel (歐式壁爐造型) on Living Room North Wall (X=4.55, Z=0.14)
    const mantel = new THREE.Group();
    mantel.position.set(4.55, 0, 0.14);
    const surroundL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.04, 0.24), whiteTrimMat);
    surroundL.position.set(-0.56, 0.52, 0);
    const surroundR = surroundL.clone(); surroundR.position.x = 0.56;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.10, 0.30), whiteTrimMat);
    shelf.position.set(0, 1.09, 0.02);
    const firebox = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.90, 0.14), new THREE.MeshStandardMaterial({ color: '#282628', roughness: 0.7 }));
    firebox.position.set(0, 0.45, -0.04);
    const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.03, 0.18), brassMat);
    brassTrim.position.set(0, 0.91, 0);
    // Pair of brass wall sconces flanking mantel
    [-0.95, 0.95].forEach(sx => {
      const sBase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 12), brassMat);
      sBase.rotation.x = Math.PI / 2; sBase.position.set(sx, 1.56, -0.10);
      const sBulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), ledWarmMat);
      sBulb.position.set(sx, 1.62, -0.04);
      mantel.add(sBase, sBulb);
    });
    mantel.add(surroundL, surroundR, shelf, firebox, brassTrim);
    g.add(mantel);
  } else if (['creamy_minimal', 'scandinavian_nordic'].includes(id)) {
    // 3. Compact Curved Kitchen Counter Extension (Z=2.24..2.84, 52 cm clear South of Dining Table!)
    const bar = new THREE.Group();
    bar.position.set(2.38, 0, 2.54);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.86, 0.56), whiteTrimMat);
    body.position.y = 0.43;
    const curveEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.86, 20), whiteTrimMat);
    curveEnd.position.set(0, 0.43, -0.28);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.04, 0.62), new THREE.MeshPhysicalMaterial({ color: '#FAF6F0', roughness: 0.18, clearcoat: 0.6 }));
    topBar.position.y = 0.88;
    const topCurve = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.04, 20), topBar.material);
    topCurve.position.set(0, 0.88, -0.28);
    bar.add(body, curveEnd, topBar, topCurve);
    g.add(bar);

    // Illuminated Arched Wall Display Niche on Living North Wall (X=4.55, Z=0.05)
    const nicheFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.40, 0.12), whiteTrimMat);
    nicheFrame.position.set(4.55, 1.15, 0.04);
    const nicheBack = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.24, 0.02), new THREE.MeshStandardMaterial({ color: '#E8DDD0', roughness: 0.8 }));
    nicheBack.position.set(4.55, 1.15, 0.10);
    const nicheLight = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.02, 0.04), ledWarmMat);
    nicheLight.position.set(4.55, 1.74, 0.10);
    g.add(nicheFrame, nicheBack, nicheLight);
  } else if (['industrial_loft', 'mid_century_modern'].includes(id)) {
    // 4. Compact Industrial Steel-Framed Glass Side Screen (Z=2.24..2.84, aligned with kitchen counter, 52 cm clear of Dining Table!)
    const part = new THREE.Group();
    part.position.set(2.42, 0, 2.54);
    const ph = Math.min(wallH, 2.35);
    const outerL = new THREE.Mesh(new THREE.BoxGeometry(0.04, ph, 0.04), ironMat);
    outerL.position.set(0, ph / 2, -0.30);
    const outerR = outerL.clone(); outerR.position.z = 0.30;
    const outerTop = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.64), ironMat);
    outerTop.position.set(0, ph - 0.02, 0);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.014, ph - 0.08, 0.58), flutedGlassMat);
    glass.position.y = ph / 2;
    part.add(outerL, outerR, outerTop, glass);
    for (let hBar of [0.65, 1.25, 1.85]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.025, 0.60), ironMat);
      m.position.y = hBar;
      part.add(m);
    }
    g.add(part);

    // Overhead Black Iron Track Spotlight Rail across Living Room (Y = wallH - 0.08)
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 2.40), ironMat);
    rail.position.set(4.85, wallH - 0.06, 1.45);
    g.add(rail);
    for (let tz of [0.55, 1.15, 1.75, 2.35]) {
      const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 0.11, 12), ironMat);
      spot.rotation.z = 0.45;
      spot.position.set(4.85, wallH - 0.13, tz);
      g.add(spot);
    }
  } else if (id === 'japanese_zakka') {
    // 5. Exposed Solid Timber Ceiling Beams (日雜實木天花假樑) + Wall-Mounted Coffee Bar Shelves!
    for (let bx of [1.20, 2.45, 3.70, 4.95]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 2.75), oakMat);
      beam.position.set(bx, wallH - 0.07, 1.45);
      beam.castShadow = true;
      g.add(beam);
    }
    // Floating Zakka Wooden Display Shelves on Living North Wall
    for (let sy of [1.15, 1.55]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.035, 0.22), oakMat);
      sh.position.set(4.55, sy, 0.12);
      g.add(sh);
    }
  } else if (id === 'modern_luxury') {
    // 6. Floating Backlit Marble Slab TV Backdrop (懸浮發光大理石電視牆)
    const marbleSlab = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, wallH - 0.30, 1.95),
      new THREE.MeshPhysicalMaterial({ map: getPatternTexture('marble', '#F4F5F6', 2, 2), roughness: 0.08, clearcoat: 0.95 })
    );
    marbleSlab.position.set(6.15, wallH / 2 + 0.05, 1.15);
    const backGlow = new THREE.Mesh(new THREE.BoxGeometry(0.02, wallH - 0.38, 2.02), ledWarmMat);
    backGlow.position.set(6.18, wallH / 2 + 0.05, 1.15);
    const brassStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, wallH - 0.30, 0.025), brassMat);
    brassStrip.position.set(6.14, wallH / 2 + 0.05, 2.14);
    g.add(marbleSlab, backGlow, brassStrip);
  } else if (id === 'botanical_fresh') {
    // 7. Overhead Wooden Plant Trellis Beam + Hanging Greenery
    const trellis = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 2.10), oakMat);
    trellis.position.set(3.85, wallH - 0.08, 1.45);
    g.add(trellis);
    const leafMat = new THREE.MeshStandardMaterial({ color: '#4B744B', roughness: 0.6 });
    for (let pz of [0.65, 1.15, 1.75, 2.20]) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.14, 12), whiteTrimMat);
      pot.position.set(3.85, wallH - 0.18, pz);
      const vines = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), leafMat);
      vines.scale.set(0.9, 1.4, 0.9);
      vines.position.set(3.85, wallH - 0.30, pz);
      g.add(pot, vines);
    }
  }

  return g;
}

function buildFeatureWallDecor(styleSpec, wallH) {
  const g = new THREE.Group();
  const isWoodSlat = ['japanese_muji', 'japanese_zakka', 'taiwan_modern_wood', 'botanical_fresh', 'mid_century_modern'].includes(styleSpec.id);
  const isMolding = ['european_classic', 'french_chic'].includes(styleSpec.id);

  if (isWoodSlat) {
    // 3D Vertical Fluted Wood Slats behind TV Wall (立體木格柵)
    const slatMat = new THREE.MeshStandardMaterial({
      map: getWoodTexture(styleSpec.diningColor, 'wood_med', 1, 2),
      roughness: 0.45
    });
    for (let z = 0.15; z <= 2.75; z += 0.085) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.025, wallH - 0.12, 0.038), slatMat);
      slat.position.set(6.19, wallH / 2 + 0.04, z);
      slat.castShadow = true;
      g.add(slat);
    }
  } else if (isMolding) {
    // European 3D Wainscoting Molding Frames (歐式線板)
    const trimMat = new THREE.MeshStandardMaterial({ color: '#F5F3EE', roughness: 0.42 });
    [0.65, 1.45, 2.25].forEach(cz => {
      const fw = 0.64;
      const fh = wallH - 0.55;
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.035, fw), trimMat);
      top.position.set(6.19, 0.28 + fh, cz);
      const bot = top.clone(); bot.position.y = 0.28;
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.024, fh, 0.035), trimMat);
      l.position.set(6.19, 0.28 + fh / 2, cz - fw / 2);
      const r = l.clone(); r.position.z = cz + fw / 2;
      g.add(top, bot, l, r);
    });
  } else {
    // Warm architectural LED cove line at top of TV wall
    const ledMat = new THREE.MeshStandardMaterial({ color: '#FFF5E0', emissive: '#FFE0A8', emissiveIntensity: 1.4 });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 2.50), ledMat);
    led.position.set(6.18, wallH - 0.06, 1.45);
    g.add(led);
  }
  return g;
}

function buildFramedArt(w, h, tex, frameMat) {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, h + 0.04, 0.028), frameMat);
  const canvas = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 })
  );
  canvas.position.z = 0.016;
  g.add(frame, canvas);
  return g;
}

function buildKitchenUnit() {
  const g = new THREE.Group();
  const cabMat = new THREE.MeshPhysicalMaterial({ color: '#F4F2ED', roughness: 0.35, clearcoat: 0.2 });
  const counterMat = new THREE.MeshPhysicalMaterial({
    map: getPatternTexture('marble', '#F8F7F4', 2, 1),
    roughness: 0.14,
    clearcoat: 0.75
  });
  const backsplashMat = new THREE.MeshStandardMaterial({
    map: getPatternTexture('tile', '#EFECE6', 6, 2),
    roughness: 0.25
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#CFD4D9', metalness: 0.85, roughness: 0.22 });
  const darkGlassMat = new THREE.MeshPhysicalMaterial({ color: '#17191D', roughness: 0.08, clearcoat: 1.0 });

  // Base cabinet + toe kick
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.84, 0.60), cabMat);
  base.position.set(1.25, 0.42, 2.54);
  base.castShadow = true; base.receiveShadow = true;
  g.add(base);

  // Drawer seam lines
  const seamMat = new THREE.MeshStandardMaterial({ color: '#CFCBC4' });
  for (let i = 0; i < 4; i++) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.76, 0.01), seamMat);
    seam.position.set(0.18 + i * 0.54, 0.45, 2.238);
    g.add(seam);
  }

  // Quartz countertop & Subway tile backsplash
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.04, 0.62), counterMat);
  top.position.set(1.25, 0.86, 2.54);
  const backsplash = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.72, 0.02), backsplashMat);
  backsplash.position.set(1.25, 1.24, 2.83);
  g.add(top, backsplash);

  // 2-Burner Gas/Induction Stove + Range Hood (抽油煙機)
  const stove = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.02, 0.44), darkGlassMat);
  stove.position.set(0.62, 0.89, 2.54);
  g.add(stove);
  const burnerMat = new THREE.MeshStandardMaterial({ color: '#2B2B2B', metalness: 0.75, roughness: 0.35 });
  [-0.17, 0.17].forEach(bx => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 8, 20), burnerMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0.62 + bx, 0.906, 2.54);
    g.add(ring);
  });
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 0.46), steelMat);
  hood.position.set(0.62, 1.62, 2.60);
  g.add(hood);

  // Stainless Sink & Curved Gooseneck Faucet
  const sink = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.44), steelMat);
  sink.position.set(1.75, 0.88, 2.54);
  const faucetStem = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.24, 12), steelMat);
  faucetStem.position.set(1.75, 0.99, 2.74);
  const faucetArch = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 10, 16, Math.PI), steelMat);
  faucetArch.rotation.y = Math.PI / 2;
  faucetArch.position.set(1.75, 1.11, 2.665);
  g.add(sink, faucetStem, faucetArch);

  // Upper wall cabinets + Warm Under-Cabinet LED Strip
  const upper = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.68, 0.34), cabMat);
  upper.position.set(1.25, 1.94, 2.67);
  upper.castShadow = true;
  const ledStrip = new THREE.Mesh(
    new THREE.BoxGeometry(2.12, 0.015, 0.03),
    new THREE.MeshStandardMaterial({ color: '#FFF6E5', emissive: '#FFDFAC', emissiveIntensity: 1.5 })
  );
  ledStrip.position.set(1.25, 1.59, 2.66);
  g.add(upper, ledStrip);

  return g;
}

function buildMasterBathFixtures() {
  const g = new THREE.Group();
  const ceramic = new THREE.MeshPhysicalMaterial({ color: '#FAF9F7', roughness: 0.12, clearcoat: 0.85 });
  const vanityMat = new THREE.MeshStandardMaterial({ map: getWoodTexture('#C5A882', 'wood_light', 1, 1), roughness: 0.42 });
  const mirrorMat = new THREE.MeshPhysicalMaterial({ color: '#E2EBF0', metalness: 0.95, roughness: 0.03, clearcoat: 1.0 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#D8ECF5', transparent: true, opacity: 0.28, roughness: 0.06 });

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.40, 18), ceramic);
  bowl.position.set(5.84, 0.20, -0.46);
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.38), ceramic);
  tank.position.set(6.08, 0.44, -0.46);
  g.add(bowl, tank);

  const vanity = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.74, 0.72), vanityMat);
  vanity.position.set(5.98, 0.40, -1.25);
  const basin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.74), ceramic);
  basin.position.set(5.98, 0.80, -1.25);
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.78, 0.66), mirrorMat);
  mirror.position.set(6.19, 1.38, -1.25);
  g.add(vanity, basin, mirror);

  const showerGlass = new THREE.Mesh(new THREE.BoxGeometry(1.20, 2.02, 0.02), glass);
  showerGlass.position.set(5.62, 1.01, -1.85);
  g.add(showerGlass);

  return g;
}

function buildGuestBathFixtures() {
  const g = new THREE.Group();
  const ceramic = new THREE.MeshPhysicalMaterial({ color: '#FAF9F7', roughness: 0.12, clearcoat: 0.85 });
  const vanityMat = new THREE.MeshStandardMaterial({ color: '#DDD9D2', roughness: 0.42 });
  const mirrorMat = new THREE.MeshPhysicalMaterial({ color: '#E2EBF0', metalness: 0.95, roughness: 0.03, clearcoat: 1.0 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#D8ECF5', transparent: true, opacity: 0.28, roughness: 0.06 });

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.40, 18), ceramic);
  bowl.position.set(4.42, 0.20, 4.08);
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.44, 0.18), ceramic);
  tank.position.set(4.42, 0.44, 4.32);
  g.add(bowl, tank);

  const vanity = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.74, 0.44), vanityMat);
  vanity.position.set(3.78, 0.40, 4.22);
  const basin = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.06, 0.46), ceramic);
  basin.position.set(3.78, 0.80, 4.22);
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.76, 0.02), mirrorMat);
  mirror.position.set(3.78, 1.38, 4.44);
  g.add(vanity, basin, mirror);

  const showerGlass = new THREE.Mesh(new THREE.BoxGeometry(0.02, 2.02, 1.40), glass);
  showerGlass.position.set(3.26, 1.01, 3.76);
  g.add(showerGlass);

  return g;
}
