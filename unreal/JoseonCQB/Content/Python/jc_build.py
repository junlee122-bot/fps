"""jc_build.py: 내보낸 것을 언리얼 자산과 맵으로 만든다.

에디터의 출력 로그(Cmd 를 Python 으로 바꾼 뒤)나 Claude Code 의 MCP 에서:
    import jc_build; jc_build.run()                       # 전부
    import importlib, jc_build; importlib.reload(jc_build); jc_build.run(["materials", "level"])   # 고친 뒤 일부만
단계: data, textures, materials, meshes, models, actors, audio, level
이미 가져온 모양은 파일이 바뀌지 않았으면 건너뛴다(Saved/jc_import.json). 처음은 오래 걸린다.
"""
import json
import os
import shutil

import unreal

ROOT = "/Game/Village"
PROJECT = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())
IMPORT = os.path.join(PROJECT, "Import")
STAMP = os.path.join(PROJECT, "Saved", "jc_import.json")
MEL = unreal.MaterialEditingLibrary
EAL = unreal.EditorAssetLibrary
TOOLS = unreal.AssetToolsHelpers.get_asset_tools()
STEPS = ["data", "textures", "materials", "meshes", "models", "actors", "audio", "level"]
problems = []


def log(text):
    unreal.log("[JC] " + text)


def problem(text):
    problems.append(text)
    unreal.log_error("[JC] " + text)


def read(*path):
    with open(os.path.join(IMPORT, *path), encoding="utf-8") as f:
        return json.load(f)


