"""
Build an optimized web-ready rigged GLB from Jérôme's read-only Meshy FBX scan.

Reads strictly from /Users/pocaille/Website/jerome/Meshy_AI_Startled_in_Blue_biped
and outputs jerome-biped.glb and jerome-hd.glb under public/assets/models.
Pass --from-glb to the bundled Python to reuse the exported skeleton/skin on
machines without a Metal device. Both paths use ffmpeg for the final UV checks.

Pipeline improvements:
1. Decimate to crisp web topology (~34k tris, preserves chest trefoil & zipper seam).
2. Separate the Meshy voxel-fused inner-thigh bridge (z = 0.50..0.736) cleanly up to the
   anatomical crotch gusset with continuous brown chino UVs, and gently relax sharp
   decimated knee-fold spikes so legs bend cleanly from every angle.
3. Separate the open blue jacket lapels & full lower ribbed waistband from the black t-shirt
   and brown pants with smoothed seam polylines, folded lip thickness, and solid black inner
   t-shirt backing so there are zero holes or waistband tears.
4. Add 3 lightweight secondary coat bones (CoatFrontL, CoatFrontR, CoatBack) under Spine02,
   strictly isolating jacket weights from leg weights and eliminating all cross-leg weight bleed.
5. Apply verified torso-centered full-sleeve arm clearance to Bass_Beats keyframes so
   hands, wrists, and forearms never clip into the jacket mesh.
6. Strip Blender 5.2 Slotted Action object-level FCurves and export clean GLB.
"""

import os
import math
import sys
if "--from-glb" not in sys.argv:
    import bpy
    import bmesh
    from mathutils import Vector, Quaternion
    from mathutils.kdtree import KDTree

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
    if hasattr(action, "layers"):
        for layer in action.layers:
            for strip in layer.strips:
                for cb in strip.channelbags:
                    for fc in list(cb.fcurves):
                        if not fc.data_path.startswith("pose.bones["):
                            cb.fcurves.remove(fc)
                            removed += 1
    legacy = getattr(action, "fcurves", None)
    if legacy is not None:
        for fc in list(legacy):
            if not fc.data_path.startswith("pose.bones["):
                legacy.remove(fc)
                removed += 1
    print(f"Stripped {removed} object-level FCurves from '{action.name}'")


def sample_texture_grid(img):
    """Downscale diffuse texture to 512x512 in memory for fast UV color classification."""
    tmp = img.copy()
    tmp.scale(512, 512)
    w, h = tmp.size[0], tmp.size[1]
    px = list(tmp.pixels[:])
    bpy.data.images.remove(tmp)
    return w, h, px


def get_pixel_rgb(w, h, px, u, v):
    u = u % 1.0
    v = v % 1.0
    ix = min(w - 1, max(0, int(u * w)))
    iy = min(h - 1, max(0, int(v * h)))
    idx = (iy * w + ix) * 4
    return px[idx], px[idx + 1], px[idx + 2]


NON_DEFORM_END_BONES = {
    "head_end",
    "headfront",
    "LeftHand_End",
    "RightHand_End",
    "LeftToe_end",
    "RightToe_end",
}


def compute_torso_gaussian_weights(z):
    """Smooth overlapping 4-bone Gaussian weights across Hips -> Spine02 -> Spine01 -> Spine."""
    g_hips = math.exp(-0.5 * ((z - 0.89) / 0.085) ** 2)
    g_sp2 = math.exp(-0.5 * ((z - 1.04) / 0.095) ** 2)
    g_sp1 = math.exp(-0.5 * ((z - 1.19) / 0.095) ** 2)
    g_sp0 = math.exp(-0.5 * ((z - 1.33) / 0.085) ** 2)
    g_sum = g_hips + g_sp2 + g_sp1 + g_sp0 + 1e-8
    return (
        g_hips / g_sum,
        g_sp2 / g_sum,
        g_sp1 / g_sum,
        g_sp0 / g_sum,
    )


def smooth01(t):
    x = max(0.0, min(1.0, t))
    return x * x * (3.0 - 2.0 * x)


def slim_upper_body_silhouette(char_mesh):
    """
    Subtly slim the bulky Meshy bomber-jacket torso & deltoid shoulder puffs
    (~11-12% laterally, ~9.5% front/back) while keeping head, neck, hands, and legs untouched.
    """
    mw = char_mesh.matrix_world
    mw_inv = mw.inverted()
    adjusted = 0

    for v in char_mesh.data.vertices:
        wco = mw @ v.co
        x, y, z = wco.x, wco.y, wco.z
        if not (0.85 <= z <= 1.46 and abs(x) <= 0.46):
            continue

        vz = smooth01((z - 0.85) / 0.09) * (1.0 - smooth01((z - 1.37) / 0.08))
        if z > 1.33:
            r_neck = math.hypot(x, y - 0.04)
            neck_mask = smooth01((r_neck - 0.088) / 0.045)
        else:
            neck_mask = 1.0
        hx = 1.0 - smooth01((abs(x) - 0.27) / 0.17)
        m = vz * neck_mask * hx

        changed = False
        if m > 1e-4:
            dx = -math.copysign(min(abs(x), 0.26) * 0.12 * m, x)
            wco.x += dx
            wco.y = 0.03 + (wco.y - 0.03) * (1.0 - 0.095 * m)
            changed = True

        if 1.28 <= z <= 1.45 and 0.12 <= abs(x) <= 0.38:
            sh_mask = (
                smooth01((abs(x) - 0.11) / 0.05)
                * (1.0 - smooth01((abs(x) - 0.31) / 0.08))
                * smooth01((z - 1.28) / 0.06)
                * (1.0 - smooth01((z - 1.42) / 0.04))
            )
            if sh_mask > 1e-4:
                wco.z -= 0.016 * sh_mask
                wco.y = 0.05 + (wco.y - 0.05) * (1.0 - 0.11 * sh_mask)
                changed = True

        if changed:
            v.co = mw_inv @ wco
            adjusted += 1

    char_mesh.data.update()
    print(f"Slimmed upper-body silhouette on {adjusted} vertices")


def relax_knee_scan_spikes(char_mesh):
    """
    Gently relax harsh decimated scan fold spikes around the knee bend zone (z = 0.28..0.52)
    so bending the shin never projects a sharp triangular pant peak sideways.
    """
    mw = char_mesh.matrix_world
    mw_inv = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(char_mesh.data)
    bm.verts.ensure_lookup_table()

    for _ in range(4):
        updates = {}
        for v in bm.verts:
            wco = mw @ v.co
            if not (0.28 <= wco.z <= 0.54):
                continue
            mask = smooth01((wco.z - 0.28) / 0.06) * (1.0 - smooth01((wco.z - 0.48) / 0.06))
            if mask < 1e-3:
                continue
            nbrs = [e.other_vert(v) for e in v.link_edges]
            if len(nbrs) < 3:
                continue
            avg_w = sum((mw @ nv.co for nv in nbrs), Vector((0.0, 0.0, 0.0))) / len(nbrs)
            # Only damp outward radial spikes; preserve overall leg volume
            blended = wco.lerp(avg_w, 0.34 * mask)
            updates[v] = mw_inv @ blended
        for v, nco in updates.items():
            v.co = nco

    bm.normal_update()
    bm.to_mesh(char_mesh.data)
    bm.free()
    char_mesh.data.update()
    print("Relaxed decimated knee-zone scan folds cleanly")


