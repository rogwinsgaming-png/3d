import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARM_CONFIGS,
  BOTTOM_PLATE_HOLES,
  buildArmHoles,
  buildArmOutline,
  buildCenterPlateOutline,
  buildSkidPaths,
  FRAME_DIMS,
  GIMBAL_PLATE_HOLES,
  STANDOFF_POSITIONS,
  TOP_PLATE_HOLES,
} from './frameSpec';
import { generateBlenderPythonScript } from './blenderScript';

test('diagonal wheelbase is exactly 350.0 mm and XY span matches 247.5 mm', () => {
  const motorXY = FRAME_DIMS.motorOffsetXY;
  const diagonal = Math.hypot(motorXY * 2, motorXY * 2);
  assert.ok(Math.abs(diagonal - 350.0) < 0.01);
  assert.ok(Math.abs(motorXY * 2 - 247.487) < 0.05);
});

test('vertical Z stack preserves 175.0 mm skid height and 35.0 mm standoff clearance', () => {
  assert.equal(FRAME_DIMS.bottomPlateBottomZ, 175.0);
  assert.equal(FRAME_DIMS.bottomPlateTopZ, 177.0);
  assert.equal(FRAME_DIMS.standoffTopZ - FRAME_DIMS.standoffBottomZ, 35.0);
  assert.equal(FRAME_DIMS.topPlateBottomZ, 212.0);
  assert.equal(FRAME_DIMS.topPlateTopZ, 213.5);
  assert.equal(FRAME_DIMS.armTopZ - FRAME_DIMS.armBottomZ, 4.0);
});

test('center plates match 115.0 x 135.0 mm envelope and share 8 identical standoff holes', () => {
  const outline = buildCenterPlateOutline();
  const minX = Math.min(...outline.map((p) => p.x));
  const maxX = Math.max(...outline.map((p) => p.x));
  const minY = Math.min(...outline.map((p) => p.y));
  const maxY = Math.max(...outline.map((p) => p.y));
  assert.ok(Math.abs(maxX - minX - 115.0) < 0.5);
  assert.ok(Math.abs(maxY - minY - 135.0) < 0.5);

  assert.equal(STANDOFF_POSITIONS.length, 8);
  assert.equal(TOP_PLATE_HOLES.length, 12);

  for (let i = 0; i < 8; i++) {
    const s = STANDOFF_POSITIONS[i];
    const topMatch = TOP_PLATE_HOLES.find(
      (h) => Math.abs(h.x - s.x) < 0.01 && Math.abs(h.y - s.y) < 0.01
    );
    const botMatch = BOTTOM_PLATE_HOLES.find(
      (h) => Math.abs(h.x - s.x) < 0.01 && Math.abs(h.y - s.y) < 0.01
    );
    assert.ok(topMatch, `Top plate missing standoff hole ${i + 1}`);
    assert.ok(botMatch, `Bottom plate missing standoff hole ${i + 1}`);
    assert.equal(topMatch.diameter, 3.0);
    assert.equal(botMatch.diameter, 3.0);
  }
});

test('arms are 185.0 mm long, 20.0 mm wide, and never overlap adjacent 45° arms', () => {
  const outline = buildArmOutline();
  const minX = Math.min(...outline.map((p) => p.x));
  const maxX = Math.max(...outline.map((p) => p.x));
  const maxAbsY = Math.max(...outline.map((p) => Math.abs(p.y)));
  assert.ok(Math.abs(maxX - minX - 185.0) < 0.1);
  assert.ok(maxAbsY >= 10.0);

  // Every point in the arm inner root (x < 40) must stay inside its +/-45° sector (|y| < x)
  for (const p of outline) {
    if (p.x < 40) {
      assert.ok(
        Math.abs(p.y) < p.x - 0.1,
        `Arm vertex (${p.x}, ${p.y}) intrudes on adjacent 45° sector`
      );
    }
  }

  // Motor pattern is 16 x 19 mm M3 around X = 175 mm with Ø12 mm center shaft
  const holes = buildArmHoles();
  const shaft = holes.find((h) => h.label === 'Center_Shaft');
  assert.ok(shaft);
  assert.equal(shaft.x, 175.0);
  assert.equal(shaft.diameter, 12.0);
  const motorHoles = holes.filter((h) => h.label?.startsWith('Motor_M3'));
  assert.equal(motorHoles.length, 4);
  const mXs = motorHoles.map((h) => h.x);
  const mYs = motorHoles.map((h) => h.y);
  assert.equal(Math.max(...mXs) - Math.min(...mXs), 19.0);
  assert.equal(Math.max(...mYs) - Math.min(...mYs), 16.0);
});

test('gimbal plate has 4 damper ball holes at Ø9.0 mm and skids span 240.0 mm', () => {
  const damperHoles = GIMBAL_PLATE_HOLES.filter((h) => h.diameter === 9.0);
  assert.equal(damperHoles.length, 4);

  const left = buildSkidPaths(-1);
  const right = buildSkidPaths(1);
  const span = right.rail[2].x - left.rail[2].x;
  assert.equal(span, 240.0);
  // Bottom of Ø12 mm tube sits flush on floor Z = 0.0
  assert.equal(left.rail[2].z - FRAME_DIMS.skidTubeRadius, 0.0);
});

test('generated Blender Python script contains all required objects, materials, and safe APIs', () => {
  const script = generateBlenderPythonScript();
  const requiredNames = [
    'Phantom2_Custom_Frame',
    'Top_Plate',
    'Bottom_Plate',
    ...ARM_CONFIGS.map((a) => a.id),
    'Standoff_',
    'Gimbal_Plate_Top',
    'Gimbal_Plate_Bottom',
    'Damper_',
    'Battery_Bay',
    'Battery_Contact_Plate',
    'Skid_Left',
    'Skid_Right',
    'Compass_Mast',
    'MAT_Carbon_Fiber_3K_Matte',
    'MAT_Aluminum_Red_Anodized',
    'MAT_Rubber_Black_Matte',
    'Studio_Camera',
    'Studio_Key_Light',
  ];
  for (const token of requiredNames) {
    assert.ok(script.includes(token), `Missing token in Python script: ${token}`);
  }
  // Ensure deprecated Blender 4.x/5.x API is NOT used
  assert.equal(script.includes('use_auto_smooth = True'), false);
  assert.equal(script.includes('ShaderNodeTexMusgrave'), false);
  assert.equal(script.includes('diameter1='), false);
});
