/**
 * src/look/index.js: 룩 선택기 (look/trial1 시험).
 *
 * 룩은 겉모습 묶음이다: 재질 텍스처, 하늘, 눈에만 보이는 소품. 충돌체, 표면 태그, 관통 두께는 만지지 않는다.
 * URL 에 look 이 없으면 null 을 돌려주고 게임은 종전 경로 그대로 부팅한다. 그래서 기존 게이트의 기준 화면은 변하지 않는다.
 *   ?look=trial1
 */
import { loadPhotoSet } from '../materials/photo.js';
import { TRIAL1 } from './trial1.js';
import { loadGun } from './gun.js';

const LOOKS = { trial1: TRIAL1 };

export async function loadLook(id) {
  if (!id) return null;
  const def = LOOKS[id];
  if (!def) throw new Error(`모르는 룩: ${id} (있는 것: ${Object.keys(LOOKS).join(', ')})`);
  const names = new Set([...Object.values(def.materials), ...Object.values(def.variants), ...Object.values(def.gunMaterials)].map((m) => m.photo?.set).filter(Boolean));
  const [photo, gun] = await Promise.all([loadPhotoSet([...names]), loadGun()]);
  return { ...def, id, photo, gun };
}

/** 월드를 지은 뒤 이름 규칙으로 룩 전용 재질을 입힌다. 같은 표면 태그끼리만 바꾼다 */
export function dressWorld(look, group, mats) {
  let n = 0;
  group.traverse((o) => {
    if (!o.isMesh) return;
    for (const [re, key] of look.assign) {
      if (!re.test(o.name)) continue;
      if (look.variants[key].of !== o.userData.surface) throw new Error(`룩 재질 ${key} 는 ${look.variants[key].of} 용인데 ${o.name} 은 ${o.userData.surface}`);
      o.material = mats[key]; n++;
      break;
    }
  });
  return n;
}
