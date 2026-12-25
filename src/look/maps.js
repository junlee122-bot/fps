/**
 * src/look/maps.js: 싸움이 벌어지는 맵의 자리 (look/trial1). 시작 자리와 지킬 구역만 적는다.
 *   at [x, z], faceDeg: 바라보는 쪽(0 = 북, 90 = 서), hold [x, z, 반경]: 이 안에서 기댈 자리를 스스로 고른다
 */
export const MAPS = {
  gwana: { name: '관아', spawn: { in: { at: [0, 24], faceDeg: 0, hold: [0, 6, 20] }, out: { at: [0, -36], faceDeg: 180, hold: [0, -22, 18] } } },
};
