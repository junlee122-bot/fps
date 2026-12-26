# 외부 에셋 라이선스 대장 (PATCH-010-C, PATCH-011-C 로 범위 확대)

**허용 범위(PATCH-010-A/B + PATCH-011-C)**: **캐릭터**의 기하와 애니메이션(스킨드 메시·스켈레톤/리그·클립: 이동·사격·재장전·가젯·피격·사망)과
**무기의 기하**에 한해 외부 에셋을 허용한다. 머티리얼·텍스처는 가져오지 않는다(우리 `src/materials` 프로파일로 셰이딩; 임포트 텍스처를 쓰려면
팔레트 대역으로 재매핑한 뒤 절차 텍스처와 동일 취급). 건축·머티리얼·하늘은 절차 생성 유지. FX 는 굽기형 에셋 허용(P4-BRIEF §4-10), 오디오는 합성 + 녹음 소재(P4-BRIEF §2-1, 아래 「오디오 소재」). 런타임 의존성은 `three` 단독
(`GLTFLoader` 는 three 예제 모듈이라 허용).

**011-C 개정 사유(2026-09-19)**: 발주자가 R3 캡처를 직접 열람한 결과 절차적 무기 기하가 "직육면체 몇 개"로 확인됐고, 뷰모델은 노출 등급 **A**
(플레이 시간 거의 전부 보이는 물체 — 캐릭터보다 노출이 높다). 원 규정의 "무기는 절차적 생성 유지"를 개정한다. **기하만 가져오고 재질은 우리 것**
(010-B 규칙 그대로).

**30칸 관통 표는 불변**: k 값은 무기의 **관통 계수**이며 메시와 무관하다(PATCH-002-A). 무기 메시를 바꿔도 §2-1 표 · PATCH-002-E 여유 요건 ·
5.6 / 0.425 / 9.332 전부 불변이다.

**규칙**: 에셋마다 한 줄. 출처 불명 에셋은 쓰지 않는다. 상업적 사용 가부를 반드시 적는다.

| 대상 | 삼각형 상한 | 근거 |
|---|---|---|
| 캐릭터 1종 | ≤ 25,000 | PATCH-010-C (4종 → 100 k) |
| 뷰모델 무기 1종 | ≤ 15,000 | PATCH-011-C — 카메라에 붙어 한 화면에 하나뿐이므로 캐릭터보다 낮게 |
| 3인칭 무기(캐릭터가 드는 것) | ≤ 3,000 | PATCH-011-C — 뷰모델의 LOD 로 생성 가능 |

초과 시 감면하고 **예산 상향은 금지**. 씬 합계 `tris_scene` ≤ 600 k · `tris_frame_p95` ≤ 250 k 는 그대로다.

**게이트(무기 에셋 포함 상태에서도 불변)**: `viewmodelaudit` 조도 비율 1.0 ± 0.10 · 검정 카드(에셋으로 바뀌어도 조명 리그는 월드와 동일해야 한다),
`paletteaudit` 한도 1.5 %, `chainaudit`(관통 표), 픽셀 게이트.

**시점**: 에셋 조달은 발주자 몫이다. **R4 는 머티리얼만**(011-A 1번: 건메탈·폴리머 분리·에지 마모 — 직육면체는 여전히 직육면체다),
**기하 교체는 P4B** 에 캐릭터와 함께. 설화 외형 변형(P4-BRIEF §4-7)도 이 경로로 푼다.

| 에셋 | 용도 | 출처(URL) | 저작자 | 라이선스 | 상업적 사용 | 삼각형 | 비고 |
|---|---|---|---|---|---|---|---|
| (아직 없음 — P4B 착수 전 등재) | | | | | | | |

## 오디오 소재 (P4A, P4-BRIEF §2-1 — 합성과 녹음의 혼합, 발주자 승인)

(P4A 병합 시 `src/audio/assets/LICENSES.md` 에서 이관, 2026-09-25. 원본 파일은 이 절을 가리키는 한 줄만 남긴다.)

**저장소 공개 여부:** 공개(public) — 2026-09-22 GitHub API로 확인.
**2단계 규칙(확정):** 유료 소재(Sonniss 등)는 원본을 커밋하지 않는다.

## 1단계 — The Free Firearm Sound Library (Still North Media)

