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
} from './frameSpec';

export interface ScriptSection {
  id: string;
  label: string;
  marker: string;
}

export const SCRIPT_SECTIONS: ScriptSection[] = [
  { id: 'config', label: 'Konfigurasi & Skala', marker: '# SECTION: CONFIG' },
  { id: 'helpers', label: 'Utilitas bmesh & Kurva', marker: '# SECTION: HELPERS' },
  { id: 'materials', label: 'Material PBR', marker: '# SECTION: MATERIALS' },
  { id: 'plates', label: 'Pelat Atas & Bawah', marker: '# SECTION: PLATES' },
  { id: 'arms', label: 'Lengan X-Frame', marker: '# SECTION: ARMS' },
  { id: 'standoffs', label: 'Standoff & Baut M3', marker: '# SECTION: STANDOFFS' },
  { id: 'battery', label: 'Slot Baterai', marker: '# SECTION: BATTERY' },
  { id: 'gimbal', label: 'Gimbal & Damper', marker: '# SECTION: GIMBAL' },
  { id: 'skids', label: 'Skid & Tiang Kompas', marker: '# SECTION: SKIDS' },
  { id: 'studio', label: 'Lampu & Kamera', marker: '# SECTION: STUDIO' },
];

function f(n: number): string {
  return Number(n.toFixed(4)).toString();
}

function pyVec2List(pts: Vec2[]): string {
  return '[\n' + pts.map((p) => `    (${f(p.x)}, ${f(p.y)}),`).join('\n') + '\n]';
}

function pyVec3List(pts: Vec3[]): string {
  return '[' + pts.map((p) => `(${f(p.x)}, ${f(p.y)}, ${f(p.z)})`).join(', ') + ']';
}

function pyHoleList(holes: Hole2D[]): string {
  return (
    '[\n' +
    holes.map((h) => `    (${f(h.x)}, ${f(h.y)}, ${f(h.diameter)}),`).join('\n') +
    '\n]'
  );
}

function pyCutoutList(cutouts: Vec2[][]): string {
  return (
    '[\n' +
    cutouts
      .map(
        (poly) =>
          '    [\n' +
          poly.map((p) => `        (${f(p.x)}, ${f(p.y)}),`).join('\n') +
          '\n    ],'
      )
      .join('\n') +
    '\n]'
  );
}

