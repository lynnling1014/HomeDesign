"""
Blender 5.3.1 Python Script: Finalized A3 Pre-Sale Apartment — 10-Angle Cycles Photorealistic Suite & GLB
=========================================================================================================
100% synchronized with the finalized, collision-verified A3 WebGL design:
  - Builder-original Guest Bath door on Entryway West Wall (oak-slat hidden door)
  - Entryway East Wall 210 cm continuous PAX Shoe Cabinet + 3-Drawer Illuminated Fortune Console (Golden Wealth Bowl & Money Tree)
  - Living Room: NO coffee table (121 cm play zone), 100% center-aligned 65" TV + ㄇ字型 overhead BESTÅ storage,
    North Wall 124 cm Desktop PC Workstation (32" monitor + PC tower + chair + overhead storage)
  - Kitchen/Dining: L-Shaped Storage Island + Stepped-Down Integrated Dining Table (91 cm main walkway, 98 cm open plaza)
    + Double-Door Fridge + METOD Appliance Tower (Rice Cooker, Kettle, Microwave) + Acrylic Linear LED Pendant
  - Master Bedroom: 76 cm Integrated LED Vanity + Laptop Desk + 80 cm PAX Wardrobe (Sliding CLOSED vs. Hinged OPEN)
  - Girl's Room (317.5x222.5 cm) & Boy's Room (222.5x200 cm, zero-collision desk) + Bathrooms + Balcony

Renders all 10 complete Cycles AgX views + exports finalized assets/a3_cycles_scene.glb:
  01. cycles_01_overview.png          (3D Cutaway Isometric Overview of Entire Apartment)
  02. cycles_02_entryway.png          (Entryway: 210 cm East Shoe + Fortune Drawer Console & West Hidden Bath Door)
  03. cycles_03_living_front.png      (Living Room: Dead-Center TV, ㄇ字型 BESTÅ, No Coffee Table, North Desktop PC)
  04. cycles_04_island_dining.png     (Living looking West: Island-Dining Combo, 91 cm Walkway & 98 cm Plaza)
  05. cycles_05_kitchen_appliances.png(Kitchen Counter, Fridge, METOD Rice Cooker/Microwave, Acrylic Linear Pendant, Balcony)
  06. cycles_06_master_sliding.png    (Master Bed: 76 cm LED Vanity+Laptop Desk + PAX Sliding Doors CLOSED)
  07. cycles_07_master_hinged.png     (Master Bed: EXACT SAME CAMERA — PAX Hinged Doors OPEN showing interior!)
  08. cycles_08_girl_room.png         (5yo Girl's 10-Year Growth Room: SLÄKT, MICKE 105, SMÅSTAD Sage)
  09. cycles_09_boy_room.png          (3yo Boy's Room: SLÄKT, Zero-Collision MICKE 73, PAX)
  10. cycles_10_bath_balcony.png      (Master Bath Vanity/Mirror/Shower & Balcony Overview)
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
    if emission and emission_strength > 0 and "Emission Color" in bsdf.inputs:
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
    bump.inputs["Strength"].default_value = 0.05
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
    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=1.0, location=t_pos(x, y_up, z_three))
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


def build_finalized_a3():
    col_ceil = bpy.data.collections.new("Ceiling_Group")
    col_sliding = bpy.data.collections.new("Master_Wardrobe_Sliding")
    col_hinged = bpy.data.collections.new("Master_Wardrobe_Hinged")
    for col in (col_ceil, col_sliding, col_hinged):
        bpy.context.scene.collection.children.link(col)

    # Materials
    wall_mat = make_pbr("Wall_WarmPlaster", (0.88, 0.85, 0.80, 1.0), roughness=0.84)
    ceil_mat = make_pbr("Ceil_MatteWhite", (0.91, 0.89, 0.85, 1.0), roughness=0.88)
    white_trim = make_pbr("Trim_White", (0.92, 0.90, 0.87, 1.0), roughness=0.42)
    oak_panel = make_wood_pbr("Wood_OakVeneer", (0.64, 0.50, 0.35, 1.0), (0.52, 0.38, 0.25, 1.0), roughness=0.42, scale=4.5, vertical=True)
    floor_oak = make_wood_pbr("Floor_LightOak", (0.68, 0.55, 0.40, 1.0), (0.56, 0.43, 0.30, 1.0), roughness=0.34, scale=5.5)
    oak_door = make_wood_pbr("IKEA_MEHAMN_Oak", (0.72, 0.61, 0.47, 1.0), (0.60, 0.49, 0.36, 1.0), roughness=0.44, scale=5.0, vertical=True)
    sage_door = make_pbr("IKEA_SMASTAD_Sage", (0.60, 0.72, 0.62, 1.0), roughness=0.44, coat=0.05)
    bath_tile = make_pbr("Bath_Tile", (0.82, 0.80, 0.77, 1.0), roughness=0.28, coat=0.20)
    balcony_wood = make_pbr("Balcony_Deck", (0.45, 0.34, 0.23, 1.0), roughness=0.68)
    sofa_fabric = make_pbr("Sofa_Oatmeal", (0.76, 0.72, 0.66, 1.0), roughness=0.90)
    chair_dark = make_pbr("Chair_Slate", (0.24, 0.27, 0.31, 1.0), roughness=0.82)
    pillow_accent = make_pbr("Pillow_Taupe", (0.54, 0.47, 0.39, 1.0), roughness=0.88)
    rug_mat = make_pbr("Rug_Woven", (0.74, 0.70, 0.64, 1.0), roughness=0.95)
    bedding_white = make_pbr("Bedding_White", (0.90, 0.88, 0.84, 1.0), roughness=0.88)
    bedding_blush = make_pbr("Bedding_Blush", (0.86, 0.74, 0.76, 1.0), roughness=0.88)
    bedding_blue = make_pbr("Bedding_SkyBlue", (0.70, 0.79, 0.88, 1.0), roughness=0.88)
    curtain_sheer = make_pbr("Curtain_Sheer", (0.92, 0.90, 0.86, 1.0), roughness=0.92, alpha=0.72)
    metal_alum = make_pbr("Alum_Brushed", (0.76, 0.78, 0.80, 1.0), roughness=0.22, metallic=0.88)
    metal_gold = make_pbr("Gold_Brass", (0.85, 0.68, 0.32, 1.0), roughness=0.18, metallic=0.90, coat=0.6)
    metal_dark = make_pbr("Metal_Charcoal", (0.14, 0.16, 0.18, 1.0), roughness=0.30, metallic=0.78)
    mirror_mat = make_pbr("Mirror_Silver", (0.88, 0.92, 0.95, 1.0), roughness=0.02, metallic=0.96, coat=1.0)
    fridge_mat = make_pbr("Fridge_BrushedSteel", (0.68, 0.71, 0.74, 1.0), roughness=0.24, metallic=0.72, coat=0.35)
    counter_mat = make_pbr("Counter_Quartz", (0.91, 0.90, 0.87, 1.0), roughness=0.14, coat=0.65)
    glass_acrylic = make_pbr("Glass_Acrylic", (0.90, 0.95, 0.98, 1.0), roughness=0.05, coat=1.0, alpha=0.34)
    glass_win = make_pbr("Glass_Window", (0.82, 0.91, 0.96, 1.0), roughness=0.04, coat=1.0, alpha=0.24)
    led_warm = make_pbr("LED_3000K", (1.0, 0.90, 0.74, 1.0), roughness=0.2, emission=(1.0, 0.84, 0.58, 1.0), emission_strength=3.4)
    screen_glow = make_pbr("Screen_Blue", (0.10, 0.16, 0.24, 1.0), roughness=0.08, emission=(0.12, 0.20, 0.32, 1.0), emission_strength=0.6)
    jade_leaf = make_pbr("Jade_Leaf", (0.20, 0.42, 0.24, 1.0), roughness=0.45, coat=0.2)
    ceramic_mat = make_pbr("Ceramic_White", (0.94, 0.93, 0.91, 1.0), roughness=0.14, coat=0.75)
    cloth_1 = make_pbr("Cloth_Beige", (0.78, 0.73, 0.66, 1.0), roughness=0.88)
    cloth_2 = make_pbr("Cloth_Slate", (0.36, 0.42, 0.48, 1.0), roughness=0.88)

    # ==================== 1. FLOORS ====================
    add_box("Floor_LivingDining", 3.13, -0.04, 1.45, 6.265, 0.08, 2.90, floor_oak)
    add_box("Floor_Entryway", 5.60, -0.04, 4.49, 1.325, 0.08, 3.175, floor_oak)
    add_box("Floor_MasterBed", 3.715, -0.04, -1.90, 2.25, 0.08, 3.80, floor_oak)
    add_box("Floor_GirlRoom", 0.85, -0.04, -2.95, 3.175, 0.08, 2.225, floor_oak)
    add_box("Floor_BoyRoom", 0.38, -0.04, -0.66, 2.225, 0.08, 2.12, floor_oak)
    add_box("Floor_Hallway", 2.04, -0.04, -0.92, 1.10, 0.08, 1.84, floor_oak)
    add_box("Floor_MasterBath", 5.63, -0.05, -1.53, 1.275, 0.08, 2.825, bath_tile)
    add_box("Floor_GuestBath", 3.67, -0.05, 3.76, 2.30, 0.08, 1.49, bath_tile)
    add_box("Floor_Balcony", -0.89, -0.06, 1.675, 1.775, 0.08, 2.45, balcony_wood)

    # ==================== 2. WALLS, WINDOWS & BUILDER-ORIGINAL ENTRYWAY BATH DOOR ====================
    h = CEILING_H
    add_box("Wall_East_Full", 6.265, h / 2, 1.14, WALL_T, h, 9.87, wall_mat)
    # Master North window
    add_box("Wall_North_Master_L", 2.78, h / 2, -3.795, 0.56, h, WALL_T, wall_mat)
    add_box("Wall_North_Master_Sill", 3.70, 0.46, -3.795, 1.30, 0.92, WALL_T, wall_mat)
    add_box("Wall_North_Master_Head", 3.70, 2.55, -3.795, 1.30, 0.60, WALL_T, wall_mat)
    add_box("Wall_North_Master_R", 5.30, h / 2, -3.795, 1.92, h, WALL_T, wall_mat)
    add_box("Win_Master_Glass", 3.70, 1.58, -3.795, 1.28, 1.30, 0.02, glass_win)
    for sx in (-1, 1):
        for f in range(3):
            add_cyl(f"Master_Curtain_{sx}_{f}", 3.70 + sx * (0.62 - f * 0.065), 1.48, -3.68, 0.035, 2.50, curtain_sheer)

    # Girl's Room North window
    add_box("Wall_North_Girl_L", -0.19, h / 2, -4.065, 1.08, h, WALL_T, wall_mat)
    add_box("Wall_North_Girl_Sill", 1.00, 0.46, -4.065, 1.30, 0.92, WALL_T, wall_mat)
    add_box("Wall_North_Girl_Head", 1.00, 2.55, -4.065, 1.30, 0.60, WALL_T, wall_mat)
    add_box("Wall_North_Girl_R", 2.08, h / 2, -4.065, 0.88, h, WALL_T, wall_mat)
    add_box("Win_Girl_Glass", 1.00, 1.58, -4.065, 1.28, 1.30, 0.02, glass_win)
    for sx in (-1, 1):
        for f in range(3):
            add_cyl(f"Girl_Curtain_{sx}_{f}", 1.00 + sx * (0.62 - f * 0.065), 1.48, -3.95, 0.035, 2.50, curtain_sheer)

    # West walls & Balcony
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

    # Interior Walls (Builder Original Guest Bath Door on Entryway West Wall X=4.94, Z=3.04..3.76!)
    add_box("Wall_South_Kitchen", 1.26, h / 2, 2.90, 2.52, h, WALL_T, wall_mat)
    add_box("Wall_GuestBath_N_Solid", 3.73, h / 2, 2.96, 2.42, h, WALL_T, wall_mat) # Solid wall facing Living Room!
    add_box("Wall_GuestBath_W", 2.52, h / 2, 3.74, WALL_T, h, 1.55, wall_mat)
    add_box("Wall_GuestBath_S", 3.73, h / 2, 4.51, 2.42, h, WALL_T, wall_mat)
    add_box("Wall_South_Entry", 5.60, h / 2, 6.075, 1.35, h, WALL_T, wall_mat)
    add_box("Wall_West_Entry_S", 4.94, h / 2, 4.92, WALL_T, h, 2.32, wall_mat)
    # Oak-slat Hidden Door on Entryway West Wall (X=5.01, Z=3.04..4.46)
    for i in range(16):
        sz = 3.06 + i * 0.088
        is_door = sz <= 3.76
        add_box(f"Entry_HiddenSlat_{i}", 5.01, 1.06 if is_door else h / 2, sz, 0.022, 2.12 if is_door else h - 0.10, 0.038, oak_panel)

    add_box("Wall_Master_South", 4.38, h / 2, -0.06, 3.76, h, WALL_T, wall_mat)
    add_box("Wall_Master_West_N", 2.52, h / 2, -2.72, WALL_T, h, 2.15, wall_mat)
    add_box("Wall_Master_West_S", 2.52, h / 2, -0.43, WALL_T, h, 0.74, wall_mat)
    add_box("Wall_Boy_South", 0.41, h / 2, 0.34, 2.28, h, WALL_T, wall_mat)
    add_box("Wall_GirlBoy_Mid", 0.44, h / 2, -1.78, 2.35, h, WALL_T, wall_mat)
    add_box("Wall_Boy_East_N", 1.55, h / 2, -1.45, WALL_T, h, 0.66, wall_mat)
    add_box("Wall_Boy_East_S", 1.55, h / 2, 0.0, WALL_T, h, 0.68, wall_mat)
    add_box("Wall_Master_Bath", 4.92, h / 2, -2.35, WALL_T, h, 2.85, wall_mat)

    # Clean Oak Veneer Accent Wall behind Kitchen Appliances (ZERO painting behind fridge!)
    add_box("Accent_OakPanel", 1.22, h / 2, 0.41, 1.36, h, 0.03, oak_panel)
    # Vertical Oak Wood Slats on Living Room TV Wall (X = 6.19)
    for i in range(28):
        add_box(f"TV_Slat_{i}", 6.19, h / 2, 0.16 + i * 0.095, 0.028, h - 0.10, 0.04, oak_panel)

    # ==================== 3. ARCHITECTURAL CEILING (Hidden during Overview shot!) ====================
    add_box("Architectural_Ceiling", 2.80, h + 0.04, 0.90, 8.40, 0.08, 10.80, ceil_mat, collection=col_ceil)
    add_box("Ceil_Soffit_N", 3.12, h - 0.08, 0.18, 6.15, 0.16, 0.34, ceil_mat, collection=col_ceil)
    add_box("Ceil_Soffit_S", 3.12, h - 0.08, 2.72, 6.15, 0.16, 0.34, ceil_mat, collection=col_ceil)
    add_box("Ceil_Soffit_E", 6.04, h - 0.08, 1.45, 0.34, 0.16, 2.20, ceil_mat, collection=col_ceil)
    add_box("Cove_LED_N", 3.05, h - 0.13, 0.36, 5.65, 0.025, 0.03, led_warm, collection=col_ceil)
    add_box("Cove_LED_S", 3.05, h - 0.13, 2.54, 5.65, 0.025, 0.03, led_warm, collection=col_ceil)
    add_box("Cove_LED_E", 5.86, h - 0.13, 1.45, 0.03, 0.025, 2.20, led_warm, collection=col_ceil)
    # Hero Acrylic Linear LED Pendant
    add_box("LinearPendant_Acrylic", 1.35, 2.16, 2.02, 1.42, 0.085, 0.085, glass_acrylic, bevel=0.006, collection=col_ceil)
    add_cyl("LinearPendant_LED", 1.35, 2.16, 2.02, 0.016, 1.34, led_warm, rot_y=math.pi / 2, collection=col_ceil)
    add_cyl("LinearPendant_WireL", 0.78, 2.50, 2.02, 0.003, 0.68, metal_alum, collection=col_ceil)
    add_cyl("LinearPendant_WireR", 1.92, 2.50, 2.02, 0.003, 0.68, metal_alum, collection=col_ceil)

    # ==================== 4. ENTRYWAY EAST WALL (210 cm SHOE + FORTUNE DRAWER CONSOLE) ====================
    # North: 120 cm PAX Shoe & Coat Cabinet (X=6.08, Z=2.98..4.18)
    add_box("Entry_PAX_East", 6.08, 1.12, 3.58, 0.35, 2.24, 1.20, oak_door, bevel=0.005)
    # South: 90 cm 3-Drawer Console + Illuminated Fortune/Wealth Niche (X=6.08, Z=4.18..5.08)
    add_box("Entry_Fortune_Low", 6.08, 0.43, 4.62, 0.35, 0.86, 0.90, oak_door, bevel=0.005)
    add_box("Entry_Fortune_Counter", 6.07, 0.88, 4.62, 0.37, 0.032, 0.90, counter_mat, bevel=0.005)
    add_box("Entry_Fortune_Back", 6.18, 1.25, 4.62, 0.024, 0.74, 0.90, oak_panel)
    add_box("Entry_Fortune_LED", 6.08, 1.60, 4.62, 0.03, 0.018, 0.82, led_warm)
    add_box("Entry_Fortune_Upper", 6.08, 1.93, 4.62, 0.35, 0.62, 0.90, oak_door, bevel=0.005)
    # Golden Wealth Bowl + Money Tree Bonsai inside Fortune Niche!
    add_cyl("Fortune_WealthBowl", 6.04, 0.935, 4.44, 0.08, 0.07, metal_gold)
    add_sphere("Fortune_Ingot", 6.04, 0.99, 4.44, 0.05, 0.04, 0.05, metal_gold)
    add_cyl("Fortune_Pot", 6.04, 0.945, 4.80, 0.065, 0.09, ceramic_mat)
    add_cyl("Fortune_Trunk", 6.04, 1.07, 4.80, 0.018, 0.18, oak_panel)
    add_sphere("Fortune_Canopy", 6.04, 1.19, 4.80, 0.11, 0.08, 0.11, jade_leaf)

    # ==================== 5. KITCHEN, APPLIANCES & L-SHAPED ISLAND-DINING COMBO ====================
    add_box("Kitchen_Base", 1.08, 0.42, 2.54, 1.96, 0.84, 0.60, white_trim)
    add_box("Kitchen_Counter", 1.08, 0.86, 2.54, 1.98, 0.04, 0.62, counter_mat, bevel=0.005)
    add_box("Kitchen_Upper", 1.25, 1.94, 2.67, 2.22, 0.68, 0.34, white_trim)
    add_box("Kitchen_UnderLED", 1.25, 1.59, 2.66, 2.10, 0.015, 0.025, led_warm)
    add_box("Kitchen_Stove", 0.62, 0.89, 2.54, 0.70, 0.02, 0.44, metal_dark)
    add_box("Kitchen_Hood", 0.62, 1.62, 2.60, 0.78, 0.14, 0.46, metal_alum)
    add_box("Kitchen_Sink", 1.75, 0.88, 2.54, 0.62, 0.03, 0.44, metal_alum)
    add_cyl("Kitchen_Faucet", 1.75, 1.02, 2.74, 0.014, 0.28, metal_alum)

    # METOD Appliance Tower (X=0.50, Z=0.65) + Double-Door Fridge (X=1.22, Z=0.72)
    add_box("METOD_Lower", 0.50, 0.42, 0.65, 0.68, 0.84, 0.48, oak_door, bevel=0.005)
    add_box("METOD_Shelf1", 0.50, 0.86, 0.65, 0.68, 0.03, 0.48, white_trim)
    add_cyl("Appliance_RiceCooker", 0.36, 0.97, 0.68, 0.12, 0.19, counter_mat)
    add_cyl("Appliance_RiceLid", 0.36, 1.075, 0.68, 0.115, 0.035, metal_dark)
    add_cyl("Appliance_Kettle", 0.65, 0.97, 0.67, 0.065, 0.19, metal_dark)
    add_box("METOD_Shelf2", 0.50, 1.26, 0.65, 0.68, 0.03, 0.48, white_trim)
    add_box("Appliance_Microwave", 0.50, 1.42, 0.67, 0.48, 0.28, 0.34, metal_alum, bevel=0.01)
    add_box("Appliance_MWGlass", 0.45, 1.42, 0.845, 0.32, 0.20, 0.012, metal_dark)
    add_box("METOD_Upper", 0.50, 1.78, 0.65, 0.68, 0.34, 0.48, oak_door, bevel=0.005)
    add_box("Appliance_Fridge", 1.22, 0.91, 0.72, 0.68, 1.82, 0.62, fridge_mat, bevel=0.016)
    add_box("Fridge_Handle", 0.94, 0.95, 1.05, 0.02, 0.36, 0.022, metal_dark)

    # L-Shaped Storage Island (Z=2.24..2.84) + Stepped-Down Integrated Dining Table (Z=1.32..2.24 -> 98 cm Open Plaza North!)
    add_box("Island_Body", 2.40, 0.43, 2.54, 0.66, 0.86, 0.60, oak_door, bevel=0.008)
    add_box("Island_Top", 2.40, 0.88, 2.54, 0.70, 0.04, 0.64, counter_mat, bevel=0.01)
    add_box("Island_DiningTop", 2.40, 0.74, 1.78, 0.68, 0.045, 0.96, oak_panel, bevel=0.012)
    add_box("Island_DiningLeg", 2.40, 0.36, 1.34, 0.62, 0.72, 0.045, oak_panel, bevel=0.008)
    for cx, cz, bx in [(1.94, 1.56, 1.75), (1.94, 2.02, 1.75), (2.84, 1.56, 3.03), (2.84, 2.02, 3.03)]:
        add_box(f"Chair_S_{cx}_{cz}", cx, 0.45, cz, 0.40, 0.045, 0.40, sofa_fabric, bevel=0.016)
        add_box(f"Chair_B_{cx}_{cz}", bx, 0.66, cz, 0.036, 0.30, 0.38, oak_panel, bevel=0.01)
        for lx in (-0.16, 0.16):
            for lz in (-0.16, 0.16):
                add_cyl(f"Chair_L_{cx}_{cz}_{lx}_{lz}", cx + lx, 0.22, cz + lz, 0.016, 0.44, oak_panel)

    # ==================== 6. LIVING ROOM (CENTER-ALIGNED TV, NO COFFEE TABLE, NORTH DESKTOP PC) ====================
    # ㄇ字型 BESTÅ TV Wall (TV dead-centered at Z=1.56 matching Sofa Z=1.56!)
    add_box("BESTA_Low", 5.96, 0.24, 1.75, 0.40, 0.42, 1.80, oak_door, bevel=0.006)
    add_box("BESTA_TowerN", 5.96, 1.16, 0.55, 0.40, 2.32, 0.60, oak_door, bevel=0.006)
    add_box("BESTA_Overhead", 5.96, 2.08, 1.75, 0.36, 0.48, 1.80, oak_door, bevel=0.006)
    add_box("TV_65inch", 6.12, 1.22, 1.56, 0.03, 0.82, 1.44, metal_dark)

    # Living North Wall 124 cm Desktop Workstation (X=5.08, Z=0.26) + Overhead Storage
    add_box("PC_DeskTop", 5.08, 0.74, 0.26, 1.24, 0.038, 0.50, oak_panel, bevel=0.008)
    add_box("PC_DeskOverhead", 5.08, 1.92, 0.19, 1.24, 0.80, 0.34, oak_door, bevel=0.006)
    add_box("PC_Monitor", 5.08, 1.01, 0.13, 0.70, 0.35, 0.025, metal_dark)
    add_box("PC_Screen", 5.08, 1.01, 0.146, 0.67, 0.32, 0.008, screen_glow)
    add_box("PC_Tower", 5.56, 0.22, 0.24, 0.20, 0.44, 0.40, metal_dark, bevel=0.008)
    add_box("PC_ChairSeat", 5.08, 0.46, 0.60, 0.42, 0.055, 0.40, chair_dark, bevel=0.018)
    add_box("PC_ChairBack", 5.08, 0.73, 0.78, 0.40, 0.46, 0.045, chair_dark, bevel=0.016)
    add_cyl("PC_ChairStem", 5.08, 0.23, 0.60, 0.026, 0.42, metal_dark)
    add_box("PC_ChairBaseX", 5.08, 0.03, 0.60, 0.46, 0.03, 0.045, metal_dark)
    add_box("PC_ChairBaseZ", 5.08, 0.03, 0.60, 0.045, 0.03, 0.46, metal_dark)

    # Dining North Wall Sideboard Pantry (X=3.08, Z=0.19)
    add_box("Dining_Pantry", 3.08, 1.12, 0.19, 0.80, 2.24, 0.34, oak_door, bevel=0.005)

    # Living Sofa (194 cm centered at X=4.10, Z=1.56 -> 0 cm offset with TV, 91 cm walkway behind, NO coffee table!)
    add_box("Living_Rug", 4.82, 0.008, 1.52, 2.05, 0.016, 2.20, rug_mat, bevel=0.005)
    add_box("Sofa_WoodBase", 4.10, 0.22, 1.56, 0.90, 0.12, 1.96, oak_panel, bevel=0.012)
    for i in (-1, 0, 1):
        add_box(f"Sofa_Seat_{i}", 4.14, 0.35, 1.56 + i * 0.60, 0.78, 0.16, 0.58, sofa_fabric, bevel=0.04)
        add_box(f"Sofa_Back_{i}", 3.80, 0.58, 1.56 + i * 0.60, 0.18, 0.36, 0.57, sofa_fabric, bevel=0.045)
    for pz in (0.90, 2.22):
        add_sphere(f"Sofa_Pillow_{pz}", 3.98, 0.60, pz, 0.08, 0.17, 0.18, pillow_accent)

    # ==================== 7. MASTER BEDROOM (150 cm FULL 2-PERSON PAX + 65 cm WINDOW LED VANITY/LAPTOP) ====================
    add_box("Master_BedFrame", 4.04, 0.14, -2.76, 1.56, 0.24, 2.04, oak_panel, bevel=0.015)
    add_box("Master_Headboard", 4.04, 0.62, -3.75, 1.62, 0.88, 0.06, oak_panel, bevel=0.012)
    add_box("Master_Mattress", 4.04, 0.35, -2.74, 1.50, 0.22, 1.94, bedding_white, bevel=0.045)
    add_box("Master_Duvet", 4.04, 0.44, -2.44, 1.54, 0.12, 1.30, sofa_fabric, bevel=0.045)
    add_sphere("Master_PillowL", 3.68, 0.50, -3.42, 0.30, 0.11, 0.20, bedding_white)
    add_sphere("Master_PillowR", 4.40, 0.50, -3.42, 0.30, 0.11, 0.20, bedding_white)

    # Master North-West Window-Side: 65 cm Illuminated LED Vanity + Laptop Desk (X=2.60..3.25, Z=-3.74..-3.26)
    vx, vz = 2.925, -3.50
    add_box("Vanity_LegL", vx - 0.31, 0.36, vz, 0.028, 0.72, 0.46, oak_door)
    add_box("Vanity_LegR", vx + 0.31, 0.36, vz, 0.028, 0.72, 0.46, oak_door)
    add_box("Vanity_Top", vx, 0.74, vz, 0.65, 0.036, 0.48, oak_panel, bevel=0.008)
    add_box("Vanity_Drawer", vx, 0.665, vz, 0.60, 0.11, 0.44, oak_door, bevel=0.005)
    # Desktop Brass-Stand Glowing Round LED Makeup Mirror (left-rear, clear of North window!)
    add_cyl("Vanity_MirrorBase", vx - 0.15, 0.765, vz - 0.13, 0.07, 0.014, metal_gold)
    add_cyl("Vanity_MirrorStem", vx - 0.15, 0.82, vz - 0.13, 0.01, 0.12, metal_gold)
    add_cyl("Vanity_MirrorLED", vx - 0.15, 1.02, vz - 0.13, 0.17, 0.014, led_warm, rot_x=math.pi / 2)
    add_cyl("Vanity_MirrorGlass", vx - 0.15, 1.02, vz - 0.122, 0.155, 0.010, mirror_mat, rot_x=math.pi / 2)
    # Silver Laptop on right side of desk + West-wall floating skincare shelves + velvet gold stool
    add_box("Vanity_LaptopBase", vx + 0.13, 0.765, vz + 0.02, 0.30, 0.012, 0.21, metal_alum)
    add_box("Vanity_LaptopLid", vx + 0.13, 0.865, vz - 0.08, 0.30, 0.19, 0.01, screen_glow)
    for sy in (1.18, 1.46):
        add_box(f"Vanity_WallShelf_{sy}", 2.66, sy, vz - 0.02, 0.12, 0.024, 0.42, oak_panel, bevel=0.004)
    add_cyl("Vanity_Bottle1", 2.66, 1.24, vz - 0.10, 0.02, 0.09, ceramic_mat)
    add_cyl("Vanity_Bottle2", 2.66, 1.25, vz + 0.02, 0.02, 0.10, bedding_blush)
    add_cyl("Vanity_Bottle3", 2.66, 1.52, vz - 0.04, 0.02, 0.09, metal_gold)
    add_cyl("Vanity_StoolBase", vx, 0.18, vz + 0.30, 0.14, 0.36, metal_gold)
    add_cyl("Vanity_StoolSeat", vx, 0.42, vz + 0.30, 0.16, 0.10, sofa_fabric)

    # Master South Wall: FULL 150 cm 2-Person PAX Wardrobe (X=2.66..4.16, Z=-0.41) — Dual 75+75 cm Bays!
    wx, wz, ww, wd, wh = 3.41, -0.41, 1.50, 0.58, 2.32
    add_box("MasterPAX_Back", wx, wh / 2, wz + wd / 2 - 0.01, ww, wh, 0.02, oak_door)
    add_box("MasterPAX_Left", wx - ww / 2 + 0.01, wh / 2, wz, 0.022, wh, wd, oak_door)
    add_box("MasterPAX_Right", wx + ww / 2 - 0.01, wh / 2, wz, 0.022, wh, wd, oak_door)
    add_box("MasterPAX_CenterDiv", wx, wh / 2, wz + 0.01, 0.022, wh - 0.08, wd - 0.04, oak_door)
    add_box("MasterPAX_Top", wx, wh - 0.01, wz, ww, 0.022, wd, oak_door)
    add_box("MasterPAX_Bot", wx, 0.035, wz, ww, 0.07, wd, oak_door)
    for sy in (0.55, 1.05, 1.88):
        add_box(f"MasterPAX_Shelf_{sy}", wx, sy, wz + 0.02, ww - 0.05, 0.02, wd - 0.08, oak_door)
    # Left Bay (Wife) + Right Bay (Husband) Dual Hanging Rods & Clothes!
    add_cyl("MasterPAX_RodL", wx - 0.37, 1.80, wz, 0.012, 0.68, metal_alum, rot_y=math.pi / 2)
    add_cyl("MasterPAX_RodR", wx + 0.37, 1.80, wz, 0.012, 0.68, metal_alum, rot_y=math.pi / 2)
    for ci, cm in enumerate([bedding_blush, cloth_1, cloth_2, cloth_1, bedding_blush]):
        add_box(f"MasterPAX_ClothL_{ci}", wx - 0.60 + ci * 0.115, 1.44, wz, 0.048, 0.66, 0.34, cm, bevel=0.012)
    for ci, cm in enumerate([cloth_2, cloth_1, cloth_2, cloth_1, cloth_2]):
        add_box(f"MasterPAX_ClothR_{ci}", wx + 0.14 + ci * 0.115, 1.44, wz, 0.048, 0.64, 0.34, cm, bevel=0.012)

    fz = wz - wd / 2
    # Sliding Doors CLOSED (MEHAMN 150 cm 4-Panel Aluminum Frame)
    add_box("Slide_TrackTop", wx, wh - 0.015, fz - 0.02, ww, 0.03, 0.06, metal_alum, collection=col_sliding)
    add_box("Slide_TrackBot", wx, 0.015, fz - 0.02, ww, 0.03, 0.06, metal_alum, collection=col_sliding)
    for idx, (dx, dz) in enumerate([(wx - ww / 4 + 0.01, fz - 0.012), (wx + ww / 4 - 0.01, fz - 0.036)]):
        pw = ww / 2 + 0.02
        add_box(f"Slide_Panel_{idx}", dx, wh / 2, dz, pw, wh - 0.04, 0.022, oak_door, bevel=0.003, collection=col_sliding)
        for m in (1, 2, 3):
            add_box(f"Slide_Div_{idx}_{m}", dx, (wh / 4) * m, dz - 0.012, pw, 0.018, 0.008, metal_alum, collection=col_sliding)

    # Hinged Doors OPEN (4 Leaves swinging open ~80° revealing full 75+75 cm Dual-Bay interior!)
    add_box("Hinged_LL_Open", wx - 0.72, wh / 2, fz - 0.18, 0.022, wh - 0.03, 0.36, oak_door, bevel=0.003, rot_z=math.radians(14), collection=col_hinged)
    add_box("Hinged_RR_Open", wx + 0.72, wh / 2, fz - 0.18, 0.022, wh - 0.03, 0.36, oak_door, bevel=0.003, rot_z=math.radians(-14), collection=col_hinged)

    # ==================== 8. GIRL'S ROOM, BOY'S ROOM, BATHROOMS & BALCONY ====================
    # Girl's Room (317.5 x 222.5 cm)
    add_box("Girl_BedFrame", 0.32, 0.16, -2.36, 2.00, 0.28, 0.96, white_trim, bevel=0.015)
    add_box("Girl_Mattress", 0.32, 0.36, -2.36, 1.92, 0.20, 0.90, bedding_white, bevel=0.04)
    add_box("Girl_Duvet", 0.62, 0.43, -2.36, 1.32, 0.10, 0.92, bedding_blush, bevel=0.04)
    add_sphere("Girl_Pillow", -0.40, 0.48, -2.36, 0.20, 0.10, 0.30, bedding_white)
    add_box("Girl_DeskTop", 0.78, 0.74, -3.76, 1.05, 0.035, 0.50, white_trim, bevel=0.008)
    add_box("Girl_DeskDrawers", 1.14, 0.36, -3.76, 0.32, 0.72, 0.48, white_trim)
    add_box("Girl_DeskSide", 0.28, 0.36, -3.76, 0.035, 0.72, 0.48, white_trim)
    add_box("Girl_ChairSeat", 0.66, 0.44, -3.38, 0.38, 0.045, 0.38, bedding_blush, bevel=0.015)
    add_box("Girl_ChairBack", 0.66, 0.64, -3.20, 0.36, 0.32, 0.04, bedding_blush, bevel=0.012)
    for lx in (-0.15, 0.15):
        for lz in (-0.15, 0.15):
            add_cyl(f"Girl_ChairLeg_{lx}_{lz}", 0.66 + lx, 0.21, -3.38 + lz, 0.015, 0.42, white_trim)
    add_box("Girl_PAX", 2.155, 1.15, -3.42, 0.55, 2.30, 1.20, sage_door, bevel=0.005)

    # Boy's Room Collection (Standard vs Loft Bed with Under-Bed Wardrobe & Desk!)
    col_boy_std = bpy.data.collections.new("Boy_Room_Standard")
    col_boy_loft = bpy.data.collections.new("Boy_Room_Loft")
    bpy.context.scene.collection.children.link(col_boy_std)
    bpy.context.scene.collection.children.link(col_boy_loft)

    # Boy's Room Standard (222.5 x 200 cm — Zero-Collision Desk shifted West!)
    add_box("Boy_BedFrame", -0.23, 0.16, -0.72, 0.96, 0.28, 1.96, white_trim, bevel=0.015, collection=col_boy_std)
    add_box("Boy_Mattress", -0.23, 0.36, -0.72, 0.90, 0.20, 1.88, bedding_white, bevel=0.04, collection=col_boy_std)
    add_box("Boy_Duvet", -0.23, 0.43, -0.44, 0.92, 0.10, 1.28, bedding_blue, bevel=0.04, collection=col_boy_std)
    add_sphere("Boy_Pillow", -0.23, 0.48, -1.44, 0.30, 0.10, 0.20, bedding_white, collection=col_boy_std)
    add_box("Boy_DeskTop", 0.65, 0.74, 0.02, 0.73, 0.035, 0.48, white_trim, bevel=0.008, collection=col_boy_std)
    add_box("Boy_DeskDrawers", 0.85, 0.36, 0.02, 0.32, 0.72, 0.46, white_trim, collection=col_boy_std)
    add_box("Boy_ChairSeat", 0.50, 0.44, -0.20, 0.36, 0.045, 0.36, chair_dark, bevel=0.014, collection=col_boy_std)
    add_box("Boy_ChairBack", 0.50, 0.62, -0.36, 0.34, 0.30, 0.04, chair_dark, bevel=0.012, collection=col_boy_std)
    for lx in (-0.14, 0.14):
        for lz in (-0.14, 0.14):
            add_cyl(f"Boy_ChairLeg_{lx}_{lz}", 0.50 + lx, 0.21, -0.20 + lz, 0.014, 0.42, metal_dark, collection=col_boy_std)
    add_box("Boy_PAX", 0.96, 1.005, -1.45, 1.00, 2.01, 0.50, oak_door, bevel=0.005, collection=col_boy_std)

    # Boy's Room LOFT BED (SMÅSTAD High Loft Bed 98x196x182 cm along West wall + Under-Bed Wardrobe + Study Desk + Ladder!)
    # 4 Corner Posts + Upper Deck + Guardrails + Bedding
    for px in (-0.69, 0.23):
        for pz in (-1.67, 0.23):
            add_box(f"Loft_Post_{px}_{pz}", px, 0.91, pz, 0.055, 1.82, 0.055, white_trim, collection=col_boy_loft)
    add_box("Loft_Deck", -0.23, 1.44, -0.72, 0.98, 0.06, 1.96, white_trim, bevel=0.008, collection=col_boy_loft)
    add_box("Loft_RailW", -0.705, 1.65, -0.72, 0.032, 0.36, 1.96, white_trim, collection=col_boy_loft)
    add_box("Loft_RailN", -0.23, 1.65, -1.685, 0.98, 0.36, 0.032, white_trim, collection=col_boy_loft)
    add_box("Loft_RailS", -0.23, 1.65, 0.245, 0.98, 0.36, 0.032, white_trim, collection=col_boy_loft)
    add_box("Loft_RailE", 0.245, 1.65, -0.94, 0.032, 0.36, 1.50, white_trim, collection=col_boy_loft)
    add_box("Loft_Mattress", -0.23, 1.55, -0.72, 0.88, 0.16, 1.86, bedding_white, bevel=0.035, collection=col_boy_loft)
    add_box("Loft_Duvet", -0.23, 1.62, -0.46, 0.90, 0.09, 1.24, bedding_blue, bevel=0.035, collection=col_boy_loft)
    add_sphere("Loft_Pillow", -0.23, 1.66, -1.42, 0.28, 0.09, 0.18, bedding_white, collection=col_boy_loft)
    # Under-Bed 2-Door Wardrobe (North half: X=-0.42, Z=-1.28, W 56 x L 76 x H 140 cm, facing East!)
    add_box("Loft_WardBody", -0.42, 0.70, -1.28, 0.56, 1.40, 0.76, oak_door, bevel=0.005, collection=col_boy_loft)
    add_box("Loft_WardDoorN", -0.13, 0.70, -1.47, 0.022, 1.36, 0.37, oak_door, bevel=0.004, collection=col_boy_loft)
    add_box("Loft_WardDoorS", -0.13, 0.70, -1.09, 0.022, 1.36, 0.37, oak_door, bevel=0.004, collection=col_boy_loft)
    add_box("Loft_WardHdlN", -0.11, 0.88, -1.32, 0.02, 0.16, 0.015, metal_dark, collection=col_boy_loft)
    add_box("Loft_WardHdlS", -0.11, 0.88, -1.24, 0.02, 0.16, 0.015, metal_dark, collection=col_boy_loft)
    # Under-Bed Integrated Study Desk + Drawer Pedestal + Chair (South half: Z=-0.86..0.10!)
    add_box("Loft_DeskTop", -0.42, 0.74, -0.38, 0.54, 0.036, 0.96, white_trim, bevel=0.006, collection=col_boy_loft)
    add_box("Loft_DeskPed", -0.42, 0.36, -0.06, 0.50, 0.72, 0.32, oak_door, bevel=0.004, collection=col_boy_loft)
    add_box("Loft_DeskShelf", -0.58, 1.12, -0.38, 0.22, 0.024, 0.90, oak_panel, collection=col_boy_loft)
    add_box("Loft_ChairSeat", 0.02, 0.44, -0.54, 0.36, 0.045, 0.36, chair_dark, bevel=0.014, collection=col_boy_loft)
    add_box("Loft_ChairBack", 0.18, 0.64, -0.54, 0.04, 0.34, 0.34, chair_dark, bevel=0.012, collection=col_boy_loft)
    add_cyl("Loft_ChairStem", 0.02, 0.22, -0.54, 0.022, 0.40, metal_dark, collection=col_boy_loft)
    add_box("Loft_ChairBase", 0.02, 0.03, -0.54, 0.36, 0.03, 0.36, metal_dark, collection=col_boy_loft)
    # Climbing Ladder (South-East front edge: Z=-0.02..0.22)
    for lz in (-0.08, 0.20):
        add_box(f"Loft_LadRail_{lz}", 0.245, 0.74, lz, 0.04, 1.48, 0.035, white_trim, collection=col_boy_loft)
    for r in range(4):
        add_box(f"Loft_LadRung_{r}", 0.245, 0.30 + r * 0.32, 0.06, 0.05, 0.028, 0.28, oak_panel, collection=col_boy_loft)
    # Freed-up North-East KALLAX Book/Lego Shelf (X=1.04, Z=-1.50)
    add_box("Loft_Kallax", 1.04, 0.385, -1.50, 0.77, 0.77, 0.39, oak_door, bevel=0.006, collection=col_boy_loft)

    # Master Bath & Guest Bath Fixtures + Balcony Washer & Plant
    add_cyl("MBath_Toilet", 5.84, 0.20, -0.46, 0.17, 0.40, ceramic_mat)
    add_box("MBath_Tank", 6.08, 0.44, -0.46, 0.18, 0.44, 0.38, ceramic_mat, bevel=0.01)
    add_box("MBath_Vanity", 5.98, 0.40, -1.25, 0.45, 0.74, 0.72, oak_panel, bevel=0.006)
    add_box("MBath_Basin", 5.98, 0.80, -1.25, 0.46, 0.06, 0.74, ceramic_mat, bevel=0.008)
    add_box("MBath_Mirror", 6.19, 1.38, -1.25, 0.02, 0.78, 0.66, mirror_mat)
    add_box("MBath_ShowerGlass", 5.62, 1.01, -1.85, 1.20, 2.02, 0.02, glass_win)

    add_box("Balcony_Washer", -1.35, 0.425, 2.48, 0.62, 0.85, 0.62, ceramic_mat, bevel=0.02)
    add_cyl("Balcony_WasherDoor", -1.03, 0.46, 2.48, 0.20, 0.04, metal_dark, rot_y=math.pi / 2)
    add_cyl("Balcony_Pot", -1.36, 0.15, 0.88, 0.15, 0.30, ceramic_mat)
    add_sphere("Balcony_Plant", -1.36, 0.56, 0.88, 0.28, 0.26, 0.28, jade_leaf)

    return col_ceil, col_sliding, col_hinged, col_boy_std, col_boy_loft


def setup_cycles_lighting():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.render.resolution_x = 880
    scene.render.resolution_y = 660
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = -0.82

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
        bg.inputs["Strength"].default_value = 0.42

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

    add_area("Light_Balcony", (-0.20, 1.45, 1.65), (3.0, 1.10, 1.65), 1.6, 2.0, 80.0, (1.0, 0.97, 0.92))
    add_area("Light_LinearPendant", (1.35, 2.05, 2.02), (1.35, 0.50, 2.02), 1.38, 0.16, 24.0, (1.0, 0.86, 0.65))
    add_area("Light_LivingCeil", (4.70, 2.66, 1.50), (4.70, 0.40, 1.50), 2.0, 1.8, 42.0, (1.0, 0.91, 0.78))
    add_area("Light_EntryCeil", (5.55, 2.66, 4.30), (5.55, 0.60, 4.30), 1.0, 1.8, 34.0, (1.0, 0.90, 0.74))
    add_area("Light_MasterWin", (3.70, 1.58, -3.65), (3.70, 1.10, -1.50), 1.2, 1.2, 55.0, (1.0, 0.97, 0.93))
    add_area("Light_MasterCeil", (3.70, 2.66, -1.80), (3.70, 0.50, -1.80), 1.5, 1.5, 32.0, (1.0, 0.89, 0.74))
    add_area("Light_GirlWin", (1.00, 1.58, -3.90), (1.00, 1.00, -2.50), 1.2, 1.2, 55.0, (1.0, 0.97, 0.93))
    add_area("Light_BoyCeil", (0.40, 2.66, -0.75), (0.40, 0.50, -0.75), 1.2, 1.2, 34.0, (1.0, 0.91, 0.78))
    add_area("Light_MBathCeil", (5.60, 2.66, -1.30), (5.60, 0.50, -1.30), 0.9, 1.4, 30.0, (1.0, 0.95, 0.88))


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
    parser.add_argument("--only", default="all", help="all | master | loft")
    args = parser.parse_args(argv)

    clear_scene()
    col_ceil, col_sliding, col_hinged, col_boy_std, col_boy_loft = build_finalized_a3()
    setup_cycles_lighting()

    # 1. Export Finalized GLB (Sliding doors + ceiling + Standard boy room included)
    col_ceil.hide_render = False
    col_sliding.hide_render = False
    col_hinged.hide_render = True
    col_hinged.hide_viewport = True
    col_boy_std.hide_render = False
    col_boy_loft.hide_render = True
    col_boy_loft.hide_viewport = True
    if args.only != "loft":
        glb_path = f"{args.out_dir}/assets/a3_cycles_scene.glb"
        bpy.ops.export_scene.gltf(filepath=glb_path, export_format="GLB", export_apply=True, use_visible=True)
        print(f"Exported {glb_path}")

    rdir = f"{args.out_dir}/renders"
    if args.only == "loft":
        col_boy_std.hide_render = True
        col_boy_loft.hide_render = False
        render_camera("Cam_12_KidsLoft", (1.34, 1.38, -0.45), (-0.30, 0.96, -0.82), 18.5, f"{rdir}/cycles_12_kids_loft.png")
        return
    master_only = args.only == "master"

    # 01. Cutaway 3D Overview (Ceiling hidden so every room & walkway is crystal clear!)
    col_ceil.hide_render = True
    render_camera("Cam_01_Overview", (2.60, 10.2, 7.20), (2.70, 0.30, 0.40), 28.0, f"{rdir}/cycles_01_overview.png")
    col_ceil.hide_render = False

    if not master_only:
        # 02. Entryway (210 cm East Shoe + Fortune Drawer Console + West Hidden Bath Door)
        render_camera("Cam_02_Entryway", (5.52, 1.48, 5.72), (5.68, 1.12, 3.65), 22.0, f"{rdir}/cycles_02_entryway.png")

        # 03. Living Room Front (Dead-Center TV, ㄇ字型 BESTÅ, No Coffee Table, North Desktop PC)
        render_camera("Cam_03_Living", (2.95, 1.48, 1.65), (5.85, 1.18, 1.38), 20.0, f"{rdir}/cycles_03_living_front.png")

        # 04. Living looking West to Island-Dining Combo, 91 cm Walkway & 98 cm Open Plaza
        render_camera("Cam_04_Island", (4.55, 1.56, 0.85), (1.85, 0.95, 1.95), 22.0, f"{rdir}/cycles_04_island_dining.png")

        # 05. Kitchen Counter, Fridge, METOD Appliance Tower, Acrylic Linear Pendant & Balcony
        render_camera("Cam_05_Kitchen", (3.50, 1.50, 2.25), (1.05, 1.25, 0.95), 22.0, f"{rdir}/cycles_05_kitchen_appliances.png")

    # 06. Master Bedroom FULL 150 cm PAX SLIDING DOORS CLOSED
    render_camera("Cam_06_MasterSlide", (3.78, 1.46, -2.95), (3.42, 1.14, -0.40), 19.0, f"{rdir}/cycles_06_master_sliding.png")

    # 07. Master Bedroom FULL 150 cm PAX HINGED DOORS OPEN (EXACT SAME CAMERA -> Pixel-aligned split comparison!)
    col_sliding.hide_render = True
    col_hinged.hide_render = False
    render_camera("Cam_07_MasterHinged", (3.78, 1.46, -2.95), (3.42, 1.14, -0.40), 19.0, f"{rdir}/cycles_07_master_hinged.png")
    col_sliding.hide_render = False
    col_hinged.hide_render = True

    # 11. Master Bedroom North-West Window-Side 65 cm Illuminated LED Vanity + Laptop Desk + Queen Bed
    render_camera("Cam_11_MasterVanity", (4.45, 1.45, -1.25), (3.12, 0.92, -3.45), 21.0, f"{rdir}/cycles_11_master_vanity.png")

    if not master_only:
        # 08. 5yo Girl's 10-Year Growth Room
        render_camera("Cam_08_Girl", (1.68, 1.48, -2.05), (0.65, 1.05, -3.45), 21.0, f"{rdir}/cycles_08_girl_room.png")

        # 09. 3yo Boy's Room (Zero-collision desk + bed + wardrobe)
        render_camera("Cam_09_Boy", (1.28, 1.52, -0.58), (0.12, 0.88, -0.95), 19.0, f"{rdir}/cycles_09_boy_room.png")

        # 10. Master Bath Vanity, Mirror & Shower
        render_camera("Cam_10_MasterBath", (5.22, 1.48, -0.35), (5.88, 1.05, -1.65), 18.0, f"{rdir}/cycles_10_bath_balcony.png")


if __name__ == "__main__":
    main()
