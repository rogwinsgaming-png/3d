/**
 * Single parametric source of truth for Custom Carbon Fiber Frame DJI Phantom 2
 * (Wheelbase 350.0 mm) derived from technical drawing sheets:
 *   - Lembar 1: CP2-CNC-01 (Pola Potong CNC Frame, Skala 1:1 / MM)
 *   - Lembar 2: CP2-350-02 (Detail Perakitan & Skid, Skala 1:2 / MM)
 *
 * Coordinate Convention (Blender Z-up, units in millimeters inside this spec):
 *   +X = Right (Starboard)
 *   +Y = Front (Gimbal side)
 *   -Y = Rear  (Battery bay side)
 *   +Z = Up    (Floor is Z = 0.0 mm)
 */

export interface Vec2 {
  x: number;
  y: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Hole2D {
  x: number;
  y: number;
  diameter: number;
  label?: string;
}

export interface ComponentSpec {
  id: string;
  blenderName: string;
  label: string;
  category: 'plate' | 'arm' | 'hardware' | 'gimbal' | 'battery' | 'skid';
  material: 'carbon' | 'aluminum' | 'rubber' | 'steel' | 'brass';
  quantity: number;
  dimensions: string;
  notes: string;
}

export const FRAME_DIMS = {
  // Overall geometry
  wheelbaseDiagonal: 350.0,
  motorRadius: 175.0, // wheelbaseDiagonal / 2
  motorSpanXY: 350.0 / Math.SQRT2, // ~247.487 mm (247.5 mm)
  motorOffsetXY: 175.0 / Math.SQRT2, // ~123.744 mm

  // Vertical Z datum stack (floor at Z = 0.0 mm)
  skidTubeDiameter: 12.0,
  skidTubeRadius: 6.0,
  skidHeightToBottomPlate: 175.0,
  bottomPlateThickness: 2.0,
  standoffHeight: 35.0,
  topPlateThickness: 1.5,
  armThickness: 4.0,

  // Derived Z elevations
  get bottomPlateBottomZ(): number {
    return this.skidHeightToBottomPlate; // 175.0
  },
  get bottomPlateTopZ(): number {
    return this.skidHeightToBottomPlate + this.bottomPlateThickness; // 177.0
  },
  get standoffBottomZ(): number {
    return this.bottomPlateTopZ; // 177.0
  },
  get standoffTopZ(): number {
    return this.bottomPlateTopZ + this.standoffHeight; // 212.0
  },
  get topPlateBottomZ(): number {
    return this.standoffTopZ; // 212.0
  },
  get topPlateTopZ(): number {
    return this.standoffTopZ + this.topPlateThickness; // 213.5
  },
  // Arms sit flush underneath the Top Plate inside the corner bays
  get armBottomZ(): number {
    return this.topPlateBottomZ - this.armThickness; // 208.0
  },
  get armTopZ(): number {
    return this.topPlateBottomZ; // 212.0
  },

  // Center plates bounding dimensions
  plateWidth: 115.0,
  plateLength: 135.0,

  // Standoff 6061-T6 Hex specs
  standoffCount: 8,
  standoffOuterDiameter: 5.5, // across flats
  m3Diameter: 3.0,
  m3Radius: 1.5,

  // X-Frame Arm specs
  armLength: 185.0,
  armWidth: 20.0,
  armMotorPadRadius: 16.0, // outer tip at 175.0 + 16.0 = 191.0 mm; inner nose at 6.0 mm
  armCenterShaftDiameter: 12.0,
  armMotorPatternWidth: 16.0, // perpendicular to arm axis (+/- 8.0)
  armMotorPatternLength: 19.0, // along arm axis (+/- 9.5)

  // Rear Smart Battery Bay (DJI Phantom 2 5200mAh)
  batteryInnerHeight: 45.0,
  batteryInnerWidth: 78.0,
  batteryInnerLength: 128.0,
  batteryWallThickness: 2.0,
  batteryBayFrontY: -66.5, // seated flush behind center plate rear edge (-67.5 mm)
  batteryBayCenterZ: 190.0, // spans Z=165.5..214.5 mm, cleanly behind standoffs & between arms

  // Front Zenmuse H3-2D / H3-3D Gimbal Dampener Assembly
  gimbalPlateWidth: 45.0,
  gimbalPlateLength: 60.0,
  gimbalPlateThickness: 1.5,
  gimbalDamperHoleDiameter: 9.0,
  gimbalDamperHoleOffsetX: 14.5,
  gimbalDamperHoleOffsetY: 21.5,
  gimbalCenterY: 78.0, // mounted beneath front edge of frame
  gimbalTopPlateTopZ: 165.0, // supported by 2x vertical hangers dropping 10 mm from Bottom Plate (175.0)
  gimbalDamperHeight: 16.0, // clear spacing between upper & lower plate inner faces

  // Landing Skid & Compass Mast
  skidBottomSpan: 240.0, // center-to-center across X (+/- 120.0 mm)
  skidRailHalfSpanX: 120.0,
  skidRailFlatHalfLengthY: 85.0, // flat runner Y from -85 to +85 mm
  skidRailTipY: 112.0, // upturned front/rear sled tip
  skidRailTipZ: 15.0,
  skidMountHalfSpanX: 46.0, // attaches under Bottom Plate at X = +/- 46.0 mm
  skidMountHalfSpanY: 42.0, // front/rear struts at Y = +/- 42.0 mm
  compassMastMountZ: 88.0, // clamped on rear-right strut
  compassMastTopZ: 234.0, // puck rises above Top Plate / arms as in Lembar 2 Front View
  compassPuckDiameter: 28.0,
} as const;

export const ARM_CONFIGS = [
  { id: 'Arm_FL', label: 'Lengan Depan-Kiri (FL)', angleDeg: 135 },
  { id: 'Arm_FR', label: 'Lengan Depan-Kanan (FR)', angleDeg: 45 },
  { id: 'Arm_RL', label: 'Lengan Belakang-Kiri (RL)', angleDeg: -135 },
  { id: 'Arm_RR', label: 'Lengan Belakang-Kanan (RR)', angleDeg: -45 },
] as const;

/**
 * Generates the waisted X-profile contour matching Lembar 1 (CP2-CNC-01)
 * Top Center Plate & Bottom Center Plate (115.0 mm wide x 135.0 mm tall).
 */
export function buildCenterPlateOutline(
  w = FRAME_DIMS.plateWidth,
  l = FRAME_DIMS.plateLength
): Vec2[] {
  const hw = w / 2; // 57.5
  const hl = l / 2; // 67.5
  const pts: Vec2[] = [];

  // Smooth sample helper for quadratic Bezier curve
  const qBez = (p0: Vec2, p1: Vec2, p2: Vec2, steps = 10) => {
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const mt = 1 - t;
      pts.push({
        x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
        y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
      });
    }
  };

