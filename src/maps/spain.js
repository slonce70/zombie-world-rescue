// Карта Іспанії: сонячне село Соль — теракотові будинки, площа з фонтаном,
// велика АРЕНА-КОРИДА (bullring) серед пагорбів, оливкові гаї, спекотне сонце
// і МАТАДОР-ЗОМБІ верхи на зомбі-бику на арені!
import { ridge, mesa, terraces } from '../utils.js';

export default {
  art: 'ESP',
  bound: 350,
  spawn: { x: -74, z: 143 },
  // 🏔️ сухі іспанські пагорби: м'які кряжі на заході й сході, тераси оливкового
  // гаю сходинками, рівне плато під ареною кориди (повний плаский core під трибунами)
  terrain: (x, z) =>
    ridge(x, z, -188, -40, -120, -188, 9, 38)
    + ridge(x, z, 120, -188, 188, -20, 8, 34)
    + terraces(x, z, -68, 30, 40, 8, 2.2)
    + mesa(x, z, 16, -158, 36, 4, 14),
  sites: {
    village: { x: 0, z: 4, r: 40 },
    rescue: { x: -84, z: 65, r: 16 },
    tower: { x: 118, z: -86, r: 16 },
    warehouse: { x: 88, z: 16, r: 22 },
    arena: { x: 16, z: -158, r: 34 },
  },
  // 📖 «Фієста повертається»: точки історії (поруч із моделями, не всередині)
  storySites: {
    musicians: { x: -84, z: 65, r: 8 },
    bellTower: { x: 118, z: -78, r: 10 },    // святковий дзвін = пагорб вежі (модель на 118,-86)
    fireworks: { x: 88, z: 2, r: 8 },
    fiestaSquare: { x: 5, z: 14, r: 8 },     // площа фієсти (фонтан на 0,24 і батут на 13,30 — точка збоку)
    manor: { x: 150, z: 150, r: 93.333, w: 186.666, d: 186.666 }, // територія 350×350 м
    arena: { x: 16, z: -158, r: 32 },
  },
  // Вулиця музикантів веде на площу. Від неї три промені до собору, арени й маєтку.
  parade: [{x:90,z:0},{x:71,z:-2},{x:66,z:14},{x:58,z:25},{x:37,z:25},{x:15,z:14}],
  roads: [
    [[-74, 182], [-74, 93], [-61, 78], [-38, 77], [-11, 46], [-5, 33]],
    [[-74, 93], [-70, 77], [-70, 56], [-84, 54]],
    [[7, 14], [43, 2], [78, -36], [103, -68], [116, -82]],
    [[7, 14], [37, 25], [58, 25], [66, 14], [71, -2], [90, 0]],
    [[4, -16], [10, -72], [14, -126], [16, -148]],
    [[37, 25], [49, 61], [50, 110], [56.7, 150]],
    [[-62, 77], [-26, 101], [19, 108], [50, 110]],
    [[-84, 54], [-106, 33], [-95, -9], [-44, -20], [4, -16]],
    [[-5, 33], [-25, 27], [-25, -8], [4, -16]],
    [[7, 14], [7, 42], [37, 44], [37, 25]],
  ],
  hills: [
    { x: 118, z: -86, h: 8, sigma: 40 },   // пагорб вежі
    { x: -74, z: -116, h: 7, sigma: 34 },  // мальовничий пагорб
    { x: 92, z: 96, h: 6, sigma: 46 },     // пагорб на сході
  ],
  flats: [
    { x: 16, z: -158, r: 32 },  // плато арени-кориди: повний плаский core під трибунами
    { x: -68, z: 30, r: 18 },   // оливковий гай
    { x: 0, z: 24, r: 12 },     // площа з фонтаном
    { x: 150, z: 150, r: 132 }, // рівна територія маєтку
  ],
  houses: [
    { x: 18, z: 31, ry: 1.57, enterable: true, surprise: false },
    { x: -14, z: 19, ry: -1.57, enterable: true, tall: true, surprise: true },
    { x: 17, z: -1, ry: 1.57, tall: true },
    { x: -13, z: 0, ry: 1.57, enterable: true, surprise: false },
    { x: -36, z: 2, ry: -1.57, tall: true },
    { x: 35, z: -20, ry: 3.1, enterable: true, tall: true, surprise: true },
    { x: 25, z: 57, ry: 0.2, enterable: true, surprise: false },
    { x: 28, z: 78, ry: 2.5, tall: true },
    { x: 2, z: 4, ry: 1.57, tall: true },
    { x: -38, z: 23, ry: -1.57, enterable: true, surprise: false },
    { x: -47, z: 60, ry: 2.9, enterable: true, surprise: false },
    { x: -92, z: 119, ry: -1.57, enterable: true, surprise: false },
    { x: -92, z: 135, ry: -1.57, tall: true },
    { x: -55, z: 110, ry: 1.57, tall: true },
    { x: -51, z: 128, ry: 1.2, enterable: true, surprise: false },
    { x: -109, z: 71, ry: -1, tall: true },
    { x: 77, z: -12, ry: 1.8, enterable: true, surprise: false },
    { x: -114, z: -19, ry: 2 },
  ],
  villageExtras: ['lamps'],
  landmarks: ['bullring', 'plazaFountain', 'oliveGrove', 'cathedral', 'zombieManor', 'birds'],
  landmarkParams: {
    bullring: { x: 16, z: -158 },
    plazaFountain: { x: 0, z: 24 },
    oliveGrove: { x: -68, z: 30, w: 40, d: 30 },
    cathedral: { x: 58, z: -30 },
    zombieManor: { x: 150, z: 150, w: 186.666, d: 186.666 },
  },
  fun: {
    barrels: [[78, 10], [99, 20], [-75, 60], [3, -158], [26, -150], [36, -26], [-64, 100]],
    jumpPads: [
      { x: 15, z: 27, power: 15, cache: 0 },
      { x: 58, z: -22, power: 20 },
      { x: 82, z: 21, power: 15, cache: 1 },
    ],
    soccerBall: { x: 4, z: 18 },
    habitat: { x: -66, z: 37, r: 17 },
    animals: 'lynxes',
    goldenZombie: true,
    secretLoot: [
      { x: -14, z: 19, dy: 5.4 },
      { x: 88, z: 16, dy: 5.6 },
    ],
  },
  zombieDensity: 1.42,
  signs: [{ x: -66, z: 133, ry: 0 }],
};
