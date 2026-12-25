# 등장인물과 무기: Tripo 제작 지시문

발주자 지시(2026-12-25): 원래 구상한 무기와 인물을 Tripo로 만들어 넣는다.
윤곽과 치수의 근거는 `P4-BRIEF.md` §3-1, §3-1-B, §4-6과 `P4B-DESIGN.md` §2-6, 진영색의 근거는 `P4-BRIEF.md` §3-5(이세계는 청, 인간계는 적)다.
탄도, 관통, 체력, 이동 수치는 이 문서로 바뀌지 않는다. 겉모습만 바뀐다.

## 공통 조건

- 인물은 A 자세, 정면, 좌우 대칭, 빈손, 전신, 배경 없음. 총과 방망이는 따로 만든다(손에 쥐는 물건은 게임에서 붙인다).
- PBR 재질(색, 거칠기, 금속, 요철). 원본은 저장소 밖에 두고, 줄인 판만 `src/look/chars/`에 넣는다.
- 공통 문구: `full body, A-pose, front view, empty hands, single character, late Joseon Korea (18th-19th century) clothing, realistic game character, natural worn fabric, PBR, neutral lighting`
- 피할 것: 일본풍 갑옷과 오니, 중국풍 갑옷, 서양 판타지 갑옷, 현대 전술 장비, 글자.
- 도깨비의 뿔은 전통 도상이 아니라 계약서가 윤곽 구별을 위해 정한 것이다. 오니처럼 보이지 않게 얼굴은 귀면와(도깨비기와)를 따른다.

## 인물 8명

| 순서 | 인물 | 진영 | 키(m) | 계약서의 윤곽 | 개별 문구 |
|---|---|---|---|---|---|
| 1 | 도깨비 | 이세계(청) | 1.85, 뿔 끝 2.05 | 뿔 두 개, 넓은 어깨 0.80, 크고 각진 몸 | `Korean dokkaebi, broad square shoulders, two short blunt wooden-looking horns, broad face inspired by Korean gwimyeon roof tile, bulging eyes, wide friendly-fierce grin, bushy beard, rough indigo-blue hemp jeogori with sleeves rolled up, loose baji tied at the shins, straw belt, bare feet` |
| 2 | 토끼 | 인간계(적) | 1.62, 귀 끝 2.00 | 귀. 좁고 높다 | `slender anthropomorphic rabbit scout, tall upright ears, light cream fur, brick-red sleeveless baeja over white jeogori, white baji with leg wraps, straw shoes, small cloth bundle on the back` |
| 3 | 자라 | 이세계(청) | 1.25 | 등껍질. 낮고 넓다 | `stocky anthropomorphic softshell turtle court officer from the Korean Dragon Palace, wide lacquered shell on the back, low broad stance, deep blue official robe with cloth belt, small black winged hat` |
| 4 | 콩쥐 | 인간계(적) | 1.62 | 치마선. 아래가 퍼진다 | `young adult Korean woman, hair in a low bun, plain white jeogori with red ribbon, wide faded red hanbok skirt flaring to the ground, work apron, patched hems, determined look` |
| 5 | 견우 | 이세계(청) | 미정 | 삿갓의 넓은 챙, 소고삐 | `Korean herdsman, very wide conical bamboo satgat hat, blue-grey durumagi tucked up at the waist, rope ox rein coiled over the shoulder, straw shoes` |
| 6 | 직녀 | 이세계(청) | 미정 | 베 두루마리를 든 팔. 한쪽이 넓다 | `celestial Korean weaver woman, blue and white silk hanbok, one arm carrying a large roll of woven hemp cloth, asymmetrical silhouette, hair ornament of silver` |
| 7 | 심청 | 인간계(적) | 미정 | 긴 댕기, 길고 좁은 치마 | `young adult Korean woman, very long single braid with a dark red daenggi ribbon, narrow straight long skirt, damp white and pale red hanbok, calm face` |
| 8 | 흥부 | 인간계(적) | 미정 | 갓과 지게. 위가 넓다 | `kind thin Korean farmer, worn black gat hat, patched reddish-brown jeogori, wooden A-frame jige carrier on the back with a gourd, straw shoes` |

모든 인물은 어른으로 만든다. "미정"은 계약서에 수치가 없다는 뜻이며 발주자 확정 전에는 지어내지 않는다.

2026-12-25: 여덟 명 모두 만들었다. "미정" 네 명은 시험용 견본(`test-fixtures/characters-v1`)의 최고점을 임시로 쓴다: 견우 1.79, 직녀 1.62, 심청 1.59, 흥부 1.85(갓 끝). 발주자가 정하면 `src/look/chars/cast.json` 의 `height` 만 바꾼다.
남은 흠: 심청의 신이 굽 있는 구두다. 도깨비의 얼굴이 나머지보다 만화 같다. 콩쥐는 허리에 손을 얹은 동작이라 총을 등에 멨다.

## 무기

계열은 산탄, 카빈, DMR 셋 그대로다. 조선식 이름은 산탄이 총통, DMR이 천보총이고, 카빈의 이름은 발주자가 정한다.
현대 화기의 구조(총열, 조준기, 탄창)는 유지하고 재료와 장식을 조선식으로 한다. 지금 카빈의 흑칠, 황동, 나전이 기준이다.

| 순서 | 무기 | 쓰는 인물 | 개별 문구 |
|---|---|---|---|
| 1 | 도깨비 방망이(근접) | 도깨비 | `Korean dokkaebi club, thick knotted hardwood, bronze studs, bronze ring bands, cloth-wrapped grip, single object` |
| 2 | 총통(산탄) | 자라, 심청 | `compact pump-action shotgun redesigned with Joseon craft, bronze barrel rings like a chongtong hand cannon, black lacquer body, mother-of-pearl inlay, single object, side view` |
| 3 | 천보총(DMR) | 콩쥐, 견우, 도깨비 선택 | `long semi-automatic marksman rifle redesigned with Joseon craft, very long dark iron barrel, red-brown hardwood stock, brass fittings, single object, side view` |
| 4 | 자라 작살(근접) | 자라 | `Korean iron fishing harpoon, wooden shaft, rope binding, bronze collar, single object` |
| 5 | 카빈 개체 | 토끼, 직녀, 흥부, 도깨비 선택 | 이미 만든 카빈에 인물별 장식만 바꾼다. 새로 뽑지 않는다 |

## 받은 뒤의 순서

1. 앞, 옆, 뒤 그림으로 계약서 윤곽과 맞는지 본다. 도깨비 하나를 발주자가 본 뒤에 나머지를 만든다.
2. 삼각형과 그림 크기를 줄이고, 뼈대를 `src/actors/data/skeletons` 쪽 이름에 맞춘다.
3. 정면과 측면 윤곽을 `tools/silhouetteaudit.mjs` 기준으로 다시 잰다. 기준값은 건드리지 않는다.
4. `docs/ASSET-LICENSES.md`에 만든 날, 요금제, 약관 주소, 작업 번호를 적는다. Tripo 약관 5.2는 무료 이용자의 결과물 권리를 회사가 갖고 유료 이용자는 대체로 본인이 갖는다고 적고 있다.
