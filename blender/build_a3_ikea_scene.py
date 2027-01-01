"""
Blender Python Script: Pre-Sale Apartment A3 Interior Design (IKEA Taiwan)
==========================================================================
Generates the exact A3 floor plan geometry (in meters), IKEA Taiwan system
cabinets (Sliding Door vs. Hinged Swing Door variants), 18 numbered IKEA TW
PBR material/color sets, Cycles photorealistic lighting, and exports .glb
assets ready for Three.js / WebGL.

Usage (once Blender 3.6+ or 4.x is installed):
    blender --background --python blender/build_a3_ikea_scene.py -- --mode sliding --material 01 --export ./assets/a3_scene.glb
    blender --background --python blender/build_a3_ikea_scene.py -- --mode hinged  --material 05 --render ./renders/a3_hinged_05.png
"""

import sys
import math
import argparse

try:
    import bpy
    import bmesh
except ImportError:
    print("This script must be executed inside Blender: blender --background --python blender/build_a3_ikea_scene.py")
    sys.exit(0)


# Exact A3 Floor Plan Coordinates (Meters, 1 unit = 1m)
# Origin (0, 0) = intersection of Balcony right wall (X=0) and Living Room north wall (Y=0)
# Note: Blender uses Z-up, Y-north; Three.js uses Y-up, -Z-north.
CEILING_HEIGHT = 2.85
WALL_THICKNESS = 0.12

IKEA_MATERIALS = {
    "01": {"name": "HASVIK 白色", "color": (0.94, 0.94, 0.93, 1.0), "roughness": 0.42, "metallic": 0.0, "coat": 0.05},
    "02": {"name": "HASVIK 染白橡木紋", "color": (0.82, 0.75, 0.65, 1.0), "roughness": 0.48, "metallic": 0.0, "coat": 0.05},
    "03": {"name": "HASVIK 灰米色", "color": (0.76, 0.73, 0.68, 1.0), "roughness": 0.45, "metallic": 0.0, "coat": 0.05},
    "04": {"name": "HASVIK 深灰色", "color": (0.24, 0.25, 0.27, 1.0), "roughness": 0.44, "metallic": 0.0, "coat": 0.05},
    "05": {"name": "MEHAMN 染白橡木紋", "color": (0.81, 0.74, 0.63, 1.0), "roughness": 0.46, "metallic": 0.0, "coat": 0.05},
    "06": {"name": "MEHAMN 白色", "color": (0.95, 0.95, 0.94, 1.0), "roughness": 0.40, "metallic": 0.0, "coat": 0.08},
    "07": {"name": "MEHAMN 深棕色橡木紋", "color": (0.30, 0.22, 0.16, 1.0), "roughness": 0.46, "metallic": 0.0, "coat": 0.08},
    "08": {"name": "MEHAMN 天然橡木紋", "color": (0.68, 0.54, 0.37, 1.0), "roughness": 0.46, "metallic": 0.0, "coat": 0.08},
    "09": {"name": "MEHAMN 胡桃木紋", "color": (0.38, 0.25, 0.17, 1.0), "roughness": 0.42, "metallic": 0.0, "coat": 0.12},
    "10": {"name": "MEHAMN 深藍色", "color": (0.16, 0.24, 0.35, 1.0), "roughness": 0.42, "metallic": 0.0, "coat": 0.08},
    "11": {"name": "HOKKSUND 高光淺米色", "color": (0.87, 0.84, 0.78, 1.0), "roughness": 0.08, "metallic": 0.0, "coat": 0.95},
    "12": {"name": "HOKKSUND 高光淺灰色", "color": (0.76, 0.78, 0.79, 1.0), "roughness": 0.08, "metallic": 0.0, "coat": 0.95},
    "13": {"name": "AULI 全鏡面玻璃", "color": (0.92, 0.94, 0.95, 1.0), "roughness": 0.02, "metallic": 0.98, "coat": 1.0},
    "14": {"name": "FÄRVIK 白色烤漆玻璃", "color": (0.96, 0.97, 0.97, 1.0), "roughness": 0.05, "metallic": 0.05, "coat": 1.0},
    "15": {"name": "SVARTISDAL 白色紙紋", "color": (0.93, 0.92, 0.89, 1.0), "roughness": 0.65, "metallic": 0.0, "coat": 0.0},
    "16": {"name": "NYKIRKE 霧面格狀玻璃", "color": (0.88, 0.91, 0.92, 1.0), "roughness": 0.22, "metallic": 0.05, "coat": 0.8},
    "17": {"name": "HEDEVIKEN 橡木實木貼皮", "color": (0.64, 0.50, 0.34, 1.0), "roughness": 0.52, "metallic": 0.0, "coat": 0.10},
    "18": {"name": "SMÅSTAD 淺綠色門板", "color": (0.70, 0.80, 0.72, 1.0), "roughness": 0.44, "metallic": 0.0, "coat": 0.05},
}


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_material(name, rgba, roughness=0.45, metallic=0.0, coat=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    elif "Clearcoat" in bsdf.inputs:
        bsdf.inputs["Clearcoat"].default_value = coat
    return mat


def add_box(name, x, y, z, sx, sy, sz, mat):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, y, z))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (sx, sy, sz)
    if mat:
        obj.data.materials.append(mat)
    return obj