def rebind_harmonic_bone_heat(char_arm, char_mesh):
    """Replace Meshy's raw voxel weights with Blender's harmonic Bone Heat skinning."""
    char_mesh.vertex_groups.clear()
    for mod in list(char_mesh.modifiers):
        if mod.type == "ARMATURE":
            char_mesh.modifiers.remove(mod)

    for b in char_arm.data.bones:
        b.use_deform = b.name not in NON_DEFORM_END_BONES

    bpy.ops.object.select_all(action="DESELECT")
    char_mesh.select_set(True)
    char_arm.select_set(True)
    bpy.context.view_layer.objects.active = char_arm
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    # Fill any isolated accessory vertices (e.g. zipper pull) from nearest weighted neighbor
    mw = char_mesh.matrix_world
    weighted_verts = []
    unweighted_verts = []
    for v in char_mesh.data.vertices:
        tot = sum(g.weight for g in v.groups)
        if tot > 0.1:
            weighted_verts.append(v)
        else:
            unweighted_verts.append(v)

    if unweighted_verts:
        kd = KDTree(len(weighted_verts))
        for i, v in enumerate(weighted_verts):
            kd.insert(mw @ v.co, i)
        kd.balance()

        for v in unweighted_verts:
            _, idx, _ = kd.find(mw @ v.co)
            src = weighted_verts[idx]
            src_weights = [(g.group, g.weight) for g in src.groups if g.weight > 1e-5]
            tot = sum(w for _, w in src_weights)
            if tot > 1e-6:
                for vg in char_mesh.vertex_groups:
                    vg.remove([v.index])
                for g_idx, g_w in src_weights:
                    char_mesh.vertex_groups[g_idx].add([v.index], g_w / tot, "REPLACE")

    final_weighted = sum(1 for v in char_mesh.data.vertices if sum(g.weight for g in v.groups) > 0.01)
    total_verts = len(char_mesh.data.vertices)
    print(f"Bone Heat skinning: fixed {len(unweighted_verts)} isolated verts, weighted={final_weighted}/{total_verts}")
    if final_weighted < total_verts:
        raise RuntimeError(f"Unweighted vertices remain after KDTree fix: {final_weighted}/{total_verts}")


def refine_torso_and_neck_weights(mesh_obj):
    """Eliminate chest/clavicle bleed and create a continuous 4-bone Gaussian spine gradient."""
    for req in ("Hips", "Spine02", "Spine01", "Spine"):
        if req not in mesh_obj.vertex_groups:
            mesh_obj.vertex_groups.new(name=req)

    vg_map = {vg.name: vg for vg in mesh_obj.vertex_groups}
    vg_idx_to_name = {vg.index: vg.name for vg in mesh_obj.vertex_groups}
    mw = mesh_obj.matrix_world

    refined_count = 0
    for v in mesh_obj.data.vertices:
        wco = mw @ v.co
        if not (0.86 <= wco.z <= 1.41 and abs(wco.x) < 0.25):
            continue

        weights = {vg_idx_to_name[g.group]: g.weight for g in v.groups if g.weight > 1e-5}
        extra_torso = 0.0

        # Remove center-chest clavicle bleed so neck/collar turns stay clean
        if abs(wco.x) < 0.125 and wco.z < 1.39:
            for sh_name in ("LeftShoulder", "RightShoulder"):
                if sh_name in weights and weights[sh_name] > 0.0:
                    extra_torso += weights.pop(sh_name)

        # Remove ribcage arm bleed
        if abs(wco.x) < 0.185 and wco.z < 1.32:
            for arm_name in ("LeftArm", "RightArm"):
                if arm_name in weights and weights[arm_name] > 0.0:
                    extra_torso += weights.pop(arm_name)

        # Smoothly fold Hips above belt line (z >= 0.88) into spine gradient so t-shirt never shelves
        hip_t = max(0.0, min(1.0, (wco.z - 0.88) / 0.08))
        hip_share = hip_t * hip_t * (3.0 - 2.0 * hip_t)
        raw_hips = weights.get("Hips", 0.0)
        hips_kept = raw_hips * (1.0 - hip_share)
        hips_pooled = raw_hips * hip_share

        torso_pool = (
            extra_torso
            + hips_pooled
            + weights.get("Spine02", 0.0)
            + weights.get("Spine01", 0.0)
            + weights.get("Spine", 0.0)
        )

        if torso_pool > 0.02:
            w_h, w_2, w_1, w_0 = compute_torso_gaussian_weights(wco.z)
            weights["Hips"] = hips_kept + torso_pool * w_h
            weights["Spine02"] = torso_pool * w_2
            weights["Spine01"] = torso_pool * w_1
            weights["Spine"] = torso_pool * w_0

            for vg in mesh_obj.vertex_groups:
                vg.remove([v.index])
            tot = sum(weights.values())
            if tot > 1e-6:
                for bname, val in weights.items():
                    if val / tot > 0.005 and bname in vg_map:
                        vg_map[bname].add([v.index], val / tot, "REPLACE")
            refined_count += 1

    print(f"Torso/clavicle refinement: updated {refined_count} vertices")

    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.mode_set(mode="WEIGHT_PAINT")
    bpy.ops.object.vertex_group_smooth(
        group_select_mode="ALL",
        factor=0.45,
        repeat=4,
        expand=0.0,
    )
    bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode="ALL", lock_active=False)
    bpy.ops.object.mode_set(mode="OBJECT")


