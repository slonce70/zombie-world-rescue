// Карта Франції: містечко Лавандове — Ейфелева вежа (батутами на самий верх!),
// лавандове поле, виноградник, кафе з круасанами, повітряна куля
import { ridge, terraces } from '../utils.js';

export default {
  art: 'FRA',
  bound: 200,
  spawn: { x: 89, z: 151 },
  // 🏔️ Прованс: терасований пагорб виноградника сходинками, м'які кряжі на
  // північному заході і заході — як справжні плато Провансу
  terrain: (x, z) =>
    terraces(x, z, 70, 42, 58, 10, 2.4)
    + ridge(x, z, -188, -120, -90, -188, 10, 40)
    + ridge(x, z, -188, 60, -188, 188, 7, 26),
  rivers: [{pts: [[-68,-202],[-31,-118],[-28,-77],[-28,-42],[-28,50],[-29,118],[-56,192]],
    width: 7, level: -1.6, depth: 1.1}],
  canisters: [{x:51,z:80},{x:39,z:28},{x:-6,z:-58}],
  bridges: [
    {x:-28,z:-61,w:7,d:24,ry:Math.PI/2,rise:2.9},
    {x:-28,z:14,w:8,d:24,ry:Math.PI/2,rise:2.6},
    {x:-28.56,z:88,w:7.8,d:27,ry:Math.PI/2,rise:2.8},
  ],
  sites: {
    village: { x: 0, z: 4, r: 40 },
    rescue: { x: 49, z: 84, r: 16 },
    tower: { x: 118, z: -88, r: 16 },
    warehouse: { x: -115, z: -29, r: 22 },
    arena: { x: -116, z: 107, r: 30 },
  },
  // 📖 «Куля над Парижем»: точки історії (поруч із моделями, не всередині)
  storySites: {
    bakery: { x: 49, z: 84, r: 8 },
    balloonField: { x: -53, z: -55, r: 10 },
    wineCellar: { x: -115, z: -41, r: 10 },
    cafe: { x: 28, z: 28, r: 6 },            // тераса біля входу на вулицю кондитерів
    arena: { x: -116, z: 107, r: 28 },
  },
  // Виноградні тераси й невелика річка між кварталом пекарів та західними льохами.
  roads: [
    [[89, 174], [89, 114], [68, 102], [50, 95], [61, 89], [61, 73], [49, 73]],
    [[49, 73], [21, 69], [2, 34], [1, 14]],
    [[1, 19], [13, 21], [22, 22.4], [29, 28], [39, 28]],
    [[12, 4], [33, -12], [56, -40], [109, -78], [115, -84]],
    [[3, 14], [-13, 14], [-43, 14], [-60, -12], [-91, -18], [-96, -39], [-115, -44]],
    [[-60, -12], [-78, 15], [-94, 53], [-114, 92]],
    [[10, -15], [-4, -61], [-49, -61], [-81, -42], [-115, -44]],
    [[-60, -12], [-48, -31], [-53, -55]],
    [[24, 69], [-7, 88], [-54, 88], [-89, 75], [-114, 92]],
    [[50, 95], [76, 77], [96, 53], [97, -4], [109, -78]],
  ],
  hills: [
    { x: 118, z: -88, h: 8, sigma: 40 },   // пагорб радіовежі
    { x: -70, z: -110, h: 6, sigma: 32 },  // мальовничий пагорб
  ],
  flats: [
    { x: 39, z: 28, r: 25 },   // кафе і тераса
    { x: 58, z: -28, r: 17 },   // майданчик Ейфелевої вежі
    { x: -53, z: -61, r: 14 },
    { x: 70, z: 42, r: 16 },    // виноградник
  ],
  houses: [
    { x: 16, z: 34, ry: 1.57, enterable: true, surprise: false },
    { x: -10, z: 37, ry: -1.57, enterable: true, tall: true, surprise: true },
    { x: 21, z: 11, ry: 1.57, tall: true },
    { x: -9, z: -12, ry: -1.4, enterable: true, surprise: false },
    { x: 18, z: -26, ry: 0, tall: true },
    { x: 32, z: -33, ry: 2.87, enterable: true, surprise: true },
    { x: 46, z: 106, ry: 0, enterable: true, surprise: false },
    { x: 66, z: 118, ry: 0, tall: true },
    { x: 74, z: 134, ry: -1.5, enterable: true, surprise: false },
    { x: 104, z: 131, ry: 1.57, tall: true },
    { x: 30, z: 88, ry: 2.46, enterable: true, surprise: false },
    { x: 37, z: 57, ry: -0.8, tall: true },
    { x: -63, z: -38, ry: 3.07, enterable: true, surprise: false },
    { x: -84, z: -58, ry: 2.26, tall: true },
    { x: -103, z: -8, ry: 0, enterable: true, surprise: true },
    { x: -107, z: 39, ry: -1.13, tall: true },
    { x: 115, z: 2, ry: 1.48 },
  ],
  villageExtras: ['lamps'],
  landmarks: ['eiffelTower', 'cafe', 'lavenderField', 'vineyard', 'balloon', 'chimneySmoke', 'birds'],
  landmarkParams: {
    eiffelTower: { x: 58, z: -28 },
    cafe: { x: 39, z: 28 },
    lavenderField: { x: -64, z: 22, w: 42, d: 28 },
    vineyard: { x: 70, z: 42 },
    balloon: { x: -53, z: -61 },
  },
  fun: {
    barrels: [[-109, -38], [-122, -22], [38, 78], [-93, 106], [-123, 90], [36, -26], [85, 109]],
    jumpPads: [
      { x: 13, z: 30, power: 15, cache: 0 },
      { x: 58, z: -20.5, power: 23.8, ascent:true },
      { x: -121, z: -24, power: 15, cache: 1 },
    ],
    soccerBall: { x: 4, z: 18 },
    habitat: { x: 65, z: 68, r: 17 },
    animals: 'dogs',
    goldenZombie: true,
    secretLoot: [
      { x: -10, z: 37, dy: 5.4 },
      { x: -115, z: -29, dy: 5.6 },
    ],
  },
  zombieDensity: 1.4,
  signs: [{ x: 97, z: 141, ry: 0 }],
};