def stamps():
    try:
        with open(STAMP, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def save_stamps(s):
    os.makedirs(os.path.dirname(STAMP), exist_ok=True)
    with open(STAMP, "w", encoding="utf-8") as f:
        json.dump(s, f)


def sign(path):
    st = os.stat(path)
    return [st.st_size, int(st.st_mtime)]


# ---------------------------------------------------------------- 가져오기
def pipeline(materials, nanite, skeletal=False):
    """GLB 를 읽는 규칙: 충돌과 라이트맵 UV 는 만들지 않고, 메시는 있는 그대로 둔다"""
    p = unreal.InterchangeGenericAssetsPipeline()
    m = p.get_editor_property("mesh_pipeline")
    for name, value in (("build_nanite", nanite), ("collision", False), ("nanite_triangle_threshold", 0), ("generate_lightmap_u_vs", False), ("import_static_meshes", True), ("import_skeletal_meshes", skeletal), ("create_physics_asset", False)):
        try:
            m.set_editor_property(name, value)
        except Exception as e:  # 이름이 바뀐 속성은 알리고 넘어간다
            unreal.log_warning("[JC] 가져오기 설정 %s 을 못 바꿨다: %s" % (name, e))
    mat = p.get_editor_property("material_pipeline")
    mat.set_editor_property("import_materials", materials)
    o = unreal.InterchangePipelineStackOverride()
    o.add_pipeline(p)
    return o


def import_files(jobs, options=None, batch=40):
    """jobs: [(파일, 폴더, 이름)] → {이름: [자산]}"""
    out = {}
    with unreal.ScopedSlowTask(len(jobs), "가져오는 중") as slow:
        slow.make_dialog(True)
        for i in range(0, len(jobs), batch):
            if slow.should_cancel():
                problem("가져오기를 도중에 멈췄다")
                break
            tasks = []
            for path, folder, name in jobs[i:i + batch]:
                t = unreal.AssetImportTask()
                for k, v in (("filename", path), ("destination_path", folder), ("destination_name", name), ("automated", True), ("replace_existing", True), ("save", False)):
                    t.set_editor_property(k, v)
                if options:
                    t.set_editor_property("options", options)
                tasks.append(t)
            TOOLS.import_asset_tasks(tasks)
            for t, (path, folder, name) in zip(tasks, jobs[i:i + batch]):
                out[name] = list(t.get_objects() or [])
                if not out[name]:
                    problem("가져오지 못했다: " + os.path.basename(path))
            slow.enter_progress_frame(len(tasks))
    return out


def settle(assets, cls, want):
    """가져온 것 가운데 cls 를 찾아 want 경로에 둔다"""
    found = next((a for a in assets if isinstance(a, cls)), None)
    if not found:
        found = unreal.load_asset(want) if EAL.does_asset_exist(want) else None
        if not found:
            problem("%s 안에 %s 가 없다" % (want, cls.__name__))
        return found
    now = found.get_path_name().split(".")[0]
    if now != want:
        if EAL.does_asset_exist(want):
            EAL.delete_asset(want)
        EAL.rename_asset(now, want)
    return unreal.load_asset(want)


def check_box(mesh, want, name):
    """언리얼에 들어간 크기와 자리가 내보낸 값과 같은지 본다 (축, 배율이 틀리면 여기서 드러난다)"""
    b = mesh.get_bounding_box()
    got = [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z]
    off = max(abs(a - c) for a, c in zip(got, list(want["min"]) + list(want["max"])))
    if off > 0.1 + 0.001 * max(abs(v) for v in got):
        problem("%s 의 상자가 다르다: 어긋남 %.2f cm, 언리얼 %s, 원래 %s" % (name, off, [round(v, 1) for v in got], [round(v, 1) for v in list(want["min"]) + list(want["max"])]))
        return False
    return True


# ---------------------------------------------------------------- 재질 만들기
class Graph:
    def __init__(self, name, **props):
        path = "%s/Materials/%s" % (ROOT, name)
        self.m = unreal.load_asset(path) if EAL.does_asset_exist(path) else TOOLS.create_asset(name, ROOT + "/Materials", unreal.Material, unreal.MaterialFactoryNew())
        MEL.delete_all_material_expressions(self.m)
        for k, v in props.items():
            self.m.set_editor_property(k, v)
        self.y = -900
        self.name = name

    def node(self, cls, x=-900, **props):
        e = MEL.create_material_expression(self.m, cls, x, self.y)
        self.y += 130
        for k, v in props.items():
            e.set_editor_property(k, v)
        return e

    def scalar(self, name, value):
        return self.node(unreal.MaterialExpressionScalarParameter, parameter_name=name, default_value=value)

    def vector(self, name, value):
        return self.node(unreal.MaterialExpressionVectorParameter, parameter_name=name, default_value=unreal.LinearColor(*value))

    def four(self, name, value):
        """네 칸을 모두 쓰는 값. 벡터 노드의 기본 출력은 세 칸이라 A 를 붙인다"""
        v, a = self.vector(name, value), self.node(unreal.MaterialExpressionAppendVector, -650)
        if not (MEL.connect_material_expressions(v, "", a, "A") and MEL.connect_material_expressions(v, "A", a, "B")):
            problem("%s: %s 의 네 칸을 잇지 못했다" % (self.name, name))
        return a

    def world(self):
        """월드 좌표(cm). 큰 좌표 형식을 보통 float3 로 바꿔 HLSL 에 넘긴다"""
        p, t = self.node(unreal.MaterialExpressionWorldPosition), self.node(unreal.MaterialExpressionTruncateLWC, -650)
        if not MEL.connect_material_expressions(p, "", t, ""):
            problem(self.name + ": 월드 좌표를 잇지 못했다")
        return t

    def texture(self, name, tex, kind):
        return self.node(unreal.MaterialExpressionTextureObjectParameter, parameter_name=name, texture=tex, sampler_type=kind)

    def custom(self, code, inputs, out, extra=()):
        """inputs: {이름: 노드 또는 (노드, 출력이름)}, extra: [(이름, 형)]"""
        e = MEL.create_material_expression(self.m, unreal.MaterialExpressionCustom, -350, 0)
        pins = []
        for n in inputs:
            c = unreal.CustomInput()
            c.set_editor_property("input_name", n)
            pins.append(c)
        outs = []
        for n, t in extra:
            o = unreal.CustomOutput()
            o.set_editor_property("output_name", n)
            o.set_editor_property("output_type", t)
            outs.append(o)
        e.set_editor_property("code", code)
        e.set_editor_property("inputs", pins)
        e.set_editor_property("output_type", out)
        e.set_editor_property("additional_outputs", outs)
        e.set_editor_property("description", self.name)
        for n, src in inputs.items():
            node, pin = src if isinstance(src, tuple) else (src, "")
            if not MEL.connect_material_expressions(node, pin, e, n):
                problem("%s: %s 를 잇지 못했다" % (self.name, n))
        return e

    def out(self, node, pin, prop):
        if not MEL.connect_material_property(node, pin, prop):
            problem("%s: %s 출력을 잇지 못했다" % (self.name, pin or "첫"))

    def done(self):
        MEL.recompile_material(self.m)
        EAL.save_loaded_asset(self.m)
        return self.m


F1, F3 = unreal.CustomMaterialOutputType.CMOT_FLOAT1, unreal.CustomMaterialOutputType.CMOT_FLOAT3
MP = unreal.MaterialProperty
ST = unreal.MaterialSamplerType

# 사진 재질: 세 방향에서 비춘다(UV 를 쓰지 않는다). 셈은 웹판 좌표(m, y 위)로 하고 끝에 언리얼 축으로 바꾼다.
# 원본: src/materials/surface-shader.js, src/materials/photo.js
PHOTO = r"""
struct FJc
{
  float Hash(float2 p) { p = frac(p * float2(0.1031, 0.1030)); float d = dot(p, p.yx + 33.33); p += d; return frac((p.x + p.y) * p.x); }
  float Noise(float2 p) { float2 i = floor(p), f = p - i; f = f * f * (3 - 2 * f); return lerp(lerp(Hash(i), Hash(i + float2(1, 0)), f.x), lerp(Hash(i + float2(0, 1)), Hash(i + float2(1, 1)), f.x), f.y); }
  void Take(Texture2D A, SamplerState As, Texture2D N, SamplerState Ns, Texture2D M, SamplerState Ms, float2 uv, float2 gx, float2 gy, float bump, out float3 a, out float3 n, out float3 m)
  {
    uv.y = -uv.y; gx.y = -gx.y; gy.y = -gy.y;
    a = A.SampleGrad(As, uv, gx, gy).rgb; m = M.SampleGrad(Ms, uv, gx, gy).rgb; n = UnpackNormalMap(N.SampleGrad(Ns, uv, gx, gy)).xyz; n.xy *= bump; n = normalize(float3(n.xy, max(n.z, 0.05)));
  }
};
FJc J;
float3 p = P.xzy * 0.01, dx = DX.xzy * 0.01 * Map.x, dy = DY.xzy * 0.01 * Map.x, n = normalize(Nrm.xzy), s = float3(n.x < 0 ? -1 : 1, n.y < 0 ? -1 : 1, n.z < 0 ? -1 : 1);
float3 w = pow(abs(n), 8); w /= w.x + w.y + w.z; w = w * (w > 0.02); w /= w.x + w.y + w.z;
float3 q = p * Map.x, axis = Axis, a = 0, m = 0, wn = 0; bool3 g = bool3(axis.z > axis.y, axis.x > axis.z, axis.x > axis.y); if (Map.y < 0.5) g = false;
float3 ca, cn, cm; float2 uv, gx, gy;
[branch] if (w.x > 0)
{
  uv = float2(q.z * s.x, q.y) + Shift.yz; gx = float2(dx.z * s.x, dx.y); gy = float2(dy.z * s.x, dy.y); if (g.x) { uv = uv.yx; gx = gx.yx; gy = gy.yx; }
  J.Take(TexA, TexASampler, TexN, TexNSampler, TexM, TexMSampler, uv, gx, gy, Tune.w, ca, cn, cm); if (g.x) cn.xy = cn.yx;
  a += ca * w.x; m += cm * w.x; wn += float3(cn.z * n.x, cn.y + n.y, cn.x * s.x + n.z) * w.x;
}
[branch] if (w.y > 0)
{
  uv = float2(q.x, q.z * s.y) + Shift.xz; gx = float2(dx.x, dx.z * s.y); gy = float2(dy.x, dy.z * s.y); if (g.y) { uv = uv.yx; gx = gx.yx; gy = gy.yx; }
  J.Take(TexA, TexASampler, TexN, TexNSampler, TexM, TexMSampler, uv, gx, gy, Tune.w, ca, cn, cm); if (g.y) cn.xy = cn.yx;
  [branch] if (Map.z > 0.5)
  {
    float3 ba, bn, bm; const float2x2 R = float2x2(0.8, -0.6, 0.6, 0.8); J.Take(TexA, TexASampler, TexN, TexNSampler, TexM, TexMSampler, mul(R, uv) * 0.83 + float2(0.37, 0.61), mul(R, gx) * 0.83, mul(R, gy) * 0.83, Tune.w, ba, bn, bm); bn.xy = mul(bn.xy, R);
    float k = smoothstep(0.40, 0.60, 0.65 * J.Noise(p.xz * 0.31 + 11) + 0.35 * J.Noise(p.xz * 0.97 + 7.3) + (dot(ba - ca, 0.333)) * 0.5); ca = lerp(ca, ba, k); cn = lerp(cn, bn, k); cm = lerp(cm, bm, k);
  }
  a += ca * w.y; m += cm * w.y; wn += float3(cn.x + n.x, cn.z * n.y, cn.y * s.y + n.z) * w.y;
}
[branch] if (w.z > 0)
{
  uv = float2(q.x * s.z, q.y) + Shift.xy; gx = float2(dx.x * s.z, dx.y); gy = float2(dy.x * s.z, dy.y); if (g.z) { uv = uv.yx; gx = gx.yx; gy = gy.yx; }
  J.Take(TexA, TexASampler, TexN, TexNSampler, TexM, TexMSampler, uv, gx, gy, Tune.w, ca, cn, cm); if (g.z) cn.xy = cn.yx;
  a += ca * w.z; m += cm * w.z; wn += float3(cn.x * s.z + n.x, cn.y + n.y, cn.z * n.z) * w.z;
}
float3 ratio = pow(max(a / Mean, 1e-4), Tune.x); float l = dot(ratio, float3(0.2126, 0.7152, 0.0722));
float3 col = saturate(Target * lerp(l.xxx, ratio, Tune.y)); float rough = clamp(m.g * Tune.z, 0.04, 1), ao = m.r;
float mac = 0.65 * J.Noise(p.xz * 0.11 + p.y * 0.13) + 0.35 * J.Noise(p.xz * 0.31 + 3.7); col *= 1 + Map.w * (mac - 0.5) * 2; rough = saturate(rough + Map.w * 0.6 * (mac - 0.5));
float gk = (1 - smoothstep(0, 1, p.y / max(Grime.x, 1e-3) + (J.Noise(float2(p.x + p.z, p.y * 0.6) * 2.3 + 5) - 0.5) * 0.9)) * (1 - w.y) * Grime.y; col *= lerp(1, float3(0.62, 0.50, 0.38), gk); rough = lerp(rough, 0.95, gk);
if (Under.x > 0 && n.y < -0.3)
{
  float2 h = n.xz; float hl = length(h); h = hl > 1e-3 ? h / hl : float2(1, 0); float d = abs(frac(dot(p.xz, float2(-h.y, h.x)) / Under.x) - 0.5) * Under.x, r = 1 - smoothstep(Under.y * 0.5 - 0.01, Under.y * 0.5 + 0.01, d);
  col = lerp(col, UnderCol, r); rough = lerp(rough, 0.85, r); ao *= 1 - Under.z * (1 - r) * (1 - smoothstep(0, 0.12, d - Under.y * 0.5));
}
OutNormal = normalize(wn).xzy; OutRough = rough; OutAO = ao; OutGlow = Emissive * Glow * (0.6 + 0.8 * l);
return saturate(col * Tint);
"""

GUN = r"""
float3 a = TexA.Sample(TexASampler, UV).rgb, m = TexM.Sample(TexMSampler, UV).rgb, n = UnpackNormalMap(TexN.Sample(TexNSampler, UV)).xyz; n = normalize(float3(n.x * Tune.w, -n.y * Tune.w, max(n.z, 0.05)));
float3 ratio = pow(max(a / Mean, 1e-4), Tune.x); float l = dot(ratio, float3(0.2126, 0.7152, 0.0722)); float3 col = saturate(Target * lerp(l.xxx, ratio, Tune.y)); float rough = clamp(m.g * Tune.z, 0.08, 1);
col = lerp(col, Alt.rgb * (0.55 + 0.9 * dot(col, 0.333)), AltMask * Alt.w); float w = smoothstep(0.42, 0.78, WearMask + (l - 1) * 0.35) * Wear.w; col = lerp(col, Wear.rgb, w * 0.8); col *= lerp(0.55, 1, smoothstep(0, 0.55, AO));
OutNormal = n; OutRough = lerp(rough, WearRM.x, w); OutMetal = lerp(Metal, WearRM.y, w); OutAO = AO; OutGlow = Emissive * Glow; return col;
"""

NOISE = r"""
struct FJn { float H(float2 p) { p = frac(p * float2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return frac((p.x + p.y) * p.x); } float N(float2 p) { float2 i = floor(p), f = p - i; f = f * f * (3 - 2 * f); return lerp(lerp(H(i), H(i + float2(1, 0)), f.x), lerp(H(i + float2(0, 1)), H(i + float2(1, 1)), f.x), f.y); } }; FJn J;
"""


def lin(v, a=1.0):
    return (float(v[0]), float(v[1]), float(v[2]), float(v[3]) if len(v) > 3 else a)


def tex(name):
    t = unreal.load_asset("%s/Textures/%s" % (ROOT, name))
    if not t:
        problem("텍스처가 없다: " + name)
    return t


def step_materials():
    data = read("village.json")
    EAL.make_directory(ROOT + "/Materials")
    any_set = "clay"
    # 1) 사진 재질의 틀
    for two in (False, True):
        g = Graph("M_Photo2" if two else "M_Photo", two_sided=two, tangent_space_normal=False, used_with_instanced_static_meshes=True)
        pos = g.world()
        nrm = g.node(unreal.MaterialExpressionVertexNormalWS)
        ddx, ddy = g.node(unreal.MaterialExpressionDDX, -650), g.node(unreal.MaterialExpressionDDY, -650)
        for d in (ddx, ddy):
            if not MEL.connect_material_expressions(pos, "", d, ""):
                problem("DDX/DDY 를 잇지 못했다")
        inst = [g.node(unreal.MaterialExpressionPerInstanceCustomData3Vector, data_index=i, const_default_value=unreal.LinearColor(*v)) for i, v in ((0, (1, 1, 1, 1)), (3, (0, 1, 0, 1)), (6, (0, 0, 0, 1)))]
        code = PHOTO
        if two:  # 얇은 천과 잎: 뒷면에서는 법선을 뒤집는다
            code = PHOTO.replace("n = normalize(Nrm.xzy)", "n = normalize(Nrm.xzy) * Side")
        pins = {"P": pos, "Nrm": nrm, "DX": ddx, "DY": ddy, "Tint": inst[0], "Axis": inst[1], "Shift": inst[2],
                "TexA": g.texture("TexA", tex(any_set + "_a"), ST.SAMPLERTYPE_COLOR), "TexN": g.texture("TexN", tex(any_set + "_n"), ST.SAMPLERTYPE_NORMAL), "TexM": g.texture("TexM", tex(any_set + "_m"), ST.SAMPLERTYPE_MASKS),
                "Mean": g.vector("Mean", (0.3, 0.3, 0.3, 1)), "Target": g.vector("Target", (0.3, 0.3, 0.3, 1)), "Tune": g.four("Tune", (1, 1, 1, 1)), "Map": g.four("Map", (1, 0, 0, 0)),
                "Grime": g.vector("Grime", (1, 0, 0, 0)), "Under": g.vector("Under", (0, 0, 0, 0)), "UnderCol": g.vector("UnderCol", (0.1, 0.05, 0.03, 1)), "Emissive": g.vector("Emissive", (0, 0, 0, 1)), "Glow": g.scalar("Glow", 1.0)}
        if two:
            pins["Side"] = g.node(unreal.MaterialExpressionTwoSidedSign)
        c = g.custom(code, pins, F3, [("OutNormal", F3), ("OutRough", F1), ("OutAO", F1), ("OutGlow", F3)])
        for pin, prop in (("", MP.MP_BASE_COLOR), ("OutNormal", MP.MP_NORMAL), ("OutRough", MP.MP_ROUGHNESS), ("OutAO", MP.MP_AMBIENT_OCCLUSION), ("OutGlow", MP.MP_EMISSIVE_COLOR)):
            g.out(c, pin, prop)
        g.out(g.scalar("Metal", 0.0), "", MP.MP_METALLIC)
        g.done()
    # 2) 총
    g = Graph("M_Gun", used_with_instanced_static_meshes=True)
    uv = [g.node(unreal.MaterialExpressionTextureCoordinate, coordinate_index=i) for i in range(4)]
    mask = []
    for i in (1, 2, 3):
        k = g.node(unreal.MaterialExpressionComponentMask, -650, r=True, g=False, b=False, a=False)
        MEL.connect_material_expressions(uv[i], "", k, "")
        mask.append(k)
    c = g.custom(GUN, {"UV": uv[0], "AO": mask[0], "WearMask": mask[1], "AltMask": mask[2], "TexA": g.texture("TexA", tex("tile_a"), ST.SAMPLERTYPE_COLOR), "TexN": g.texture("TexN", tex("tile_n"), ST.SAMPLERTYPE_NORMAL), "TexM": g.texture("TexM", tex("tile_m"), ST.SAMPLERTYPE_MASKS),
                       "Mean": g.vector("Mean", (0.1, 0.1, 0.1, 1)), "Target": g.vector("Target", (0.1, 0.1, 0.1, 1)), "Tune": g.four("Tune", (1, 1, 1, 1)), "Wear": g.four("Wear", (1, 1, 1, 0)), "Alt": g.four("Alt", (1, 1, 1, 0)),
                       "WearRM": g.vector("WearRM", (0.5, 0, 0, 0)), "Emissive": g.vector("Emissive", (0, 0, 0, 1)), "Glow": g.scalar("Glow", 0.4), "Metal": g.scalar("Metal", 0.0)}, F3, [("OutNormal", F3), ("OutRough", F1), ("OutMetal", F1), ("OutAO", F1), ("OutGlow", F3)])
    for pin, prop in (("", MP.MP_BASE_COLOR), ("OutNormal", MP.MP_NORMAL), ("OutRough", MP.MP_ROUGHNESS), ("OutMetal", MP.MP_METALLIC), ("OutAO", MP.MP_AMBIENT_OCCLUSION), ("OutGlow", MP.MP_EMISSIVE_COLOR)):
        g.out(c, pin, prop)
    g.done()
    small_materials()
    # 3) 이름마다 하나씩
    for name, m in data["materials"].items():
        if "special" not in m:
            make_photo("MI_" + name, m)
    base = {"contrast": 1.4, "chroma": 0.6, "rough": 1.0, "normal": 1.0, "tilesPerM": 1.5, "grain": False, "breakTiles": False, "grime": [1, 0], "macro": 0.0, "twoSided": False, "emissive": None}
    tile = data["materials"]["ROOF_TILE"]
    make_photo("MI_BRONZE", dict(base, set="tile", mean=tile["mean"], target=[0.13, 0.095, 0.045]), metal=0.75)
    for name, m in data["gunMaterials"].items():
        mi = instance("MI_GUN_" + name, "M_Gun")
        photo_params(mi, m)
        for k, v in (("Wear", m["wear"]), ("Alt", m["alt"]), ("WearRM", [m["wearRough"], m["wearMetal"], 0, 0]), ("Emissive", m["emissive"] or [0, 0, 0])):
            vec(mi, k, lin(v))
        MEL.set_material_instance_scalar_parameter_value(mi, "Metal", float(m["metal"]))
        finish(mi)
    brass = data["gunMaterials"]["BRASS"]
    make_photo("MI_GUN_BRASS_World", dict(base, set=brass["set"], mean=brass["mean"], target=brass["target"], rough=0.6, tilesPerM=20), metal=1.0)


def instance(name, parent):
    path = "%s/Materials/%s" % (ROOT, name)
    mi = unreal.load_asset(path) if EAL.does_asset_exist(path) else TOOLS.create_asset(name, ROOT + "/Materials", unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew())
    MEL.set_material_instance_parent(mi, unreal.load_asset("%s/Materials/%s" % (ROOT, parent)))
    return mi


def vec(mi, name, v):
    MEL.set_material_instance_vector_parameter_value(mi, name, unreal.LinearColor(*v))


def photo_params(mi, m):
    for k, t in (("TexA", "_a"), ("TexN", "_n"), ("TexM", "_m")):
        MEL.set_material_instance_texture_parameter_value(mi, k, tex(m["set"] + t))
    vec(mi, "Mean", lin(m["mean"]))
    vec(mi, "Target", lin(m["target"]))
    vec(mi, "Tune", (m["contrast"], m["chroma"], m["rough"], m["normal"]))


def finish(mi):
    MEL.update_material_instance(mi)
    EAL.save_loaded_asset(mi)


def make_photo(name, m, metal=0.0):
    mi = instance(name, "M_Photo2" if m["twoSided"] else "M_Photo")
    photo_params(mi, m)
    u = m.get("under")
    vec(mi, "Map", (m["tilesPerM"], 1.0 if m["grain"] else 0.0, 1.0 if m["breakTiles"] else 0.0, m["macro"]))
    vec(mi, "Grime", (m["grime"][0], m["grime"][1], 0, 0))
    vec(mi, "Under", (u["pitch"], u["width"], u["ao"], 0) if u else (0, 0, 0, 0))
    if u:
        vec(mi, "UnderCol", lin(u["color"]))
    vec(mi, "Emissive", lin(m["emissive"] or [0, 0, 0]))
    MEL.set_material_instance_scalar_parameter_value(mi, "Metal", metal)
    finish(mi)


def small_materials():
    D, B, S = unreal.MaterialDomain, unreal.BlendMode, unreal.MaterialShadingModel
    # 창호지: 빛이 배어 나오는 얇은 종이
    g = Graph("MI_HANJI", two_sided=True, shading_model=S.MSM_TWO_SIDED_FOLIAGE, used_with_instanced_static_meshes=True)
    c = g.custom(NOISE + "float3 p = P.xzy * 0.01; float2 q = float2(p.x + p.z, p.y); float f = J.N(q * float2(18, 90)) * 0.5 + J.N(q * float2(120, 14)) * 0.3 + J.N(q * 3) * 0.2; float3 c = float3(0.76, 0.71, 0.60) * (0.90 + 0.16 * f); OutThrough = float3(0.62, 0.46, 0.27) * (0.75 + 0.4 * f); return c;", {"P": g.world()}, F3, [("OutThrough", F3)])
    g.out(c, "", MP.MP_BASE_COLOR)
    g.out(c, "OutThrough", MP.MP_SUBSURFACE_COLOR)
    g.out(g.scalar("Rough", 0.92), "", MP.MP_ROUGHNESS)
    g.done()
    # 파편
    g = Graph("M_Debris", used_with_instanced_static_meshes=True)
    col, hot = g.node(unreal.MaterialExpressionPerInstanceCustomData3Vector, data_index=0), g.node(unreal.MaterialExpressionPerInstanceCustomData, data_index=3)
    c = g.custom("OutGlow = Col * Hot; return Col;", {"Col": col, "Hot": hot}, F3, [("OutGlow", F3)])
    g.out(c, "", MP.MP_BASE_COLOR)
    g.out(c, "OutGlow", MP.MP_EMISSIVE_COLOR)
    g.out(g.scalar("Rough", 0.9), "", MP.MP_ROUGHNESS)
    g.done()
    # 먼지
    g = Graph("M_Dust", blend_mode=B.BLEND_TRANSLUCENT, two_sided=True, used_with_instanced_static_meshes=True, translucency_lighting_mode=unreal.TranslucencyLightingMode.TLM_VOLUMETRIC_NON_DIRECTIONAL)
    col, fade, seed, uv = g.node(unreal.MaterialExpressionPerInstanceCustomData3Vector, data_index=0), g.node(unreal.MaterialExpressionPerInstanceCustomData, data_index=3), g.node(unreal.MaterialExpressionPerInstanceCustomData, data_index=4), g.node(unreal.MaterialExpressionTextureCoordinate)
    c = g.custom(NOISE + "float2 q = UV * 2 - 1; float r = length(q), k = J.N(UV * 3 + Seed * 37) * 0.6 + J.N(UV * 7 + Seed * 91) * 0.4; OutAlpha = saturate(smoothstep(1, 0.1, r + (k - 0.5) * 0.7) * Fade); return Col;", {"Col": col, "Fade": fade, "Seed": seed, "UV": uv}, F3, [("OutAlpha", F1)])
    g.out(c, "", MP.MP_BASE_COLOR)
    g.out(c, "OutAlpha", MP.MP_OPACITY)
    g.done()
    # 총구 불꽃, 예광
    g = Graph("M_Flash", blend_mode=B.BLEND_ADDITIVE, shading_model=S.MSM_UNLIT, two_sided=True)
    c = g.custom(NOISE + "float2 q = UV * 2 - 1; float r = length(q), a = atan2(q.y, q.x), k = 0.45 + 0.55 * J.N(float2(a * 2.6 + 9, T * 60)); float f = saturate(1 - r / k), core = saturate(1 - r * 3.2); return (float3(1, 0.48, 0.14) * f * f * 26 + float3(1, 0.85, 0.6) * core * 60) * smoothstep(1, 0.8, r);", {"UV": g.node(unreal.MaterialExpressionTextureCoordinate), "T": g.node(unreal.MaterialExpressionTime)}, F3)
    g.out(c, "", MP.MP_EMISSIVE_COLOR)
    g.done()
    g = Graph("M_Tracer", blend_mode=B.BLEND_ADDITIVE, shading_model=S.MSM_UNLIT, used_with_instanced_static_meshes=True)
    g.out(g.vector("Color", (14, 7, 2, 1)), "", MP.MP_EMISSIVE_COLOR)
    g.done()
    # 조준경 유리: 멀리 맺히는 붉은 점
    g = Graph("MI_GUN_GLASS", blend_mode=B.BLEND_ADDITIVE, shading_model=S.MSM_UNLIT, two_sided=True)
    to = g.node(unreal.MaterialExpressionTransform, -600, transform_source_type=unreal.MaterialVectorCoordTransformSource.TRANSFORMSOURCE_WORLD, transform_type=unreal.MaterialVectorCoordTransform.TRANSFORM_LOCAL)
    MEL.connect_material_expressions(g.node(unreal.MaterialExpressionCameraVectorWS), "", to, "")
    c = g.custom("float3 d = -normalize(Cam); float2 a = d.xz / max(-d.y, 1e-3); float r = length(a), w = fwidth(r); return float3(1, 0.06, 0.03) * (smoothstep(0.0030 + w, 0.0030, r) * 22 + smoothstep(w * 1.5 + 0.0008, 0, abs(r - 0.022)) * 5) + float3(0.002, 0.004, 0.006);", {"Cam": to}, F3)
    g.out(c, "", MP.MP_EMISSIVE_COLOR)
    g.done()
    # 솔잎과 풀: 구멍 뚫린 판. 얇아서 해를 등진 쪽도 조금 비쳐 밝다. 뒷면이라고 법선을 뒤집지 않는다
    for name, boost, clip in (("PINE", (2.0, 2.15, 1.7, 1), 0.33), ("GRASS", (1, 1, 1, 1), 0.42)):
        t = name.lower()
        g = Graph("MI_" + name, two_sided=True, blend_mode=B.BLEND_MASKED, shading_model=S.MSM_TWO_SIDED_FOLIAGE, opacity_mask_clip_value=clip, used_with_instanced_static_meshes=True)
        pins = {"UV": g.node(unreal.MaterialExpressionTextureCoordinate), "Side": g.node(unreal.MaterialExpressionTwoSidedSign), "TexA": g.texture("TexA", tex(t + "_a"), ST.SAMPLERTYPE_COLOR), "Boost": g.vector("Boost", boost)}
        code = "float4 a = TexA.Sample(TexASampler, UV); float3 c = saturate(a.rgb * Boost); OutMask = a.a; OutThrough = c * float3(0.55, 0.60, 0.30); OutNormal = %s * Side; return c;"
        if name == "PINE":
            pins["TexN"] = g.texture("TexN", tex("pine_n"), ST.SAMPLERTYPE_NORMAL)
        c = g.custom(code % ("UnpackNormalMap(TexN.Sample(TexNSampler, UV)).xyz * float3(1, -1, 1)" if name == "PINE" else "float3(0, 0, 1)"), pins, F3, [("OutMask", F1), ("OutThrough", F3), ("OutNormal", F3)])
        for pin, prop in (("", MP.MP_BASE_COLOR), ("OutMask", MP.MP_OPACITY_MASK), ("OutThrough", MP.MP_SUBSURFACE_COLOR), ("OutNormal", MP.MP_NORMAL)):
            g.out(c, pin, prop)
        g.out(g.scalar("Rough", 0.92), "", MP.MP_ROUGHNESS)
        g.done()
    # 탄흔
    g = Graph("M_Hole", material_domain=D.MD_DEFERRED_DECAL, blend_mode=B.BLEND_TRANSLUCENT)
    c = g.custom(NOISE + "float2 q = UV * 2 - 1; float r = length(q), a = atan2(q.y, q.x), k = J.N(float2(a * 3 + 9, 3)) * 0.5 + J.N(UV * 9) * 0.5; float hole = 1 - smoothstep(0.20, 0.27, r + (k - 0.5) * 0.12), rim = (1 - smoothstep(0.35, 0.95, r + (k - 0.5) * 0.9)) * (1 - hole); OutAlpha = saturate(hole + rim * 0.85); OutRough = 0.95; return lerp(Rim * (0.7 + 0.6 * k), 0.004, hole);", {"UV": g.node(unreal.MaterialExpressionTextureCoordinate), "Rim": g.vector("Rim", (0.4, 0.3, 0.2, 1))}, F3, [("OutAlpha", F1), ("OutRough", F1)])
    for pin, prop in (("", MP.MP_BASE_COLOR), ("OutAlpha", MP.MP_OPACITY), ("OutRough", MP.MP_ROUGHNESS)):
        g.out(c, pin, prop)
    g.done()
    for name, rim in (("Wood", (0.42, 0.28, 0.15, 1)), ("Stone", (0.45, 0.43, 0.40, 1)), ("Earth", (0.30, 0.21, 0.13, 1)), ("Soft", (0.10, 0.08, 0.06, 1))):
        mi = instance("MI_Hole_" + name, "M_Hole")
        vec(mi, "Rim", rim)
        finish(mi)


# ---------------------------------------------------------------- 단계
def step_data():
    """게임이 돌 때 읽는 표. 패키지에도 그대로 들어간다"""
    to = os.path.join(PROJECT, "Content", "Data")
    os.makedirs(to, exist_ok=True)
    for f in ("ballistics.bin", "nav.bin", "village.json", "actors/enemy.json", "actors/enemy_pose.bin"):
        shutil.copyfile(os.path.join(IMPORT, *f.split("/")), os.path.join(to, os.path.basename(f)))


def step_textures():
    folder = os.path.join(IMPORT, "tex")
    names = sorted(f[:-4] for f in os.listdir(folder) if f.endswith(".jpg") and not f.endswith("_h.jpg"))
    jobs = [(os.path.join(folder, n + ".jpg"), ROOT + "/Textures", n) for n in names if not EAL.does_asset_exist("%s/Textures/%s" % (ROOT, n))]
    leaves = ["pine_a", "pine_n", "grass_a"]
    jobs += [(os.path.join(IMPORT, n + ".png"), ROOT + "/Textures", n) for n in leaves if not EAL.does_asset_exist("%s/Textures/%s" % (ROOT, n))]
    names += leaves
    import_files(jobs)
    kinds = {"a": (unreal.TextureCompressionSettings.TC_BC7, True), "n": (unreal.TextureCompressionSettings.TC_NORMALMAP, False), "m": (unreal.TextureCompressionSettings.TC_MASKS, False)}
    for n in names:
        t = tex(n)
        if not t:
            continue
        comp, srgb = kinds[n[-1]]
        for k, v in (("compression_settings", comp), ("srgb", srgb), ("flip_green_channel", False), ("virtual_texture_streaming", False)):
            if t.get_editor_property(k) != v:
                t.set_editor_property(k, v)
        EAL.save_loaded_asset(t)


def nanite(mesh, on, foliage=False):
    sub = unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem)
    s = sub.get_nanite_settings(mesh)
    if s.get_editor_property("enabled") != on:
        s.set_editor_property("enabled", on)
        sub.set_nanite_settings(mesh, s, True)