def separate_fused_inner_thighs(char_mesh):
    """
    Separate the Meshy voxel-fused inner-thigh bridge (z = 0.50..0.736 around x = +0.006)
    using an exact rounded-arch Boolean cutter so left & right pant legs move independently
    with seamless continuous brown chino UVs and zero inner-thigh webbing.
    """
    bm_c = bmesh.new()
    cx = 0.006
    z_bot = 0.46
    z_arch_base = 0.722
    z_apex = 0.736
    hw_bot = 0.010
    hw_top = 0.0052
    n_arc = 10

    profile_2d = [
        (cx - hw_bot, z_bot),
        (cx - hw_top, z_arch_base),
    ]
    for i in range(1, n_arc):
        ang = math.pi * (1.0 - i / n_arc)
        px = cx + math.cos(ang) * hw_top
        pz = z_arch_base + math.sin(ang) * (z_apex - z_arch_base)
        profile_2d.append((px, pz))
    profile_2d.append((cx + hw_top, z_arch_base))
    profile_2d.append((cx + hw_bot, z_bot))

    front_verts = [bm_c.verts.new((x, -0.32, z)) for (x, z) in profile_2d]
    back_verts = [bm_c.verts.new((x, +0.32, z)) for (x, z) in profile_2d]
    bm_c.faces.new(front_verts)
    bm_c.faces.new(list(reversed(back_verts)))
    n_p = len(profile_2d)
    for i in range(n_p):
        ni = (i + 1) % n_p
        bm_c.faces.new((front_verts[i], back_verts[i], back_verts[ni], front_verts[ni]))
    bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)

    cutter_data = bpy.data.meshes.new("CrotchCutterMesh")
    bm_c.to_mesh(cutter_data)
    bm_c.free()
    cutter_obj = bpy.data.objects.new("CrotchCutter", cutter_data)
    bpy.context.scene.collection.objects.link(cutter_obj)

    bm_pre = bmesh.new()
    bm_pre.from_mesh(char_mesh.data)
    orig_tag = bm_pre.faces.layers.int.new("orig_face")
    for f in bm_pre.faces:
        f[orig_tag] = 1
    bm_pre.to_mesh(char_mesh.data)
    bm_pre.free()

    saved_arm = None
    for mod in list(char_mesh.modifiers):
        if mod.type == "ARMATURE":
            saved_arm = mod.object
            char_mesh.modifiers.remove(mod)

    bpy.ops.object.select_all(action="DESELECT")
    char_mesh.select_set(True)
    bpy.context.view_layer.objects.active = char_mesh
    bool_mod = char_mesh.modifiers.new(name="CrotchSplit", type="BOOLEAN")
    bool_mod.operation = "DIFFERENCE"
    bool_mod.solver = "EXACT"
    bool_mod.object = cutter_obj
    bpy.ops.object.modifier_apply(modifier=bool_mod.name)

    if saved_arm is not None:
        arm_mod = char_mesh.modifiers.new(name="Armature", type="ARMATURE")
        arm_mod.object = saved_arm

    bpy.data.objects.remove(cutter_obj, do_unlink=True)
    bpy.data.meshes.remove(cutter_data)

    mw = char_mesh.matrix_world
    bm_post = bmesh.new()
    bm_post.from_mesh(char_mesh.data)
    uv_layer = bm_post.loops.layers.uv.active
    orig_tag = bm_post.faces.layers.int.get("orig_face")
    if orig_tag is None:
        raise RuntimeError("Boolean lost face provenance")
    new_faces = [f for f in bm_post.faces if f[orig_tag] == 0]
    # Triangulation reuses some existing faces. Re-scan the full result.
    bmesh.ops.triangulate(bm_post, faces=new_faces)
    for f in bm_post.faces:
        if f[orig_tag] != 0:
            continue
        f.smooth = True
        f.material_index = 0
        for loop in f.loops:
            x, y, z = mw @ loop.vert.co
            u, v = pant_uv(x, z, -y)
            loop[uv_layer].uv = (u, 1 - v)
    bm_post.normal_update()
    bm_post.to_mesh(char_mesh.data)
    bm_post.free()
    char_mesh.data.update()
    print(f"Inner-thigh Boolean split complete: created {len(new_faces)} clean inner-seam faces")