export function generateBlenderPythonScript(): string {
  const topOutline = buildCenterPlateOutline();
  const armOutline = buildArmOutline();
  const armHoles = buildArmHoles();
  const gimbalOutline = buildGimbalPlateOutline();
  const skidLeft = buildSkidPaths(-1);
  const skidRight = buildSkidPaths(1);
  const compassClamp = getCompassClampPosition();

  const armConfigsPy = ARM_CONFIGS.map(
    (a) => `    ("${a.id}", ${f(a.angleDeg)}),`
  ).join('\n');

  const standoffCoordsPy = STANDOFF_POSITIONS.map(
    (p) => `    (${f(p.x)}, ${f(p.y)}),`
  ).join('\n');

  const damperCoordsPy = GIMBAL_DAMPER_POSITIONS.map(
    (p) => `    (${f(p.x)}, ${f(p.y)}),`
  ).join('\n');

  return `# ==============================================================================
# CUSTOM CARBON FIBER FRAME — DJI PHANTOM 2 (WHEELBASE 350.0 mm)
# Blender Python Script (bpy + bmesh)
# Kompatibel: Blender 3.x / 4.x / 5.x (tanpa API usang / deprecated)
#
# Referensi Gambar Kerja:
#   - Lembar 1: CP2-CNC-01 (Pola Potong CNC Frame, Skala 1:1 / MM)
#   - Lembar 2: CP2-350-02 (Detail Perakitan & Skid, Skala 1:2 / MM)
#
# Cara Menjalankan:
#   1. Buka Blender -> Tab "Scripting" -> New Text
#   2. Paste seluruh skrip ini ke Text Editor
#   3. Klik tombol "Run Script" (ikon Play)
# ==============================================================================

import math
import bpy
import bmesh
from mathutils import Matrix, Vector

# ==============================================================================
# SECTION: CONFIG
# Konfigurasi Skala (1 Blender Unit = 1 Meter; UI menampilkan Milimeter)
# ==============================================================================
MM = 0.001
COLLECTION_NAME = "Phantom2_Custom_Frame"

# Dimensi Utama (mm)
WHEELBASE_DIAGONAL = ${f(FRAME_DIMS.wheelbaseDiagonal)}
MOTOR_RADIUS = ${f(FRAME_DIMS.motorRadius)}

SKID_TUBE_DIAMETER = ${f(FRAME_DIMS.skidTubeDiameter)}
SKID_TUBE_RADIUS = ${f(FRAME_DIMS.skidTubeRadius)}
SKID_HEIGHT_TO_BOTTOM_PLATE = ${f(FRAME_DIMS.skidHeightToBottomPlate)}
SKID_BOTTOM_SPAN = ${f(FRAME_DIMS.skidBottomSpan)}

BOTTOM_PLATE_THICK = ${f(FRAME_DIMS.bottomPlateThickness)}
STANDOFF_HEIGHT = ${f(FRAME_DIMS.standoffHeight)}
STANDOFF_OD = ${f(FRAME_DIMS.standoffOuterDiameter)}
TOP_PLATE_THICK = ${f(FRAME_DIMS.topPlateThickness)}
ARM_THICK = ${f(FRAME_DIMS.armThickness)}

# Elevasi Z (Lantai = 0.0 mm)
Z_BOTTOM_PLATE_BOT = SKID_HEIGHT_TO_BOTTOM_PLATE            # 175.0 mm
Z_BOTTOM_PLATE_TOP = Z_BOTTOM_PLATE_BOT + BOTTOM_PLATE_THICK # 177.0 mm
Z_STANDOFF_BOT = Z_BOTTOM_PLATE_TOP                          # 177.0 mm
Z_STANDOFF_TOP = Z_STANDOFF_BOT + STANDOFF_HEIGHT            # 212.0 mm
Z_TOP_PLATE_BOT = Z_STANDOFF_TOP                             # 212.0 mm
Z_TOP_PLATE_TOP = Z_TOP_PLATE_BOT + TOP_PLATE_THICK          # 213.5 mm
Z_ARM_TOP = Z_TOP_PLATE_BOT                                  # 212.0 mm
Z_ARM_BOT = Z_ARM_TOP - ARM_THICK                            # 208.0 mm

# Slot Baterai Belakang (45 x 78 x 128 mm ruang dalam)
BAT_INNER_H = ${f(FRAME_DIMS.batteryInnerHeight)}
BAT_INNER_W = ${f(FRAME_DIMS.batteryInnerWidth)}
BAT_INNER_L = ${f(FRAME_DIMS.batteryInnerLength)}
BAT_WALL = ${f(FRAME_DIMS.batteryWallThickness)}
BAT_FRONT_Y = ${f(FRAME_DIMS.batteryBayFrontY)}
BAT_CENTER_Z = ${f(FRAME_DIMS.batteryBayCenterZ)}

# Gimbal Zenmuse H3-2D / H3-3D
GIMBAL_THICK = ${f(FRAME_DIMS.gimbalPlateThickness)}
GIMBAL_CENTER_Y = ${f(FRAME_DIMS.gimbalCenterY)}
GIMBAL_TOP_PLATE_TOP_Z = ${f(FRAME_DIMS.gimbalTopPlateTopZ)}
GIMBAL_DAMPER_H = ${f(FRAME_DIMS.gimbalDamperHeight)}
GIMBAL_DAMPER_HOLE_D = ${f(FRAME_DIMS.gimbalDamperHoleDiameter)}

# Tiang Kompas Vertikal
COMPASS_CLAMP_POS = (${f(compassClamp.x)}, ${f(compassClamp.y)}, ${f(compassClamp.z)})
COMPASS_TOP_Z = ${f(FRAME_DIMS.compassMastTopZ)}
COMPASS_PUCK_D = ${f(FRAME_DIMS.compassPuckDiameter)}

# Data Kontur & Pola Lubang (mm)
CENTER_PLATE_OUTLINE = ${pyVec2List(topOutline)}

STANDOFF_COORDS = [
${standoffCoordsPy}
]

TOP_PLATE_HOLES = ${pyHoleList(TOP_PLATE_HOLES)}

TOP_PLATE_CUTOUTS = ${pyCutoutList(TOP_PLATE_CUTOUTS)}

BOTTOM_PLATE_HOLES = ${pyHoleList(BOTTOM_PLATE_HOLES)}

BOTTOM_PLATE_CUTOUTS = ${pyCutoutList(BOTTOM_PLATE_CUTOUTS)}

ARM_CONFIGS = [
${armConfigsPy}
]

ARM_OUTLINE = ${pyVec2List(armOutline)}

ARM_HOLES = ${pyHoleList(armHoles)}

GIMBAL_OUTLINE = ${pyVec2List(gimbalOutline)}

GIMBAL_DAMPER_COORDS = [
${damperCoordsPy}
]

GIMBAL_HOLES = ${pyHoleList(GIMBAL_PLATE_HOLES)}

GIMBAL_CUTOUTS = ${pyCutoutList(GIMBAL_PLATE_CUTOUTS)}

SKID_LEFT_PATHS = {
    "rail": ${pyVec3List(skidLeft.rail)},
    "front": ${pyVec3List(skidLeft.frontLeg)},
    "rear": ${pyVec3List(skidLeft.rearLeg)},
}

SKID_RIGHT_PATHS = {
    "rail": ${pyVec3List(skidRight.rail)},
    "front": ${pyVec3List(skidRight.frontLeg)},
    "rear": ${pyVec3List(skidRight.rearLeg)},
}


# ==============================================================================
# SECTION: HELPERS
# Utilitas Scene, bmesh, & Pembuatan Pelat CNC Bersih (Lubang Tembus Akurat)
# ==============================================================================
def reset_scene_and_collection(name):
    """Membersihkan objek default secara aman dan membuat collection baru."""
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0
    if hasattr(scene.unit_settings, "length_unit"):
        scene.unit_settings.length_unit = 'MILLIMETERS'

    # Hapus objek bawaan tanpa bergantung pada konteks viewport operator
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)

    # Hapus collection lama dengan nama sama bila ada
    old_col = bpy.data.collections.get(name)
    if old_col is not None:
        bpy.data.collections.remove(old_col)

    # Bersihkan data yatim (orphan)
    for block_col in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
        for block in list(block_col):
            if block.users == 0:
                block_col.remove(block)

    col = bpy.data.collections.new(name)
    scene.collection.children.link(col)
    return col


def link_to_collection(obj, col):
    """Menautkan objek hanya ke collection target."""
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


def circle_points_2d(cx, cy, diameter, segments=20):
    """Menghasilkan titik-titik lingkaran 2D (dalam satuan meter)."""
    r = (diameter * 0.5) * MM
    cx_m, cy_m = cx * MM, cy * MM
    return [
        (cx_m + math.cos(2.0 * math.pi * i / segments) * r,
         cy_m + math.sin(2.0 * math.pi * i / segments) * r)
        for i in range(segments)
    ]


def apply_smart_shading(mesh, angle_deg=35.0):
    """
    Pengaturan smooth/flat shading yang kompatibel di Blender 3.x / 4.x / 5.x
    tanpa menggunakan API usang 'mesh.use_auto_smooth'.
    """
    cos_thresh = math.cos(math.radians(angle_deg))
    for poly in mesh.polygons:
        # Bidang datar pelat tetap flat agar tidak terjadi shading artifact
        if abs(poly.normal.z) > cos_thresh:
            poly.use_smooth = False
        else:
            poly.use_smooth = True


def add_edge_bevel_modifier(obj, width_mm=0.22, segments=2, angle_deg=32.0):
    """Menambahkan bevel halus pada tepi tajam CNC agar menangkap highlight."""
    mod = obj.modifiers.new(name="CNC_Bevel", type='BEVEL')
    mod.width = width_mm * MM
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(angle_deg)
    mod.use_clamp_overlap = True
    return mod


def create_cnc_plate(name, outline_mm, holes_mm, cutouts_mm, thickness_mm, z_bottom_mm, col, mat, rotation_z_deg=0.0):
    """
    Membuat pelat CNC 3K carbon fiber dari kurva 2D dengan spline lubang dalam,
    lalu mengonversinya menjadi mesh bersih melalui evaluated depsgraph.
    Keunggulan:
      - Semua lubang baut M3, poros Ø12 mm, damper Ø9 mm & cutout tembus 100% rapi
      - Bebas bug boolean coplanar dan super cepat di Blender 3.x / 4.x / 5.x
    """
    curve_data = bpy.data.curves.new(name=f"{name}_Curve", type='CURVE')
    curve_data.dimensions = '2D'
    curve_data.fill_mode = 'BOTH'
    curve_data.resolution_u = 12
    curve_data.extrude = (thickness_mm * 0.5) * MM

    def add_poly_spline(pts_m):
        spline = curve_data.splines.new(type='POLY')
        spline.points.add(len(pts_m) - 1)
        for i, (px, py) in enumerate(pts_m):
            spline.points[i].co = (px, py, 0.0, 1.0)
        spline.use_cyclic_u = True

    # Kontur luar
    add_poly_spline([(x * MM, y * MM) for (x, y) in outline_mm])

    # Cutout weight-reduction / slot
    for poly in cutouts_mm:
        add_poly_spline([(x * MM, y * MM) for (x, y) in poly])

    # Lubang baut / poros / damper
    for (hx, hy, hd) in holes_mm:
        segs = 28 if hd >= 8.0 else 18
        add_poly_spline(circle_points_2d(hx, hy, hd, segments=segs))

    temp_obj = bpy.data.objects.new(f"{name}_Temp", curve_data)
    col.objects.link(temp_obj)

    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    eval_obj = temp_obj.evaluated_get(depsgraph)
    mesh = bpy.data.meshes.new_from_object(eval_obj)
    mesh.name = f"{name}_Mesh"

    # Bersihkan vertex duplikat & pastikan normal mengarah keluar
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.00001)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    bpy.data.objects.remove(temp_obj, do_unlink=True)
    bpy.data.curves.remove(curve_data)

    apply_smart_shading(mesh, angle_deg=30.0)

    obj = bpy.data.objects.new(name, mesh)
    obj.location = (0.0, 0.0, (z_bottom_mm + thickness_mm * 0.5) * MM)
    if rotation_z_deg != 0.0:
        obj.rotation_euler = (0.0, 0.0, math.radians(rotation_z_deg))
    obj.data.materials.append(mat)
    col.objects.link(obj)
    return obj


def create_cylinder_part(name, radius_mm, height_mm, location_mm, col, mat, segments=24, smooth=True, rotation_euler=(0.0, 0.0, 0.0)):
    """Membuat silinder atau prisma heksagonal (segments=6) via bmesh."""
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=radius_mm * MM,
        radius2=radius_mm * MM,
        depth=height_mm * MM,
    )
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    for poly in mesh.polygons:
        if smooth and abs(poly.normal.z) < 0.8:
            poly.use_smooth = True
        else:
            poly.use_smooth = False

    obj = bpy.data.objects.new(name, mesh)
    obj.location = (location_mm[0] * MM, location_mm[1] * MM, location_mm[2] * MM)
    obj.rotation_euler = rotation_euler
    obj.data.materials.append(mat)
    col.objects.link(obj)
    return obj


def create_box_part(name, size_mm, center_mm, col, mat, bevel_mm=0.0):
    """Membuat balok presisi via bmesh."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sx, sy, sz = size_mm
    bmesh.ops.scale(bm, vec=(sx * MM, sy * MM, sz * MM), verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = (center_mm[0] * MM, center_mm[1] * MM, center_mm[2] * MM)
    obj.data.materials.append(mat)
    col.objects.link(obj)
    if bevel_mm > 0.0:
        add_edge_bevel_modifier(obj, width_mm=bevel_mm, segments=2, angle_deg=30.0)
    return obj


def create_boolean_cut(target_obj, cutter_obj, solver='EXACT'):
    """Memotong lubang/cutout tembus menggunakan modifier Boolean dan menerapkannya."""
    mod = target_obj.modifiers.new(name="Cut", type='BOOLEAN')
    mod.operation = 'DIFFERENCE'
    mod.object = cutter_obj
    try:
        mod.solver = solver
    except TypeError:
        pass

    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    eval_obj = target_obj.evaluated_get(depsgraph)
    new_mesh = bpy.data.meshes.new_from_object(eval_obj)
    old_mesh = target_obj.data
    target_obj.modifiers.remove(mod)
    target_obj.data = new_mesh
    bpy.data.meshes.remove(old_mesh)
    bpy.data.objects.remove(cutter_obj, do_unlink=True)


def create_tube_mesh_from_paths(name, paths_dict, radius_mm, col, mat, smooth_curve=True):
    """Membuat pipa karbon Ø12 mm dari beberapa path 3D menjadi satu objek mesh."""
    curve_data = bpy.data.curves.new(name=f"{name}_Curve", type='CURVE')
    curve_data.dimensions = '3D'
    curve_data.bevel_depth = radius_mm * MM
    curve_data.bevel_resolution = 10
    curve_data.resolution_u = 16
    curve_data.use_fill_caps = True

    for pts_mm in paths_dict.values():
        if smooth_curve:
            spline = curve_data.splines.new(type='NURBS')
            spline.points.add(len(pts_mm) - 1)
            for i, (px, py, pz) in enumerate(pts_mm):
                spline.points[i].co = (px * MM, py * MM, pz * MM, 1.0)
            spline.use_endpoint_u = True
            spline.order_u = min(3, len(pts_mm))
        else:
            spline = curve_data.splines.new(type='POLY')
            spline.points.add(len(pts_mm) - 1)
            for i, (px, py, pz) in enumerate(pts_mm):
                spline.points[i].co = (px * MM, py * MM, pz * MM, 1.0)

    temp_obj = bpy.data.objects.new(f"{name}_Temp", curve_data)
    col.objects.link(temp_obj)

    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    eval_obj = temp_obj.evaluated_get(depsgraph)
    mesh = bpy.data.meshes.new_from_object(eval_obj)
    mesh.name = f"{name}_Mesh"
    for poly in mesh.polygons:
        poly.use_smooth = True

    bpy.data.objects.remove(temp_obj, do_unlink=True)
    bpy.data.curves.remove(curve_data)

    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    col.objects.link(obj)
    return obj


# ==============================================================================
# SECTION: MATERIALS
# Material Prosedural PBR (Kompatibel Blender 3.x / 4.x / 5.x)
# ==============================================================================
def set_bsdf_input(bsdf, names, value):
    """Helper aman untuk socket Principled BSDF lintas versi Blender."""
    for n in names:
        if n in bsdf.inputs:
            bsdf.inputs[n].default_value = value
            return


def build_materials():
    mats = {}

    # 1. 3K Matte Carbon Fiber (anyaman twill diagonal halus, roughness ~0.45)
    mat_cf = bpy.data.materials.new(name="MAT_Carbon_Fiber_3K_Matte")
    mat_cf.use_nodes = True
    nt = mat_cf.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (600, 0)
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (280, 0)
    set_bsdf_input(bsdf, ["Metallic"], 0.15)
    set_bsdf_input(bsdf, ["Roughness"], 0.45)
    set_bsdf_input(bsdf, ["Specular IOR Level", "Specular"], 0.55)

    tex_coord = nodes.new("ShaderNodeTexCoord")
    tex_coord.location = (-860, 0)
    mapping = nodes.new("ShaderNodeMapping")
    mapping.location = (-660, 0)
    mapping.inputs["Rotation"].default_value = (0.0, 0.0, math.radians(45.0))
    mapping.inputs["Scale"].default_value = (420.0, 420.0, 420.0)

    checker = nodes.new("ShaderNodeTexChecker")
    checker.location = (-400, 120)
    checker.inputs["Scale"].default_value = 1.0
    checker.inputs["Color1"].default_value = (0.022, 0.024, 0.028, 1.0)
    checker.inputs["Color2"].default_value = (0.068, 0.072, 0.082, 1.0)

    wave = nodes.new("ShaderNodeTexWave")
    wave.location = (-400, -140)
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'DIAGONAL'
    wave.inputs["Scale"].default_value = 6.0
    wave.inputs["Distortion"].default_value = 0.0

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.location = (-140, -140)
    ramp.color_ramp.elements[0].position = 0.25
    ramp.color_ramp.elements[0].color = (0.38, 0.38, 0.38, 1.0)
    ramp.color_ramp.elements[1].position = 0.75
    ramp.color_ramp.elements[1].color = (0.52, 0.52, 0.52, 1.0)

    bump = nodes.new("ShaderNodeBump")
    bump.location = (60, -240)
    bump.inputs["Strength"].default_value = 0.14
    bump.inputs["Distance"].default_value = 0.0005

    links.new(tex_coord.outputs["Object"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], checker.inputs["Vector"])
    links.new(mapping.outputs["Vector"], wave.inputs["Vector"])
    links.new(checker.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Roughness"])
    links.new(wave.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mats["carbon"] = mat_cf

    # 2. Red Anodized Aluminum (6061-T6, metallic 1.0, roughness 0.25)
    mat_red = bpy.data.materials.new(name="MAT_Aluminum_Red_Anodized")
    mat_red.use_nodes = True
    bsdf_r = mat_red.node_tree.nodes.get("Principled BSDF")
    set_bsdf_input(bsdf_r, ["Base Color"], (0.52, 0.032, 0.042, 1.0))
    set_bsdf_input(bsdf_r, ["Metallic"], 1.0)
    set_bsdf_input(bsdf_r, ["Roughness"], 0.25)
    mats["aluminum"] = mat_red

    # 3. Black Matte Rubber (bola damper gimbal, roughness 0.85)
    mat_rub = bpy.data.materials.new(name="MAT_Rubber_Black_Matte")
    mat_rub.use_nodes = True
    bsdf_b = mat_rub.node_tree.nodes.get("Principled BSDF")
    set_bsdf_input(bsdf_b, ["Base Color"], (0.025, 0.025, 0.028, 1.0))
    set_bsdf_input(bsdf_b, ["Metallic"], 0.0)
    set_bsdf_input(bsdf_b, ["Roughness"], 0.85)
    mats["rubber"] = mat_rub

    # 4. Stainless Steel M3 Fasteners
    mat_steel = bpy.data.materials.new(name="MAT_Steel_Hardware")
    mat_steel.use_nodes = True
    bsdf_s = mat_steel.node_tree.nodes.get("Principled BSDF")
    set_bsdf_input(bsdf_s, ["Base Color"], (0.72, 0.74, 0.78, 1.0))
    set_bsdf_input(bsdf_s, ["Metallic"], 1.0)
    set_bsdf_input(bsdf_s, ["Roughness"], 0.28)
    mats["steel"] = mat_steel

    # 5. Brass Pin-Contact Adapter
    mat_brass = bpy.data.materials.new(name="MAT_Brass_Contact")
    mat_brass.use_nodes = True
    bsdf_br = mat_brass.node_tree.nodes.get("Principled BSDF")
    set_bsdf_input(bsdf_br, ["Base Color"], (0.85, 0.64, 0.20, 1.0))
    set_bsdf_input(bsdf_br, ["Metallic"], 1.0)
    set_bsdf_input(bsdf_br, ["Roughness"], 0.22)
    mats["brass"] = mat_brass

    return mats


# ==============================================================================
# SECTION: PLATES
# Pelat Atas (115 x 135 x 1.5 mm) & Pelat Bawah (115 x 135 x 2.0 mm)
# ==============================================================================
def build_center_plates(col, mats):
    top_plate = create_cnc_plate(
        name="Top_Plate",
        outline_mm=CENTER_PLATE_OUTLINE,
        holes_mm=TOP_PLATE_HOLES,
        cutouts_mm=TOP_PLATE_CUTOUTS,
        thickness_mm=TOP_PLATE_THICK,
        z_bottom_mm=Z_TOP_PLATE_BOT,
        col=col,
        mat=mats["carbon"],
    )
    add_edge_bevel_modifier(top_plate, width_mm=0.18, segments=2)

    bottom_plate = create_cnc_plate(
        name="Bottom_Plate",
        outline_mm=CENTER_PLATE_OUTLINE,
        holes_mm=BOTTOM_PLATE_HOLES,
        cutouts_mm=BOTTOM_PLATE_CUTOUTS,
        thickness_mm=BOTTOM_PLATE_THICK,
        z_bottom_mm=Z_BOTTOM_PLATE_BOT,
        col=col,
        mat=mats["carbon"],
    )
    add_edge_bevel_modifier(bottom_plate, width_mm=0.20, segments=2)
    return top_plate, bottom_plate


# ==============================================================================
# SECTION: ARMS
# Empat Lengan X-Frame Simetris 45° (185 x 20 x 4.0 mm, Wheelbase 350 mm)
# ==============================================================================
def build_arms(col, mats):
    arms = []
    for arm_name, angle_deg in ARM_CONFIGS:
        arm = create_cnc_plate(
            name=arm_name,
            outline_mm=ARM_OUTLINE,
            holes_mm=ARM_HOLES,
            cutouts_mm=[],
            thickness_mm=ARM_THICK,
            z_bottom_mm=Z_ARM_BOT,
            col=col,
            mat=mats["carbon"],
            rotation_z_deg=angle_deg,
        )
        add_edge_bevel_modifier(arm, width_mm=0.25, segments=2)
        arms.append(arm)
    return arms


# ==============================================================================
# SECTION: STANDOFFS
# 8 Standoff Heksagonal 6061-T6 (H 35.0 mm, Ø 5.5 mm) + Baut M3x8 / M3x6
# ==============================================================================
def build_standoffs_and_bolts(col, mats):
    # Konversi diameter datar-ke-datar (5.5 mm) ke radius sudut heksagon
    hex_radius = (STANDOFF_OD * 0.5) / math.cos(math.radians(30.0))
    for i, (sx, sy) in enumerate(STANDOFF_COORDS, start=1):
        create_cylinder_part(
            name=f"Standoff_{i:02d}",
            radius_mm=hex_radius,
            height_mm=STANDOFF_HEIGHT,
            location_mm=(sx, sy, Z_STANDOFF_BOT + STANDOFF_HEIGHT * 0.5),
            col=col,
            mat=mats["aluminum"],
            segments=6,
            smooth=False,
        )
        # Detail visual baut socket-head M3x8 di atas pelat atas
        create_cylinder_part(
            name=f"Bolt_M3x8_Top_{i:02d}",
            radius_mm=2.7,
            height_mm=3.0,
            location_mm=(sx, sy, Z_TOP_PLATE_TOP + 1.5),
            col=col,
            mat=mats["steel"],
            segments=16,
            smooth=True,
        )
        # Detail visual baut socket-head M3x6 di bawah pelat bawah
        create_cylinder_part(
            name=f"Bolt_M3x6_Bot_{i:02d}",
            radius_mm=2.7,
            height_mm=2.6,
            location_mm=(sx, sy, Z_BOTTOM_PLATE_BOT - 1.3),
            col=col,
            mat=mats["steel"],
            segments=16,
            smooth=True,
        )

    # 4 baut penjepit akar lengan di pelat atas
    for idx, (bx, by) in enumerate([(-24.5, 24.5), (24.5, 24.5), (-24.5, -24.5), (24.5, -24.5)], start=1):
        create_cylinder_part(
            name=f"Arm_Bolt_{idx:02d}",
            radius_mm=2.6,
            height_mm=2.5,
            location_mm=(bx, by, Z_TOP_PLATE_TOP + 1.25),
            col=col,
            mat=mats["steel"],
            segments=16,
            smooth=True,
        )


# ==============================================================================
# SECTION: BATTERY
# Slot Baterai Belakang (Dalam 45 x 78 x 128 mm) + Pelat Pin-Contact Adapter
# ==============================================================================
def build_battery_bay(col, mats):
    outer_w = BAT_INNER_W + 2.0 * BAT_WALL
    outer_h = BAT_INNER_H + 2.0 * BAT_WALL
    outer_l = BAT_INNER_L + BAT_WALL  # sisi belakang terbuka agar baterai bisa masuk
    center_y = BAT_FRONT_Y - outer_l * 0.5

    bay = create_box_part(
        name="Battery_Bay",
        size_mm=(outer_w, outer_l, outer_h),
        center_mm=(0.0, center_y, BAT_CENTER_Z),
        col=col,
        mat=mats["carbon"],
    )

    # Potong ruang dalam eksak 45 x 78 x 128 mm (terbuka ke arah belakang -Y)
    inner_cutter = create_box_part(
        name="Battery_Inner_Cutter",
        size_mm=(BAT_INNER_W, BAT_INNER_L + 4.0, BAT_INNER_H),
        center_mm=(0.0, BAT_FRONT_Y - BAT_WALL - BAT_INNER_L * 0.5 - 2.0, BAT_CENTER_Z),
        col=col,
        mat=mats["carbon"],
    )
    create_boolean_cut(bay, inner_cutter, solver='EXACT')

    # Cutout ringan di dinding samping kiri & kanan
    for side in (-1, 1):
        for slot_idx in range(2):
            sy = BAT_FRONT_Y - 38.0 - slot_idx * 50.0
            slot_cutter = create_box_part(
                name=f"Bat_Slot_{side}_{slot_idx}",
                size_mm=(BAT_WALL + 4.0, 32.0, 22.0),
                center_mm=(side * (BAT_INNER_W * 0.5 + BAT_WALL * 0.5), sy, BAT_CENTER_Z),
                col=col,
                mat=mats["carbon"],
            )
            create_boolean_cut(bay, slot_cutter, solver='EXACT')

    add_edge_bevel_modifier(bay, width_mm=0.35, segments=2)

    # Bracket L aluminium merah penghubung sisi depan Battery_Bay ke pelat bawah
    for b_idx, side in enumerate((-1, 1), start=1):
        create_box_part(
            name=f"Battery_Mount_Tab_0{b_idx}",
            size_mm=(4.5, 18.0, 6.0),
            center_mm=(side * 34.0, BAT_FRONT_Y + 9.0, Z_BOTTOM_PLATE_BOT - 3.0),
            col=col,
            mat=mats["aluminum"],
            bevel_mm=0.2,
        )

    # Pelat adapter pin-kontak di sisi dalam depan slot baterai
    contact_plate = create_box_part(
        name="Battery_Contact_Plate",
        size_mm=(54.0, 4.0, 26.0),
        center_mm=(0.0, BAT_FRONT_Y - BAT_WALL - 2.0, BAT_CENTER_Z),
        col=col,
        mat=mats["rubber"],
        bevel_mm=0.4,
    )
    for px_idx, px in enumerate([-15.0, -5.0, 5.0, 15.0], start=1):
        create_cylinder_part(
            name=f"Battery_Pin_{px_idx:02d}",
            radius_mm=1.6,
            height_mm=5.5,
            location_mm=(px, BAT_FRONT_Y - BAT_WALL - 5.2, BAT_CENTER_Z),
            col=col,
            mat=mats["brass"],
            segments=16,
            rotation_euler=(math.radians(90.0), 0.0, 0.0),
        )
    return bay, contact_plate


# ==============================================================================
# SECTION: GIMBAL
# Dudukan Gimbal Zenmuse H3-2D/H3-3D (2 Pelat 45x60x1.5 mm + 4 Bola Damper Ø9 mm)
# ==============================================================================
def create_damper_ball(name, location_mm, height_mm, col, mat):
    """Membuat bola karet peredam getaran berprofil hourglass berongga via bmesh spin."""
    h2 = (height_mm * 0.5) * MM
    # Profil 2D setengah penampang (radius, z) -> masuk ke lubang Ø9 mm (r=4.5 mm)
    profile_mm = [
        (2.2, -h2 - 2.4),
        (5.6, -h2 - 2.4),
        (5.8, -h2 - 1.1),
        (4.45, -h2 + 0.6),
        (4.45, -h2 + 2.2),
        (8.1, -h2 * 0.35),
        (8.5, 0.0),
        (8.1, h2 * 0.35),
        (4.45, h2 - 2.2),
        (4.45, h2 - 0.6),
        (5.8, h2 + 1.1),
        (5.6, h2 + 2.4),
        (2.2, h2 + 2.4),
    ]

    bm = bmesh.new()
    verts = [bm.verts.new((r * MM, 0.0, z)) for (r, z) in profile_mm]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]
    bm.edges.new((verts[-1], verts[0]))  # tutup lubang dalam

    bmesh.ops.spin(
        bm,
        geom=bm.verts[:] + bm.edges[:],
        angle=math.radians(360.0),
        steps=28,
        axis=(0.0, 0.0, 1.0),
        cent=(0.0, 0.0, 0.0),
        use_merge=True,
    )
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.00001)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    obj.location = (location_mm[0] * MM, location_mm[1] * MM, location_mm[2] * MM)
    obj.data.materials.append(mat)
    col.objects.link(obj)
    return obj


def build_gimbal_assembly(col, mats):
    top_plate_bot_z = GIMBAL_TOP_PLATE_TOP_Z - GIMBAL_THICK
    bot_plate_top_z = top_plate_bot_z - GIMBAL_DAMPER_H
    bot_plate_bot_z = bot_plate_top_z - GIMBAL_THICK

    gimbal_top = create_cnc_plate(
        name="Gimbal_Plate_Top",
        outline_mm=GIMBAL_OUTLINE,
        holes_mm=GIMBAL_HOLES,
        cutouts_mm=GIMBAL_CUTOUTS,
        thickness_mm=GIMBAL_THICK,
        z_bottom_mm=top_plate_bot_z,
        col=col,
        mat=mats["carbon"],
    )
    gimbal_top.location.y = GIMBAL_CENTER_Y * MM
    add_edge_bevel_modifier(gimbal_top, width_mm=0.16, segments=2)

    gimbal_bot = create_cnc_plate(
        name="Gimbal_Plate_Bottom",
        outline_mm=GIMBAL_OUTLINE,
        holes_mm=GIMBAL_HOLES,
        cutouts_mm=GIMBAL_CUTOUTS,
        thickness_mm=GIMBAL_THICK,
        z_bottom_mm=bot_plate_bot_z,
        col=col,
        mat=mats["carbon"],
    )
    gimbal_bot.location.y = GIMBAL_CENTER_Y * MM
    add_edge_bevel_modifier(gimbal_bot, width_mm=0.16, segments=2)

    # Braket penggantung dari pelat bawah ke pelat atas gimbal
    hanger_h = Z_BOTTOM_PLATE_BOT - GIMBAL_TOP_PLATE_TOP_Z
    for idx, side in enumerate((-1, 1), start=1):
        create_box_part(
            name=f"Gimbal_Bracket_0{idx}",
            size_mm=(4.0, 14.0, hanger_h),
            center_mm=(side * 14.0, 60.0, GIMBAL_TOP_PLATE_TOP_Z + hanger_h * 0.5),
            col=col,
            mat=mats["aluminum"],
            bevel_mm=0.25,
        )

    # 4 Bola karet damper Ø9 mm
    damper_mid_z = bot_plate_top_z + GIMBAL_DAMPER_H * 0.5
    dampers = []
    for i, (dx, dy) in enumerate(GIMBAL_DAMPER_COORDS, start=1):
        d = create_damper_ball(
            name=f"Damper_{i:02d}",
            location_mm=(dx, GIMBAL_CENTER_Y + dy, damper_mid_z),
            height_mm=GIMBAL_DAMPER_H,
            col=col,
            mat=mats["rubber"],
        )
        dampers.append(d)

    return gimbal_top, gimbal_bot, dampers


# ==============================================================================
# SECTION: SKIDS
# Landing Skid Pipa Karbon Ø12 mm (Tinggi 175 mm, Span 240 mm) & Tiang Kompas
# ==============================================================================
def build_skids_and_compass(col, mats):
    skid_left = create_tube_mesh_from_paths("Skid_Left", SKID_LEFT_PATHS, SKID_TUBE_RADIUS, col, mats["carbon"])
    skid_right = create_tube_mesh_from_paths("Skid_Right", SKID_RIGHT_PATHS, SKID_TUBE_RADIUS, col, mats["carbon"])

    # Klem sambungan Aluminium Anodized Merah di bawah pelat bawah + baut M3
    clamp_specs = [
        ("Skid_Clamp_FL", -46.0, 42.0),
        ("Skid_Clamp_FR", 46.0, 42.0),
        ("Skid_Clamp_RL", -46.0, -42.0),
        ("Skid_Clamp_RR", 46.0, -42.0),
    ]
    for cname, cx, cy in clamp_specs:
        create_cylinder_part(
            name=cname,
            radius_mm=9.2,
            height_mm=14.0,
            location_mm=(cx, cy, Z_BOTTOM_PLATE_BOT - 7.0),
            col=col,
            mat=mats["aluminum"],
            segments=24,
        )
        create_cylinder_part(
            name=f"{cname}_Bolt",
            radius_mm=2.5,
            height_mm=20.0,
            location_mm=(cx, cy, Z_BOTTOM_PLATE_BOT - 7.5),
            col=col,
            mat=mats["steel"],
            segments=12,
            rotation_euler=(0.0, math.radians(90.0), 0.0),
        )

    # Klem bawah sambungan kaki ke rel horizontal + baut M3
    for idx, (side_label, x_pos, y_pos) in enumerate([
        ("FL", -120.0, 62.0), ("RL", -120.0, -62.0),
        ("FR", 120.0, 62.0), ("RR", 120.0, -62.0),
    ], start=1):
        create_cylinder_part(
            name=f"Skid_Tee_Clamp_{side_label}",
            radius_mm=8.8,
            height_mm=18.0,
            location_mm=(x_pos, y_pos, SKID_TUBE_RADIUS),
            col=col,
            mat=mats["aluminum"],
            segments=20,
            rotation_euler=(math.radians(90.0), 0.0, 0.0),
        )
        create_cylinder_part(
            name=f"Skid_Tee_Bolt_{idx:02d}",
            radius_mm=2.2,
            height_mm=19.0,
            location_mm=(x_pos, y_pos, SKID_TUBE_RADIUS + 4.0),
            col=col,
            mat=mats["steel"],
            segments=12,
            rotation_euler=(0.0, math.radians(90.0), 0.0),
        )

    # Tiang Kompas Vertikal di kaki belakang kanan (+X, -Y)
    mx, my, mz = COMPASS_CLAMP_POS
    # Orientasikan klem koaksial mengikuti kemiringan pipa kaki belakang kanan
    p1 = Vector(SKID_RIGHT_PATHS["rear"][1])
    p2 = Vector(SKID_RIGHT_PATHS["rear"][2])
    strut_dir = (p2 - p1).normalized()
    clamp_rot = Vector((0.0, 0.0, 1.0)).rotation_difference(strut_dir).to_euler()
    create_cylinder_part(
        name="Skid_Clamp_Mast",
        radius_mm=9.2,
        height_mm=18.0,
        location_mm=(mx, my, mz),
        col=col,
        mat=mats["aluminum"],
        segments=20,
        rotation_euler=clamp_rot,
    )

    mast_h = COMPASS_TOP_Z - mz
    mast_x = mx + 12.0
    # Lengan bracket kecil dari klem ke sumbu vertikal tiang
    create_box_part(
        name="Compass_Mast_Bracket",
        size_mm=(16.0, 8.0, 8.0),
        center_mm=(mx + 6.0, my, mz),
        col=col,
        mat=mats["aluminum"],
        bevel_mm=0.3,
    )
    mast = create_cylinder_part(
        name="Compass_Mast",
        radius_mm=2.2,
        height_mm=mast_h,
        location_mm=(mast_x, my, mz + mast_h * 0.5),
        col=col,
        mat=mats["carbon"],
        segments=16,
    )

    # Dome / saucer kompas di puncak tiang
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=14, radius=(COMPASS_PUCK_D * 0.5) * MM)
    bmesh.ops.scale(bm, vec=(1.0, 1.0, 0.34), verts=bm.verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    puck_mesh = bpy.data.meshes.new("Compass_Puck_Mesh")
    bm.to_mesh(puck_mesh)
    bm.free()
    for poly in puck_mesh.polygons:
        poly.use_smooth = True
    puck = bpy.data.objects.new("Compass_Puck", puck_mesh)
    puck.location = (mast_x * MM, my * MM, COMPASS_TOP_Z * MM)
    puck.data.materials.append(mats["carbon"])
    col.objects.link(puck)

    return skid_left, skid_right, mast, puck


# ==============================================================================
# SECTION: STUDIO
# Pencahayaan Studio 3-Point & Kamera Isometrik 3/4
# ==============================================================================
def look_at(obj, target_vec):
    """Mengarahkan kamera/lampu ke target secara kompatibel lintas versi Blender."""
    direction = target_vec - obj.location
    rot_quat = direction.to_track_quat('-Z', 'Y')
    obj.rotation_euler = rot_quat.to_euler()


def setup_studio(col):
    # Lantai referensi tipis di Z = 0.0 mm
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.8)
    floor_mesh = bpy.data.meshes.new("Studio_Floor_Mesh")
    bm.to_mesh(floor_mesh)
    bm.free()
    floor = bpy.data.objects.new("Studio_Floor", floor_mesh)
    floor.location = (0.0, 0.0, 0.0)
    mat_floor = bpy.data.materials.new("MAT_Studio_Floor")
    mat_floor.use_nodes = True
    bsdf_f = mat_floor.node_tree.nodes.get("Principled BSDF")
    set_bsdf_input(bsdf_f, ["Base Color"], (0.86, 0.88, 0.91, 1.0))
    set_bsdf_input(bsdf_f, ["Roughness"], 0.85)
    floor.data.materials.append(mat_floor)
    col.objects.link(floor)

    target = Vector((0.0, 0.0, 0.145))

    def add_area_light(name, loc, energy, size, color):
        ldata = bpy.data.lights.new(name=name, type='AREA')
        ldata.energy = energy
        ldata.size = size
        ldata.color = color
        lobj = bpy.data.objects.new(name, ldata)
        lobj.location = Vector(loc)
        look_at(lobj, target)
        col.objects.link(lobj)
        return lobj

    # 3-Point Studio Lighting
    add_area_light("Studio_Key_Light", (0.58, 0.52, 0.72), energy=26.0, size=0.55, color=(1.0, 0.97, 0.92))
    add_area_light("Studio_Fill_Light", (-0.62, 0.35, 0.42), energy=12.0, size=0.70, color=(0.86, 0.92, 1.0))
    add_area_light("Studio_Rim_Light", (-0.30, -0.68, 0.58), energy=22.0, size=0.45, color=(0.95, 0.97, 1.0))

    # Kamera Isometrik 3/4
    cam_data = bpy.data.cameras.new(name="Studio_Camera")
    cam_data.lens = 50.0
    cam_data.clip_start = 0.005
    cam_data.clip_end = 10.0
    cam_obj = bpy.data.objects.new("Studio_Camera", cam_data)
    cam_obj.location = Vector((0.46, 0.50, 0.38))
    look_at(cam_obj, target)
    col.objects.link(cam_obj)
    bpy.context.scene.camera = cam_obj

    # Background dunia netral terang
    world = bpy.context.scene.world
    if world is None:
        world = bpy.data.worlds.new("Studio_World")
        bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg is not None:
        bg.inputs["Color"].default_value = (0.88, 0.90, 0.93, 1.0)
        bg.inputs["Strength"].default_value = 0.55


# ==============================================================================
# MAIN ENTRY POINT
# ==============================================================================
def main():
    col = reset_scene_and_collection(COLLECTION_NAME)
    mats = build_materials()
    build_center_plates(col, mats)
    build_arms(col, mats)
    build_standoffs_and_bolts(col, mats)
    build_battery_bay(col, mats)
    build_gimbal_assembly(col, mats)
    build_skids_and_compass(col, mats)
    setup_studio(col)
    print(f"[OK] {COLLECTION_NAME} berhasil dibangun — Wheelbase {WHEELBASE_DIAGONAL} mm, Tinggi Skid {SKID_HEIGHT_TO_BOTTOM_PLATE} mm.")


if __name__ == "__main__":
    main()
`;
}
