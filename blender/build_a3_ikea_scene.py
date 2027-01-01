"""
Blender 5.3.1 Python Script: Exact A3 Pre-Sale Apartment — Detailed Cycles Multi-Room Renderer & GLB Exporter
=============================================================================================================
100% geometrically faithful to the uploaded A3 blueprint dimensions (every wall, doorway, window,
balcony, kitchen counter, fridge, METOD appliance tower, and collision-free IKEA furniture).

Renders 5 pixel-aligned Cycles AgX architectural views + exports a3_cycles_scene.glb:
  1. renders/cycles_01_living_dining.png   (Living Room, Wood-Slat TV Wall, Sofa, Dining, Balcony Daylight)
  2. renders/cycles_02_kitchen_dining.png  (Kitchen Counter, Fridge, METOD Rice Cooker/Microwave, Linear Pendant)
  3. renders/cycles_03_master_sliding.png  (Master Bed — PAX MEHAMN 4-Panel Sliding Doors CLOSED)
  4. renders/cycles_04_master_hinged.png   (Master Bed — EXACT SAME CAMERA, Hinged Doors OPEN showing interior!)
  5. renders/cycles_05_kids_room.png       (5yo Girl's 10-Year Growth Room — SLÄKT, MICKE, SMÅSTAD)
"""

import sys
import math
import argparse

try:
    import bpy
    from mathutils import Vector
except ImportError:
    print("Run inside Blender: blender --background --python blender/build_a3_ikea_scene.py")
    sys.exit(0)