  // Start at right-top bevel corner (going CCW)
  const topCornerX = 36.0;
  const sideCornerY = 47.0;
  const tipX = 16.0;
  const tipDipY = 60.5;
  const waistX = 41.0;

  pts.push({ x: tipX, y: hl });
  // Gentle concave dip on top edge? Wait: Lembar 1 shows subtle central peak on top/bottom
  // flaring down to corners (+/-36, +/-67.5 -> rounded peaks at +/-38, +/-55)
  // Actually look closely at CP2-CNC-01: top edge goes to center peak (0, +67.5), sloping to (+/-38, +62.5)
  // then beveled corner to (+/-57.5, +43), then concave curved waist down to (+/-41, 0).
  pts.length = 0;

  const pTopPeakR: Vec2 = { x: 10.0, y: hl };
  const pTopPeakL: Vec2 = { x: -10.0, y: hl };
  const pTopCornerL: Vec2 = { x: -39.0, y: 61.5 };
  const pUpperSideL: Vec2 = { x: -hw, y: sideCornerY };
  const pMidSideL: Vec2 = { x: -waistX, y: 0.0 };
  const pLowerSideL: Vec2 = { x: -hw, y: -sideCornerY };
  const pBotCornerL: Vec2 = { x: -39.0, y: -61.5 };
  const pBotPeakL: Vec2 = { x: -10.0, y: -hl };
  const pBotPeakR: Vec2 = { x: 10.0, y: -hl };
  const pBotCornerR: Vec2 = { x: 39.0, y: -61.5 };
  const pLowerSideR: Vec2 = { x: hw, y: -sideCornerY };
  const pMidSideR: Vec2 = { x: waistX, y: 0.0 };
  const pUpperSideR: Vec2 = { x: hw, y: sideCornerY };
  const pTopCornerR: Vec2 = { x: 39.0, y: 61.5 };