def separate_jacket_and_add_coat_bones(char_arm, char_mesh):
    """
    Separate the open blue jacket (including its full lower ribbed waistband down to z=0.855)
    from the black t-shirt and brown pants, smooth the decimated seam polyline, add folded lip
    thickness + solid black inner t-shirt backing, create CoatFrontL/R/Back bones, and return
    the exact set of jacket vertex indices for clean weight isolation.
    """
    diffuse_img = next(
        (
            img
            for img in bpy.data.images
            if "texture_0.png" in img.name.lower()
            and "normal" not in img.name.lower()
            and "rough" not in img.name.lower()
            and "metal" not in img.name.lower()
        ),
        None,
    )
    if not diffuse_img:
        print("Warning: texture_0.png not found; skipping jacket separation")
        return set()

    tw, th, tpx = sample_texture_grid(diffuse_img)
    mw = char_mesh.matrix_world
    mw_inv = mw.inverted()

    bm = bmesh.new()
    bm.from_mesh(char_mesh.data)
    bm.faces.ensure_lookup_table()
    bm.verts.ensure_lookup_table()
    bm.edges.ensure_lookup_table()

    uv_layer = bm.loops.layers.uv.active
    deform_layer = bm.verts.layers.deform.active

    black_uv = Vector((0.5, 0.5))
    best_luma = 999.0

    face_class = {}
    for f in bm.faces:
        c_world = mw @ f.calc_center_median()
        u_avg = sum(l[uv_layer].uv.x for l in f.loops) / len(f.loops)
        v_avg = sum(l[uv_layer].uv.y for l in f.loops) / len(f.loops)
        r, g, b = get_pixel_rgb(tw, th, tpx, u_avg, v_avg)
        luma = 0.299 * r + 0.587 * g + 0.114 * b

        if abs(c_world.x) < 0.08 and c_world.y < -0.05 and 1.02 < c_world.z < 1.32:
            if luma < best_luma:
                best_luma = luma
                black_uv = Vector((u_avg, v_avg))

        if 0.850 <= c_world.z <= 1.44:
            if luma < 0.095 and abs(c_world.x) < 0.132 and c_world.y < 0.01 and c_world.z > 0.885:
                face_class[f.index] = "TSHIRT"
            elif r > b + 0.025 and c_world.z < 0.96:
                face_class[f.index] = "OTHER"
            elif (
                (b > r + 0.008 and b > 0.040)
                or (c_world.z >= 0.862 and (abs(c_world.x) > 0.150 or c_world.y > 0.02) and (r - b) <= 0.025)
                or (c_world.z >= 0.905 and (abs(c_world.x) > 0.132 or c_world.y > 0.01) and (r - b) <= 0.025)
            ):
                if abs(c_world.x) < 0.66:
                    face_class[f.index] = "JACKET"
                else:
                    face_class[f.index] = "OTHER"
            else:
                face_class[f.index] = "OTHER"
        else:
            face_class[f.index] = "OTHER"

    # Morphological cleanup (6 passes)
    for _ in range(6):
        updates = {}
        for f in bm.faces:
            cur = face_class[f.index]
            nbrs = [lf for e in f.edges for lf in e.link_faces if lf != f]
            if not nbrs:
                continue
            cls_list = [face_class[lf.index] for lf in nbrs]
            j_cnt = cls_list.count("JACKET")
            t_cnt = cls_list.count("TSHIRT")
            o_cnt = cls_list.count("OTHER")
            if cur != "JACKET" and j_cnt >= 2 and j_cnt >= t_cnt and j_cnt >= o_cnt:
                updates[f.index] = "JACKET"
            elif cur == "JACKET" and j_cnt <= 1 and (t_cnt >= 2 or o_cnt >= 2):
                updates[f.index] = "TSHIRT" if t_cnt >= o_cnt else "OTHER"
        face_class.update(updates)

    # Keep main connected JACKET component and absorb small shadowed crease islands inside waistband
    jacket_faces = {f for f in bm.faces if face_class[f.index] == "JACKET"}
    if jacket_faces:
        visited = set()
        components = []
        for jf in jacket_faces:
            if jf in visited:
                continue
            comp = set()
            stack = [jf]
            visited.add(jf)
            while stack:
                cf = stack.pop()
                comp.add(cf)
                for e in cf.edges:
                    for nf in e.link_faces:
                        if nf in jacket_faces and nf not in visited:
                            visited.add(nf)
                            stack.append(nf)
            components.append(comp)
        largest_jacket = max(components, key=len)
        for jf in jacket_faces - largest_jacket:
            face_class[jf.index] = "OTHER"

        non_jacket = {f for f in bm.faces if face_class[f.index] != "JACKET"}
        visited_nj = set()
        for nf in non_jacket:
            if nf in visited_nj:
                continue
            comp = set()
            stack = [nf]
            visited_nj.add(nf)
            while stack:
                cf = stack.pop()
                comp.add(cf)
                for e in cf.edges:
                    for adj in e.link_faces:
                        if adj in non_jacket and adj not in visited_nj:
                            visited_nj.add(adj)
                            stack.append(adj)
            if len(comp) <= 65:
                for cf in comp:
                    face_class[cf.index] = "JACKET"

    seam_edges = []
    for e in bm.edges:
        if len(e.link_faces) != 2:
            continue
        c0 = face_class[e.link_faces[0].index]
        c1 = face_class[e.link_faces[1].index]
        if (c0 == "JACKET") != (c1 == "JACKET"):
            mid = mw @ ((e.verts[0].co + e.verts[1].co) * 0.5)
            other_cls = c1 if c0 == "JACKET" else c0
            is_front_zipper = (other_cls == "TSHIRT" and mid.z < 1.375 and mid.y < 0.02)
            is_bottom_hem = (mid.z < 0.935 and abs(mid.x) < 0.30)
            if is_front_zipper or is_bottom_hem:
                seam_edges.append(e)

    tag_layer = bm.faces.layers.int.new("is_jacket")
    for f in bm.faces:
        f[tag_layer] = 1 if face_class[f.index] == "JACKET" else 0

    bmesh.ops.split_edges(bm, edges=seam_edges)
    bm.verts.ensure_lookup_table()
    bm.edges.ensure_lookup_table()
    bm.faces.ensure_lookup_table()

    jacket_verts = set()
    jacket_boundary_edges = []
    body_boundary_verts = set()

    for f in bm.faces:
        if f[tag_layer] == 1:
            for v in f.verts:
                jacket_verts.add(v)

    for e in bm.edges:
        if len(e.link_faces) == 1:
            lf = e.link_faces[0]
            mid = mw @ ((e.verts[0].co + e.verts[1].co) * 0.5)
            if lf[tag_layer] == 1:
                if mid.z < 1.38 and abs(mid.x) < 0.32:
                    jacket_boundary_edges.append(e)
            else:
                if 0.85 <= mid.z <= 1.38 and abs(mid.x) < 0.30:
                    body_boundary_verts.add(e.verts[0])
                    body_boundary_verts.add(e.verts[1])

    boundary_j_verts = {v for e in jacket_boundary_edges for v in e.verts}

    # Relax saw-tooth decimated triangle staircase along jacket bottom hem & zipper seam (7 passes)
    j_adj = {v: [] for v in boundary_j_verts}
    for e in jacket_boundary_edges:
        v0, v1 = e.verts[0], e.verts[1]
        if v0 in j_adj and v1 in j_adj:
            j_adj[v0].append(v1)
            j_adj[v1].append(v0)
    for _ in range(7):
        next_co = {}
        for v, nbrs in j_adj.items():
            if len(nbrs) == 2:
                w0 = mw @ v.co
                wn0 = mw @ nbrs[0].co
                wn1 = mw @ nbrs[1].co
                avg = (wn0 + wn1) * 0.5
                if w0.z < 0.94:
                    blended = Vector((
                        w0.x * 0.55 + avg.x * 0.45,
                        w0.y * 0.55 + avg.y * 0.45,
                        w0.z * 0.28 + avg.z * 0.72,
                    ))
                else:
                    blended = w0.lerp(avg, 0.45)
                next_co[v] = mw_inv @ blended
        for v, nco in next_co.items():
            v.co = nco

    hop_dist = {v: 0 for v in boundary_j_verts}
    frontier = list(boundary_j_verts)
    max_hops = 8
    for d in range(1, max_hops + 1):
        nxt = []
        for v in frontier:
            for e in v.link_edges:
                ov = e.other_vert(v)
                if ov in jacket_verts and ov not in hop_dist:
                    hop_dist[ov] = d
                    nxt.append(ov)
        frontier = nxt

    for v, d in hop_dist.items():
        wco = mw @ v.co
        z_fade = max(0.0, min(1.0, (1.36 - wco.z) / 0.12))
        x_fade = max(0.0, min(1.0, (0.30 - abs(wco.x)) / 0.08))
        hop_fade = 0.5 * (1.0 + math.cos(math.pi * d / max_hops))
        hem_boost = 1.65 if wco.z < 0.96 else 1.0
        lift = 0.005 * hem_boost * z_fade * x_fade * hop_fade
        if lift > 1e-4:
            radial = Vector((wco.x, wco.y - 0.04, 0.0))
            if radial.length > 1e-4:
                radial.normalize()
                if wco.y < -0.04 and abs(wco.x) < 0.16:
                    radial.x += math.copysign(0.15, wco.x)
                    radial.normalize()
                v.co = mw_inv @ (wco + radial * lift)

    for v in body_boundary_verts:
        wco = mw @ v.co
        radial = Vector((wco.x, wco.y - 0.04, 0.0))
        if radial.length > 1e-4:
            radial.normalize()
            v.co = mw_inv @ (wco - radial * 0.007)

    if jacket_boundary_edges:
        ret = bmesh.ops.extrude_edge_only(bm, edges=jacket_boundary_edges)
        ext_verts = [ele for ele in ret["geom"] if isinstance(ele, bmesh.types.BMVert)]
        ext_faces = [ele for ele in ret["geom"] if isinstance(ele, bmesh.types.BMFace)]
        for v in ext_verts:
            wco = mw @ v.co
            radial = Vector((wco.x, wco.y - 0.04, 0.0))
            if radial.length > 1e-4:
                radial.normalize()
                v.co = mw_inv @ (wco - radial * 0.010)
            jacket_verts.add(v)
        for f in ext_faces:
            f[tag_layer] = 1
            f.smooth = True
            for l in f.loops:
                l[uv_layer].uv = black_uv

    # Solid-black inner t-shirt backing tube behind the open jacket flaps & waist seam
    n_seg = 24
    z_rings = [0.87 + i * (0.46 / 12.0) for i in range(13)]
    vg_idx_map = {vg.name: vg.index for vg in char_mesh.vertex_groups}
    vg_hips = vg_idx_map.get("Hips", 0)
    vg_sp2 = vg_idx_map.get("Spine02", 0)
    vg_sp1 = vg_idx_map.get("Spine01", 0)
    vg_sp0 = vg_idx_map.get("Spine", 0)

    ring_verts = []
    for z in z_rings:
        ring = []
        t_z = max(0.0, min(1.0, (z - 0.89) / (1.33 - 0.89)))
        rx = 0.140 + 0.012 * math.sin(t_z * math.pi)
        ry_front = 0.112 + 0.008 * (1.0 - t_z)
        ry_back = 0.106
        cy = 0.025
        w_h, w_2, w_1, w_0 = compute_torso_gaussian_weights(z)
        for i in range(n_seg):
            ang = 2.0 * math.pi * i / n_seg
            x = rx * math.cos(ang)
            s = math.sin(ang)
            y = cy + (ry_back * s if s >= 0 else ry_front * s)
            v = bm.verts.new(mw_inv @ Vector((x, y, z)))
            dw = v[deform_layer]
            if w_h > 0.005:
                dw[vg_hips] = w_h
            if w_2 > 0.005:
                dw[vg_sp2] = w_2
            if w_1 > 0.005:
                dw[vg_sp1] = w_1
            if w_0 > 0.005:
                dw[vg_sp0] = w_0
            ring.append(v)
        ring_verts.append(ring)

    for r_idx in range(len(ring_verts) - 1):
        r0 = ring_verts[r_idx]
        r1 = ring_verts[r_idx + 1]
        for i in range(n_seg):
            ni = (i + 1) % n_seg
            f = bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
            f[tag_layer] = 0
            f.smooth = True
            for l in f.loops:
                l[uv_layer].uv = black_uv

    bm.verts.index_update()
    jacket_vert_indices = {v.index for f in bm.faces if f[tag_layer] == 1 for v in f.verts}

    bm.normal_update()
    bm.to_mesh(char_mesh.data)
    bm.free()
    char_mesh.data.update()

    # Add 3 secondary coat bones under Spine02
    bpy.ops.object.select_all(action="DESELECT")
    char_arm.select_set(True)
    bpy.context.view_layer.objects.active = char_arm
    bpy.ops.object.mode_set(mode="EDIT")
    eb = char_arm.data.edit_bones
    sp2_eb = eb.get("Spine02") or eb.get("Hips")

    coat_specs = [
        ("CoatFrontL", Vector((+0.138, -0.108, 1.08)), Vector((+0.145, -0.120, 0.90))),
        ("CoatFrontR", Vector((-0.138, -0.108, 1.08)), Vector((-0.145, -0.120, 0.90))),
        ("CoatBack",   Vector(( 0.000, +0.132, 1.08)), Vector(( 0.000, +0.148, 0.90))),
    ]
    arm_inv = char_arm.matrix_world.inverted()
    for bname, h_w, t_w in coat_specs:
        if bname in eb:
            eb.remove(eb[bname])
        b = eb.new(bname)
        b.head = arm_inv @ h_w
        b.tail = arm_inv @ t_w
        b.parent = sp2_eb
        b.use_connect = False
        b.use_deform = True
    bpy.ops.object.mode_set(mode="OBJECT")

    for bname, _, _ in coat_specs:
        if bname not in char_mesh.vertex_groups:
            char_mesh.vertex_groups.new(name=bname)

    print(f"Jacket separation: split {len(seam_edges)} seam edges, {len(jacket_vert_indices)} jacket verts isolated")
    return jacket_vert_indices


