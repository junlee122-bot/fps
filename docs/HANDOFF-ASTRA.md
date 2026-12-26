# 아스트라로 옮겨서 이어 하기 (2026-12-26)

이 문서는 지금까지 만든 것을 **아스트라(OpenAI Codex)** 에서 그대로 이어서 하기 위한 안내다. 지금까지의 대화는 새 도구로 넘어가지 않으므로, 대화에만 있던 내용도 여기와 연결된 문서에 옮겨 적었다.

- 1번은 **발주자가 할 일**이다.
- 2번부터는 **아스트라가 읽을 것**이다.

---

## 1. 옮기는 순서 (발주자)

### 1-1. PC에만 있는 작업이 없는지 먼저 본다

전에 쓰던 게임 폴더에서 PowerShell 을 열고 두 줄을 넣는다.

```powershell
git status --short
git log --branches --not --remotes --oneline
```

둘 다 아무것도 안 나오면 된다. 무엇이 나오면 GitHub 에 없는 작업이 있다는 뜻이니, 지우지 말고 아스트라에게 그 결과를 보여 준다.

### 1-2. 설치하고 폴더를 받는다

```powershell
winget install --id 9PLM9XGG6VKS -s msstore
git clone -b look/trial1 https://github.com/junlee122-bot/fps C:\joseon
cd C:\joseon
npm ci
npx playwright install chromium
```