  // Avoid unused var warnings by checking tipDipY relationship
  void topCornerX;
  void tipDipY;

  pts.push(pTopPeakR);
  // Top edge exact 135.0 mm envelope (Y = +67.5 mm)
  qBez(pTopPeakR, { x: 0, y: hl }, pTopPeakL, 6);
  // Top-left sloped edge
  qBez(pTopPeakL, { x: -25.0, y: 63.0 }, pTopCornerL, 5);
  // Top-left chamfered corner
  qBez(pTopCornerL, { x: -53.5, y: 56.0 }, pUpperSideL, 5);
  // Left concave waist curve
  qBez(pUpperSideL, { x: -waistX + 2.0, y: 24.0 }, pMidSideL, 8);
  qBez(pMidSideL, { x: -waistX + 2.0, y: -24.0 }, pLowerSideL, 8);
  // Bottom-left chamfered corner
  qBez(pLowerSideL, { x: -53.5, y: -56.0 }, pBotCornerL, 5);
  // Bottom-left sloped edge
  qBez(pBotCornerL, { x: -25.0, y: -63.0 }, pBotPeakL, 5);
  // Bottom edge exact 135.0 mm envelope (Y = -67.5 mm)
  qBez(pBotPeakL, { x: 0, y: -hl }, pBotPeakR, 6);
  // Bottom-right sloped edge
  qBez(pBotPeakR, { x: 25.0, y: -63.0 }, pBotCornerR, 5);
  // Bottom-right chamfered corner
  qBez(pBotCornerR, { x: 53.5, y: -56.0 }, pLowerSideR, 5);
  // Right concave waist curve
  qBez(pLowerSideR, { x: waistX - 2.0, y: -24.0 }, pMidSideR, 8);
  qBez(pMidSideR, { x: waistX - 2.0, y: 24.0 }, pUpperSideR, 8);
  // Top-right chamfered corner
  qBez(pUpperSideR, { x: 53.5, y: 56.0 }, pTopCornerR, 5);
  // Top-right sloped edge back near start
  qBez(pTopCornerR, { x: 25.0, y: 63.0 }, pTopPeakR, 5);
  pts.pop();

  return pts;
}

/**
 * Helper to create a rounded polygon cutout from corner points (clockwise for holes).
 */
export function buildRoundedPolygon(corners: Vec2[], radius: number, arcSegs = 4): Vec2[] {
  const n = corners.length;
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const prev = corners[(i - 1 + n) % n];
    const curr = corners[i];
    const next = corners[(i + 1) % n];

    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    const maxR = Math.min(radius, l1 * 0.4, l2 * 0.4);

    const p1x = curr.x + (v1x / l1) * maxR;
    const p1y = curr.y + (v1y / l1) * maxR;
    const p2x = curr.x + (v2x / l2) * maxR;
    const p2y = curr.y + (v2y / l2) * maxR;

    for (let s = 0; s <= arcSegs; s++) {
      const t = s / arcSegs;
      const mt = 1 - t;
      out.push({
        x: mt * mt * p1x + 2 * mt * t * curr.x + t * t * p2x,
        y: mt * mt * p1y + 2 * mt * t * curr.y + t * t * p2y,
      });
    }
  }
  return out;
}

/**
 * Exact 8 Hexagonal Standoff XY positions shared identically by
 * Top Center Plate, Bottom Center Plate, and Standoff_01..08.
 */
export const STANDOFF_POSITIONS: Vec2[] = [
  { x: -34.0, y: 55.0 }, // Standoff_01 (FL outer)
  { x: 34.0, y: 55.0 }, // Standoff_02 (FR outer)
  { x: -49.5, y: 40.0 }, // Standoff_03 (FL side)
  { x: 49.5, y: 40.0 }, // Standoff_04 (FR side)
  { x: -49.5, y: -40.0 }, // Standoff_05 (RL side)
  { x: 49.5, y: -40.0 }, // Standoff_06 (RR side)
  { x: -34.0, y: -55.0 }, // Standoff_07 (RL outer)
  { x: 34.0, y: -55.0 }, // Standoff_08 (RR outer)
];

