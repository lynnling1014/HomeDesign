import * as THREE from 'three';

const textureCache = new Map();

function createCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function hexToRgb(hex) {
  const c = new THREE.Color(hex);
  return { r: Math.round(c.r * 255), g: Math.round(c.g * 255), b: Math.round(c.b * 255) };
}

function clamp(v, min = 0, max = 255) {
  return Math.max(min, Math.min(max, Math.round(v)));
}

/**
 * Generates realistic wood plank / veneer diffuse + bump texture pair
 */
export function getWoodTexture(baseHex, variant = 'wood_light', repeatX = 2, repeatY = 2) {
  const key = `wood_${baseHex}_${variant}_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = createCanvas(512, 512);
  const ctx = canvas.getContext('2d');
  const base = hexToRgb(baseHex);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  const isHerringbone = variant === 'herringbone';
  const grainIntensity = variant === 'wood_walnut' ? 28 : variant === 'wood_dark' ? 22 : 15;

  if (isHerringbone) {
    const pw = 64;
    const ph = 18;
    for (let y = -64; y < 576; y += ph) {
      for (let x = -64; x < 576; x += pw) {
        const shift = (((Math.floor(x / pw) * 7 + Math.floor(y / ph) * 13) % 5) - 2) * 7;
        ctx.fillStyle = `rgb(${clamp(base.r + shift)},${clamp(base.g + shift)},${clamp(base.b + shift)})`;
        ctx.fillRect(x, y, pw - 1.5, ph - 1.5);
        // Subtle grain inside each parquet block
        ctx.fillStyle = 'rgba(40,22,8,0.06)';
        ctx.fillRect(x + 2, y + 4, pw - 6, 2);
        ctx.fillRect(x + 4, y + 10, pw - 10, 1.5);
        // Chamfered grout line
        ctx.strokeStyle = 'rgba(30,18,8,0.22)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x + 0.5, y + 0.5, pw - 1, ph - 1);
      }
    }
  } else {
    // Realistic wood floor planks with staggered seams & tonal variation
    const isFloor = repeatX >= 4;
    const plankCount = isFloor ? 6 : 1;
    const plankH = 512 / plankCount;

    for (let p = 0; p < plankCount; p++) {
      const y0 = p * plankH;
      const toneShift = isFloor ? ((p * 17) % 15) - 7 : 0;
      ctx.fillStyle = `rgb(${clamp(base.r + toneShift)},${clamp(base.g + toneShift)},${clamp(base.b + toneShift)})`;
      ctx.fillRect(0, y0, 512, plankH);

      // Organic wood fibers
      const lines = isFloor ? 70 : 380;
      for (let i = 0; i < lines; i++) {
        const y = y0 + Math.random() * plankH;
        const delta = (Math.random() - 0.5) * grainIntensity * 2;
        ctx.strokeStyle = `rgba(${clamp(base.r + delta)},${clamp(base.g + delta)},${clamp(base.b + delta)}, 0.42)`;
        ctx.lineWidth = 0.7 + Math.random() * 1.8;
        ctx.beginPath();
        ctx.moveTo(0, y);
        const wave = (Math.random() - 0.5) * 6;
        ctx.bezierCurveTo(170, y + wave, 340, y - wave, 512, y + (Math.random() - 0.5) * 3);
        ctx.stroke();
      }

      if (isFloor) {
        // Horizontal plank bevel seam
        ctx.fillStyle = 'rgba(25,15,6,0.26)';
        ctx.fillRect(0, y0, 512, 1.5);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(0, y0 + 1.5, 512, 1);
        // Staggered vertical end joint
        const jointX = ((p * 193 + 80) % 440) + 36;
        ctx.fillStyle = 'rgba(25,15,6,0.24)';
        ctx.fillRect(jointX, y0, 1.5, plankH);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates Marble, Concrete, Tile, Paper-Vertical, Fabric, Rug, or Deck textures
 */
export function getPatternTexture(type, baseHex, repeatX = 2, repeatY = 2) {
  const key = `pat_${type}_${baseHex}_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = createCanvas(512, 512);
  const ctx = canvas.getContext('2d');
  const base = hexToRgb(baseHex);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  if (type === 'marble') {
    for (let i = 0; i < 28; i++) {
      ctx.strokeStyle = `rgba(115,120,128,${0.07 + Math.random() * 0.14})`;
      ctx.lineWidth = 0.8 + Math.random() * 2.8;
      ctx.beginPath();
      let x = Math.random() * 512;
      let y = 0;
      ctx.moveTo(x, y);
      while (y < 512) {
        x += (Math.random() - 0.45) * 34;
        y += 24 + Math.random() * 24;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 510, 510);
  } else if (type === 'concrete') {
    for (let i = 0; i < 3600; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const d = (Math.random() - 0.5) * 18;
      ctx.fillStyle = `rgba(${clamp(base.r + d)},${clamp(base.g + d)},${clamp(base.b + d)},0.32)`;
      ctx.fillRect(x, y, 4 + Math.random() * 14, 4 + Math.random() * 14);
    }
  } else if (type === 'paper_vert') {
    for (let x = 0; x < 512; x += 4) {
      const d = (Math.random() - 0.5) * 14;
      ctx.fillStyle = `rgba(${clamp(base.r + d)},${clamp(base.g + d)},${clamp(base.b + d)},0.65)`;
      ctx.fillRect(x, 0, 2, 512);
    }
  } else if (type === 'tile') {
    const step = 128;
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= 512; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
    }
    for (let y = 0; y <= 512; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
    }
  } else if (type === 'fabric') {
    for (let y = 0; y < 512; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(0, y, 512, 1);
    }
    for (let x = 0; x < 512; x += 3) {
      ctx.fillStyle = x % 6 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(x, 0, 1, 512);
    }
  } else if (type === 'rug') {
    // Woven Scandinavian rug with subtle geometric lines & border
    for (let y = 0; y < 512; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(0, y, 512, 2);
    }
    ctx.strokeStyle = `rgba(${clamp(base.r - 45)},${clamp(base.g - 45)},${clamp(base.b - 45)},0.35)`;
    ctx.lineWidth = 8;
    ctx.strokeRect(22, 22, 468, 468);
    ctx.lineWidth = 2;
    for (let d = 64; d < 460; d += 64) {
      ctx.beginPath();
      ctx.moveTo(40, d); ctx.lineTo(472, d);
      ctx.stroke();
    }
  } else if (type === 'deck') {
    const plankH = 64;
    for (let y = 0; y < 512; y += plankH) {
      const d = (Math.random() - 0.5) * 16;
      ctx.fillStyle = `rgb(${clamp(base.r + d)},${clamp(base.g + d)},${clamp(base.b + d)})`;
      ctx.fillRect(0, y, 512, plankH - 5);
      ctx.fillStyle = '#332920';
      ctx.fillRect(0, y + plankH - 5, 512, 5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Generates minimalist modern wall art texture for living room / bedrooms
 */
export function getArtworkTexture(accentHex, bgHex = '#F6F3EC') {
  const key = `art_${accentHex}_${bgHex}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = createCanvas(256, 320);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 320);

  // Abstract organic arch & sun motif
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(128, 130, 56, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#2C2A28';
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.moveTo(45, 280);
  ctx.quadraticCurveTo(128, 145, 211, 280);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#C9A86A';
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(145, 170, 72, Math.PI * 0.2, Math.PI * 1.1);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Soft radial contact shadow texture placed beneath furniture for realistic grounded AO
 */
export function getContactShadowTexture() {
  const key = 'contact_shadow';
  if (textureCache.has(key)) return textureCache.get(key);

  const canvas = createCanvas(128, 128);
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.42)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Builds a Three.js MeshPhysicalMaterial for any of the 18 IKEA TW material definitions
 */
export function buildIkeaMaterial(matSpec, isVerticalDoor = true) {
  const params = {
    color: new THREE.Color(matSpec.color),
    roughness: matSpec.roughness,
    metalness: matSpec.metalness,
    clearcoat: matSpec.clearcoat,
    clearcoatRoughness: matSpec.clearcoat > 0.5 ? 0.06 : 0.32,
    envMapIntensity: matSpec.texture === 'mirror' ? 1.9 : matSpec.texture === 'gloss' ? 1.4 : 0.8
  };

  if (matSpec.texture.startsWith('wood_')) {
    const tex = getWoodTexture(matSpec.color, matSpec.texture, isVerticalDoor ? 1 : 2, isVerticalDoor ? 2 : 1);
    params.map = tex;
    params.bumpMap = tex;
    params.bumpScale = 0.004;
    params.color = new THREE.Color('#ffffff');
  } else if (matSpec.texture === 'paper_vert') {
    const tex = getPatternTexture('paper_vert', matSpec.color, 1, 2);
    params.map = tex;
    params.bumpMap = tex;
    params.bumpScale = 0.003;
    params.color = new THREE.Color('#ffffff');
  } else if (matSpec.texture === 'frosted') {
    params.transparent = true;
    params.opacity = matSpec.opacity;
    params.transmission = 0.30;
    params.thickness = 0.02;
    params.roughness = 0.22;
  }

  return new THREE.MeshPhysicalMaterial(params);
}

/**
 * Builds Floor Material with bump mapping for realistic light sheen
 */
export function buildFloorMaterial(styleSpec) {
  if (styleSpec.floorType === 'marble' || styleSpec.floorType === 'concrete') {
    const tex = getPatternTexture(styleSpec.floorType, styleSpec.floorColor, 4, 4);
    return new THREE.MeshPhysicalMaterial({
      map: tex,
      bumpMap: tex,
      bumpScale: styleSpec.floorType === 'marble' ? 0.002 : 0.006,
      roughness: styleSpec.floorType === 'marble' ? 0.14 : 0.55,
      clearcoat: styleSpec.floorType === 'marble' ? 0.65 : 0.05,
      metalness: 0.02
    });
  }
  const tex = getWoodTexture(styleSpec.floorColor, styleSpec.floorType, 5, 5);
  return new THREE.MeshPhysicalMaterial({
    map: tex,
    bumpMap: tex,
    bumpScale: 0.005,
    roughness: 0.36,
    clearcoat: 0.12,
    clearcoatRoughness: 0.35,
    metalness: 0.01
  });
}
