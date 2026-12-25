/**
 * src/look/maps.js: 고를 수 있는 지도 (look/trial1). 시작 자리와 지킬 구역, 본편과 다른 지도면 짓는 모듈.
 *   at [x, z], faceDeg: 바라보는 쪽(0 = 북, 90 = 서), hold [x, z, 반경]: 이 안에서 기댈 자리를 스스로 고른다
 *   load: { buildWorld, PLACES } 를 주는 모듈. 없으면 본편의 관아(world/level.js)와 그 소품(props.js)
 *   gi: 구운 빛 파일 이름 앞붙이 · top: 길찾기가 바닥을 찾아 내려다보는 높이(문 상인방보다 낮아야 한다) · swap: 표면 태그 → 이 지도에서 입힐 재질
 */
export const MAPS = {
  gwana: { name: '관아', spawn: { in: { at: [0, 24], faceDeg: 0, hold: [0, 6, 20] }, out: { at: [0, -36], faceDeg: 180, hold: [0, -22, 18] } } },
  pimat: { name: '피맛골과 초가 골목', load: () => import('./maps/pimat.js'), gi: 'pimat_', top: 1.92, swap: { WOOD_COLUMN: 'TIMBER' }, spawn: { in: { at: [2.4, 38.6], faceDeg: 0, hold: [1, 8, 20] }, out: { at: [0, -40], faceDeg: 180, hold: [0, -18, 20] } } },
};