/**
 * Top Center Plate: 12 x M3 (Ø3.0 mm) mounting holes (matching CP2-CNC-01):
 *   - 8 standoff perimeter holes (aligned with Standoff_01..08)
 *   - 4 inner diagonal arm-clamp holes (along 45° axes)
 */
export const TOP_PLATE_HOLES: Hole2D[] = [
  ...STANDOFF_POSITIONS.map((p, i) => ({
    x: p.x,
    y: p.y,
    diameter: FRAME_DIMS.m3Diameter,
    label: `Standoff_0${i + 1}`,
  })),
  { x: -24.5, y: 24.5, diameter: FRAME_DIMS.m3Diameter, label: 'Arm_FL_Inner' },
  { x: 24.5, y: 24.5, diameter: FRAME_DIMS.m3Diameter, label: 'Arm_FR_Inner' },
  { x: -24.5, y: -24.5, diameter: FRAME_DIMS.m3Diameter, label: 'Arm_RL_Inner' },
  { x: 24.5, y: -24.5, diameter: FRAME_DIMS.m3Diameter, label: 'Arm_RR_Inner' },
];

/**
 * Top Center Plate: 4 weight-reduction cutouts around the central X-spine
 * matching Part 1 of CP2-CNC-01.
 */
export const TOP_PLATE_CUTOUTS: Vec2[][] = [
  // Top cutout (trapezoid pocket)
  buildRoundedPolygon(
    [
      { x: -20.0, y: 47.0 },
      { x: 20.0, y: 47.0 },
      { x: 11.0, y: 27.0 },
      { x: -11.0, y: 27.0 },
    ],
    4.0
  ),
  // Bottom cutout
  buildRoundedPolygon(
    [
      { x: -11.0, y: -27.0 },
      { x: 11.0, y: -27.0 },
      { x: 20.0, y: -47.0 },
      { x: -20.0, y: -47.0 },
    ],
    4.0
  ),
  // Left cutout
  buildRoundedPolygon(
    [
      { x: -31.5, y: 18.0 },
      { x: -17.5, y: 9.0 },
      { x: -17.5, y: -9.0 },
      { x: -31.5, y: -18.0 },
    ],
    3.5
  ),
  // Right cutout
  buildRoundedPolygon(
    [
      { x: 17.5, y: 9.0 },
      { x: 31.5, y: 18.0 },
      { x: 31.5, y: -18.0 },
      { x: 17.5, y: -9.0 },
    ],
    3.5
  ),
];

/**
 * Bottom Center Plate: matching 8 standoff holes + Naza-M V2 FC holes +
 * P330CB mainboard standoff holes + 4 arm clamp holes.
 */
export const BOTTOM_PLATE_HOLES: Hole2D[] = [
  // 8 matching hex standoff holes
  ...STANDOFF_POSITIONS.map((p, i) => ({
    x: p.x,
    y: p.y,
    diameter: FRAME_DIMS.m3Diameter,
    label: `Standoff_0${i + 1}`,
  })),
  // Naza-M V2 flight controller mounting pattern (inner cluster)
  { x: -16.0, y: 20.0, diameter: FRAME_DIMS.m3Diameter, label: 'Naza_FL' },
  { x: 16.0, y: 20.0, diameter: FRAME_DIMS.m3Diameter, label: 'Naza_FR' },
  { x: -16.0, y: -20.0, diameter: FRAME_DIMS.m3Diameter, label: 'Naza_RL' },
  { x: 16.0, y: -20.0, diameter: FRAME_DIMS.m3Diameter, label: 'Naza_RR' },
  // P330CB mainboard standoff holes (wider electronics grid)
  { x: -31.0, y: 31.0, diameter: FRAME_DIMS.m3Diameter, label: 'P330_1' },
  { x: 31.0, y: 31.0, diameter: FRAME_DIMS.m3Diameter, label: 'P330_2' },
  { x: -31.0, y: -31.0, diameter: FRAME_DIMS.m3Diameter, label: 'P330_3' },
  { x: 31.0, y: -31.0, diameter: FRAME_DIMS.m3Diameter, label: 'P330_4' },
  { x: -33.0, y: 11.0, diameter: FRAME_DIMS.m3Diameter, label: 'P330_5' },
  { x: 33.0, y: 11.0, diameter: FRAME_DIMS.m3Diameter, label: 'P330_6' },
  { x: -33.0, y: -11.0, diameter: FRAME_DIMS.m3Diameter, label: 'P330_7' },
  { x: 33.0, y: -11.0, diameter: FRAME_DIMS.m3Diameter, label: 'P330_8' },
  // 4 inner arm/gimbal auxiliary holes
  { x: -10.5, y: 41.0, diameter: FRAME_DIMS.m3Diameter, label: 'Aux_F1' },
  { x: 10.5, y: 41.0, diameter: FRAME_DIMS.m3Diameter, label: 'Aux_F2' },
  { x: -24.5, y: -41.0, diameter: FRAME_DIMS.m3Diameter, label: 'Aux_R1' },
  { x: 24.5, y: -41.0, diameter: FRAME_DIMS.m3Diameter, label: 'Aux_R2' },
];