def build_a3_architecture():
    wall_mat = make_pbr_material("Wall_Plaster", (0.93, 0.91, 0.88, 1.0), roughness=0.78)
    floor_mat = make_pbr_material("Floor_Oak", (0.74, 0.61, 0.45, 1.0), roughness=0.38)

    # Main floor slab covering A3 footprint
    add_box("Floor_LivingDining", 3.13, -1.45, -0.05, 6.265, 2.90, 0.10, floor_mat)
    add_box("Floor_Entryway", 5.60, -4.49, -0.05, 1.325, 3.175, 0.10, floor_mat)
    add_box("Floor_MasterBed", 3.715, 1.96, -0.05, 2.25, 3.675, 0.10, floor_mat)
    add_box("Floor_MasterBath", 5.627, 1.53, -0.05, 1.275, 2.825, 0.10, floor_mat)
    add_box("Floor_Bed2_Girl", 0.85, 2.95, -0.05, 3.175, 2.225, 0.10, floor_mat)
    add_box("Floor_Bed3_Boy", 0.377, 0.72, -0.05, 2.225, 2.00, 0.10, floor_mat)
    add_box("Floor_Balcony", -0.887, -1.675, -0.07, 1.775, 2.45, 0.10, floor_mat)
    add_box("Floor_GuestBath", 3.67, -3.765, -0.06, 2.30, 1.49, 0.10, floor_mat)

    # Key perimeter walls (Blender Y = -Three.js Z)
    h = CEILING_HEIGHT
    t = WALL_THICKNESS
    add_box("Wall_Right_Ext", 6.265 + t / 2, -1.14, h / 2, t, 9.87, h, wall_mat)
    add_box("Wall_North_Master", 4.43, 3.795 + t / 2, h / 2, 3.80, t, h, wall_mat)
    add_box("Wall_North_Bed2", 0.85, 4.065 + t / 2, h / 2, 3.25, t, h, wall_mat)
    add_box("Wall_South_Kitchen", 1.26, -2.90 - t / 2, h / 2, 2.52, t, h, wall_mat)
    add_box("Wall_South_Entry", 5.60, -6.075 - t / 2, h / 2, 1.45, t, h, wall_mat)


