# 언리얼 시험판 (피맛골, 적 하나, 카빈)

발주자의 말 "새로작성하자"(2026-12-25)로 시작했다. 목적은 웹 버전과 화면, 속도, 쏘는 느낌을 비교하는 것이다. 배경과 결정은 `../../docs/look/UNREAL-TRIAL.md` 에 있다.

## 지킬 것

- 보고는 한국어로, 쉬운 말로, 잰 값만 쓴다. 못 잰 것은 "미측정"이라고 쓴다. 합격 기준 숫자를 지어내지 않는다.
- 렌더나 게임을 띄우는 일은 한 번에 하나씩 한다.
- 커밋은 `look/trial1` 에만 한다. 다른 브랜치에 올리거나 PR 을 만들려면 발주자에게 묻는다.
- 값의 주인은 웹판(`src/`)이다. `Core/JcTables.inl` 은 `../tools/export.mjs` 가 만든다. 손으로 고치지 않는다.
- `Source/JoseonCQB/Core/` 는 언리얼 없이도 컴파일되는 순수 C++ 다. 언리얼 헤더를 넣지 않는다. 고치면 `node unreal/tools/check.mjs` 가 웹판과 같은지 확인한다.

## 지금 상태 (2026-12-25, 클라우드에서 작성)

| 부분 | 상태 |
|---|---|
| 내보내기, 탄도, 총 상태, 몸동작, 길찾기 (`tools/`, `Core/`) | 웹판과 대조해 통과 (`check.mjs`) |
| 재질 셈(HLSL) | glslang 으로 문법만 통과. 화면은 본 적 없음 |
| 언리얼에 붙는 C++ (`Jc*.cpp`) | **언리얼로 컴파일한 적 없음.** 흉내 낸 헤더로 문법과 이름만 맞춰 봤다 (`bash unreal/tools/stub/check.sh`) |
| `Content/Python/jc_build.py` | **돌려 본 적 없음.** 이름은 5.8 공식 문서와 맞춰 봤다 (`docs/look/UNREAL-API-NOTES.md`) |
| 밝기, 색, 안개, 손맛 값 | 전부 첫 추정. 화면을 보며 맞춰야 한다 |

## 순서

1. 저장소 맨 위에서 자료를 만든다.
   ```
   node unreal/tools/export.mjs
   node unreal/tools/actors.mjs
   node unreal/tools/fetch.mjs
   node unreal/tools/check.mjs
   ```
   `check.mjs` 는 C++ 컴파일러(g++ 나 clang++)를 쓴다. PC 에 없으면 건너뛰고, 건너뛰었다고 적는다.
2. 빌드한다. 엔진 경로는 설치한 곳에 맞춘다.
   ```
   & "C:\Program Files\Epic Games\UE_5.8\Engine\Build\BatchFiles\Build.bat" JoseonCQBEditor Win64 Development -Project="C:\joseon\unreal\JoseonCQB\JoseonCQB.uproject" -WaitMutex
   ```
   컴파일 오류가 나면 언리얼에 붙는 쪽(`Jc*.cpp`)만 고친다.
3. `JoseonCQB.uproject` 를 연다. 맵이 아직 없다는 경고는 정상이다. 출력 로그의 입력 칸을 Python 으로 바꾸고 `import jc_build; jc_build.run()` 을 넣는다. 처음에는 셰이더까지 만들어 오래 걸린다.
4. 로그에서 `[JC] 문제` 줄을 모두 없앤다. 일부만 다시 돌리려면 `jc_build.run(["materials"])` 처럼 단계를 준다. 재질만 고쳤을 때는 맵을 다시 만들 필요가 없다.
5. `/Game/Village/Pimat` 를 열고 Play. N 으로 밤, B 로 재기.
6. 재기는 에디터 안보다 `-game` 으로 띄운 창이 정확하다. 해상도와 그래픽 설정을 결과와 함께 적는다.

언리얼 MCP(에디터를 직접 조작하는 기능)는 에디터가 켜져 있어야 연결된다. 플러그인 창에서 "All Toolsets" 도 켠다. 도구는 한 번에 하나씩 부른다.
- Claude Code: 이 폴더의 `.mcp.json` 을 그대로 쓴다.
- 아스트라(Codex): `codex mcp add unreal-mcp --url http://127.0.0.1:8000/mcp`. 공식 문서의 형식대로 적었고 실제로 연결해 보지는 않았다.

## 먼저 의심할 곳

- **인물 뼈대**: 시작할 때 로그에 `인물 뼈대 확인: 뼈 65` 가 나와야 한다. `다르다` 가 나오면 가져오기의 축이나 배율 문제다. 뼈 이름이 바뀌었는지도 본다.
- **모양 크기**: `jc_build` 가 463개 모양과 소품의 상자를 원래 값과 비교한다. 전부 100배거나 축이 돌아가 있으면 가져오기 설정 하나의 문제다.
- **마우스 감도**: 웹판은 한 칸에 0.0023 라디안이다. 언리얼이 주는 값의 단위가 다르면 `AJcCharacter::Aim` 만 고친다.
- **1인칭 화각**: `First Person` 렌더링을 쓴다. 총이 보이지 않거나 잘리면 `AJcCharacter` 생성자의 First Person 설정부터 본다.
- **밝기**: `AJcVillage::SetMood` 한 곳에 모여 있다.
- **GPU 시간**: `RHIGetGPUFrameCycles` 가 5.8 에서 바뀌었으면 그 줄만 바꾼다. 프레임 시간은 따로 재므로 영향이 없다.

## 빠진 것

바람에 흔들리는 천과 잎, 소품의 물리, 종이가 찢어지는 창호, 다른 무기와 인물, 온라인.
