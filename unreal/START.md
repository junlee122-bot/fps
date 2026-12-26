# 언리얼 시험판 시작하기 (PC에서)

피맛골 골목 하나, 적 하나, 카빈 한 자루를 언리얼로 옮긴 시험판이다. 웹 버전과 화면, 속도, 쏘는 느낌을 비교하려고 만들었다.

## 1. 설치 (한 번만)

1. **Epic Games Launcher** 를 설치하고 로그인한다. 왼쪽 "언리얼 엔진" → "라이브러리" → 엔진 버전 **5.8** 설치. 수십 GB라서 오래 걸린다.
2. **Visual Studio 2022**(17.14 이상)나 **2026** 의 Community 판을 설치한다. 설치 화면에서 아래 네 가지를 고른다.
   - .NET 데스크톱 개발
   - C++를 사용한 데스크톱 개발
   - .NET Multi-platform App UI 개발
   - C++를 사용한 게임 개발

   오른쪽 "개별 구성 요소"에서 **MSVC 14.50** 과 **Windows 11 SDK 10.0.26100** 도 고른다. 14.51 은 언리얼 5.8 이 지원하지 않는다.

## 2. 받기

PowerShell 에 한 줄씩 넣는다. 경로에 한글이나 빈칸이 없어야 해서 `C:\joseon` 에 새로 받는다. 전에 받아 둔 폴더는 건드리지 않는다.

```powershell
git clone -b look/trial1 https://github.com/junlee122-bot/fps C:\joseon
cd C:\joseon
npm ci
```

## 3. AI 도구에 이렇게 말한다

아스트라든 Claude Code 든 `C:\joseon\unreal\JoseonCQB` 폴더를 열고 아래 문장을 넣는다.

> AGENTS.md 와 ../START.md 를 읽고 언리얼 시험판을 빌드해서 띄워 줘.

나머지(소재 받기, 빌드, 맵 만들기)는 AI 도구가 한다. 손으로 하려면 `AGENTS.md` 의 순서를 따르면 된다. 아스트라를 처음 연결하는 방법은 `docs/HANDOFF-ASTRA.md` 1번에 있다.

## 4. 조작

| 키 | 하는 일 |
|---|---|
| WASD, Shift, Ctrl(또는 C), Space | 이동, 달리기, 앉기, 뛰기 |
| 왼쪽 버튼, 오른쪽 버튼, R | 쏘기, 겨누기, 장전 |
| N | 낮과 밤 바꾸기 |
| B | 정해진 여덟 자리에서 속도 재기 (1분 남짓). 결과는 `Saved\Bench` 에 남는다 |
| `~` 를 누르고 `JcEnemies 3` | 적을 세 명으로 |

## 5. 비교할 것

- **화면**: `Saved\Bench` 의 사진과, 웹 버전(`?look=trial1&map=pimat`)의 같은 자리.
- **속도**: `Saved\Bench\bench_day.json`, `bench_night.json`.
- **쏘는 느낌**: 직접 쏴 보고 정한다.