/**
 * Bottom Center Plate rectangular cable/power pass-through slot near rear edge
 * matching Part 2 of CP2-CNC-01.
 */
export const BOTTOM_PLATE_CUTOUTS: Vec2[][] = [
  buildRoundedPolygon(
    [
      { x: -15.0, y: -30.5 },
      { x: 15.0, y: -30.5 },
      { x: 15.0, y: -46.5 },
      { x: -15.0, y: -46.5 },
    ],
    3.0
  ),
];

/**
 * Single Frame Arm contour in local coordinates where:
 *   +X runs radially outward from drone center (0, 0) to motor tip (191.0, 0).
 *   Total length = 185.0 mm (from X = 6.0 mm to X = 191.0 mm).
 *   Main beam width = 20.0 mm (Y = -10.0 to +10.0).
 *   Inner nose tapers gracefully so 4 arms at 45° NEVER overlap adjacent arms!
 *   Outer motor pad centered at X = 175.0 mm (wheelbase diagonal = 350.0 mm),
 *   radius = 16.0 mm.
 */
export function buildArmOutline(): Vec2[] {
  const motorX = FRAME_DIMS.motorRadius; // 175.0
  const padR = FRAME_DIMS.armMotorPadRadius; // 16.0
  const innerX = motorX + padR - FRAME_DIMS.armLength; // 6.0
  const hw = FRAME_DIMS.armWidth / 2; // 10.0

  // Angle where the 10 mm half-width meets the circular motor pad of radius 16 mm
  const sinA = hw / padR;
  const joinAngle = Math.asin(sinA); // ~38.68°
  const padJoinX = motorX - Math.cos(joinAngle) * padR; // ~162.51

  // Inner taper avoids interpenetration at 45° sector boundary (|y| < x)
  const pts: Vec2[] = [
    { x: innerX, y: -3.2 },
    { x: 15.5, y: -hw },
    { x: padJoinX - 8.0, y: -hw },
    { x: padJoinX, y: -hw },
  ];

  // Outer circular motor pad CCW from -(pi - joinAngle) around 0 to +(pi - joinAngle)
  const arcSteps = 22;
  const startA = -Math.PI + joinAngle;
  const endA = Math.PI - joinAngle;
  for (let i = 1; i <= arcSteps; i++) {
    const a = startA + ((endA - startA) * i) / arcSteps;
    pts.push({
      x: motorX + Math.cos(a) * padR,
      y: Math.sin(a) * padR,
    });
  }

  // Return along +Y beam back to inner nose
  pts.push({ x: padJoinX - 8.0, y: hw });
  pts.push({ x: 15.5, y: hw });
  pts.push({ x: innerX, y: 3.2 });

  return pts;
}

/**
 * Holes inside each Frame Arm (local coords along +X axis):
 *   - Outer motor center shaft: Ø 12.0 mm at X = 175.0 mm
 *   - Outer motor mount pattern: 16.0 x 19.0 mm (M3 Ø 3.0 mm)
 *   - Inner root mounting holes: 4 x M3 (Ø 3.0 mm)
 */
