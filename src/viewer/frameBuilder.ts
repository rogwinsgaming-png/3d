import * as THREE from 'three';
import {
  ARM_CONFIGS,
  BOTTOM_PLATE_CUTOUTS,
  BOTTOM_PLATE_HOLES,
  buildArmHoles,
  buildArmOutline,
  buildCenterPlateOutline,
  buildGimbalPlateOutline,
  buildSkidPaths,
  FRAME_DIMS,
  GIMBAL_DAMPER_POSITIONS,
  GIMBAL_PLATE_CUTOUTS,
  GIMBAL_PLATE_HOLES,
  getCompassClampPosition,
  STANDOFF_POSITIONS,
  TOP_PLATE_CUTOUTS,
  TOP_PLATE_HOLES,
  type Hole2D,
  type Vec2,
  type Vec3,
} from '../cad/frameSpec';
import type { FrameMaterialLibrary } from './materials';

const MM = 0.001; // 1 unit = 1 meter (identical to Blender script!)

/** Convert Blender Z-up point (mm) -> Three.js Y-up Vector3 (m). */
function toThree(xMm: number, yMm: number, zMm: number): THREE.Vector3 {
  // Blender +X right, +Y front, +Z up => Three.js +X right, +Y up, -Z front
  return new THREE.Vector3(xMm * MM, zMm * MM, -yMm * MM);
}

function createShapeWithHoles(outline: Vec2[], holes: Hole2D[], cutouts: Vec2[][]): THREE.Shape {
  const shape = new THREE.Shape();
  outline.forEach((p, idx) => {
    if (idx === 0) shape.moveTo(p.x * MM, p.y * MM);
    else shape.lineTo(p.x * MM, p.y * MM);
  });
  shape.closePath();

  // Weight-reduction / cable slot cutouts
  for (const poly of cutouts) {
    const hole = new THREE.Path();
    poly.forEach((p, idx) => {
      if (idx === 0) hole.moveTo(p.x * MM, p.y * MM);
      else hole.lineTo(p.x * MM, p.y * MM);
    });
    hole.closePath();
    shape.holes.push(hole);
  }

  // Circular M3, Ø12 mm shaft, and Ø9 mm damper holes
  for (const h of holes) {
    const hole = new THREE.Path();
    hole.absarc(h.x * MM, h.y * MM, (h.diameter * 0.5) * MM, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  return shape;
}

/**
 * Extrudes a 2D CNC plate (defined in Blender XY mm) horizontally in Three.js XZ
 * with bottom resting cleanly at zBottomMm.
 */
function buildPlateGeometry(
  outline: Vec2[],
  holes: Hole2D[],
  cutouts: Vec2[][],
  thicknessMm: number
): THREE.BufferGeometry {
  const shape = createShapeWithHoles(outline, holes, cutouts);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thicknessMm * MM,
    bevelEnabled: true,
    bevelThickness: 0.00018,
    bevelSize: 0.00016,
    bevelSegments: 2,
    curveSegments: 18,
  });
  // Rotate so shape XY maps onto horizontal XZ (+Y extrusion = up, -Z = Blender +Y front)
  geom.rotateX(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

export interface ExplodableEntry {
  group: THREE.Group;
  basePos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
}

export interface BuiltFrameAssembly {
  root: THREE.Group;
  parts: Record<string, THREE.Group>;
  explodables: ExplodableEntry[];
  dimensionGuides: THREE.Group;
  selectableMeshes: THREE.Mesh[];
  dispose: () => void;
}

function tagSelectable(group: THREE.Group, partId: string, label: string, bucket: THREE.Mesh[]) {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.userData.partId = partId;
      mesh.userData.label = label;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      bucket.push(mesh);
    }
  });
}