def import_meshes(rows, sub, folder, materials, dense=True):
    old, jobs = stamps(), []
    for r in rows:
        path = os.path.join(IMPORT, folder, r["name"] + ".glb")
        if old.get(r["name"]) != sign(path) or not EAL.does_asset_exist("%s/%s/%s" % (ROOT, sub, r["name"])):
            jobs.append((r, path))
    log("%s: 전체 %d, 새로 가져올 것 %d" % (sub, len(rows), len(jobs)))
    where = (lambda n: "%s/%s/src_%s" % (ROOT, sub, n)) if materials else (lambda n: "%s/%s" % (ROOT, sub))
    got = import_files([(p, where(r["name"]), r["name"]) for r, p in jobs], pipeline(materials, dense), 1 if materials else 40)
    good = 0
    for r, path in jobs:
        mesh = settle(got.get(r["name"], []), unreal.StaticMesh, "%s/%s/%s" % (ROOT, sub, r["name"]))
        if mesh and check_box(mesh, r, r["name"]):
            nanite(mesh, dense)
            old[r["name"]] = sign(path)
            good += 1
    save_stamps(old)
    EAL.save_directory("%s/%s" % (ROOT, sub))
    log("%s: 맞게 들어온 것 %d / %d" % (sub, good, len(jobs)))