export function buildArmHoles(): Hole2D[] {
  const motorX = FRAME_DIMS.motorRadius; // 175.0
  const halfLen = FRAME_DIMS.armMotorPatternLength / 2; // 9.5
  const halfWid = FRAME_DIMS.armMotorPatternWidth / 2; // 8.0
  return [
    { x: motorX, y: 0, diameter: FRAME_DIMS.armCenterShaftDiameter, label: 'Center_Shaft' },
    { x: motorX - halfLen, y: -halfWid, diameter: FRAME_DIMS.m3Diameter, label: 'Motor_M3_1' },
    { x: motorX - halfLen, y: halfWid, diameter: FRAME_DIMS.m3Diameter, label: 'Motor_M3_2' },
    { x: motorX + halfLen, y: -halfWid, diameter: FRAME_DIMS.m3Diameter, label: 'Motor_M3_3' },
    { x: motorX + halfLen, y: halfWid, diameter: FRAME_DIMS.m3Diameter, label: 'Motor_M3_4' },
    // Inner root mounting pattern (aligned along beam)
    { x: 24.0, y: -5.5, diameter: FRAME_DIMS.m3Diameter, label: 'Root_M3_1' },
    { x: 24.0, y: 5.5, diameter: FRAME_DIMS.m3Diameter, label: 'Root_M3_2' },
    { x: 38.0, y: -5.5, diameter: FRAME_DIMS.m3Diameter, label: 'Root_M3_3' },
    { x: 38.0, y: 5.5, diameter: FRAME_DIMS.m3Diameter, label: 'Root_M3_4' },
  ];
}

/**
 * Gimbal Dampener Plate outline (45.0 x 60.0 mm, Part 4 of CP2-CNC-01).
 */
export function buildGimbalPlateOutline(): Vec2[] {
  const hw = FRAME_DIMS.gimbalPlateWidth / 2; // 22.5
  const hl = FRAME_DIMS.gimbalPlateLength / 2; // 30.0
  return buildRoundedPolygon(
    [
      { x: -13.0, y: hl },
      { x: 13.0, y: hl },
      { x: hw, y: 20.5 },
      { x: hw, y: -20.5 },
      { x: 13.0, y: -hl },
      { x: -13.0, y: -hl },
      { x: -hw, y: -20.5 },
      { x: -hw, y: 20.5 },
    ],
    6.5,
    5
  );
}

export const GIMBAL_DAMPER_POSITIONS: Vec2[] = [
  { x: -FRAME_DIMS.gimbalDamperHoleOffsetX, y: FRAME_DIMS.gimbalDamperHoleOffsetY },
  { x: FRAME_DIMS.gimbalDamperHoleOffsetX, y: FRAME_DIMS.gimbalDamperHoleOffsetY },
  { x: -FRAME_DIMS.gimbalDamperHoleOffsetX, y: -FRAME_DIMS.gimbalDamperHoleOffsetY },
  { x: FRAME_DIMS.gimbalDamperHoleOffsetX, y: -FRAME_DIMS.gimbalDamperHoleOffsetY },
];

export const GIMBAL_PLATE_HOLES: Hole2D[] = [
  ...GIMBAL_DAMPER_POSITIONS.map((p, i) => ({
    x: p.x,
    y: p.y,
    diameter: FRAME_DIMS.gimbalDamperHoleDiameter,
    label: `Damper_0${i + 1}`,
  })),
  // 4 inner M3 Zenmuse H3-2D/H3-3D mount holes
  { x: -9.5, y: 12.5, diameter: FRAME_DIMS.m3Diameter, label: 'Zenmuse_M3_1' },
  { x: 9.5, y: 12.5, diameter: FRAME_DIMS.m3Diameter, label: 'Zenmuse_M3_2' },
  { x: -9.5, y: -12.5, diameter: FRAME_DIMS.m3Diameter, label: 'Zenmuse_M3_3' },
  { x: 9.5, y: -12.5, diameter: FRAME_DIMS.m3Diameter, label: 'Zenmuse_M3_4' },
];

export const GIMBAL_PLATE_CUTOUTS: Vec2[][] = [
  // Left vertical slot
  buildRoundedPolygon(
    [
      { x: -17.5, y: 11.0 },
      { x: -13.0, y: 11.0 },
      { x: -13.0, y: -11.0 },
      { x: -17.5, y: -11.0 },
    ],
    2.0
  ),
  // Right vertical slot
  buildRoundedPolygon(
    [
      { x: 13.0, y: 11.0 },
      { x: 17.5, y: 11.0 },
      { x: 17.5, y: -11.0 },
      { x: 13.0, y: -11.0 },
    ],
    2.0
  ),
];