function buildDamperGeometry(heightMm: number): THREE.LatheGeometry {
  const h2 = heightMm * 0.5;
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(2.2 * MM, (-h2 - 2.4) * MM),
    new THREE.Vector2(5.6 * MM, (-h2 - 2.4) * MM),
    new THREE.Vector2(5.8 * MM, (-h2 - 1.1) * MM),
    new THREE.Vector2(4.45 * MM, (-h2 + 0.6) * MM),
    new THREE.Vector2(4.45 * MM, (-h2 + 2.2) * MM),
    new THREE.Vector2(8.1 * MM, (-h2 * 0.35) * MM),
    new THREE.Vector2(8.5 * MM, 0),
    new THREE.Vector2(8.1 * MM, (h2 * 0.35) * MM),
    new THREE.Vector2(4.45 * MM, (h2 - 2.2) * MM),
    new THREE.Vector2(4.45 * MM, (h2 - 0.6) * MM),
    new THREE.Vector2(5.8 * MM, (h2 + 1.1) * MM),
    new THREE.Vector2(5.6 * MM, (h2 + 2.4) * MM),
    new THREE.Vector2(2.2 * MM, (h2 + 2.4) * MM),
  ];
  const geom = new THREE.LatheGeometry(profile, 28);
  geom.computeVertexNormals();
  return geom;
}

function createTubeFromPoints(
  pointsMm: Vec3[],
  radiusMm: number,
  mat: THREE.Material,
  tubularSegs = 28
): THREE.Mesh {
  const curvePts = pointsMm.map((p) => toThree(p.x, p.y, p.z));
  const curve = new THREE.CatmullRomCurve3(curvePts, false, 'centripetal', 0.3);
  const geom = new THREE.TubeGeometry(curve, tubularSegs, radiusMm * MM, 16, false);
  const mesh = new THREE.Mesh(geom, mat);
  return mesh;
}

function buildEndCap(pointMm: Vec3, radiusMm: number, mat: THREE.Material): THREE.Mesh {
  const geom = new THREE.SphereGeometry(radiusMm * MM, 14, 10);
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.copy(toThree(pointMm.x, pointMm.y, pointMm.z));
  return mesh;
}

function buildDimensionGuides(): THREE.Group {
  const guideGroup = new THREE.Group();
  guideGroup.name = 'Dimension_Guides';

  const redLineMat = new THREE.LineBasicMaterial({
    color: 0x9f1239,
    transparent: true,
    opacity: 0.78,
  });
  const slateLineMat = new THREE.LineBasicMaterial({
    color: 0x475569,
    transparent: true,
    opacity: 0.7,
  });

  // 350.0 mm Wheelbase circle at arm height (Z = 212 mm)
  const r = FRAME_DIMS.motorRadius * MM;
  const circlePts: THREE.Vector3[] = [];
  const segs = 96;
  const armY = FRAME_DIMS.armTopZ * MM + 0.002;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    circlePts.push(new THREE.Vector3(Math.cos(a) * r, armY, Math.sin(a) * r));
  }
  const circleLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(circlePts), redLineMat);
  guideGroup.add(circleLine);

  // Diagonal 350 mm crosshairs
  const d = FRAME_DIMS.motorOffsetXY * MM;
  const diag1 = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-d, armY, -d),
      new THREE.Vector3(d, armY, d),
    ]),
    redLineMat
  );
  const diag2 = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-d, armY, d),
      new THREE.Vector3(d, armY, -d),
    ]),
    redLineMat
  );
  guideGroup.add(diag1, diag2);

  // 240.0 mm Landing skid span guide line on floor
  const spanX = FRAME_DIMS.skidRailHalfSpanX * MM;
  const spanZ = 0.135;
  const spanLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-spanX, 0.002, spanZ),
      new THREE.Vector3(spanX, 0.002, spanZ),
      new THREE.Vector3(spanX, 0.002, spanZ - 0.015),
      new THREE.Vector3(spanX, 0.002, spanZ + 0.015),
    ]),
    slateLineMat
  );
  const spanTickL = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-spanX, 0.002, spanZ - 0.015),
      new THREE.Vector3(-spanX, 0.002, spanZ + 0.015),
    ]),
    slateLineMat
  );
  guideGroup.add(spanLine, spanTickL);

  // 175.0 mm vertical height guide line from floor to Bottom Plate underside
  const hx = -0.175;
  const hz = 0.0;
  const hTop = FRAME_DIMS.bottomPlateBottomZ * MM;
  const heightLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(hx, 0.001, hz),
      new THREE.Vector3(hx, hTop, hz),
    ]),
    slateLineMat
  );
  const hTickTop = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(hx - 0.012, hTop, hz),
      new THREE.Vector3(hx + 0.012, hTop, hz),
    ]),
    slateLineMat
  );
  const hTickBot = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(hx - 0.012, 0.001, hz),
      new THREE.Vector3(hx + 0.012, 0.001, hz),
    ]),
    slateLineMat
  );
  guideGroup.add(heightLine, hTickTop, hTickBot);

  return guideGroup;
}