| 항목 | 내용 |
|---|---|
| 라이선스 | **CC0 1.0 Universal** (퍼블릭 도메인 헌정) |
| 상업적 사용 | 가능. 출처 표기 · 재배포 제한 없음 |
| 원문 확인 1 | `github.com/PanderMusubi/sound-effects-library-weapons` `LICENSE` — CC0 1.0 Universal 법률 전문. README: "created by Still North Media and released into the public domain with a CC0 license" |
| 원문 확인 2 | `opengameart.org/content/the-free-firearm-sound-library` — 라이선스 표기 CC0, 본문 "CC0 NO RIGHTS RESERVED for this library. It may be used without royalty or credit (though we would love to hear how you've used our sounds) for any application, personal or professional." |
| 원문 확인 3 | `stillnorthmedia.com/firearm-sound-library.html` — 정적 HTML 에서 라이선스 문구를 찾지 못함(스크립트 렌더 페이지로 추정). 위 두 원문으로 갈음 |
| 받은 경로 | PanderMusubi `build.sh` 가 가리키는 MediaFire 공식 링크 `Prepared_SFX_Library.zip` (228,382,887 B, 205 항목) + `Prepared_Master_Sheet.csv` |
| 원본 형식 | 96 kHz / 24-bit / 스테레오 WAV, 파일당 테이크 2–5발, 근거리 · 중거리 마이크 발사음만 |
| 없는 것 | 기계음 · 탄창 장전 · 공격발 · 뒤/먼 마이크 — 원본 「Firearm Sound Library」 쪽 층. MediaFire 폴더(`p3uh49jhsrm8e`) 조회 1회 → Prepared 두 파일만 있음. 판정 2 대로 합성으로 전환(`synth.js` MECH_SYNTH) |

### 커밋된 파일 (가공본 — `_prepare.mjs` 로 재생성 가능)

| 파일 | 원본 | 총 · 탄 | 계열 |
|---|---|---|---|
| `gun/shotgun_0.wav`, `gun/shotgun_1.wav` | `CD/H_21P.wav` 테이크 0·1 | Charles Daly 펌프 12ga | SHOTGUN |
| `gun/carbine_0.wav`, `gun/carbine_1.wav` | `AR-15/D_32P.wav` 테이크 0·1 | AR-15 5.56×45 | CARBINE |
| `gun/dmr_0.wav` … `gun/dmr_3.wav` | `Mosin Nagant/M_21P.wav` 테이크 0–3 | Mosin-Nagant 7.62×54R | DMR (**7.62×51 부재 → 대체**) |

가공: 모노 합산 → 테이크 분할 → 꼬리 절단(피크 대비 -40 dB, 20 ms 페이드) → 96→48 kHz(윈도우드 싱크 FIR 127탭) →
피크 -1 dBFS → 16-bit PCM(디더 없음). 전부 48 kHz / 16-bit / 모노. 합계 약 96 KB.

## 합성 소리

`synth.js` — 임팩트 13종(surfaces.js `audio` 키 전수, `bronze_resonate` 포함), 발소리, 기계음, 벽체 재방사 울림,
시험 음원. 외부 소재 없음 — 라이선스 대상 아님.

## 배경 사진 재질과 하늘: `look/trial1` 시험 한정 (2026-12-25)

**근거:** 발주자가 마당 시험 제작을 승인하면서("마당 시험 제작 시작", 2026-12-25) 이 시험에 한해 배경에 무료 사진 재질을 허용했다.
위 PATCH-010/011 의 "건축·머티리얼·하늘은 절차 생성 유지"는 **본편에서 그대로 유효하다.** 본편 채택은 시험 결과를 본 뒤 발주자가 따로 정한다.

**추가 결정 (2026-12-25, 발주자):** "아트 에셋 풀기도 해줄게. 쓸 수 있는 에셋들은 다 사용해봐". 3D 모델과 텍스처까지 외부 무료 에셋을 허용한다.
라이선스를 확인한 것만 쓰고 한 줄씩 적는 규칙은 그대로다. 지금은 시험 룩에만 들어 있고, 본편 화면은 아직 종전 그대로다.

**범위:** URL 에 `?look=trial1` 을 줄 때만 내려받고 쓴다. 주지 않으면 이 파일들은 요청되지 않고 화면도 종전과 같다.

**라이선스 확인:** `polyhaven.com/license`. 전 에셋 CC0 1.0, 상업적 사용 가능, 출처 표기 의무 없음(저작자는 예의로 적는다).