/**
 * Generates exact 3D points for a landing skid side assembly (Left: side = -1, Right: side = +1).
 * Floor touches outer edge of Ø12 mm tube at Z = 0.0 (tube centerline Z = 6.0 mm).
 */
export function buildSkidPaths(side: -1 | 1): {
  rail: Vec3[];
  frontLeg: Vec3[];
  rearLeg: Vec3[];
} {
  const railX = side * FRAME_DIMS.skidRailHalfSpanX;
  const railZ = FRAME_DIMS.skidTubeRadius; // 6.0 mm -> bottom sits flush at Z = 0.0 mm
  const tipY = FRAME_DIMS.skidRailTipY;
  const tipZ = FRAME_DIMS.skidRailTipZ;
  const flatY = FRAME_DIMS.skidRailFlatHalfLengthY;
  const mountX = side * FRAME_DIMS.skidMountHalfSpanX;
  const mountY = FRAME_DIMS.skidMountHalfSpanY;
  const mountZ = FRAME_DIMS.bottomPlateBottomZ - 3.0; // enters clamp flush at Z = 175.0 mm

  return {
    rail: [
      { x: railX, y: -tipY, z: tipZ },
      { x: railX, y: -flatY, z: railZ },
      { x: railX, y: 0, z: railZ },
      { x: railX, y: flatY, z: railZ },
      { x: railX, y: tipY, z: tipZ },
    ],
    frontLeg: [
      { x: railX, y: 62.0, z: railZ },
      { x: railX * 0.85, y: 55.0, z: 54.0 },
      { x: mountX * 1.15, y: mountY + 2.0, z: 145.0 },
      { x: mountX, y: mountY, z: mountZ },
    ],
    rearLeg: [
      { x: railX, y: -62.0, z: railZ },
      { x: railX * 0.85, y: -55.0, z: 54.0 },
      { x: mountX * 1.15, y: -mountY - 2.0, z: 145.0 },
      { x: mountX, y: -mountY, z: mountZ },
    ],
  };
}

/**
 * Evaluates a point along the rear-right leg strut at fraction t in [0, 1]
 * so the Compass Mast clamp wraps squarely around the Ø12 mm leg tube.
 */
export function getCompassClampPosition(): Vec3 {
  const { rearLeg } = buildSkidPaths(1);
  // Interpolate near t ≈ 0.45 along the rear-right leg (around Z ≈ 88 mm)
  const p1 = rearLeg[1];
  const p2 = rearLeg[2];
  const frac = (FRAME_DIMS.compassMastMountZ - p1.z) / (p2.z - p1.z);
  return {
    x: p1.x + (p2.x - p1.x) * frac,
    y: p1.y + (p2.y - p1.y) * frac,
    z: FRAME_DIMS.compassMastMountZ,
  };
}

/**
 * Full component catalog mapping Blender object names to human-readable specs.
 */