export function buildPhantom2Frame(mats: FrameMaterialLibrary): BuiltFrameAssembly {
  const root = new THREE.Group();
  root.name = 'Phantom2_Custom_Frame';

  const parts: Record<string, THREE.Group> = {};
  const explodables: ExplodableEntry[] = [];
  const selectableMeshes: THREE.Mesh[] = [];
  const disposables: THREE.BufferGeometry[] = [];

  const trackGeom = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const registerPart = (
    id: string,
    label: string,
    group: THREE.Group,
    explodeOffset: THREE.Vector3
  ) => {
    parts[id] = group;
    root.add(group);
    explodables.push({
      group,
      basePos: group.position.clone(),
      explodeOffset,
    });
    tagSelectable(group, id, label, selectableMeshes);
  };

  const centerOutline = buildCenterPlateOutline();

  // 1. Top Center Plate (115 x 135 x 1.5 mm)
  const topPlateGroup = new THREE.Group();
  topPlateGroup.name = 'Top_Plate';
  const topPlateMesh = new THREE.Mesh(
    trackGeom(
      buildPlateGeometry(
        centerOutline,
        TOP_PLATE_HOLES,
        TOP_PLATE_CUTOUTS,
        FRAME_DIMS.topPlateThickness
      )
    ),
    mats.carbon
  );
  topPlateGroup.add(topPlateMesh);
  topPlateGroup.position.set(0, FRAME_DIMS.topPlateBottomZ * MM, 0);
  // Top plate M3x8 bolts + 4 inner arm clamp bolts sit with top deck when exploding
  const boltHeadGeom = trackGeom(new THREE.CylinderGeometry(2.7 * MM, 2.7 * MM, 3.0 * MM, 16));
  const armBoltGeom = trackGeom(new THREE.CylinderGeometry(2.6 * MM, 2.6 * MM, 2.5 * MM, 16));
  for (const s of STANDOFF_POSITIONS) {
    const b = new THREE.Mesh(boltHeadGeom, mats.steel);
    b.position.set(s.x * MM, (FRAME_DIMS.topPlateThickness + 1.5) * MM, -s.y * MM);
    topPlateGroup.add(b);
  }
  for (const p of [
    [-24.5, 24.5],
    [24.5, 24.5],
    [-24.5, -24.5],
    [24.5, -24.5],
  ]) {
    const b = new THREE.Mesh(armBoltGeom, mats.steel);
    b.position.set(p[0] * MM, (FRAME_DIMS.topPlateThickness + 1.25) * MM, -p[1] * MM);
    topPlateGroup.add(b);
  }
  registerPart('Top_Plate', 'Pelat Atas (115×135×1.5 mm)', topPlateGroup, new THREE.Vector3(0, 0.088, 0));

  // 2. Bottom Center Plate (115 x 135 x 2.0 mm)
  const bottomPlateGroup = new THREE.Group();
  bottomPlateGroup.name = 'Bottom_Plate';
  const bottomPlateMesh = new THREE.Mesh(
    trackGeom(
      buildPlateGeometry(
        centerOutline,
        BOTTOM_PLATE_HOLES,
        BOTTOM_PLATE_CUTOUTS,
        FRAME_DIMS.bottomPlateThickness
      )
    ),
    mats.carbon
  );
  bottomPlateGroup.add(bottomPlateMesh);
  bottomPlateGroup.position.set(0, FRAME_DIMS.bottomPlateBottomZ * MM, 0);
  const botBoltGeom = trackGeom(new THREE.CylinderGeometry(2.7 * MM, 2.7 * MM, 2.6 * MM, 16));
  for (const s of STANDOFF_POSITIONS) {
    const b = new THREE.Mesh(botBoltGeom, mats.steel);
    b.position.set(s.x * MM, -1.3 * MM, -s.y * MM);
    bottomPlateGroup.add(b);
  }
  registerPart(
    'Bottom_Plate',
    'Pelat Bawah (115×135×2.0 mm)',
    bottomPlateGroup,
    new THREE.Vector3(0, -0.022, 0)
  );

  // 3. Four X-Frame Arms (185 x 20 x 4.0 mm, 45° symmetric)
  const armGroup = new THREE.Group();
  armGroup.name = 'Arms';
  const sharedArmGeom = trackGeom(
    buildPlateGeometry(buildArmOutline(), buildArmHoles(), [], FRAME_DIMS.armThickness)
  );
  const individualArms: ExplodableEntry[] = [];
  for (const cfg of ARM_CONFIGS) {
    const singleArm = new THREE.Group();
    singleArm.name = cfg.id;
    const mesh = new THREE.Mesh(sharedArmGeom, mats.carbon);
    mesh.rotation.y = THREE.MathUtils.degToRad(cfg.angleDeg);
    singleArm.add(mesh);
    singleArm.position.set(0, FRAME_DIMS.armBottomZ * MM, 0);
    armGroup.add(singleArm);

    const rad = THREE.MathUtils.degToRad(cfg.angleDeg);
    const ex = new THREE.Vector3(Math.cos(rad) * 0.048, 0.046, -Math.sin(rad) * 0.048);
    individualArms.push({
      group: singleArm,
      basePos: singleArm.position.clone(),
      explodeOffset: ex,
    });
  }
  parts['Arms'] = armGroup;
  root.add(armGroup);
  explodables.push(...individualArms);
  tagSelectable(armGroup, 'Arms', 'Lengan X-Frame (4× 185×20×4.0 mm)', selectableMeshes);

  // 4. 8x Hexagonal Red Anodized Aluminum Standoffs (H=35.0 mm, Ø=5.5 mm across flats)
  const standoffGroup = new THREE.Group();
  standoffGroup.name = 'Standoffs';
  const hexRadius = (FRAME_DIMS.standoffOuterDiameter * 0.5) / Math.cos(Math.PI / 6);
  const standoffGeom = trackGeom(
    new THREE.CylinderGeometry(hexRadius * MM, hexRadius * MM, FRAME_DIMS.standoffHeight * MM, 6)
  );
  for (let i = 0; i < STANDOFF_POSITIONS.length; i++) {
    const s = STANDOFF_POSITIONS[i];
    const st = new THREE.Mesh(standoffGeom, mats.aluminum);
    st.name = `Standoff_0${i + 1}`;
    st.position.copy(toThree(s.x, s.y, FRAME_DIMS.standoffBottomZ + FRAME_DIMS.standoffHeight * 0.5));
    standoffGroup.add(st);
  }
  registerPart(
    'Standoffs',
    'Standoff Heksagonal 6061-T6 (8× H35 mm)',
    standoffGroup,
    new THREE.Vector3(0, 0.018, 0)
  );

  // 5. Rear Smart Battery Bay (inner 45 x 78 x 128 mm) + Pin-Contact Adapter
  const batteryGroup = new THREE.Group();
  batteryGroup.name = 'Battery_Bay';
  const wall = FRAME_DIMS.batteryWallThickness;
  const inW = FRAME_DIMS.batteryInnerWidth;
  const inH = FRAME_DIMS.batteryInnerHeight;
  const inL = FRAME_DIMS.batteryInnerLength;
  const outW = inW + 2 * wall;
  const outH = inH + 2 * wall;
  const fY = FRAME_DIMS.batteryBayFrontY;
  const cZ = FRAME_DIMS.batteryBayCenterZ;

  // Build crisp open-rear U-cage with side lightening slots from individual plates (zero z-fighting!)
  const addBatPanel = (sx: number, sy: number, sz: number, cx: number, cy: number, cz: number, mat: THREE.Material) => {
    const g = trackGeom(new THREE.BoxGeometry(sx * MM, sz * MM, sy * MM));
    const m = new THREE.Mesh(g, mat);
    m.position.copy(toThree(cx, cy, cz));
    batteryGroup.add(m);
  };

  // Front bulkhead
  addBatPanel(outW, wall, outH, 0, fY - wall * 0.5, cZ, mats.carbonBox);
  // Top & Bottom shells
  addBatPanel(outW, inL, wall, 0, fY - wall - inL * 0.5, cZ + inH * 0.5 + wall * 0.5, mats.carbonBox);
  addBatPanel(outW, inL, wall, 0, fY - wall - inL * 0.5, cZ - inH * 0.5 - wall * 0.5, mats.carbonBox);
  // Side rails framing two lightening cutouts per side
  for (const side of [-1, 1]) {
    const sx = side * (inW * 0.5 + wall * 0.5);
    // Top & bottom side strips
    addBatPanel(wall, inL, 11.5, sx, fY - wall - inL * 0.5, cZ + inH * 0.5 - 5.75, mats.carbonBox);
    addBatPanel(wall, inL, 11.5, sx, fY - wall - inL * 0.5, cZ - inH * 0.5 + 5.75, mats.carbonBox);
    // 3 vertical ribs creating 2 clean weight-reduction windows
    addBatPanel(wall, 20.0, 22.0, sx, fY - wall - 10.0, cZ, mats.carbonBox);
    addBatPanel(wall, 18.0, 22.0, sx, fY - wall - 64.0, cZ, mats.carbonBox);
    addBatPanel(wall, 20.0, 22.0, sx, fY - wall - 118.0, cZ, mats.carbonBox);
    // Red anodized mounting L-tabs linking Battery_Bay front into rear center plate edge
    addBatPanel(4.5, 18.0, 6.0, side * 34.0, fY + 9.0, FRAME_DIMS.bottomPlateBottomZ - 3.0, mats.aluminum);
  }
  // Pin-contact adapter plate & 4 brass pins
  addBatPanel(54.0, 4.0, 26.0, 0, fY - wall - 2.0, cZ, mats.rubber);
  const pinGeom = trackGeom(new THREE.CylinderGeometry(1.6 * MM, 1.6 * MM, 5.5 * MM, 14));
  pinGeom.rotateX(Math.PI / 2);
  for (const px of [-15.0, -5.0, 5.0, 15.0]) {
    const pin = new THREE.Mesh(pinGeom, mats.brass);
    pin.position.copy(toThree(px, fY - wall - 5.2, cZ));
    batteryGroup.add(pin);
  }
  registerPart(
    'Battery_Bay',
    'Slot Baterai Belakang (45×78×128 mm)',
    batteryGroup,
    new THREE.Vector3(0, 0.0, 0.068)
  );

  // 6. Front Gimbal Plates (Zenmuse H3-2D/H3-3D, 45 x 60 x 1.5 mm)
  const gimbalPlatesGroup = new THREE.Group();
  gimbalPlatesGroup.name = 'Gimbal_Plates';
  const sharedGimbalGeom = trackGeom(
    buildPlateGeometry(
      buildGimbalPlateOutline(),
      GIMBAL_PLATE_HOLES,
      GIMBAL_PLATE_CUTOUTS,
      FRAME_DIMS.gimbalPlateThickness
    )
  );
  const topPlateBotZ = FRAME_DIMS.gimbalTopPlateTopZ - FRAME_DIMS.gimbalPlateThickness;
  const botPlateTopZ = topPlateBotZ - FRAME_DIMS.gimbalDamperHeight;
  const botPlateBotZ = botPlateTopZ - FRAME_DIMS.gimbalPlateThickness;

  const gTopSub = new THREE.Group();
  gTopSub.name = 'Gimbal_Plate_Top';
  const gTopMesh = new THREE.Mesh(sharedGimbalGeom, mats.carbon);
  gTopSub.add(gTopMesh);
  gTopSub.position.copy(toThree(0, FRAME_DIMS.gimbalCenterY, topPlateBotZ));
  // Hanger brackets linking underside of Bottom Plate to top of Gimbal_Plate_Top
  const hangerH = FRAME_DIMS.bottomPlateBottomZ - FRAME_DIMS.gimbalTopPlateTopZ;
  const bracketGeom = trackGeom(new THREE.BoxGeometry(4.0 * MM, hangerH * MM, 14.0 * MM));
  for (const side of [-1, 1]) {
    const br = new THREE.Mesh(bracketGeom, mats.aluminum);
    br.position.set(side * 14.0 * MM, hangerH * 0.5 * MM + FRAME_DIMS.gimbalPlateThickness * MM, 18.0 * MM);
    gTopSub.add(br);
  }
  gimbalPlatesGroup.add(gTopSub);

  const gBotSub = new THREE.Group();
  gBotSub.name = 'Gimbal_Plate_Bottom';
  const gBotMesh = new THREE.Mesh(sharedGimbalGeom, mats.carbon);
  gBotSub.add(gBotMesh);
  gBotSub.position.copy(toThree(0, FRAME_DIMS.gimbalCenterY, botPlateBotZ));
  gimbalPlatesGroup.add(gBotSub);

  parts['Gimbal_Plates'] = gimbalPlatesGroup;
  root.add(gimbalPlatesGroup);
  explodables.push(
    { group: gTopSub, basePos: gTopSub.position.clone(), explodeOffset: new THREE.Vector3(0, -0.045, -0.025) },
    { group: gBotSub, basePos: gBotSub.position.clone(), explodeOffset: new THREE.Vector3(0, -0.105, -0.025) }
  );
  tagSelectable(gimbalPlatesGroup, 'Gimbal_Plates', 'Pelat Gimbal Zenmuse (2× 45×60×1.5 mm)', selectableMeshes);

  // 7. 4x Black Matte Rubber Damping Balls (Ø9.0 mm neck)
  const dampersGroup = new THREE.Group();
  dampersGroup.name = 'Dampers';
  const damperGeom = trackGeom(buildDamperGeometry(FRAME_DIMS.gimbalDamperHeight));
  const damperMidZ = botPlateTopZ + FRAME_DIMS.gimbalDamperHeight * 0.5;
  for (let i = 0; i < GIMBAL_DAMPER_POSITIONS.length; i++) {
    const p = GIMBAL_DAMPER_POSITIONS[i];
    const dm = new THREE.Mesh(damperGeom, mats.rubber);
    dm.name = `Damper_0${i + 1}`;
    dm.position.copy(toThree(p.x, FRAME_DIMS.gimbalCenterY + p.y, damperMidZ));
    dampersGroup.add(dm);
  }
  registerPart(
    'Dampers',
    'Bola Karet Damper (4× Ø9.0 mm)',
    dampersGroup,
    new THREE.Vector3(0, -0.075, -0.025)
  );

  // 8. Landing Skids (Left & Right Ø12 mm carbon tubes + red anodized clamps + M3 bolts)
  const skidsGroup = new THREE.Group();
  skidsGroup.name = 'Skids';
  const clampTopGeom = trackGeom(new THREE.CylinderGeometry(9.2 * MM, 9.2 * MM, 14.0 * MM, 22));
  const clampBoltGeom = trackGeom(new THREE.CylinderGeometry(2.5 * MM, 2.5 * MM, 20.0 * MM, 12));
  clampBoltGeom.rotateZ(Math.PI / 2);
  const teeClampGeom = trackGeom(new THREE.CylinderGeometry(8.8 * MM, 8.8 * MM, 18.0 * MM, 20));
  teeClampGeom.rotateX(Math.PI / 2);
  const teeBoltGeom = trackGeom(new THREE.CylinderGeometry(2.2 * MM, 2.2 * MM, 19.0 * MM, 12));
  teeBoltGeom.rotateZ(Math.PI / 2);

  const buildSkidSide = (side: -1 | 1, name: string) => {
    const sideGroup = new THREE.Group();
    sideGroup.name = name;
    const paths = buildSkidPaths(side);
    const rail = createTubeFromPoints(paths.rail, FRAME_DIMS.skidTubeRadius, mats.carbonTube, 36);
    const front = createTubeFromPoints(paths.frontLeg, FRAME_DIMS.skidTubeRadius, mats.carbonTube, 22);
    const rear = createTubeFromPoints(paths.rearLeg, FRAME_DIMS.skidTubeRadius, mats.carbonTube, 22);
    sideGroup.add(rail, front, rear);

    // End caps
    sideGroup.add(buildEndCap(paths.rail[0], FRAME_DIMS.skidTubeRadius, mats.rubber));
    sideGroup.add(buildEndCap(paths.rail[paths.rail.length - 1], FRAME_DIMS.skidTubeRadius, mats.rubber));

    // Upper red anodized clamps under Bottom Plate
    for (const yPos of [FRAME_DIMS.skidMountHalfSpanY, -FRAME_DIMS.skidMountHalfSpanY]) {
      const c = new THREE.Mesh(clampTopGeom, mats.aluminum);
      c.position.copy(toThree(side * FRAME_DIMS.skidMountHalfSpanX, yPos, FRAME_DIMS.bottomPlateBottomZ - 7.0));
      sideGroup.add(c);
      const b = new THREE.Mesh(clampBoltGeom, mats.steel);
      b.position.copy(toThree(side * FRAME_DIMS.skidMountHalfSpanX, yPos, FRAME_DIMS.bottomPlateBottomZ - 7.5));
      sideGroup.add(b);
    }

    // Lower T-clamps joining legs into horizontal sled rail
    for (const yPos of [62.0, -62.0]) {
      const tc = new THREE.Mesh(teeClampGeom, mats.aluminum);
      tc.position.copy(toThree(side * FRAME_DIMS.skidRailHalfSpanX, yPos, FRAME_DIMS.skidTubeRadius));
      sideGroup.add(tc);
      const tb = new THREE.Mesh(teeBoltGeom, mats.steel);
      tb.position.copy(toThree(side * FRAME_DIMS.skidRailHalfSpanX, yPos, FRAME_DIMS.skidTubeRadius + 4.0));
      sideGroup.add(tb);
    }
    return sideGroup;
  };

  const skidLeft = buildSkidSide(-1, 'Skid_Left');
  const skidRight = buildSkidSide(1, 'Skid_Right');
  skidsGroup.add(skidLeft, skidRight);
  parts['Skids'] = skidsGroup;
  root.add(skidsGroup);
  explodables.push(
    { group: skidLeft, basePos: skidLeft.position.clone(), explodeOffset: new THREE.Vector3(-0.068, -0.045, 0) },
    { group: skidRight, basePos: skidRight.position.clone(), explodeOffset: new THREE.Vector3(0.068, -0.045, 0) }
  );
  tagSelectable(skidsGroup, 'Skids', 'Landing Skid Ø12 mm (Span 240 mm)', selectableMeshes);

  // 9. Vertical Compass Mast on Rear-Right leg
  const compassGroup = new THREE.Group();
  compassGroup.name = 'Compass_Mast';
  const cp = getCompassClampPosition();
  const mastH = FRAME_DIMS.compassMastTopZ - cp.z;
  const mastX = cp.x + 12.0;

  const mastClamp = new THREE.Mesh(
    trackGeom(new THREE.CylinderGeometry(9.2 * MM, 9.2 * MM, 18.0 * MM, 20)),
    mats.aluminum
  );
  // Align clamp coaxially with rear-right landing leg strut tangent
  const { rearLeg } = buildSkidPaths(1);
  const strutDir = toThree(
    rearLeg[2].x - rearLeg[1].x,
    rearLeg[2].y - rearLeg[1].y,
    rearLeg[2].z - rearLeg[1].z
  ).normalize();
  mastClamp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), strutDir);
  mastClamp.position.copy(toThree(cp.x, cp.y, cp.z));
  compassGroup.add(mastClamp);

  const mastBracket = new THREE.Mesh(
    trackGeom(new THREE.BoxGeometry(16.0 * MM, 8.0 * MM, 8.0 * MM)),
    mats.aluminum
  );
  mastBracket.position.copy(toThree(cp.x + 6.0, cp.y, cp.z));
  compassGroup.add(mastBracket);

  const mastRod = new THREE.Mesh(
    trackGeom(new THREE.CylinderGeometry(2.2 * MM, 2.2 * MM, mastH * MM, 16)),
    mats.carbonTube
  );
  mastRod.position.copy(toThree(mastX, cp.y, cp.z + mastH * 0.5));
  compassGroup.add(mastRod);

  const puckGeom = trackGeom(
    new THREE.SphereGeometry((FRAME_DIMS.compassPuckDiameter * 0.5) * MM, 28, 14)
  );
  puckGeom.scale(1, 0.34, 1);
  const puck = new THREE.Mesh(puckGeom, mats.carbonTube);
  puck.position.copy(toThree(mastX, cp.y, FRAME_DIMS.compassMastTopZ));
  compassGroup.add(puck);

  registerPart(
    'Compass_Mast',
    'Tiang Kompas Vertikal (Kaki Belakang Kanan)',
    compassGroup,
    new THREE.Vector3(0.115, 0.015, 0.025)
  );

  const dimensionGuides = buildDimensionGuides();
  dimensionGuides.visible = false;
  root.add(dimensionGuides);

  // Track geometry disposal for dimension guides & procedural geometries
  const dispose = () => {
    disposables.forEach((g) => g.dispose());
    dimensionGuides.traverse((o) => {
      const l = o as THREE.Line;
      if (l.geometry) l.geometry.dispose();
      if (l.material) {
        if (Array.isArray(l.material)) l.material.forEach((m) => m.dispose());
        else l.material.dispose();
      }
    });
  };

  return {
    root,
    parts,
    explodables,
    dimensionGuides,
    selectableMeshes,
    dispose,
  };
}