| 파일 (`src/materials/`) | 용도 | 출처(URL) | 저작자 | 라이선스 | 상업적 사용 | 크기 |
|---|---|---|---|---|---|---|
| `photo/dirt_*.webp` | 마당 마사토 | https://polyhaven.com/a/stadium_limestone_gravel_floor | Dimitrios Savva | CC0 1.0 | 가능 | 1024² × 3장 |
| `photo/block_*.webp` | 기단, 계단, 연못 테두리 | https://polyhaven.com/a/rock_tile_floor | Charlotte Baglioni | CC0 1.0 | 가능 | 1024² × 3장 |
| `photo/hewn_*.webp` | 다듬은 화강석(석등, 정료대). 원본에서 돌 한 면을 잘라 이음새를 없앰 | https://polyhaven.com/a/rock_tile_floor | Charlotte Baglioni | CC0 1.0 | 가능 | 512² × 3장 |
| `photo/wall_*.webp` | 담장 하부 | https://polyhaven.com/a/japanese_stone_wall | Charlotte Baglioni, Dario Barresi, Rico Cilliers | CC0 1.0 | 가능 | 1024² × 3장 |
| `photo/timber_*.webp` | 기둥, 서까래, 창살 | https://polyhaven.com/a/rough_wood | Rob Tuytel | CC0 1.0 | 가능 | 1024² × 3장 |
| `photo/plank_*.webp` | 널, 문, 상자 | https://polyhaven.com/a/old_planks_02 | Rob Tuytel | CC0 1.0 | 가능 | 1024² × 3장 |
| `photo/plaster_*.webp` | 회벽 | https://polyhaven.com/a/grey_plaster_03 | Rob Tuytel | CC0 1.0 | 가능 | 1024² × 3장 |
| `photo/clay_*.webp` | 흙벽, 앙토 | https://polyhaven.com/a/patterned_clay_plaster | Amal Kumar | CC0 1.0 | 가능 | 1024² × 3장 |
| `photo/tile_*.webp` | 기와 표면(무늬만, 모양은 우리 기하) | https://polyhaven.com/a/concrete_floor_worn_001 | Dimitrios Savva, Rico Cilliers | CC0 1.0 | 가능 | 512² × 3장 |
| `photo/thatch_*.webp` | 초가 | https://polyhaven.com/a/thatch_roof_angled | Dimitrios Savva, Rob Tuytel | CC0 1.0 | 가능 | 512² × 3장 |
| `photo/leather_*.webp` | 1인칭 장갑 | https://polyhaven.com/a/fabric_leather_02 | Rob Tuytel | CC0 1.0 | 가능 | 512² × 3장 |
| `photo/linen_*.webp` | 1인칭 소매, 토시 | https://polyhaven.com/a/rough_linen | Rico Cilliers, colormass | CC0 1.0 | 가능 | 512² × 3장 |
| `photo/lacquer_*.webp` | 총의 옻칠 나무 | https://polyhaven.com/a/wood_table_001 | Dimitrios Savva, Rico Cilliers | CC0 1.0 | 가능 | 1024² × 3장 |
| `photo/sky_storm.webp` | 비 갠 밤의 먹구름(위 반구). 밝기와 색을 밤으로 옮김 | https://polyhaven.com/a/overcast_soil_puresky | Jarod Guest, Sergej Majboroda | CC0 1.0 | 가능 | 4096×1024 |
| `photo/sky.webp` | 낮 하늘(위 반구). 태양 원반은 눌러 지움 | https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky | Greg Zaal, Jarod Guest | CC0 1.0 | 가능 | 4096×1024 |

가공은 `src/materials/photo/_prepare.py` 로 재생성할 수 있다(원본 SHA-256 앞 16자리는 `photo/manifest.js`). 색은 원본을 그대로 쓰지 않고
평균색으로 나눈 무늬만 가져와 우리 목표 알베도를 곱한다(`src/materials/photo.js`). 합계 약 4.3 MB.

### 3D 모델 (시험 룩)

