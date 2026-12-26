#!/usr/bin/env bash
# 언리얼 없이 문법과 이름만 맞춰 본다: bash unreal/tools/stub/check.sh   (clang++, python3, 있으면 glslangValidator)
# ue.h 는 흉내 낸 헤더다. 통과해도 진짜 엔진에서 컴파일된다는 뜻은 아니다. 새 언리얼 이름을 쓰면 ue.h 에도 적어 줘야 한다.
set -u
here="$(cd "$(dirname "$0")" && pwd)"; S="$here/../../JoseonCQB/Source/JoseonCQB"; W="$(mktemp -d)"; trap 'rm -rf "$W"' EXIT; mkdir -p "$W/inc"; cp "$here/ue.h" "$W/inc/"
grep -ohE '#include "[^"]+"' "$S"/*.h "$S"/*.cpp | sed 's/#include "//;s/"//' | sort -u | while read -r f; do [ -e "$S/$f" ] && continue; mkdir -p "$W/inc/$(dirname "$f")"; echo '#include "ue.h"' > "$W/inc/$f"; done
for h in "$S"/*.h; do b=$(basename "$h" .h); l=$(grep -E "^class .*(A|U)$b : public" "$h") || continue; sup=$(echo "$l" | sed -E 's/.*: public (\w+).*/\1/')
  printf '#undef GENERATED_BODY\n#define GENERATED_BODY() public: using Super=%s; static UClass* StaticClass(){return nullptr;} private:\n' "$sup" > "$W/inc/$b.generated.h"; done
out=$(for c in "$S"/*.cpp; do clang++ -std=c++20 -fsyntax-only -Wall -Wextra -Wshadow-all -Wsign-compare -Wno-unused-parameter -Wno-missing-field-initializers -Wno-unused-private-field -Wno-inconsistent-missing-override -Wno-shadow-uncaptured-local -Wno-overloaded-virtual -Wno-mismatched-tags -I "$W/inc" -I "$S" "$c" 2>&1 | grep -E "(error|warning):"; done | sort -u)
n=$(ls "$S"/*.cpp | wc -l); if [ -n "$out" ]; then echo "$out" | head -60; echo "C++ 문제 있음"; exit 1; fi; echo "C++ $n 개: 흉내 낸 헤더로 통과"
python3 "$here/hlsl.py" "$W/m.hlsl" || exit 1
if command -v glslangValidator >/dev/null; then glslangValidator -D -S frag -e main -V "$W/m.hlsl" -o "$W/m.spv" | grep -E "ERROR" && exit 1; echo "HLSL: 문법 통과"; else echo "HLSL: glslangValidator 없음, 건너뜀"; fi