def step_meshes():
    data = read("village.json")
    import_meshes(data["meshes"], "Meshes", "meshes", False)
    import_meshes(data["foliage"], "Meshes", "meshes", False, dense=False)
    got = import_files([(os.path.join(IMPORT, "collision.glb"), ROOT + "/Meshes", "SM_Collision")], pipeline(False, False))
    mesh = settle(got.get("SM_Collision", []), unreal.StaticMesh, ROOT + "/Meshes/SM_Collision")
    if mesh:
        nanite(mesh, False)
        mesh.get_editor_property("body_setup").set_editor_property("collision_trace_flag", unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)
        EAL.save_loaded_asset(mesh)


def step_models():
    import_meshes(read("models.json")["meshes"], "Models", "models", True)


def step_actors():
    folder = os.path.join(IMPORT, "actors")
    to = ROOT + "/Actors"
    parts = ["SM_Carbine_" + p for p in ("Body", "Mag", "Bolt", "ArmL", "ArmR", "Glass")]
    got = import_files([(os.path.join(folder, p + ".glb"), to, p) for p in parts], pipeline(False, False))
    for p in parts:
        mesh = settle(got.get(p, []), unreal.StaticMesh, "%s/%s" % (to, p))
        if not mesh:
            continue
        nanite(mesh, False)
        for i, slot in enumerate(mesh.get_editor_property("static_materials")):
            names = [str(slot.get_editor_property(k)) for k in ("material_slot_name", "imported_material_slot_name")]
            key = next((n for n in names if n.startswith("GUN_")), None)
            mi = unreal.load_asset("%s/Materials/MI_%s" % (ROOT, key)) if key else None
            if mi:
                mesh.set_material(i, mi)
            else:
                problem("%s 의 %d번째 재질 칸 이름을 모르겠다: %s" % (p, i, names))
        EAL.save_loaded_asset(mesh)
    got = import_files([(os.path.join(folder, "SK_Enemy.glb"), to + "/Enemy", "SK_Enemy")], pipeline(True, False, True))
    body = settle(got.get("SK_Enemy", []), unreal.SkeletalMesh, to + "/SK_Enemy")
    if body:
        b, want = body.get_bounds(), read("actors", "enemy.json")
        low, high = b.origin.z - b.box_extent.z, b.origin.z + b.box_extent.z
        if abs(high - want["max"][2]) > 8 or abs(low - want["min"][2]) > 8:
            problem("인물의 키가 다르다: 언리얼 %.1f..%.1f cm, 원래 %.1f..%.1f" % (low, high, want["min"][2], want["max"][2]))
    EAL.save_directory(to)


