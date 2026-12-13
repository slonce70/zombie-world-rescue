// Карта Німеччини: місто Золоте — золота осінь, міська брама, автобан із покинутими
// машинами (на дахи можна вилазити!), пивний садок із брецлями
import { ridge } from '../utils.js';

export default {
  art: 'DEU',
  bound: 200,
  spawn: { x: 0, z: 170 },
  // 🏔️ долина Рейну: через карту тече річка з бродами, на сході — лісистий кряж
  terrain: (x, z) =>
    ridge(x, z, 188, -150, 188, 130, 12, 36)
    + ridge(x, z, -188, -188, -120, -130, 10, 30),
  // 🌊 річка: через русло ведуть два мости
  rivers: [{ pts: [[-185, -34], [-90, -42], [60, -38], [185, -50]], width: 13, level: -1.0, depth: 1.4 }],
  convoyStops: [{x:-77,z:99},{x:-49,z:99},{x:-27,z:99}],
  bridges: [
    { x: -13, z: -39.95, w: 8, d: 39, rise: 2.25 },
    { x: 76, z: -39.54, w: 7, d: 40, rise: 2.6 },
  ],
  sites: {
    village: { x: 0, z: 0, r: 42 },
    rescue: { x: -102, z: 84, r: 16 },
    tower: { x: 115, z: -85, r: 16 },
    warehouse: { x: 115, z: 65, r: 22 },
    arena: { x: -25, z: -160, r: 30 },
  },
  // 📖 «Осінній конвой»: точки історії на чистій геометрії (поруч із моделями, не в них)
  storySites: {
    workshop: { x: -102, z: 84, r: 8 },
    autobahn: { x: -65, z: 98, r: 14 },
    cityGate: { x: 0, z: 54, r: 10 },       // перед брамою (модель на 0,64 — точка південніше, на дорозі)
    barracks: { x: -78, z: -112, r: 16 },   // казарма осторонь дороги до арени й майстерні
    arena: { x: -25, z: -160, r: 28 },
  },
  // Два кам’яні мости зв’язують промисловий берег і фахверкові квартали автобану.
  roads: [
    [[0, 190], [0, 131], [0, 64], [0, 13]],
    [[-9, 7], [-52, 8], [-94, 31], [-102, 61], [-102, 72]],
    [[9, -6], [44, -20], [76, -19], [76, -67], [107, -83]],
    [[10, 15], [48, 28], [89, 49], [114, 50]],
    [[-4, -14], [-13, -17], [-13, -65], [-20, -123], [-24, -148]],
    [[-102, 99], [0, 99]],
    [[-150, 110], [-60, 110], [40, 110], [150, 110]],
    [[-105, 110], [-104, 95], [-79, 80], [0, 82], [57, 100], [110, 105], [117, 79]],
    [[-13, -67], [-46, -81], [-75, -101]],
    [[-13, -67], [48, -73], [76, -67]],
    [[-13, -17], [-49, -22], [-52, 8], [-51, 59], [-36, 69], [-21, 82], [0, 82]],
  ],
  hills: [
    { x: 115, z: -85, h: 8, sigma: 40 },   // пагорб радіовежі
    { x: -90, z: 100, h: 6, sigma: 30 },   // оглядовий пагорб біля автобану
  ],
  flats: [
    { x: 35, z: -14, r: 14 },   // пивний садок
    { x: 0, z: 64, r: 10 },     // площа перед брамою
    { x: -78, z: -112, r: 20 }, // чистий майданчик під казарму зомбі
  ],
  houses: [
    { x: 18, z: 36, ry: 1.57, enterable: true, surprise: false },
    { x: -16, z: 28, ry: -1.57, enterable: true, surprise: true },
    { x: 19, z: 2, ry: 1.57, tall: true },
    { x: -28, z: -7, ry: 3.14, enterable: true, surprise: false },
    { x: -12, z: -6, ry: 0, tall: true },
    { x: 35, z: 2, ry: 3.14, enterable: true, surprise: true },
    { x: -53, z: 137, ry: -1.57, tall: true },
    { x: 24, z: 78, ry: 0, enterable: true, surprise: false },
    { x: 53, z: 9, ry: 1.54 },
    { x: -32, z: 28, ry: 0, tall: true },
    { x: -32, z: 45, ry: 0, enterable: true, surprise: false },
    { x: -18, z: 51, ry: 0, tall: true },
    { x: -71, z: 51, ry: 2.68, enterable: true, tall: true, surprise: false },
    { x: -82, z: 64, ry: 2.67 },
    { x: 69, z: 66, ry: 2.9, enterable: true, tall: true, surprise: false },
    { x: 83, z: 72, ry: 2.8, tall: true },
    { x: -51, z: -67, ry: 1.92, enterable: true, surprise: false },
    { x: 36, z: 130, ry: 0.13 },
    { x: 21, z: 134, ry: 0.04, enterable: true, tall: true, surprise: false },
    { x: -22, z: 151, ry: -1.08, enterable: true, surprise: false },
  ],
  villageExtras: ['well', 'lamps'],
  landmarks: ['cityGate', 'autobahn', 'beerGarden', 'chimneySmoke', 'birds'],
  landmarkParams: {
    cityGate: { x: 0, z: 64 },
    autobahn: { z: 110, from: -150, to: 150 },
    beerGarden: { x: 35, z: -14, r: 12 },
  },
  fun: {
    barrels: [
      [110, 58], [122, 72], [-94, 77], [-18, -148], [-34, -152], [42, -30], [8, 118],
    ],
    jumpPads: [
      { x: 14.7, z: 32, power: 15 },     // на дах будинку
      { x: -5.2, z: 71.8, power: 20, cache: 0 },   // поруч із західною вежею брами
      { x: 109, z: 70, power: 15, cache: 1 },      // склад — на дах ангара
    ],
    soccerBall: { x: 4, z: 16 },
    habitat: { x: -53, z: 76, r: 15 },
    animals: 'squirrels',
    goldenZombie: true,
    secretLoot: [
      { x: 0, z: 64, dy: 8.7 },          // верх міської брами
      { x: 115, z: 65, dy: 5.6 },        // дах складу
    ],
  },
  zombieDensity: 1.4,
  signs: [{ x: 8, z: 160, ry: 0 }],
};