export const COMPONENT_CATALOG: ComponentSpec[] = [
  {
    id: 'Top_Plate',
    blenderName: 'Top_Plate',
    label: 'Pelat Atas (Top Center Plate)',
    category: 'plate',
    material: 'carbon',
    quantity: 1,
    dimensions: '115.0 × 135.0 × 1.5 mm',
    notes: '4 weight-reduction cutouts, 12 lubang M3 (Ø3.0 mm)',
  },
  {
    id: 'Bottom_Plate',
    blenderName: 'Bottom_Plate',
    label: 'Pelat Bawah (Bottom Center Plate)',
    category: 'plate',
    material: 'carbon',
    quantity: 1,
    dimensions: '115.0 × 135.0 × 2.0 mm',
    notes: 'Pola lubang Naza-M V2 & mainboard P330CB + slot kabel',
  },
  {
    id: 'Arms',
    blenderName: 'Arm_FL, Arm_FR, Arm_RL, Arm_RR',
    label: 'Lengan X-Frame (4×)',
    category: 'arm',
    material: 'carbon',
    quantity: 4,
    dimensions: '185.0 × 20.0 × 4.0 mm',
    notes: 'Sudut 45°, dudukan motor 16×19 mm M3 & poros Ø12.0 mm',
  },
  {
    id: 'Standoffs',
    blenderName: 'Standoff_01..08',
    label: 'Standoff Heksagonal (8×)',
    category: 'hardware',
    material: 'aluminum',
    quantity: 8,
    dimensions: 'H 35.0 mm · Ø 5.5 mm',
    notes: '6061-T6 Red Anodized dengan baut M3×8 atas & M3×6 bawah',
  },
  {
    id: 'Gimbal_Plates',
    blenderName: 'Gimbal_Plate_Top / Bottom',
    label: 'Pelat Peredam Gimbal (2×)',
    category: 'gimbal',
    material: 'carbon',
    quantity: 2,
    dimensions: '45.0 × 60.0 × 1.5 mm',
    notes: 'Zenmuse H3-2D/H3-3D, 4 lubang damper Ø9.0 mm + 2 slot samping',
  },
  {
    id: 'Dampers',
    blenderName: 'Damper_01..04',
    label: 'Bola Karet Damper (4×)',
    category: 'gimbal',
    material: 'rubber',
    quantity: 4,
    dimensions: 'Leher Ø 9.0 mm · H 16.0 mm',
    notes: 'Black matte rubber (roughness 0.85), profil hourglass berongga',
  },
  {
    id: 'Battery_Bay',
    blenderName: 'Battery_Bay',
    label: 'Slot Baterai Belakang & Adapter',
    category: 'battery',
    material: 'carbon',
    quantity: 1,
    dimensions: 'Dalam 45.0 × 78.0 × 128.0 mm',
    notes: 'Dudukan Phantom 2 5200mAh + pelat kontak pin kuningan',
  },
  {
    id: 'Skids',
    blenderName: 'Skid_Left, Skid_Right',
    label: 'Landing Skid & Klem (Ø12 mm)',
    category: 'skid',
    material: 'carbon',
    quantity: 2,
    dimensions: 'Tinggi 175.0 mm · Span 240.0 mm',
    notes: 'Pipa karbon Ø12.0 mm + klem aluminium merah & baut M3',
  },
  {
    id: 'Compass_Mast',
    blenderName: 'Compass_Mast',
    label: 'Tiang Kompas Vertikal',
    category: 'skid',
    material: 'carbon',
    quantity: 1,
    dimensions: 'Z 88–234 mm · Puck Ø 28 mm',
    notes: 'Terpasang di kaki belakang kanan dengan klem Ø12 mm',
  },
];

export const TECHNICAL_SPECS = [
  { label: 'Wheelbase Diagonal', value: '350.0 mm', source: 'CP2-350-02' },
  { label: 'Jarak Motor X-Y', value: '247.5 × 247.5 mm', source: 'Turunan 350/√2' },
  { label: 'Pelat Atas (Top)', value: '115.0 × 135.0 × 1.5 mm', source: 'CP2-CNC-01 · Part 1' },
  { label: 'Pelat Bawah (Bottom)', value: '115.0 × 135.0 × 2.0 mm', source: 'CP2-CNC-01 · Part 2' },
  { label: 'Standoff Tengah (8×)', value: 'H 35.0 mm · Ø 5.5 mm Hex', source: 'CP2-350-02 · Detail B' },
  { label: 'Lengan Frame (4×)', value: '185.0 × 20.0 × 4.0 mm', source: 'CP2-CNC-01 · Part 3' },
  { label: 'Pola Dudukan Motor', value: '16.0 × 19.0 mm (M3) · Ø 12 mm', source: 'CP2-CNC-01 · Part 3' },
  { label: 'Slot Baterai Dalam', value: '45.0 × 78.0 × 128.0 mm', source: 'CP2-350-02 · Pot. A-A' },
  { label: 'Pelat Gimbal (2×)', value: '45.0 × 60.0 × 1.5 mm', source: 'CP2-CNC-01 · Part 4' },
  { label: 'Bola Damper (4×)', value: 'Lubang Ø 9.0 mm · H 16.0 mm', source: 'CP2-350-02 · Detail' },
  { label: 'Tinggi Skid → Pelat Bawah', value: '175.0 mm (pipa Ø 12 mm)', source: 'CP2-350-02 · Depan' },
  { label: 'Bentang Kaki Skid', value: '240.0 mm', source: 'CP2-350-02 · Depan' },
] as const;