def step_audio():
    folder = os.path.join(IMPORT, "actors")
    names = sorted(f[:-4] for f in os.listdir(folder) if f.endswith(".wav"))
    import_files([(os.path.join(folder, n + ".wav"), ROOT + "/Audio", n) for n in names])
    EAL.save_directory(ROOT + "/Audio")


def step_level():
    path = ROOT + "/Pimat"
    levels, actors = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem), unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    if EAL.does_asset_exist(path):
        levels.load_level(path)
        for a in actors.get_all_level_actors():
            if isinstance(a, (unreal.JcVillage, unreal.PlayerStart)):
                actors.destroy_actor(a)
    else:
        levels.new_level(path)
    village = actors.spawn_actor_from_class(unreal.JcVillage, unreal.Vector(0, 0, 0), unreal.Rotator(0, 0, 0))
    count = village.rebuild()
    if count <= 0:
        problem("마을에 없는 모양이나 재질이 있다 (%d). 위의 빨간 줄을 보라" % -count)
    s = read("village.json")["spawn"]["in"]
    start = actors.spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(s["at"][0], s["at"][1], s["at"][2] + 100), unreal.Rotator(0, 0, 0))
    start.set_actor_rotation(unreal.Rotator(roll=0, pitch=0, yaw=s["yaw"]), False)
    levels.save_current_level()
    log("맵 저장: %s, 자리 %d" % (path, count))


def run(only=None):
    del problems[:]
    if not os.path.exists(os.path.join(IMPORT, "village.json")):
        problem("Import 폴더가 비어 있다. 저장소 폴더에서 node unreal/tools/export.mjs, actors.mjs, fetch.mjs 를 먼저 돌려야 한다")
        return False
    for s in STEPS:
        if only and s not in only:
            continue
        log("단계: " + s)
        try:
            globals()["step_" + s]()
        except Exception as e:
            import traceback
            problem("%s 단계가 멈췄다: %s\n%s" % (s, e, traceback.format_exc()))
            break
    log("끝. 문제 %d건" % len(problems))
    for p in problems[:40]:
        unreal.log_warning("[JC]  - " + p.split("\n")[0])
    return not problems


if __name__ == "__main__":
    run()
