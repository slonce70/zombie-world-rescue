// Коста-Атлантіка. Маяк, порт і вихід рибалок лежать на одному березі.
// Дороги підходять з боку суходолу, з причалу видно купол маяка.
import { ridge, mesa } from '../utils.js';

export default {
  art: 'PRT',
  bound: 212,
  spawn: { x: -4, z: 167 },
  terrain: (x,z) =>
    ridge(x,z,-208,-110,-153,-214,12,40)
    + ridge(x,z,153,-184,187,115,15,51)
    + mesa(x,z,16,-158,36,4,14),
  rivers: [{
    pts: [[-210,-296],[-155,-15],[-157,79],[-124,120],[-78,149],[-52,180],[-40,338]],
    width: 34, level: -1.35, depth: 1.29,
  }],
  sites: {
    village: { x: 0, z: 4, r: 40 },
    rescue: { x: -92, z: -58, r: 16 },
    tower: { x: -107, z: 8, r: 16 },
    warehouse: { x: -110, z: 60, r: 22 },
    arena: { x: 16, z: -158, r: 34 },
  },
  storySites: {
    netShed: { x: -92, z: -58, r: 8 },
    lighthouse: { x: -107, z: 16, r: 10 },
    docks: { x: -110, z: 46, r: 8 },
    harborSquare: { x: 5, z: 14, r: 8 },
    arena: { x: 16, z: -158, r: 32 },
  },
  // Серпантин над бухтою, рибальський квартал і паралельна березі дорога до маяка.
  roads: [
    [[-4, 188], [-4, 127], [-30, 108], [-62, 99], [-104, 75]],
    [[-62, 99], [-87, 78], [-86, 61], [-84, 46]],
    [[-28, 53], [-33, 30], [-31, 20], [-10, 3], [-10, -4]],
    [[-10, -4], [-44, -26], [-78, -46], [-77, -68], [-90, -70]],
    [[-10, 3], [-42, 4], [-79, 9], [-104, 12]],
    [[-8, 10], [-48, 28], [-84, 46], [-105, 52]],
    [[4, -16], [48, -60], [44, -98], [24, -127], [16, -147]],
    [[-90, -70], [-108, -68], [-107, -41], [-104, 12], [-104, 42], [-105, 52]],
    [[13, -6], [41, -15], [49, -25]],
    [[-4, 127], [12, 92], [6, 44], [0, 32]],
    [[-62, 99], [-50, 67], [-28, 53], [-4, 34]],
    [[-90, -70], [-54, -91], [-12, -122], [24, -127]],
  ],
  hills: [
    { x: -107, z: 8, h: 8, sigma: 20 },
    { x: -74, z: -116, h: 7, sigma: 34 },
    { x: 92, z: 96, h: 6, sigma: 46 },
  ],
  flats: [
    { x: 16, z: -158, r: 32 },
    { x: -72, z: 34, r: 18 },
    { x: 0, z: 24, r: 12 },
    { x: 58, z: -30, r: 13 },
  ],
  houses: [
    { x: 19, z: 42, ry: 1.57, enterable: true, surprise: false },
    { x: -17, z: 30, ry: -1.57, enterable: true, tall: true, surprise: true },
    { x: 18, z: 8, ry: 1.57, tall: true },
    { x: -11, z: -22, ry: -1.57, enterable: true, surprise: false },
    { x: -28, z: -29, ry: 0, tall: true },
    { x: 32, z: -28, ry: 3.14, enterable: true, surprise: true },
    { x: -14, z: 83, ry: -1.57, enterable: true, surprise: false },
    { x: 27, z: 100, ry: 1.57, tall: true },
    { x: -48, z: 43, ry: 0.13 },
    { x: -68, z: 58, ry: 1.45, enterable: true, surprise: false },
    { x: -44, z: 82, ry: 2.52, tall: true },
    { x: -84, z: -10, ry: 2.5, enterable: true, surprise: false },
    { x: -93, z: -29, ry: 1.36, enterable: true, tall: true, surprise: false },
    { x: -66, z: -20, ry: 1.35 },
    { x: -33, z: 71, ry: -1.38, enterable: true, surprise: false },
    { x: 13, z: 143, ry: 1.61, tall: true },
    { x: 10, z: 158, ry: 1.55, enterable: true, surprise: false },
  ],
  villageExtras: ['lamps'],
  landmarks: ['plazaFountain','oliveGrove','cathedral','birds'],
  landmarkParams: {
    plazaFountain: { x: 0, z: 24 },
    oliveGrove: { x: -72, z: 34, w: 44, d: 32 },
    cathedral: { x: 58, z: -30 },
    pier: { x: -127, z: 54 },
  },
  fun: {
    barrels: [[-104,54],[-118,66],[-86,-50],[10,-136],[26,-150],[44,-24],[6,114]],
    jumpPads: [{ x:13,z:30,power:15, cache: 0 },{ x:58,z:-22,power:20 },{ x:-116,z:65,power:15, cache: 1 }],
    soccerBall: { x:4,z:18 },
    habitat: { x: -110, z: 45, r: 11 },
    animals: 'gulls', goldenZombie:true,
    secretLoot:[{ x: -17, z: 30, dy:5.4 },{ x:-110,z:60,dy:5.6 }],
  },
  zombieDensity:1.43,
  signs: [{ x: -13, z: 157, ry: 0 }],
};