| 파일 (`src/`) | 용도 | 출처(URL) | 저작자 | 라이선스 | 상업적 사용 | 삼각형(원본 → 사용) |
|---|---|---|---|---|---|---|
| `look/models/axe.glb` | 도끼 | https://polyhaven.com/a/wooden_axe | Ulan Cabanilla | CC0 1.0 | 가능 | 3,348 → 2,000 |
| `look/models/basin.glb` | 놋대야 | https://polyhaven.com/a/brass_pot_02 | Rico Cilliers | CC0 1.0 | 가능 | 3,344 → 2,400 |
| `look/models/basket.glb` | 대바구니 | https://polyhaven.com/a/wicker_basket_02 | Kuutti Siitonen | CC0 1.0 | 가능 | 17,850 → 11,998 |
| `look/models/boulder.glb` | 큰 바위 | https://polyhaven.com/a/namaqualand_boulder_04 | Jenelle van Heerden | CC0 1.0 | 가능 | 59,066 → 5,000 |
| `look/models/branches.glb` | 장작가지 | https://polyhaven.com/a/dry_branches_medium_01 | Rico Cilliers | CC0 1.0 | 가능 | 16,803 → 4,199 |
| `look/models/bucket.glb` | 물통 | https://polyhaven.com/a/wooden_bucket_01 | James Ray Cock | CC0 1.0 | 가능 | 5,116 → 3,230 |
| `look/models/bush.glb` | 담 밑 관목 | https://polyhaven.com/a/shrub_03 | Rico Cilliers | CC0 1.0 | 가능 | 8,287 → 6,309 |
| `look/models/crock.glb` | 옹기 | https://polyhaven.com/a/ceramic_pot | Aron Łyczek | CC0 1.0 | 가능 | 3,592 → 3,000 |
| `look/models/fern.glb` | 고사리 | https://polyhaven.com/a/fern_02 | Rico Cilliers, Rob Tuytel | CC0 1.0 | 가능 | 6,232 → 4,984 |
| `look/models/log.glb` | 통나무 | https://polyhaven.com/a/dead_tree_trunk_02 | Jenelle van Heerden, Rico Cilliers | CC0 1.0 | 가능 | 83,128 → 4,996 |
| `look/models/mossrock.glb` | 이끼 낀 돌 | https://polyhaven.com/a/rock_moss_set_01 | Kless Gyzen | CC0 1.0 | 가능 | 63,127 → 13,190 |
| `look/models/shrub.glb` | 관목 | https://polyhaven.com/a/shrub_04 | Rico Cilliers | CC0 1.0 | 가능 | 27,327 → 5,023 |
| `look/models/stump.glb` | 그루터기 | https://polyhaven.com/a/tree_stump_01 | Rob Tuytel | CC0 1.0 | 가능 | 41,046 → 4,995 |
| `look/models/tub.glb` | 나무 자배기 | https://polyhaven.com/a/wooden_bucket_02 | James Ray Cock | CC0 1.0 | 가능 | 7,252 → 3,680 |
| `look/models/weed.glb` | 풀 | https://polyhaven.com/a/weed_plant_02 | Rico Cilliers, Rob Tuytel | CC0 1.0 | 가능 | 11,116 → 5,598 |
| `look/models/pine_a.webp`, `pine_n.webp` | 솔가지 무늬. 모델을 정사영으로 찍어 카드로 씀 | https://polyhaven.com/a/pine_sapling_small | Rico Cilliers, Rob Tuytel | CC0 1.0 | 가능 | 398,000 → 카드 |

### 군졸과 글꼴 (시험 룩)

| 파일 (`src/look/`) | 용도 | 출처(URL) | 저작자 | 라이선스 | 상업적 사용 | 비고 |
|---|---|---|---|---|---|---|
| `guard/guard.bin` 의 HEAD·HAIR, `guard/face_c.webp`, `face_n.webp`, `hair_c.webp` | 군졸 얼굴과 머리카락 | https://github.com/microsoft/Microsoft-Rocketbox (Male_Adult_09) | Microsoft | MIT | 가능(저작권 표시와 허가문 동봉 의무: `guard/LICENSE-Rocketbox.md`) | 군졸 하나 45,375 삼각형 가운데 얼굴·머리 3,612 |
| `hud_font.woff2` | 화면 표시 글자 | https://github.com/google/fonts/tree/main/ofl/gowunbatang | The Gowun Batang Project Authors | SIL OFL 1.1 (`hud_font_OFL.txt` 동봉) | 가능(글꼴만 따로 파는 것은 불가) | 쓰는 글자만 추림, 약 10 kB |

군졸의 옷(전립, 전복, 동달이 소매, 전대, 행전, 신)은 `guard/_build.mjs` 가 코드로 빚은 것이라 외부 소재가 없다.

