// Карта Польщі: містечко Зимове — ринкова площа, замерзле озеро, великий замок, депо
import { ridge } from '../utils.js';

export default {
  art: 'POL',
  bound: 200,
  spawn: { x: 52, z: 151 },
  // 🏔️ Татри: засніжений хребет здіймається за руїнами замку, передгір'я на
  // південному заході і східний схил — місто лежить у гірській долині
  terrain: (x, z) =>
    ridge(x, z, -170, -188, 170, -188, 22, 56)
    + ridge(x, z, -188, 30, -130, 188, 13, 38)
    + ridge(x, z, 188, -80, 188, 120, 9, 30),
  sites: {
    village: { x: 0, z: -10, r: 34 },        // ринкова площа
    rescue: { x: -26, z: -12, r: 14 },       // кам'яниця на захід від площі
    tower: { x: 140, z: -62, r: 16 },        // пагорб за озером
    warehouse: { x: -112, z: 62, r: 22 },    // склад біля депо
    arena: { x: 12, z: -162, r: 30 },        // окрема відкрита арена боса
  },
  storySites: {
    townSquare: { x: 0, z: -10, r: 16 },
    railDepot: { x: -112, z: 62, r: 12 },
    castleRuin: { x: -112, z: -112, r: 36 },
    arena: { x: 12, z: -162, r: 28 },
    bonfires: [
      { x: -18, z: -20, r: 5 },
      { x: 18, z: -18, r: 5 },
      { x: -4, z: 20, r: 5 },
    ],
  },
  // Від гірського перевалу вздовж озера до ринку та залізничної долини.
  roads: [
    [[52, 179], [52, 108], [34, 81], [34, 40], [0, 14]],
    [[-10, 0], [-46, 9], [-75, 33], [-99, 43], [-112, 46]],
    [[20, -25], [58, -30], [105, -46], [134, -58]],
    [[-10, -32], [-42, -52], [-76, -68], [-101, -63]],
    [[34, 40], [60, 37], [98, 22], [128, 1], [134, -58]],
    [[-99, 43], [-96, 21], [-102, -25], [-101, -63]],
    [[-70, -63], [-36, -96], [2, -132], [12, -151]],
    [[52, 108], [14, 96], [-22, 74], [-68, 61], [-99, 43]],
    [[-42, -52], [15, -76], [12, -151]],
    // Зовнішня стежка під мурами з'єднує браму і західний вхід до крипти.
    [[-101,-63],[-112,-65],[-125,-68],[-140,-76],[-151,-88],[-157,-99],[-158,-112]],
  ],
  hills: [
    { x: 140, z: -62, h: 9, sigma: 40 },   // пагорб вежі
    { x: -60, z: -120, h: 6, sigma: 34 },  // мальовничий пагорб з ялинками
  ],
  flats: [
    { x: 92, z: 32, r: 44 },   // озеро (лід рівний)
    { x: -112, z: -112, r: 40 }, // великий замок
  ],
  ice: { x: 92, z: 32, r: 36 },
  houses: [
    { x: -41, z: -4, ry: -1.57, enterable: true, tall: true, surprise: true },
    { x: 27, z: -9, ry: 1.57, enterable: true, tall: true, surprise: false },
    { x: 24, z: 6, ry: 1.57, tall: true },
    { x: -14, z: 28, ry: 0, enterable: true, tall: true, surprise: true },
    { x: 27, z: 21, ry: 0, tall: true },
    { x: -38, z: 23, ry: 0, enterable: true, surprise: false },
    { x: -52, z: 29, ry: 0, tall: true },
    { x: -67, z: 12, ry: 2.4, enterable: true, tall: true, surprise: false },
    { x: -69, z: 47, ry: 0 },
    { x: 23, z: 65, ry: -1.57, enterable: true, surprise: false },
    { x: 23, z: 49, ry: -1.57, tall: true },
    { x: 51, z: 72, ry: 1.4, tall: true },
    { x: 36, z: 117, ry: -1.57, enterable: true, surprise: false },
    { x: 67, z: 129, ry: 1.47, tall: true },
    { x: 77, z: 111, ry: 1.15 },
    { x: 54, z: -48, ry: 3.14, enterable: true, surprise: false },
  ],
  villageExtras: ['lamps'],
  landmarks: ['townSquare', 'frozenLake', 'castleRuin', 'railDepot', 'garlandTrees', 'chimneySmoke', 'birds'],
  landmarkParams: {
    townSquare: { x: 0, z: -10, r: 22 },
    frozenLake: { x: 92, z: 32, r: 36 },
    castleRuin: { x: -112, z: -112, r: 36 },
    railDepot: { x: -112, z: 62 },
    garlandTrees: { spots: [[-6, -2], [8, -20], [-40, 50], [30, 60]] },
  },
  fun: {
    barrels: [
      [-100, 54], [-123, 80], [4, -136], [22, -148], [60, -34], [-30, 28],
    ],
    jumpPads: [
      { x: 23, z: -14, power: 16, cache: 0 },     // впритул до кам'яниці — на дах
      { x: -120, z: 67, power: 14, cache: 1 },    // депо — на вагон
    ],
    soccerBall: { x: 2, z: -6 },
    habitat: { x: 45, z: 34, r: 13 },
    animals: 'hares',
    goldenZombie: true,
    secretLoot: [
      { x: 27, z: -9, dy: 5.4 },       // дах кам'яниці
      { x: -112, z: 71, dy: 4.0 },      // дах середнього вагона
    ],
  },
  zombieDensity: 1.35,
  signs: [{ x: 60, z: 141, ry: 0 }],
};