def build_system_wardrobe(name, x, y, width, depth, height, rot_z, mode, door_mat, frame_mat):
    """Builds an IKEA PAX system wardrobe in either 'sliding' or 'hinged' (推開門) mode."""
    # Carcass: left, right, top, bottom, back panels
    thick = 0.02
    add_box(f"{name}_Back", x, y, height / 2, width, thick, height, frame_mat)
    add_box(f"{name}_Left", x - width / 2 + thick / 2, y - depth / 2, height / 2, thick, depth, height, frame_mat)
    add_box(f"{name}_Right", x + width / 2 - thick / 2, y - depth / 2, height / 2, thick, depth, height, frame_mat)
    add_box(f"{name}_Top", x, y - depth / 2, height - thick / 2, width, depth, thick, frame_mat)
    add_box(f"{name}_Bottom", x, y - depth / 2, 0.06, width, depth, thick, frame_mat)

    # Interior KOMPLEMENT shelves
    for z_shelf in (0.55, 1.05, 1.85):
        add_box(f"{name}_Shelf_{z_shelf:.2f}", x, y - depth / 2 + 0.02, z_shelf, width - 0.04, depth - 0.06, 0.02, frame_mat)

    # Doors: Sliding (overlapping tracks) vs. Hinged (flush swing doors)
    if mode == "sliding":
        pw = width / 2 + 0.02
        add_box(f"{name}_SlideDoor_L", x - width / 4, y - depth - 0.015, height / 2, pw, 0.022, height - 0.04, door_mat)
        add_box(f"{name}_SlideDoor_R", x + width / 4, y - depth - 0.042, height / 2, pw, 0.022, height - 0.04, door_mat)
    else:
        num_doors = max(2, round(width / 0.50))
        dw = (width - 0.006 * num_doors) / num_doors
        for i in range(num_doors):
            dx = x - width / 2 + (i + 0.5) * (width / num_doors)
            add_box(f"{name}_HingedDoor_{i+1}", dx, y - depth - 0.012, height / 2, dw, 0.02, height - 0.02, door_mat)


def setup_cycles_lighting():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 128
    scene.view_settings.view_transform = "AgX"

    # Sun + soft interior area lights
    bpy.ops.object.light_add(type="SUN", location=(2, 2, 6))
    sun = bpy.context.active_object
    sun.data.energy = 3.5
    sun.rotation_euler = (math.radians(48), math.radians(15), math.radians(32))

    bpy.ops.object.light_add(type="AREA", location=(3.1, -1.4, 2.75))
    area = bpy.context.active_object
    area.data.energy = 180
    area.data.size = 2.4

    bpy.ops.object.camera_add(location=(3.1, -6.5, 8.2), rotation=(math.radians(36), 0, 0))
    scene.camera = bpy.context.active_object


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["sliding", "hinged"], default="sliding")
    parser.add_argument("--material", default="01")
    parser.add_argument("--export", default="")
    parser.add_argument("--render", default="")
    args = parser.parse_args(argv)

    clear_scene()
    build_a3_architecture()

    spec = IKEA_MATERIALS.get(args.material, IKEA_MATERIALS["01"])
    door_mat = make_pbr_material(f"IKEA_{args.material}_{spec['name']}", spec["color"], spec["roughness"], spec["metallic"], spec["coat"])
    frame_mat = make_pbr_material("PAX_Carcass_White", (0.94, 0.94, 0.92, 1.0), roughness=0.45)

    # Master Bedroom PAX 200cm, Girl's Room PAX 150cm, Boy's Room PAX 100cm
    build_system_wardrobe("Master_PAX", 3.70, 3.72, 2.00, 0.60, 2.36, 0, args.mode, door_mat, frame_mat)
    build_system_wardrobe("Girl_PAX", 0.90, 4.00, 1.50, 0.58, 2.36, 0, args.mode, door_mat, frame_mat)
    build_system_wardrobe("Boy_PAX", 0.35, 1.66, 1.00, 0.58, 2.01, 0, args.mode, door_mat, frame_mat)

    setup_cycles_lighting()

    if args.export:
        bpy.ops.export_scene.gltf(filepath=args.export, export_format="GLB")
        print(f"Exported GLB to {args.export}")
    if args.render:
        bpy.context.scene.render.filepath = args.render
        bpy.ops.render.render(write_still=True)
        print(f"Rendered Cycles image to {args.render}")


if __name__ == "__main__":
    main()