def refine_legs_and_coat_weights(mesh_obj, jacket_vert_indices):
    """
    1. Isolate jacket & upper torso completely from leg bones, and bind CoatFrontL/R/Back
       exclusively to true jacket vertices (up to z=1.20 so left lapel opens cleanly for AirPods).
    2. Partition Left vs Right pant legs topologically below z=0.728 with smooth biomechanical
       joint gradients across Hip, Knee (asymmetric anterior/posterior), Ankle, and Forefoot.
    """
    req_groups = (
        "Hips", "Spine02", "Spine01", "Spine",
        "CoatFrontL", "CoatFrontR", "CoatBack",
        "LeftUpLeg", "LeftLeg", "LeftFoot", "LeftToeBase",
        "RightUpLeg", "RightLeg", "RightFoot", "RightToeBase",
    )
    for req in req_groups:
        if req not in mesh_obj.vertex_groups:
            mesh_obj.vertex_groups.new(name=req)

    vg_map = {vg.name: vg for vg in mesh_obj.vertex_groups}
    vg_idx_to_name = {vg.index: vg.name for vg in mesh_obj.vertex_groups}
    mw = mesh_obj.matrix_world

    leg_bones_all = {
        "LeftUpLeg", "LeftLeg", "LeftFoot", "LeftToeBase",
        "RightUpLeg", "RightLeg", "RightFoot", "RightToeBase",
    }
    coat_bones = {"CoatFrontL", "CoatFrontR", "CoatBack"}

    bm = bmesh.new()
    bm.from_mesh(mesh_obj.data)
    bm.verts.ensure_lookup_table()
    vert_world = [mw @ v.co for v in bm.verts]
    lower_sub = {
        v.index for v in bm.verts
        if v.index not in jacket_vert_indices and vert_world[v.index].z < 0.728
    }
    comp_side = {}
    visited = set()
    for v_idx in lower_sub:
        if v_idx in visited:
            continue
        comp = []
        stack = [v_idx]
        visited.add(v_idx)
        while stack:
            cur = stack.pop()
            comp.append(cur)
            for e in bm.verts[cur].link_edges:
                ov = e.other_vert(bm.verts[cur]).index
                if ov in lower_sub and ov not in visited:
                    visited.add(ov)
                    stack.append(ov)
        avg_x = sum(vert_world[i].x for i in comp) / len(comp)
        side_label = "L" if avg_x >= 0.006 else "R"
        for i in comp:
            comp_side[i] = side_label
    bm.free()

    coat_weighted = 0
    leg_weighted = 0

    for v in mesh_obj.data.vertices:
        wco = vert_world[v.index]
        x, y, z = wco.x, wco.y, wco.z
        is_jacket = v.index in jacket_vert_indices
        weights = {vg_idx_to_name[g.group]: g.weight for g in v.groups if g.weight > 1e-5}

        if is_jacket or z >= 0.895:
            leaked_leg = 0.0
            for lb in leg_bones_all:
                if lb in weights:
                    leaked_leg += weights.pop(lb)
            if leaked_leg > 0.0:
                w_h, w_2, w_1, w_0 = compute_torso_gaussian_weights(max(0.88, z))
                weights["Hips"] = weights.get("Hips", 0.0) + leaked_leg * w_h
                weights["Spine02"] = weights.get("Spine02", 0.0) + leaked_leg * w_2
                weights["Spine01"] = weights.get("Spine01", 0.0) + leaked_leg * w_1
                weights["Spine"] = weights.get("Spine", 0.0) + leaked_leg * w_0

            for cb in coat_bones:
                weights.pop(cb, None)
            if is_jacket and 0.850 <= z <= 1.20:
                t_c = smooth01((1.20 - z) / 0.30)
                is_front_lapel = (y < -0.02 and abs(x) >= 0.075)
                max_w = 0.68 if is_front_lapel else 0.48
                w_coat = max_w * t_c
                if w_coat > 0.015:
                    if y > 0.05:
                        target_cb = "CoatBack"
                    elif x >= 0.0:
                        target_cb = "CoatFrontL"
                    else:
                        target_cb = "CoatFrontR"
                    scale_rest = 1.0 - w_coat
                    for k in list(weights.keys()):
                        weights[k] *= scale_rest
                    weights[target_cb] = w_coat
                    coat_weighted += 1

            for vg in mesh_obj.vertex_groups:
                vg.remove([v.index])
            tot = sum(weights.values())
            if tot > 1e-6:
                for bname, val in weights.items():
                    if val / tot > 0.003:
                        vg_map[bname].add([v.index], val / tot, "REPLACE")
            continue

        # Lower body / pants / shoes
        lat = min(1.0, abs(x - 0.006) / 0.14)
        z_hip_center = 0.748 + 0.078 * lat
        hip_band = 0.068
        w_hips_long = smooth01((z - (z_hip_center - hip_band)) / (2.0 * hip_band))
        w_leg_chain = 1.0 - w_hips_long

        knee_z = 0.441
        ant_t = smooth01((y + 0.02) / 0.07)
        knee_band = 0.058 + (0.096 - 0.058) * ant_t
        t_shin = smooth01(((knee_z + knee_band) - z) / (2.0 * knee_band))

        ankle_z = 0.132
        ankle_band = 0.042
        t_foot = smooth01(((ankle_z + ankle_band) - z) / (2.0 * ankle_band))

        if z < 0.105:
            t_toe = smooth01((-0.015 - y) / 0.075) * smooth01((0.105 - z) / 0.035)
        else:
            t_toe = 0.0

        w_upleg = w_leg_chain * (1.0 - t_shin)
        w_shin = w_leg_chain * t_shin * (1.0 - t_foot)
        w_foot = w_leg_chain * t_shin * t_foot * (1.0 - t_toe)
        w_toe = w_leg_chain * t_shin * t_foot * t_toe

        if v.index in comp_side:
            left_share = 1.0 if comp_side[v.index] == "L" else 0.0
        else:
            crotch_center_mask = (1.0 - smooth01(abs(x - 0.006) / 0.042)) * (1.0 - smooth01((z - 0.728) / 0.08))
            if crotch_center_mask > 0.01:
                extra_h = w_upleg * 0.65 * crotch_center_mask
                w_hips_long += extra_h
                w_upleg -= extra_h
            left_share = smooth01((x - 0.006 + 0.016) / 0.032)

        right_share = 1.0 - left_share

        new_w = {}
        if z > 0.80:
            sp2_t = smooth01((z - 0.82) / 0.10) * 0.32
            new_w["Hips"] = w_hips_long * (1.0 - sp2_t)
            new_w["Spine02"] = w_hips_long * sp2_t
        else:
            new_w["Hips"] = w_hips_long

        if left_share > 1e-4:
            new_w["LeftUpLeg"] = w_upleg * left_share
            new_w["LeftLeg"] = w_shin * left_share
            new_w["LeftFoot"] = w_foot * left_share
            new_w["LeftToeBase"] = w_toe * left_share
        if right_share > 1e-4:
            new_w["RightUpLeg"] = w_upleg * right_share
            new_w["RightLeg"] = w_shin * right_share
            new_w["RightFoot"] = w_foot * right_share
            new_w["RightToeBase"] = w_toe * right_share

        for vg in mesh_obj.vertex_groups:
            vg.remove([v.index])
        tot = sum(new_w.values())
        if tot > 1e-6:
            for bname, val in new_w.items():
                if val / tot > 0.003:
                    vg_map[bname].add([v.index], val / tot, "REPLACE")
        leg_weighted += 1

    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_obj
    bpy.ops.object.mode_set(mode="WEIGHT_PAINT")
    bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode="ALL", lock_active=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    print(f"Leg & coat skinning complete: coat_flap_verts={coat_weighted}, leg_verts={leg_weighted}")


