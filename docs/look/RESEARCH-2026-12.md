# 화제작 조사와 화질 검토 (2026-12-24 ~ 25)

대화에만 남아 있던 조사와 검토를 옮겨 적은 것이다. 웹에 공개된 글을 읽은 결과이며 **직접 플레이한 것은 없다.** 조회 수와 제작 시간은 대부분 제작자나 목록 사이트의 말이다.
다른 게임의 코드와 소재를 가져올 때는 그 저장소의 라이선스를 다시 확인한다. "라이선스 없음"이나 "미확인"은 가져오면 안 된다는 뜻으로 읽는다.
도구 이름의 판 번호는 뺐다.

## 1. 요약 (발주자에게 보고한 내용)

**맞습니다. 요즘 나온 것들이 화면은 우리보다 훨씬 낫습니다.** 차이는 AI 모델보다 재료에서 납니다. 우리는 그림 재료를 전부 코드로만 만드는데, 화면이 사실적인 작품들은 사진 재질을 쓰고 총을 따로 공들여 만듭니다. 비교 그림은 위에 보냈습니다.

가장 최근 것이 12월 24일자였고, 25일자 새 작품은 못 찾았습니다. 직접 플레이해 본 것은 없습니다.

### 최신 화제작

| 날짜 | 작품 | 내용 | 도구 |
|---|---|---|---|
| 12/24 | [TORDAM](https://tordam.pages.dev/bu7cxgtbff4g/#Q7G8S9J) | 3:3 멀티 슈터 | Claude |
| 12/22 갱신 | [IRONLINE](https://github.com/cktang88/3d-fps) | 관통 있는 전술 FPS, 코드 공개(MIT) | Astra + Claude |
| 12/21 | [Blackout District](https://vibegamer.io/game/blackout-district) | 비 오는 네온 거리 FPS | Claude + Blender |
| 12/16 | [LUNE](https://lunefps.com/) | 라운드제 1:1 FPS | 미확인 |
| 12/13 | [Dead Air](https://dead-air-tempest.vercel.app/) | 폭풍 속 드론전, 우리와 같은 three.js r180 | 아스트라 |
| 12/11 | [Aftershock](https://www.spawn.co/@mattshumer/aftershock) | 도시 파괴, X 조회 700만 이상 | 아스트라 |
| 12/11 | [BLACK RAIN](https://vibegamer.io/game/blackrain) | 좀비 FPS, 조회 약 195만 | 아스트라 + Blender |
| 11/25 | [Quarantine](https://patch.gg/play/blendi/quarantine) | 바디캠 좀비 협동, 코드 공개(MIT) | 미확인 |

조선풍으로는 [해령](https://pajimo.github.io/haeryeong/)이 가장 가깝습니다. 총게임은 아니지만 한옥 마을에 무료 사진 재질을 썼습니다. 라이선스 파일이 없어서 코드는 가져올 수 없습니다.

### 화면이 좋은 이유
1. **사진 재질:** IRONLINE과 Dead Air는 Poly Haven의 무료(CC0) 재질을 씁니다. 상업 이용도 됩니다.
2. **따로 만든 총:** Blender로 만들거나 기존 모델을 다듬습니다. 우리 총은 아직 상자 모양입니다.
3. **미리 구운 빛:** 처마 밑이나 실내의 깊이감이 여기서 나옵니다.
4. **긴 반복 작업:** 목표 사진을 놓고 같은 각도로 계속 비교합니다.

### 걸러 들을 것
- **"한 번에 만들었다":** Aftershock은 공개 후 일주일 동안 1,400번 넘게 고쳤다고 합니다.
- **"26분 만에 만든 지하철 FPS":** 개발자들이 거짓이라고 반박했고, 플레이 링크도 없습니다.
- **재미:** 화면은 좋은데 재미가 부족하다는 평이 여러 번 나왔습니다.

### 우리 게임에는
- **벽 관통만으로는 이제 차별점이 약합니다.** IRONLINE 코드를 보니 재질과 두께로 관통을 계산합니다.
- **조선 배경 FPS는 비어 있어 보입니다.** 검색에서 AI로 만든 것은 못 찾았습니다. 나무와 창호지가 부서지는 장면을 앞세우면 좋겠습니다.
- **전부 새로 만들 필요는 없습니다.** 물리와 탄도는 두고 겉모습만 바꾸면 됩니다.

## 2. 우리 게임의 약점과 올리는 순서 (2026-12-25)

발주자가 "다른 게임들과 비교했을 때의 단점들을 고려해보고, 퀄리티 면에서 많이 올릴 수 있는 방법들을 검토해봐"라고 해서 쓴 것이다. 순서 1~6은 **아직 승인받지 않은 제안**이다.

가장 큰 약점은 그래픽이 아니라 **속도와 쏘는 손맛**입니다. 새 구역을 더 만들기 전에 이 둘부터 고치는 것을 권합니다.

상용 게임과의 비교는 제 일반 지식이고, 브라우저 게임은 공개된 소개 글을 읽었습니다. 우리 게임은 코드와 피맛골 화면에서 직접 확인했습니다.

### 다른 게임보다 약한 점

| 순위 | 약점 | 확인한 사실 |
|---|---|---|
| 1 | 너무 무겁다 | 피맛골 한 프레임에 삼각형 약 904만 개, 그리기 명령 6,283번. 절반이 그림자 |
| 2 | 손맛이 약하다 | 재장전해도 내 손이 안 움직이고, 탄피가 없음. 녹음된 소리는 총소리 8개뿐이고 나머지는 합성음 |
| 3 | 움직일 때 번진다 | 화면 보정이 카메라 움직임만 계산해, 쏠 때 총 둘레에 점선 같은 잔상이 남음 |
| 4 | 인물이 뻣뻣하다 | 여덟 명 모두 같은 종류의 동작 8개. 옆걸음과 뒷걸음 전용 동작, 표정, 옷자락 움직임이 없음 |
| 5 | 마을이 비어 있다 | 주민, 동물, 굴뚝 연기, 바람 소리가 없음 |
| 6 | 빛과 표면이 단조롭다 | 낮에 가게 안이 새까맣고, 땅이 평평하고, 벽에 때가 없음. 밤 등불은 인물 그림자를 만들지 않음 |
| 7 | 게임으로서 빠진 것 | 온라인 대전, 마우스 감도와 시야각 설정, 인물별 능력이 없음 |

- **속도가 1순위인 이유:** 비슷한 목표의 [Claude of Duty](https://github.com/mshumer/Claude-of-Duty)는 삼각형을 1,130만 개에서 절반쯤으로 줄이고도 애플 노트북에서 28~30fps였습니다. 우리 룩은 실제 GPU에서 아직 재지 않았습니다.
- **화질만으로는 못 이깁니다:** 그 게임도 실제 콜 오브 듀티 화면과의 비교에서 매번 졌다고 밝혔습니다.
- **우리 강점:** 벽 관통, 찢어지는 창호지, 조선 마을과 설화 인물입니다.

### 올리는 순서
1. **속도:** 안 움직이는 그림자는 다시 그리지 않고, 소품을 묶고, 먼 것은 가볍게 그립니다. 그리기 명령을 4분의 1 가까이 줄일 수 있다고 계산하지만 아직 해 보지는 않았습니다.
2. **손맛:** 1인칭 재장전 동작, 탄피, 총구 불빛, 녹음된 소리, 맞은 반응을 넣고 총 잔상을 없앱니다. 들인 품에 비해 체감이 가장 클 것으로 봅니다.
3. **인물 동작:** 옆걸음, 뒷걸음, 멈춤, 돌기를 넣고 인물마다 걸음새를 다르게 합니다. Tripo 크레딧이 듭니다.
4. **살아 있는 마을:** 도망가는 주민, 닭과 개, 연기와 먼지, 배경음, 부서지는 장독과 문을 넣습니다.
5. **빛과 표면:** 가게 안 반사광, 벽의 때와 빗물 자국, 울퉁불퉁한 땅, 등불 그림자를 넣습니다.
6. **온라인 2:2와 설정 화면**

WebGPU로 바꾸는 것은 지금은 권하지 않습니다. 우리처럼 물체가 많은 장면에서 CPU 시간이 두 배였다는 [측정](https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904)이 있습니다.

## 3. 내려받는 게임으로 만든다면 (2026-12-25)

발주자의 답은 "새로작성하자"였고, 그래서 `unreal/` 이 생겼다.

목표가 상용 게임에 가까운 화질과 손맛이라면 **언리얼 엔진으로 옮기는 쪽이 맞습니다.** 다만 한 번에 옮기지 말고, 골목 하나로 시험판을 만들어 웹 버전과 비교한 뒤 정하는 것을 권합니다.

### 두 가지 길

| | 지금 게임을 포장 | 언리얼로 새로 제작 |
|---|---|---|
| 방법 | 브라우저를 통째로 넣어 실행 파일로 만듦 (Electron) | 언리얼에서 다시 만듦 |
| 화질과 속도 | 거의 그대로 | 크게 오를 여지가 있음 |
| 필요한 작업 | 적음 | 많음. 코드 약 2만 줄은 옮길 수 없어 다시 작성 |
| 맞는 경우 | 지금 게임을 스팀 등에 올리고 싶을 때 | 보기 좋고 쏘는 맛이 있는 게임이 목표일 때 |

포장만 하면 앞에서 짚은 약점이 그대로 남습니다.

### 언리얼로 가면
- **엔진이 덜어 주는 것:** 많은 삼각형 처리, 실내로 번지는 빛, 움직임 잔상, 옷자락과 쓰러짐, 온라인 대전의 뼈대가 이미 들어 있습니다.
- **여전히 직접 해야 하는 것:** 소리, 인물 동작, 총마다의 손맛, 맵 구성과 재미입니다.
- **가져갈 수 있는 것:** 인물·무기·소품 모델 29개, 피맛골 배치, 관통 규칙과 수치, 인물 설정입니다.

### 잃는 것
- **접근성:** 링크만 누르면 되는 장점이 없어집니다. 친구들도 용량이 큰 파일을 받아야 하고, 쓸 만한 그래픽카드가 필요합니다.
- **검증 장치:** 지금의 게이트와 시험 180개는 새로 만들어야 합니다.
- **계약:** 계약서 첫머리가 "브라우저에서 구현한다"이므로 그 조항을 바꿔야 합니다.

### 실제로 가능한가
- **PC:** 새 PC(RTX 5060 Ti, 18코어, 메모리 약 32GB)는 [Epic 권장 사양](https://dev.epicgames.com/documentation/en-us/unreal-engine/hardware-and-software-specifications-for-unreal-engine)에 대체로 맞습니다.
- **작업 방식:** 언리얼에는 Claude Code가 편집기를 직접 조작하는 [Epic 공식 기능](https://dev.epicgames.com/documentation/unreal-engine/unreal-mcp-in-unreal-editor)이 있습니다. 배치, 재질, 시험 실행까지 되지만 아직 실험 단계입니다.
- **장소:** 이 기능은 편집기가 켜진 컴퓨터에서만 됩니다. 그래서 지금 이 클라우드가 아니라 그 PC에서 작업해야 합니다.
- **비용:** 매출 100만 달러까지는 무료이고, 넘는 부분의 5%를 내는 것으로 알려져 있습니다. Epic 약관 원문은 열리지 않아 확인하지 못했습니다.

### 시험판
피맛골 골목 하나, 인물 하나, 카빈 한 자루만 만들어 화면, 속도, 쏘는 느낌을 웹 버전과 비교합니다. 확실히 낫다면 본격적으로 옮기고, 웹 버전은 설치 없이 해 보는 맛보기로 남깁니다. 시작하면 PC에 언리얼 5.8 이상을 설치하는 것부터 순서대로 안내하겠습니다.

## 4. 조사 원문: 10월~12월 총게임과 3D 화제작 전수

### 2026-10-01~12-25 총게임·3D 화제작 조사

영·한·중·일로 40회 이상 검색했고 원문은 약 50쪽을 읽었습니다. **직접 플레이한 것은 없습니다.**

**근거 표기**
- **[원]** 저장소, 공식 글, 제작자 본인 글
- **[3]** 제3자 목록 사이트나 기사
- **[주장]** 제작자 말뿐인 것(제작 시간, "한 번에 완성" 등)

**못 본 곳**
- X 원문은 403으로 막혔습니다. 좋아요·조회수는 모두 제3자 집계입니다.
- Reddit, 인스타, 틱톡, Product Hunt에서는 기간 안의 해당 글을 찾지 못했습니다. "없다"가 아니라 "검색에 안 잡혔다"입니다.
- 한국어권 반응 글도 찾지 못했습니다.

#### 날짜 내림차순 표

| 날짜 | 이름 | 무엇 | 도구·엔진 | 에셋 | URL | 화제성 | 근거 |
|---|---|---|---|---|---|---|---|
| 12-24(등재) | TORDAM | 3:3 멀티 슈터 | Claude, Three.js, 약 3시간[주장] | 미확인 | [플레이](https://tordam.pages.dev/bu7cxgtbff4g/#Q7G8S9J) · [소개](https://threejsai.com/daily/higgsfield-ai-s-tordam-3v3-shooter-built/) | 좋아요 862 | [3] |
| 12-21 | Blackout District | 비 오는 네온 거리 FPS, 바디캠 시점 | Claude 하위 에이전트 20개, 44분[주장], Three.js/WebGL | Blender 스크립트 216만 삼각형, 코드 합성음, 42MB HTML 1개 | [플레이](https://claude.ai/artifact/BTZFEzbxvXG497n3DkDDu2) · [소개](https://vibegamer.io/game/blackout-district) | 좋아요 [876](https://vibegamer.io/model/claude-opus-5-6-games) | [3] |
| 12-21 | HARROW | 3인칭 SF 호러(총게임 아님) | Claude, WebGPU 자체 디퍼드 렌더러, 약 5.5시간[주장] | 전부 코드·Blender 생성, 약 90~119MB | [플레이](https://opengame.io/g/z7fcke5zr5) · [소개](https://neongamewall.com/game/harrow) | 좋아요 301 | [3] |
| 12-21 | Standing Rain | 침몰하는 석유시추선 FPS, 빗방울 정지 | Claude 3개+리더, 48분[주장], three.js | HTML 1개, 소스·프롬프트 공개 | [소스 PR](https://github.com/RezAIT00/agent-demos/pull/35) | 저장소 [30일 +841스타, 최고 6위](https://trendshift.io/repositories/379487) | [원] |
| 12-21(확인) | Sanatorium | 바디캠 분대 슈터, 멀티는 "예정" | Claude 약 5시간[주장], three r187 WebGPU, three-mesh-bvh | 미확인 | [플레이](https://bodycam.chirostudio.xyz/) · [소개](https://browsergaming.com/games/sanatorium/) | 좋아요 64 | [3] |
| 12-21 | Afterlight | 10웨이브·보스 2 FPS | Claude, Three.js | 약 79MB, 출처 미확인 | [플레이](https://games.flowglad.com/claude/fps/) · [소개](https://vibegamer.io/game/afterlight-fps) | 플레이 428(해당 사이트) | [3] |
| 12-20(확인) | Circuit Ruins | 조종석형 슈터, 임무 2개 | 아스트라, **언리얼 5.9 웹 빌드** | Meshy·Blender·ElevenLabs, 178MB | [플레이](https://circuitruins.com/) · [소개](https://browsergaming.com/games/circuit-ruins/) | 미확인 | [3] |
| 12-16 | LUNE | **라운드제 1:1 FPS**, 봇 모드 | WebGPU, Cloudflare Workers | 미확인 | [플레이](https://lunefps.com/) · [HN](https://news.ycombinator.com/item?id=50922628) | HN 5점 | [원] |
| 12-15(확인) | OVERSLOP | 셀셰이딩 슈터 | Astra 보조, Rust, WebGPU | Blender 원본·스크립트까지 공개, 6.5MB | [플레이](https://overslop.nathanschroeder.dev) · [소개](https://browsergaming.com/games/overslop/) | 미확인 | [3] |
| 12-14 | Standard Procedures(스팀) | 4인 팀 물리 기반 PvP FPS | 엔진 미확인 | 미확인 | [기사](https://gamerant.com/steam-new-fps-games-december-2026/) | [주간 팔로워 +4,742](https://www.gamegrin.com/news/weekly-top-trending-games-on-steam-14th20th-of-december-2026) | [3] |
| 12-11 | **Aftershock** | 도시 파괴, 최대 10인 | 아스트라, Spawn, WebGPU | 복셀 엔진, 첫 로드 약 29MB | [플레이](https://www.spawn.co/@mattshumer/aftershock) · [분석](https://vibegamer.io/blog/aftershock-game) | [조회 7,269,113·좋아요 17,089](https://hasham.online/built-with-ai/gpt-6-3-astra/games), [53만 플레이](https://geekiki.com/blog/aftershock-jogo-de-destruicao-criado-por-gpt-6-3-astra-ja-tem-mais-de-500-mil-jogadas?lang=en) | [3] |
| 12-11 | BLACK RAIN | 좀비 FPS, 물웅덩이 반사 | 아스트라, 50분[주장], Three.js | Blender 메시 80개 자체 생성, 소스 비공개 | [플레이](https://blackrain-last-district-7gz.tokengremlin.chatgpt.site/) · [소개](https://vibegamer.io/game/blackrain) | [조회 1,950,617·좋아요 8,548](https://hasham.online/built-with-ai/gpt-6-3-astra/games) | [3] |
| 12-09(글) | Fragbreak | 30석 브라우저 슈터 | Codex·Claude, Cloudflare | 기존 Flakhouse 코드 | [플레이](https://fragbreak.com/) · [기술 글](https://zackproser.com/blog/fragbreak-multiplayer-shooter-cloudflare) | 미확인 | [원] |
| 12-03 | HUNGER(스팀 얼리액세스) | 나폴레옹풍 익스트랙션 | 엔진 미확인 | 미확인 | [기사](https://www.allkeyshop.com/blog/hunger-early-access-release-news-k/) | 최고 동접 약 17,600([원문 차단](https://metaforge.app/hunger/hunger-launch-player-peak-reviews), 검색 요약) | [3] |
| 11-30 | Move | 빠른 슈터, 초기판 | three r186 WebGPU | 미확인 | [포럼](https://discourse.threejs.org/t/move-a-fast-shooter-that-runs-right-in-the-browser-three-js-webgpu/98119) | 미확인 | [원] |
| 11-30(노트) | RocketSplatter | 페인트볼 FPS, 공기저항·바람 탄도 | three r187 | Meshy·OpenAI 캐릭터 | [소스](https://github.com/lejrimostfa/RocketSplatter) | 0스타, 라이선스 미확인 | [원] |
| 11-25 | **Quarantine** | 바디캠 좀비 FPS, 4인 협동 | three r186 **WebGL2**, Rapier, three-mesh-bvh | Poly Haven·Megascans·Mixamo·Meshy, 190MB | [플레이](https://patch.gg/play/blendi/quarantine) · [소스(코드 MIT)](https://git.patch.gg/blendi/quarantine) | 미확인 | [원]+[[3]](https://browsergaming.com/games/quarantine/) |
| 11-09 | Saltline | 비 내리는 컨테이너 항구 FPS | Claude, 약 8시간·약 $550[주장] | 전부 생성, 1.4MB HTML | [분석](https://vibegamer.io/blog/saltline-claude-fable-5-2-fps) | 이틀에 약 200만 조회 | [3] |
| 11-07(v1.0.248) | **ATTRITION** | 하드코어 전술 FPS, 윈도우용 | Godot 4 | 미확인 | [배포](https://github.com/Vyrenbusiness-source/attrition-releases) | 27스타 | [원] |
| 10-25(소스 공개) | Riposte: Frontline | CoD풍 FPS, 맵 9개, 6:6 | Claude Code, three.js, PeerJS | 지오메트리 전부 코드 | [플레이](https://www.playriposte.com) · [소스(코드 MIT)](https://github.com/BenDBSS/Riposte-Frontline-Source) | 113스타, [첫 공개는 9-28](https://neongamewall.com/game/riposte-frontline) | [원]+[3] |
| 10-16 | notcs | CS2풍 FPS, 64틱 권위 서버 | Claude, Cloudflare | de_dust2 재현(권리 위험) | [PR](https://github.com/adjames1021-dotcom/notcs/pull/1) | 미확인 | [원] |

**총게임이 아닌 그래픽 화제작** ([출처](https://vibegamer.io/model/claude-opus-5-6-games), Claude 발표 직후)
- 큰 파도 서핑: raw WebGL2, 좋아요 12.5K·조회 1.5M
- 맨해튼 자전거: 에이전트 100개 이상, 좋아요 12.4K·조회 1.2M
- Higgsfield 언리얼 오픈월드: 물체 6,580개·NPC 779명, 8시간[주장], 영상만 공개

#### 꼭 봐야 할 상위 7개

1. **Quarantine**: 우리와 같은 WebGL2이고 코드가 MIT입니다. [기술 글](https://patch.gg/blog/bodycam-effect-threejs)에 어안 렌즈, 4회 노출 모션블러, 자동 노출, 가슴 흔들림 스프링, 품질 4단계의 수치가 다 있습니다. 에셋은 라이선스가 따로라 가져오면 안 됩니다.
2. **ATTRITION**: 우리 핵심과 가장 겹칩니다. 재질별로 얇은 벽을 관통하고, 모든 벽을 부술 수 있으며, 팀당 최대 4명 PvP입니다. 소스 공개 여부는 미확인입니다.
3. **Fragbreak**: 2:2 PvP 설계의 실측 자료입니다.
   - 권위 서버 30Hz, 예측·재조정, 최대 600ms 되감기
   - 지연 150ms 추가 시 100발 중 100발 명중 판정
   - 30명 시험에서 최악 간격 2,314ms. 전부 봇 시험입니다.
4. **TORDAM·LUNE**: 소규모 팀전·라운드제 브라우저 FPS라 직접 비교 대상입니다. LUNE은 HN 댓글에서 메뉴까지 거의 1분 걸린다는 지적을 받았습니다.
5. **Aftershock**: 기간 내 최대 화제작이며, 끌린 것은 "부서지는 건물"입니다. "한 번에 완성" 주장과 달리 공개 후 [492회 갱신](https://geekiki.com/blog/aftershock-jogo-de-destruicao-criado-por-gpt-6-3-astra-ja-tem-mais-de-500-mil-jogadas?lang=en)됐습니다.
6. **Blackout District·HARROW**: 지금 사람들이 기대하는 화면 수준의 기준선입니다(비, 젖은 반사, 볼류메트릭).
7. **Riposte**: 코드만으로 만든 지오메트리로 맵 9개와 모드 여러 개를 운영합니다. 콘텐츠 양의 비교 대상입니다.

**반면교사**
- 원작 에셋을 추출해 쓴 CoD 브라우저판이 10월 10~11일 [액티비전 DMCA](https://www.xda-developers.com/activision-hits-vibe-coded-classic-call-of-duty-browser-ports-with-dmca-takedowns/)로 내려갔습니다.
- Standing Rain PR에는 "아직 아무도 손으로 끝까지 플레이하지 않았다"고 적혀 있습니다.
- [중국어 실측](https://kongchang.com/articles/gpt-6-3-astrayou-xi-shi-ce-18fen-zhong-chu-cheng-pin-le-qu-que-chai-dian-yi-si)은 Astra 게임이 화면은 좋지만 재미가 부족하다고 평했습니다.

**빈자리(제 해석)**: 조선·한옥 FPS는 한국어·영어 각 1회 검색에서 안 나왔습니다. 이번 화제작은 비 오는 밤, 네온, 좀비에 몰려 있어 소재 차별성은 있어 보입니다.

#### 12월 들어 달라진 점

- **12-10 언리얼 5.9**: WebAssembly+WebGPU 웹 내보내기(실험 단계, 소스 빌드·C++ 필요). Claude Code·Codex·Cursor를 에디터에 직접 연결합니다. [공식](https://forums.unrealengine.com/t/unreal-engine-5-9-released/2880274)
- **12-11 아스트라**: [출시](https://www.macrumors.com/2026/12/11/openai-gpt-6-3-astra/) 당일 Aftershock과 BLACK RAIN이 나왔습니다.
- **12-21 Claude**: [공식](https://www.anthropic.com/news/claude-opus-5-6). 하위 에이전트 여럿으로 만든 FPS가 하루 만에 쏟아졌습니다. Astra와의 우열은 [평가가 엇갈리며](https://pub.towardsai.net/claude-opus-5-6-vs-gpt-6-3-astra-what-are-people-saying-after-day-one-eaada839a1d7?gi=8596aaa0b042), 같은 프롬프트로 총게임 손맛을 비교한 자료는 못 찾았습니다.
- **12-21 three.js r188**: [릴리스](https://github.com/mrdoob/three.js/releases/tag/r188)에서 GTAOPass·SSAOPass 등이 **삭제**되고 HemisphereLight 반사가 바뀌었습니다. 저장소를 확인하니 우리 코드가 둘 다 씁니다(`src/render/pipeline.js`, `src/render/renderer.js:44`). r180에서 바로 올리면 AO가 깨지고 [밝기도 달라집니다](https://ai-game.dev/blog/threejs-r188-lod-crossfade-gputimer).

**11월 참고**
- Genie 4가 [11-18 공개](https://x.com/GoogleDeepMind/status/2123117733709586849)됐습니다. 월드 모델로 만든 멀티 슈터 출시는 못 찾았습니다.
- 에픽 AI MegaJam(11-15 종료, 상금 $50,000)에서 [기사 시점(11-19) 최고 인기작은 AI를 쓰지 않은 저격 게임](https://kotaku.com/epic-ai-megajam-game-jam-slop-lsd-fih-aura-farming-tim-sweeney-2000758352)이었습니다. 우승작은 미발표였습니다.

#### 날짜를 확인 못 한 항목

- [Deadlatch](https://deadlatch.adarshzpatel.workers.dev/): 전술 브라우저 FPS, Claude+Blender. [목록](https://github.com/JackChen-me/awesome-claude-opus-5.6-games)에만 있습니다. 장르가 가까워 직접 열어볼 만합니다.
- [three-voxel-destruction](https://github.com/sbobyn/three-voxel-destruction): 복셀 파괴, MIT, 35스타. 9월 말 공개로 추정됩니다.
- [Extraction](https://blacksky1412.itch.io/extraction): 타르코프풍 브라우저 게임(검색 요약만 확인).
- [BLACKWATER](https://github.com/Hiraeth010/blackwater): 전술 FPS, 소스 공개. [Astra 게임 모음](https://github.com/MartinDelophy/awesome-gpt-6-astra)(511스타)에 있습니다.
- Vibe Jam 2026: 결과는 나와 있으나 발표일 미확인이라 표에서 뺐습니다.
- 최근 3개월 깃허브 트렌딩에 오른 "총게임 저장소"는 찾지 못했습니다. 게임 제작 도구 ohmygame([12-05 기준 5,340스타](https://github.com/Chestnuts-Sisyphus/gittok/issues/2198))과 agent-demos 정도입니다.

## 5. 조사 원문: 코드가 공개된 브라우저 FPS

#### 결론
- 참고 1순위는 10~12월에 나온 **EdoardoLuciani/Claude-of-Duty**(12/23 갱신)와 **cktang88/3d-fps(IRONLINE)**(12/22 갱신)다. 둘 다 코드가 MIT이고 벽 관통을 구현했다.
- 화질을 끌어올린 쪽은 "실행 중 코드 생성만"을 고집하지 않는다(내 해석). 전자는 Blender 스크립트로 오프라인 베이크하고, 후자는 CC0 스캔과 CC BY 모델을 쓴다.
- 가장 최근에 확인된 갱신은 12/24이고, 12/25 자 항목은 찾지 못했다.

**확인 범위**: 저장소 페이지, README, 커밋 목록만 읽었고 소스 파일은 열지 않았다. 페이지는 요약 도구를 거쳐 읽었으니 코드를 옮기기 전에 LICENSE 원문을 다시 확인할 것. FPS 등 성능 수치는 모두 제작자 주장이다. "토픽"은 GitHub 토픽 목록의 갱신일로, 커밋일과 다를 수 있다.

#### A. 2026년 10~12월 공개·갱신 총게임 (저장소 페이지 확인)

| 작품 | 공개 → 최종 | 라이선스 / ★ | 렌더·에셋 | 무기·멀티 | 참고 |
|---|---|---|---|---|---|
| [EdoardoLuciani/Claude-of-Duty](https://github.com/EdoardoLuciani/Claude-of-Duty) | 포크일 미확인, [브라우저 공개 11/21](https://github.com/EdoardoLuciani/Claude-of-Duty/releases) → [12/23](https://github.com/EdoardoLuciani/Claude-of-Duty/commits/main) | [MIT](https://raw.githubusercontent.com/EdoardoLuciani/Claude-of-Duty/main/LICENSE) / 1 | [r188, WebGPU 전용, TSL. 베이크 GI, GTAO, CSM, 자체 시간축 업스케일, AgX](https://raw.githubusercontent.com/EdoardoLuciani/Claude-of-Duty/main/ARCHITECTURE.md). [Blender 스크립트 베이크](https://github.com/EdoardoLuciani/Claude-of-Duty/blob/main/docs/assets.md) | 무기 7종, 물리 기반 반동·관통. 싱글. [플레이](https://claudeofduty.dev/) | 가능 |
| [cktang88/3d-fps (IRONLINE)](https://github.com/cktang88/3d-fps) | [10/8](https://github.com/cnedwin/awesome-gpt-6-3-astra) → [12/22](https://github.com/cktang88/3d-fps/commits/main) | [MIT](https://raw.githubusercontent.com/cktang88/3d-fps/main/LICENSE) / 21 | r188, WebGL2. N8AO, 갓레이, FSR1, 정적 그림자 캐시, PVS. CC0 텍스처, CC BY 모델 | 11종, 관통·낙차. 봇전만. 플레이 링크 없음 | 코드 가능, 에셋은 개별 확인(소총 애니메이션은 Fab 조건) |
| [chaxus/cordon](https://github.com/chaxus/cordon) | 미확인 → [12/9](https://github.com/chaxus/cordon/commits/main) | MIT / 7 | [자체 WebGPU 렌더러. CSM 캐시, 프록셀 안개, SSAO, GPU 재질 베이크](https://chaxus.com/notes/cordon/). 코드 생성 | 5종. 싱글. [플레이](https://cordon.chaxus.com) | 가능 |
| [Riposte-Frontline-Source](https://github.com/BenDBSS/Riposte-Frontline-Source) | [10/25 → 10/25](https://github.com/BenDBSS/Riposte-Frontline-Source/commits/main) | MIT / 113 | three.js(파일명상 r147). 형상 전부 코드, 텍스처는 CC0 | PeerJS P2P. [플레이](https://www.playriposte.com) | 코드 가능. [이름·음악·Mixamo 동작 제외](https://raw.githubusercontent.com/BenDBSS/Riposte-Frontline-Source/main/NOTICE.md) |
| [protocol-seven](https://github.com/pinchasVaknin/protocol-seven) | 미확인 → [12/24](https://github.com/pinchasVaknin/protocol-seven/commits/main) | [MIT(12/24 추가)](https://raw.githubusercontent.com/pinchasVaknin/protocol-seven/main/LICENSE) / 1 | 맵·텍스처는 코드, 무기는 Sketchfab GLB | 12종. 권위 서버(WebSocket), 예측·보간, 지연 시뮬레이터 | 코드 가능 |
| [hardpoint-zero](https://github.com/micoli/hardpoint-zero) | [12/12 → 12/23](https://github.com/micoli/hardpoint-zero/commits/main) | MIT / 0 | 모델을 TypeScript로 생성 | 12종. 호스트 권위 P2P, 지연 보상, 호스트 이전. [플레이](https://micoli.github.io/hardpoint-zero/) | 가능 |
| [Operation Ironhold](https://github.com/StarKnightt/operation-ironhold) | [7/26 → 11/3](https://github.com/StarKnightt/operation-ironhold/commits/main) | MIT / 133 | 단일 HTML, 외부 에셋 0 | 4종. 싱글. [플레이](https://starknightt.github.io/operation-ironhold/) | 가능(프롬프트도 공개) |
| [rust-harbor-iron-rain](https://github.com/TY606/rust-harbor-iron-rain) | [12/15 → 12/16](https://github.com/TY606/rust-harbor-iron-rain/commits/main) | MIT / 0 | IRONLINE 파생, r186 | 15종. [플레이](https://ty606.github.io/rust-harbor-iron-rain/) | 코드 가능, 에셋 혼합 |
| [net-fps](https://github.com/ai-2070/net-fps) | 미확인 → [12/23(토픽)](https://github.com/topics/first-person-shooter?l=javascript&o=desc&s=updated) | MIT / 2 | WebGL, 단순 | 소총 1종. 2~4인 협동, 30Hz 호스트 권위, 지연 보상. [플레이](https://net-fps.vercel.app) | 넷코드 가능 |
| [houdaofire](https://github.com/routerpipe-byte/houdaofire) | 미확인 → [12/7(토픽)](https://github.com/topics/first-person-shooter?l=typescript&o=desc&s=updated) | MIT, 에셋 CC BY 4.0 / 1 | WebGL | 자체 전용 서버, 반동 패턴. [플레이](https://gogogo.houdao.com) | 가능 |
| [signal-lost](https://github.com/fangchenantek/signal-lost) | 미확인 → [12/19(토픽)](https://github.com/topics/first-person-shooter?l=typescript&o=desc&s=updated) | 코드 MIT / 1 | WebGL2 단일 HTML | 3종. 싱글 | 코드만 |
| [corosolto/client](https://github.com/corosolto/client) | 미확인 → [12/24(토픽)](https://github.com/topics/browser-game?l=javascript&o=desc&s=stars) | **AGPL-3.0** / 265 | r160, GLB 다수 | 멀티 베타. [플레이](https://www.corosolto.com.br/) | 코드 복사 시 우리도 공개 의무, 열람만 |
| [gun-game](https://github.com/do-rice-king/gun-game) | 미확인 → [12/18(토픽)](https://github.com/topics/first-person-shooter?l=javascript&o=desc&s=updated) | **AGPL-3.0** / 0 | r187, CC0·CC BY 총기 GLB | 29종 | 열람만 |
| [dust2-web (DUSKRAIN)](https://github.com/ETO-ze/dust2-web) | [목록 등록 12/19](https://vibegamebox.com/games/duskrain-fps/), 최종 [12/18](https://github.com/ETO-ze/dust2-web/commits/main) | 코드 MIT / 31 | WebGL | 최대 10인 방, WebSocket. [플레이](https://cs2.duskrain.cn/) | Dust II 계열 맵·스킨은 권리 위험, 쓰지 말 것 |
| [SANDLINE](https://github.com/xilinnihao-afk/sandline-threejs-fps) | [9/21](https://github.com/TripoGrowthLab/awesome-astra-prompts/issues/1) → README 기준 10/31 | 코드 MIT / 8 | 바이너리 에셋은 저장소에 없음 | 봇전. [플레이](https://ihca.cn/sandline/) | 코드만 |
| [frontal-force](https://github.com/fawwaz1st/frontal-force) | [11/1 → 12/9](https://github.com/fawwaz1st/frontal-force/commits/main) | 미확인 / 0 | 소개는 WebGPU지만 README는 WebGL2 | 10종 | 보류 |
| [chokepoint-game](https://github.com/lgcarrier/chokepoint-game) | 미확인 → [12/24(토픽)](https://github.com/topics/first-person-shooter?l=javascript&o=desc&s=updated) | **모든 권리 유보** / 0 | , | 비공개 방 5:5 | 불가 |

[make.fun $1,000 전술 FPS 현상공모](https://make.fun/bounty/threejs-fps-02) 출품작도 GitHub에 여럿 있지만, 우승작의 저장소는 특정하지 못했고 개별 검토도 하지 않았다.

#### B. 10월 이전 총게임과 비슈팅 고화질작 (저장소 페이지 확인)
- [browser-shooter](https://github.com/vkopitsa/browser-shooter): MIT, ★1, [최종 7/20](https://github.com/vkopitsa/browser-shooter/commits/main). React Three Fiber, WebRTC P2P 5:5.
- [gogh-strike](https://github.com/petergpt/gogh-strike): 코드와 자체 아트 모두 MIT, ★17, [9/5](https://github.com/petergpt/gogh-strike/commits/main). Blender 생성 스크립트 포함, 봇전.
- [tinystrike](https://github.com/guyz/tinystrike): ISC, ★8, [7/27](https://github.com/guyz/tinystrike/commits/main). 온라인 멀티 있음.
- [tidewater](https://github.com/dgreenheck/tidewater): MIT, ★1.6k, [9/25](https://github.com/dgreenheck/tidewater/commits/main). 낚시 게임, 자체 WebGPU. 접촉 경화 그림자, 화면공간 접촉 그림자, GTAO, TAAU.
- [threejs-conference](https://github.com/ektogamat/threejs-conference): 코드 MIT, ★206, 9월. WebGPU·TSL 비 오는 골목. 모델·텍스처는 MIT에서 제외.
- [valley-ride](https://github.com/StarKnightt/valley-ride): 코드 MIT, ★7, 갱신일 미확인. WebGPU·TSL, 3단 그림자, Poly Haven CC0.

#### C. 소스를 확인하지 못했거나 쓸 수 없는 것
- [Afterlight FPS](https://vibegamer.io/game/afterlight-fps)(12/21, 약 79MB), [DYSTOPIA](https://zadely.com/games/dystopia/)(r186, WebGPU·TSL): 소스 링크 없음.
- Blackout District, Bodycam Style Game([목록](https://vibegamer.io/model/claude-opus-5-6-games)), [Deadlatch](https://github.com/JackChen-me/awesome-claude-opus-5.6-games): 목록에 플레이 링크만 있고 소스 링크는 없음.
- [Standing Rain](https://github.com/RezAIT00/agent-demos/tree/main/prompts/standing-rain)([12/21](https://raw.githubusercontent.com/RezAIT00/agent-demos/main/prompts/standing-rain/generations/opus-5.6-claude-code-team/NOTES.md), 저장소 ★841): HTML과 제작 노트는 공개돼 있다. 라이선스를 찾지 못했으므로 기법만 참고.
- latchlight(WebGPU 바디캠 공포 FPS): 검색에는 나오지만 [페이지](https://github.com/yusenthebot/latchlight)는 404였다.
- [awesome-ai-browser-games](https://github.com/seraseraqqq/awesome-ai-browser-games)(README 10/26 갱신), [Vibe-Coded-Games](https://github.com/delightc123/Vibe-Coded-Games)(★7): 게임 소스가 아니라 링크 모음.

#### D. Claude of Duty 원본의 평판
- [★3.6k, 포크 553, MIT, 커밋 2개](https://github.com/mshumer/Claude-of-Duty).
- **제작자가 인정한 한계**([정리 글](https://bunpav.com/blog/claude-of-duty-ai-fps-threejs-matt-shumer-july-2026)): 비평 점수 최고 5.05/10, 블라인드 비교에서 전부 실제 CoD를 선택. 손은 각진 덩어리, 재질은 가까이서 노이즈, p50 28~30fps.
- **제3자 글**: ["한 번에 만들었다"는 표현은 오해 소지가 있고, 병렬 에이전트가 결함을 늘렸다](https://note.com/agent_aiko/n/n9a6992e668dd?hl=en)고 지적한다. 저자가 직접 플레이했다는 기록은 없다. HN·Reddit 토론은 찾지 못했다.
- **출처 의혹(미해결)**: [이슈 #25](https://github.com/mshumer/Claude-of-Duty/issues/25)가 [DeadZone](https://github.com/zerocool-source/DeadZone)에서 코드를 가져왔다고 주장했다. 제기자가 "오해"라며 닫았다가 같은 날 다시 열었고, 증거는 없다.
- **미병합 수정**: [열린 PR 16개](https://github.com/mshumer/Claude-of-Duty/pulls)에 실질적인 버그 수정이 있다. 원본을 분석 중이면 #5(탄도·래그돌), #9(무기 클립), #10(1인칭 무기 렌더·하늘), #2(성능)를 함께 볼 것.
- **파생작**: 최대는 위의 EdoardoLuciani 포크(커밋 2,587개). [Vibe Slops II](https://github.com/delightc123/Vibe-Coded-Games)는 추출한 맵 형상을 쓴다고 소개돼 권리 위험이 있다.

#### E. 우리 게임에 참고할 상위 5개
1. **https://github.com/EdoardoLuciani/Claude-of-Duty** , 우리 약점과 가장 많이 겹친다.
   - 관통: 벽이 소모한 깊이만큼 탄속을 깎고, 여러 겹을 합산한다. 목조 벽에 맞는 방식이다.
   - 화면: [실내 반사광 베이크, 총이 방 조명을 따르고 건물 그림자가 총신에 드리움](https://github.com/EdoardoLuciani/Claude-of-Duty/releases/tag/v2.0.0).
   - 한계: WebGPU 전용이라 셰이더는 그대로 못 쓰고, 탄도·반동·베이크 구조만 옮길 수 있다.
2. **https://github.com/cktang88/3d-fps** , 우리와 같은 WebGL2라 이식이 가장 쉽다.
   - [드로콜 400회·삼각형 120만 예산](https://raw.githubusercontent.com/cktang88/3d-fps/main/docs/PERF.md)과 [반동 수치 모델](https://raw.githubusercontent.com/cktang88/3d-fps/main/docs/RECOIL_RESEARCH.md)이 문서로 있다. 킥이 80ms 안에 약 95% 도달한다.
   - [docs](https://github.com/cktang88/3d-fps/tree/main/docs)에 총 표면, 탄흔, 1인칭 구도 문서도 있다. 실제 GPU FPS 측정은 확인한 범위에 없다.
3. **https://github.com/BenDBSS/Riposte-Frontline-Source** , 총과 병사를 모델 파일 없이 코드로 만든다. "상자 같은 총"의 직접 비교 대상은 `src/06-*`다. 주석은 프랑스어.
4. **https://github.com/chaxus/cordon** , 코드 생성 재질을 부팅 때 GPU로 굽는 구조와 그림자 캐시. 설계 글이 상세하다. three.js를 쓰지 않아 개념만 참고.
5. **https://github.com/pinchasVaknin/protocol-seven** , 2:2 PvP용 권위 서버와 헤드리스 부하 시험 도구. 서버 없이 간다면 **https://github.com/micoli/hardpoint-zero** 가 대안이다.

**공통 주의**: MIT 코드를 쓰면 저작권 고지를 남겨야 한다. 코드가 MIT여도 모델·소리·동작은 대부분 별도 조건이다.

## 6. 조사 원문: 화면 품질을 만드는 방법과 자산, 라이선스

#### 결론
화제작 화면이 좋은 이유는 "모델이 코드를 잘 짜서"보다 **구운 간접광 + 스캔 재질 + Blender로 만든 모따기 있는 형상 + 스크린샷 반복 검수**에 가깝다. 우리는 r180/WebGL2를 유지하고 이 네 가지를 먼저 넣는 편이 낫다(제 판단).

**근거 사례**
- **전부 코드로 만든 쪽의 한계:** Claude of Duty(r180, WebGL2, 아트 에셋 0)는 자체 AI 비평에서 3.59→5.05/10에 그쳤다. 블라인드 비교에서도 비평가 전원이 실제 게임 화면을 골랐다. 애플 노트북 ultra에서 28~30fps. https://github.com/mshumer/Claude-of-Duty
- **우리와 가장 비슷한 성공 사례:** Market District(전술 FPS, WebGL2, r170).
  - 구성: 헤드리스 Blender 스크립트 3개, 스캔 PBR, 구운 프로브 158×8×161(약 30초), GTAO, KTX2.
  - 성능: M4 Pro, High, 1512×846에서 평균 60fps. 단, 소총은 Blender가 아니라 코드로 만들었다.
  - https://github.com/nguyenphuquang1234567/market-district
- **Cockroach Simulator:** WebGL2, Cycles로 구운 빛, Poly Haven 스캔. fps는 미기재. https://github.com/marginsystems/cockroach-simulator
- **Claude 화제작(2차 출처):** BLACKOUT DISTRICT는 Blender 스크립트 모델 216만 삼각형, HARROW는 Blender/SDF 에셋 173개. https://vibegamer.io/model/claude-opus-5-6-games
- **Astra(OpenAI 공식 글):** Void Explorer는 이미지 생성을 텍스처가 아니라 **목표 그림**으로 썼다. 그 뒤 Blender 모델 제작과 Playwright 스크린샷 검수를 반복했다. https://developers.openai.com/blog/how-to-build-games-with-astra

#### 효과가 큰 순서 (순위는 제 판단)

| 방법 | 좋아지는 것 | 우리 비용 | 라이선스/위험 | 근거 |
|---|---|---|---|---|
| 1. 간접광 굽기(Cycles 라이트맵 또는 프로브) + AO | 평평함, 약한 접지 그림자, 대청·처마 밑 깊이감 | 중. 겹치지 않는 UV2 필요. 움직이는 문·파괴된 벽의 빛은 갱신 안 됨 | N8AO는 CC0, r161+ 권장, M5 Max 1080p Medium 약 0.7ms. 아래 스킬은 MIT, three 0.180 고정(별 1개로 검증 적음) | https://ben3d.ca/blog/how-aaa-games-light-indoor-scenes · https://github.com/N8python/n8ao · https://github.com/marginsystems/threejs-game-rendering |
| 2. 스캔 PBR + HDRI로 교체 | 나무·흙·회벽·돌 질감 | 하~중. KTX2 압축 필요 | Poly Haven·ambientCG는 CC0, 상업 이용 가능, 표기 불필요 | https://polyhaven.com/license · https://docs.ambientcg.com/license/ |
| 3. 헤드리스 Blender로 총·목부재 제작 → GLB | 상자 같은 총, 각진 기둥·공포 | 중. 스크립트→렌더 확인→수정 반복 | 에이전트가 임의 Python을 실행하므로 격리. meshopt 양자화와 flatten/prune이 피벗을 망가뜨린 사례 있음 | https://github.com/czlonkowski/blender-web-3d-skill · https://vibegamer.io/blog/blender-mcp |
| 4. 전통건축 공개 3D 활용 | 빈 마당, 고증 | 중. 동당 35만~44만 삼각형이라 감량 필요. 충돌·관통용 형상은 별도 유지 | 출처표시 필수 | 아래 목록 |
| 5. 타격감 | 쏘는 맛 | 하~중 | 과한 화면 흔들림은 멀미 유발, 끄기 옵션 필요 | 아래 항목 |
| 6. 이미지 생성 텍스처·데칼 | 창호지, 단청, 얼룩, 현판 등 공개 자산에 없는 것 | 하 | OpenAI 서비스 계약(API·기업)은 출력물을 고객 소유로 규정. PBR 추정 모델 Ubisoft CHORD는 연구 전용 | https://openai.com/policies/services-agreement/ · https://github.com/ubisoft/ubisoft-laforge-chord/ |
| 7. 3D 생성기 | 항아리·바구니 같은 소품 | 하 | 총·건물에는 부적합. 약관은 아래 | https://www.meshy.ai/blog/hi3d-vs-meshy-vs-tripo |
| 8. 반해상도 빛줄기·옅은 안개 | 공기감 | 중 | ms 실측 못 찾음. PvP 시야 공정성 문제 | https://github.com/Ameobea/three-good-godrays |
| 9. WebGPU/TSL 전환 | SSGI 등 새 기법 | 상. ShaderMaterial·onBeforeCompile·EffectComposer가 동작 안 함 | 지원율 약 87%, "항상 더 빠르지 않다" | https://www.utsubo.com/blog/webgpu-threejs-migration-guide |
| 10. 가우시안 스플랫 원경 | 산세 실사감 | 상. 1천만 개가 SPZ로 약 200~250MB | FPS 적용 사례 못 찾음 | https://worldlabs.ai/blog/spark-2.0 |

**버전 함정**
- three.js 내장 `LightProbeGridWebGL`은 r186에서 붙은 이름이다(그 전 이름은 LightProbeGrid, 도입 버전 미확인). 배치 캡처로 약 4배 빨라진 것은 r187이다.
- three-lightmap-baker(MIT)는 `>=0.185.1 <0.186.0` 전용이다.
- 따라서 r180에서는 Blender에서 굽는 길이 가장 단순하다.
- 출처: https://github.com/mrdoob/three.js/releases/tag/r186 · https://github.com/mrdoob/three.js/releases/tag/r187 · https://github.com/Ibrahim-3d/three-lightmap-baker

**이미지 생성 → PBR 흐름**
- 전용 도구(3D AI Studio)는 Base Color·Normal·Roughness·Metalness·Height 5장과 반복 미리보기를 준다. 내려받기는 유료다. https://docs.3daistudio.com/textures/seamless-texture
- 범용 이미지 모델로 PBR 세트까지 만든 상세 공개 사례는 찾지 못했다.
- 제안(추정): 그림자 없는 정면 알베도 생성 → 반 칸 밀어 이음새 수정 → 2×2 반복 확인 → 높이맵에서 노멀 계산 → 거칠기는 재질별로 손 조정.

#### 3D 생성기 품질과 약관
- **품질:** Meshy 자사 글이 Meshy·Tripo 모두 "건축, 차량, 기계 부품"은 스캔한 유기물 같은 토폴로지로 나온다고 인정한다. 2026-09-28 동일 사진 시험: Meshy 7 30,076 삼각형/11MB, Rodin Gen-2.5 High 50만/34.3MB. https://fuser.studio/articles/meshy-vs-rodin-vs-tripo
- **Hunyuan3D 2.1 공개 가중치: 사용 금지로 봐야 한다.** 라이선스 허용 지역에서 **한국**·EU·영국이 제외된다. 호스팅판 약관은 미확인. https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1/blob/main/LICENSE
- **Meshy:** 무료는 결과물을 Meshy가 소유하고 CC BY 4.0으로 제공, 유료는 고객 소유. https://www.meshy.ai/terms-of-use
- **Tripo:** 무료는 비상업, Pro 이상 상업 가능. 공식 페이지가 403이라 제3자 인용으로 확인. https://assetforgeindex.com/guides/tripo-commercial-use
- **Rodin:** "구독 플랜에 따라" 상업 이용. 어느 플랜인지는 약관에 없음. https://hyper3d.ai/legal/terms
- **Quaternius:** 이제 전부 CC0가 아니다. 키트마다 CC0 또는 QAL이므로 개별 확인. https://quaternius.com/faq.html
- **Kenney:** CC0, 표기 불필요(검색 발췌로만 확인). https://kenney.nl/support

#### 타격감
개발자 10명 인터뷰 논문 기준(독립·전술 슈터 편중, 오디오 근거는 1명): https://www.diva-portal.org/smash/get/diva2:1971715/FULLTEXT01.pdf
- 총 모델 반동과 카메라 반동을 분리한다.
- 시점을 돌릴 때 총이 늦게 따라오다 살짝 지나치는 흔들림(sway)을 넣는다. 한 개발자는 "반동과 sway만 맞으면 90%"라고 했다.
- 화면 흔들림은 롤 축 위주로 준다.
- 총구 화염은 아래로 기울이고 몇 프레임 더 남긴다.
- 총성은 저음·중역·기계음·장식음으로 쌓고, 저음만 빼고 음높이를 매번 바꾼다.
- 수치 출발점(블로그): 히트마커 50~100ms, 소총 흔들림 2~3px/40ms. https://www.strayspark.studio/blog/fps-game-design-fundamentals-ue5
- 추정: PvP에서는 히트스톱 대신 재질별 관통 효과(창호지 찢김, 나무 파편, 흙먼지)가 우리 게임의 차별점이 된다.

#### 한국 전통건축 공개 자산
1. **한국문화정보원 Sketchfab , 우리 게임에 가장 적합.** 423개. 조선 관아인 **제주목관아** 건물이 있다. 확인한 두 건 모두 CC BY 4.0.
   - 중대문(352.4k 삼각형) https://sketchfab.com/3d-models/kcisa-chungdaemun-85e189112cd442b8a11a1c664e16a387
   - 귤림당(436.1k) https://sketchfab.com/3d-models/kcisa-gyullimdang-c0d029ac0389439487daaed9233c241a
   - 관덕정·망경루·우련당·창원의 집·수내동 초가도 있으나 라이선스는 개별 확인 필요. https://sketchfab.com/kcisameta
2. **국가유산청 Sketchfab.** 1,187개, 소품 다수. 화톳불(2.4k)은 CC BY 4.0이며 상업 이용 시 "Korea Heritage Service" 표기. https://sketchfab.com/KHS_Asset · https://sketchfab.com/3d-models/brazier-eb94faecea934a4b9401dcfe150895da
3. **공공데이터포털 실측모델(무료).**
   - 창덕궁 연경당 사랑채·안채: OBJ, 공공누리 제1유형. https://www.data.go.kr/data/15114673/fileData.do · https://www.data.go.kr/data/15114675/fileData.do
   - 경복궁 동수문장청: FBX, "이용허락범위 제한 없음". https://www.data.go.kr/data/15092150/fileData.do
4. **국가유산 디지털 서비스.** 3D 에셋 상세 페이지에 제1유형, "출처표시 조건 하에 자유이용 가능"으로 표시. https://digital.khs.go.kr/heritage/catalogDetail.do · 2026-06-08에 3D 545건·문양 262건 추가 개방. https://view.asiae.co.kr/article/2026060712390550376
5. **문화포털 단청 문양.** 제주 대정향교 단청: 출처표시, 상업 이용·변형 가능. https://www.culture.go.kr/tradition/designPatternView.do?seq=367&did=77611&reffer=shape&dpid=143&sType=05
6. **국립중앙박물관 3D 134건.** 무료·자유 이용, 출처표시 필수. 목록에서 확인된 무기는 요령식동검뿐. https://www.museum.go.kr/MUSEUM/contents/M0505000000.do
7. **openworld-assets-kogl1.** 위 공공 자산을 웹용 GLB로 줄인 제3자 모음. 편하지만 원본 페이지에서 유형을 대조해야 한다. https://github.com/totokim222111/openworld-assets-kogl1
8. **국가유산청 Unity판.** 공공누리가 아니라 Unity 표준 EULA가 적용되므로 1~4번에서 받는 편이 안전하다. https://assetstore.unity.com/packages/3d/environments/historic/khs-gwolnaegaksa-in-palace-offices-changdeokgung-palace-350736

**공공누리 유형:** 1유형은 상업·변형 가능, 2유형은 상업 금지, 3유형은 변형 금지, 4유형은 둘 다 금지. 감량·변환도 변형으로 보고 **1유형만** 쓰길 권한다(해석은 제 판단). https://www.khs.go.kr/html/HtmlPage.do?pg=%2Fguide%2Fcopyright.jsp&mn=NS_08_03

#### 근거가 약하거나 미확인
- 에이전트가 헤드리스 Blender로 만든 **총**의 품질 사례는 못 찾았다. 3번 순위는 추정이며, 한 자루 시험 제작이 먼저다.
- 화제작의 fps·제작 시간은 대부분 제작자 자기보고이거나 집계 사이트 수치다.
- 조총 공개 3D, 기와·창호지 전용 공개 텍스처는 찾지 못했다.
- 문화포털 메타버스데이터랩의 제주목관아 **부재 모듈**은 서버 503으로 이용 조건을 못 봤다. 매우 유용할 수 있어 재확인 권장. https://www.culture.go.kr/datametaverse/bbs/board.php?bo_table=building&wr_id=454
- 페이지는 자동 요약 도구로 읽었다. 실제 탑재 전 라이선스 문구를 원문에서 다시 확인하고, 에셋별 출처·날짜 기록을 남겨야 한다.

**첫 단계 제안:** 동헌 한 채와 마당만 골라 1·2·3번을 적용하고 같은 카메라로 전후를 비교한다. 병렬 분담보다 한 담당자의 순차 작업이 나았다는 Claude of Duty의 기록도 참고할 만하다.

## 7. 조사 원문: 아스트라로 만든 총게임

**한계**
- 웹 글만 읽었고, 화면을 직접 보거나 플레이하지 않았다.
- agihunt 두 글(18분 FPS, 열차 FPS)은 403, X 원문은 402로 막혀 검색 요약과 2차 목록으로 확인했다.
- 제작 시간은 모두 제작자 주장이며, 독립 측정은 없다.
- 12-25자 새 작품은 못 찾았다. 가장 최신은 12-24 Dark Veil 0.89.0이다.

근거: **저**=저장소·문서 확인, **본**=제작자 주장, **3**=제3자 실행·등재. 날짜는 모두 2026년이고 "ID"는 X 게시물 번호로 계산한 날짜다.

#### 1. 브라우저 총게임, 소스 공개

| 작품·날짜 | 엔진 | 에셋 방식 | 시간·반복 | 플레이/소스 | 근거 |
|---|---|---|---|---|---|
| **IRONLINE** (저장소 10-08 생성, 최근 커밋 12-22) | three.js r188, Rapier, N8AO, FSR1 | Poly Haven·ambientCG 스캔 재질, Sketchfab 총·팔(CC BY 등), Blender 리깅 | 시간 미확인, 커밋 1,275 | 로컬 실행만. [소스 MIT](https://github.com/cktang88/3d-fps) | 저 |
| **Dead Air / Tempest** (12-13) | three.js **r180**, WebGL2 (UE5.8판 별도) | Poly Haven CC0 사진 재질, GLSL | 1판 약 26분, 폭풍판 약 17분 | [플레이](https://dead-air-tempest.vercel.app/) · [소스 MIT](https://github.com/az9713/gpt-6.3-astra-fps-game) | 저·본 |
| **SKYFRAY** (12-15) 봇 15명 배틀로얄 | three.js (소개문에는 UE5.9로 적혀 모순) | Blender, GLB·WebP | 커밋 50 | [플레이](https://seeconever.github.io/skyfray/) · [소스 MIT](https://github.com/seeconever/skyfray) | 저 |
| **Breakwater** = "울트라 리얼 FPS 18분" (12-11) | **Godot 4.5.1** 웹 빌드 | Poly Haven CC0 재질·하늘, 나머지 자체 제작 | 18분 | [플레이](https://rezait00.github.io/breakwater/) · [소스](https://github.com/RezAIT00/breakwater) (라이선스 미확인) | 저·본 |
| **Rust Harbor** (12-15~16) IRONLINE 개조판 | three.js r186 | IRONLINE 계열 + 사진측량 모델 | 미확인. Astra 사용 표기 없음 | [플레이](https://ty606.github.io/rust-harbor-iron-rain/) · [소스 MIT](https://github.com/TY606/rust-harbor-iron-rain) | 저 |
| **SANDLINE** (9-21 공개, 10-31 갱신) | three.js, Rapier | 제3자 총·맵(소스에 미포함) | 여러 차례 대화, 횟수 미확인 | [플레이](https://ihca.cn/sandline/) · [코드 MIT](https://github.com/xilinnihao-afk/sandline-threejs-fps) | 저·본 |
| **Gogh Strike** (9-4) 회화풍 | three.js | Blender, MakeHuman CC0 | 커밋 6 | [소스 MIT](https://github.com/petergpt/gogh-strike) | 저 |

#### 2. 브라우저 총게임, 소스 비공개 또는 미확인

| 작품·날짜 | 엔진 | 에셋 방식 | 시간·반복 | 플레이 | 근거 |
|---|---|---|---|---|---|
| **SkyFall** (12월, 12-21 등재) | three.js **r180**, WebGL2 | **참고 이미지 생성 → Blender로 총·로봇·소품 제작** | 120시간 | [링크](https://patch.gg/play/bennykok/skyfall) · [출처](https://browsergaming.com/games/sky-fall/) | 본·3 |
| **FPS (Eric Li)** (12-16) 초대 코드 멀티 | three.js r187, WebGL2 | Blender, Tripo, GPT Image, 텍스처 팩 | 약 하루 | [링크](https://fps.ericli.io/) · [출처](https://browsergaming.com/games/fps-ericli/) | 본·3 |
| **BLACK RAIN** (12-12) | three.js | Blender-Python 메시 80개, 759,212 삼각형, 9.86MB | 50분 | [링크](https://blackrain-last-district-7gz.tokengremlin.chatgpt.site/) · [출처](https://browsergaming.com/games/black-rain/) | 본·3 |
| **Last Signal** 시부야 (12-19) | WebGPU | 미확인 (코드 약 17MB) | 3일 | [링크](https://last-signal-shibuya.blackabode4.chatgpt.site/) · [출처](https://agentplugins.pro/ai-games/gpt-6-3-astra/last-signal-shibuya-zombie-fps/) | 본 |
| **Corvin '56** (12-12 등재) | three.js r180 | Blender, 시대 사진 참고 | 첫 판 약 1시간 + 추가 프롬프트 몇 번 | [링크](https://1956.litbase.hu/) · [출처](https://browsergaming.com/games/corvin-56/) | 본·3 |
| **SUDESTADA** (12-12) | 미확인 | 미확인 | 1시간 12분(4K 예고편 포함) | [링크](https://sudestada.firt.chatgpt.site/) · [출처](https://agentplugins.pro/ai-games/gpt-6-3-astra/sudestada-buenos-aires-fps/) | 본 |
| **FOUNDRY SHIFT** 6v6 (12-11) | three.js | 소리까지 코드 | 미확인 | [링크](https://foundry-shift.vraserx.chatgpt.site) · [출처](https://browsergaming.com/tech/gpt-6-3-astra/) | 3 |
| **Aftershock** 파괴 (12-11) | Spawn v7, WebGPU | 미확인 | 7일간 1,403개 버전 | [링크](https://www.spawn.co/@mattshumer/aftershock) · [출처](https://projedefteri.com/en/blog/gpt-6-3-astra-games/) | 본·3 |
| **Dark Veil** (제작기 10-14 ID, 최신판 12-24) | Rust + wgpu(WebGPU) | 코드 생성 | 버전 0.89.0 | [링크](https://playdarkveil.com/) | 본 |
| **Black Mass** (11-17, GPT-6.2) | three.js, 10.8MB | 총·손을 Blender로 만든 뒤 2D 그림으로 변환 | "한 번에" | [출처](https://neongamewall.com/game/black-mass) | 본·3 |

#### 3. 영상만 있거나 다른 엔진

- **지하철 FPS** (12-12): Godot+Blender, 참고 이미지 사용, 26분. 플레이·소스 없음. [출처](https://agentplugins.pro/ai-games/gpt-6-3-astra/subway-fps-blender-godot/)
- **Unaccounted For** (12-20): UE5.9, 50시간 이상. [출처](https://agentplugins.pro/ai-games/gpt-6-3-astra/unaccounted-for-plastic-soldier-fps/)
- **Dernier Relais** (12-17): three.js+UE+fal, 며칠. [출처](https://agentplugins.pro/ai-games/gpt-6-3-astra/dernier-relais-cameroon-fps-demo/)
- **바디캠풍 슈터** (12-12): 20회 반복, 엔진 미확인. [출처](https://agentplugins.pro/ai-games/gpt-6-3-astra/body-cam-style-game/)
- **axbehr의 스타크래프트풍 FPS** (9-16): Unity, 36시간. 텍스처는 이미지 생성, 괴물은 Blender 모델링·리깅. [원문](https://x.com/axbehr/status/2100285943966237087)
- **Halo풍 10v10** (9-3 ID): Tesana 제작기. 멀티 기능은 [독립 검증되지 않았다](https://github.com/magiccreator-ai/awesome-gpt-6-astra).
- **열차 위 FPS**: 제작자·엔진·날짜 미확인. [출처](https://agihunt.info/en/p/1a271b1b0c943f0a937d62b6e72)

#### 화면이 좋아 보이는 공통 요인

1. **벽·바닥에 실사 스캔 재질과 HDRI를 쓴다.** 사실풍 공개작인 IRONLINE, Rust Harbor, Breakwater, Dead Air가 모두 Poly Haven을 쓴다([Breakwater 목록](https://github.com/RezAIT00/breakwater/blob/main/credits/GAME.txt)). "울트라 리얼 18분"도 재질은 순수 코드가 아니다. 우리와 가장 크게 다른 점이다.
2. **총을 따로 공들여 만든다.** SkyFall과 Corvin '56은 Blender를, IRONLINE은 기존 모델을 썼다. IRONLINE의 [1인칭 화면 기준](https://github.com/cktang88/3d-fps/blob/main/docs/FP_FRAMING.md):
   - 총 전용 수직 시야각 52도
   - 소총이 화면 오른쪽 약 40% 차지
   - 총은 실물의 1.2배
   - 접촉부 그늘을 미리 구움
3. **목표 사진을 먼저 두고 같은 카메라로 비교한다.** IRONLINE은 AI 생성 사진 24장과 게임 화면을 짝지어 별도 검토자가 결함을 적는다([프롬프트 공개](https://github.com/cktang88/3d-fps/blob/main/docs/maps/GRAPHICS_PROMPTS.md)). SkyFall과 지하철 FPS도 참고 이미지에서 출발했다.
4. **빛이 여러 번 반사된다.** 비전투 작품 Afterlight(12-12)는 G키로 반사광을 끄면 그늘이 눈에 띄게 어두워진다고 [제3자가 확인](https://agentplugins.pro/ai-games/gpt-6-3-astra/afterlight-abandoned-pool/)했다.
5. **비·밤·안개·젖은 바닥이 많다.** BLACK RAIN, Tempest, Last Signal, SUDESTADA가 그렇다. 빈 공간을 가려 주는 효과도 있을 것이다(내 추론). 비용은 크다. Tempest는 Intel 내장 그래픽 1366×768에서 [24.7fps](https://github.com/az9713/gpt-6.3-astra-fps-game/blob/main/DEVELOPMENT-JOURNEY.md)였다(45프레임 표본).
6. **흔적과 소품에 이유가 있다.** IRONLINE 지침은 윤곽 → 지지 구조 → 이음매 순으로 쌓고, 물 흐른 자국은 이음매 아래, 벗겨짐은 노출된 모서리에만 두라고 한다([지침](https://github.com/cktang88/3d-fps/blob/main/docs/maps/DETAIL_PROMPTS.md)).
7. **오래 반복한다.** 커밋 1,275개, 120시간, 50시간 이상, 1,403개 버전.

**공개 프롬프트는 짧다**
- Breakwater: "MAKE AN FPS, EVERYTHING ULTRA REALISTIC then make a beautiful trailer mp4"
- [BLACK RAIN](https://github.com/JackChen-me/awesome-gpt-6.3-astra-games/blob/main/prompts/zombie-city-storm-browser-game.md): 사실적 AAA 품질, 젖은 거리 반사, 부피 안개, 영화적 조명, 사실적 총 동작, 외부 에셋 금지
- 품질 차이는 프롬프트 문구보다 재질·참고 이미지·반복에서 온다고 본다(내 판단).

#### 과장으로 보이는 것

- **Aftershock "한 번에":** 첫 프롬프트는 공개 사흘 전인 12-8에 보냈고, Spawn의 기존 엔진 위에서 만들었다. 이후 1,403개 버전이 나왔다([출처](https://projedefteri.com/en/blog/gpt-6-3-astra-games/)). 제작자는 Spawn 투자자다.
- **지하철 FPS 26분:** 개발자들이 [거짓이라고 반박](https://x.com/RVL1389/status/2131860267176730725)했다. 제작자가 증거 영상을 올렸다는 말은 있으나 확인하지 못했다.
- **Breakwater 18분:** 현재 저장소에는 다른 작전들도 들어 있어, 지금 화면을 18분의 결과로 보면 안 된다.
- **IRONLINE "아스트라 + Claude 제작":** 저장소는 10-08 생성, 6.3 출시는 12-11이다. [12-22 커밋](https://github.com/cktang88/3d-fps/commits/main/) 대부분은 claude 공동 작성이다. Astra 단독 성과가 아니며, 실제 그래픽카드 FPS도 [미측정](https://github.com/cktang88/3d-fps/blob/main/docs/PERF.md)이다.
- **"AAA 실사":** Dead Air 제작 기록은 두 판 모두 AAA 실사 수준을 [입증하지 못했다](https://github.com/az9713/gpt-6.3-astra-fps-game/blob/main/DEVELOPMENT-JOURNEY-2.md)고 적었다.
- **BLACK RAIN:** 제3자 AI 시험은 [11초 만에 사망](https://agentplugins.pro/ai-games/gpt-6-3-astra/zombie-city-storm-browser-game/)해, 게임 완성도를 보여 주는 근거는 거의 없다.

#### 우리에게 바로 쓸 것

- **먼저 볼 것:** IRONLINE 문서, 우리와 같은 r180·WebGL2인 SkyFall, r180 소스가 있는 Dead Air.
- **효과가 클 순서(내 판단):** CC0 스캔 재질 도입 → Blender로 총 재제작 → 목표 사진과 같은 카메라로 비교.
- **주의:** IRONLINE의 총·팔·동작은 CC BY, Fab, 라이선스 미표기가 섞여 있어 그대로 가져오면 안 된다. 코드와 절차만 참고하는 편이 안전하다.
- **2:2 PvP:** 소스가 공개된 7개 중 온라인 대전이 문서로 확인된 것은 없다.

## 8. 조사 원문: 한국 화제작, 과장 검증, 조선풍 경쟁작

### 한국 화제작·과장 검증·조선풍 경쟁작 (2026-12-25 기준)

표기: [원문]=페이지를 직접 읽음, [검색]=검색 요약만 확인, [주장]=제작자 말.

#### 핵심
- 서든어택풍 FPS는 **ASTRA ATTACK(아스트라 어택, 제작자 봄바다)**으로 보인다. MTN 기사에는 게임 이름이 없다. 커뮤니티 배포, 창고 맵, 접속 대기열이 일치해 내가 연결한 것이다.
- 10~12월 한국 최대 화제작은 웹 데모가 아니라 약 1년 걸린 유료 게임 **슬롯바운드**다.
- AI로 만든 조선 배경 FPS는 이번 검색에서 하나도 안 나왔다.

#### 화제작
| 이름(날짜) | 무엇 | 만든 방법 | 화제성 | 지금 상태 |
|---|---|---|---|---|
| **슬롯바운드** (11/13 출시) | 한국 1인 개발 슬롯+디펜스 | 코덱스 계정 2개, 약 1년. 코드는 "사실상 거의 전부 AI" [주장] | 첫 주 20만 장·약 133만 달러(개발사 발표), 최고 동접 32,770(11/18) | 12/24 동접 2,982 [검색]. 출시 전 중국 복제작 2개 |
| **디필레이드** (12/15 얼리액세스) | 해외 1인 개발 RTS | 고도 엔진. 건물·텍스트·효과 일부만 AI. 병사 모델·차량은 사람 제작 | 스팀 매출 1위, 최고 동접 16,629(12/19) [검색] | 12/22 동접 10,238 [검색] |
| **사이버펑크풍 데모** (12/12) | fal 엔지니어 시카르의 UE5 영상 | 아스트라+블렌더+Tripo, 12시간 [주장] | 하루 안에 조회수 750만 | 프로젝트 파일 비공개 |
| **Aftershock** (12/11) | 브라우저 도시 파괴 | 아스트라, "원샷" [주장] | X 700만+ 조회, 누적 1,191,902회 플레이 | 조회 시점 접속 246명 |
| **산타스팩토리** (12/23) | 노치의 무료 브라우저 공장 게임 | 아트·음악·기획은 사람, 프로그래밍은 대부분 바이브 코딩, 몇 주 | 이용자 수 미확인 | 공개 중 |
| **Critterz / Bite Size Town** (12/21) | OpenAI 무료 배포 UE 게임 | GPT-Ada, 소규모 팀, 2주 | 국내외 보도 다수, 이용자 수 미확인 | 연구용 프리뷰. Bite Size Town은 배포 여부가 매체마다 다름 |
| **58시간 MMORPG** (12월, 날짜 미확인) | 한국 유튜브 AZTechnology 실험 | 아스트라 지속 모드, 커밋 289건 [주장·검색] | 조회 수 미확인 | 플레이 링크 미확인 |
| **ASTRA ATTACK** (9/8 확산) | 설치 없는 웹 팀전 FPS | 아스트라. "50분" 또는 "1시간, 프로 20x의 약 4%" [주장] | 대기열 발생(MTN 9/11) | v0.3.0, 5:5, 대기열·랭킹·신고·후원 기능 있음. 실제 동접 미확인 |

출처
- 슬롯바운드: https://www.inven.co.kr/webzine/news/?news=323777 · https://studio.layerz.co.kr/insight/slotbound-202612 · 동접 https://coilr.org/game/4459590 · 복제 https://www.gamemeca.com/en/view.php?gid=1782926
- 디필레이드: https://www.inven.co.kr/webzine/news/?news=324628 · https://steamdb.info/app/5246700/charts/ · https://ragequit.gg/steam-charts/defilade/
- 시카르: https://www.aitimes.com/news/articleView.html?idxno=218392
- Aftershock: https://www.spawn.co/@mattshumer/aftershock · https://vibegamer.io/blog/aftershock-game
- 산타스팩토리: https://www.gamey.kr/news/articleView.html?idxno=3020533
- GPT-Ada: http://www.gamemeca.com/en/view.php?gid=1786295
- 58시간: https://www.youtube.com/watch?v=fvsKPKjVOqg
- ASTRA ATTACK: https://astra-attack.pages.dev/ · https://news.mtn.co.kr/news-detail/2026091116261783129 · https://www.dogdrip.net/723490446 · https://x.com/0ooooo0/status/2097195374947496132 [검색]

**지정 기사 확인 결과**
- **45분 3D 게임**(서울경제 9/7): 기사에 게임명과 제작자가 없다. 위키트리 9/7 기사로 보면 안슈 치말라의 등각 3D 게임으로 추정된다. "한 방에"는 본인 주장이다. https://www.sedaily.com/article/20088177 · https://www.wikitree.co.kr/articles/1157857
- **4일·16억 토큰**(9월): 원문이 403이라 검색 요약만 봤다. 이 수치는 재게시 계정의 주장이고, 글쓴이도 토큰 로그와 완성작을 확인하지 못했다고 적었다. https://wikidocs.net/blog/@openwiki/31001
- **매경 9/20**: 약 30만 원 3D RPG 영상이 조회수 50만을 넘었다고 한다 [검색]. 게임명 미확인.

#### 과장과 실제
- **Aftershock "원샷"**: Gizmodo(12/13)는 최소 한 달 전부터 다듬던 아이디어라고 적었다. 초기 실험에 토큰 수천억 개를 썼고, 건물 파괴 외 모드는 대부분 "glitchy and less-than-half done"이라고 평했다. https://gizmodo.com/is-this-the-first-ai-generated-video-game-thats-actually-fun-2000852178
- **Swingverse**(12/12, 스파이더맨풍): 약 68회 프롬프트, 23시간, 재시작 2회 [주장·검색]. 제작자 집계는 24시간 11만 명인데 틱톡 문구는 36만 5천 명이다. https://www.newsminimalist.com/articles/openais-gpt-63-astra-powers-swingverse-a-spider-man-style-game-that-drew-110000-players-in-a-day-32fea13d
- **starfieldlabs 글**: 실제 반복 횟수를 센 자료는 없다. 대신 실측이 있다. Valley Ride 약 12fps, Kudowa-Zdrój 약 7fps(3초간 거칠게 잰 값), 후자는 여가 3주. https://starfieldlabs.ai/ai-articles/ai-browser-games
- **"한 줄 프롬프트" 비판**(10/20): "86 에이전트 GTA 6"의 첫 시도는 멈췄고, 플레이 링크 없이 클립만 있는 사례도 있다. https://www.gamemakers.com/p/one-prompt-full-build-bull-shit
- **재미**: OpenAI 두 게임을 해 본 12/24 리뷰는 버그는 없지만 "zero fun", 조작이 뻣뻣하다고 했다. https://whygamespay.substack.com/p/openai-built-two-games-with-ai-i
- **ASTRA ATTACK 댓글**: 완성도 칭찬과 함께 렉·버벅임, 팀 유불리, 팀킬 지적이 많았다.
- **AI타임스 총평**(12/13): 성공 사례 대부분은 본인 소개이고 독립 검증이 없다.

**출시 뒤 사람이 남나**
- 슬롯바운드 32,770 → 2,982. 디필레이드는 출시 1주 뒤에도 1만 명대.
- fly.pieter.com은 첫 5주 386,302명 → 11/20까지 한 달 약 13,000명. https://catcopter.com/blog/ai-made-games

**저작권**
- **엘더우드**(9월): OpenAI Codex 개발자가 "build RuneScape"로 제작했다. 24시간에 계정 약 3,000개가 생겼고, Jagex 통지로 약 3일 만에 종료됐다. https://www.dexerto.com/gaming/viral-ai-made-runescape-clone-shut-down-after-jagex-demands-takedown-3408509/
- **드리프트 유니버스**(10/12, 로블록스): 카트라이더 모방, 며칠 만에 약 5만 명. 넥슨 요청으로 삭제됐다. AI 사용은 "가능성 제기" 수준이다. https://biz.heraldcorp.com/article/10927474
- **xQc**(12/23 보도): 방송에서 클로드로 인디 게임과 비슷한 게임을 즉석 제작해 논란. https://www.wikitree.co.kr/articles/1185914

**스팀**
- 2026년 1월 개정 뒤 플레이어에게 보이는 AI 콘텐츠만 표시 대상이고, 코딩 보조 도구는 제외다 [검색, 밸브 원문 미확인]. https://papogames.com/en/blog/steam-ai-disclosure-2026
- 10월 신작의 49.9%가 AI를 표시했다. 2026년 출시작 중 리뷰 10개 미만은 47%, 1,000개 이상은 14%다(레딧 이용자 집계). https://futigo.io/insights/steam-generative-ai-disclosure-statistics-2026
- 2027년 2월 넥스트 페스트는 심사 병목으로 취소됐다. 밸브는 AI를 직접 원인으로 들지 않았다. https://www.digitaltoday.co.kr/news/articleView.html?idxno=719621

#### 숏폼·SNS
인스타 릴스와 유튜브 쇼츠는 페이지를 읽을 수 없어 **조회 수까지 확인된 사례가 0건**이다. 발주자가 본 릴스 링크를 받는 것이 가장 정확하다. 확인된 것은 아래뿐이다.
- 스레드 @choi.openai "리니지 스타일 게임"(9/6): 조회 18.2만, 좋아요 696. 3D·사운드에 NC AI VARCO를 써서 아스트라 단독 제작이 아니다. https://www.threads.com/@choi.openai/post/Dc95WPjmNhl · https://statisticsplaybook.com/gpt-6-astra-use-cases
- Claude 데모(12/21 공개 직후, X, 집계 사이트 기준): 야간 빗길 레이싱 200만 조회, 서핑 150만 조회. 둘 다 공개 플레이 링크가 없다. 플레이 가능한 FPS는 BLACKOUT DISTRICT(44분, 서브에이전트 20개 [주장]). https://vibegamer.io/model/claude-opus-5-6-games
- 틱톡 @starcysss의 xQc 언리얼+아스트라 영상: 조회 수 미확인. https://www.tiktok.com/@starcysss/video/7720484496646163733

#### 조선·한국풍
**AI 제작·AI 활용(대부분 화제성 낮음)**
- **해령**: Three.js 조선풍 오픈월드. 한옥·궁, 주민 약 75명, 검술. 스타 0, 날짜와 AI 제작 여부 미확인. 기술적으로 가장 가깝다. https://github.com/Pajimo/haeryeong
- **경복궁 3D 오픈월드**: Qwen4, 단일 HTML 약 91KiB. 스크린샷을 AI가 채점해 95점까지 반복 수정. 스타 1, 날짜 미확인. https://github.com/yoobinkim541/gyeongbokgung-3d
- **모두서울**: 브라우저 3D 서울(성수동). 북촌·경복궁 추가 작업 있음 [검색]. 날짜 미확인. https://moduseoul.com/
- **조선 검객 vs 좀비**: 웹게임(원스토어), 12월 커밋 [검색]. AI 사용 미확인. https://github.com/junmax3d-bit/joseon
- **Joseon Blades**: 덱빌딩, 12/7 프로덕트헌트 소개. 그림·소리에 AI 활용 [검색]. https://prori.ai/products/joseon-blades--6a8d72e6-1dc2-41a4-a4bb-761325d891dd
- **행주 1593**: 무료 브라우저 디펜스. 그림·코드·글에 AI 활용 [검색], 날짜 미확인. https://itch.io/t/7471123/haengju-1593-devlog-holding-a-1593-korean-fortress-in-a-free-browser-defense-game
- **Joseon Tycoon**: 스팀 출시 예정. 그래픽·코드 등에 AI 사용 표시. https://store.steampowered.com/app/5386760/Joseon_Tycoon/

**상업작(미술 기준점)**
- 도깨비(펄어비스): 12/17 플레이 영상, 한옥마을 포함, 2028년 목표. https://zdnet.co.kr/view/?no=20261217114458
- 우치: 더 웨이페어러(넥슨, 2027년 목표 [검색])와 프로젝트 탈(매드엔진): 조선·전통 건축·요괴 액션. https://sports.khan.co.kr/article/202608250600003
- 도깨비의세계(카카오게임즈): 10/8 출시 MMORPG. https://www.ajunews.com/view/20260909135219377
- ZOMBIE HUNTER -FACE THE SINS-: 전주 한옥마을 1인칭 좀비 슈터(2023-02-21 얼리액세스) [검색]. 유일하게 찾은 한옥 FPS다. https://store.steampowered.com/app/2302760/

#### 우리 게임에 주는 시사점 (내 판단)
1. "조선 목조 건축 + 벽 관통 FPS" 자리는 비어 있어 보인다.
2. 퍼진 것은 링크 하나로 즉시 플레이되거나, 몇 초 만에 눈에 띄는 장면이 있는 것이었다. 관통·목재 파괴가 그 장면 후보다.
3. ASTRA ATTACK과 Aftershock 모두 접속이 몰리자 서버·프레임에서 막혔다. PvP 공개 전 부하와 대기열 준비가 필요하다.
4. 유명 게임의 맵·이름을 닮게 만들면 삭제 위험이 크다.

#### 읽지 못한 것
- 중앙일보(미주) 410, 위키독스·디시 403, 에펨코리아 430, X 402, 조선일보 차단.
- 네이트 3건은 글자가 깨져 서울경제 원문과 검색 요약으로 대체했다. 10/6 기사는 본문을 확인하지 못했다.
- 로즈 게임즈 "20분·11달러 복제"는 매체마다 수치가 달라(30분·4.62달러) 뺐다.