### 설화 등장인물 (시험 룩)

| 파일 (`src/look/`) | 용도 | 만든 도구 | 만든 날 | 권리 | 비고 |
|---|---|---|---|---|---|
| `chars/dokkaebi.glb` | 도깨비 몸, 서 있는 동작 | Tripo Studio, 발주자 계정, v3.5-20261108. 뼈대와 동작(`preset:biped:idle`)도 Tripo | 2026-12-25 | **요금제 확인 필요.** 약관 5.2: 유료 이용자는 대체로 결과물의 권리를 갖고, 무료 이용자의 결과물 권리는 Tripo 가 갖는다 (https://developers.tripo3d.ai/en/terms, API 약관. Studio 약관은 이 작업 컴퓨터에서 열리지 않아 따로 확인해야 함) | 작업 번호 01a2ac22-b626-766f-a53d-96e14d0e4dbe. 삼각형 247,662 → 48,000. 지시문은 우리가 썼고 참고 그림은 넣지 않았다 |
| `chars/tokki.glb` | 토끼 몸, 둘러보는 동작 | Tripo Studio, 발주자 계정, v3.5-20261108. 뼈대와 동작(`preset:biped:look_around`)도 Tripo | 2026-12-25 | 위와 같음(**요금제 확인 필요**) | 작업 번호 01a2ac81-02df-7e79-9e58-a57d4bd1ae56. 243,574 → 48,000 삼각형 |
| `chars/jara.glb` | 자라 몸, 서 있는 동작 | Tripo Studio, 발주자 계정, v3.5-20261108. 뼈대와 동작(`preset:biped:idle`)도 Tripo | 2026-12-25 | 위와 같음(**요금제 확인 필요**) | 작업 번호 01a2ac81-0667-7d8e-a1bb-eb304f00bbe8. 247,530 → 48,000 삼각형 |
| `chars/kongjwi.glb` | 콩쥐 몸, 허리에 손 얹은 동작 | Tripo Studio, 발주자 계정, v3.5-20261108. 뼈대와 동작(`preset:biped:wait`)도 Tripo | 2026-12-25 | 위와 같음(**요금제 확인 필요**) | 작업 번호 01a2ac81-5112-7bd6-9729-2c8d71abbdd3. 249,568 → 48,000 삼각형 |
| `chars/gyeonu.glb` | 견우 몸, 쉬는 동작 | Tripo Studio, 발주자 계정, v3.5-20261108. 뼈대와 동작(`preset:biped:standing_relax`)도 Tripo | 2026-12-25 | 위와 같음(**요금제 확인 필요**) | 작업 번호 01a2ac81-5495-7086-bff4-f6a4db67ad06. 244,416 → 47,992 삼각형 |
| `chars/jiknyeo.glb` | 직녀 몸, 쉬는 동작 | Tripo Studio, 발주자 계정, v3.5-20261108. 뼈대와 동작(`preset:biped:standing_relax`)도 Tripo | 2026-12-25 | 위와 같음(**요금제 확인 필요**) | 작업 번호 01a2ac83-e77d-72ca-bc01-ec846b6162f4. 248,728 → 48,000. 첫 모델은 두루마리가 손을 덮어 다시 만들었다. 저고리의 노란 얼룩은 `chars/_retouch.py` 로 지움 삼각형 |
| `chars/simcheong.glb` | 심청 몸, 서 있는 동작 | Tripo Studio, 발주자 계정, v3.5-20261108. 뼈대와 동작(`preset:biped:idle`)도 Tripo | 2026-12-25 | 위와 같음(**요금제 확인 필요**) | 작업 번호 01a2ac81-a411-7c7c-9d14-ab6c88487289. 249,608 → 48,000 삼각형 |
| `chars/heungbu.glb` | 흥부 몸, 서 있는 동작 | Tripo Studio, 발주자 계정, v3.5-20261108. 뼈대와 동작(`preset:biped:idle`)도 Tripo | 2026-12-25 | 위와 같음(**요금제 확인 필요**) | 작업 번호 01a2ac81-a7a7-743a-8f4e-3a3c7b3a4f13. 241,648 → 47,998 삼각형 |
| `arms/chongtong.glb`, `arms/chongtong_far.glb` | 총통(산탄총 자리 1인칭, 인물이 드는 것) | Tripo Studio, 발주자 계정, v3.5-20261108 | 2026-12-25 | 위와 같음(**요금제 확인 필요**) | 작업 번호 01a2ac81-f279-787a-ab9f-f6fbaa4ffe8f. 149,060 → 22,000 / 5,998 삼각형 |
| `arms/cheonbochong.glb`, `arms/cheonbochong_far.glb` | 천보총(지정사수소총 자리 1인칭, 인물이 드는 것) | Tripo Studio, 발주자 계정, v3.5-20261108 | 2026-12-25 | 위와 같음(**요금제 확인 필요**) | 작업 번호 01a2ac81-f695-7177-8a2e-ab52973bc0a6. 146,498 → 24,000 / 5,998 삼각형 |
| `arms/club.glb` | 도깨비 방망이 | Tripo Studio, 발주자 계정, v3.5-20261108 | 2026-12-25 | 위와 같음(**요금제 확인 필요**) | 작업 번호 01a2ac81-ab3b-706b-9e57-34f001764444. 99,250 → 8,998 삼각형 |
| `arms/harpoon.glb` | 자라 작살 | Tripo Studio, 발주자 계정, v3.5-20261108 | 2026-12-25 | 위와 같음(**요금제 확인 필요**) | 작업 번호 01a2ac82-7192-74f5-a41f-72580d46a666. 99,510 → 5,998 삼각형 |

줄이기는 `chars/_reduce.mjs`. 지시문은 `docs/look/ROSTER-TRIPO.md`.

움직임 (2026-12-25): 여덟 파일 모두 동작 8개(`idle, walk, run, hit, fallback, fallfront, stance, kneel`)를 담는다. 걷기·달리기·맞기는 Tripo 기본 동작, 뒤로 쓰러짐(01a2acd6-3342-731f-ab31-b305090c6c1c)·앞으로 쓰러짐(01a2acd6-30e5-7069-b6fe-fffd41ee39b0)·겨눈 자세(01a2acd7-da97-7598-a677-80f4d695e0a0)·무릎쏴(01a2acd7-d803-787a-9084-0bc84da032a3)는 같은 계정에서 글로 만든 동작이다. 권리 조건은 위 표와 같다.

원본 (2026-12-26): 줄이기 전 파일을 `unreal/assets/tripo/`(인물 일곱, 무기 넷)와 `unreal/assets/dokkaebi.glb` 에 둔다. 권리 조건은 위 표와 같다. 웹 배포본에는 들어가지 않는다. 직녀는 `chars/_retouch.py` 로 노란 얼룩을 지운 판이다.

배포 (2026-12-25): 발주자가 배포판 사용을 승인했다("배포판에 넣어도 돼"). 계정이 유료인지 무료인지는 듣지 못했으므로 위의 "요금제 확인 필요"는 그대로 남긴다. 무료 요금제라면 약관상 결과물 권리가 Tripo 에 있다.

줄이기는 `look/models/_prepare.mjs`, 솔가지는 `_pine.mjs` 로 재생성한다. 모델은 전부 눈에만 보이고 충돌체가 없다.

1인칭 카빈과 손(`src/look/gun/carbine.bin`)은 `gun/_build.mjs` 가 코드로 만든 것이라 외부 소재가 없다. 삼각형: 총 약 13,100(상한 15,000 이내), 두 팔 약 12,000(팔 상한은 대장에 아직 없다).

## 언리얼 시험판 (`unreal/`, 2026-12-25)

| 파일 | 출처 | 비고 |
|---|---|---|
| `unreal/assets/dokkaebi.glb` | Tripo Studio, 위 표의 도깨비와 같은 결과물의 원본 | 위의 "요금제 확인 필요"가 그대로 걸린다 |
| `unreal/assets/hewn_{a,n,m,h}.jpg` | 위 표의 `hewn` 과 같은 소재를 잘라 낸 것 | 같은 조건 |
| `unreal/assets/pine_{a,n}.png` | `src/look/models/pine_{a,n}.webp` 를 PNG 로 바꾼 것 | 같은 조건 |
| `unreal/assets/grass_a.png` | 코드로 그린 풀 (`src/look/foliage.js` 와 같은 획) | 외부 소재 없음 |

`unreal/tools/fetch.mjs` 가 받는 표면 사진과 모델은 Poly Haven(CC0)이고 저장소에 넣지 않는다. 소리(`Import/actors/*.wav`)는 `actors.mjs` 가 만든다.