첫 줄이 Windows 용 Codex 앱이다([공식 안내](https://learn.chatgpt.com/docs/windows/windows-app)). ChatGPT 계정으로 로그인한다. 어느 요금제까지 되는지는 공식 문서에서 확인하지 못했다.
`C:\joseon` 폴더가 이미 있으면 다시 받지 말고, 그 폴더에서 `git pull` 만 한다.

### 1-3. 첫 문장을 붙여 넣는다

Codex 앱에서 `C:\joseon` 폴더를 열고, 모델은 아스트라 가운데 가장 새 것을 고른다. 그다음 아래를 그대로 붙여 넣는다.

> AGENTS.md 와 docs/HANDOFF-ASTRA.md 를 끝까지 읽어 줘. 읽은 뒤에 (1) npm test 를 돌려서 결과를 말해 주고, (2) 지금 상태와 다음에 할 일을 쉬운 한국어로 짧게 정리해 줘. 아직 코드는 고치지 마.

시험 180개가 모두 통과했다고 나오면 제대로 옮겨진 것이다. 그다음부터는 하고 싶은 일을 말하면 된다. 예를 들면 이렇다.

> 언리얼 시험판을 빌드해서 띄워 줘. unreal/START.md 순서대로 해.

> 웹판에서 속도부터 고쳐 줘. docs/look/RESEARCH-2026-12.md 의 2번에 있는 순서 1이야.

### 1-4. 다시 연결할 것

| 것 | 어디에 필요한가 | 방법 |
|---|---|---|
| GitHub | 올리기(push) | PC 에서 git 으로 로그인되어 있으면 그대로 된다 |
| Vercel | 필요 없음 | 배포 브랜치에 올라가면 알아서 배포된다 |
| Tripo | 인물과 무기를 새로 만들 때만 | `codex mcp add tripo --url https://msapi.tripo3d.ai/mcp` 다음 `codex mcp login tripo` |
| 언리얼 에디터 | AI 가 에디터를 직접 만질 때 | 에디터를 켠 채 `codex mcp add unreal-mcp --url http://127.0.0.1:8000/mcp` |

`codex mcp` 명령은 [공식 문서](https://learn.chatgpt.com/docs/extend/mcp)의 형식대로 적은 것이고, 실제로 연결해 보지는 않았다. `codex` 명령이 없다고 나오면 앱의 설정에서 MCP 서버를 추가한다.

---

## 2. 지금 상태

| 부분 | 상태 | 어디 |
|---|---|---|
| 기본 게임 (관아 마당, 무기 셋, 벽 관통, 창호지, 소리) | **배포됨.** 게이트 전부 통과 (커밋 b9f4380, CI 실행 51794960379) | https://joseon-cqb.vercel.app/ |
| 새 화면 시험판 (사진 재질, 구운 빛, 인물 여덟, 조선식 무기 넷, 4 대 4 싸움) | **배포됨.** 주소에 `?look=trial1` 을 붙일 때만 켜진다 | https://joseon-cqb.vercel.app/?look=trial1 |
| 피맛골과 초가 골목 지도 | **배포됨** | https://joseon-cqb.vercel.app/?look=trial1&map=pimat (밤은 `&mood=night`) |
| 언리얼 시험판 (피맛골 골목, 적 하나, 카빈) | **코드만 썼다.** 진짜 엔진으로 컴파일한 적이 없다 | `unreal/` |
| 본편 계약 P4B (인물 뼈대, 래그돌, 실루엣 검사) | 일부 구현하고 멈췄다. 남은 순서는 `docs/P4B-DESIGN.md` §13 | `src/actors/`, `src/physics/` |
| 온라인 2:2 | 시작 전 | 계약만 있음 |

새 화면의 모습:

| 초가 마당, 낮 | 피맛골, 밤 |
|---|---|
| ![초가 마당 낮](look/shots/pimat_yard_day.jpg) | ![피맛골 밤](look/shots/pimat_lane_night.jpg) |
| ![교전 낮](look/shots/pimat_fight_day.jpg) | ![마당 밤](look/shots/pimat_yard_night.jpg) |

### 확인한 것과 못 한 것

| 확인함 | 미측정 |
|---|---|
| 단위 시험 180개 통과 | 실제 그래픽카드에서의 속도 (기본 게임과 새 화면 모두) |
| 배포 주소가 오류 없이 뜸 (기본, 피맛골 낮과 밤) | 판이 재미있는지, 양쪽이 공평한지 |
| 언리얼 쪽 계산이 웹판과 같음 (`check.mjs`: 광선 20,000개에서 다른 것 0) | 언리얼 컴파일, 화면, 속도, 쏘는 느낌 |
| 언리얼 코드의 문법 (흉내 낸 헤더로) | `jc_build.py` (한 번도 안 돌려 봄) |

---

## 3. 발주자가 바라는 것 (한 말 그대로)

- 최종 목표: "이런 느낌으로, 우리가 원래 구성했던 대로 한양 도성 전체를 만들고 싶긴 해."
- 화면 목표: "이런 느낌까지 만들고 싶어" (햇빛 드는 골목 전투와 폭풍 치는 밤 화면을 보여 주며)
- 만드는 방식: "꼭 게임 구조를 따라가지 않아도 되니까, 너가 판단하기에 제일 좋은 방식으로 진행해줘"
- 소재: "아트 에셋 풀기도 해줄게. 쓸 수 있는 에셋들은 다 사용해봐", "상한같은 거 다 풀어도 괜찮아."
- Tripo 로 만든 것: "배포판에 넣어도 돼. 둘 다 진행하자"
- 언리얼: "새로작성하자" (웹판은 설치 없이 해 보는 맛보기로 남긴다)

---

## 4. 다음에 할 일

### 먼저: 언리얼 시험판을 PC에서 띄우기

`unreal/START.md` 순서대로 한다. 발주자가 언리얼 5.8 과 Visual Studio 를 설치해야 시작할 수 있다. 컴파일 오류는 나올 것으로 보고 하나씩 고친다. 이름이 안 맞으면 `docs/look/UNREAL-API-NOTES.md` 를 먼저 본다. 뜨면 웹판과 나란히 놓고 화면, 속도, 쏘는 느낌을 비교해 발주자에게 보고한다.

### 웹판을 더 좋게: 제안한 순서 (승인 전)

1. 속도 2. 쏘는 손맛 3. 인물 동작 4. 살아 있는 마을 5. 빛과 표면 6. 온라인 2:2 와 설정 화면
까닭과 숫자는 `docs/look/RESEARCH-2026-12.md` 2번에 있다.

### 한양 도성 넓히기: 3단계부터 (승인 전)

종로 시전, 숭례문과 성벽, 육조거리, 개천 순서다. `docs/look/HANYANG-PLAN.md`.

### 발주자의 답을 기다리는 것

| 것 | 추천 | 자세히 |
|---|---|---|
| 웹판 속도와 손맛부터 고칠지 | 고친다 | `docs/look/RESEARCH-2026-12.md` |
| 래그돌 팔꿈치 | 3안(값만 기록하고 시험 보강) | `docs/RAGDOLL-ELBOW-REVIEW.md` |
| `FPS_GPU=1` 로 게이트를 돌리면 막는 장치 | 만든다 | `docs/HANDOFF-GPU.md` §10-7 |
| P4B 설계 결정 #3, #2, #4, #5, #7, #18, #20, #11 | 표에 있음 | `docs/P4B-DESIGN.md` §11 (#14, #1 은 승인됨) |
| 소리 검사(audioaudit) | 발주자가 들어 봐야 정할 수 있음 | `docs/P4-LOG.md` |
| Tripo 가 유료 요금제인지 | **무료라면 결과물의 권리가 Tripo 에 있다** | `docs/ASSET-LICENSES.md` |
| 카빈의 조선식 이름, 인물 넷의 키 | 임시값을 쓰는 중 | `docs/look/ROSTER-TRIPO.md` |

발주자가 직접 할 수 있는 것: 실제 그래픽카드로 속도 재기(`docs/PROFILE-RUN.md`), 저장소 Settings 의 Pages 에서 Source 를 "GitHub Actions" 로 바꾸기(안 해도 Vercel 배포는 된다), 인스타에서 본 게임 영상의 링크 주기.

---

## 5. 확인하는 방법

| 언제 | 명령 | 기대 |
|---|---|---|
| 고칠 때마다 | `npm test` | 실패 0 |
| 화면에 닿는 것을 고쳤을 때 | `node tools/look/cap.mjs tmp/p.png courtyard_noon,viewmodel_ads "" 1280 720 1 16` | 고치기 전과 해시가 같다 |
| 새 화면을 볼 때 | `node tools/look/cap.mjs tmp/a.png courtyard_noon "look=trial1&map=pimat"` | 그림을 눈으로 본다 |
| 원하는 자리에서 볼 때 | `node tools/look/view.mjs` | 쓰는 법은 파일 머리에 있다 |
| 싸움이 도는지 | `node tools/look/play.mjs tmp/p "look=trial1&map=pimat" 640 360 '[{"sim":300},{"step":6,"shot":"a"}]'` | 오류 없음 |
| 배포한 뒤 | `node tools/look/boot.mjs https://joseon-cqb.vercel.app/ "look=trial1&map=pimat"` | `OK`, 실패와 오류가 빈 목록 |
| 언리얼 쪽 계산을 고쳤을 때 | `node unreal/tools/check.mjs` | 모두 PASS |
| 언리얼 C++ 이나 재질 셈을 고쳤을 때 | `bash unreal/tools/stub/check.sh` | 통과 (진짜 엔진 컴파일을 대신하지는 못한다) |

기본 게임의 픽셀 해시(클라우드 컨테이너, 소프트웨어 렌더, 2026-12-26):

```
courtyard_noon  7b55a22f6eeb453c1d8127bc8d1515bf5e54412ab3b5abe6b12a87ed12250c5d
viewmodel_ads   fe56bba12fee0557193ca0d7c90a262b94077da6bf53ce93c29f974b245c1e1b
```

브라우저 판이 다르면 해시도 다를 수 있다. **PC 에서는 손대기 전에 한 번 찍어서 그 값을 기준으로 삼는다.** 계약 기준의 정식 해시는 `docs/HANDOFF-GPU.md` §6 에 있다.
PowerShell 은 큰따옴표와 작은따옴표를 다르게 다루므로 `view.mjs`, `play.mjs` 의 JSON 이 깨질 수 있다. 그럴 때는 Git Bash 에서 돌린다.

### 배포하는 방법

1. `look/trial1` 의 커밋을 `chain-ci/` 로 시작하는 브랜치에 올리면 GitHub 에서 게이트 전체가 돈다. 약 21시간 걸린다.
2. 모두 통과하면 발주자에게 묻고, 배포 브랜치 `claude/new-session-qfglz6` 을 그 커밋으로 fast-forward 한다.
3. Vercel 이 알아서 배포한다. `tools/look/boot.mjs` 로 확인한다.

### 브랜치 지도

| 브랜치 | 커밋 | 뜻 |
|---|---|---|
| `look/trial1` | 이 문서가 있는 곳 | **작업하는 곳.** 아래 모든 브랜치의 내용이 들어 있다 (`chain-finish/trial1` 만 예외) |
| `claude/new-session-qfglz6` | b9f4380 | 배포 브랜치, GitHub 기본 브랜치 |
| `chain-ci/look1`, `chain-ci/trial1` | b9f4380, 9408b49 | 게이트를 돌린 기록 |
| `chain-finish/trial1` | 4b40c94 | 한 번 쓰고 끝난 작업 흐름 |
| `r4-wip` | 74f3a31 | 예전 작업 본선. 이제 쓰지 않는다 |
| `p4b/*`, `docs/gpu-xcheck`, `claude/p4a-audio-m4g6de` | | 합쳐진 뒤 남은 것 |

---

## 6. 무엇이 어디에 있나

| 것 | 자리 |
|---|---|
| 기본 게임 | `src/` (화면 `render`, `materials`, 세계 `world`, 물리와 탄도 `physics`, `weapons`, 소리 `audio`, 인물 `actors`) |
| 새 화면 | `src/look/` (지도 `maps/`, 인물 `chars/`, 무기 `arms/`, 싸움 `skirmish.js`, 구운 빛 `gi/`) |
| 인물과 싸움의 수치 | `src/look/chars/cast.json` |
| 언리얼 | `unreal/` (프로젝트 `JoseonCQB/`, 내보내기와 검사 `tools/`) |
| **Tripo 원본** (줄이기 전) | `unreal/assets/tripo/` 인물 일곱, 무기 넷. 도깨비는 `unreal/assets/dokkaebi.glb` |
| 화면 확인 도구 | `tools/look/` |
| 게이트 | `tools/gates.sh`, `.github/workflows/gates.yml` |
| 소재 출처와 라이선스 | `docs/ASSET-LICENSES.md` |
| 화제작 조사와 약점 검토 | `docs/look/RESEARCH-2026-12.md` |
| 언리얼 이름 확인 기록 | `docs/look/UNREAL-API-NOTES.md` |
| 예전 인수인계 (10월, 본편 기준) | `docs/HANDOFF-GPU.md`. 브랜치와 상태는 이 문서가 새것이고, 규칙과 함정은 지금도 맞다 |

### 저장하지 않은 것

| 것 | 다시 얻는 방법 |
|---|---|
| Poly Haven 에서 받은 사진과 모델 원본 | `docs/ASSET-LICENSES.md` 의 주소. 언리얼용은 `node unreal/tools/fetch.mjs` 가 받는다. 줄인 결과는 저장소에 있다 |
| 다른 사람의 게임 저장소(참고용) | 주소는 `docs/look/RESEARCH-2026-12.md` |
| 만드는 도중의 화면 사진 100여 장과 Tripo 중간 결과물 | 필요 없어서 뺐다. 최종본은 위에 있고, Tripo 계정에도 작업이 남아 있다(작업 번호는 `docs/ASSET-LICENSES.md`) |
| 게이트 실행 기록 전체 | GitHub Actions 실행 51794960379 (90일 뒤 사라진다). 결과 요약은 2번 표 |
| 지금까지의 대화 | 넘어가지 않는다. 결정과 결과는 이 문서들에 옮겼다 |

---

## 7. 일하면서 알게 된 함정

- three.js 는 **r180 에 묶여 있다.** r188 로 바로 올리면 주변광 가림 기능이 사라지고 밝기가 달라진다(조사 문서 4번).
- 배포본에서 폴더째 읽는 소재(인물, 무기)는 `vite.config.js` 의 `assetDirs()` 가 싣는다. 새 폴더를 만들면 거기에도 넣고 `test/dist-look.test.mjs` 를 본다.
- `node --test` 는 `test/` 아래 모든 js 를 시험으로 센다. 시험용 자료는 `test-fixtures/` 에 둔다.
- 게이트 도구는 돌리기 전에 커밋해야 한다. 커밋된 상태를 따로 꺼내서 재기 때문이다(`tools/lib/pinned.mjs`). Windows 에서는 `FPS_NO_PIN=1` 이 필요할 수 있다.
- 클라우드의 브라우저는 저장소가 정한 판(chromium-1194)과 달라서, 거기서 잰 해시는 정식 기준과 견주지 않는다. 정식 판정은 CI 에서 한다.
- `unreal/JoseonCQB/Import/` 는 `export.mjs` 가 만드는 것이라 저장소에 없다. 언리얼을 열기 전에 먼저 만든다.
- 언리얼 5.9 가 12월 10일에 나왔지만 시험판은 5.8 이름에 맞춰 썼다. 판을 올리는 것은 5.8 에서 한 번 뜬 다음에 정한다.