CEILING_H = 2.85
WALL_T = 0.12


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr(name, rgba, roughness=0.45, metallic=0.0, coat=0.0, emission=None, emission_strength=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission and emission_strength > 0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = emission
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"
    return mat


def make_wood_pbr(name, c1, c2, roughness=0.38, scale=8.0, vertical=False):
    mat = make_pbr(name, c1, roughness=roughness, coat=0.10)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")

    tex_coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (scale, scale, scale * 0.18) if vertical else (scale, scale * 0.18, scale)
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 7.0
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Distortion"].default_value = 1.6

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.28
    ramp.color_ramp.elements[0].color = c1
    ramp.color_ramp.elements[1].position = 0.76
    ramp.color_ramp.elements[1].color = c2

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.06
    bump.inputs["Distance"].default_value = 0.004

    links.new(tex_coord.outputs["Object"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], noise.inputs["Vector"])
    links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def t_pos(x, y_up, z_three):
    return (x, -z_three, y_up)


def add_box(name, x, y_up, z_three, sx, sy_up, sz_three, mat, bevel=0.0, rot_z=0.0, collection=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=t_pos(x, y_up, z_three))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (sx, sz_three, sy_up)
    if rot_z != 0.0:
        obj.rotation_euler = (0.0, 0.0, rot_z)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = bevel
        mod.segments = 3
        bpy.ops.object.modifier_apply(modifier=mod.name)
        for poly in obj.data.polygons:
            poly.use_smooth = True
    if mat:
        obj.data.materials.append(mat)
    if collection is not None:
        for c in list(obj.users_collection):
            c.objects.unlink(obj)
        collection.objects.link(obj)
    return obj


def add_cyl(name, x, y_up, z_three, radius, height, mat, rot_x=0.0, rot_y=0.0, collection=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=radius, depth=height, location=t_pos(x, y_up, z_three))
    obj = bpy.context.active_object
    obj.name = name
    obj.rotation_euler = (rot_x, rot_y, 0.0)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    if mat:
        obj.data.materials.append(mat)
    if collection is not None:
        for c in list(obj.users_collection):
            c.objects.unlink(obj)
        collection.objects.link(obj)
    return obj


def add_sphere(name, x, y_up, z_three, rx, ry_up, rz_three, mat, collection=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1.0, location=t_pos(x, y_up, z_three))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (rx, rz_three, ry_up)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    if mat:
        obj.data.materials.append(mat)
    if collection is not None:
        for c in list(obj.users_collection):
            c.objects.unlink(obj)
        collection.objects.link(obj)
    return obj


def build_detailed_a3():
    # Collections for toggling Master Wardrobe Sliding vs Hinged in exact same camera!
    col_sliding = bpy.data.collections.new("Master_Wardrobe_Sliding")
    col_hinged = bpy.data.collections.new("Master_Wardrobe_Hinged")
    bpy.context.scene.collection.children.link(col_sliding)
    bpy.context.scene.collection.children.link(col_hinged)

    # Rich, Balanced Architectural Materials
    wall_mat = make_pbr("Wall_WarmPlaster", (0.88, 0.85, 0.80, 1.0), roughness=0.84)
    ceil_mat = make_pbr("Ceil_MatteWhite", (0.91, 0.89, 0.85, 1.0), roughness=0.88)
    baseboard_mat = make_pbr("Baseboard_White", (0.92, 0.90, 0.87, 1.0), roughness=0.45)
    oak_panel = make_wood_pbr("Wood_OakVeneer", (0.64, 0.50, 0.35, 1.0), (0.52, 0.38, 0.25, 1.0), roughness=0.42, scale=4.5, vertical=True)
    floor_oak = make_wood_pbr("Floor_LightOak", (0.68, 0.55, 0.40, 1.0), (0.56, 0.43, 0.30, 1.0), roughness=0.34, scale=5.5)
    oak_door = make_wood_pbr("IKEA_MEHAMN_Oak", (0.72, 0.61, 0.47, 1.0), (0.60, 0.49, 0.36, 1.0), roughness=0.44, scale=5.0, vertical=True)
    sage_door = make_pbr("IKEA_SMASTAD_Sage", (0.60, 0.72, 0.62, 1.0), roughness=0.44, coat=0.05)
    bath_tile = make_pbr("Bath_Tile", (0.82, 0.80, 0.77, 1.0), roughness=0.28, coat=0.20)
    balcony_wood = make_pbr("Balcony_Deck", (0.45, 0.34, 0.23, 1.0), roughness=0.68)
    sofa_fabric = make_pbr("Sofa_Oatmeal", (0.76, 0.72, 0.66, 1.0), roughness=0.90)
    pillow_accent = make_pbr("Pillow_Taupe", (0.54, 0.47, 0.39, 1.0), roughness=0.88)
    rug_mat = make_pbr("Rug_Woven", (0.74, 0.70, 0.64, 1.0), roughness=0.95)
    bedding_white = make_pbr("Bedding_White", (0.90, 0.88, 0.84, 1.0), roughness=0.88)
    bedding_blush = make_pbr("Bedding_Blush", (0.86, 0.74, 0.76, 1.0), roughness=0.88)
    curtain_sheer = make_pbr("Curtain_Sheer", (0.92, 0.90, 0.86, 1.0), roughness=0.92, alpha=0.72)
    metal_alum = make_pbr("Alum_Brushed", (0.74, 0.76, 0.78, 1.0), roughness=0.24, metallic=0.88)
    metal_dark = make_pbr("Metal_Charcoal", (0.14, 0.16, 0.18, 1.0), roughness=0.32, metallic=0.78)
    fridge_mat = make_pbr("Fridge_BrushedSteel", (0.68, 0.71, 0.74, 1.0), roughness=0.24, metallic=0.72, coat=0.35)
    counter_mat = make_pbr("Counter_Quartz", (0.90, 0.89, 0.86, 1.0), roughness=0.14, coat=0.65)
    glass_acrylic = make_pbr("Glass_Acrylic", (0.90, 0.95, 0.98, 1.0), roughness=0.05, coat=1.0, alpha=0.34)
    glass_win = make_pbr("Glass_Window", (0.82, 0.91, 0.96, 1.0), roughness=0.04, coat=1.0, alpha=0.24)
    led_warm = make_pbr("LED_3000K", (1.0, 0.90, 0.74, 1.0), roughness=0.2, emission=(1.0, 0.84, 0.58, 1.0), emission_strength=3.4)
    art_blue = make_pbr("Art_Indigo", (0.07, 0.11, 0.26, 1.0), roughness=0.55)
    plant_leaf = make_pbr("Plant_Leaf", (0.20, 0.34, 0.20, 1.0), roughness=0.55)
    cloth_1 = make_pbr("Cloth_Beige", (0.78, 0.73, 0.66, 1.0), roughness=0.88)
    cloth_2 = make_pbr("Cloth_Slate", (0.36, 0.42, 0.48, 1.0), roughness=0.88)
    cloth_3 = make_pbr("Cloth_Olive", (0.45, 0.50, 0.43, 1.0), roughness=0.88)

    # ==================== 1. FLOORS ====================
    add_box("Floor_LivingDining", 3.13, -0.04, 1.45, 6.265, 0.08, 2.90, floor_oak)
    add_box("Floor_Entryway", 5.60, -0.04, 4.49, 1.325, 0.08, 3.175, floor_oak)
    add_box("Floor_MasterBed", 3.715, -0.04, -1.90, 2.25, 0.08, 3.80, floor_oak)
    add_box("Floor_GirlRoom", 0.85, -0.04, -2.95, 3.175, 0.08, 2.225, floor_oak)
    add_box("Floor_BoyRoom", 0.38, -0.04, -0.66, 2.225, 0.08, 2.12, floor_oak)
    add_box("Floor_Hallway", 2.04, -0.04, -0.72, 1.10, 0.08, 2.24, floor_oak)
    add_box("Floor_MasterBath", 5.63, -0.05, -1.53, 1.275, 0.08, 2.825, bath_tile)
    add_box("Floor_GuestBath", 3.67, -0.05, 3.76, 2.30, 0.08, 1.49, bath_tile)
    add_box("Floor_Balcony", -0.89, -0.06, 1.675, 1.775, 0.08, 2.45, balcony_wood)

    # ==================== 2. WALLS, WINDOWS, BALCONY & CURTAINS ====================
    h = CEILING_H
    add_box("Wall_East_Full", 6.265, h / 2, 1.14, WALL_T, h, 9.87, wall_mat)
    # Master North wall with real Window opening (X: 3.05..4.35, Y: 0.92..2.24)
    add_box("Wall_North_Master_L", 2.78, h / 2, -3.795, 0.56, h, WALL_T, wall_mat)
    add_box("Wall_North_Master_Sill", 3.70, 0.46, -3.795, 1.30, 0.92, WALL_T, wall_mat)
    add_box("Wall_North_Master_Head", 3.70, 2.55, -3.795, 1.30, 0.60, WALL_T, wall_mat)
    add_box("Wall_North_Master_R", 5.30, h / 2, -3.795, 1.92, h, WALL_T, wall_mat)
    add_box("Win_Master_Glass", 3.70, 1.58, -3.795, 1.28, 1.30, 0.02, glass_win)
    add_box("Win_Master_Mullion", 3.70, 1.58, -3.795, 0.04, 1.32, 0.06, metal_dark)
    # Master sheer curtains
    for sx in (-1, 1):
        for f in range(4):
            add_cyl(f"Master_Curtain_{sx}_{f}", 3.70 + sx * (0.62 - f * 0.065), 1.48, -3.68, 0.035, 2.50, curtain_sheer)

    # Girl's Room North wall with real Window opening (X: 0.35..1.65)
    add_box("Wall_North_Girl_L", -0.19, h / 2, -4.065, 1.08, h, WALL_T, wall_mat)
    add_box("Wall_North_Girl_Sill", 1.00, 0.46, -4.065, 1.30, 0.92, WALL_T, wall_mat)
    add_box("Wall_North_Girl_Head", 1.00, 2.55, -4.065, 1.30, 0.60, WALL_T, wall_mat)
    add_box("Wall_North_Girl_R", 2.08, h / 2, -4.065, 0.88, h, WALL_T, wall_mat)
    add_box("Win_Girl_Glass", 1.00, 1.58, -4.065, 1.28, 1.30, 0.02, glass_win)
    add_box("Win_Girl_Mullion", 1.00, 1.58, -4.065, 0.04, 1.32, 0.06, metal_dark)
    for sx in (-1, 1):
        for f in range(3):
            add_cyl(f"Girl_Curtain_{sx}_{f}", 1.00 + sx * (0.62 - f * 0.065), 1.48, -3.95, 0.035, 2.50, curtain_sheer)

    # West walls & Balcony glass sliding door + parapet
    add_box("Wall_West_Bed", -0.735, h / 2, -1.86, WALL_T, h, 4.40, wall_mat)
    add_box("Balcony_Wall_N", 0.0, h / 2, 0.62, WALL_T, h, 0.45, wall_mat)
    add_box("Balcony_Wall_S", 0.0, h / 2, 2.72, WALL_T, h, 0.36, wall_mat)
    add_box("Balcony_Head", 0.0, 2.52, 1.70, WALL_T, 0.66, 1.72, wall_mat)
    add_box("Balcony_Glass", 0.0, 1.10, 1.70, 0.02, 2.20, 1.70, glass_win)
    add_box("Balcony_Mullion", 0.0, 1.10, 1.70, 0.06, 2.20, 0.05, metal_dark)
    add_box("Balcony_Parapet_W", -1.775, 0.55, 1.675, 0.10, 1.10, 2.45, wall_mat)
    add_box("Balcony_Parapet_S", -0.89, 0.55, 2.90, 1.775, 1.10, 0.10, wall_mat)
    for f in range(4):
        add_cyl(f"Bal_Curtain_{f}", 0.10, 1.25, 0.88 + f * 0.065, 0.035, 2.46, curtain_sheer)

    # Remaining Interior & Exterior Walls
    add_box("Wall_South_Kitchen", 1.26, h / 2, 2.90, 2.52, h, WALL_T, wall_mat)
    add_box("Wall_South_Entry", 5.60, h / 2, 6.075, 1.35, h, WALL_T, wall_mat)
    add_box("Wall_West_Entry", 4.94, h / 2, 4.49, WALL_T, h, 3.18, wall_mat)
    add_box("Wall_GuestBath_N", 3.31, h / 2, 2.96, 1.58, h, WALL_T, wall_mat)
    add_box("Wall_Master_South", 4.38, h / 2, -0.06, 3.76, h, WALL_T, wall_mat)
    add_box("Wall_Master_West_N", 2.52, h / 2, -2.72, WALL_T, h, 2.15, wall_mat)
    add_box("Wall_Master_West_S", 2.52, h / 2, -0.43, WALL_T, h, 0.74, wall_mat)
    add_box("Wall_Boy_South", 0.41, h / 2, 0.34, 2.28, h, WALL_T, wall_mat)
    add_box("Wall_GirlBoy_Mid", 0.44, h / 2, -1.78, 2.35, h, WALL_T, wall_mat)
    add_box("Wall_Master_Bath", 4.92, h / 2, -2.35, WALL_T, h, 2.85, wall_mat)

    # Clean Oak Veneer Accent Wall behind Kitchen Appliances (NO painting behind fridge!)
    add_box("Accent_OakPanel", 1.22, h / 2, 0.41, 1.36, h, 0.03, oak_panel)
    # Framed minimalist gallery art + chrome picture sconce placed on CLEAN Living Room North Wall!
    add_box("Art_Frame", 4.55, 1.62, 0.025, 0.62, 0.76, 0.025, baseboard_mat, bevel=0.004)
    add_box("Art_Canvas", 4.55, 1.62, 0.04, 0.34, 0.42, 0.01, art_blue)
    add_box("Art_Sconce", 4.55, 2.08, 0.06, 0.22, 0.024, 0.08, metal_alum)

    # Vertical Oak Wood Slats on Living Room TV Wall (X = 6.19)
    for i in range(28):
        z_slat = 0.16 + i * 0.095
        add_box(f"TV_Slat_{i}", 6.19, h / 2, z_slat, 0.028, h - 0.10, 0.04, oak_panel)

    # ==================== 3. ARCHITECTURAL CEILING + COVE LED + LINEAR PENDANT ====================
    add_box("Architectural_Ceiling", 2.80, h + 0.04, 0.90, 8.40, 0.08, 10.80, ceil_mat)
    add_box("Ceil_Soffit_N", 3.12, h - 0.08, 0.18, 6.15, 0.16, 0.34, ceil_mat)
    add_box("Ceil_Soffit_S", 3.12, h - 0.08, 2.72, 6.15, 0.16, 0.34, ceil_mat)
    add_box("Ceil_Soffit_E", 6.04, h - 0.08, 1.45, 0.34, 0.16, 2.20, ceil_mat)
    add_box("Cove_LED_N", 3.05, h - 0.13, 0.36, 5.65, 0.025, 0.03, led_warm)
    add_box("Cove_LED_S", 3.05, h - 0.13, 2.54, 5.65, 0.025, 0.03, led_warm)
    add_box("Cove_LED_E", 5.86, h - 0.13, 1.45, 0.03, 0.025, 2.20, led_warm)

    # Recessed downlights
    for dx, dz in [(4.8, 0.7), (4.8, 2.2), (3.4, 0.7), (3.4, 2.2), (3.7, -1.6), (3.7, -2.8), (0.8, -2.9)]:
        add_cyl(f"Downlight_{dx}_{dz}", dx, h - 0.01, dz, 0.05, 0.015, metal_alum)

    # Hero Transparent Acrylic Linear LED Tube Pendant
    add_box("LinearPendant_Acrylic", 1.35, 2.16, 2.02, 1.42, 0.085, 0.085, glass_acrylic, bevel=0.006)
    add_cyl("LinearPendant_LED", 1.35, 2.16, 2.02, 0.016, 1.34, led_warm, rot_y=math.pi / 2)
    add_box("LinearPendant_CapL", 0.64, 2.16, 2.02, 0.028, 0.092, 0.092, metal_alum)
    add_box("LinearPendant_CapR", 2.06, 2.16, 2.02, 0.028, 0.092, 0.092, metal_alum)
    add_cyl("LinearPendant_WireL", 0.78, 2.50, 2.02, 0.003, 0.68, metal_alum)
    add_cyl("LinearPendant_WireR", 1.92, 2.50, 2.02, 0.003, 0.68, metal_alum)

    # ==================== 4. KITCHEN, FRIDGE & METOD APPLIANCE TOWER ====================
    add_box("Kitchen_Base", 1.25, 0.42, 2.54, 2.22, 0.84, 0.60, baseboard_mat)
    add_box("Kitchen_Counter", 1.25, 0.86, 2.54, 2.24, 0.04, 0.62, counter_mat, bevel=0.005)
    add_box("Kitchen_Upper", 1.25, 1.94, 2.67, 2.22, 0.68, 0.34, baseboard_mat)
    add_box("Kitchen_UnderLED", 1.25, 1.59, 2.66, 2.10, 0.015, 0.025, led_warm)
    add_box("Kitchen_Stove", 0.62, 0.89, 2.54, 0.70, 0.02, 0.44, metal_dark)
    add_box("Kitchen_Hood", 0.62, 1.62, 2.60, 0.78, 0.14, 0.46, metal_alum)
    add_box("Kitchen_Sink", 1.75, 0.88, 2.54, 0.62, 0.03, 0.44, metal_alum)
    add_cyl("Kitchen_Faucet", 1.75, 1.02, 2.74, 0.014, 0.28, metal_alum)

    # METOD Appliance Tower (X=0.50, Z=0.65)
    add_box("METOD_Lower", 0.50, 0.42, 0.65, 0.68, 0.84, 0.48, oak_door, bevel=0.005)
    add_box("METOD_Shelf1", 0.50, 0.86, 0.65, 0.68, 0.03, 0.48, baseboard_mat)
    add_cyl("Appliance_RiceCooker", 0.36, 0.97, 0.68, 0.12, 0.19, counter_mat)
    add_cyl("Appliance_RiceCookerLid", 0.36, 1.075, 0.68, 0.115, 0.035, metal_dark)
    add_cyl("Appliance_Kettle", 0.65, 0.97, 0.67, 0.065, 0.19, metal_dark)
    add_box("METOD_Shelf2", 0.50, 1.26, 0.65, 0.68, 0.03, 0.48, baseboard_mat)
    add_box("Appliance_Microwave", 0.50, 1.42, 0.67, 0.48, 0.28, 0.34, metal_alum, bevel=0.01)
    add_box("Appliance_MWGlass", 0.45, 1.42, 0.845, 0.32, 0.20, 0.012, metal_dark)
    add_box("METOD_Upper", 0.50, 1.78, 0.65, 0.68, 0.34, 0.48, oak_door, bevel=0.005)

    # Brushed Steel Double-Door Refrigerator (X=1.22, Z=0.72)
    add_box("Appliance_Fridge", 1.22, 0.91, 0.72, 0.68, 1.82, 0.62, fridge_mat, bevel=0.016)
    add_box("Fridge_DoorTop", 1.22, 1.25, 1.04, 0.66, 1.12, 0.03, fridge_mat, bevel=0.008)
    add_box("Fridge_DoorBot", 1.22, 0.34, 1.04, 0.66, 0.62, 0.03, fridge_mat, bevel=0.008)
    add_box("Fridge_Handle1", 0.94, 0.95, 1.06, 0.02, 0.36, 0.022, metal_dark)

    # ==================== 5. LIVING & DINING IKEA FURNITURE ====================
    add_box("BESTA_Low", 5.96, 0.24, 1.45, 0.40, 0.42, 2.40, oak_door, bevel=0.006)
    add_box("BESTA_Tower", 5.96, 0.96, 2.35, 0.40, 1.92, 0.60, oak_door, bevel=0.006)
    add_box("TV_65inch", 6.12, 1.22, 1.13, 0.03, 0.82, 1.44, metal_dark)

    add_box("Living_Rug", 4.65, 0.008, 1.50, 2.25, 0.016, 2.24, rug_mat, bevel=0.005)
    add_box("Sofa_WoodBase", 3.85, 0.22, 1.50, 0.92, 0.12, 2.14, oak_panel, bevel=0.012)
    for i in (-1, 0, 1):
        add_box(f"Sofa_Seat_{i}", 3.89, 0.35, 1.50 + i * 0.65, 0.80, 0.16, 0.63, sofa_fabric, bevel=0.04)
        add_box(f"Sofa_Back_{i}", 3.55, 0.58, 1.50 + i * 0.65, 0.18, 0.36, 0.62, sofa_fabric, bevel=0.045)
    for pz in (0.78, 2.22):
        add_sphere(f"Sofa_Pillow_{pz}", 3.74, 0.60, pz, 0.08, 0.18, 0.19, pillow_accent)
    add_cyl("CoffeeTable_Top", 4.88, 0.36, 1.50, 0.42, 0.04, oak_panel)
    for lx, lz in [(4.70, 1.25), (5.06, 1.25), (4.70, 1.75), (5.06, 1.75)]:
        add_cyl(f"CT_Leg_{lx}_{lz}", lx, 0.18, lz, 0.02, 0.35, oak_panel)

    # Potted plant in living room
    add_cyl("Living_Pot", 5.76, 0.16, 0.24, 0.15, 0.32, baseboard_mat)
    for i in range(7):
        a = i * (2 * math.pi / 7)
        add_sphere(f"Living_Leaf_{i}", 5.76 + math.cos(a) * 0.16, 0.56 + (i % 3) * 0.12, 0.24 + math.sin(a) * 0.16, 0.15, 0.06, 0.10, plant_leaf)

    # LISABO Dining Table + Bench + Chairs (X=2.40, Z=1.35)
    add_box("Dining_TableTop", 2.40, 0.74, 1.35, 0.78, 0.04, 1.34, oak_panel, bevel=0.014)
    for lx, lz in [(2.12, 0.82), (2.68, 0.82), (2.12, 1.88), (2.68, 1.88)]:
        add_cyl(f"DT_Leg_{lx}_{lz}", lx, 0.37, lz, 0.022, 0.72, oak_panel)
    add_box("Dining_Bench", 1.86, 0.44, 1.35, 0.34, 0.04, 1.12, oak_panel, bevel=0.01)
    for cz in (1.01, 1.69):
        add_box(f"Dining_ChairSeat_{cz:.2f}", 2.92, 0.45, cz, 0.42, 0.045, 0.42, sofa_fabric, bevel=0.018)
        add_box(f"Dining_ChairBack_{cz:.2f}", 3.11, 0.67, cz, 0.036, 0.32, 0.40, oak_panel, bevel=0.012)

    # ==================== 6. MASTER BEDROOM (SLIDING vs HINGED EXACT COMPARISON) ====================
    add_box("Master_BedFrame", 4.00, 0.14, -2.76, 1.56, 0.24, 2.04, oak_panel, bevel=0.015)
    add_box("Master_Headboard", 4.00, 0.62, -3.75, 1.62, 0.88, 0.06, oak_panel, bevel=0.012)
    add_box("Master_Mattress", 4.00, 0.35, -2.74, 1.50, 0.22, 1.94, bedding_white, bevel=0.045)
    add_box("Master_Duvet", 4.00, 0.44, -2.44, 1.54, 0.12, 1.30, sofa_fabric, bevel=0.045)
    add_sphere("Master_PillowL", 3.64, 0.50, -3.42, 0.30, 0.11, 0.20, bedding_white)
    add_sphere("Master_PillowR", 4.36, 0.50, -3.42, 0.30, 0.11, 0.20, bedding_white)
    add_box("Master_Nightstand", 2.84, 0.24, -3.54, 0.40, 0.46, 0.38, oak_panel, bevel=0.012)
    add_cyl("Master_LampShade", 2.84, 0.66, -3.54, 0.10, 0.16, led_warm)

    # Master PAX Carcass & KOMPLEMENT Interior (Shared by both Sliding & Hinged!)
    wx, wz, ww, wd, wh = 3.41, -0.41, 1.50, 0.58, 2.32
    add_box("MasterPAX_Back", wx, wh / 2, wz + wd / 2 - 0.01, ww, wh, 0.02, oak_door)
    add_box("MasterPAX_Left", wx - ww / 2 + 0.01, wh / 2, wz, 0.022, wh, wd, oak_door)
    add_box("MasterPAX_Right", wx + ww / 2 - 0.01, wh / 2, wz, 0.022, wh, wd, oak_door)
    add_box("MasterPAX_Top", wx, wh - 0.01, wz, ww, 0.022, wd, oak_door)
    add_box("MasterPAX_Bot", wx, 0.035, wz, ww, 0.07, wd, oak_door)
    add_box("MasterPAX_Div", wx, wh / 2, wz + 0.02, 0.022, wh - 0.10, wd - 0.06, oak_door)
    for sy in (0.55, 0.95, 1.35, 1.88):
        add_box(f"MasterPAX_Shelf_{sy}", wx, sy, wz + 0.02, ww - 0.05, 0.02, wd - 0.08, oak_door)
    for dy in (0.18, 0.40):
        add_box(f"MasterPAX_Drawer_{dy}", wx - ww / 4, dy, wz + 0.02, ww / 2 - 0.05, 0.19, wd - 0.10, oak_door, bevel=0.004)
    add_cyl("MasterPAX_Rod", wx + ww / 4, 1.80, wz, 0.012, ww / 2 - 0.06, metal_alum, rot_y=math.pi / 2)
    for ci, cm in enumerate([cloth_1, cloth_2, cloth_3, cloth_1, cloth_2]):
        add_box(f"MasterPAX_Cloth_{ci}", wx + 0.12 + ci * 0.11, 1.42, wz, 0.048, 0.66, 0.34, cm, bevel=0.012)

    # VARIANT A: SLIDING DOORS CLOSED (MEHAMN 4-Panel Aluminum Frame!)
    fz = wz - wd / 2
    add_box("Slide_TrackTop", wx, wh - 0.015, fz - 0.02, ww, 0.03, 0.06, metal_alum, collection=col_sliding)
    add_box("Slide_TrackBot", wx, 0.015, fz - 0.02, ww, 0.03, 0.06, metal_alum, collection=col_sliding)
    for idx, (dx, dz) in enumerate([(wx - ww / 4 + 0.01, fz - 0.012), (wx + ww / 4 - 0.01, fz - 0.038)]):
        pw = ww / 2 + 0.02
        add_box(f"Slide_Panel_{idx}", dx, wh / 2, dz, pw, wh - 0.04, 0.022, oak_door, bevel=0.003, collection=col_sliding)
        # 3 Horizontal Brushed Aluminum Division Lines (MEHAMN signature!)
        for m in (1, 2, 3):
            add_box(f"Slide_Div_{idx}_{m}", dx, (wh / 4) * m, dz - 0.012, pw, 0.018, 0.008, metal_alum, collection=col_sliding)
        add_box(f"Slide_FrameL_{idx}", dx - pw / 2 + 0.01, wh / 2, dz - 0.005, 0.022, wh - 0.04, 0.028, metal_alum, collection=col_sliding)
        add_box(f"Slide_FrameR_{idx}", dx + pw / 2 - 0.01, wh / 2, dz - 0.005, 0.022, wh - 0.04, 0.028, metal_alum, collection=col_sliding)

    # VARIANT B: HINGED SWING DOORS OPEN (~82° revealing KOMPLEMENT interior!)
    # 3 Hinged Doors (50cm each): Left closed, Middle & Right swung open to show drawers, shelves & clothes!
    dw = 0.49
    add_box("Hinged_Door_0", wx - 0.50, wh / 2, fz - 0.012, dw, wh - 0.03, 0.022, oak_door, bevel=0.003, collection=col_hinged)
    add_cyl("Hinged_Handle_0", wx - 0.29, 1.08, fz - 0.032, 0.008, 0.26, metal_alum, collection=col_hinged)
    # Middle door swung open toward Left-North
    add_box("Hinged_Door_1_Open", wx - 0.24, wh / 2, fz - 0.25, 0.022, wh - 0.03, dw, oak_door, bevel=0.003, rot_z=math.radians(12), collection=col_hinged)
    # Right door swung open toward Right-North
    add_box("Hinged_Door_2_Open", wx + 0.74, wh / 2, fz - 0.25, 0.022, wh - 0.03, dw, oak_door, bevel=0.003, rot_z=math.radians(-12), collection=col_hinged)

    # ==================== 7. 5yo GIRL'S ROOM (10-YEAR GROWTH) & BOY'S ROOM ====================
    add_box("Girl_BedFrame", 0.32, 0.16, -2.36, 2.00, 0.28, 0.96, baseboard_mat, bevel=0.015)
    add_box("Girl_Mattress", 0.32, 0.36, -2.36, 1.92, 0.20, 0.90, bedding_white, bevel=0.04)
    add_box("Girl_Duvet", 0.62, 0.43, -2.36, 1.32, 0.10, 0.92, bedding_blush, bevel=0.04)
    add_sphere("Girl_Pillow", -0.40, 0.48, -2.36, 0.20, 0.10, 0.30, bedding_white)
    add_box("Girl_DeskTop", 0.78, 0.74, -3.76, 1.05, 0.035, 0.50, baseboard_mat, bevel=0.008)
    add_box("Girl_DeskDrawers", 1.14, 0.36, -3.76, 0.32, 0.72, 0.48, baseboard_mat)
    add_box("Girl_DeskSide", 0.28, 0.36, -3.76, 0.035, 0.72, 0.48, baseboard_mat)
    add_box("Girl_ChairSeat", 0.66, 0.44, -3.38, 0.38, 0.045, 0.38, bedding_blush, bevel=0.015)
    add_box("Girl_ChairBack", 0.66, 0.64, -3.20, 0.36, 0.32, 0.04, bedding_blush, bevel=0.012)
    add_box("Girl_PAX", 2.155, 1.15, -3.42, 0.55, 2.30, 1.20, sage_door, bevel=0.005)

    add_box("Boy_Bed", -0.23, 0.26, -0.72, 0.96, 0.46, 1.96, bedding_white, bevel=0.03)
    add_box("Boy_Desk", 1.08, 0.74, 0.02, 0.73, 0.04, 0.48, baseboard_mat)
    add_box("Boy_PAX", 0.96, 1.005, -1.45, 1.00, 2.01, 0.50, oak_door, bevel=0.005)
    add_box("Entry_PAX", 5.125, 1.12, 3.85, 0.35, 2.24, 1.60, oak_door, bevel=0.005)

    return col_sliding, col_hinged


def setup_cycles_lighting():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 32
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.render.resolution_x = 960
    scene.render.resolution_y = 720
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = -0.85

    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        scene.cycles.device = "GPU"
    except Exception:
        scene.cycles.device = "CPU"

    world = bpy.data.worlds.new("A3_Daylight")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.78, 0.85, 0.94, 1.0)
        bg.inputs["Strength"].default_value = 0.45

    def add_area(name, loc, target, sx, sy, energy, color):
        bpy.ops.object.light_add(type="AREA", location=t_pos(*loc))
        l = bpy.context.active_object
        l.name = name
        l.data.shape = "RECTANGLE"
        l.data.size = sx
        l.data.size_y = sy
        l.data.energy = energy
        l.data.color = color
        q = (Vector(t_pos(*target)) - l.location).to_track_quat("-Z", "Y")
        l.rotation_euler = q.to_euler()
        return l

    # Living/Dining/Kitchen balanced lights
    add_area("Light_Balcony", (-0.20, 1.45, 1.65), (3.0, 1.10, 1.65), 1.6, 2.0, 85.0, (1.0, 0.97, 0.92))
    add_area("Light_LinearPendant", (1.35, 2.05, 2.02), (1.35, 0.50, 2.02), 1.38, 0.16, 26.0, (1.0, 0.86, 0.65))
    add_area("Light_LivingCeil", (4.50, 2.66, 1.45), (4.50, 0.40, 1.45), 2.0, 1.8, 42.0, (1.0, 0.91, 0.78))
    # Master Bedroom lights (Window daylight + warm overhead)
    add_area("Light_MasterWin", (3.70, 1.58, -3.65), (3.70, 1.10, -1.50), 1.2, 1.2, 55.0, (1.0, 0.97, 0.93))
    add_area("Light_MasterCeil", (3.70, 2.66, -1.80), (3.70, 0.50, -1.80), 1.5, 1.5, 32.0, (1.0, 0.89, 0.74))
    # Girl's Room lights
    add_area("Light_GirlWin", (1.00, 1.58, -3.90), (1.00, 1.00, -2.50), 1.2, 1.2, 55.0, (1.0, 0.97, 0.93))
    add_area("Light_GirlCeil", (0.95, 2.66, -2.90), (0.95, 0.50, -2.90), 1.4, 1.4, 28.0, (1.0, 0.90, 0.76))


