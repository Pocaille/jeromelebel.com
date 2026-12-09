"""
Build an optimized web-ready rigged GLB from Jérôme's read-only Meshy FBX scan.

Reads strictly from /Users/pocaille/Website/jerome/Meshy_AI_Startled_in_Blue_biped
and outputs /Users/pocaille/Website/Antigravity/public/assets/models/jerome-biped.glb.
"""

import os
import bpy

SRC_DIR = "/Users/pocaille/Website/jerome/Meshy_AI_Startled_in_Blue_biped"
CHAR_FBX = os.path.join(SRC_DIR, "Meshy_AI_Startled_in_Blue_biped_Character_output.fbx")
ANIM_FBX = os.path.join(SRC_DIR, "Meshy_AI_Startled_in_Blue_biped_Animation_Bass_Beats_withSkin.fbx")
OUT_GLB = "/Users/pocaille/Website/Antigravity/public/assets/models/jerome-biped.glb"


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def resize_images_for_web():
    targets = {
        "texture_0.png": (1024, 1024),
        "texture_0_normal.png": (1024, 1024),
        "texture_0_roughness.png": (512, 512),
        "texture_0_metallic.png": (512, 512),
    }
    for img in bpy.data.images:
        name_lower = img.name.lower()
        filepath_lower = (img.filepath or "").lower()
        for key, size in targets.items():
            if key in name_lower or key in filepath_lower:
                if img.size[0] > size[0] or img.size[1] > size[1]:
                    print(f"Resizing {img.name} from {img.size[0]}x{img.size[1]} to {size[0]}x{size[1]}")
                    img.scale(size[0], size[1])
                break


def strip_object_fcurves(action):
    """Remove any object-level FCurves (location/rotation/scale on Armature), leaving only pose.bones.*."""
    removed = 0
    # Blender 5.x Slotted Actions
    if hasattr(action, "layers"):
        for layer in action.layers:
            for strip in layer.strips:
                for cb in strip.channelbags:
                    for fc in list(cb.fcurves):
                        if not fc.data_path.startswith("pose.bones["):
                            cb.fcurves.remove(fc)
                            removed += 1
    # Legacy FCurves fallback
    legacy = getattr(action, "fcurves", None)
    if legacy is not None:
        for fc in list(legacy):
            if not fc.data_path.startswith("pose.bones["):
                legacy.remove(fc)
                removed += 1
    print(f"Stripped {removed} object-level FCurves from '{action.name}'")


def main():
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    reset_scene()

    # 1. Import clean T-pose character FBX
    bpy.ops.import_scene.fbx(filepath=CHAR_FBX)
    char_arm = None
    char_mesh = None
    for obj in bpy.data.objects:
        if obj.type == "ARMATURE":
            char_arm = obj
        elif obj.type == "MESH":
            char_mesh = obj

    if not char_arm or not char_mesh:
        raise RuntimeError("Missing armature or mesh in character FBX")

    print(f"Loaded character mesh '{char_mesh.name}' with {len(char_mesh.data.polygons)} polys")

    # Apply Decimate modifier BEFORE Armature so vertex weights stay intact
    bpy.context.view_layer.objects.active = char_mesh
    char_mesh.select_set(True)

    dec = char_mesh.modifiers.new(name="WebDecimate", type="DECIMATE")
    dec.decimate_type = "COLLAPSE"
    dec.ratio = 0.115
    dec.use_collapse_triangulate = True

    if len(char_mesh.modifiers) > 1:
        bpy.ops.object.modifier_move_to_index(modifier=dec.name, index=0)

    bpy.ops.object.modifier_apply(modifier=dec.name)
    tri_count = len(char_mesh.data.polygons)
    weighted_verts = sum(1 for v in char_mesh.data.vertices if len(v.groups) > 0)
    total_verts = len(char_mesh.data.vertices)
    print(f"After decimate: {total_verts} verts, {tri_count} faces, weighted={weighted_verts}/{total_verts}")

    if weighted_verts < total_verts * 0.99:
        raise RuntimeError(f"Weight loss detected after decimate: {weighted_verts}/{total_verts}")

    resize_images_for_web()

    # 2. Import Bass_Beats animation FBX into scene to grab its Action
    before_objs = set(bpy.data.objects)
    before_actions = set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=ANIM_FBX)
    new_objs = [o for o in bpy.data.objects if o not in before_objs]
    new_actions = [a for a in bpy.data.actions if a not in before_actions]

    anim_arm = next((o for o in new_objs if o.type == "ARMATURE"), None)
    bass_action = None
    if anim_arm and anim_arm.animation_data and anim_arm.animation_data.action:
        bass_action = anim_arm.animation_data.action
    elif new_actions:
        bass_action = new_actions[0]

    # Remove temporary imported objects first
    for obj in new_objs:
        bpy.data.objects.remove(obj, do_unlink=True)

    # Ensure clean Armature world transform = identity
    char_arm.location = (0.0, 0.0, 0.0)
    char_arm.rotation_mode = "XYZ"
    char_arm.rotation_euler = (0.0, 0.0, 0.0)
    char_arm.scale = (1.0, 1.0, 1.0)

    if bass_action:
        bass_action.name = "Bass_Beats"
        strip_object_fcurves(bass_action)

        # Remove any other stray actions so ONLY Bass_Beats exports
        for act in list(bpy.data.actions):
            if act != bass_action:
                bpy.data.actions.remove(act)

        if not char_arm.animation_data:
            char_arm.animation_data_create()
        track = char_arm.animation_data.nla_tracks.new()
        track.name = "Bass_Beats"
        start_f = int(bass_action.frame_range[0])
        strip = track.strips.new("Bass_Beats", start_f, bass_action)
        strip.action_frame_start = bass_action.frame_range[0]
        strip.action_frame_end = bass_action.frame_range[1]
        char_arm.animation_data.action = None
        print(f"Attached clean NLA action '{bass_action.name}' frames {bass_action.frame_range[:]}")
    else:
        print("Warning: no Bass_Beats action found")

    # Reset all pose bones to exact rest T-pose
    for pb in char_arm.pose.bones:
        pb.matrix_basis.identity()

    bpy.ops.object.select_all(action="DESELECT")
    char_arm.select_set(True)
    char_mesh.select_set(True)
    bpy.context.view_layer.objects.active = char_arm

    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_jpeg_quality=86,
        export_skins=True,
        export_all_influences=False,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_rest_position_armature=True,
    )

    size_bytes = os.path.getsize(OUT_GLB)
    print(f"Exported {OUT_GLB} ({size_bytes / 1024 / 1024:.2f} MB)")


if __name__ == "__main__":
    main()