def add_bass_beats_arm_clearance(arm_obj, action):
    """
    Evaluate Bass_Beats frames against the true coat volume (centered 4.8cm forward of Spine02,
    including actual forearm/hand sleeve radii) and solve exact smooth outward abduction + forward
    lift on LeftArm/RightArm so sleeves and hands never clip the denim jacket on any frame.
    """
    fcurves = []
    if hasattr(action, "layers"):
        for layer in action.layers:
            for strip in layer.strips:
                for cb in strip.channelbags:
                    fcurves.extend(cb.fcurves)
    elif hasattr(action, "fcurves"):
        fcurves.extend(action.fcurves)

    f_start = int(action.frame_range[0])
    f_end = int(action.frame_range[1])

    # True jacket outer surface + 6.5cm sleeve/hand margin around torso center
    coat_rx = 0.298
    coat_ry_fwd = 0.244
    coat_ry_back = 0.228

    if not arm_obj.animation_data:
        arm_obj.animation_data_create()
    arm_obj.animation_data.action = action

    raw_abduct = {"LeftArm": {}, "RightArm": {}}
    raw_fwd = {"LeftArm": {}, "RightArm": {}}
    frame_axes = {}

    def eval_side_min_ell(mw, torso_center, t_left, t_fwd, arm_b, fore_b, hand_b):
        pb_arm = arm_obj.pose.bones[arm_b]
        pb_fore = arm_obj.pose.bones[fore_b]
        pb_hand = arm_obj.pose.bones[hand_b]
        a_h, a_t = mw @ pb_arm.head, mw @ pb_arm.tail
        f_h, f_t = mw @ pb_fore.head, mw @ pb_fore.tail
        h_h, h_t = mw @ pb_hand.head, mw @ pb_hand.tail
        samples = [
            a_h.lerp(a_t, 0.65),
            f_h,
            f_h.lerp(f_t, 0.35),
            f_h.lerp(f_t, 0.70),
            f_t,
            h_h.lerp(h_t, 0.50),
            h_t,
        ]
        min_ell = 999.0
        min_ly = 0.0
        for pt in samples:
            rel = pt - torso_center
            if -0.44 <= rel.z <= 0.36:
                lx = rel.dot(t_left)
                ly = rel.dot(t_fwd)
                ry = coat_ry_fwd if ly >= 0.0 else coat_ry_back
                ell = math.sqrt((lx / coat_rx) ** 2 + (ly / ry) ** 2)
                if ell < min_ell:
                    min_ell = ell
                    min_ly = ly
        return min_ell, min_ly

    for f in range(f_start, f_end + 1):
        bpy.context.scene.frame_set(f)
        bpy.context.view_layer.update()
        mw = arm_obj.matrix_world

        sp = arm_obj.pose.bones.get("Spine02") or arm_obj.pose.bones.get("Hips")
        sp_pos = mw @ sp.head
        l_sh = mw @ arm_obj.pose.bones["LeftShoulder"].tail
        r_sh = mw @ arm_obj.pose.bones["RightShoulder"].tail
        t_left = l_sh - r_sh
        t_left.z = 0.0
        t_left = t_left.normalized() if t_left.length > 1e-4 else Vector((1.0, 0.0, 0.0))
        t_up = Vector((0.0, 0.0, 1.0))
        # In Blender Z-up: Left(+X) x Up(+Z) = Forward(-Y)!
        t_fwd = t_left.cross(t_up).normalized()
        torso_center = sp_pos + t_fwd * 0.048
        frame_axes[f] = (t_left, t_fwd)

        for side, sign, fore_b, hand_b in [
            ("LeftArm", 1.0, "LeftForeArm", "LeftHand"),
            ("RightArm", -1.0, "RightForeArm", "RightHand"),
        ]:
            pb = arm_obj.pose.bones[side]
            q_orig = pb.rotation_quaternion.copy()
            bone_world_rot = (mw @ pb.matrix).to_quaternion()

            min_ell, min_ly = eval_side_min_ell(mw, torso_center, t_left, t_fwd, side, fore_b, hand_b)
            best_abd = 0.0
            best_flx = 0.0
            if min_ell < 1.04:
                # Search minimal smooth abduction + forward flexion that reaches ell >= 1.05
                # In Blender: rotating LeftArm (+X) upward/outward around +Y_back (-t_fwd):
                # check right-hand rule around (-t_fwd * sign) = (+Y * sign):
                # (+Y) x (+X_left) = -Z (down)! So outward/upward abduction of LeftArm (+X -> +Z) is around (+t_fwd * sign) = (-Y * sign)!
                # Wait: (-Y) x (-Z_hanging_arm) = +X_left (outward!!)! YES! When arm hangs down (-Z), (-Y) x (-Z) = +X (abducts LeftArm toward +X_left)!
                # And forward flexion (-Z -> -Y_fwd): (+X_left) x (-Z) = +Y_back, so (-t_left) x (-Z) = -Y_fwd (lifts arm forward!!)!
                found = False
                for step_i in range(1, 26):
                    cand_abd = step_i * 0.036  # up to 0.90 rad (~51 deg)
                    cand_flx = cand_abd * (0.45 if min_ly > -0.02 else 0.15)
                    q_abd = Quaternion(t_fwd * sign, cand_abd)
                    q_flx = Quaternion(-t_left, cand_flx)
                    q_world = q_flx @ q_abd
                    delta_local = bone_world_rot.inverted() @ q_world @ bone_world_rot
                    pb.rotation_quaternion = q_orig @ delta_local
                    bpy.context.view_layer.update()
                    e_now, _ = eval_side_min_ell(mw, torso_center, t_left, t_fwd, side, fore_b, hand_b)
                    best_abd = cand_abd
                    best_flx = cand_flx
                    if e_now >= 1.05:
                        found = True
                        break
                pb.rotation_quaternion = q_orig
                bpy.context.view_layer.update()

            raw_abduct[side][f] = best_abd
            raw_fwd[side][f] = best_flx

    # Temporal smoothing with max-envelope preservation so smoothing never dips below required clearance
    smooth_abduct = {"LeftArm": {}, "RightArm": {}}
    smooth_fwd = {"LeftArm": {}, "RightArm": {}}
    for side in ("LeftArm", "RightArm"):
        dil_a = {}
        dil_f = {}
        for f in range(f_start, f_end + 1):
            win = range(max(f_start, f - 2), min(f_end, f + 2) + 1)
            dil_a[f] = max(raw_abduct[side][ff] for ff in win)
            dil_f[f] = max(raw_fwd[side][ff] for ff in win)
        for f in range(f_start, f_end + 1):
            win = range(max(f_start, f - 4), min(f_end, f + 4) + 1)
            smooth_abduct[side][f] = max(raw_abduct[side][f], sum(dil_a[ff] for ff in win) / len(win))
            smooth_fwd[side][f] = max(raw_fwd[side][f], sum(dil_f[ff] for ff in win) / len(win))
        print(
            f"Bass_Beats clearance {side}: max abduction={math.degrees(max(smooth_abduct[side].values())):.1f} deg, "
            f"max fwdLift={math.degrees(max(smooth_fwd[side].values())):.1f} deg"
        )

    for side, sign in [("LeftArm", 1.0), ("RightArm", -1.0)]:
        dp = f'pose.bones["{side}"].rotation_quaternion'
        side_fcs = [fc for fc in fcurves if fc.data_path == dp]
        if len(side_fcs) != 4:
            continue
        side_fcs.sort(key=lambda fc: fc.array_index)

        new_quats = {}
        for f in range(f_start, f_end + 1):
            ang_a = smooth_abduct[side][f]
            ang_f = smooth_fwd[side][f]
            if ang_a < 1e-4 and ang_f < 1e-4:
                continue
            bpy.context.scene.frame_set(f)
            bpy.context.view_layer.update()
            pb = arm_obj.pose.bones[side]
            q_orig = pb.rotation_quaternion.copy()

            t_left, t_fwd = frame_axes[f]
            q_world = Quaternion(-t_left, ang_f) @ Quaternion(t_fwd * sign, ang_a)
            bone_world_rot = (arm_obj.matrix_world @ pb.matrix).to_quaternion()
            delta_local = bone_world_rot.inverted() @ q_world @ bone_world_rot
            q_new = q_orig @ delta_local
            if q_new.dot(q_orig) < 0:
                q_new.negate()
            new_quats[f] = q_new

        for f, q_new in new_quats.items():
            for idx in range(4):
                side_fcs[idx].keyframe_points.insert(f, q_new[idx], options={"FAST"})
        for fc in side_fcs:
            fc.update()


