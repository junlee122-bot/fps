# JOSEON-CQB: 작업하는 AI가 가장 먼저 읽을 것

조선 후기 마을에서 벌이는 총게임이다. 벽을 뚫는 총탄이 특징이다("Walls are not cover"). 웹판(three.js)이 배포되어 있고, 언리얼판은 시험 제작 중이다.
지시하는 사람은 **발주자**(이 저장소의 주인)이고, 한국어로 말한다.

## 읽는 순서

1. `docs/HANDOFF-ASTRA.md`: 지금 상태, 할 일, 기다리는 결정, 연결할 것. **끝까지 읽는다.**
2. 할 일에 맞는 문서 하나.
   - 언리얼: `unreal/START.md`, `unreal/JoseonCQB/AGENTS.md`
   - 웹판의 새 화면: `docs/look/SKIRMISH.md`, `docs/look/HANYANG-PLAN.md`
   - 본편(계약 P4B): `docs/P4B-DESIGN.md`, `docs/CONTRACT-NOTES.md`
3. 계약 원문은 `docs/contracts/`, 구조와 규칙은 `ARCHITECTURE.md` 와 `HARNESS.md`.

## 지킬 것

- **보고는 한국어로만, 쉬운 말로 짧게 쓴다.** 긴 줄표(em dash)를 쓰지 않는다.
- **잰 것만 말한다.** 재지 못한 것은 "미측정"이라고 쓴다. 추정은 추정이라고 쓴다.
- **합격 기준 숫자를 지어내지 않는다**(PATCH-014-C). 후보를 좁히는 데까지만 하고, 정하는 것은 발주자다.
- **화면을 그리는 도구는 한 번에 하나만 돌린다.** 동시에 돌리면 측정이 흔들린다.
- **게이트는 소프트웨어 렌더(SwiftShader)로만 돌린다.** `FPS_GPU=1` 은 눈으로 볼 때와 속도를 잴 때만 쓴다. 막아 주는 장치가 아직 없으니 직접 조심한다.
- 게이트 목록의 유일한 원본은 `tools/gates.sh` 다. 문서에 목록이나 개수를 베껴 쓰지 않는다.
- **`look` 이 없는 기본 게임은 한 화소도 바뀌면 안 된다.** 새 화면은 전부 `?look=trial1` 일 때만 켜진다.
- 등장인물 이름(id)을 `src/` 의 코드에 직접 쓰지 않는다. 인물 데이터 파일에만 둔다. 시험이 막는다.
- 밖에서 가져온 소재는 `docs/ASSET-LICENSES.md` 에 출처와 라이선스를 적는다. 라이선스가 없는 코드와 소재는 가져오지 않는다.
- 이 저장소는 **공개**다. 비밀번호, 열쇠, 서명된 주소, 이메일을 커밋하지 않는다.
- 유료 크레딧을 쓰는 일(Tripo 등)은 발주자에게 먼저 묻는다. Higgsfield 는 쓰지 않는다(발주자가 거절했다).

## 브랜치

- 작업은 `look/trial1` 에서 한다.
- `claude/new-session-qfglz6` 은 배포 브랜치다(올리면 https://joseon-cqb.vercel.app/ 이 바뀐다). 게이트를 모두 통과한 커밋으로 **fast-forward 만** 하고, 올리기 전에 발주자에게 묻는다.
- 풀 리퀘스트는 부탁받았을 때만 만든다. 커밋 메시지는 한국어로 쓴다. 커밋, 코드, 문서에 AI 모델 이름을 쓰지 않는다.

## 자주 쓰는 명령

```
npm ci                                  # 처음 한 번
npx playwright install chromium         # 처음 한 번 (화면 도구용)
npm test                                # 단위 시험
npm run serve                           # 로컬에서 띄우기. 나온 주소 뒤에 ?look=trial1&map=pimat
npm run build                           # 배포본 만들기
node unreal/tools/check.mjs             # 언리얼 쪽 계산이 웹판과 같은지 (C++ 컴파일러 필요)
bash tools/gates.sh --list              # 게이트 목록. 전체는 CI 에서 돌린다
```

고친 뒤에는 `npm test` 를 돌리고, 화면에 닿는 것을 고쳤으면 기본 게임의 픽셀도 확인한다(방법은 `docs/HANDOFF-ASTRA.md` 5번).
