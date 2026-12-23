import * as THREE from 'three';

export interface FrameMaterialLibrary {
  carbon: THREE.MeshStandardMaterial;
  carbonTube: THREE.MeshStandardMaterial;
  carbonBox: THREE.MeshStandardMaterial;
  aluminum: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  dispose: () => void;
}

/**
 * Generates seamless 2x2 diagonal twill 3K carbon fiber textures
 * (color map in sRGB + linear bump and roughness maps).
 */
function createCarbonWeaveTextures(maxAnisotropy: number) {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const cell = 32; // 8x8 grid per tile -> repeats tightly for 3K twill look
  const cImg = cCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gx = Math.floor(x / cell);
      const gy = Math.floor(y / cell);
      const lx = (x % cell) / cell; // 0..1 inside strand
      const ly = (y % cell) / cell;

      // 2x2 twill pattern: (gx + gy) % 4 < 2 => horizontal fiber over vertical
      const phase = (gx + gy) % 4;
      const isHoriz = phase < 2;

      const u = isHoriz ? lx : ly;
      const v = isHoriz ? ly : lx;

      // Curved crown profile across fiber tow + fine micro-filaments
      const crown = Math.sin(v * Math.PI);
      const micro = 0.92 + 0.08 * Math.sin(v * Math.PI * 12);
      const longitudinal = 0.88 + 0.12 * Math.sin(u * Math.PI);

      // Slight sheen shift between warp & weft tows (signature 3K carbon glint)
      const base = isHoriz ? 42 : 24;
      const lum = Math.round((base + crown * (isHoriz ? 26 : 16)) * micro * longitudinal);
      const bVal = Math.round(60 + crown * 175 * micro);
      // Matte carbon roughness around 0.40 - 0.54
      const rVal = Math.round(isHoriz ? 105 + (1 - crown) * 32 : 122 + (1 - crown) * 28);

      const idx = (y * size + x) * 4;
      cImg.data[idx] = lum;
      cImg.data[idx + 1] = lum + 2;
      cImg.data[idx + 2] = lum + 5;
      cImg.data[idx + 3] = 255;

      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;

      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const configure = (canvas: HTMLCanvasElement, isColor: boolean, repeatX: number, repeatY: number) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  // Scale in meters for planar ExtrudeGeometry UVs (which are in meters)
  const plateColor = configure(colorCanvas, true, 48, 48);
  const plateBump = configure(bumpCanvas, false, 48, 48);
  const plateRough = configure(roughCanvas, false, 48, 48);

  const tubeColor = configure(colorCanvas, true, 16, 4);
  const tubeBump = configure(bumpCanvas, false, 16, 4);
  const tubeRough = configure(roughCanvas, false, 16, 4);

  const boxColor = configure(colorCanvas, true, 3.2, 3.2);
  const boxBump = configure(bumpCanvas, false, 3.2, 3.2);
  const boxRough = configure(roughCanvas, false, 3.2, 3.2);

  return {
    plateColor,
    plateBump,
    plateRough,
    tubeColor,
    tubeBump,
    tubeRough,
    boxColor,
    boxBump,
    boxRough,
  };
}

export function createFrameMaterials(renderer: THREE.WebGLRenderer): FrameMaterialLibrary {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tex = createCarbonWeaveTextures(maxAniso);

  const carbon = new THREE.MeshStandardMaterial({
    color: 0xffffff, // Never tint when binding a color map
    map: tex.plateColor,
    bumpMap: tex.plateBump,
    bumpScale: 0.00045,
    roughnessMap: tex.plateRough,
    roughness: 1.0, // multiplied by roughnessMap (0.40 - 0.54)
    metalness: 0.16,
  });

  const carbonTube = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.tubeColor,
    bumpMap: tex.tubeBump,
    bumpScale: 0.00035,
    roughnessMap: tex.tubeRough,
    roughness: 1.0,
    metalness: 0.18,
  });

  const carbonBox = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.boxColor,
    bumpMap: tex.boxBump,
    bumpScale: 0.0004,
    roughnessMap: tex.boxRough,
    roughness: 1.0,
    metalness: 0.16,
  });

  const aluminum = new THREE.MeshStandardMaterial({
    color: 0xb11226, // rich deep anodized crimson aluminum
    metalness: 0.96,
    roughness: 0.25,
  });

  const rubber = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    metalness: 0.0,
    roughness: 0.86,
  });

  const steel = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 1.0,
    roughness: 0.26,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: 0xd9a438,
    metalness: 1.0,
    roughness: 0.22,
  });

  return {
    carbon,
    carbonTube,
    carbonBox,
    aluminum,
    rubber,
    steel,
    brass,
    dispose: () => {
      tex.plateColor.dispose();
      tex.plateBump.dispose();
      tex.plateRough.dispose();
      tex.tubeColor.dispose();
      tex.tubeBump.dispose();
      tex.tubeRough.dispose();
      tex.boxColor.dispose();
      tex.boxBump.dispose();
      tex.boxRough.dispose();
      carbon.dispose();
      carbonTube.dispose();
      carbonBox.dispose();
      aluminum.dispose();
      rubber.dispose();
      steel.dispose();
      brass.dispose();
    },
  };
}