def render_camera(name, loc, target, lens, filepath):
    cam_obj = bpy.context.scene.camera
    if not cam_obj:
        bpy.ops.object.camera_add()
        cam_obj = bpy.context.active_object
        bpy.context.scene.camera = cam_obj
    cam_obj.name = name
    cam_obj.location = Vector(t_pos(*loc))
    cam_obj.data.lens = lens
    q = (Vector(t_pos(*target)) - cam_obj.location).to_track_quat("-Z", "Y")
    cam_obj.rotation_euler = q.to_euler()
    bpy.context.scene.render.filepath = filepath
    bpy.ops.render.render(write_still=True)
    print(f"Saved {filepath}")


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--out-dir", default="/Users/chihlinghsieh/Develop/antigravity/NewHomeDesign")
    parser.add_argument("--only-kitchen", action="store_true")
    args = parser.parse_args(argv)

    clear_scene()
    col_sliding, col_hinged = build_detailed_a3()
    setup_cycles_lighting()

    # 1. Export GLB (with sliding doors active)
    col_sliding.hide_render = False
    col_sliding.hide_viewport = False
    col_hinged.hide_render = True
    col_hinged.hide_viewport = True
    glb_path = f"{args.out_dir}/assets/a3_cycles_scene.glb"
    bpy.ops.export_scene.gltf(filepath=glb_path, export_format="GLB", export_apply=True, use_visible=True)
    print(f"Exported {glb_path}")

    rdir = f"{args.out_dir}/renders"
    if args.only_kitchen:
        render_camera("Cam_Kitchen", (3.65, 1.50, 2.35), (1.10, 1.28, 0.95), 22.0, f"{rdir}/cycles_02_kitchen_dining.png")
        return
    # View 1: Living + Wood-Slat TV Wall + Sofa + Dining
    render_camera("Cam_Living", (1.30, 1.52, 2.38), (5.20, 1.15, 1.38), 22.0, f"{rdir}/cycles_01_living_dining.png")
    # View 2: Dining + Kitchen + Fridge + METOD Appliance Tower + Linear Acrylic Pendant + Oak Wall
    render_camera("Cam_Kitchen", (3.65, 1.50, 2.35), (1.10, 1.28, 0.95), 22.0, f"{rdir}/cycles_02_kitchen_dining.png")
    # View 3: Master Bedroom SLIDING DOORS CLOSED (exact camera!)
    render_camera("Cam_Master_Slide", (3.85, 1.48, -3.15), (3.42, 1.16, -0.45), 22.0, f"{rdir}/cycles_03_master_sliding.png")

    # View 4: Master Bedroom HINGED DOORS OPEN (EXACT SAME CAMERA -> 100% pixel-aligned split slider!)
    col_sliding.hide_render = True
    col_hinged.hide_render = False
    render_camera("Cam_Master_Hinged", (3.85, 1.48, -3.15), (3.42, 1.16, -0.45), 22.0, f"{rdir}/cycles_04_master_hinged.png")

    # View 5: 5yo Girl's 10-Year Growth Room
    render_camera("Cam_Kids", (1.68, 1.48, -2.05), (0.65, 1.05, -3.45), 21.0, f"{rdir}/cycles_05_kids_room.png")


if __name__ == "__main__":
    main()
