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
    /* 소품 (props.js). 표면 태그가 없다: 눈에만 보인다. of 는 셰이더 기본값을 빌려 올 재질 */
    PAVING: { of: 'GRANITE', photo: { set: 'hewn', lum: 0.27, tint: lin(0xa39c90), contrast: 0.9, chroma: 0.8, rough: 1.2, normal: 1.0 }, shader: { scale: 1 / 1.1, pom: false, wear: false, macro: 0.12, photo: {} } },
    TIMBER: { of: 'WOOD_COLUMN', photo: { set: 'timber', lum: 0.16, tint: lin(0x86705a), contrast: 1.0, chroma: 0.8, rough: 1.4, normal: 1.0 }, shader: { scale: 1 / 0.7, wear: false, photo: { grain: true } } },
    BARK: { of: 'WOOD_COLUMN', photo: { set: 'wall', lum: 0.11, tint: lin(0x7d5038), contrast: 1.4, chroma: 0.8, rough: 1.4, normal: 1.6 }, shader: { scale: 1 / 1.3, wear: false, photo: {} } },
    STRAW: { of: 'THATCH', photo: { set: 'thatch', lum: 0.34, tint: lin(0xbfa368), contrast: 1.1, chroma: 0.95 }, shader: { scale: 1 / 0.7, pom: false, photo: {} } },
    JAR: { of: 'GRANITE', photo: { set: 'tile', lum: 0.040, tint: lin(0x4a3024), contrast: 1.6, chroma: 0.8, rough: 0.50, normal: 0.6 }, shader: { scale: 1 / 0.9, pom: false, wear: false, photo: {} } },
    IRON: { of: 'GRANITE', photo: { set: 'tile', lum: 0.030, tint: lin(0x3a3634), contrast: 1.6, chroma: 0.6, rough: 1.0, normal: 1.0 }, shader: { scale: 1 / 0.6, pom: false, wear: false, photo: {} } },
    CHAR: { of: 'WOOD_COLUMN', photo: { set: 'timber', lum: 0.022, tint: lin(0x2c2724), contrast: 1.2, chroma: 0.5, rough: 1.5, normal: 1.2 }, shader: { scale: 1 / 0.4, wear: false, photo: { grain: true } } },
    SILK_RED: { of: 'THATCH', double: true, photo: { set: 'linen', lum: 0.095, tint: lin(0xa3261c), contrast: 0.9, chroma: 1.1, rough: 1.0, normal: 0.8 }, shader: { scale: 1 / 0.8, pom: false, macro: 0.05, photo: {} } },
    SILK_BLUE: { of: 'THATCH', double: true, photo: { set: 'linen', lum: 0.060, tint: lin(0x24457c), contrast: 0.9, chroma: 1.1, rough: 1.0, normal: 0.8 }, shader: { scale: 1 / 0.8, pom: false, macro: 0.05, photo: {} } },
    SILK_GOLD: { of: 'THATCH', double: true, photo: { set: 'linen', lum: 0.33, tint: lin(0xd9a53a), contrast: 0.8, chroma: 1.0, rough: 0.9, normal: 0.6 }, shader: { scale: 1 / 0.8, pom: false, macro: 0.05, photo: {} } },
    // 청사초롱: 붉은 몸에 푸른 단. 불을 켜면 비단이 안에서 비친다
    FELT: { of: 'THATCH', double: true, photo: { set: 'linen', lum: 0.022, tint: lin(0x24242c), contrast: 0.9, chroma: 0.8, rough: 1.0, normal: 0.9 }, shader: { scale: 1 / 0.6, pom: false, macro: 0.05, photo: {} } },
    BOOT: { of: 'THATCH', photo: { set: 'leather', lum: 0.045, tint: lin(0x4a3a30), contrast: 1.2, chroma: 0.8, rough: 0.8, normal: 1.0 }, shader: { scale: 1 / 0.4, pom: false, macro: 0.05, photo: {} } },
    COTTON: { of: 'THATCH', double: true, photo: { set: 'linen', lum: 0.50, tint: lin(0xe0d8c6), contrast: 0.9, chroma: 0.9, rough: 1.0, normal: 0.8 }, shader: { scale: 1 / 0.8, pom: false, macro: 0.05, photo: {} } },
    MEJU: { of: 'EARTH_WALL', photo: { set: 'clay', lum: 0.13, tint: lin(0x8a5a34), contrast: 1.8, chroma: 0.9, rough: 1.0, normal: 1.6 }, shader: { scale: 1 / 0.5, pom: false, wear: false, photo: {} } },
    GREENS: { of: 'THATCH', photo: { set: 'thatch', lum: 0.11, tint: lin(0x66683c), contrast: 1.3, chroma: 0.9 }, shader: { scale: 1 / 0.5, pom: false, photo: {} } },
    /* 초가 마을 (maps/). 이엉은 해마다 덧덮으므로 새 짚과 묵은 짚이 섞인다 */
    MUD: { of: 'EARTH_WALL', photo: { set: 'clay', lum: 0.27, tint: lin(0xa9865c), contrast: 1.5, chroma: 1.0, normal: 1.3 }, shader: { scale: 1 / 1.5, pom: false, macro: 0.20, photo: { grime: GRIME } } },
    THATCH_NEW: { of: 'THATCH', photo: { set: 'thatch', lum: 0.36, tint: lin(0xc6a662), contrast: 1.1, chroma: 0.95 }, shader: { scale: 1 / 0.9, pom: false, macro: 0.15, photo: {} } },
    THATCH_OLD: { of: 'THATCH', photo: { set: 'thatch', lum: 0.17, tint: lin(0x8b8068), contrast: 1.2, chroma: 0.8 }, shader: { scale: 1 / 0.9, pom: false, macro: 0.30, photo: {} } },
    TWIG: { of: 'WOOD_COLUMN', photo: { set: 'timber', lum: 0.115, tint: lin(0x6f6152), contrast: 1.5, chroma: 0.8, rough: 1.5, normal: 1.6 }, shader: { scale: 1 / 0.55, wear: false, macro: 0.2, photo: { grain: true } } },
    LEAF: { of: 'THATCH', double: true, photo: { set: 'linen', lum: 0.30, tint: lin(0xb98a55), contrast: 0.5, chroma: 1.0, rough: 1.1, normal: 0.3 }, shader: { scale: 1 / 0.3, pom: false, macro: 0, photo: {} } },
    ROPE: { of: 'THATCH', photo: { set: 'thatch', lum: 0.15, tint: lin(0x8a7450), contrast: 1.2, chroma: 0.9 }, shader: { scale: 1 / 0.4, pom: false, photo: {} } },
    CORN: { of: 'THATCH', photo: { set: 'clay', lum: 0.34, tint: lin(0xd29a2e), contrast: 1.4, chroma: 1.1, normal: 1.4 }, shader: { scale: 1 / 0.2, pom: false, photo: {} } },
    GRAIN: { of: 'THATCH', photo: { set: 'dirt', lum: 0.42, tint: lin(0xd9c48e), contrast: 1.2, chroma: 1.0, normal: 1.2 }, shader: { scale: 1 / 0.3, pom: false, photo: {} } },
    PEPPER: { of: 'THATCH', photo: { set: 'lacquer', lum: 0.085, tint: lin(0xa81d12), contrast: 1.2, chroma: 1.1, rough: 0.8, normal: 0.8 }, shader: { scale: 1 / 0.2, pom: false, photo: {} } },
    GOURD: { of: 'THATCH', photo: { set: 'plaster', lum: 0.42, tint: lin(0xc9cf9a), contrast: 0.8, chroma: 0.9, rough: 0.7, normal: 0.4 }, shader: { scale: 1 / 0.6, pom: false, photo: {} } },
    FRUIT: { of: 'THATCH', photo: { set: 'plaster', lum: 0.22, tint: lin(0xd9571a), contrast: 0.6, chroma: 1.0, rough: 0.5, normal: 0.3 }, shader: { scale: 1 / 0.2, pom: false, photo: {} } },
    FISH: { of: 'THATCH', photo: { set: 'leather', lum: 0.24, tint: lin(0xa58c66), contrast: 1.2, chroma: 0.8, rough: 0.7, normal: 1.0 }, shader: { scale: 1 / 0.3, pom: false, photo: {} } },
    PORCELAIN: { of: 'GRANITE', photo: { set: 'plaster', lum: 0.62, tint: lin(0xe6e6de), contrast: 0.3, chroma: 0.5, rough: 0.35, normal: 0.1 }, shader: { scale: 1 / 0.5, pom: false, wear: false, photo: {} } },
    RAMIE: { of: 'THATCH', double: true, photo: { set: 'linen', lum: 0.36, tint: lin(0xcdb98c), contrast: 0.9, chroma: 0.9, rough: 1.0, normal: 0.8 }, shader: { scale: 1 / 0.8, pom: false, macro: 0.05, photo: {} } },
    INDIGO: { of: 'THATCH', double: true, photo: { set: 'linen', lum: 0.095, tint: lin(0x3a5678), contrast: 0.9, chroma: 0.9, rough: 1.0, normal: 0.8 }, shader: { scale: 1 / 0.8, pom: false, macro: 0.05, photo: {} } },
    LAMP_RED: { of: 'THATCH', emissive: [1.0, 0.17, 0.035], photo: { set: 'linen', lum: 0.13, tint: lin(0xb52a1e), contrast: 0.7, chroma: 1.0, rough: 1.0, normal: 0.5 }, shader: { scale: 1 / 0.3, pom: false, macro: 0, photo: {} } },
    LAMP_BLUE: { of: 'THATCH', emissive: [0.03, 0.10, 0.30], photo: { set: 'linen', lum: 0.070, tint: lin(0x25508c), contrast: 0.7, chroma: 1.0, rough: 1.0, normal: 0.5 }, shader: { scale: 1 / 0.3, pom: false, macro: 0, photo: {} } },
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
    // 나전(자개): 청록으로 어른거리는 전복 껍데기. 밤에는 불빛처럼 읽힌다
    NACRE: { emissive: [0.05, 0.62, 0.60], photo: { set: 'plaster', lum: 0.42, tint: lin(0xa8d8d0), contrast: 1.2, chroma: 1.0, rough: 0.28, normal: 0.5 }, metal: 0.1, wear: null },
    LEATHER: { photo: { set: 'leather', lum: 0.026, tint: lin(0x3d322b), contrast: 1.2, chroma: 0.7, rough: 0.95, normal: 1.6 }, metal: 0.0, wear: null },
    // 무명 소매. 보조색 = 쪽빛 토시
    CLOTH: { photo: { set: 'linen', lum: 0.50, tint: lin(0xd8d0c0), contrast: 1.3, chroma: 0.6, rough: 1.2, normal: 1.4 }, metal: 0.0, wear: null, alt: C(0x26344a) },
  },
  /** 총을 보는 화각(도). 월드 화각(70)으로 그리면 코앞의 총이 늘어나 보인다 */
  gunFov: 54,
  /** 허리 자세에서 더하는 위치 (m). 조준 자세에는 0 */
  gunHip: [-0.035, 0.030, -0.03],
  /** 빛이 해에 묶여 구워져 있으므로, 이 룩에서는 샷의 해·하늘빛·안개·등불을 때(mood) 값으로 바꿔 건다. ?mood=day | night */
  moods: {
    // 늦은 오후: 서쪽에서 비스듬히 드는 해. 벽마다 볕과 그늘이 갈린다
    // 발주자 참고 화면(2026-12-25, 사진 재질의 차분한 골목)에 맞춰 채도와 대비를 낮췄다
    day: {
      sun: { elev: 36, azim: 224, intensity: 4.3 }, sunColor: [1.0, 0.90, 0.76], hemi: 0.55, lantern: 0, fog: { density: 0.0008 },
      grade: { contrast: 1.24, pivot: 0.42, saturation: 0.84, shadowDesat: 0.85, splitAmount: 0.03 },
      lamp: { lit: false, emissive: 0.10 }, wet: 0, nacre: 0.25, gunFill: 1.15,
      sky: {
        file: 'sky',
        /** 하늘 사진의 어두운 천정을 들어 올리는 지수 (1 = 원본). 고도 1.5km 남아공의 짙은 하늘을 한국 하늘 쪽으로 옮긴다 */
        lift: 0.72,
        /** 하늘 산란광 / 태양 직사광(수평면) 비. 맑은 날 해가 낮을수록 커진다 */
        diffuseRatio: 0.34,
        /** 마당이 되쏘는 빛 (환경 반사용). 0.6 = 건물 그늘 몫을 뺀 값 */
        groundAlbedo: lin(0xb7a487), groundVisible: 0.6, envDesat: 0.15,
        /** 먼 산 봉우리 [방위(도, 0=북), 높이(도), 폭(도)]: 북서에 주산, 북동에 낮은 봉 */
        peaks: [[-40, 12.0, 13], [-18, 7.5, 12], [20, 8.0, 15], [44, 6.0, 14]],
      },
    },
    // 비 갠 밤: 먹구름 사이 달빛(북동, 역광), 청사초롱과 화톳불, 젖은 마당
    night: {
      sun: { elev: 32, azim: 38, intensity: 0.55 }, sunColor: [0.50, 0.68, 1.0], hemi: 0.55, lantern: 5, fog: { density: 0.0042, heightFalloff: 0.10 },
      grade: { contrast: 1.24, pivot: 0.36, saturation: 1.10, shadowDesat: 1.0, splitAmount: 0.03 },
      lamp: { lit: true, emissive: 1.9, candela: 5.0, fire: 16.0, color: [1.0, 0.50, 0.18], fireColor: [1.0, 0.42, 0.12] }, wet: 1, nacre: 3.2, gunFill: 3.6, gunSpec: 2.6,
      sky: {
        file: 'sky_storm', lift: 1.55, tint: [0.62, 0.86, 1.30], skyIrradiance: 0.16,
        groundAlbedo: lin(0x4d4a45), groundVisible: 0.6, envDesat: 0.0,
        peaks: [[-40, 12.0, 13], [-18, 7.5, 12], [20, 8.0, 15], [44, 6.0, 14]],
      },
    },
  },
});
