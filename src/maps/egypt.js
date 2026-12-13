// Карта Єгипту: Оаза Золота — Велика піраміда (вилазь уступами до скарбу!),
// сфінкс, пальмова оаза з водою, обеліски, верблюди, піщана імла
// і ФАРАОН ТУТ-АНХ-ЗОМБ на арені серед дюн
import { mesa, dunes, basin } from '../utils.js';

export default {
  art: 'EGY',
  bound: 205,
  spawn: { x: -124, z: 102 },
  // 🏔️ пустеля: хвилясті дюни по всій карті, скельне плато під пірамідою і
  // сфінксом (пологий підйом), западина пальмової оази
  terrain: (x, z) =>
    dunes(x, z, 4.0, 58, 0.55)
    + mesa(x, z, 58, -104, 48, 6, 16)
    + basin(x, z, -48, 36, 24, 2.2, 12),
  sites: {
    village: { x: 0, z: 8, r: 40 },
    rescue: { x: -94, z: -60, r: 16 },
    tower: { x: 116, z: -84, r: 16 },
    warehouse: { x: -111, z: -6, r: 22 },
    arena: { x: 127, z: 41, r: 32 },
  },
  storySites: {
    oasis: { x: -48, z: 36, r: 14 },
    sphinx: { x: 30, z: -86, r: 10 },
    pyramid: { x: 62, z: -110, r: 12 },
    tombDoor: { x: 62, z: -88, r: 8 },
    arena: { x: 127, z: 41, r: 30 },
    seals: [
      { x: 35, z: -78, r: 4 },
      { x: 82, z: -104, r: 4 },
    ],
  },
  // Від караван-сараю і пальмової оази піднімаємось на плато пірамід. Арена у східній улоговині.
  roads: [
    [[-124, 134], [-124, 68], [-86, 61], [-61, 57], [-28, 46], [-11, 22]],
    [[-86, 61], [-96, 31], [-94, 12], [-91, -19], [-81, -54], [-80, -70], [-95, -72]],
    [[-11, 22], [12, -12], [31, -52], [36, -68], [63, -65], [94, -67], [109, -73]],
    [[-124, 68], [-126, 21], [-130, -5], [-129, -21], [-111, -22]],
    [[63, -65], [77, -48], [93, -14], [100, 27]],
    [[-95, -72], [-59, -79], [-22, -72], [21, -71], [36, -68]],
    [[-61, 57], [-74, 19], [-47, -1], [-12, 0]],
    [[-11, 22], [32, 43], [45, 62], [76, 54], [112, 49]],
  ],
  hills: [
    { x: 116, z: -84, h: 8, sigma: 40 },    // пагорб вежі
    { x: -60, z: -130, h: 9, sigma: 45 },   // велика дюна
    { x: 90, z: 110, h: 7, sigma: 50 },     // дюни на сході
    { x: -130, z: -20, h: 6, sigma: 38 },   // дюна за складом
  ],
  flats: [
    { x: 62, z: -110, r: 36 },  // плато пірамід: повний плаский core під основою
    { x: 30, z: -86, r: 12 },   // майданчик сфінкса
    { x: -48, z: 36, r: 16 },   // оаза з водою
  ],
  houses: [
    { x: -29, z: 28, ry: -1.02, enterable: true, tall: true, surprise: false },
    { x: -19, z: 13, ry: -1.5, tall: true },
    { x: -4, z: -8, ry: 3.04, enterable: true, surprise: false },
    { x: -68, z: 1, ry: 2.1, enterable: true, tall: true, surprise: true },
    { x: -82, z: 30, ry: -1.26, tall: true },
    { x: -78, z: 42, ry: -1.7, enterable: true, surprise: false },
    { x: -63, z: 77, ry: 0, tall: true },
    { x: -44, z: 66, ry: -0.31, enterable: true, surprise: false },
    { x: -110, z: 90, ry: 1.3, tall: true },
    { x: -139, z: 92, ry: -1.46, enterable: true, surprise: false },
    { x: -146, z: 66, ry: -1.43 },
    { x: -141, z: 39, ry: -1.35, enterable: true, surprise: false },
    { x: -3, z: 48, ry: 1.51 },
    { x: 16, z: 23, ry: 1.19, tall: true },
    { x: 9, z: -37, ry: 2.48, enterable: true, surprise: true },
    { x: 52, z: -50, ry: 0 },
  ],
  villageExtras: ['lamps'],
  landmarks: ['pyramids', 'sphinx', 'oasis', 'obelisks', 'birds'],
  landmarkParams: {
    pyramids: { x: 62, z: -110 },
    sphinx: { x: 30, z: -86 },
    oasis: { x: -48, z: 36 },
    obelisks: [{ x: -8, z: -40 }, { x: 24, z: 58 }],
  },
  fun: {
    barrels: [[-104, -15], [-121, 0], [-88, -52], [116, 19], [109, 39], [34, -28], [-115, 65]],
    jumpPads: [
      { x: -25, z: 31, power: 15, cache: 0 },
      { x: 51, z: -90, power: 18, terrace: 5 },
      { x: -117, z: -1, power: 15, cache: 1 },
    ],
    soccerBall: { x: 4, z: 20 },
    habitat: { x: -56, z: 43, r: 17 },
    animals: 'camels',
    goldenZombie: true,
    secretLoot: [
      { x: -29, z: 28, dy: 5.4 },
      { x: -111, z: -6, dy: 5.6 },
      { x: 62, z: -110, dy: 17.5 },
    ],
  },
  zombieDensity: 1.55,
  signs: [{ x: -116, z: 92, ry: 0 }],
};