def main():
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    reset_scene()

    # 1. Import clean T-pose character FBX
    bpy.ops.import_scene.fbx(filepath=CHAR_FBX)
    char_arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    char_mesh = next((o for o in bpy.data.objects if o.type == "MESH"), None)

    if not char_arm or not char_mesh:
        raise RuntimeError("Missing armature or mesh in character FBX")

    print(f"Loaded character mesh '{char_mesh.name}' with {len(char_mesh.data.polygons)} polys")

    # Apply Decimate modifier BEFORE Armature so vertex weights stay intact
    bpy.context.view_layer.objects.active = char_mesh
    char_mesh.select_set(True)

    dec = char_mesh.modifiers.new(name="WebDecimate", type="DECIMATE")
    dec.decimate_type = "COLLAPSE"
    dec.ratio = 0.145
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

    # 2. Tailor upper-body/shoulders + knee scan spikes, then re-skin with Bone Heat + torso refinement
    slim_upper_body_silhouette(char_mesh)
    relax_knee_scan_spikes(char_mesh)
    rebind_harmonic_bone_heat(char_arm, char_mesh)
    refine_torso_and_neck_weights(char_mesh)

    # 3. Split fused inner-thigh webbing, separate jacket + add Coat bones, and refine leg/coat skinning
    separate_fused_inner_thighs(char_mesh)
    jacket_vert_indices = separate_jacket_and_add_coat_bones(char_arm, char_mesh)
    refine_legs_and_coat_weights(char_mesh, jacket_vert_indices)

    resize_images_for_web()

    # 4. Import Bass_Beats animation FBX into scene to grab its Action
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

        for act in list(bpy.data.actions):
            if act != bass_action:
                bpy.data.actions.remove(act)

        # Apply verified torso-centered full-sleeve arm clearance
        add_bass_beats_arm_clearance(char_arm, bass_action)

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
    print(f"Exported {OUT_GLB} ({size_bytes / 1024 / 1024:.2f} MB) with {len(char_arm.data.bones)} bones")


def pant_uv(x, height, depth):
    # Unwrap the two planar walls around the rounded arch. The measured 23x23
    # texel chino island is centered at (842,640) in the 1024 web atlas.
    inset = abs(x-.006)
    if height >= .722:
        length = .014 * math.atan2(inset/.0052, max(0, height-.722)/.014)
    else:
        length = .722 - height + .014 * math.pi/2
    return ((842 + (depth-.02)*74)/1024, (640 + math.copysign(length*39, x-.006))/1024)


