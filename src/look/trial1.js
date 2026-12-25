/**
 * src/look/trial1.js: 마당 시험 룩의 값 (데이터만).
 *
 * photo: { set 사진 묶음(materials/photo/), lum 목표 휘도(선형), tint 목표 색(선형, 비율만 쓴다. 없으면 사진 평균색),
 *          contrast 무늬 대비, chroma 채도 배율, rough 거칠기 배율, normal 노멀 세기 }
 * shader: 표면 셰이더 옵션 덮어쓰기. scale = 1 / 사진 한 장이 덮는 길이(m).
 */
import * as THREE from 'three';

const C = (hex) => new THREE.Color(hex);
const lin = (hex) => C(hex).toArray(); // sRGB 16진 → 선형 [r,g,b]
const GRIME = { height: 0.7, amount: 0.55, color: { r: 0.62, g: 0.50, b: 0.38 } };

export const TRIAL1 = Object.freeze({
  materials: {
    // 마당: 마사토(화강암이 삭은 굵은 모래). 관아 마당의 바탕이다
    PACKED_DIRT: { photo: { set: 'dirt', lum: 0.235, tint: lin(0xb3a289), contrast: 1.35, chroma: 1.0, normal: 1.0 },
      shader: { scale: 1 / 2.0, pomScale: 0.014, macro: 0.30, photo: { breakTiles: true } } },
    // 다듬은 화강석 (석등, 정료대, 초석)
    GRANITE: { photo: { set: 'hewn', lum: 0.33, tint: lin(0xaaa79f), contrast: 0.7, chroma: 0.8, rough: 1.2, normal: 1.0 },
      shader: { scale: 1 / 0.8, pom: false, macro: 0.08, wearColor: C(0xb4b1a8), wearAmount: 0.35, photo: { grime: GRIME } } },
    // 기둥·도리·서까래: 석간주(산화철 붉은 칠)가 바랜 나무
    WOOD_COLUMN: { photo: { set: 'timber', lum: 0.105, tint: lin(0x82503c), contrast: 0.8, chroma: 0.85, rough: 1.5, normal: 0.8 },
      shader: { scale: 1 / 0.8, wearColor: C(0x8a745c), wearAmount: 0.35, photo: { grain: true } } },
    WOOD_PLANK: { photo: { set: 'plank', lum: 0.17, tint: lin(0x8c7256), contrast: 1.0, chroma: 0.9, rough: 1.2, normal: 1.0 },
      shader: { scale: 1 / 1.6, wearColor: C(0xa08a6c), wearAmount: 0.3, photo: { grain: true } } },
    WOOD_LATTICE: { photo: { set: 'timber', lum: 0.10, tint: lin(0x6d5540), contrast: 0.7, chroma: 0.8, rough: 1.5, normal: 0.6 },
      shader: { scale: 1 / 0.6, photo: { grain: true } } },
    ROOF_TILE: { photo: { set: 'tile', lum: 0.085, tint: lin(0x53565a), contrast: 1.6, chroma: 0.6, rough: 1.45, normal: 1.2 },
      shader: { scale: 1 / 1.2, pom: false, macro: 0.25, photo: {} } },
    EARTH_WALL: { photo: { set: 'clay', lum: 0.30, tint: lin(0xa98f6c), contrast: 1.1, chroma: 0.9, normal: 1.0 },
      shader: { scale: 1 / 2.0, pom: false, macro: 0.12, photo: { grime: GRIME } } },
    ROOF_SOIL: { photo: { set: 'clay', lum: 0.36, tint: lin(0xb9ab92), contrast: 0.8, chroma: 0.8, normal: 0.6 },
      shader: { scale: 1 / 2.0, underColor: C(0x6f4a37), photo: {} } },
    PLASTER: { photo: { set: 'plaster', lum: 0.55, tint: lin(0xd9d2c3), contrast: 0.45, chroma: 0.7, rough: 1.5, normal: 0.7 },
      shader: { scale: 1 / 1.6, macro: 0.08, wearColor: C(0xa08a68), wearAmount: 0.4, photo: { grime: GRIME } } },
    THATCH: { photo: { set: 'thatch', lum: 0.24, tint: lin(0xa08c62), contrast: 1.0, chroma: 0.9 },
      shader: { scale: 1 / 0.9, pom: false, photo: {} } },
    // 단청: 바탕을 뇌록(회록)으로. 관아 단청의 바탕색이다. 합성 무늬는 그대로 쓴다
    DANCHEONG: { recipe: { gain: 1.0, colA: C(0x4d6b58), colB: C(0x8a3a26), colC: C(0xc8a24a), colD: C(0xe2dccd) }, shader: {} },
  },
  /** 같은 표면 태그 안의 겉모습 갈래: of = 표면 태그 */
  variants: {
    GRANITE_WALL: { of: 'GRANITE', photo: { set: 'wall', lum: 0.27, tint: lin(0x9a958a), contrast: 1.0, chroma: 0.9, normal: 1.0 },
      shader: { scale: 1 / 1.9, pom: true, pomScale: 0.03, wear: false, macro: 0.15, groundAo: false, photo: { grime: GRIME } } },
    GRANITE_BLOCK: { of: 'GRANITE', photo: { set: 'block', lum: 0.33, tint: lin(0xa8a59c), contrast: 0.9, chroma: 0.8, normal: 1.0 },
      shader: { scale: 1 / 1.96, pom: true, pomScale: 0.018, wearColor: C(0xb4b1a8), wearAmount: 0.3, macro: 0.10, photo: { grime: GRIME } } },
  },
  assign: [
    [/^wall_g_/, 'GRANITE_WALL'],
    [/_kidan$|_step\d?$|_plinth$|^gate_jamb|^pond_rim|_jukdam$|^well$|_agungi$/, 'GRANITE_BLOCK'],
  ],
  /** 1인칭 총과 손 (gun/_build.mjs 가 만든 묶음별). metal 금속성, wear 모서리 마모색 */
  gunMaterials: {
    STEEL: { photo: { set: 'tile', lum: 0.055, tint: lin(0x3c3f43), contrast: 1.8, chroma: 0.5, rough: 0.78, normal: 1.0 }, metal: 0.75, wear: { color: C(0x9a9c9e), rough: 0.32, metal: 1.0 } },
    BRIGHT: { photo: { set: 'tile', lum: 0.30, tint: lin(0x9a9a98), contrast: 1.6, chroma: 0.5, rough: 0.62, normal: 0.8 }, metal: 0.95, wear: null },
    POLY: { photo: { set: 'tile', lum: 0.045, tint: lin(0x35373a), contrast: 1.5, chroma: 0.5, rough: 1.15, normal: 0.8 }, metal: 0.0, wear: { color: C(0x6b6d70), rough: 0.6, metal: 0.0 } },
    // 옻칠: 붉은 기가 도는 짙은 밤색, 매끈하다
    WOOD: { photo: { set: 'lacquer', lum: 0.045, tint: lin(0x6a2a1a), contrast: 1.0, chroma: 0.9, rough: 0.62, normal: 0.7 }, metal: 0.0, wear: { color: C(0x7d5434), rough: 0.6, metal: 0.0 } },
    BRASS: { photo: { set: 'tile', lum: 0.40, tint: lin(0xc09a52), contrast: 1.7, chroma: 1.0, rough: 0.62, normal: 0.8 }, metal: 1.0, wear: { color: C(0xe6c987), rough: 0.25, metal: 1.0 } },
    LEATHER: { photo: { set: 'leather', lum: 0.026, tint: lin(0x3d322b), contrast: 1.2, chroma: 0.7, rough: 0.95, normal: 1.6 }, metal: 0.0, wear: null },
    // 무명 소매. 보조색 = 쪽빛 토시
    CLOTH: { photo: { set: 'linen', lum: 0.50, tint: lin(0xd8d0c0), contrast: 1.3, chroma: 0.6, rough: 1.2, normal: 1.4 }, metal: 0.0, wear: null, alt: C(0x26344a) },
  },
  /** 총을 보는 화각(도). 월드 화각(70)으로 그리면 코앞의 총이 늘어나 보인다 */
  gunFov: 54,
  /** 허리 자세에서 더하는 위치 (m). 조준 자세에는 0 */
  gunHip: [-0.035, 0.030, -0.03],
  sky: {
    /** 하늘 산란광 / 태양 직사광(수평면) 비: 맑은 낮 0.2, 구름 낀 낮 0.5 안팎. 그늘이 읽히는 쪽으로 잡았다 */
    /** 하늘 사진의 어두운 천정을 들어 올리는 지수 (1 = 원본). 고도 1.5km 남아공의 짙은 하늘을 한국 하늘 쪽으로 옮긴다 */
    lift: 0.62,
    diffuseRatio: 0.44,
    /** 마당이 되쏘는 빛: 처마 밑과 공포를 아래에서 밝힌다. 0.6 = 건물 그늘 몫을 뺀 값 */
    groundAlbedo: lin(0xb7a487), groundVisible: 0.6,
    envDesat: 0.25,
    /** 먼 산 봉우리 [방위(도, 0=북), 높이(도), 폭(도)]: 북서에 주산, 북동에 낮은 봉 */
    peaks: [[-40, 12.0, 13], [-18, 7.5, 12], [20, 8.0, 15], [44, 6.0, 14]],
  },
});