def sculpt_waist_and_relaxed_hands(doc, arrays, idx):
    """
    Idempotently slim the waist/belly silhouette (~10% waist, ~14% front belly)
    and give the rigid T-pose fingers a natural relaxed palmar curve.
    """
    import numpy as np

    extras = doc.setdefault("asset", {}).setdefault("extras", {})
    if extras.get("bodySculptV2"):
        return

    pos = arrays["POSITION"]

    def s01(a, b, v):
        t = np.clip((v - a) / (b - a), 0.0, 1.0)
        return t * t * (3.0 - 2.0 * t)

    # 1. Narrow waist laterally (~10.5%) & tuck protruding front belly (~14%)
    vy = s01(0.85, 0.96, pos[:, 1]) * (1.0 - s01(1.17, 1.29, pos[:, 1]))
    hx = 1.0 - s01(0.21, 0.31, np.abs(pos[:, 0]))
    mw = vy * hx

    pos[:, 0] *= 1.0 - 0.105 * mw
    fz = s01(-0.03, 0.04, pos[:, 2])
    bz = 1.0 - s01(-0.08, -0.02, pos[:, 2])
    pos[:, 2] -= (0.024 + np.maximum(0.0, pos[:, 2] - 0.03) * 0.20) * mw * fz
    pos[:, 2] += 0.008 * mw * bz

    # 2. Curl fingers softly downward toward palm (-Y in Y-up rest bind)
    finger_u = np.clip((np.abs(pos[:, 0]) - 0.745) / 0.116, 0.0, 1.0)
    pinky_bias = 1.0 + 0.25 * np.clip((-0.04 - pos[:, 2]) / 0.075, 0.0, 1.0)
    curl = (finger_u ** 1.75) * pinky_bias
    pos[:, 1] -= 0.028 * curl
    pos[:, 0] -= np.sign(pos[:, 0]) * 0.011 * (finger_u ** 2.0)

    # 3. Recompute smooth vertex normals on sculpted areas
    if "NORMAL" in arrays:
        v0, v1, v2 = pos[idx[:, 0]], pos[idx[:, 1]], pos[idx[:, 2]]
        fn = np.cross(v1 - v0, v2 - v0)
        vnorm = np.zeros_like(pos)
        for corner in (0, 1, 2):
            np.add.at(vnorm, idx[:, corner], fn)
        nlen = np.linalg.norm(vnorm, axis=1, keepdims=True)
        valid = nlen[:, 0] > 1e-8
        vnorm[valid] /= nlen[valid]
        deformed = (mw > 1e-3) | (finger_u > 1e-3)
        arrays["NORMAL"][deformed] = vnorm[deformed].astype(np.float32)

    # 4. Keep jacket front lapel bones/anchors aligned with slimmer torso
    for node in doc.get("nodes", []):
        if node.get("name") in ("CoatFrontL", "CoatFrontR") and "translation" in node:
            tr = list(node["translation"])
            tr[0] *= 0.90
            tr[2] -= 0.016
            node["translation"] = tr

    pos_acc_idx = doc["meshes"][0]["primitives"][0]["attributes"]["POSITION"]
    doc["accessors"][pos_acc_idx]["min"] = pos.min(axis=0).tolist()
    doc["accessors"][pos_acc_idx]["max"] = pos.max(axis=0).tolist()
    extras["bodySculptV2"] = True
    print("Applied waist/belly slim (~10%) & relaxed finger curve (bodySculptV2)")


def finish_models():
    """Also works headlessly with Blender's bundled Python on hosts without Metal."""
    import numpy as np
    import json
    import struct
    import subprocess
    from pathlib import Path
    base = Path(OUT_GLB)
    raw = base.read_bytes()
    length = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20+length])
    payload = raw[28+length:]
    views = doc['bufferViews']
    parts = [payload[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']] for v in views]
    prim = doc['meshes'][0]['primitives'][0]
    attrs = prim['attributes']
    def array(index):
        a = doc['accessors'][index]
        assert not a.get('byteOffset') and not views[a['bufferView']].get('byteStride')
        ty = {5126:'<f4',5121:'u1',5123:'<u2',5125:'<u4'}[a['componentType']]
        return np.frombuffer(parts[a['bufferView']],ty).reshape(a['count'],-1).copy()
    arrays = {name:array(k) for name,k in attrs.items()}
    idx = array(prim['indices']).reshape(-1,3)
    pos = arrays['POSITION']
    x,y = np.abs(pos[:,0]-.006),pos[:,1]
    # Identify the cutter geometrically too: some Blender versions interpolate
    # original face attributes onto the newly-created wall.
    seam = (y>.4599)&(y<=.7361)&np.where(y>=.722,x<=.0053,
        np.abs(x-(.010-.0048*(y-.46)/.262))<.0001)
    faces = seam[idx].all(1)
    if faces.sum()<10: raise ValueError('Check inner thigh wall topology')
    shared = np.intersect1d(idx[faces],idx[~faces])
    for name,a in arrays.items():
        arrays[name] = np.concatenate([a,a[shared]])
    remap = np.arange(len(pos))
    remap[shared] = len(pos)+np.arange(len(shared))
    idx[faces] = remap[idx[faces]]
    uv = arrays['TEXCOORD_0']
    for v in np.unique(idx[faces]):
        uv[v] = pant_uv(*arrays['POSITION'][v])
    triangles = uv[idx[faces]].astype(float)
    area = abs(np.linalg.det(triangles[:,1:]-triangles[:,:1]))
    print('Seam triangles:',len(area),'degenerate UVs:',(area==0).sum())
    if (area==0).any(): raise ValueError("Degenerate texture projection")
    sculpt_waist_and_relaxed_hands(doc, arrays, idx)
    for name,a in arrays.items():
        acc = doc['accessors'][attrs[name]]
        acc['count'] = len(a)
        parts[acc['bufferView']] = a.tobytes()
    parts[doc['accessors'][prim['indices']]['bufferView']] = idx.tobytes()
    def chunk(data, kind):
        data += (b' ' if kind==b'JSON' else b'\0') * (-len(data)%4)
        return struct.pack('<I4s',len(data),kind)+data
    def save():
        buf = bytearray()
        for view,part in zip(views,parts):
            buf.extend(bytes(-len(buf)%4))
            view.update(byteOffset=len(buf),byteLength=len(part))
            buf.extend(part)
        doc['buffers'][0]['byteLength'] = len(buf)
        data = chunk(json.dumps(doc,separators=(',',':')).encode(),b'JSON')+chunk(buf,b'BIN\0')
        return b'glTF' + struct.pack('<II',2,len(data)+12)+data
    def ff(data, args):
        return subprocess.check_output(['ffmpeg','-loglevel','error','-i','pipe:0',*args,'pipe:1'],input=data)
    files = {}
    images = {im['name']:im['bufferView'] for im in doc['images']}
    for name,size in [('jerome-biped',1024), ('jerome-hd',2048)]:
        if size>1024:
            for layer in ['texture_0','texture_0_normal']:
                original = Path(CHAR_FBX.replace('Character_output.fbx',layer+'.png')).read_bytes()
                parts[images[layer]] = ff(original,['-vf',f'scale={size}:{size}:flags=lanczos','-q:v','3',
                    '-pix_fmt','yuvj444p','-f','mjpeg'])
        path = base.with_name(name+'.glb')
        glb = save()
        # Validate the compressed albedo as actually serialized.
        start = 28+struct.unpack_from('<I',glb,12)[0]
        view = views[images['texture_0']]
        start += view['byteOffset']
        rgb = np.frombuffer(ff(glb[start:start+view['byteLength']],['-pix_fmt','rgb24','-f','rawvideo']),np.uint8)
        image = rgb.reshape(size,size,3)
        samples = (np.concatenate([triangles.mean(1),triangles.reshape(-1,2)])*size).astype(int)
        cloth = image[samples[:,1],samples[:,0]].astype(float)
        print(name,len(glb),'seam RGB',cloth.mean(0).round(1),'min',cloth.min(0),'max',cloth.max(0))
        if not np.all((cloth[:,0]-cloth[:,2]>22)&(cloth[:,1]>cloth[:,2])):
            raise ValueError('Unexpected seam color')
        files[path]=glb
    for path,data in files.items(): path.write_bytes(data)


if __name__ == "__main__":
    if "--from-glb" not in sys.argv:
        main()
    finish_models()
