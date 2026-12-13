// Відкритий світ: терен, село, ліс, дороги, особливі будівлі, колайдери
import * as THREE from 'three';
import { t } from './i18n.js';
import { toonMat, bakeGroupMeshes } from './renderkit.js';
import { makeFBM, smoothstep, lerp, clamp, distToSeg, closestRaySeg, RNG, disposeObject } from './utils.js';
import { BIOMES } from './countries.js';
import { Foliage } from './foliage.js';
import { drapeRoads, streetLights, desertLanterns } from './landscape/roads.js';
import {romanRuins} from './landscape/antiquity.js';
import {patisserie} from './landscape/cafe.js';
import {bazaarMarket,teaCourt} from './landscape/istanbul.js';
import { longboat } from './landscape/north.js';
import { pier, port, ferryTerminal } from './landscape/quay.js';
import { crossings, bridgeAt, buildBridges, riverStrip, bankHeight, ripples } from './landscape/crossings.js';
import {plateau, terrace, ledge, pyramidJump} from './landscape/giza.js';
import { pyramidEntrance, sphinx, torii, pagoda } from './landscape/temples.js';
import { wallRidge, rampLevel, ridgePlan } from './landscape/ridge.js';
import { cityGate, balloonStation, plaza } from './landscape/europe.js';
import { roomPlan, roomSpots, furnish } from './landscape/rooms.js';
import { house, shelter, store } from './landscape/houses.js';
import { buildStation } from './landscape/towers.js';
import { approach, onApproach } from './landscape/arrival.js';
import { bakeContact, makePalms } from './landscape/gardens.js';
import {courtBase,countryCourt} from './landscape/courts.js';
import {forumBase, buildStadium, standTop} from './landscape/stadium.js';
import { palace } from './landscape/palace.js';
import { castle } from './landscape/castle.js';
import { District } from './landscape/district.js';
import { barrelSpots, jumpPosition, roofCaches, rooftopLaunch } from './landscape/placement.js';
import { chest, freight, trampoline } from './landscape/cargo.js';
import { countryTexture, paintSky } from './landscape/atmosphere.js';

const GKEY = (cx, cz) => (cx + 512) * 4096 + (cz + 512);

// Рельєф змінюється лише в смузі 6 м від осі, відтінок ґрунту — до 9 м.
// Відбираємо сегменти із запасом в усіх сусідніх клітинах. Для карти
// маршруту та розстановки будинків roadDist лишається точною на будь-якій відстані.
const ROAD_RADIUS = 10;
function indexRoads(segments) {
  const cells = new Map();
  for (const edge of segments) {
    const [x,z,u,v] = edge;
    const right = Math.floor((Math.max(x,u)+ROAD_RADIUS)/16);
    const far = Math.floor((Math.max(z,v)+ROAD_RADIUS)/16);
    for (let i=Math.floor((Math.min(x,u)-ROAD_RADIUS)/16);i<=right;i++) {
      for (let j=Math.floor((Math.min(z,v)-ROAD_RADIUS)/16);j<=far;j++) {
        const key = GKEY(i,j);
        const list = cells.get(key);
        if (list) list.push(edge);
        else cells.set(key,[edge]);
      }
    }
  }
  return cells;
}

// У межах будинку вирівнюємо ґрунт перед запіканням сітки. На схилах
// основа заглиблюється до землі. Стежка біля порога теж лишається прохідною.
function indexHomeSites(w) {
  const cells=new Map();
  // Запас під ребро найрідшої сітки. Однаковий на всіх рівнях якості.
  const inner=4.91+.43*Math.max(460,w.layout.BOUND*2+60)/130;
  const outer=inner+3.45;
  w._homeInner=inner*inner;
  w._homeOuter=outer*outer;
  for(const p of w.map.houses){
    if(!p.enterable||p.skipAuto)continue;
    const site={x:p.x,z:p.z,y:w.groundH(p.x,p.z)};
    for(let i=Math.floor((p.x-outer)/16);i<=Math.floor((p.x+outer)/16);i++)
      for(let j=Math.floor((p.z-outer)/16);j<=Math.floor((p.z+outer)/16);j++){
        const key=GKEY(i,j);
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(site);
      }
  }
  return cells;
}

// 🌊 Ріки. Вода — ПЛАСКА стрічка на rv.level (корабель у Туреччині тримається
// ватерлінії), тому дно мусить бути пласким під УСІЄЮ стрічкою: інакше берег
// ріже воду навскіс, а там, де рельєф проседає, стрічка висить над землею.
// Обидва числа — частки rv.width; тримати їх поруч, бо вони мусять збігатися.
const RIVER_HALF = 0.82;               // піврозмір водної стрічки і плаского дна
const RIVER_BANK = RIVER_HALF + 0.55;  // далі берег плавно зливається з рельєфом

// Одне полотно на кожен із двох наявних мешів. Декор має власний генератор,
// щоб зміна кількості камінців не зрушувала будинки, лут чи спавн.
function summerTexture(road) {
  const rng = new RNG(road ? 7921 : 7922);
  const canvas = document.createElement('canvas');
  const w = canvas.width = 256;
  const h = canvas.height = road ? 1024 : 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = road ? '#c59c6c' : '#f5fae8';
  ctx.fillRect(0, 0, w, h);
  if (road) {
    // Обидві колії трохи петляють разом. Початок і кінець плитки збігаються.
    const strip = (center, width, color, sway) => {
      ctx.beginPath();
      for (const side of [-1, 1]) {
        for (let i = 0; i <= 80; i++) {
          const f = side < 0 ? i / 80 : 1 - i / 80;
          const a = f * Math.PI * 2;
          const bend = 4 * Math.sin(a * 2) + 2 * Math.sin(a * 5);
          const wobble = i === 0 || i === 80 ? 0 : rng.range(-sway, sway);
          ctx.lineTo(center + bend + side * width + wobble, f * h);
        }
      }
      ctx.fillStyle = color;
      ctx.fill();
    };
    for (const x of [0, w]) {
      strip(x, 32, '#ae855b', 8);
      strip(x, 18, '#938050', 6);
      strip(x, 8, '#799740', 5);
    }
    for (const x of [79, 177]) {
      strip(x, 17, '#d1ad7c', 4);
      strip(x, 12, '#aa7e53', 3);
      strip(x + 2, 9, '#b88e5e', 2);
    }
  }
  // Кольорові грані ґрунту, листочки на лузі та камінці з освітленим краєм.
  const fleck = (x, y, rx, ry, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - rx, y);
    ctx.lineTo(x - rx * 0.4, y - ry);
    ctx.lineTo(x + rx * 0.65, y - ry * 0.7);
    ctx.lineTo(x + rx, y + ry * 0.45);
    ctx.lineTo(x - rx * 0.25, y + ry);
    ctx.fill();
  };
  for (let i = 0; i < (road ? 900 : 320); i++) {
    const x = rng.range(0, w), y = rng.range(0, h);
    const r = rng.range(1, i % 5 ? 5 : 18);
    const color = road ? rng.pick(['#79452232', '#ffdf9950']) : rng.pick(['#6a905037', '#ffffab72']);
    fleck(x, y, r, r * rng.range(0.45, 1.2), color);
  }
  if (road) {
    for (let i = 0; i < 250; i++) {
      const x = rng.range(8, w - 8), y = rng.range(6, h - 6);
      const r = rng.range(0.8, Math.abs(x - 128) > 85 ? 5 : 3.4);
      fleck(x - r * 0.32, y, r * 1.2, r, '#7351339c');
      fleck(x, y, r, r * 0.9, rng.pick(['#e8c995', '#dbae76', '#c29467']));
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export class World {
  constructor(scene, seed = 1377, biome = null, map = null, quality = null, scenery = null) {
    this.scenery=scenery;
    this.scene = scene;
    this.biome = biome || BIOMES.summer;
    this.summerFields = this.biome === BIOMES.summer && !map?.custom;
    this.map = map;
    this.quality = quality || { shadow: 2048, snow: 380, lights: true };
    // layout сумісний зі старим глобальним LAYOUT: BOUND, SPAWN + сайти місій
    this.layout = Object.assign(
      { BOUND: map.bound, SPAWN: map.spawn },
      map.sites
    );
    if(map.art==='CHN'&&!map.custom&&map.landmarkParams?.greatwall)this.wallPlan=ridgePlan(map);
    this.roads = this.wallPlan?[...map.roads,...this.wallPlan.roads]:map.roads;
    this.roadSegs = [];
    for (const line of this.roads) {
      for (let i = 0; i < line.length - 1; i++) {
        this.roadSegs.push([line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]]);
      }
    }
    this.roadCells = indexRoads(this.roadSegs);
    this.rng = new RNG(seed);
    this.fbmLow = makeFBM(seed, 2);
    this.fbmHi = makeFBM(seed + 7, 2);
    // 🏔️ великий рельєф країни (гори/долини/дюни). Чиста функція (x,z)->Δвисота,
    // тече у groundH ПЕРЕД згладжуванням доріг і майданчиків, тож дороги
    // драпіруються по схилах, а майданчики місій лишаються пласкими на схилі.
    this._terrainMod = typeof map.terrain === 'function' ? map.terrain : null;
    // 🌊 ріки: дно вирізається до АБСОЛЮТНОЇ позначки level-depth, вода — стрічка на level.
    // Сегменти рахуємо один раз; формат map.rivers = [{pts:[[x,z]..], width, level, depth}]
    this.rivers = (map.rivers || []).map((r) => ({
      ...r,
      segs: r.pts.slice(0, -1).map((p, i) => [p[0], p[1], r.pts[i + 1][0], r.pts[i + 1][1]]),
    }));
    // Усі розміри Босфору мають одну ватерлінію. Сухий вихід завжди на
    // східному березі, за краєм води навіть на найбільшій карті.
    this.bridges = crossings(map, this.rivers);
    const river = this.rivers[0];
    if (river && map.storySites?.shipDock && map.storySites.rescueShore) {
      this.ports = [map.storySites.shipDock, map.storySites.rescueShore].map(site => ({
        site, bankX: river.pts[0][0] + river.width * RIVER_HALF, top: river.level + 1.1,
      }));
      for (const port of this.ports) port.landingX = Math.max(port.bankX + 2.4, port.site.x + 7);
    }
    this.jetties=[];
    this.landings=this.ports;
    if(map.art==='PRT'&&!map.custom)port(this,RIVER_HALF);
    this.colliders = []; // {x, z, r} — для руху
    this._collideOut = { x: 0, z: 0 }; // scratch для collide() — без алокацій щокадру
    this._sbP0 = new THREE.Vector3(); // scratch для shotBlockDist (без алокацій щокадру)
    this._sbP1 = new THREE.Vector3();
    this._raySegOut = { dist: 0, t: 0, u: 0 }; // scratch для closestRaySeg у shotBlockDist
    this.occluders = []; // {x, z, r, h} — вертикальні капсули для куль
    this.destructibles = [];
    this.destructibleShards = [];
    this._destructibleRay = new THREE.Raycaster();
    this._destructibleHits = [];
    this.grid = new Map();
    this.time = 0;
    this.animatedFlags = [];
    this.foliage = new Foliage();
    this.art = map.art && !map.custom ? new District(this) : null;
    this.lootSpots = [];       // лут всередині будинків (спавниться main-ом після Effects)
    this.surpriseSpots = [];   // зомбі-сюрпризи в будинках
    this.floors = [];          // підлоги будинків — підвищують рівень "землі" всередині
    this.entrances = [];       // геометрія справжніх прорізів для руху зомбі
    this.iceZone = map.ice || null;
    this.jumpPads = [];
    this.spinners = [];        // обертові елементи (лопаті млина тощо)
    // усі нерухомі пропси збираються сюди і запікаються в один меш
    this.staticGroup = new THREE.Group();
    this.scene.add(this.staticGroup);
    this._buildLights();
    this._buildSky();
    this.forum=forumBase(this);
    this.court=this.finaleGround=courtBase(this);
    if(this.art&&map.landmarkParams?.zombieManor){
      const hall=map.landmarkParams.zombieManor;
      this._palace={...hall,y:this.groundH(hall.x,hall.z)};
    }
    if(this.art&&map.landmarkParams?.railDepot){
      const depot=map.landmarkParams.railDepot;
      this._railBed={...depot,y:this.groundH(depot.x,depot.z)};
    }
    this.pyramids=plateau(this);
    if(this.art)this._homeSites=indexHomeSites(this);
    this._buildTerrain();
    if (this.ports) this._buildPiers();
    if(this.quay)pier(this);
    if (this.bridges.length && this.art) buildBridges(this);
    if (!map.custom) this._buildRoads();
    if (!map.custom) this._buildVegetation();
    this._buildMapStyle();
    if (!map.custom) this._buildVillage();
    if (!map.custom) {
      this._buildBarn();
      this._buildTower();
      this._buildWarehouse();
      this._buildArena();
    }
    this._buildLandmarks();
    makePalms(this);
    if(this.art?.id==='SWE')longboat(this);
    this._buildFun();
    if(this.art){approach(this);bakeContact(this)}
    this.barrelSpots=barrelSpots(this);
    this._buildClouds();
    if (this.biome.snowfall) this._buildSnowfall();
    if (this.biome.dustfall) this._buildSnowfall(true);
    if (this.biome.leaffall) this._buildLeaffall();
    this._buildGrid();
    bakeGroupMeshes(this.staticGroup, { castShadow: true, receiveShadow: true });
  }

  // ---------- ландмарки карти ----------
  _buildLandmarks() {
    const lm = this.map.landmarks || [];
    const P = this.map.landmarkParams || {};
    const build = {
      sunflowerField: () => this._lmSunflowers(P.sunflowerField),
      pond: () => this._lmPond(P.pond),
      windmill: () => this._lmWindmill(P.windmill),
      townSquare: () => this._lmTownSquare(P.townSquare),
      frozenLake: () => this._lmFrozenLake(P.frozenLake),
      castleRuin: () => this._lmCastleRuin(P.castleRuin),
      railDepot: () => this._lmRailDepot(P.railDepot),
      garlandTrees: () => this._lmGarlands(P.garlandTrees),
      cityGate: () => cityGate(this,P.cityGate),
      autobahn: () => this._lmAutobahn(P.autobahn),
      beerGarden: () => this._lmBeerGarden(P.beerGarden),
      eiffelTower: () => this._lmEiffelTower(P.eiffelTower),
      cafe: () => this._lmCafe(P.cafe),
      lavenderField: () => this._lmLavender(P.lavenderField),
      vineyard: () => this._lmVineyard(P.vineyard),
      balloon: () => balloonStation(this,P.balloon),
      chimneySmoke: () => this._lmChimneySmoke(),
      grandBazaar: () => this._lmGrandBazaar(P.grandBazaar),
      galataTower: () => this._lmGalataTower(P.galataTower),
      teaGarden: () => this._lmTeaGarden(P.teaGarden),
      cappadociaBalloons: () => this._lmCappadociaBalloons(P.cappadociaBalloons),
      pyramids: () => this._lmPyramids(P.pyramids),
      sphinx: () => this._lmSphinx(P.sphinx),
      oasis: () => this._lmOasis(P.oasis),
      bullring: () => buildStadium(this),
      plazaFountain: () => plaza(this,P.plazaFountain),
      oliveGrove: () => this._lmOliveGrove(P.oliveGrove),
      cathedral: () => this._lmCathedral(P.cathedral),
      zombieManor: () => this._lmZombieManor(P.zombieManor),
      colosseum: () => buildStadium(this),
      leaningTower: () => this._lmLeaningTower(P.leaningTower),
      romanRuins: () => this._lmRomanRuins(P.romanRuins),
      torii: () => this._lmTorii(P.torii),
      pagoda: () => this._lmPagoda(P.pagoda),
      birds: () => this._lmBirds(),
      volcano: () => this._lmVolcano(P.volcano),
      greatwall: () => this._lmGreatWall(P.greatwall),
    };
    for (const id of lm) if (build[id]) build[id]();
    if (lm.includes('obelisks')) for (const o of P.obelisks || []) this._lmObelisk(o);
    if (lm.includes('slimeVats')) for (const v of P.slimeVats || []) this._lmSlimeVat(v);
  }

  // ⛩️ Ворота торії на вʼїзді в село: дві червоні колони + дві поперечні балки.
  _lmTorii(site) {
    torii(this,site);
    this._makeSign(site.x + 3.5, site.z + 2, t('ВОРОТА ТОРІЇ'), 0);
  }

  _lmPagoda(site) {
    pagoda(this,site);
    this._makeSign(site.x + 7, site.z + 7, t('СВЯТА ПАГОДА'), .5);
  }

  // 🧱 Сегмент Великої стіни: масивний мур із зубчастим парапетом + сторожова башта.
  // Суцільний орієнтир — крізь стіну не пройти. НЕ мутуємо спільні матеріали.
  _lmGreatWall({ x, z }) {
    const stoneM = toonMat(0x9a8e78);
    const LEN = 22, H = 7, T = 4; // довжина / висота / товщина муру
    // Низ і верх муру вимірюються окремо. На крутому схилі верхівка
    // не занурюється у гребінь, а під нижнім краєм немає порожнини.
    let low = Infinity, high = -Infinity;
    for (let i=-LEN/2;i<=LEN/2+4;i+=.5) {
      for (let dz=-3;dz<=3;dz+=.5) {
        const sample=this.groundH(x+i,z+dz);
        low=Math.min(low,sample-.27);
        high=Math.max(high,sample);
      }
    }
    const gy=high-.46;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(LEN, gy+H-low, T), stoneM);
    wall.position.set(x,(gy+H+low)/2,z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    this.staticGroup.add(wall);
    if(this.art)wallRidge(this,{x,z},gy);
    else for(let j=-10;j<=10;j+=2)this._addCollider(x+j,z,2.276,gy+H,2);
  }

  // 🌋 Вулкан: темний зрізаний конус + розпечений кратер і патьоки лави (emissive),
  // димові кулі над кратером. Світіння статичне — НЕ мутуємо спільний матеріал.
  _lmVolcano({ x, z }) {
    const gy = this.groundH(x, z);
    const rockM = toonMat(0x463c36);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(8, 30, 40, 18, 1), rockM);
    cone.position.set(x, gy + 20, z);
    cone.castShadow = true;
    cone.receiveShadow = true;
    this.staticGroup.add(cone);
    // emissive елементи НЕ в staticGroup: запікання з'їло б світіння (як ліхтарі)
    const lavaM = toonMat(0xff5a2a, 0xc42a00, 1.5);
    const lava = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 7, 3, 18), lavaM);
    lava.position.set(x, gy + 40, z);
    this.scene.add(lava);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const streak = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.6, 26, 6), lavaM);
      streak.position.set(x + Math.cos(a) * 11, gy + 20, z + Math.sin(a) * 11);
      streak.rotation.z = Math.cos(a) * 0.32;
      streak.rotation.x = -Math.sin(a) * 0.32;
      this.scene.add(streak);
    }
    const smokeM = new THREE.MeshBasicMaterial({ color: 0x5a5048, transparent: true, opacity: 0.42, depthWrite: false });
    for (let i = 0; i < 4; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(3.5 + i * 1.2, 8, 6), smokeM);
      puff.position.set(x + (i % 2 ? 2.5 : -2), gy + 46 + i * 5, z + (i % 2 ? -1.5 : 2));
      this.scene.add(puff);
    }
    this._addCollider(x, z, 22, gy + 36, 20); // велика гора — крізь неї не пройти
  }

  // 🧪 неоновий чан слизу: металевий циліндр + світна зелена сфера булькаючого слизу зверху
  _lmSlimeVat({ x, z }) {
    const gy = this.groundH(x, z);
    const tankM = toonMat(0x3a4a44);
    const rimM = toonMat(0x566056);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 3.4, 16), tankM);
    tank.position.set(x, gy + 1.7, z);
    tank.castShadow = true;
    tank.receiveShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.4, 16), rimM);
    rim.position.set(x, gy + 3.5, z);
    this.staticGroup.add(tank, rim);
    // emissive слиз НЕ в staticGroup — запікання з'їло б світіння (як лава/ліхтарі)
    const slimeM = toonMat(0x5aff8a, 0x2ecf5a, 1.6);
    const blob = new THREE.Mesh(new THREE.SphereGeometry(1.7, 14, 10), slimeM);
    blob.position.set(x, gy + 3.9, z);
    blob.scale.set(1, 0.7, 1);
    this.scene.add(blob);
    // краплі-бульбашки навколо
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      const drip = new THREE.Mesh(new THREE.SphereGeometry(0.3 + i * 0.08, 8, 6), slimeM);
      drip.position.set(x + Math.cos(a) * 2.2, gy + 4.4 + i * 0.5, z + Math.sin(a) * 2.2);
      this.scene.add(drip);
    }
    this._addCollider(x, z, 2.1, gy + 3.2, 1.9); // суцільний чан — крізь нього не пройти
  }

  _drapeXZGeometry(geo, cx, cz, offset = 0) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, this.groundH(cx + pos.getX(i), cz + pos.getZ(i)) + offset);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  // 🏛 міська брама: дві вежі, арка-місток нагорі (можна вилізти батутом!)
  // 🚗 автобан: покинуті машини (на дахи можна стрибати!)
  _lmAutobahn({ z, from, to }) {
    const carCols = [0xd84f4f, 0x4a8ad4, 0xe2c044, 0x57b83e, 0x8d6bb8, 0xd8d8d8];
    const rng = this.rng;
    // білий пунктир по центру
    for (let x = from + 6; x < to; x += 9) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(3, 0.04, 0.3), toonMat(0xf5f5f5));
      dash.position.set(x, this.groundH(x, z) + 0.12, z);
      this.staticGroup.add(dash);
    }
    // машини врозкид по смугах
    let i = 0;
    for (let x = from + 14; x < to - 10; x += rng.range(13, 22)) {
      const off = rng.range(-2.2, 2.2);
      const ry = (off > 0 ? 0 : Math.PI) + rng.range(-0.5, 0.5);
      const lane=z+(off>0?1:-1)*(3.828+.435*Math.abs(off));
      if(this.roadDist(x,lane)<2.987||Math.abs(x)<6.91||Math.abs(x-(from+(to-from)*.55))<7.9)continue;
      this._makeCar(x,lane,ry,carCols[i++%carCols.length]);
    }
    // один шкільний автобус — великий, з даху чудовий огляд
    this._makeBus(from+(to-from)*.55,z+4.411,.156);
  }

  _makeCar(x, z, ry, color) {
    const gy = this.groundH(x, z);
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.85, 1.7), toonMat(color));
    body.position.y = 0.75;
    body.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.7, 1.55), toonMat(color));
    cabin.position.set(-0.1, 1.45, 0);
    cabin.castShadow = true;
    const glassM = toonMat(0x9fd8ff, 0x4fb8ff, 0.2);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 1.4), glassM);
    windshield.position.set(0.9, 1.45, 0);
    windshield.rotation.z = -0.35;
    const rear = windshield.clone();
    rear.position.x = -1.1;
    rear.rotation.z = 0.35;
    g.add(body, cabin, windshield, rear);
    const wheelM = toonMat(0x2a3138);
    for (const wx of [-1.2, 1.2]) {
      for (const wz of [-0.9, 0.9]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.25, 10), wheelM);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.38, wz);
        g.add(wheel);
      }
    }
    g.position.set(x, gy, z);
    g.rotation.y = ry;
    this.staticGroup.add(g);
    this._addCollider(x + Math.cos(ry) * 0.9, z - Math.sin(ry) * 0.9, 1.0, gy + 1.7, 0.9);
    this._addCollider(x - Math.cos(ry) * 0.9, z + Math.sin(ry) * 0.9, 1.0, gy + 1.7, 0.9);
    // дах — можна стояти
    this.floors.push({ x, z, ry, w: 3.6, d: 1.7, top: gy + 1.18 });
    this.floors.push({ x, z, ry, w: 1.9, d: 1.55, top: gy + 1.8 });
  }

  _makeBus(x, z, ry) {
    const gy = this.groundH(x, z);
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.4, 2.3), toonMat(0xe2a83d));
    body.position.y = 1.65;
    body.castShadow = true;
    g.add(body);
    const glassM = toonMat(0x9fd8ff, 0x4fb8ff, 0.2);
    for (let i = -3; i <= 3; i++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.1), glassM);
      win.position.set(i * 1.15, 2.2, -1.18);
      const win2 = win.clone();
      win2.position.z = 1.18;
      g.add(win, win2);
    }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(8.55, 0.3, 2.35), toonMat(0x37404f));
    stripe.position.y = 1.1;
    g.add(stripe);
    const wheelM = toonMat(0x2a3138);
    for (const wx of [-3, 3]) {
      for (const wz of [-1.1, 1.1]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 10), wheelM);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.45, wz);
        g.add(wheel);
      }
    }
    g.position.set(x, gy, z);
    g.rotation.y = ry;
    this.staticGroup.add(g);
    const cosR = Math.cos(ry), sinR = Math.sin(ry);
    for (const lx of [-3, 0, 3]) {
      this._addCollider(x + lx * cosR, z - lx * sinR, 1.45, gy + 2.9, 1.3);
    }
    this.floors.push({ x, z, ry, w: 8.5, d: 2.3, top: gy + 2.9 });
    // драбинка ззаду (підказка, що можна нагору) і лут на даху
    this.lootSpots.push({ x, z, y: gy + 2.95, type: 'coins' });
  }

  // 🍺 пивний садок: столи, парасолі, ятка з брецлями
  _lmBeerGarden({ x, z, r }) {
    const woodM = toonMat(0x8a5a32);
    const umbCols = [0xd84f4f, 0xe2c044, 0x4a8ad4];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const tx = x + Math.cos(a) * (r - 5);
      const tz = z + Math.sin(a) * (r - 5);
      const ty = this.groundH(tx, tz);
      // довгий стіл з лавами
      const table = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 1.1), woodM);
      table.position.set(tx, ty + 0.95, tz);
      table.rotation.y = a;
      table.castShadow = true;
      this.staticGroup.add(table);
      for (const legX of [-1.4, 1.4]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.95, 1.0), woodM);
        leg.position.set(tx + Math.cos(a) * legX, ty + 0.48, tz + Math.sin(a) * legX);
        leg.rotation.y = a;
        this.staticGroup.add(leg);
      }
      for (const side of [-1, 1]) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.4), woodM);
        bench.position.set(tx - Math.sin(a) * side * 0.95, ty + 0.5, tz + Math.cos(a) * side * 0.95);
        bench.rotation.y = a;
        this.staticGroup.add(bench);
      }
      // парасоля
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), toonMat(0xe8e2d0));
      pole.position.set(tx, ty + 2.0, tz);
      const umb = new THREE.Mesh(new THREE.ConeGeometry(2.2, 0.9, 8), toonMat(umbCols[i]));
      umb.position.set(tx, ty + 3.4, tz);
      umb.castShadow = true;
      this.staticGroup.add(pole, umb);
      this._addCollider(tx, tz, 1.6, ty + 1.05, 1.4);
      // кухоль на столі (декор)
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 8), toonMat(0xe2c044));
      mug.position.set(tx + 0.5, ty + 1.18, tz);
      const foam = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), toonMat(0xfff8ef));
      foam.position.set(tx + 0.5, ty + 1.36, tz);
      foam.scale.y = 0.5;
      this.staticGroup.add(mug, foam);
      // 🥨 брецлі на столах — смаколики!
      this.lootSpots.push({ x: tx - 0.6, z: tz, y: ty + 1.0, type: 'food' });
    }
    // ятка з брецлями
    const sx = x, sz = z + r - 3;
    const sy = this.groundH(sx, sz);
    const stall = new THREE.Group();
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 1.2), woodM);
    counter.position.y = 0.5;
    counter.castShadow = true;
    const canopy = new THREE.Mesh(this._prismGeo(3.0, 0.7, 1.8), toonMat(0xd84f4f));
    canopy.position.y = 2.3;
    const stripeC = new THREE.Mesh(this._prismGeo(3.02, 0.4, 1.0), toonMat(0xf5efe0));
    stripeC.position.y = 2.34;
    for (const [px, pz] of [[-1.2, -0.5], [1.2, -0.5], [-1.2, 0.5], [1.2, 0.5]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.3, 0.1), woodM);
      post.position.set(px, 1.15, pz);
      stall.add(post);
    }
    stall.add(counter, canopy, stripeC);
    stall.position.set(sx, sy, sz);
    this.staticGroup.add(stall);
    this._addCollider(sx, sz, 1.5, sy + 1.1, 1.3);
    this.lootSpots.push({ x: sx + 0.8, z: sz - 0.9, y: sy + 1.05, type: 'food' });
    this.lootSpots.push({ x: sx - 0.8, z: sz - 0.9, y: sy + 1.05, type: 'food' });
  }

  // 🗼 Ейфелева вежа: батутами на самий верх, нагорі — скарб!
  _lmEiffelTower({ x, z }) {
    const gy = this.groundH(x, z);
    if(this.scenery?.name==='paris')this.scenery.place(this.scene,'eiffel',x,gy,z,93);
    else this._legacyEiffel(x,gy,z);
    for(const i of [-1,1])for(const j of [-1,1]){
      this._addCollider(x+i*4.783,z+j*4.783,1.214,gy+8.87,.821);
      // Опори над оглядовим майданчиком не перекривають прохід під аркою.
      this.colliders.push({x:x+i*3.179,z:z+j*3.179,r:.626,base:gy+10.294,top:gy+13.404});
    }
    this.floors.push({x,z,ry:0,w:9.5,d:9.5,top:gy+10.65},
      {x:x+5.589,z,w:2.045,d:3.167,ry:0,top:gy+10.65},
      {x,z,ry:0,w:5.5,d:5.5,top:gy+19.6});
    this.colliders.push({x,z,r:.909,base:gy+19.2,top:gy+25.67});
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6),
      new THREE.MeshToonMaterial({ color: 0xffd23f, gradientMap: toonMat(0).gradientMap, emissive: 0xffaa00, emissiveIntensity: 1.2 }));
    beacon.position.set(x, gy + 26.5, z);
    this.scene.add(beacon);
    const gallery={x,z:z+2.826,y:gy+10.65};
    const summit={x:x+1.904,z,y:gy+19.6};
    const pad={x:x+5.172,z,y:gy+10.65,power:21.5,cd:0,goal:summit};
    pad.platform=trampoline(this,pad,pad.y,summit);
    this.jumpPads.push(pad);
    this.observation={gallery,summit,pad};
    this.lootSpots.push(
      {x:x+1.909,z,y:summit.y,type:'coins'},
      {x:x-1.91,z,y:summit.y,type:'grenade'},
      {x,z:z-1.901,y:summit.y,type:'rage'});
    this._makeSign(x+7,z+7,t('ВЕЖА: СКАРБ НАГОРІ!'),.5);
  }

  _legacyEiffel(x,gy,z){
    const ironM = toonMat(0x6e5a4a);
    const ironM2 = toonMat(0x7d6850);
    // 4 вигнуті ноги (сегментами)
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      let px = sx * 5.5, pz = sz * 5.5;
      for (let seg = 0; seg < 4; seg++) {
        const t0 = seg / 4, t1 = (seg + 1) / 4;
        const r0 = 5.5 * (1 - t0 * 0.82), r1 = 5.5 * (1 - t1 * 0.82);
        const y0 = t0 * 10, y1 = t1 * 10;
        const mx = (sx * r0 + sx * r1) / 2, mz = (sz * r0 + sz * r1) / 2;
        const len = Math.hypot(r0 - r1, y1 - y0) + 0.4;
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, len, 0.55), ironM);
        leg.position.set(x + mx, gy + (y0 + y1) / 2, z + mz);
        const tilt = Math.atan2(r0 - r1, y1 - y0);
        leg.rotation.z = sx * tilt * 0.7;
        leg.rotation.x = -sz * tilt * 0.7;
        leg.castShadow = true;
        this.staticGroup.add(leg);
        px = sx * r1; pz = sz * r1;
      }
    }
    // поперечні балки-хрестовини між ногами (низ)
    for (const side of [-1, 1]) {
      const beamA = new THREE.Mesh(new THREE.BoxGeometry(9, 0.35, 0.35), ironM2);
      beamA.position.set(x, gy + 4.6, z + side * 4.4);
      const beamB = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 9), ironM2);
      beamB.position.set(x + side * 4.4, gy + 4.6, z);
      this.staticGroup.add(beamA, beamB);
    }
    // арки внизу
    for (const side of [-1, 1]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.22, 6, 14, Math.PI), ironM2);
      arch.position.set(x, gy + 1.2, z + side * 4.5);
      this.staticGroup.add(arch);
      const arch2 = new THREE.Mesh(arch.geometry, arch.material); // переюз гео/мат арки — без осиротілої TorusGeometry
      arch2.position.set(x + side * 4.5, gy + 1.2, z);
      arch2.rotation.y = Math.PI / 2;
      this.staticGroup.add(arch2);
    }
    // 1-й ярус (платформа, можна стояти)
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.7, 9.5), ironM);
    p1.position.set(x, gy + 10.3, z);
    p1.castShadow = true;
    this.staticGroup.add(p1);
    // перила 1-го ярусу
    for (const [ox, oz, w, d] of [[0, -4.6, 9.4, 0.15], [0, 4.6, 9.4, 0.15], [-4.6, 0, 0.15, 9.4], [4.6, 0, 0.15, 9.4]]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, d), ironM2);
      rail.position.set(x + ox, gy + 11.1, z + oz);
      this.staticGroup.add(rail);
    }
    // середня секція
    const mid = new THREE.Mesh(new THREE.BoxGeometry(3.6, 8.5, 3.6), ironM);
    mid.position.set(x, gy + 15, z);
    mid.castShadow = true;
    this.staticGroup.add(mid);
    // 2-й ярус
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.6, 5.5), ironM);
    p2.position.set(x, gy + 19.3, z);
    p2.castShadow = true;
    this.staticGroup.add(p2);
    for (const [ox, oz, w, d] of [[0, -2.6, 5.4, 0.15], [0, 2.6, 5.4, 0.15], [-2.6, 0, 0.15, 5.4], [2.6, 0, 0.15, 5.4]]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, d), ironM2);
      rail.position.set(x + ox, gy + 20.1, z + oz);
      this.staticGroup.add(rail);
    }
    // шпиль і вогник
    const spike = new THREE.Mesh(new THREE.ConeGeometry(1.6, 6.5, 4), ironM);
    spike.position.set(x, gy + 23, z);
    spike.castShadow = true;
    this.staticGroup.add(spike);
    const wing=new THREE.Mesh(new THREE.BoxGeometry(2.045,.387,3.167),ironM);
    wing.position.set(x+5.589,gy+10.4565,z);
    this.staticGroup.add(wing);
  }

  // ☕ кафе з круасанами
  _lmCafe({ x, z }) {
    if(this.art)return patisserie(this,{x,z});
    const gy = this.groundH(x, z);
    const g = new THREE.Group();
    const woodM = toonMat(0x8a5a32);
    // вітрина-фасад
    const wall = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3, 0.4), toonMat(0xf5e2c8));
    wall.position.y = 1.5;
    wall.castShadow = true;
    const win = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.5, 0.2), toonMat(0x9fd8ff, 0x4fb8ff, 0.3));
    win.position.set(-0.4, 1.5, -0.18);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.1, 0.2), toonMat(0x6b4226));
    door.position.set(2.0, 1.05, -0.18);
    g.add(wall);
    // смугастий навіс
    const awning = new THREE.Mesh(this._prismGeo(6, 0.8, 2.4), toonMat(0xd84f4f));
    awning.position.set(0, 2.6, -1.0);
    const awnStripe = new THREE.Mesh(this._prismGeo(6.04, 0.5, 1.4), toonMat(0xf5efe0));
    awnStripe.position.set(0, 2.64, -1.0);
    g.add(awning, awnStripe);
    g.position.set(x, gy, z);
    this.staticGroup.add(g);
    const facade = new THREE.Group();
    facade.position.set(x, gy, z);
    facade.add(win, door);
    this.scene.add(facade);
    this._addDestructible(win, 'glass');
    this._addDestructible(door, 'door');
    this._addCollider(x, z, 2.8, gy + 3, 2.6);
    // столики з круасанами перед кафе
    for (const side of [-1, 1]) {
      const tx = x + side * 2.2, tz = z - 3.4;
      const ty = this.groundH(tx, tz);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 10), toonMat(0xf5efe0));
      top.position.set(tx, ty + 0.95, tz);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.95, 8), toonMat(0x37404f));
      leg.position.set(tx, ty + 0.5, tz);
      this.staticGroup.add(top, leg);
      this._addCollider(tx, tz, 0.75, ty + 1, 0.6);
      this.lootSpots.push({ x: tx, z: tz, y: ty + 1.0, type: 'food' });
    }
    this._makeSign(x - 4, z - 2, t('КАФЕ «У ЗОМБІ»'), -0.4);
  }

  // 💜 лавандове поле
  _lmLavender({ x, z, w, d }) {
    const pts = [];
    for (let gx = -w / 2; gx < w / 2; gx += 1.4) {
      for (let gz = -d / 2; gz < d / 2; gz += 1.4) {
        const px = x + gx + this.rng.range(-0.4, 0.4);
        const pz = z + gz + this.rng.range(-0.4, 0.4);
        if (this.roadDist(px, pz) < 4) continue;
        pts.push([px, pz]);
      }
    }
    const stemGeo = new THREE.CylinderGeometry(0.035, 0.05, 0.7, 5);
    const stems = new THREE.InstancedMesh(stemGeo, toonMat(0x5e7050), pts.length);
    const headGeo = new THREE.CapsuleGeometry(0.09, 0.3, 3, 6);
    const headMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonMat(0).gradientMap });
    const heads = new THREE.InstancedMesh(headGeo, headMat, pts.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const s = new THREE.Vector3(1, 1, 1);
    const col = new THREE.Color();
    const purples = [0x8d6bb8, 0x9d7bd0, 0x7a5aa8, 0xa888e0];
    pts.forEach(([px, pz], i) => {
      const gy = this.groundH(px, pz);
      m4.compose(v.set(px, gy + 0.35, pz), q.identity(), s.set(1, 1, 1));
      stems.setMatrixAt(i, m4);
      m4.compose(v.set(px, gy + 0.85, pz), q.identity(), s.set(1, 1, 1));
      heads.setMatrixAt(i, m4);
      heads.setColorAt(i, col.setHex(this.rng.pick(purples)));
    });
    heads.castShadow = true;
    heads.name = 'lavender';
    this.foliage.add(this.scene, heads, new THREE.CylinderGeometry(.062, .103, .43, 5), 46);
    this.scene.add(stems);
  }

  // 🍇 виноградник: рівні ряди лоз
  _lmVineyard({ x, z }) {
    const postM = toonMat(0x6e4f2f);
    const vineM = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonMat(0).gradientMap });
    const rows = 4, len = 24;
    const blobs = [];
    for (let r = 0; r < rows; r++) {
      const rz = z - 9 + r * 6;
      for (let lx = -len / 2; lx <= len / 2; lx += 6) {
        const px = x + lx;
        const py = this.groundH(px, rz);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.7, 0.12), postM);
        post.position.set(px, py + 0.85, rz);
        this.staticGroup.add(post);
      }
      // дріт
      const wy0 = this.groundH(x - len / 2, rz);
      const wy1 = this.groundH(x + len / 2, rz);
      const wire = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 0.04), postM);
      wire.position.set(x, (wy0 + wy1) / 2 + 1.45, rz);
      wire.rotation.z = Math.atan2(wy1 - wy0, len);
      this.staticGroup.add(wire);
      for (let lx = -len / 2 + 1.5; lx < len / 2; lx += 2.2) {
        blobs.push([x + lx, rz]);
      }
    }
    const blobGeo = new THREE.IcosahedronGeometry(0.55, 1);
    const vines = new THREE.InstancedMesh(blobGeo, vineM, blobs.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const s = new THREE.Vector3();
    const col = new THREE.Color();
    const vineCols = [0x57a83e, 0x4a9636, 0x68b84a];
    blobs.forEach(([px, pz], i) => {
      const gy = this.groundH(px, pz);
      q.setFromEuler(new THREE.Euler(0, this.rng.next() * 6.28, 0));
      m4.compose(v.set(px, gy + 1.1, pz), q, s.set(1, 0.85, 0.55));
      vines.setMatrixAt(i, m4);
      vines.setColorAt(i, col.setHex(this.rng.pick(vineCols)));
    });
    vines.castShadow = true;
    this.scene.add(vines);
    // грона винограду (декор) — фіолетові кульки під лозами
    for (let i = 0; i < 10; i++) {
      const [px, pz] = blobs[Math.floor(this.rng.next() * blobs.length)];
      const grape = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), toonMat(0x6b4a9e));
      grape.position.set(px + this.rng.range(-0.3, 0.3), this.groundH(px, pz) + 0.75, pz + this.rng.range(-0.2, 0.2));
      grape.scale.y = 1.4;
      this.staticGroup.add(grape);
    }
  }

  // 🎈 повітряна куля пливе колами над картою
  _lmSunflowers({ x, z, w, d }) {
    const pts = [];
    for (let gx = -w / 2; gx < w / 2; gx += 1.7) {
      for (let gz = -d / 2; gz < d / 2; gz += 1.7) {
        const px = x + gx + this.rng.range(-0.5, 0.5);
        const pz = z + gz + this.rng.range(-0.5, 0.5);
        if (this.roadDist(px, pz) < 4) continue;
        pts.push([px, pz, this.rng.range(1.2, 1.7)]);
      }
    }
    // Кілька куртин обабіч в'їзду в село. Окремий генератор не зсуває
    // ігровий RNG. Квіти разом з полем вкладаються у ті ж три виклики.
    const rng = new RNG(3047);
    const start = this.map.spawn;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 53; i++) {
        const px = start.x + side * rng.range(3.35, 10.1);
        const pz = start.z - rng.range(3.7, 24);
        if (this.roadDist(px, pz) < 3) continue;
        pts.push([px, pz, rng.range(0.78, 1.49)]);
      }
    }
    const stalk = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.036, 1, 5), toonMat(0x397633));
    stalk.add(stem);
    for (const side of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.OctahedronGeometry(1), toonMat(side > 0 ? 0x85bc36 : 0x5ca336));
      leaf.position.set(side * 0.121, 0.019 + side * 0.107, 0);
      leaf.scale.set(0.18, 0.032, 0.103);
      leaf.rotation.z = side * 0.6;
      stalk.add(leaf);
    }
    const baked = bakeGroupMeshes(stalk);
    const stems = new THREE.InstancedMesh(baked.geometry, baked.material, pts.length);
    // Віночок із загостреними пелюстками. Лицьова сторона дивиться до дороги.
    const crown = new THREE.Shape();
    for (let j = 0; j < 24; j++) {
      const r = j % 2 ? 0.185 : 0.284;
      const a = Math.PI * j / 12;
      if (!j) crown.moveTo(r, 0);
      else crown.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    const petalGeo = new THREE.ShapeGeometry(crown);
    const petalM = new THREE.MeshToonMaterial({ color: 0xffc92c, side: THREE.DoubleSide, gradientMap: toonMat(0).gradientMap });
    const petals = new THREE.InstancedMesh(petalGeo, petalM, pts.length);
    const coreGeo = new THREE.SphereGeometry(0.142, 7, 4);
    const cores = new THREE.InstancedMesh(coreGeo, toonMat(0x693719), pts.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const s = new THREE.Vector3(1, 1, 1);
    const tilt = new THREE.Euler();
    pts.forEach(([px, pz, hgt], i) => {
      const gy = this.groundH(px, pz);
      m4.compose(v.set(px, gy + hgt / 2, pz), q.identity(), s.set(1, hgt, 1));
      stems.setMatrixAt(i, m4);
      const yaw = (px < start.x ? 0.33 : -0.33) + rng.range(-0.49, 0.49);
      q.setFromEuler(tilt.set(rng.range(-0.49, -0.09), yaw, rng.range(-0.35, 0.35)));
      const r = rng.range(0.72, 1.07);
      m4.compose(v.set(px, gy + hgt, pz), q, s.set(r, r, r));
      petals.setMatrixAt(i, m4);
      m4.compose(v, q, s.set(r, r, r * 0.44));
      cores.setMatrixAt(i, m4);
    });
    petals.castShadow = true;
    this.scene.add(stems, petals, cores);
  }

  // ставок з хвилями, піщаним берегом, пірсом і очеретом
  _lmPond({ x, z, r }) {
    // сітка з внутрішніми вершинами — інакше хвилі неможливі
    const geo = new THREE.PlaneGeometry(r * 2, r * 2, 12, 12);
    geo.rotateX(-Math.PI / 2);
    const pp = geo.attributes.position;
    for (let i = 0; i < pp.count; i++) {
      const vx = pp.getX(i), vz = pp.getZ(i);
      const d = Math.hypot(vx, vz);
      if (d > r) {
        pp.setX(i, (vx / d) * r);
        pp.setZ(i, (vz / d) * r);
      }
    }
    const mat = new THREE.MeshToonMaterial({
      color: 0x3f9fd4, transparent: true, opacity: 0.82,
      gradientMap: toonMat(0).gradientMap,
      side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4,
    });
    this._drapeXZGeometry(geo, x, z, 0.34);
    const water = new THREE.Mesh(geo, mat);
    water.position.set(x, 0, z);
    this.scene.add(water);
    this.pond = { mesh: water, base: pp.array.slice(), t: 0 };
    // ✨ блискітки на воді: один InstancedMesh additive-квадратиків, мерехтять по синусу в update
    const gN = 7;
    const gGeo = new THREE.PlaneGeometry(0.55, 0.55);
    gGeo.rotateX(-Math.PI / 2);
    const glints = new THREE.InstancedMesh(gGeo, new THREE.MeshBasicMaterial({
      color: 0xfff7d0, transparent: true, opacity: 0.75,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }), gN);
    glints.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    glints.frustumCulled = false;
    glints.renderOrder = 2;
    const gPts = [];
    for (let i = 0; i < gN; i++) {
      const ga = this.rng.range(0, 6.28), grr = this.rng.range(0.15, 0.75) * r;
      const gx = x + Math.cos(ga) * grr, gz = z + Math.sin(ga) * grr;
      // трохи вище гребеня хвилі (вода = groundH + 0.34, хвиля ±0.16)
      gPts.push({ x: gx, y: this.groundH(gx, gz) + 0.62, z: gz, ph: this.rng.range(0, 6.28), spd: this.rng.range(0.6, 1.3) });
    }
    this.scene.add(glints);
    // скретч-обʼєкти один раз — жодних алокацій у кадрі
    this.pondGlints = { mesh: glints, pts: gPts, m4: new THREE.Matrix4(), v: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
    // піщаний берег
    const sand = new THREE.Mesh(new THREE.RingGeometry(r * 0.92, r + 1.6, 26), toonMat(0xe8d9a0));
    sand.rotation.x = -Math.PI / 2;
    this._drapeXZGeometry(sand.geometry, x, z, 0.08);
    sand.position.set(x, 0, z);
    this.staticGroup.add(sand);
    // пірс
    const pierM = toonMat(0x8a5a32);
    for (let i = 0; i < 4; i++) {
      const px = x - r + 1.2 + i * 0.6;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.55), pierM);
      plank.position.set(px, this.groundH(px, z + 2) + 0.36, z + 2);
      this.staticGroup.add(plank);
    }
    // очерет
    for (let i = 0; i < 9; i++) {
      const a = this.rng.range(0, 6.28);
      const rr = r + this.rng.range(-0.5, 1.5);
      const rx = x + Math.cos(a) * rr, rz = z + Math.sin(a) * rr;
      const reed = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.5, 5), toonMat(0x4f8f3f));
      reed.position.set(rx, this.groundH(rx, rz) + 0.75, rz);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.35, 5), toonMat(0x6b4226));
      top.position.set(rx, this.groundH(rx, rz) + 1.55, rz);
      this.staticGroup.add(reed, top);
    }
    // лілії
    for (let i = 0; i < 4; i++) {
      const lx = x + this.rng.range(-r * 0.6, r * 0.6);
      const lz = z + this.rng.range(-r * 0.6, r * 0.6);
      const lily = new THREE.Mesh(new THREE.CircleGeometry(0.45, 8), toonMat(0x57b83e));
      lily.rotation.x = -Math.PI / 2;
      lily.position.set(lx, this.groundH(lx, lz) + 0.4, lz);
      this.staticGroup.add(lily); // статична непрозора декорація — у батч, не повз нього
    }
  }

  // вітряк з обертовими лопатями
  _lmWindmill({ x, z }) {
    const gy = this.groundH(x, z);
    if(this.scenery?.name==='mill'){
      this.scenery.place(this.scene,'mill',x,gy,z);
      const sails=this.scenery.place(this.scene,'sails',x,gy+7.18,z-2.947);
      this.spinners.push({group:sails,speed:.5,axis:'z'});
    }else{
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.4, 7.5, 10), toonMat(0xe8dcc8));
      base.position.y = 3.75;
      base.castShadow = true;
      const roofC = new THREE.Mesh(new THREE.ConeGeometry(2.0, 1.8, 10), toonMat(0xc0563b));
      roofC.position.y = 8.3;
      roofC.castShadow = true;
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.7, 0.15), toonMat(0x6b4226));
      door.position.set(0, 1.05, -2.2);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.12), toonMat(0x9fd8ff, 0x4fb8ff, 0.3));
      win.position.set(0, 5, -2.0);
      g.add(base, roofC, door, win);
      g.position.set(x, gy, z);
      this.staticGroup.add(g);
      // лопаті — окремо, обертаються (широкі вітрила з планками — видно здалеку)
      const blades = new THREE.Group();
      const bladeM = toonMat(0xf5efe0);
      const frameM = toonMat(0x6e4a26);
      for (let i = 0; i < 4; i++) {
        const arm = new THREE.Group();
        const spar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 4.6, 0.16), frameM);
        spar.position.y = 2.3;
        const sail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.6, 0.07), bladeM);
        sail.position.set(0.75, 2.6, 0);
        arm.add(spar, sail);
        for (let p = 0; p < 3; p++) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.1), frameM);
          slat.position.set(0.75, 1.4 + p * 1.2, 0);
          arm.add(slat);
        }
        arm.rotation.z = (i / 4) * Math.PI * 2;
        blades.add(arm);
      }
      blades.position.set(x, gy + 7.2, z - 2.35);
      this.scene.add(blades);
      bakeGroupMeshes(blades, { castShadow: true });
      this.spinners.push({ group: blades, speed: 0.5, axis: 'z' });
    }
    this._addCollider(x, z, 2.6, gy + 7, 2.2);
    // підніжжя: пшеничне поле, тюки, стежка-паркан
    const wheatM = toonMat(0xe2c044);
    for (let i = 0; i < 26; i++) {
      const a = this.rng.range(0, 6.28);
      const rr = this.rng.range(5, 13);
      const wx = x + Math.cos(a) * rr, wz = z + Math.sin(a) * rr;
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.35, this.rng.range(0.7, 1.1), 5), wheatM);
      tuft.position.set(wx, this.groundH(wx, wz) + 0.4, wz);
      this.staticGroup.add(tuft);
    }
    for (let i = 0; i < 3; i++) {
      const a = this.rng.range(0, 6.28);
      const hx = x + Math.cos(a) * this.rng.range(6, 10);
      const hz = z + Math.sin(a) * this.rng.range(6, 10);
      const hy = this.groundH(hx, hz);
      const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.3, 12), wheatM);
      bale.rotation.z = Math.PI / 2;
      bale.rotation.y = this.rng.next() * 3;
      bale.position.set(hx, hy + 0.8, hz);
      this.staticGroup.add(bale);
      this._addCollider(hx, hz, 1.0, hy + 1.4, 0.8);
    }
  }

  // дим з димарів
  _lmChimneySmoke() {
    const N = Math.min(this.map.houses.length, 7) * 4;
    const capacity=N+(this.engineStack?6:0);
    const geo = new THREE.SphereGeometry(0.3, 6, 5);
    const mat = new THREE.MeshBasicMaterial({ color: 0xdfe5ea, transparent: true, opacity: 0.32 });
    this.smokeMesh = new THREE.InstancedMesh(geo, mat, capacity);
    this.smokeMesh.count=N;
    this.smokeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.smokeMesh.frustumCulled = false;
    this.scene.add(this.smokeMesh);
    this.smokePuffs = [];
    const houses = this.map.houses.slice(0, 7);
    for (let i = 0; i < N; i++) {
      const h = houses[i % houses.length];
      this.smokePuffs.push({
        x: h.x + 1.4, z: h.z + 0.8,
        y0: this.groundH(h.x, h.z) + 4.1,
        t: this.rng.range(0, 4), dur: this.rng.range(3.5, 5),
        drift: this.rng.range(0.2, 0.6),
      });
    }
    this._smokeM4 = new THREE.Matrix4();
    this._smokeQ = new THREE.Quaternion();
    this._smokeV = new THREE.Vector3();
    this._smokeS = new THREE.Vector3();
  }

  // птахи в небі
  _lmBirds() {
    this.birds = [];
    const birdM = toonMat(0x37404f);
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.32), birdM);
        wing.position.x = side * 0.55;
        wing.name = side < 0 ? 'wL' : 'wR';
        g.add(wing);
      }
      this.scene.add(g);
      this.birds.push({
        g, cx: this.rng.range(-100, 100), cz: this.rng.range(-100, 100),
        r: this.rng.range(25, 60), h: this.rng.range(38, 60),
        speed: this.rng.range(0.15, 0.3), ph: this.rng.range(0, 6.28),
      });
    }
  }

  // 🫒 Оливковий гай: рівні ряди оливкових дерев зі срібно-зеленим листям
  _lmOliveGrove({ x, z, w, d }) {
    const trunkM = toonMat(0x6e5a44);
    const leafM = toonMat(0x8aa86a);   // приглушена срібляста зелень оливи
    const olivePts = [];
    for (let gx = -w / 2; gx <= w / 2; gx += 6) {
      for (let gz = -d / 2; gz <= d / 2; gz += 6) {
        const px = x + gx + this.rng.range(-0.6, 0.6);
        const pz = z + gz + this.rng.range(-0.6, 0.6);
        if (this.roadDist(px, pz) < 4) continue;
        const py = this.groundH(px, pz);
        // кривий стовбур
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.4, 6), trunkM);
        trunk.position.set(px, py + 0.7, pz);
        trunk.rotation.z = this.rng.range(-0.12, 0.12);
        trunk.castShadow = true;
        this.staticGroup.add(trunk);
        // округла крона з кількох куль
        for (let c = 0; c < 3; c++) {
          const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(this.rng.range(0.7, 1.0), 0), leafM);
          crown.position.set(px + this.rng.range(-0.5, 0.5), py + 1.6 + this.rng.range(-0.1, 0.4), pz + this.rng.range(-0.5, 0.5));
          crown.castShadow = true;
          this.staticGroup.add(crown);
        }
        this._addCollider(px, pz, 0.5, py + 1.6, 0.3);
        olivePts.push([px, pz]);
      }
    }
    // купка оливок у кошику — смаколик
    if (olivePts.length) {
      const [bx, bz] = olivePts[Math.floor(olivePts.length / 2)];
      this.lootSpots.push({ x: bx + 1.4, z: bz, y: this.groundH(bx, bz) + 0.05, type: 'food' });
    }
  }

  // ⛪ Собор: біла церква з куполом, дзвіницею і батутом на вершину
  _lmCathedral({ x, z }) {
    const gy = this.groundH(x, z);
    const wallM = toonMat(0xf2ead8);
    const trimM = toonMat(0xe2c044);
    const roofM = toonMat(0xc0563b);
    // головна нава
    const nave = new THREE.Mesh(new THREE.BoxGeometry(7, 7, 10), wallM);
    nave.position.set(x, gy + 3.5, z);
    nave.castShadow = true;
    this.staticGroup.add(nave);
    this._addCollider(x, z, 4.2, gy + 7, 3.6);
    // двосхилий дах нави
    const naveRoof = new THREE.Mesh(this._prismGeo(7.4, 2.0, 10.2), roofM);
    naveRoof.position.set(x, gy + 8.0, z);
    naveRoof.castShadow = true;
    this.staticGroup.add(naveRoof);
    // великий купол
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), toonMat(0xd9b34a, 0x8a6a2a, 0.15));
    dome.position.set(x, gy + 9.0, z + 2.5);
    dome.castShadow = true;
    this.staticGroup.add(dome);
    // дзвіниця-вежа збоку
    const tx = x - 4.6;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 12, 3.2), wallM);
    tower.position.set(tx, gy + 6, z - 3);
    tower.castShadow = true;
    this.staticGroup.add(tower);
    this._addCollider(tx, z - 3, 2.0, gy + 12, 1.8);
    // дзвонова камера (арки)
    for (const side of [-1, 1]) {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.0, 0.3), toonMat(0x46506b));
      arch.position.set(tx + side * 1.1, gy + 10, z - 3 - 1.65);
      this.staticGroup.add(arch);
    }
    // дзвін
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 0.7, 8), trimM);
    bell.position.set(tx, gy + 10, z - 3);
    this.staticGroup.add(bell);
    // дах-піраміда дзвіниці + хрест
    const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.6, 4), roofM);
    towerRoof.position.set(tx, gy + 13.3, z - 3);
    towerRoof.rotation.y = Math.PI / 4;
    towerRoof.castShadow = true;
    this.staticGroup.add(towerRoof);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), trimM);
    crossV.position.set(tx, gy + 15.2, z - 3);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.12), trimM);
    crossH.position.set(tx, gy + 15.3, z - 3);
    this.staticGroup.add(crossV, crossH);
    // велике кругле вітражне вікно (роза)
    const rose = new THREE.Mesh(new THREE.CircleGeometry(1.5, 16), toonMat(0x6fc3ff, 0x2288cc, 0.4));
    rose.position.set(x, gy + 4.5, z - 5.05);
    this.staticGroup.add(rose);
    // двері
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.0, 0.2), toonMat(0x6b4226));
    door.position.set(x, gy + 1.5, z - 5.05);
    this.staticGroup.add(door);
    // дах нави — пласка ділянка, куди підкине батут (лут нагорі)
    this.floors.push({ x, z, ry: 0, w: 6.8, d: 9.8, top: gy + 7.0 });
    this.lootSpots.push({ x, z, y: gy + 7.1, type: 'coins' });
    this._makeSign(x + 6, z - 4, t('СОБОР СВЯТОЇ КОРИДИ'), 0.4);
  }

  // 🏛️ Іспанський зомбі-маєток: сам будинок 350×350 м, два поверхи, кімнати й коридори.
  _lmZombieManor({ x, z, w, d }) {
    const gy = this.groundH(x, z);
    const group = new THREE.Group();
    const stone = toonMat(0xd8c7aa);
    const wall = toonMat(0xead9bd);
    const trim = toonMat(0x7d3030);
    const roof = toonMat(0x8f352f);
    const floorMat = toonMat(0xa8794f);
    const addBox = (bw, bh, bd, px, py, pz, mat = wall) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      mesh.position.set(px, py, pz);
      mesh.castShadow = true;
      group.add(mesh);
      return mesh;
    };

    const bx = x, bz = z;
    const BW = w, BD = d, H = 10, doorW = 7;
    const halfW = BW / 2, halfD = BD / 2;
    const entranceX = bx - halfW;

    // Дорога на карті веде прямо до західного парадного входу.
    addBox(18, 0.08, 9, entranceX - 8, gy + 0.08, bz, toonMat(0xb7a58d));

    // ponytail: локальний генератор сегментованої стіни; двері — просто розриви,
    // цього досить для геометрії, куль і навігації без окремої системи кімнат.
    const solidWall = (x1, z1, x2, z2) => {
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.5) return;
      const mesh = addBox(len, H, 0.45, (x1 + x2) / 2, gy + H / 2, (z1 + z2) / 2);
      mesh.rotation.y = -Math.atan2(dz, dx);
      const n = Math.ceil(len / 1.1);
      for (let i = 0; i <= n; i++) {
        const k = i / n;
        this._addCollider(x1 + dx * k, z1 + dz * k, 0.62, gy + H, 0.45);
      }
    };
    const wallWithDoors = (x1, z1, x2, z2, doors = []) => {
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const ux = dx / len, uz = dz / len;
      let from = 0;
      for (const center of [...doors].sort((a, b) => a - b)) {
        const left = Math.max(from, center - doorW / 2);
        solidWall(x1 + ux * from, z1 + uz * from, x1 + ux * left, z1 + uz * left);
        from = Math.min(len, center + doorW / 2);
      }
      solidWall(x1 + ux * from, z1 + uz * from, x2, z2);
    };

    // Зовнішні стіни: західна має головний вхід, інші — суцільні.
    wallWithDoors(bx - halfW, bz - halfD, bx - halfW, bz + halfD, [halfD]);
    solidWall(bx + halfW, bz - halfD, bx + halfW, bz + halfD);
    solidWall(bx - halfW, bz - halfD, bx + halfW, bz - halfD);
    solidWall(bx - halfW, bz + halfD, bx + halfW, bz + halfD);

    // Великий центральний коридор і по чотири кімнати з кожного боку на кожному поверсі.
    const corridorHalf = 7;
    const roomCuts = [-halfW/2, 0, halfW/2];
    const doorXs = [.25, .75, 1.25, 1.75].map(v=>v*halfW);
    wallWithDoors(bx - halfW, bz - corridorHalf, bx + halfW, bz - corridorHalf, doorXs);
    wallWithDoors(bx - halfW, bz + corridorHalf, bx + halfW, bz + corridorHalf, doorXs);
    for (const cut of roomCuts) {
      const lx = bx + Math.max(-halfW + 12, Math.min(halfW - 12, cut));
      wallWithDoors(lx, bz - halfD, lx, bz - corridorHalf, [halfD - corridorHalf - 5]);
      wallWithDoors(lx, bz + corridorHalf, lx, bz + halfD, [5]);
    }

    // Два справжні прохідні поверхи; другий складений навколо отвору над сходами.
    const steps = 16, stairStartX = entranceX + 18, stairZ = bz;
    const holeMinX = stairStartX - 1.2;
    // Остання сходинка завглибшки 1,5 м заходить під край перекриття.
    // Навіть за малого кроку ноги не мають провалитися між площинами.
    const holeMaxX = stairStartX + (steps - 1) * 1.4 + .69;
    const holeHalfZ = 3.6;
    addBox(BW, 0.35, BD, bx, gy + 0.18, bz, floorMat);
    const upperSlabs = [
      { x1: bx - halfW, x2: holeMinX, z1: bz - halfD, z2: bz + halfD },
      { x1: holeMaxX, x2: bx + halfW, z1: bz - halfD, z2: bz + halfD },
      { x1: holeMinX, x2: holeMaxX, z1: bz - halfD, z2: bz - holeHalfZ },
      { x1: holeMinX, x2: holeMaxX, z1: bz + holeHalfZ, z2: bz + halfD },
    ];
    for (const slab of upperSlabs) {
      const sw = slab.x2 - slab.x1, sd = slab.z2 - slab.z1;
      addBox(sw, 0.3, sd, (slab.x1 + slab.x2) / 2, gy + 5, (slab.z1 + slab.z2) / 2, floorMat);
      this.floors.push({ x: (slab.x1 + slab.x2) / 2, z: (slab.z1 + slab.z2) / 2, ry: 0, w: sw, d: sd, top: gy + 5.15 });
    }
    addBox(BW + 2, 0.8, BD + 2, bx, gy + H + 0.4, bz, roof);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addBox(5, 2.2, 5, bx + sx * (halfW - 5), gy + H + 1.1, bz + sz * (halfD - 5), trim);
    }

    // Сходи йдуть уздовж центрального коридору від входу на другий поверх.
    for (let i = 0; i < steps; i++) {
      const top = gy + ((i + 1) * 5) / steps;
      const px = stairStartX + i * 1.4;
      addBox(1.5, top - gy, 5.5, px, gy + (top - gy) / 2, stairZ, stone);
      this.floors.push({ x: px, z: stairZ, ry: 0, w: 1.6, d: 5.6, top });
    }
    this.floors.push({ x: bx, z: bz, ry: 0, w: BW - 0.8, d: BD - 0.8, top: gy + 0.35 });

    // Парадний портик: високі колони, балкон і герб одразу відрізняють маєток від паркану.
    for (const pz of [bz - 5.3, bz + 5.3]) {
      const column = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 8, 10), stone);
      column.position.set(entranceX - 2.2, gy + 4, pz);
      column.castShadow = true;
      group.add(column);
    }
    addBox(5.5, 0.55, 14, entranceX - 1.7, gy + 8.1, bz, trim);
    if(!this.art)addBox(2.8, 0.35, 10, entranceX - 2.8, gy + 5.15, bz, stone);
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(1.25, 0), toonMat(0xe2b849, 0xa86b20, 0.35));
    crest.position.set(entranceX - 2.05, gy + 9.15, bz);
    group.add(crest);

    // Вікна, освітлення та прості меблі роблять усі 16 кімнат упізнаваними.
    const light = new THREE.MeshStandardMaterial({ color: 0xffe6a0, emissive: 0xffc34d, emissiveIntensity: 0.8 });
    const furniture = [toonMat(0x74452c), toonMat(0x405b72), toonMat(0x6f315d), toonMat(0x426a43)];
    const roomBounds = [-halfW + 4, ...roomCuts, halfW - 4];
    for (const fy of [gy + 4.75, gy + 9.75]) for (let i = 0; i < roomBounds.length - 1; i++) {
      const rx = bx + (roomBounds[i] + roomBounds[i + 1]) / 2;
      for (const rz of [bz - (halfD + corridorHalf) / 2, bz + (halfD + corridorHalf) / 2]) {
        addBox(3.5, 0.12, 1.2, rx, fy, rz, light);
        const baseY = fy - 4.62;
        if (i % 2) {
          addBox(6.5, 0.8, 2.8, rx, baseY + 0.4, rz, furniture[i]);
          addBox(1.2, 1.5, 1.2, rx - 4.2, baseY + 0.75, rz, stone);
        } else {
          addBox(3.8, 1.1, 2.4, rx, baseY + 0.55, rz, furniture[i]);
          addBox(0.35, 2.8, 5.5, rx + 5, baseY + 1.4, rz, furniture[(i + 1) % furniture.length]);
        }
      }
    }
    const hostage = { x: bx + halfW * .75, z: bz + halfD * .689, y: gy + 5.15 };
    if(!this.art)for (let i = -2; i <= 2; i++) addBox(0.18, 3.2, 0.18, hostage.x + i * 0.8, hostage.y + 1.6, hostage.z, trim);

    this.staticGroup.add(group);
    this.zombieManor = {
      x, z, w, d, estateMeters: { w: 350, d: 350 },
      building: { x: bx, z: bz, w: BW, d: BD, meters: { w: 350, d: 350 }, floors: 2, rooms: 16, corridors: 2 },
      entrance: { x: entranceX, z: bz }, base:gy, corridorHalf,
      doors:doorXs.map(dx=>entranceX+dx),cuts:roomCuts.map(dx=>bx+dx),
      stairs: { startX: stairStartX, z: stairZ, steps, stepD: 1.4, axis: 'x' },
      ceilingOpening: { x1: holeMinX, x2: holeMaxX, z1: bz - holeHalfZ, z2: bz + holeHalfZ },
      hostage,
    };
    if(this.art)palace(this,this.zombieManor);
    this._makeSign(entranceX + 7, bz - 9, t('ЗОМБІ-МАЄТОК 350×350 м'), Math.PI / 2);
  }

  // 🏯 ПІЗАНСЬКА (похила) ВЕЖА: круглий білий циліндр з ярусами колонад, нахилений!
  _lmLeaningTower({ x, z }) {
    const gy = this.groundH(x, z);
    const marbleM = toonMat(0xf2ead8);    // білий мармур
    const marbleM2 = toonMat(0xe6dcc4);
    const tilt = 0.16;                     // характерний нахил вежі
    const dirX = Math.sin(tilt), dirZ = 0;
    const g = new THREE.Group();
    const tiers = 7;
    const tierH = 2.1;
    const R = 2.0;
    // основа (товстіший перший ярус)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.15, R + 0.3, tierH, 18), marbleM);
    base.position.y = tierH / 2;
    base.castShadow = true;
    g.add(base);
    // колонадні яруси з мініатюрними арками-колонами
    for (let tr = 1; tr < tiers; tr++) {
      const y = tr * tierH;
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.18, R - 0.18, tierH * 0.55, 18), tr % 2 ? marbleM2 : marbleM);
      drum.position.y = y + tierH * 0.28;
      drum.castShadow = true;
      g.add(drum);
      // кільце колон навколо ярусу
      const colN = 12;
      for (let i = 0; i < colN; i++) {
        const a = (i / colN) * Math.PI * 2;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, tierH * 0.85, 6), marbleM);
        col.position.set(Math.cos(a) * (R - 0.02), y - tierH * 0.05, Math.sin(a) * (R - 0.02));
        g.add(col);
      }
    }
    // дзвонова камера на вершині
    const belfry = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.5, R - 0.4, tierH * 0.9, 16), marbleM2);
    belfry.position.y = tiers * tierH + tierH * 0.2;
    belfry.castShadow = true;
    g.add(belfry);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, R - 0.4, 0.5, 16), marbleM);
    cap.position.y = tiers * tierH + tierH * 0.75;
    g.add(cap);
    // 📐 нахиляємо всю вежу — впізнавана Піза! (нахил навколо основи)
    g.rotation.z = -tilt;
    g.position.set(x, gy, z);
    this.staticGroup.add(g);
    // колайдер біля основи (нахилений верх не заважає руху)
    this._addCollider(x, z, R + 0.6, gy + 5, R);
    this._addCollider(x + dirX * 6, z + dirZ * 6, R, gy + 11, R * 0.7);
    this._makeSign(x + 5, z + 4, t('🏯 ПОХИЛА ВЕЖА'), 0.4);
  }

  // 🏛 РИМСЬКІ РУЇНИ: ряд античних колон (деякі зламані) + тріумфальна арка.
  // На верх арки веде батут — нагорода нагорі.
  _lmRomanRuins(point) {
    if(this.art)return romanRuins(this,point);
    const {x,z}=point;
    const stoneM = toonMat(0xe2d6b8);     // вивітрений травертин
    const stoneM2 = toonMat(0xd0c2a0);
    // ряд із 5 колон (висота різна — частина «зламана»)
    const heights = [4.5, 2.4, 4.5, 3.2, 4.5];
    for (let i = 0; i < 5; i++) {
      const cx = x - 8 + i * 4;
      const cz = z - 4;
      const cy = this.groundH(cx, cz);
      const h = heights[i];
      // канельований стовбур (рифлений циліндр — кілька тонких ребер)
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, h, 12), stoneM);
      shaft.position.set(cx, cy + h / 2, cz);
      shaft.castShadow = true;
      this.staticGroup.add(shaft);
      // база
      const cbase = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.4, 12), stoneM2);
      cbase.position.set(cx, cy + 0.2, cz);
      this.staticGroup.add(cbase);
      this._addCollider(cx, cz, 0.6, cy + h, 0.5);
      // капітель (тільки на цілих колонах)
      if (h > 3.5) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.4, 1.1), stoneM2);
        cap.position.set(cx, cy + h + 0.2, cz);
        this.staticGroup.add(cap);
      } else {
        // зламаний верх — нерівний уламок
        const broke = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), stoneM);
        broke.position.set(cx, cy + h + 0.2, cz);
        broke.rotation.set(0.4, 0.7, 0.3);
        this.staticGroup.add(broke);
      }
    }
    // антаблемент-балка лежить на двох цілих колонах (перекриття)
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.6, 1.0), stoneM2);
    lintel.position.set(x - 4, this.groundH(x - 8, z - 4) + 4.9, z - 4);
    lintel.castShadow = true;
    this.staticGroup.add(lintel);
    // 🏛 тріумфальна арка (як Арка Тита) — дві опори + напівкругла арка + аттик
    const ax = x + 5, az = z + 2;
    const ay = this.groundH(ax, az);
    const archH = 6.5;
    for (const side of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.6, archH, 1.6), stoneM);
      pier.position.set(ax + side * 2.4, ay + archH / 2, az);
      pier.castShadow = true;
      this.staticGroup.add(pier);
      this._addCollider(ax + side * 2.4, az, 1.0, ay + archH, 0.9);
    }
    // напівкругла арка-проліт
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.55, 8, 16, Math.PI), stoneM2);
    arch.position.set(ax, ay + archH, az);
    arch.rotation.z = 0;
    this.staticGroup.add(arch);
    // аттик зверху (на нього стрибати батутом)
    const attic = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.4, 1.8), stoneM);
    attic.position.set(ax, ay + archH + 1.4, az);
    attic.castShadow = true;
    this.staticGroup.add(attic);
    this.floors.push({ x: ax, z: az, ry: 0, w: 6.8, d: 1.8, top: ay + archH + 2.1 });
    // напис SPQR (золоті блоки) на аттику
    for (let i = 0; i < 4; i++) {
      const letter = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.1), toonMat(0xffd23f, 0xcc8800, 0.3));
      letter.position.set(ax - 1.5 + i * 1.0, ay + archH + 1.4, az - 0.95);
      this.staticGroup.add(letter);
    }
    // 💎 лут на аттику арки
    this.observation={gallery:{x:ax,z:az,y:ay+archH+2.1}};
    this.lootSpots.push({...this.observation.gallery,type:'coins'});
    this._makeSign(x - 9, z + 1, t('🏛 РИМСЬКІ РУЇНИ'), 0.5);
  }

  // 🛍 Великий базар: критий ринок з арками, килимами і лампами (лут усередині!)
  _lmGrandBazaar({ x, z }) {
    if(this.art)return bazaarMarket(this,{x,z});
    const gy = this.groundH(x, z);
    const W = 26, D = 13, H = 5.2;
    const wallM = toonMat(0xe2cba0);
    const trimM = toonMat(0xb4543a);
    // довгі стіни з арковими проходами (по 3 арки з кожного боку)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const px = x - W / 2 + (i + 0.5) * (W / 4);
        const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, H, 1.1), wallM);
        pier.position.set(px, gy + H / 2, z + side * D / 2);
        this.staticGroup.add(pier);
        this._addCollider(px, z + side * D / 2, 1.3, gy + H, 0.8);
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(W + 1, 1.2, 1.3), trimM);
      lintel.position.set(x, gy + H - 0.4, z + side * D / 2);
      this.staticGroup.add(lintel);
    }
    // торці
    for (const side of [-1, 1]) {
      const endW = new THREE.Mesh(new THREE.BoxGeometry(1.1, H, D - 2.6), wallM);
      endW.position.set(x + side * W / 2, gy + H / 2, z);
      this.staticGroup.add(endW);
      this._addCollider(x + side * W / 2, z - D / 4, 1.4, gy + H, 0.9);
      this._addCollider(x + side * W / 2, z + D / 4, 1.4, gy + H, 0.9);
    }
    // дах із трьома куполами
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 2, 0.5, D + 2), trimM);
    roof.position.set(x, gy + H + 0.25, z);
    this.staticGroup.add(roof);
    this.floors.push({ x, z, ry: 0, w: W + 2, d: D + 2, top: gy + H + 0.5 });
    const domeM = toonMat(0x6e9aa8);
    for (let i = -1; i <= 1; i++) {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(3.0, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), domeM);
      dome.position.set(x + i * 8.5, gy + H + 0.5, z);
      this.staticGroup.add(dome);
    }
    // прилавки з килимами та лампами всередині
    const rugCols = [0xd84f4f, 0x4a8ad4, 0xffd23f, 0x8d3bbd, 0x4cae54];
    for (let i = 0; i < 4; i++) {
      const sx = x - W / 2 + 4 + i * 6;
      const stall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 1.6), toonMat(0x8a5a32));
      stall.position.set(sx, gy + 0.5, z - 2.2);
      const rug = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 1.4), toonMat(rugCols[i % rugCols.length]));
      rug.position.set(sx, gy + 1.05, z - 2.2);
      this.staticGroup.add(stall, rug);
      this._addCollider(sx, z - 2.2, 1.2, gy + 1.2, 0);
      // висячий ліхтарик
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), toonMat(0xffc233, 0xff9e2c, 1.0));
      lamp.position.set(sx, gy + H - 1.1, z);
      this.staticGroup.add(lamp);
    }
    // килими на стіні і лут
    for (let i = 0; i < 3; i++) {
      const wallRug = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.4, 0.08), toonMat(rugCols[(i + 2) % rugCols.length]));
      wallRug.position.set(x - 6 + i * 6, gy + 2.6, z + D / 2 - 0.7);
      this.staticGroup.add(wallRug);
    }
    this.lootSpots.push({ x: x - 8, z: z + 2.2, y: gy + 0.05, type: 'coins' });
    this.lootSpots.push({ x: x + 2, z: z + 2.2, y: gy + 0.05, type: 'coins' });
    this.lootSpots.push({ x: x + 9, z: z + 2.2, y: gy + 0.05, type: 'food' });
    this.surpriseSpots.push({ x: x + W / 2 - 4, z });
  }

  // 🗼 вежа Галата: кругла вежа з оглядовим майданчиком (батутом нагору!)
  _lmGalataTower({ x, z }) {
    if(this.art)return; // конструкція разом із маяком у галереї вежі
    const gy = this.groundH(x, z);
    const H = 12.5;
    const bodyM = toonMat(0xd9c8a8);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.5, H, 14), bodyM);
    body.position.set(x, gy + H / 2, z);
    body.castShadow = true;
    this.staticGroup.add(body);
    this._addCollider(x, z, 3.6, gy + H, 3.0);
    // вікна-бійниці
    const winM = toonMat(0x37404f);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.2), winM);
      win.position.set(x + Math.cos(a) * 3.25, gy + H * 0.62, z + Math.sin(a) * 3.25);
      win.lookAt(x, gy + H * 0.62, z);
      this.staticGroup.add(win);
    }
    // оглядовий майданчик з огорожею
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.5, 14), toonMat(0xb4543a));
    deck.position.set(x, gy + H + 0.25, z);
    this.staticGroup.add(deck);
    this.floors.push({ x, z, ry: 0, w: 7.6, d: 7.6, top: gy + H + 0.5 });
    const railM = toonMat(0x8a6a4a);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 5), railM);
      post.position.set(x + Math.cos(a) * 4.0, gy + H + 1.0, z + Math.sin(a) * 4.0);
      this.staticGroup.add(post);
    }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(4.0, 0.07, 6, 18), railM);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(x, gy + H + 1.5, z);
    this.staticGroup.add(rail);
    // конічний дах-шпиль над майданчиком
    const cone = new THREE.Mesh(new THREE.ConeGeometry(3.4, 3.6, 14), toonMat(0x6e8a9a));
    cone.position.set(x, gy + H + 4.93, z);
    cone.castShadow = true;
    this.staticGroup.add(cone);
    // центральна опора шпиля, щоб дах «тримався»
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.03, 8), railM);
    pole.position.set(x, gy + H + 1.935, z);
    this.staticGroup.add(pole);
  }

  // 🍵 чайний садок: столики, чайники і смаколики
  _lmTeaGarden({ x, z }) {
    if(this.art)return teaCourt(this,{x,z});
    const gy = this.groundH(x, z);
    const woodM = toonMat(0x8a5a32);
    const glassM = toonMat(0xd84f4f);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const tx = x + Math.cos(a) * 4.5;
      const tz = z + Math.sin(a) * 4.5;
      const ty = this.groundH(tx, tz);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.12, 10), woodM);
      top.position.set(tx, ty + 0.78, tz);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.78, 7), woodM);
      leg.position.set(tx, ty + 0.39, tz);
      this.staticGroup.add(top, leg);
      this._addCollider(tx, tz, 1.0, ty + 0.9, 0);
      // чайничок і тюльпаноподібні склянки
      const pot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), toonMat(0xc9c2b4));
      pot.position.set(tx - 0.25, ty + 0.97, tz);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.14, 7), glassM);
      cup.position.set(tx + 0.25, ty + 0.92, tz + 0.1);
      this.staticGroup.add(pot, cup);
      // табурети
      for (let st = 0; st < 2; st++) {
        const sa = a + (st ? 0.7 : -0.7);
        const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.45, 8), toonMat(0xb4543a));
        const sx = tx + Math.cos(sa) * 1.5;
        const sz = tz + Math.sin(sa) * 1.5;
        stool.position.set(sx, this.groundH(sx, sz) + 0.22, sz);
        this.staticGroup.add(stool);
      }
    }
    // великий самовар-казан у центрі
    const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 9), toonMat(0xb8a468, 0x8a6a2a, 0.2));
    kettle.position.set(x, gy + 0.8, z);
    kettle.scale.set(1, 1.2, 1);
    this.staticGroup.add(kettle);
    this._addCollider(x, z, 0.9, gy + 1.4, 0);
    // смаколики на столиках
    this.lootSpots.push({ x: x + 4.5, z, y: gy + 0.95, type: 'food' });
    this.lootSpots.push({ x: x - 4.5, z: z + 0.5, y: gy + 0.95, type: 'food' });
  }

  // 🎈 кулі Каппадокії: кілька різнокольорових куль дрейфують у небі
  _lmCappadociaBalloons({ x, z }) {
    this.balloonsExtra = [];
    const palettes = [
      [0xd84f4f, 0xffd23f], [0x4a8ad4, 0xf5efe0], [0x8d3bbd, 0xffd23f], [0x4cae54, 0xf5efe0],
    ];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      const [c1, c2] = palettes[i % palettes.length];
      const env = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 10), new THREE.MeshToonMaterial({ color: c1, gradientMap: toonMat(0).gradientMap }));
      env.scale.y = 1.15;
      for (let k = 0; k < 3; k++) {
        const stripe = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.16, 6, 16), toonMat(c2));
        stripe.rotation.x = Math.PI / 2;
        stripe.position.y = -0.7 + k * 0.9;
        stripe.scale.setScalar(1 - Math.abs(k - 1) * 0.14);
        g.add(stripe);
      }
      const basket = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.1), toonMat(0x8a5a32));
      basket.position.y = -3.8;
      g.add(env, basket);
      const bx = x + this.rng.range(-26, 26);
      const bz = z + this.rng.range(-26, 26);
      const h = this.rng.range(26, 46);
      g.position.set(bx, h, bz);
      this.scene.add(g);
      this.balloonsExtra.push({ g, cx: bx, cz: bz, h, ph: this.rng.range(0, 6.28), spd: this.rng.range(0.03, 0.07) });
    }
  }

  // 🔺 піраміди: Велика (вилазь уступами до скарбу!) і дві малі
  _lmPyramids(site) {
    pyramidEntrance(this,site);
  }

  // 🦁 сфінкс: лежачий лев з обличчям фараона
  _lmSphinx(site) {
    sphinx(this,site);
  }

  // 🌴 оаза: вода, пальми навколо, тінь і прохолода
  _lmOasis({ x, z }) {
    this._lmPond({ x, z, r: 9 });
    // пальми по колу
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + this.rng.range(-0.2, 0.2);
      const r = 10.5 + this.rng.range(0, 3);
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      this._buildPalm(px, pz, this.rng.range(0.9, 1.25));
    }
  }

  // 🗿 обеліск із золотою верхівкою
  _lmObelisk({ x, z }) {
    const gy = this.groundH(x, z);
    const stoneM = toonMat(0xc9ab74);
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 2.4), stoneM);
    base.position.set(x, gy + 0.5, z);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.95, 8.5, 4), stoneM);
    shaft.position.set(x, gy + 5.2, z);
    shaft.rotation.y = Math.PI / 4;
    shaft.castShadow = true;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.9, 4), toonMat(0xffd23f, 0xcc8800, 0.3));
    tip.position.set(x, gy + 9.9, z);
    tip.rotation.y = Math.PI / 4;
    this.staticGroup.add(base, shaft, tip);
    this._addCollider(x, z, 1.4, gy + 9, 0.7);
    // ієрогліфи-рисочки
    const glyphM = toonMat(0x8a6a3a);
    for (let i = 0; i < 5; i++) {
      const gl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.06), glyphM);
      gl.position.set(x, gy + 2.2 + i * 1.2, z - 0.78 + (i % 2) * 0.04);
      this.staticGroup.add(gl);
    }
  }

  // 🌴 одна пальма: вигнутий стовбур + віяло листя (і колайдер)
  _buildPalm(x, z, scale = 1) {
    const gy = this.groundH(x, z);
    if(this.art){
      // Сім вибірок, як у версії з окремими плодами. Зміна дерева
      // не має зсунути наступні перешкоди або стан генератора карти.
      const rng=this.rng;
      const lean=rng.range(-.061,.071),yaw=rng.range(0,Math.PI*2);
      const width=rng.range(.88,1.023),height=rng.range(.86,1.087),depth=rng.range(.93,1.087);
      const color=new THREE.Color(rng.range(.81,1.105),rng.range(.879,1.089),.883);
      (this.palmSites??=[]).push({x,z,y:gy,scale,lean,yaw,width,height,depth,color});
      this._addCollider(x,z,.45*scale,gy+4.473*height*scale,.24);
      return;
    }
    const trunkM = toonMat(0x9a7448);
    const lean = this.rng.range(-0.18, 0.18);
    const segs = 4;
    const H = 4.6 * scale;
    let topX = x, topY = gy;
    for (let i = 0; i < segs; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale * (1 - i * 0.12), 0.2 * scale * (1 - i * 0.1), H / segs + 0.15, 7), trunkM);
      topX = x + lean * (i + 0.5) * (H / segs);
      seg.position.set(topX, gy + (i + 0.5) * (H / segs), z);
      seg.rotation.z = -lean * 0.8;
      seg.castShadow = true;
      this.staticGroup.add(seg);
    }
    topY = gy + H;
    topX = x + lean * H;
    const leafM = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonMat(0).gradientMap, side: THREE.DoubleSide });
    const greens = this.biome.treeGreens;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.34 * scale, 2.6 * scale, 4), leafM.clone());
      leaf.material.color.setHex(greens[i % greens.length]);
      leaf.position.set(topX + Math.cos(a) * 1.1 * scale, topY + 0.25, z + Math.sin(a) * 1.1 * scale);
      leaf.rotation.z = Math.cos(a) * 1.25;
      leaf.rotation.x = -Math.sin(a) * 1.25;
      leaf.castShadow = i % 2 === 0;
      this.staticGroup.add(leaf);
    }
    // кокоси
    for (let i = 0; i < 3; i++) {
      const coco = new THREE.Mesh(new THREE.SphereGeometry(0.16 * scale, 7, 6), toonMat(0x6b4a2a));
      coco.position.set(topX + this.rng.range(-0.3, 0.3), topY - 0.1, z + this.rng.range(-0.3, 0.3));
      this.staticGroup.add(coco);
    }
    this._addCollider(x, z, 0.45 * scale, gy + 2.4, 0.25);
  }

  // сума пагорбів карти в точці
  _hillsAt(x, z) {
    let h = 0;
    for (const hill of this.map.hills) {
      const d2 = (x - hill.x) * (x - hill.x) + (z - hill.z) * (z - hill.z);
      h += hill.h * Math.exp(-d2 / (2 * hill.sigma * hill.sigma));
    }
    return h;
  }

  // ---------- висота терену (аналітична — однакова для меша і фізики) ----------
  groundH(x, z) {
    const low = this.fbmLow(x * 0.011, z * 0.011) * 6.0;
    const hi = this.fbmHi(x * 0.045, z * 0.045) * 1.1;
    const hill = this._hillsAt(x, z);
    const terr = this._terrainMod ? this._terrainMod(x, z) : 0;
    let h = low + hi + hill + terr;
    // дороги — прибираємо дрібні горби (але драпіруються по великому рельєфу terr)
    const roadD = this._nearRoad(x,z);
    const rw = smoothstep(6.0, 2.4, roadD);
    if (rw > 0) h = lerp(h, low * 0.9 + hill + terr, rw);
    // майданчики місій та додаткові рівні зони — пласкі (на рівні великого рельєфу)
    if (this._flatList === undefined) {
      this._flatList = Object.values(this.map.sites).concat(this.map.flats || []);
      this._flatH = this._flatList.map((site) =>
        this.fbmLow(site.x * 0.011, site.z * 0.011) * 6.0 + this._hillsAt(site.x, site.z)
          + (this._terrainMod ? this._terrainMod(site.x, site.z) : 0));
    }
    for (let i = 0; i < this._flatList.length; i++) {
      const site = this._flatList[i];
      if (Math.abs(x-site.x)>=site.r+12 || Math.abs(z-site.z)>=site.r+12) continue;
      const d = Math.hypot(x - site.x, z - site.z);
      const w = smoothstep(site.r + 12, site.r * 0.5, d);
      if (w > 0) h = lerp(h, this._flatH[i], w);
    }
    // Прямокутний фундамент під обома крилами. Радіальна зона сама
    // не покривала кутові кімнати, особливо на пагорбі зі сходу.
    if(this._palace){
      const hall=this._palace;
      const edge=Math.max(Math.abs(x-hall.x)-hall.w*.5,Math.abs(z-hall.z)-hall.d*.5);
      if(edge<18)h=lerp(h,hall.y,smoothstep(18,6,edge));
    }
    if(this.court){
      const f=this.court;
      const limit=f.r+10;
      if(Math.abs(x-f.x)<limit&&Math.abs(z-f.z)<limit){
        h=lerp(h,f.y,smoothstep(limit,f.r*.831+3.841,Math.hypot(x-f.x,z-f.z)));
      }
    }
    if(this.forum){
      const f=this.forum;
      const edge=Math.hypot((x-f.x)/f.aspect,z-f.z)-f.outer;
      if(edge<12)h=lerp(h,f.y,smoothstep(12,4,edge));
    }
    if(this._railBed){
      const t=this._railBed;
      const edge=Math.max(Math.abs(x-t.x)-30,Math.abs(z-t.z-7)-5);
      if(edge<11)h=lerp(h,t.y,smoothstep(11,3,edge));
    }
    if(this.pyramids)h=terrace(this.pyramids,x,z,h);
    const plots=this._homeSites?.get(GKEY(Math.floor(x/16),Math.floor(z/16)));
    if(plots)for(const plot of plots){
      const d2=(x-plot.x)**2+(z-plot.z)**2;
      if(d2<this._homeOuter)h=lerp(h,plot.y,smoothstep(this._homeOuter,this._homeInner,d2));
    }
    // 🌊 русла рік: дно — абсолютна позначка, береги плавно зливаються з рельєфом
    for (const rv of this.rivers) {
      let d = Infinity;
      for (const s of rv.segs) {
        const v = distToSeg(x, z, s[0], s[1], s[2], s[3]);
        if (v < d) d = v;
      }
      const w = smoothstep(rv.width * RIVER_BANK, rv.width * RIVER_HALF, d);
      if (w > 0) h = lerp(h, rv.level - rv.depth, w);
    }
    if (this.bridges.length) h = bankHeight(this.bridges,x,z,h);
    if (this.landings) {
      for (const port of this.landings) {
        const dz = Math.abs(z - port.site.z);
        if (dz > 9 || x < port.site.x - 4 || x > port.landingX + 12) continue;
        // На вигині берега край води не збігається з віссю причалу.
        // Заглиблюємо схил під усім настилом з запасом на трикутники терену.
        const cross = smoothstep(9, 6, dz);
        const under = cross * smoothstep(port.site.x - 4, port.site.x - 1, x)
          * smoothstep(port.landingX + 6, port.landingX + 3, x);
        h = lerp(h, Math.min(h, port.top - 0.21), under);
        const pad = cross * smoothstep(port.bankX, port.landingX, x)
          * smoothstep(port.landingX + 12, port.landingX + 1, x);
        h = lerp(h, port.top - 0.08, pad);
      }
    }
    return h;
  }

  // Підземна опора окрема від поверхні: звичайний groundH завжди лишається
  // землею над тунелем, тому герой не може провалитися в нього згори.
  dungeonGroundH(x, z) {
    const floor = this.castleDungeon?.open ? this.castleDungeon.floorHeightAt(x, z) : null;
    return floor ?? this.groundH(x, z);
  }

  bridgeAt(x, z, pad = 0) {
    return bridgeAt(this.bridges,x,z,pad)||bridgeAt(this.jetties,x,z,pad);
  }

  walkH(x, z) {
    return this.bridgeAt(x,z)?.top ?? this.groundH(x,z);
  }

  _nearRoad(x,z) {
    const rows = this.roadCells.get(GKEY(Math.floor(x/16), Math.floor(z/16)));
    return rows ? this.roadDist(x,z,rows,ROAD_RADIUS) : ROAD_RADIUS;
  }

  roadDist(x, z, segments=this.roadSegs, limit=Infinity) {
    let d = limit;
    for (const s of segments) {
      const v = distToSeg(x, z, s[0], s[1], s[2], s[3]);
      if (v < d) d = v;
    }
    return d;
  }

  // верх підлоги/даху в точці; обирається найвища поверхня, до якої можна "дотягтись" з висоти y.
  // Дахи зі схилом (slope) — висота росте до гребеня, як у справжнього даху.
  // tol — наскільки ВИЩЕ за y ще вважається «своєю» поверхнею. За замовчуванням 1.0:
  // це висота сходинки, на яку сходять ноги гравця. Снаряди мусять передавати свій,
  // значно менший допуск — інакше поміст над ними ловить їх у польоті (див. effects.js).
  floorAt(x, z, y = 1.5, tol = 1.0) {
    let best = this.forum?standTop(this.forum,x,z):-Infinity;
    if(best>y+tol)best=-Infinity;
    for (const f of this.floors) {
      const dx = x - f.x, dz = z - f.z;
      const radius = (f.w + f.d) * .5;
      if (Math.abs(dx) >= radius || Math.abs(dz) >= radius) continue;
      if(f.disk&&dx*dx+dz*dz>=f.disk*f.disk)continue;
      const c = Math.cos(f.ry), s = Math.sin(f.ry);
      const lx = c * dx - s * dz;
      const lz = s * dx + c * dz;
      if (Math.abs(lx) <= f.w / 2 + 1e-6 && Math.abs(lz) <= f.d / 2 + 1e-6) {
        let top=f.dy!=null?rampLevel(f,x,z):f.top;
        if(f.slope){
          const depth=Math.abs(lz)/(f.d*.5);
          top+=f.slope*(f.cap==null ? 1-depth :
            Math.min(1,(1-Math.max(depth,Math.abs(lx)/(f.w*.5)))/(1-f.cap)));
        }
        if (top <= y + tol && top > best) best = top;
      }
    }
    return best;
  }

  // ---------- освітлення і небо ----------
  _buildLights() {
    const b = this.biome;
    const hemi = new THREE.HemisphereLight(b.hemiSky, b.hemiGround, b.hemiIntensity);
    this.scene.add(hemi);
    this.hemi = hemi;
    const sun = new THREE.DirectionalLight(b.sunColor, b.sunIntensity);
    sun.position.set(b.sunPos[0], b.sunPos[1], b.sunPos[2]);
    sun.castShadow = true;
    sun.shadow.mapSize.set(this.quality.shadow, this.quality.shadow);
    // 🪶 Тіні потрібні лише поблизу гравця: менша камера (±45) = вища ефективна
    // роздільність тіні навіть на меншій мапі. Дальні обʼєкти тіней не кидають.
    sun.shadow.camera.left = -45;
    sun.shadow.camera.right = 45;
    sun.shadow.camera.top = 45;
    sun.shadow.camera.bottom = -45;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 320;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sun = sun;
    this.sunBaseX = b.sunPos[0];
    this.sunBaseY = b.sunPos[1];
    this.sunBaseZ = b.sunPos[2];
    this.fogFar = Math.min(b.fogFar, this.quality.fogFar || b.fogFar);
    this.fogNear = Math.min(b.fogNear, this.fogFar * 0.58);
    this.scene.fog = new THREE.Fog(b.fogColor, this.fogNear, this.fogFar);
    // 🌙 база для циклу день/ніч
    this.nightK = 0;
    this._dayFog = new THREE.Color(b.fogColor);
    this._nightFog = new THREE.Color(0x131b2e);
    this._daySun = new THREE.Color(b.sunColor);
    this._nightSun = new THREE.Color(0x9db8e8);
  }

  // Одне віконне скло на локацію. Уночі воно світиться без додаткових джерел світла.
  bakeWindows(group) {
    const panes = bakeGroupMeshes(group, { castShadow: false, receiveShadow: false });
    const glass = panes.material.clone();
    glass.userData = {};
    glass.emissive.setHex(0xffaf49);
    glass.emissiveIntensity = this.nightK * 0.84;
    this.windowGlass = panes.material = glass;
    return group;
  }

  // 🌙 ніч: k = 0 (день) … 1 (глибока ніч). Викликається щокадру з main.
  setNight(k) {
    if (Math.abs(k - this.nightK) < 0.002) return;
    this.nightK = k;
    this.art?.night(k);
    this.scenery?.night(k);
    const b = this.biome;
    // сонце стає місячним світлом
    this.sun.intensity = b.sunIntensity * (1 - k * 0.82);
    this.sun.color.copy(this._daySun).lerp(this._nightSun, k);
    this.hemi.intensity = b.hemiIntensity * (1 - k * 0.62);
    // небо
    if (this.sky) {
      const u = this.sky.material.uniforms;
      u.top.value.setHex(b.skyTop).lerp(this._skyNightTop, k);
      u.horizon.value.setHex(b.skyHorizon).lerp(this._skyNightHor, k);
      u.bottom.value.setHex(b.skyBottom).lerp(this._skyNightBot, k);
    }
    // туман густішає і синішає
    this.scene.fog.color.copy(this._dayFog).lerp(this._nightFog, k);
    this.scene.fog.near = this.fogNear * (1 - k * 0.2);
    this.scene.fog.far = this.fogFar * (1 - k * 0.3);
    // сонячний диск ховається, місяць і зорі виходять
    if (this.sunDiscs) for (const d of this.sunDiscs) d.material.opacity = d.userData.baseOp * (1 - k);
    if (this.moon) this.moon.material.opacity = k * 0.95;
    if (this.moonGlow) this.moonGlow.material.opacity = k * 0.22;
    if (this.stars) this.stars.material.opacity = k * 0.9;
    // ліхтарі розгораються
    if (this.lampHeadM) this.lampHeadM.emissiveIntensity = b.lampGlow + k * 2.2;
    if (this.windowGlass) this.windowGlass.emissiveIntensity = k * 0.84;
    // ☁️ хмари темнішають і тануть у ночі
    if (this.cloudM) {
      this.cloudM.color.copy(this._cloudDay).lerp(this._cloudNight, k);
      this.cloudM.opacity = 0.92 - k * 0.42;
    }
    // ✨ блискітки на ставку гаснуть уночі
    if (this.pondGlints) this.pondGlints.mesh.material.opacity = 0.75 * (1 - k * 0.8);
  }

  // сонце-тінь слідує за гравцем (з кроком, щоб тіні не мерехтіли)
  followSun(px, pz) {
    if (this._sunX !== undefined && Math.hypot(px - this._sunX, pz - this._sunZ) < 3) return;
    this.foliage.move(px, pz);
    this._sunX = px;
    this._sunZ = pz;
    const texel = 150 / 2048;
    const sx = Math.round(px / texel) * texel;
    const sz = Math.round(pz / texel) * texel;
    this.sun.position.set(sx + this.sunBaseX, this.sunBaseY, sz + this.sunBaseZ);
    this.sun.target.position.set(sx, 0, sz);
  }

  _buildSky() {
    const skyR = this.quality.skyRadius || 750;
    const skyK = skyR / 750;
    const skyGroup = new THREE.Group();
    this.scene.add(skyGroup);
    this.skyGroup = skyGroup;
    const geo = new THREE.SphereGeometry(skyR, 24, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color(this.biome.skyTop) },
        horizon: { value: new THREE.Color(this.biome.skyHorizon) },
        bottom: { value: new THREE.Color(this.biome.skyBottom) },
      },
      vertexShader: `
        varying vec3 vPos;
        void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom;
        varying vec3 vPos;
        void main(){
          float t = normalize(vPos).y;
          vec3 c = t > 0.0 ? mix(horizon, top, pow(min(t*1.6,1.0), 0.7)) : mix(horizon, bottom, min(-t*3.0,1.0));
          ${this.summerFields ? `
          // Два плани далеких пагорбів у серпанку. Колір залежить від часу доби.
          if (t > -0.05 && t < 0.20) {
            vec2 dir = normalize(vPos.xz);
            float a = dot(dir, vec2(15.7, 9.2));
            float b = dot(dir, vec2(-5.3, 21.));
            float crest = .102 + .029 * sin(a) + .018 * sin(b) + .005 * sin(4.5*a);
            float ridge = .065 + .016 * sin(1.7*a) + .017 * cos(1.3*b);
            vec3 farHill = mix(horizon, top, .68) * vec3(.79, .84, .93);
            vec3 nearHill = mix(horizon, top, .77) * vec3(.47, .77, .70);
            c = mix(c, farHill, .67 * (1. - smoothstep(crest-.003, crest, t)));
            c = mix(c, nearHill, .74 * (1. - smoothstep(ridge-.002, ridge, t)));
          }` : ''}
          gl_FragColor = vec4(c, 1.0);
          ${this.summerFields ? '#include <colorspace_fragment>' : ''}
        }`,
    });
    if (this.art && !this.summerFields) paintSky(mat, this.art);
    const sky = new THREE.Mesh(geo, mat);
    skyGroup.add(sky);
    this.sky = sky;
    this._skyNightTop = new THREE.Color(0x0a1226);
    this._skyNightHor = new THREE.Color(0x1d2a4a);
    this._skyNightBot = new THREE.Color(0x0d1422);
    // сонячний диск
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(38 * skyK, 24),
      new THREE.MeshBasicMaterial({ color: this.biome.sunDisc, fog: false, transparent: true, opacity: 0.95 })
    );
    sunDisc.position.set(this.biome.sunDiscPos[0] * skyK, this.biome.sunDiscPos[1] * skyK, this.biome.sunDiscPos[2] * skyK);
    sunDisc.lookAt(0, 0, 0);
    skyGroup.add(sunDisc);
    const glow = new THREE.Mesh(
      new THREE.CircleGeometry(70 * skyK, 24),
      new THREE.MeshBasicMaterial({ color: this.biome.sunDisc, fog: false, transparent: true, opacity: 0.25 })
    );
    glow.position.copy(sunDisc.position).multiplyScalar(0.995);
    glow.lookAt(0, 0, 0);
    skyGroup.add(glow);
    sunDisc.userData.baseOp = 0.95;
    glow.userData.baseOp = 0.25;
    this.sunDiscs = [sunDisc, glow];

    // 🌙 місяць (з кратерами) — на протилежному боці неба, вдень прозорий
    const mp = this.biome.sunDiscPos;
    const moon = new THREE.Mesh(
      new THREE.CircleGeometry(26 * skyK, 22),
      new THREE.MeshBasicMaterial({ color: 0xeef2ff, fog: false, transparent: true, opacity: 0 })
    );
    moon.position.set(-mp[0] * 0.9 * skyK, Math.max(mp[1], 280) * skyK, -mp[2] * 0.9 * skyK);
    moon.lookAt(0, 0, 0);
    skyGroup.add(moon);
    this.moon = moon;
    const mGlow = new THREE.Mesh(
      new THREE.CircleGeometry(46 * skyK, 22),
      new THREE.MeshBasicMaterial({ color: 0xbcd0ff, fog: false, transparent: true, opacity: 0 })
    );
    mGlow.position.copy(moon.position).multiplyScalar(1.002);
    mGlow.lookAt(0, 0, 0);
    skyGroup.add(mGlow);
    this.moonGlow = mGlow;

    // ✨ зорі: жменя точок по куполу
    const starN = 320;
    const starPos = new Float32Array(starN * 3);
    const srng = new RNG(42);
    for (let i = 0; i < starN; i++) {
      const a = srng.range(0, Math.PI * 2);
      const elev = Math.asin(srng.range(0.08, 0.98));
      const R = skyR * 0.96;
      starPos[i * 3] = Math.cos(a) * Math.cos(elev) * R;
      starPos[i * 3 + 1] = Math.sin(elev) * R;
      starPos[i * 3 + 2] = Math.sin(a) * Math.cos(elev) * R;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xfff8e0, size: 2.4, sizeAttenuation: false, fog: false, transparent: true, opacity: 0,
    }));
    skyGroup.add(stars);
    this.stars = stars;
  }

  // ---------- терен ----------
  _buildTerrain() {
    // на картах із великим рельєфом — густіша сітка, щоб скелі були чіткі
    const SIZE = Math.max(460, this.layout.BOUND * 2 + 60);
    const SEG = this._terrainMod && this.quality.shadow >= 2048 ? 176 : 130;
    const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cGrass1 = new THREE.Color(this.biome.grass1);
    const cGrass2 = new THREE.Color(this.biome.grass2);
    const cGrass3 = new THREE.Color(this.biome.grass3);
    if (this.summerFields) {
      cGrass1.setHex(0x72bc50);
      cGrass2.setHex(0x4ba555);
      cGrass3.setHex(0x9acf52);
    }
    const cDirt = new THREE.Color(this.biome.dirt);
    const cPlaza = new THREE.Color(this.biome.plaza);
    const cArena = new THREE.Color(this.biome.arenaGround);
    const cRock = new THREE.Color(this.biome.rock || 0x8d8377);
    const cPeak = new THREE.Color(this.biome.peak || this.biome.rock || 0x8d8377);
    const cBed = new THREE.Color(this.biome.riverbed || 0x9a8a64);
    // 🌼 пастельні відтінки: «луки»-плями і висвітлена трава на пагорбах
    const cMeadow = cGrass3.clone().lerp(new THREE.Color(0xf2ecb0), 0.3);
    const cSunlit = cGrass1.clone().lerp(new THREE.Color(0xfff2c2), 0.55);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = this.groundH(x, z);
      pos.setY(i, h);
      const n = this.fbmHi(x * 0.055 + 50, z * 0.055 + 50);
      tmp.copy(cGrass1);
      if (n > 0.25) tmp.lerp(cGrass3, smoothstep(0.25, 0.6, n));
      else if (n < -0.2) tmp.lerp(cGrass2, smoothstep(-0.2, -0.6, n));
      // 🌼 друга незалежна FBM-розмірність (ширший масштаб, інше зміщення) — плямисті луки
      const n2 = this.fbmHi(x * 0.021 - 160, z * 0.021 + 240);
      if (n2 > 0.28) tmp.lerp(cMeadow, smoothstep(0.28, 0.72, n2) * 0.3);
      // ☀️ вершини пагорбів трохи світліші й тепліші (вище = сонячніше); скеля перекриє нижче
      tmp.lerp(cSunlit, smoothstep(2.0, 7.5, h) * 0.18);
      // 🏔️ високо — скеля, ще вище — вершина (сніг/світла порода)
      if (this._terrainMod) {
        const rockW = smoothstep(8.5, 13.5, h);
        if (rockW > 0) tmp.lerp(cRock, rockW * 0.9);
        const peakW = smoothstep(14, 19, h);
        if (peakW > 0) tmp.lerp(cPeak, peakW);
      }
      // 🌊 дно і береги рік — пісок/мул
      for (const rv of this.rivers) {
        let d = Infinity;
        for (const s of rv.segs) {
          const v = distToSeg(x, z, s[0], s[1], s[2], s[3]);
          if (v < d) d = v;
        }
        const bedR = rv.width * RIVER_BANK + 2;
        if (d < bedR) tmp.lerp(cBed, smoothstep(bedR, rv.width * RIVER_HALF, d) * 0.85);
      }
      const roadD = this._nearRoad(x, z);
      if (this.summerFields) tmp.lerp(cGrass3, smoothstep(9, 3, roadD) * 0.28);
      if (roadD < 3.4) tmp.lerp(cDirt, smoothstep(3.4, 2.0, roadD));
      const dV = Math.hypot(x - this.layout.village.x - 4, z - this.layout.village.z - 6);
      if (dV < 16) tmp.lerp(cPlaza, smoothstep(16, 8, dV) * 0.8);
      const dA = Math.hypot(x - this.layout.arena.x, z - this.layout.arena.z);
      if (dA < this.layout.arena.r + 4) tmp.lerp(cArena, smoothstep(this.layout.arena.r + 4, this.layout.arena.r - 6, dA) * 0.85);
      colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshToonMaterial({ vertexColors: true, dithering: true });
    if (this.summerFields || this.art) {
      mat.map = this.art && !this.summerFields ? countryTexture(this.art, false) : summerTexture(false);
      mat.map.repeat.setScalar(SIZE / 10);
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.terrainGeometry = geo;
    this.terrainMaterial = mat;
    this._buildWater();
  }

  // Дощата пристань і посадкові ліхтарі з обох боків рейсу. Дошки й палі
  // запікаються зі статичним оточенням, для ніг гравця досить однієї площини.
  _buildPiers() {
    for (const { site, landingX, top } of this.ports) {
      const start = site.x + 2.65, end = landingX + 0.6;
      const length = end - start, count = Math.ceil(length / 0.55);
      const deck={ x: (start + end) / 2, z: site.z, ry: 0, c:1,s:0,w: length, d: 5.2, top };
      this.floors.push(deck);
      this.jetties.push(deck);
      if(this.art)ferryTerminal(this,deck,site===this.ports[1].site);
      for (let i = 0; i < count; i++) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(length / count - 0.02, 0.18, 5.2),
          toonMat(i % 3 ? 0xb77b50 : 0xd0985e));
        plank.position.set(start + length * (i + 0.5) / count, top - 0.09, site.z);
        this.staticGroup.add(plank);
      }
      for (const sx of [start + 0.28, end - 0.32]) {
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.6, 8), toonMat(0x56372e));
          post.position.set(sx, top - 1.06, site.z + side * 2.55);
          const band = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.18, 8), toonMat(0xf6d095));
          band.position.set(sx, top + 0.35, post.position.z);
          this.staticGroup.add(post, band);
        }
      }
    }
  }

  // ---------- 🌊 водні стрічки рік ----------
  _buildWater() {
    if (!this.rivers.length) return;
    for (const rv of this.rivers) {
      const geo = riverStrip(rv,rv.width * RIVER_HALF);
      this.waterMap ??= ripples();
      const mat = new THREE.MeshToonMaterial({
        color: this.biome.water || 0x4dc3e8, transparent: true, opacity: 0.78,
        map: this.waterMap, vertexColors: true,
        side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4,
        dithering: true,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 1;
      this.scene.add(mesh);
    }
  }

  // Пучки трави вздовж сільських доріг. Потрапляють у наявний статичний меш,
  // без колайдерів чи окремого оновлення під час гри.
  _buildRoadGrass() {
    const rng = new RNG(7923);
    const tufts = [[], [], []];
    for (const [ax, az, bx, bz] of this.roadSegs) {
      const length = Math.hypot(bx - ax, bz - az);
      const dx = (bx - ax) / length, dz = (bz - az) / length;
      for (let d = 0; d < length; d += rng.range(0.4, 1.3)) {
        const offset = rng.pick([-1, 1]) * (2.55 + 3 * rng.next() ** 2);
        const x = ax + dx * d - dz * offset, z = az + dz * d + dx * offset;
        if (this.roadDist(x, z) < 2.5 || !this._farFromSites(x, z, 0)) continue;
        const y = this.groundH(x, z) - 0.08;
        const size = rng.range(0.2, 0.43);
        const shade = rng.int(0, 1);
        for (let j = -1; j <= 1; j++) {
          const a = rng.range(-0.7, 0.7);
          const u = (dz * Math.cos(a) + dx * Math.sin(a)) * size;
          const v = (-dx * Math.cos(a) + dz * Math.sin(a)) * size;
          const h = size * rng.range(0.65, 1.2);
          const verts = tufts[shade + (j === 0 ? 1 : 0)];
          const left = [x + u * (0.28 * j - 0.17), y, z + v * (0.28 * j - 0.17)];
          const right = [x + u * (0.28 * j + 0.17), y, z + v * (0.28 * j + 0.17)];
          const tip = [x + u * (0.7 * j + 0.12), y + h, z + v * (0.7 * j + 0.12)];
          verts.push(...left, ...right, ...tip, ...right, ...left, ...tip);
        }
      }
    }
    const palette = this.art?.style.grass || [0x519039, 0x8db93a, 0xc6d84b];
    tufts.forEach((vertices, i) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      geo.computeVertexNormals();
      this.staticGroup.add(new THREE.Mesh(geo, toonMat(palette[i])));
    });
  }

  // ---------- дорожня стрічка з чітким краєм ----------
  _buildRoads() {
    if(this.art){
      const geo=drapeRoads(this);
      const mat=new THREE.MeshToonMaterial({map:this.summerFields?summerTexture(true):countryTexture(this.art,true),
        polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
      const mesh=new THREE.Mesh(geo,mat);
      mesh.name='roads';
      mesh.receiveShadow=true;
      this.roadGeometry=geo;
      this.scene.add(mesh);
      this._buildRoadGrass();
    }else this._legacyRoads();
    this._buildRoadPoles();
  }

  _legacyRoads() {
    const textured = this.summerFields || this.art;
    const positions = [];
    const colors = [];
    const uv = [];
    const cols = [-2.7, -1.9, 1.9, 2.7];
    const cMain = new THREE.Color(textured ? 0xffffff : this.biome.roadMain);
    const cEdge = new THREE.Color(textured ? 0xffffff : this.biome.roadEdge);
    const tmp = new THREE.Color();
    const pushV = (x, z, c) => {
      const b = this.bridgeAt(x,z);
      positions.push(x, b ? Math.min(b.top-.18,this.groundH(x,z)) : this.groundH(x,z)+.07, z);
      colors.push(c.r, c.g, c.b);
    };
    for (const line of this.roads) {
      let offset = 0;
      for (let s = 0; s < line.length - 1; s++) {
        const [ax, az] = line[s];
        const [bx, bz] = line[s + 1];
        const len = Math.hypot(bx - ax, bz - az);
        // На старті UKR камера стоїть рівно за 24 м від початку дороги.
        // Шов кроком 4 м там збігається з камерою і псує інтерполяцію UV.
        const steps = Math.max(2, Math.ceil(len / (textured ? 3.8 : 4)));
        const dx = (bx - ax) / len, dz = (bz - az) / len;
        const px = -dz, pz = dx; // перпендикуляр
        for (let i = 0; i < steps; i++) {
          const t0 = i / steps, t1 = (i + 1) / steps;
          const x0 = ax + (bx - ax) * t0, z0 = az + (bz - az) * t0;
          const x1 = ax + (bx - ax) * t1, z1 = az + (bz - az) * t1;
          for (let c = 0; c < 3; c++) {
            const o0 = cols[c], o1 = cols[c + 1];
            const isEdge = c !== 1;
            const col0 = isEdge ? cEdge : tmp.copy(cMain).offsetHSL(0, 0, this.fbmHi(x0 * 0.2, z0 * 0.2) * 0.03);
            if (textured) {
              const u0 = 0.5 + o0 / 5.4, u1 = 0.5 + o1 / 5.4;
              const v0 = (offset + t0 * len) / 21.6, v1 = (offset + t1 * len) / 21.6;
              uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
            }
            // два трикутники квада
            pushV(x0 + px * o0, z0 + pz * o0, col0);
            pushV(x0 + px * o1, z0 + pz * o1, col0);
            pushV(x1 + px * o1, z1 + pz * o1, col0);
            pushV(x0 + px * o0, z0 + pz * o0, col0);
            pushV(x1 + px * o1, z1 + pz * o1, col0);
            pushV(x1 + px * o0, z1 + pz * o0, col0);
          }
        }
        offset += len;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshToonMaterial({
      vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    if (textured) {
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      mat.map = this.art && !this.summerFields ? countryTexture(this.art, true) : summerTexture(true);
      this._buildRoadGrass();
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.scene.add(mesh);

  }

  _buildRoadPoles(){
    // Стовпи потрібні на лініях зв’язку. Не прокладаємо їх крізь сади й святилища.
    if(this.art&&!["UKR","POL","DEU","FRA"].includes(this.art.id))return;
    const poleM = toonMat(0x6e4f2f);
    const line = this.roads[2];
    for (let s = 0; s < line.length - 1; s++) {
      const [ax, az] = line[s];
      const [bx, bz] = line[s + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const dx = (bx - ax) / len, dz = (bz - az) / len;
      for (let d = 10; d < len; d += 22) {
        const x = ax + dx * d - dz * 4.2;
        const z = az + dz * d + dx * 4.2;
        if (this.inWater(x,z) || this.bridgeAt(x,z,6) || this.roadDist(x,z)<3.54
          || Math.hypot(x-this.layout.tower.x,z-this.layout.tower.z)<11) continue;
        const y = this.groundH(x, z);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 4.6, 7), poleM);
        pole.position.set(x, y + 2.3, z);
        const cross = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 0.09), poleM);
        cross.position.set(x, y + 4.2, z);
        cross.rotation.y = Math.atan2(dx, dz);
        this.staticGroup.add(pole, cross);
        this._addCollider(x, z, 0.22, y + 4.4, 0.13);
      }
    }
  }

  // ---------- рослинність (інстансована) ----------
  _addCollider(x, z, r, occH = null, occR = 0) {
    // Від’ємна позначка є коректною у долині та біля води. Суцільна
    // перешкода потрібна лише тоді, коли висоти взагалі не передали.
    this.colliders.push({ x, z, r, top: occH ?? Infinity });
    if (occH != null) this.occluders.push({ x, z, r: occR || r, h: occH });
  }

  _scatterPoints(count, minDist, accept) {
    const pts = [];
    let guard = 0;
    while (pts.length < count && guard++ < count * 30) {
      const a = this.rng.next() * Math.PI * 2;
      const r = Math.sqrt(this.rng.next()) * (this.layout.BOUND + 18);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!accept(x, z)) continue;
      let ok = true;
      for (const p of pts) {
        if (Math.hypot(p.x - x, p.z - z) < minDist) { ok = false; break; }
      }
      if (ok) pts.push({ x, z });
    }
    return pts;
  }

  _farFromSites(x, z, pad = 8) {
    if (this.bridgeAt(x,z,2)||this.art&&onApproach(this,x,z)) return false;
    if(this.pyramids&&this.pyramids.some(p=>Math.max(Math.abs(x-p.x),Math.abs(z-p.z))<p.r+pad+2.6))return false;
    const ridge=this.map.landmarkParams?.greatwall;
    if(ridge&&x>ridge.x-14-pad&&x<ridge.x+43+62*this.map.bound/205+pad&&
       Math.abs(z-ridge.z)<10*this.map.bound/205+5.6+pad)return false;
    for(const point of this.map.canisters||[])if(Math.hypot(point.x-x,point.z-z)<3)return false;
    if (this.art) for (const h of this.map.houses || []) {
      if (Math.abs(x-h.x)<5.4 && Math.abs(z-h.z)<5.4) return false;
    }
    if (this.ports && this.ports.some(p => Math.abs(z - p.site.z) < 3.5 + pad
      && x > p.site.x - pad && x < p.landingX + 2 + pad)) return false;
    for (const key of ['rescue', 'tower', 'warehouse', 'arena']) {
      const s = this.layout[key];
      if (Math.hypot(x - s.x, z - s.z) < s.r + pad) return false;
    }
    // також обминаємо додаткові рівні зони (озеро, млин...)
    for (const f of this.map.flats || []) {
      if (Math.hypot(x - f.x, z - f.z) < f.r + pad) return false;
    }
    // 🌊 у воді декораціям не місце: кущ або дерево посеред ріки — найпомітніше
    // «недороблено» (Німеччина, Туреччина, Україна). Єдина точка, через яку
    // проходить УСЯ розсипка пропів, тому одна перевірка закриває всі виклики.
    if (this.inWater(x, z)) return false;
    return true;
  }

  // 🌊 Точка під водою? У коридорі русла І земля під нею НИЖЧА за ватерлінію.
  // Сухий берег поруч із водою лишається придатним — тому запас лише 0.4 м.
  // Одна точка правди: нею користується і розсипка пропів, і клітка з другом.
  inWater(x, z) {
    for (const rv of this.rivers) {
      let d = Infinity;
      for (const s of rv.segs) {
        const v = distToSeg(x, z, s[0], s[1], s[2], s[3]);
        if (v < d) d = v;
      }
      if (d < rv.width * RIVER_BANK && this.groundH(x, z) < rv.level + 0.4) return true;
    }
    return false;
  }

  _buildVegetation() {
    const rng = this.rng;
    // 🌴 пустельний біом: рідкі пальми замість лісу
    if (this.biome.palms) {
      const acceptPalm = (x, z) => {
        const d = Math.hypot(x, z);
        if (d > this.layout.BOUND + 10) return false;
        if (this.roadDist(x, z) < 7) return false;
        if (!this._farFromSites(x, z, 12)) return false;
        return rng.chance(0.5);
      };
      const palmPts = this._scatterPoints(85, 9, acceptPalm);
      for (const p of palmPts) this._buildPalm(p.x, p.z, rng.range(0.8, 1.3));
      // сухі кущики і каміння пустелі
      const bushPts = this._scatterPoints(120, 4, (x, z) =>
        Math.hypot(x, z) < this.layout.BOUND + 5 && this.roadDist(x, z) > 4.5 && this._farFromSites(x, z, 4));
      const bushGeo = new THREE.IcosahedronGeometry(1, 1);
      const bushMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonMat(0).gradientMap });
      const bushes = new THREE.InstancedMesh(bushGeo, bushMat, bushPts.length);
      const dryCols = [0xa89a58, 0x968a4e, 0x7e8a44, 0xb0a468];
      const m4d = new THREE.Matrix4();
      const qd = new THREE.Quaternion();
      const v3d = new THREE.Vector3();
      const scd = new THREE.Vector3();
      const cold = new THREE.Color();
      bushPts.forEach((p, i) => {
        const h = this.groundH(p.x, p.z);
        const sz = rng.range(0.35, 0.8);
        qd.setFromEuler(new THREE.Euler(0, rng.next() * 6.28, 0));
        m4d.compose(v3d.set(p.x, h + sz * 0.4, p.z), qd, scd.set(sz, sz * 0.55, sz));
        bushes.setMatrixAt(i, m4d);
        bushes.setColorAt(i, cold.setHex(rng.pick(dryCols)));
      });
      bushes.castShadow = true;
      this.scene.add(bushes);
      const rockPts = this._scatterPoints(this.map.mapStyle === 'stone' ? 230 : 90, this.map.mapStyle === 'stone' ? 3.5 : 6, (x, z) =>
        Math.hypot(x, z) < this.layout.BOUND + 8 && this.roadDist(x, z) > 5 && this._farFromSites(x, z, 5));
      const rockGeo = new THREE.IcosahedronGeometry(1, 0);
      const rockMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonMat(0).gradientMap });
      const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockPts.length);
      const rockCols = [0xc9ab74, 0xb8995e, 0xd4b780];
      rockPts.forEach((p, i) => {
        const h = this.groundH(p.x, p.z);
        const sz = rng.range(0.4, 1.7);
        qd.setFromEuler(new THREE.Euler(rng.next(), rng.next() * 6.28, rng.next()));
        m4d.compose(v3d.set(p.x, h + sz * 0.3, p.z), qd, scd.set(sz, sz * rng.range(0.55, 0.85), sz));
        rocks.setMatrixAt(i, m4d);
        rocks.setColorAt(i, cold.setHex(rng.pick(rockCols)));
        if (sz > 0.9) this._addCollider(p.x, p.z, sz * 0.8, h + sz, sz * 0.8);
      });
      rocks.castShadow = true;
      this.scene.add(rocks);
      if (this.map.mapStyle !== 'forest') return;
    }
    const isForest = (x, z) => this.fbmLow(x * 0.016 + 200, z * 0.016 + 200) > 0.12;
    const B = this.layout.BOUND;
    const forestCenters = [
      { x: -B * 0.52, z: -B * 0.28 },
      { x: B * 0.46, z: -B * 0.48 },
      { x: B * 0.38, z: B * 0.45 },
    ];
    const styleForest = this.map.mapStyle === 'forest';
    const acceptTree = (x, z) => {
      const d = Math.hypot(x, z);
      if (d > this.layout.BOUND + 16) return false;
      if (this.roadDist(x, z) < 7) return false;
      if (!this._farFromSites(x, z, 10)) return false;
      if (Math.hypot(x - this.layout.village.x, z - this.layout.village.z) < 42 && !rng.chance(0.12)) return false;
      if (styleForest) return forestCenters.some((c) => Math.hypot(x - c.x, z - c.z) < B * 0.15);
      // густий ліс у "лісових" зонах і по краю мапи
      if (d > this.layout.BOUND - 14) return true;
      return isForest(x, z) || rng.chance(0.22);
    };

    const pr = this.biome.pineRatio;
    const treeCount = this.map.barren ? 0 : (styleForest ? 430 : 340);
    const oaks = this._scatterPoints(Math.round(treeCount * (1 - pr)), 4.5, acceptTree);
    const pines = this._scatterPoints(Math.round(treeCount * pr), 4.5, (x, z) => acceptTree(x, z) && this.fbmHi(x * 0.02, z * 0.02) > -0.3);

    // дуби: стовбур + 3 кулі крони
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 1, 7);
    const trunkMat = toonMat(0x7a5230);
    const oakTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, oaks.length);
    const crownGeo = new THREE.IcosahedronGeometry(1, 1);
    const crownMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: trunkMat.gradientMap });
    const oakCrowns = new THREE.InstancedMesh(crownGeo, crownMat, oaks.length * 3);
    const greens = this.biome.treeGreens;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v3 = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const col = new THREE.Color();
    let ci = 0;
    oaks.forEach((p, i) => {
      const h = this.groundH(p.x, p.z);
      const tH = rng.range(2.2, 3.4);
      q.setFromEuler(new THREE.Euler(0, rng.next() * 6.28, rng.range(-0.06, 0.06)));
      m4.compose(v3.set(p.x, h + tH / 2 - 0.1, p.z), q, sc.set(1, tH, 1));
      oakTrunks.setMatrixAt(i, m4);
      const baseR = rng.range(1.5, 2.3);
      for (let k = 0; k < 3; k++) {
        const ang = rng.next() * 6.28;
        const off = k === 0 ? 0 : rng.range(0.5, 1.0);
        const r = k === 0 ? baseR : baseR * rng.range(0.55, 0.75);
        m4.compose(
          v3.set(p.x + Math.cos(ang) * off, h + tH + (k === 0 ? 0.4 : rng.range(0.6, 1.4)), p.z + Math.sin(ang) * off),
          q.setFromEuler(new THREE.Euler(rng.next(), rng.next(), 0)),
          sc.set(r, r * 0.85, r)
        );
        oakCrowns.setMatrixAt(ci, m4);
        oakCrowns.setColorAt(ci, col.setHex(rng.pick(greens)));
        ci++;
      }
      this._addCollider(p.x, p.z, 0.55, h + 2.6, 0.3);
    });
    oakTrunks.castShadow = true;
    oakCrowns.castShadow = true;
    oakCrowns.name = 'oak';
    const lowCrown = new THREE.IcosahedronGeometry(1.09, 0);
    this.foliage.add(this.scene, oakCrowns, lowCrown);
    this.scene.add(oakTrunks);

    // сосни: стовбур + 2 конуси
    const pTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pines.length);
    const coneGeo = new THREE.ConeGeometry(1, 1, 8);
    const pCones = new THREE.InstancedMesh(coneGeo, crownMat, pines.length * 2);
    const pineGreens = this.biome.pineGreens;
    let pi = 0;
    pines.forEach((p, i) => {
      const h = this.groundH(p.x, p.z);
      const tH = rng.range(1.6, 2.4);
      q.setFromEuler(new THREE.Euler(0, rng.next() * 6.28, 0));
      m4.compose(v3.set(p.x, h + tH / 2, p.z), q, sc.set(0.8, tH, 0.8));
      pTrunks.setMatrixAt(i, m4);
      const cR = rng.range(1.3, 1.9);
      const c1H = rng.range(2.6, 3.6);
      m4.compose(v3.set(p.x, h + tH + c1H / 2 - 0.3, p.z), q, sc.set(cR, c1H, cR));
      pCones.setMatrixAt(pi, m4);
      pCones.setColorAt(pi, col.setHex(rng.pick(pineGreens)));
      pi++;
      m4.compose(v3.set(p.x, h + tH + c1H * 0.75, p.z), q, sc.set(cR * 0.65, c1H * 0.7, cR * 0.65));
      pCones.setMatrixAt(pi, m4);
      pCones.setColorAt(pi, col.setHex(rng.pick(pineGreens)));
      pi++;
      this._addCollider(p.x, p.z, 0.5, h + 2.4, 0.28);
    });
    pTrunks.castShadow = true;
    pCones.castShadow = true;
    this.scene.add(pTrunks, pCones);

    // кущі
    const bushPts = this._scatterPoints(this.map.barren ? 0 : 170, 3, (x, z) =>
      Math.hypot(x, z) < this.layout.BOUND + 5 && this.roadDist(x, z) > 4.5 && this._farFromSites(x, z, 4));
    const bushGeo = new THREE.IcosahedronGeometry(1, 1);
    const bushes = new THREE.InstancedMesh(bushGeo, crownMat, bushPts.length);
    bushPts.forEach((p, i) => {
      const h = this.groundH(p.x, p.z);
      const s = rng.range(0.5, 1.1);
      q.setFromEuler(new THREE.Euler(0, rng.next() * 6.28, 0));
      m4.compose(v3.set(p.x, h + s * 0.45, p.z), q, sc.set(s, s * 0.7, s));
      bushes.setMatrixAt(i, m4);
      bushes.setColorAt(i, col.setHex(rng.pick(greens)));
    });
    bushes.castShadow = true;
    bushes.name = 'bush';
    this.foliage.add(this.scene, bushes, lowCrown);

    // камені
    const rockPts = this._scatterPoints(this.map.mapStyle === 'stone' ? 220 : 70, this.map.mapStyle === 'stone' ? 3.5 : 6, (x, z) =>
      Math.hypot(x, z) < this.layout.BOUND + 8 && this.roadDist(x, z) > 5 && this._farFromSites(x, z, 5));
    const rockGeo = new THREE.IcosahedronGeometry(1, 0);
    const rockMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: trunkMat.gradientMap });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockPts.length);
    const rockCols = [0x9aa3ad, 0x8a929c, 0xa8b0b8];
    rockPts.forEach((p, i) => {
      const h = this.groundH(p.x, p.z);
      const s = rng.range(0.4, 1.6);
      q.setFromEuler(new THREE.Euler(rng.next(), rng.next() * 6.28, rng.next()));
      m4.compose(v3.set(p.x, h + s * 0.3, p.z), q, sc.set(s, s * rng.range(0.6, 0.9), s));
      rocks.setMatrixAt(i, m4);
      rocks.setColorAt(i, col.setHex(rng.pick(rockCols)));
      if (s > 0.9) this._addCollider(p.x, p.z, s * 0.8, h + s, s * 0.8);
    });
    rocks.castShadow = true;
    this.scene.add(rocks);

    // квіти біля села та галявин
    if (!this.biome.flowers) return;
    const flowerPts = this._scatterPoints(260, 1.5, (x, z) => {
      const d = Math.hypot(x, z);
      return d < 130 && this.roadDist(x, z) > 3.5 && this._farFromSites(x, z, 4) && !isForest(x, z);
    });
    const headGeo = new THREE.SphereGeometry(0.09, 8, 6);
    const headMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: trunkMat.gradientMap });
    const flowers = new THREE.InstancedMesh(headGeo, headMat, flowerPts.length);
    const fCols = [0xff5d73, 0xffd23f, 0xff8c42, 0xb086f2, 0xffffff];
    flowerPts.forEach((p, i) => {
      const h = this.groundH(p.x, p.z);
      m4.compose(v3.set(p.x, h + 0.22, p.z), q.identity(), sc.set(1, 1, 1));
      flowers.setMatrixAt(i, m4);
      flowers.setColorAt(i, col.setHex(rng.pick(fCols)));
    });
    flowers.name = 'meadow';
    this.foliage.add(this.scene, flowers, new THREE.OctahedronGeometry(.106), 37);
    const stemGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.22, 4);
    const stems = new THREE.InstancedMesh(stemGeo, toonMat(0x3f8f2f), flowerPts.length);
    flowerPts.forEach((p, i) => {
      const h = this.groundH(p.x, p.z);
      m4.compose(v3.set(p.x, h + 0.11, p.z), q.identity(), sc.set(1, 1, 1));
      stems.setMatrixAt(i, m4);
    });
    this.scene.add(stems);
  }

  _buildMapStyle() {
    if (this.map.mapStyle !== 'lakes') return;
    const lakes = this._scatterPoints(5, 38, (x, z) =>
      Math.hypot(x, z) < this.layout.BOUND - 18 && this.roadDist(x, z) > 12 && this._farFromSites(x, z, 18));
    const water = new THREE.MeshToonMaterial({
      color: this.biome.water || 0x3f9fd4, transparent: true, opacity: 0.82,
      gradientMap: toonMat(0).gradientMap, side: THREE.DoubleSide,
    });
    for (const p of lakes) {
      const r = this.rng.range(6, 10);
      const geo = new THREE.CircleGeometry(r, 28);
      geo.rotateX(-Math.PI / 2);
      this._drapeXZGeometry(geo, p.x, p.z, 0.28);
      const lake = new THREE.Mesh(geo, water);
      lake.position.set(p.x, 0, p.z);
      lake.renderOrder = 1;
      this.scene.add(lake);
      const shore = new THREE.Mesh(new THREE.RingGeometry(r, r + 1.3, 28), toonMat(0xd9c98f));
      shore.rotation.x = -Math.PI / 2;
      this._drapeXZGeometry(shore.geometry, p.x, p.z, 0.08);
      shore.position.set(p.x, 0, p.z);
      this.staticGroup.add(shore);
    }
  }

  // ---------- будинки ----------
  _prismGeo(w, h, d) {
    // двосхилий дах: гребінь уздовж X (фронтони — нормалями назовні!)
    const hw = w / 2, hd = d / 2;
    const verts = [
      // передній схил (z-)
      -hw, 0, -hd, hw, 0, -hd, hw, h, 0,
      -hw, 0, -hd, hw, h, 0, -hw, h, 0,
      // задній схил
      hw, 0, hd, -hw, 0, hd, -hw, h, 0,
      hw, 0, hd, -hw, h, 0, hw, h, 0,
      // фронтон +X (CCW, якщо дивитись з +X)
      hw, 0, hd, hw, 0, -hd, hw, h, 0,
      // фронтон -X (CCW, якщо дивитись з -X)
      -hw, 0, -hd, -hw, 0, hd, -hw, h, 0,
    ];
    // внутрішній бік: ті самі трикутники з оберненим порядком — дах не «просвічується»,
    // коли камера або гравець опиняються під ним
    const inner = [];
    for (let i = 0; i < verts.length; i += 9) {
      inner.push(
        verts[i], verts[i + 1], verts[i + 2],
        verts[i + 6], verts[i + 7], verts[i + 8],
        verts[i + 3], verts[i + 4], verts[i + 5]
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...verts, ...inner], 3));
    geo.computeVertexNormals();
    return geo;
  }

  // стіна з ланцюжка малих колайдерів (з прорізом на двері) — і для куль теж
  _addWallColliders(hx, hz, ry, x1, z1, x2, z2, hTop, doorAt = null, doorW = 1.3) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.max(2, Math.ceil(len / 0.55));
    const cosR = Math.cos(ry), sinR = Math.sin(ry);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const lx = lerp(x1, x2, t);
      const lz = lerp(z1, z2, t);
      // проріз на двері
      if (doorAt !== null && Math.abs(lerp(0, len, t) - doorAt) < doorW / 2) continue;
      const wx = hx + lx * cosR + lz * sinR;
      const wz = hz - lx * sinR + lz * cosR;
      this._addCollider(wx, wz, 0.32, hTop, 0.3);
    }
  }

  // 🧱 Фундамент будинку: на схилі коробка ГЛИБШАЄ вниз, бо будинок ставиться на
  // висоту свого ЦЕНТРУ — і нижній кут інакше висить у повітрі з щілиною під
  // стіною (найпомітніше: Туреччина 48,6 і Іспанія -50,36). Верх лишається на
  // 0.4, вниз плита сягає найнижчої землі під футпринтом.
  _makeFoundation(x, z, ry, w, d, gy) {
    const c = Math.cos(ry), s = Math.sin(ry);
    let low = gy;
    for (const lx of [-w / 2 - 0.2, 0, w / 2 + 0.2]) {
      for (const lz of [-d / 2 - 0.2, 0, d / 2 + 0.2]) {
        const h = this.groundH(x + lx * c + lz * s, z - lx * s + lz * c);
        if (h < low) low = h;
      }
    }
    const drop = gy - low;
    const found = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.5 + drop, d + 0.4), toonMat(0x9aa3ad));
    found.position.y = 0.15 - drop / 2;
    return found;
  }

  _makeEnterableHouse(x, z, ry, opts = {}) {
    if (this.map.moon) return this._makeMoonHabitat(x, z, ry, opts);
    const rng = this.rng;
    const w = opts.w || rng.range(6.2, 7.6);
    const d = opts.d || rng.range(5.2, 6.2);
    const h = opts.tall ? 4.2 : rng.range(2.9, 3.3);
    const wallC = opts.wall || rng.pick(this.biome.housePalette);
    const roofC = opts.roof || rng.pick(this.biome.roofPalette);
    const g = new THREE.Group();
    const gy = this.groundH(x, z);
    // пастельні стіни — всередині затишно, а не кислотно
    const pastel = new THREE.Color(wallC).lerp(new THREE.Color(0xfff8ef), 0.45).getHex();
    const wallM = toonMat(pastel);
    const TH = 0.18; // товщина стін
    const doorW = 1.35;

    // підлога і фундамент
    const found = this._makeFoundation(x, z, ry, w, d, gy);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.1, d - 0.1), toonMat(0xb08d57));
    floor.position.y = 0.45;
    g.add(found, floor);

    // фронтальна стіна з дверним прорізом (фронт -Z), двері трохи збоку
    const doorOff = 0.9; // зсув дверей від центру
    const frontL = (w / 2) + doorOff - doorW / 2;
    const frontR = w - frontL - doorW;
    const wallFL = new THREE.Mesh(new THREE.BoxGeometry(frontL, h, TH), wallM);
    wallFL.position.set(-w / 2 + frontL / 2, 0.4 + h / 2, -d / 2);
    const wallFR = new THREE.Mesh(new THREE.BoxGeometry(frontR, h, TH), wallM);
    wallFR.position.set(w / 2 - frontR / 2, 0.4 + h / 2, -d / 2);
    // перемичка над дверима
    const lintelF = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.2, h - 2.1, TH), wallM);
    lintelF.position.set(-w / 2 + frontL + doorW / 2, 0.4 + 2.1 + (h - 2.1) / 2, -d / 2);
    // задня і бічні стіни
    const wallB = new THREE.Mesh(new THREE.BoxGeometry(w, h, TH), wallM);
    wallB.position.set(0, 0.4 + h / 2, d / 2);
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(TH, h, d), wallM);
    wallL.position.set(-w / 2, 0.4 + h / 2, 0);
    const wallR = new THREE.Mesh(new THREE.BoxGeometry(TH, h, d), wallM);
    wallR.position.set(w / 2, 0.4 + h / 2, 0);
    for (const m of [wallFL, wallFR, lintelF, wallB, wallL, wallR]) m.castShadow = true;
    g.add(wallFL, wallFR, lintelF, wallB, wallL, wallR);

    // стеля і дах
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), toonMat(0xd8cdbb));
    ceil.position.y = 0.4 + h;
    g.add(ceil);
    if(!this.art){
      const roof = new THREE.Mesh(this._prismGeo(w + 0.7, h * 0.5, d + 0.7), toonMat(roofC));
      roof.position.y = 0.46 + h;
      roof.castShadow = true;
      g.add(roof);
      if (this.biome.snow) {
        const capH = h * 0.06;
        const cap = new THREE.Mesh(this._prismGeo(w + 0.8, capH, d + 0.8), toonMat(0xf4f9fc));
        cap.position.y = 0.46 + h + h * 0.5 + 0.04 - capH;
        g.add(cap);
      }

      // відчинені двері (запрошують зайти)
      const door = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.15, 1.95, 0.08), toonMat(0x6b4226));
      door.position.set(-w / 2 + frontL + 0.1, 0.4 + 1.0, -d / 2 - 0.45);
      door.rotation.y = 1.9;
      g.add(door);

      // вікна (передні + бічні)
    }
    const furn = [];
    const variant=this.map.houses.indexOf(opts)%3;
    const plan=this.art?roomPlan(w,d,variant):null;
    const spots=plan?roomSpots(w,d,plan,opts.surprise):null;
    if(plan){
      furnish(this,x,z,ry,w,d,h,plan,variant);
      if(this.quality.lights)this.art.interior(x,gy+h-.242,z);
    }else{
      const frameM = toonMat(0xffffff);
      const glassM = toonMat(0x9fd8ff, 0x4fb8ff, 0.25);
      const addWindow = (wx, wy, wz, rotY) => {
        const wg = new THREE.Group();
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.0, 0.08), frameM);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.82, 0.09), glassM);
        wg.add(frame, glass);
        wg.position.set(wx, wy, wz);
        wg.rotation.y = rotY;
        g.add(wg);
      };
      addWindow(w / 2 - frontR / 2, 0.4 + h * 0.55, -d / 2 - 0.03, 0);
      addWindow(-w / 2 - 0.03, 0.4 + h * 0.55, 0, Math.PI / 2);
      addWindow(w / 2 + 0.03, 0.4 + h * 0.55, 0, Math.PI / 2);

      // лампа під стелею + тепле світло (найдешевший спосіб оживити кімнату)
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), toonMat(0xfff2c2, 0xffd56b, 0.9));
      lamp.position.set(0, 0.4 + h - 0.25, 0);
      g.add(lamp);
      // Реальне точкове світло у кожному будинку — лише на явному «high».
      // distance=9 надворі майже не видно; на 'auto'/'fast' лишається тільки
      // емісивна лампа (без втрат для ока, але без зайвого GPU-pass на телефоні).
      if (this.quality.lights) {
        const pl = new THREE.PointLight(0xffd9a0, 5, 9, 1.4);
        pl.position.set(0, 0.4 + h - 0.4, 0);
        g.add(pl);
      }
      // килимок і картина — затишок
      const rug = new THREE.Mesh(new THREE.CircleGeometry(1.1, 14), toonMat(0xc9605a));
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(0, 0.52, 0.3);
      g.add(rug);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.05), toonMat(0x8a5a32));
      frame.position.set(0.8, 0.4 + h * 0.6, d / 2 - 0.12);
      const art = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.06), toonMat(0x6fc3ff));
      art.position.set(0.8, 0.4 + h * 0.6, d / 2 - 0.13);
      g.add(frame, art);

      // меблі (з колайдерами в локальних координатах)
      const woodM = toonMat(0x8a5a32);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.55, 1.1), toonMat(0xc9605a));
      bed.position.set(-w / 2 + 1.25, 0.72, d / 2 - 0.85);
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.7), toonMat(0xf5f0e0));
      pillow.position.set(-w / 2 + 0.55, 1.05, d / 2 - 0.85);
      furn.push([bed, 1.0], [pillow, 0]);
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.9), woodM);
      table.position.set(w / 2 - 1.4, 1.05, 0.4);
      const tLeg = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 0.12), woodM);
      tLeg.position.set(w / 2 - 1.4, 0.55, 0.4);
      furn.push([table, 0.8], [tLeg, 0]);
      const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.6), woodM);
      wardrobe.position.set(w / 2 - 0.8, 0.4 + 1.05, -d / 2 + 0.55);
      furn.push([wardrobe, 0.7]);
      const stove = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 0.9), toonMat(0xe8e2d0));
      stove.position.set(-w / 2 + 0.75, 0.4 + 0.7, -d / 2 + 0.75);
      furn.push([stove, 0.7]);
      for (const [m] of furn) {
        m.castShadow = false;
        g.add(m);
      }

    }
    g.position.set(x, gy, z);
    g.rotation.y = ry;
    this.staticGroup.add(g);
    const roofFloor=house(this,x,z,ry,w,d,h,roofC,true,variant);
    const floorTop = gy + 0.51;
    this.floors.push({ x, z, ry, w: w + 0.5, d: d + 0.5, top: floorTop });
    // дах — теж поверхня зі схилом: ходиться як по справжньому даху
    this.floors.push(roofFloor || { x, z, ry, w: w + 0.7, d: d + 0.7, top: gy + 0.46 + h, slope:h*.5 });

    // колайдери стін (повертаємо локальні координати на ry)
    const top = gy + h + (this.art ? .302 : .5);
    this._addWallColliders(x, z, ry, -w / 2, -d / 2, w / 2, -d / 2, top, frontL + doorW / 2, doorW + 0.5);
    this._addWallColliders(x, z, ry, -w / 2, d / 2, w / 2, d / 2, top);
    this._addWallColliders(x, z, ry, -w / 2, -d / 2, -w / 2, d / 2, top);
    this._addWallColliders(x, z, ry, w / 2, -d / 2, w / 2, d / 2, top);
    // меблі-колайдери
    const cosR = Math.cos(ry), sinR = Math.sin(ry);
    this.entrances.push({
      x: x + doorOff * cosR - d / 2 * sinR, z: z - doorOff * sinR - d / 2 * cosR,
      c: cosR, s: sinR, depth: d, half: w / 2, offset: doorOff, top,
    });
    if(plan)for(const p of plan){
      this.colliders.push({x:x+p.x*cosR+p.z*sinR,z:z-p.x*sinR+p.z*cosR,r:p.r,top:gy+p.top});
    }
    else for (const [m, r] of furn) {
      if (r <= 0) continue;
      const wx = x + m.position.x * cosR + m.position.z * sinR;
      const wz = z - m.position.x * sinR + m.position.z * cosR;
      this.colliders.push({ x: wx, z: wz, r });
    }

    // лут усередині (на підлозі)
    const lootTypes = ['ammo', 'medkit', 'grenade'];
    const lootN = opts.surprise ? 3 : 2;
    for (let i = 0; i < lootN; i++) {
      let lx = rng.range(-w / 2 + 1.4, w / 2 - 1.4);
      let lz = rng.range(-d / 2 + 1.6, d / 2 - 1.6);
      if(spots)({x:lx,z:lz}=spots.take(lx,lz));
      this.lootSpots.push({
        x: x + lx * cosR + lz * sinR,
        z: z - lx * sinR + lz * cosR,
        y: floorTop,
        type: i === 0 && opts.surprise ? 'coins' : rng.pick(lootTypes),
      });
    }
    // зомбі-сюрприз за меблями
    if (opts.surprise) {
      const guest=spots?.guest||{x:w/2-1.6,z:.8};
      const sx = x + guest.x*cosR + guest.z*sinR;
      const sz = z - guest.x*sinR + guest.z*cosR;
      this.surpriseSpots.push({ x: sx, z: sz });
    }
    return g;
  }

  _makeMoonHabitat(x, z, ry, opts = {}) {
    const w = opts.tall ? 8.4 : 7.2, d = opts.tall ? 6.8 : 6.0, h = opts.tall ? 4.6 : 3.8;
    const gy = this.groundH(x, z);
    const g = new THREE.Group();
    const shell = toonMat(this.rng.pick([0xe56b5d, 0x4fa8d8, 0xe2b84f, 0x69b978]), 0x30475b, 0.18);
    const trim = toonMat(0xd8e2ec);
    const dark = toonMat(0x263544);
    const glass = toonMat(0x67d5ff, 0x1b83ad, 0.65);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.62, w * 0.68, 0.45, 12), dark);
    floor.position.y = 0.22;
    const wallT = 0.22, doorW = 1.8;
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, wallT), shell);
    back.position.set(0, 0.45 + h / 2, d / 2);
    const left = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, d), shell);
    left.position.set(-w / 2, 0.45 + h / 2, 0);
    const right = left.clone(); right.position.x = w / 2;
    const frontW = (w - doorW) / 2;
    const frontL = new THREE.Mesh(new THREE.BoxGeometry(frontW, h, wallT), shell);
    frontL.position.set(-(doorW + frontW) / 2, 0.45 + h / 2, -d / 2);
    const frontR = frontL.clone(); frontR.position.x *= -1;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW, h - 2.5, wallT), shell);
    lintel.position.set(0, 0.45 + 2.5 + (h - 2.5) / 2, -d / 2);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.58, w * 0.68, 0.7, 12), trim);
    roof.position.y = h + 0.8;
    g.add(floor, back, left, right, frontL, frontR, lintel, roof);
    // Герметичний шлюз і кольорові ілюмінатори замість земних дверей/вікон.
    const airlock = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.0, 12), dark);
    airlock.rotation.x = Math.PI / 2;
    airlock.position.set(0, 1.75, -d / 2 - 0.45);
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.08, 12), glass);
    hatch.rotation.x = Math.PI / 2;
    hatch.position.set(1.45, 1.75, -d / 2 - 0.75);
    hatch.rotation.y = 1.25;
    g.add(airlock, hatch);
    for (const side of [-1, 1]) {
      const port = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.08, 12), glass);
      port.rotation.z = Math.PI / 2;
      port.position.set(side * (w / 2 + 0.05), 2.35, 0);
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 2.5, 10), trim);
      tank.position.set(side * (w / 2 + 0.55), 1.55, d * 0.25);
      g.add(port, tank);
    }
    const panel = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.12, 1.8), toonMat(0x24558a, 0x123a64, 0.3));
    panel.position.set(0, h + 1.25, 0.3);
    panel.rotation.x = -0.15;
    g.add(panel);
    g.position.set(x, gy, z); g.rotation.y = ry;
    g.userData.kind = 'moon-habitat';
    g.userData.shellColor = shell.color.getHex();
    (this.moonHabitats ||= []).push(g);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.staticGroup.add(g);
    this.floors.push({ x, z, ry, w: w + 0.4, d: d + 0.4, top: gy + h + 0.45 });
    const top = gy + h + 1;
    this._addWallColliders(x, z, ry, -w / 2, -d / 2, w / 2, -d / 2, top, w / 2, doorW + 0.5);
    this._addWallColliders(x, z, ry, -w / 2, d / 2, w / 2, d / 2, top);
    this._addWallColliders(x, z, ry, -w / 2, -d / 2, -w / 2, d / 2, top);
    this._addWallColliders(x, z, ry, w / 2, -d / 2, w / 2, d / 2, top);
    this.floors.push({ x, z, ry, w: w - 0.2, d: d - 0.2, top: gy + 0.48 });
    this.lootSpots.push({ x: x + 1, z, y: gy + 0.55, type: opts.surprise ? 'coins' : 'ammo' });
    if (opts.surprise) this.surpriseSpots.push({ x: x - 1, z });
    return g;
  }

  _makeHouse(x, z, ry, opts = {}) {
    if (opts.enterable) return this._makeEnterableHouse(x, z, ry, opts);
    const rng = this.rng;
    const w = opts.w || rng.range(5.5, 7.5);
    const d = opts.d || rng.range(4.6, 6);
    const h = opts.h || (opts.tall ? 4.2 : rng.range(2.7, 3.2));
    const wallC = opts.wall || rng.pick(this.biome.housePalette);
    const roofC = opts.roof || rng.pick(this.biome.roofPalette);
    const g = new THREE.Group();
    const gy = this.groundH(x, z);

    const found = this._makeFoundation(x, z, ry, w, d, gy);
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toonMat(wallC));
    walls.position.y = 0.4 + h / 2;
    walls.castShadow = true;
    g.add(found, walls);
    if(!this.art){
      const roof = new THREE.Mesh(this._prismGeo(w + 0.7, h * 0.55, d + 0.7), toonMat(roofC));
      roof.position.y = 0.4 + h;
      roof.castShadow = true;
      g.add(roof);
      if (this.biome.snow) {
        // снігова шапка на даху
        const capH = h * 0.06;
        const cap = new THREE.Mesh(this._prismGeo(w + 0.8, capH, d + 0.8), toonMat(0xf4f9fc));
        cap.position.y = 0.4 + h + h * 0.55 + 0.04 - capH;
        g.add(cap);
      }

      // димар
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.5), toonMat(0xb0654a));
      chim.position.set(w * 0.25, 0.4 + h + h * 0.35, d * 0.18);
      chim.castShadow = true;
      g.add(chim);

      // двері (фронт -Z)
      const doorM = toonMat(0x6b4226);
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.7, 0.1), doorM);
      door.position.set(0, 0.4 + 0.85, -d / 2 - 0.03);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 0.14), toonMat(0xffffff));
      lintel.position.set(0, 0.4 + 1.78, -d / 2 - 0.03);
      g.add(door, lintel);

      // вікна
      const frameM = toonMat(0xffffff);
      const glassM = toonMat(0x9fd8ff, 0x4fb8ff, 0.25);
      const addWindow = (wx, wy, wz, rotY) => {
        const wg = new THREE.Group();
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.0, 0.08), frameM);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.82, 0.09), glassM);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.82, 0.1), frameM);
        const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.1), frameM);
        wg.add(frame, glass, bar, bar2);
        wg.position.set(wx, wy, wz);
        wg.rotation.y = rotY;
        g.add(wg);
      };
      addWindow(-w * 0.28, 0.4 + h * 0.55, -d / 2 - 0.03, 0);
      addWindow(w * 0.28, 0.4 + h * 0.55, -d / 2 - 0.03, 0);
      addWindow(-w / 2 - 0.03, 0.4 + h * 0.55, 0, Math.PI / 2);
      addWindow(w / 2 + 0.03, 0.4 + h * 0.55, 0, Math.PI / 2);

      // фахверкові балки (німецький стиль)
    }
    if (this.biome.timber && !this.art) {
      const beamM = toonMat(0x4a3a2c);
      for (const bz of [-d / 2 - 0.05, d / 2 + 0.05]) {
        for (const bx of [-w / 2 + 0.15, 0, w / 2 - 0.15]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, 0.1), beamM);
          post.position.set(bx, 0.4 + h / 2, bz);
          g.add(post);
        }
        const beamTop = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.1), beamM);
        beamTop.position.set(0, 0.4 + h - 0.1, bz);
        const beamMid = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 0.1), beamM);
        beamMid.position.set(0, 0.4 + h * 0.32, bz);
        const diag = new THREE.Mesh(new THREE.BoxGeometry(w * 0.4, 0.13, 0.1), beamM);
        diag.position.set(-w / 4, 0.4 + h * 0.16, bz);
        diag.rotation.z = 0.45;
        const diag2 = diag.clone();
        diag2.position.x = w / 4;
        diag2.rotation.z = -0.45;
        g.add(beamTop, beamMid, diag, diag2);
      }
    }

    g.position.set(x, gy, z);
    g.rotation.y = ry;
    this.staticGroup.add(g);

    if(this.art)this.floors.push(house(this,x,z,ry,w,d,h,roofC,false,this.map.houses.indexOf(opts)%3));
    // колайдери — ланцюжок кіл уздовж довшої осі з урахуванням повороту
    const long = Math.max(w, d), short = Math.min(w, d);
    const n = Math.max(1, Math.round(long / short));
    const axisAlongX = w >= d;
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : (i / (n - 1) - 0.5) * (long - short);
      const lx = axisAlongX ? t : 0;
      const lz = axisAlongX ? 0 : t;
      const cx = x + lx * Math.cos(ry) + lz * Math.sin(ry);
      const cz = z - lx * Math.sin(ry) + lz * Math.cos(ry);
      this._addCollider(cx, cz, short / 2 + 0.25, gy + h + (this.art ? .264 : .5), short / 2 + 0.2);
    }
    return g;
  }

  _buildVillage() {
    for (const h of this.map.houses) {
      if (h.skipAuto) continue;
      this._makeHouse(h.x, h.z, h.ry, h);
    }
    const extras = this.map.villageExtras || [];
    if (extras.includes('well')) this._buildWell();
    if (extras.includes('lamps')) this._buildLamps();
    if (extras.includes('fences')) this._buildFences();
    this._buildHay();
    for (const s of this.map.signs || []) {
      const sign=this.map.art==='SWE'?t('ФІОРД СЯЙВА'):this.map.art==='ESP'?t('ПЛОЩА СОЛЬ'):this.biome.signText;
      this._makeSign(s.x, s.z, sign, s.ry || 0);
    }
  }

  _buildWell() {
    // криниця в центрі села
    const wx = 4, wz = 6;
    const wy = this.groundH(wx, wz);
    const wellG = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.8, 12), toonMat(0x9aa3ad));
    ring.position.y = 0.4;
    ring.castShadow = true;
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.82, 12), toonMat(0x2a3a4a));
    inner.position.y = 0.42;
    const postM = toonMat(0x7a5230);
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.6, 0.14), postM);
      post.position.set(sx * 0.85, 1.2, 0);
      wellG.add(post);
    }
    const wellRoof = new THREE.Mesh(this._prismGeo(2.4, 0.7, 1.6), toonMat(0xc0563b));
    wellRoof.position.y = 2.0;
    wellRoof.castShadow = true;
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.25, 8), toonMat(0x6b4226));
    bucket.position.y = 1.1;
    wellG.add(ring, inner, wellRoof, bucket);
    wellG.position.set(wx, wy, wz);
    this.staticGroup.add(wellG);
    this._addCollider(wx, wz, 1.15, wy + 1.2, 1.0);
  }

  _buildLamps() {
    // ліхтарі вздовж південної дороги
    const lampM = toonMat(0x37404f);
    // клон спільного toon-матеріалу: setNight мутує emissiveIntensity ЩОКАДРУ —
    // на спільному кеші це протекло б у наступний рівень і в усі пропси з тим колір-ключем.
    // userData скидаємо, щоб endLevel диспозив цей per-level клон (інакше .shared лишив би його жити).
    const lampHeadM = toonMat(0xffd97a, 0xffc233, this.biome.lampGlow).clone();
    lampHeadM.userData = {};
    this.lampHeadM = lampHeadM; // вночі розгоряється (setNight)
    const points=this.art?streetLights(this):[[10,130],[2,90],[10,50],[-4,24],[12,14],[-8,-2]];
    this.streetLights=points;
    if(!points.length){lampHeadM.dispose();this.lampHeadM=null;return}
    const heads=new THREE.InstancedMesh(new THREE.CylinderGeometry(.194,.264,.51,6),lampHeadM,points.length);
    heads.name='streetlamps';
    if(this.art?.id==='EGY')desertLanterns(this,points);
    const matrix=new THREE.Matrix4();
    const poleGeo=new THREE.CylinderGeometry(.069,.129,3.669,8);
    const hoodGeo=new THREE.CylinderGeometry(.037,.416,.259,6);
    const footGeo=new THREE.CylinderGeometry(.168,.247,.689,7);
    for(const [i,[lx,lz]] of points.entries()){
      const ly=this.groundH(lx,lz);
      if(this.art?.id!=='EGY')for(const [geo,y] of [[poleGeo,1.437],[hoodGeo,3.871],[footGeo,.241]]){
        const part=new THREE.Mesh(geo,lampM);
        part.position.set(lx,ly+y,lz);
        this.staticGroup.add(part);
      }
      heads.setMatrixAt(i,matrix.makeTranslation(lx,ly+3.49,lz));
      this._addCollider(lx,lz,.25,ly+3.726,.15);
    }
    this.scene.add(heads);
  }

  _buildFences() {
    // парканчики навколо двох дворів
    const fenceM = toonMat(0xe8e2d0);
    const addFenceRun = (x1, z1, x2, z2) => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const n = Math.floor(len / 0.55);
      const heights = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const fx = lerp(x1, x2, t), fz = lerp(z1, z2, t);
        const fy = this.groundH(fx, fz);
        heights.push([fx, fz, fy]);
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.75, 0.04), fenceM);
        p.position.set(fx, fy + 0.37, fz);
        p.rotation.y = Math.atan2(z2 - z1, x2 - x1);
        this.staticGroup.add(p);
      }
      // поперечина сегментами між сусідніми стовпчиками — повторює терен, не косить
      const ry = Math.atan2(z2 - z1, x2 - x1);
      for (let i = 0; i < n; i++) {
        const [ax, az, ah] = heights[i];
        const [bx, bz, bh] = heights[i + 1];
        const segLen = Math.hypot(bx - ax, bz - az, bh - ah);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.06, 0.07, 0.05), fenceM);
        rail.position.set((ax + bx) / 2, (ah + bh) / 2 + 0.55, (az + bz) / 2);
        rail.rotation.y = -ry;
        rail.rotation.z = Math.atan2(bh - ah, Math.hypot(bx - ax, bz - az));
        this.staticGroup.add(rail);
      }
    };
    if(this.art){
      for(const home of this.map.houses.filter(h=>h.enterable).slice(0,5)){
        const c=Math.cos(home.ry),s=Math.sin(home.ry);
        const point=(u,v)=>[home.x+c*u+s*v,home.z-s*u+c*v];
        for(const [x,z,u,v] of [[-5.3,-4,-5.3,4],[-5.3,4,5.3,4],[5.3,4,5.3,-4]]){
          const a=point(x,z),b=point(u,v);
          let ok=true;
          for(let i=0;i<=10;i++){
            const px=lerp(a[0],b[0],i/10),pz=lerp(a[1],b[1],i/10);
            if(this.roadDist(px,pz)<3.35||this.inWater(px,pz)||this.map.houses.some(h=>h!==home&&Math.hypot(h.x-px,h.z-pz)<5.2)){
              ok=false;break;
            }
          }
          if(ok)addFenceRun(...a,...b);
        }
      }
    }else{
      addFenceRun(12,35,12,45);addFenceRun(12,45,25,45);addFenceRun(25,45,25,35);
      addFenceRun(-20,25,-20,36);addFenceRun(-20,36,-9,36);
    }
  }

  _buildHay() {
    // сіно на схід від села
    const hayM = toonMat(0xe2c044);
    for (let i = 0; i < (this.biome.hay ? 7 : 0); i++) {
      const hx = this.rng.range(55, 95), hz = this.rng.range(-15, 30);
      if (this.roadDist(hx,hz)<5||this.inWater(hx,hz)||this.map.houses.some(h=>Math.hypot(h.x-hx,h.z-hz)<6.1))continue;
      const hy = this.groundH(hx, hz);
      const hay = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.3, 12), hayM);
      hay.rotation.z = Math.PI / 2;
      hay.rotation.y = this.rng.next() * 3;
      hay.position.set(hx, hy + 0.8, hz);
      this.staticGroup.add(hay);
      this._addCollider(hx, hz, 1.0, hy + 1.4, 0.8);
    }
  }

  _makeSign(x, z, text, ry = 0) {
    const y = this.groundH(x, z);
    const g = new THREE.Group();
    const postM = toonMat(0x7a5230);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 8), postM);
    post.position.y = 1.1;
    post.position.z = -0.08;
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#8a5a32';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#5e3c1e'; ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 118);
    ctx.fillStyle = '#ffeebf';
    ctx.font = 'bold 58px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const size=Math.min(58,Math.floor(58*461/Math.max(1,ctx.measureText(text).width)));
    ctx.font='900 '+size+'px Arial, sans-serif';
    ctx.fillText(text,256,68,470);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.64, .70, .1), toonMat(0x603e27));
    board.position.y = 1.9;
    g.add(post, board);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .66), new THREE.MeshBasicMaterial({ map: tex }));
    face.position.set(x + .055 * Math.sin(ry), y + 1.9, z + .055 * Math.cos(ry));
    face.rotation.y = ry;
    this.scene.add(face);
    g.position.set(x, y, z);
    g.rotation.y = ry;
    this.staticGroup.add(g);
    this._addCollider(x, z, 0.25, y + 2, 0.15);
  }

  // 🏛 ринкова площа: бруківка, ратуша з годинником, замерзлий фонтан, лавки
  _lmTownSquare({ x, z, r }) {
    // бруківка з канвас-текстурою
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const c2 = cv.getContext('2d');
    c2.fillStyle = '#8d93a4';
    c2.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 220; i++) {
      const bx = (i * 37) % 256, by = (Math.floor(i / 8) * 34 + (i % 2) * 17) % 256;
      c2.fillStyle = ['#979daf', '#848a9b', '#9aa1b3'][i % 3];
      c2.beginPath();
      c2.roundRect(bx, by, 28, 26, 7);
      c2.fill();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(r / 4, r / 4);
    tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.CircleGeometry(r, 28);
    geo.rotateX(-Math.PI / 2);
    this._drapeXZGeometry(geo, x, z, 0.09);
    const plaza = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ map: tex, gradientMap: toonMat(0).gradientMap, polygonOffset: true, polygonOffsetFactor: -3 }));
    plaza.position.set(x, 0, z);
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    // ратуша з високою вежею-годинником (обличчям до площі, +z)
    const hx = x, hz = z - r - 6;
    const hy = this.groundH(hx, hz);
    const hall = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(12, 7, 7), toonMat(0xd8c8b8));
    body.position.y = 3.5;
    body.castShadow = true;
    const roof = new THREE.Mesh(this._prismGeo(13, 3, 8), toonMat(0x8a4a3a));
    roof.position.y = 7;
    roof.castShadow = true;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(3.6, 18, 3.6), toonMat(0xc9bba8));
    tower.position.y = 9;
    tower.castShadow = true;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.6, 4), toonMat(0x5a6478));
    spire.position.y = 19.8;
    spire.rotation.y = Math.PI / 4;
    // світні вікна (присмерк — вони продають "життя" в місті)
    const winM = new THREE.MeshBasicMaterial({ color: 0xffd97a });
    for (const [wx2, wy2] of [[-3.5, 4.2], [0, 4.2], [3.5, 4.2], [-3.5, 2.2], [3.5, 2.2]]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 0.1), winM);
      win.position.set(wx2, wy2, 3.55);
      hall.add(win);
    }
    const towerWin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 0.1), winM);
    towerWin.position.set(0, 8, 1.85);
    hall.add(towerWin);
    // циферблат
    const ccv = document.createElement('canvas');
    ccv.width = 128; ccv.height = 128;
    const cc = ccv.getContext('2d');
    cc.fillStyle = '#f5efe0';
    cc.beginPath(); cc.arc(64, 64, 60, 0, 6.29); cc.fill();
    cc.strokeStyle = '#3a4252'; cc.lineWidth = 6; cc.stroke();
    cc.lineWidth = 7; cc.beginPath(); cc.moveTo(64, 64); cc.lineTo(64, 22); cc.stroke();
    cc.lineWidth = 9; cc.beginPath(); cc.moveTo(64, 64); cc.lineTo(92, 76); cc.stroke();
    const ctex = new THREE.CanvasTexture(ccv);
    ctex.colorSpace = THREE.SRGBColorSpace;
    const clock = new THREE.Mesh(new THREE.CircleGeometry(1.35, 20), new THREE.MeshBasicMaterial({ map: ctex }));
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.6, 0.2), toonMat(0x6b4226));
    door.position.set(0, 1.3, 3.55);
    hall.add(body, roof, tower, spire, door);
    hall.position.set(hx, hy, hz);
    this.staticGroup.add(hall);
    // циферблат не запікається (текстура) — окремо, обличчям до площі (+z)
    clock.position.set(hx, hy + 15, hz + 1.86);
    this.scene.add(clock);
    this._addCollider(hx - 4, hz, 3.8, hy + 7, 3.6);
    this._addCollider(hx, hz, 3.8, hy + 18, 3.6);
    this._addCollider(hx + 4, hz, 3.8, hy + 7, 3.6);

    // ринкові ятки кільцем навколо фонтана
    const stallCanvas = [0xd84f4f, 0x4a8ad4, 0x57b83e, 0xff8c42, 0x8d6bb8];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.9;
      const sx = x + Math.cos(a) * (r - 7);
      const sz = z + Math.sin(a) * (r - 7);
      const sy = this.groundH(sx, sz);
      const stall = new THREE.Group();
      const postM2 = toonMat(0x6b4a2a);
      for (const [px2, pz2] of [[-1.1, -0.8], [1.1, -0.8], [-1.1, 0.8], [1.1, 0.8]]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), postM2);
        post.position.set(px2, 1.1, pz2);
        stall.add(post);
      }
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 1.5), toonMat(0x8a5a32));
      counter.position.y = 0.5;
      stall.add(counter);
      // смугастий навіс
      const canopy = new THREE.Mesh(this._prismGeo(2.8, 0.7, 2.1), toonMat(stallCanvas[i]));
      canopy.position.y = 2.2;
      const stripe = new THREE.Mesh(this._prismGeo(2.82, 0.4, 1.2), toonMat(0xf5efe0));
      stripe.position.y = 2.24;
      stall.add(canopy, stripe);
      stall.position.set(sx, sy, sz);
      stall.rotation.y = -a + Math.PI / 2;
      this.staticGroup.add(stall);
      this._addCollider(sx, sz, 1.4, sy + 1.2, 1.2);
    }

    // замерзлий фонтан у центрі площі
    const fy = this.groundH(x, z);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.8, 14), toonMat(0x9aa3ad));
    basin.position.set(x, fy + 0.4, z);
    basin.castShadow = true;
    const iceM = toonMat(0xcfe9f5, 0x88ccee, 0.25);
    const iceTop = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.25, 14), iceM);
    iceTop.position.set(x, fy + 0.85, z);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.4, 8), iceM);
    spike.position.set(x, fy + 2.1, z);
    this.staticGroup.add(basin, iceTop, spike);
    this._addCollider(x, z, 2.6, fy + 2, 2.2);

    // лавки
    const benchM = toonMat(0x6b4a2a);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const bx = x + Math.cos(a) * (r - 4);
      const bz = z + Math.sin(a) * (r - 4);
      const by = this.groundH(bx, bz);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.5), benchM);
      seat.position.set(bx, by + 0.55, bz);
      seat.rotation.y = -a;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.5, 0.1), benchM);
      back.position.set(bx - Math.cos(a) * 0.25, by + 0.95, bz - Math.sin(a) * 0.25);
      back.rotation.y = -a;
      this.staticGroup.add(seat, back);
      this._addCollider(bx, bz, 0.8, by + 1, 0.6);
    }
  }

  // ❄️ замерзле озеро (лід — фізика ковзання в player.js)
  _lmFrozenLake({ x, z, r }) {
    const geo = new THREE.CircleGeometry(r, 30);
    geo.rotateX(-Math.PI / 2);
    this._drapeXZGeometry(geo, x, z, 0.1);
    const ice = new THREE.Mesh(geo, new THREE.MeshToonMaterial({
      color: 0x9ccbe8, gradientMap: toonMat(0).gradientMap,
      emissive: 0x3a7fc4, emissiveIntensity: 0.22,
      dithering: true,
    }));
    ice.position.set(x, 0, z);
    this.scene.add(ice);
    // тріщини
    const crackM = new THREE.MeshBasicMaterial({ color: 0x9bc4d8 });
    for (let i = 0; i < 7; i++) {
      const a = this.rng.range(0, 6.28);
      const len = this.rng.range(5, 14);
      const crack = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.16), crackM);
      const cx = x + this.rng.range(-r * 0.6, r * 0.6);
      const cz = z + this.rng.range(-r * 0.6, r * 0.6);
      crack.position.set(cx, this.groundH(cx, cz) + 0.13, cz);
      crack.rotation.y = a;
      this.scene.add(crack);
    }
    // сніговий бортик
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r + 0.8, 1.1, 8, 36), toonMat(0xf4f9fc));
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(x, this.groundH(x, z) - 0.45, z);
    rim.scale.set(1, 1, 0.5);
    this.staticGroup.add(rim);
    // табличка "ОБЕРЕЖНО: СЛИЗЬКО!"
    this._makeSign(x, z + r + 3, t('ОБЕРЕЖНО: СЛИЗЬКО! ⛸'), 0);
  }

  // 🏰 великий замок — окрема сюжетна будівля, не арена боса
  _lmCastleRuin({ x, z, r }) {
    const stoneM = toonMat(0x8d949c);
    const stoneM2 = toonMat(0x767e88);
    const ironM = toonMat(0x303846);
    const woodM = toonMat(0x5f3d28);
    const snow = toonMat(0xe4f6ff), tile = toonMat(0x35557e), gold = toonMat(0xffc457);
    const brick = (w, h, d, cx, cy, cz, mat, group = this.staticGroup) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(cx, cy, cz);
      group.add(mesh);
      return mesh;
    };
    // кутові вежі
    this.castleTowerSpawns = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const tx = x + Math.cos(a) * r;
      const tz = z + Math.sin(a) * r;
      const ty = this.groundH(tx, tz);
      const h = 14;
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.0, h, 12), i % 2 ? stoneM : stoneM2);
      tower.position.set(tx, ty + h / 2, tz);
      tower.castShadow = true;
      this.staticGroup.add(tower);
      this.castleTowerSpawns.push({ x: tx, z: tz, y: ty + h });
      this.floors.push({ x: tx, z: tz, ry: 0, w: 5.4, d: 5.4, top: ty + h });
      for (let b = 0; b < 8; b++) {
        const ba = (b / 8) * Math.PI * 2;
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.2, 0.8), stoneM);
        merlon.position.set(tx + Math.cos(ba) * 3.2, ty + h + 0.6, tz + Math.sin(ba) * 3.2);
        merlon.rotation.y = -ba;
        this.staticGroup.add(merlon);
      }
      this._addCollider(tx, tz, 4.1, ty + h - 0.2, 3.7);
    }
    // високі мури; отвори лишаємо тільки під головну браму (+Z) і підземелля (-X)
    // кратність 4 тримає ворота й підземелля точно на центрах секцій за будь-якого масштабу
    const N = Math.max(24, Math.round((48 * r / 36) / 4) * 4);
    for (let i = 0; i < N; i++) {
      const ang = (i / N) * Math.PI * 2;
      const gateGap = Math.abs(ang - Math.PI / 2) * r;
      const dungeonGap = Math.abs(ang - Math.PI) * r;
      if (gateGap < 7.9 || dungeonGap < 3.6) continue;
      const bx = x + Math.cos(ang) * r;
      const bz = z + Math.sin(ang) * r;
      const by = this.groundH(bx, bz);
      const h = 8.5;
      const block = new THREE.Mesh(new THREE.BoxGeometry(5.0, h, 2.2), this.rng.chance(0.5) ? stoneM : stoneM2);
      block.position.set(bx, by + h / 2, bz);
      block.rotation.y = -ang - Math.PI / 2;
      block.castShadow = true;
      this.staticGroup.add(block);
      brick(5.04, 0.28, 2.45, bx, by + h + 0.12, bz, snow).rotation.y = block.rotation.y;
      brick(5.02, 0.35, 2.3, bx, by + h - 1.1, bz, tile).rotation.y = block.rotation.y;
      const slit = brick(0.42, 1.9, 0.15, bx + Math.cos(ang) * 1.14, by + 5.1,
        bz + Math.sin(ang) * 1.14, ironM);
      slit.rotation.y = block.rotation.y;
      this._addCollider(bx, bz, 2.6, by + h, 2.1);
    }

    // справжня двостулкова брама на дорозі до замку
    const gateZ = z + r;
    const gateY = this.groundH(x, gateZ);
    const windows = new THREE.Group();
    for (const side of [-1, 1]) {
      const px = x + side * 6;
      const py = this.groundH(px, gateZ);
      const col = new THREE.Mesh(new THREE.BoxGeometry(3.0, 10, 3.2), stoneM);
      col.position.set(px, py + 5, gateZ);
      col.castShadow = true;
      this.staticGroup.add(col);
      this._addCollider(px, gateZ, 1.9, py + 10, 1.7);
      // Засніжені вартові вежі з прапорами й двоколірними штандартами.
      for (const h of [0.55, 6.7, 9.5]) brick(3.35, 0.42, 3.5, px, py + h, gateZ, stoneM2);
      brick(3.7, 0.3, 3.8, px, py + 10, gateZ, snow);
      const turret = new THREE.Mesh(new THREE.ConeGeometry(2.7, 4.1, 4), tile);
      turret.rotation.y = Math.PI / 4;
      turret.position.set(px, py + 12.15, gateZ);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2, 6), gold);
      pole.position.set(px, py + 14.8, gateZ);
      this.staticGroup.add(turret, pole);
      brick(1.34, 3.4, 0.09, px, py + 4.6, gateZ + 1.67, toonMat(0xc62d42));
      brick(1.34, 1.45, 0.1, px, py + 5.6, gateZ + 1.69, snow);
      brick(0.48, 0.48, 0.11, px, py + 4.68, gateZ + 1.73, gold).rotation.z = Math.PI / 4;
      brick(0.78, 1.55, 0.1, px, py + 8.15, gateZ + 1.63, ironM);
      brick(0.36, 1.22, 0.1, px, py + 8.15, gateZ + 1.68, gold, windows);
      brick(0.58, 0.07, 0.1, px, py + 8.26, gateZ + 1.72, ironM);
      const flagGeo = new THREE.PlaneGeometry(1.6, 0.9, 6, 2);
      const flag = new THREE.Mesh(flagGeo, new THREE.MeshToonMaterial({
        color: 0xd53549, gradientMap: toonMat(0).gradientMap, side: THREE.DoubleSide,
      }));
      flag.position.set(px + 0.8, py + 15.3, gateZ);
      this.scene.add(flag);
      this.animatedFlags.push(flag);
    }
    this.scene.add(this.bakeWindows(windows));
    const gateGroup = new THREE.Group();
    const doors = [];
    for (const side of [-1, 1]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(4.5, 6.4, 0.45), woodM);
      door.position.set(side * 2.27, 3.2, 0);
      door.castShadow = true;
      gateGroup.add(door);
      doors.push(door);
      for (let j = 0; j < 6; j++) {
        brick(0.71, 6.32, 0.05, side * (0.4 + j * 0.75), 3.2, 0.24,
          toonMat(j % 2 ? 0x955738 : 0x84472d), gateGroup);
      }
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.07, 6, 12), gold);
      handle.position.set(side * 0.62, 2.65, 0.36);
      gateGroup.add(handle);
      for (let yBand = 1.1; yBand < 6.3; yBand += 2.0) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 0.58), ironM);
        band.position.set(side * 2.27, yBand, 0);
        gateGroup.add(band);
      }
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(15, 2.0, 3.4), stoneM2);
    lintel.position.set(0, 7.4, 0);
    gateGroup.add(lintel);
    brick(9.4, 0.35, 3.65, 0, 8.49, 0, snow, gateGroup);
    for (let i = -3; i <= 3; i++) {
      brick(0.84, 0.92, 1.1, i * 1.32, 9.08, 1, stoneM, gateGroup);
      brick(0.94, 0.2, 1.2, i * 1.32, 9.58, 1, snow, gateGroup);
    }
    brick(1.52, 1.52, 0.12, 0, 7.4, 1.79, gold, gateGroup).rotation.z = Math.PI / 4;
    brick(1.16, 1.16, 0.12, 0, 7.4, 1.87, tile, gateGroup).rotation.z = Math.PI / 4;
    bakeGroupMeshes(gateGroup, { castShadow: true, receiveShadow: true });
    gateGroup.position.set(x, gateY, gateZ + 0.15);
    gateGroup.visible = false;
    this.scene.add(gateGroup);
    const gateCollider = { x, z: gateZ, r: 4.8, top: gateY + 6.6 };
    const gateOccluder = { x, z: gateZ, r: 4.6, h: gateY + 6.6 };
    this.castleGate = {
      group: gateGroup, doors, collider: gateCollider, occluder: gateOccluder,
      x, z: gateZ, y: gateY, active: false, destroyed: false,
    };

    // темний вхід у підземелля на західному мурі, закритий видимими ґратами
    const dungeonX = x - r;
    const dungeonSurfaceY = this.groundH(dungeonX, z);
    const dungeonDepth = 6;
    const dungeonY = dungeonSurfaceY - dungeonDepth;
    const dungeonShell = new THREE.Group();
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(6.6, 5.4, 0.35), toonMat(0x171b24));
    mouth.position.set(0, 2.7, 0.8);
    for (const side of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(1.3, 6.2, 2.6), stoneM2);
      jamb.position.set(side * 3.7, 3.1, 0);
      dungeonShell.add(jamb);
    }
    const dungeonLintel = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.4, 2.6), stoneM);
    dungeonLintel.position.set(0, 6.1, 0);
    dungeonShell.add(dungeonLintel);
    dungeonShell.position.set(dungeonX, dungeonSurfaceY, z);
    dungeonShell.rotation.y = Math.PI / 2;
    this.staticGroup.add(dungeonShell);

    const grate = new THREE.Group();
    // Заслінка зникає разом з ґратами. У нерухомому мурі вона лишалася
    // чорною стіною навіть після відкриття проходу.
    grate.add(mouth);
    for (let bx = -3; bx <= 3; bx += 1) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 5.2, 0.2), ironM);
      bar.position.set(bx, 2.6, 1.05);
      grate.add(bar);
    }
    for (const by of [1.0, 3.0, 5.0]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.18, 0.22), ironM);
      bar.position.set(0, by, 1.05);
      grate.add(bar);
    }
    bakeGroupMeshes(grate, { castShadow: true, receiveShadow: true });
    grate.position.set(dungeonX + 0.35, dungeonSurfaceY, z);
    grate.rotation.y = Math.PI / 2;
    grate.visible = false;
    this.scene.add(grate);

    // Прохід 20 + 10 + 20 = рівно 50 метрів. S-подібна форма вміщується
    // навіть у маленькій версії замку й не пробиває протилежний мур.
    const tunnel = new THREE.Group();
    const tunnelStartX = dungeonX + 0.5;
    const tunnelEndX = tunnelStartX + 40;
    const tunnelEndZ = z + 10;
    const floorM = toonMat(0x4b5058);
    const tunnelM = toonMat(0x626973);
    const ceilingM = toonMat(0x3d424a);
    const addBox = (w, h, d, px, py, pz, mat) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set(px, py, pz);
      mesh.receiveShadow = true;
      tunnel.add(mesh);
      return mesh;
    };
    const rampLen = 10;
    const rampSteps = 20;
    const stepRun = rampLen / rampSteps;
    const stepRise = dungeonDepth / (rampSteps - 1);
    const rampAngle = Math.atan2(dungeonDepth, rampLen);
    for (let i = 0; i < rampSteps; i++) {
      const px = tunnelStartX + (i + 0.5) * stepRun;
      const top = dungeonSurfaceY - i * stepRise;
      addBox(stepRun + 0.04, 0.34, 8.2, px, top - 0.17, z, floorM);
      for (const side of [-1, 1]) addBox(stepRun + 0.04, 6, 0.6, px, top + 3, z + side * 4.2, tunnelM);
    }
    const rampCeiling = addBox(Math.hypot(rampLen, dungeonDepth), 0.45, 8.4,
      tunnelStartX + rampLen / 2, dungeonSurfaceY + 5.8 - dungeonDepth / 2, z, ceilingM);
    rampCeiling.rotation.z = -rampAngle;
    for (const [w, d, px, pz] of [
      [10, 8.4, tunnelStartX + 15, z],
      [8.4, 11.32, tunnelStartX + 20, z + 4.34],
      [21.32, 8.4, tunnelStartX + 29.34, tunnelEndZ],
    ]) {
      addBox(w, 0.35, d, px, dungeonY - 0.195, pz, floorM);
      addBox(w, 0.45, d, px, dungeonY + 6.1, pz, ceilingM);
    }
    const undergroundWalls=this.colliders.length, undergroundCover=this.occluders.length;
    const wallSpecs = [
      [20, 0.6, tunnelStartX + 10, z - 4.2],
      [16, 0.6, tunnelStartX + 8, z + 4.2],
      // Біля обох кутів лишається місце для повороту плечей і камери.
      [0.6, 2.88, tunnelStartX + 20, z - 2.76],
      [4.2, 0.6, tunnelStartX + 22.1, z - 1.32],
      [0.6, 5.8, tunnelStartX + 15.8, z + 7.1],
      [0.6, 7.12, tunnelStartX + 24.2, z + 2.24],
      [2.88, 0.6, tunnelStartX + 17.24, tunnelEndZ],
      [0.6, 4.2, tunnelStartX + 18.68, tunnelEndZ + 2.1],
      [16, 0.6, tunnelStartX + 32, tunnelEndZ - 4.2],
      [21.32, 0.6, tunnelStartX + 29.34, tunnelEndZ + 4.2],
    ];
    for (const [w, d, px, pz] of wallSpecs) {
      addBox(w, 6, d, px, dungeonY + 3, pz, tunnelM);
      const alongX = w > d;
      const len = Math.max(w, d);
      for (let off = -len / 2 + 0.9; off < len / 2; off += 1.8) {
        this._addCollider(px + (alongX ? off : 0), pz + (alongX ? 0 : off), 0.55, dungeonY + 5.7, 0.45);
      }
    }
    // Велика фінальна зала 18x18 м після 50-метрового проходу: тут достатньо
    // місця для 16 ворогів, полонених і нормального бою, а не тісної кімнати.
    const chamberSize = 18;
    const chamberX = tunnelEndX + chamberSize / 2;
    addBox(chamberSize, 0.35, chamberSize, chamberX, dungeonY - 0.195, tunnelEndZ, floorM);
    addBox(chamberSize, 0.45, chamberSize, chamberX, dungeonY + 6.1, tunnelEndZ, ceilingM);
    for (const side of [-1, 1]) {
      const wz = tunnelEndZ + side * chamberSize / 2;
      addBox(chamberSize, 6, 0.6, chamberX, dungeonY + 3, wz, tunnelM);
      for (let off = -chamberSize / 2 + 0.9; off < chamberSize / 2; off += 1.8) {
        this._addCollider(chamberX + off, wz, 0.55, dungeonY + 5.7, 0.45);
      }
    }
    const chamberEndX = tunnelEndX + chamberSize;
    addBox(0.6, 6, chamberSize, chamberEndX, dungeonY + 3, tunnelEndZ, tunnelM);
    for (let off = -chamberSize / 2 + 0.9; off < chamberSize / 2; off += 1.8) {
      this._addCollider(chamberEndX, tunnelEndZ + off, 0.55, dungeonY + 5.7, 0.45);
    }
    // Задня стіна з дверним отвором у коридор.
    const sideWallD = (chamberSize - 8.4) / 2;
    for (const side of [-1, 1]) {
      const wz = tunnelEndZ + side * (4.2 + sideWallD / 2);
      addBox(0.6, 6, sideWallD, tunnelEndX, dungeonY + 3, wz, tunnelM);
      this._addCollider(tunnelEndX, wz, sideWallD / 2, dungeonY + 5.7, 0.45);
    }
    for(let i=undergroundWalls;i<this.colliders.length;i++)this.colliders[i].dungeon=true;
    for(let i=undergroundCover;i<this.occluders.length;i++)this.occluders[i].dungeon=true;
    bakeGroupMeshes(tunnel);
    this.scene.add(tunnel);
    tunnel.visible=false;

    const dungeonCollider = { x: dungeonX + 0.5, z, r: 3.3, top: dungeonSurfaceY + 5.5 };
    const floorHeightAt = (px, pz) => {
      if (px >= tunnelStartX && px <= tunnelStartX + 20 && Math.abs(pz - z) <= 4.2) {
        if (px < tunnelStartX + rampLen) {
          const step = Math.min(rampSteps - 1, Math.floor((px - tunnelStartX) / stepRun));
          return dungeonSurfaceY - step * stepRise;
        }
        return dungeonY;
      }
      if (Math.abs(px - (tunnelStartX + 20)) <= 4.2 && pz >= z-1.32 && pz <= tunnelEndZ) return dungeonY;
      if (px >= tunnelStartX + 18.68 && px <= tunnelEndX && Math.abs(pz - tunnelEndZ) <= 4.2) return dungeonY;
      if (px >= tunnelEndX && px <= chamberEndX && Math.abs(pz - tunnelEndZ) <= chamberSize / 2) return dungeonY;
      return null;
    };
    this.castleDungeon = {
      group: grate, entrance: dungeonShell, mouth, tunnel, grate, collider: dungeonCollider,
      x: chamberX, z: tunnelEndZ, y: dungeonY, surfaceY: dungeonSurfaceY,
      depth: dungeonDepth, entranceX: dungeonX, entranceZ: z, tunnelStartX, floorHeightAt,
      enemyMinX: tunnelStartX + rampLen,
      stairCount: rampSteps,
      length: 50,
      chamberSize,
      path: [
        { x: tunnelStartX, z },
        { x: tunnelStartX + 20, z },
        { x: tunnelStartX + 20, z: tunnelEndZ },
        { x: tunnelEndX, z: tunnelEndZ },
      ],
      wizardSpawns: [
        { x: tunnelStartX + 12, z },
        { x: tunnelStartX + 17, z },
        { x: tunnelStartX + 20, z: z + 6 },
        { x: chamberX - 4, z: tunnelEndZ - 4 },
        { x: chamberX + 4, z: tunnelEndZ + 4 },
      ],
      stoneSpawns: [
        { x: tunnelStartX + 11, z: z - 2 }, { x: tunnelStartX + 13, z: z + 2 },
        { x: tunnelStartX + 15, z: z + 1.5 }, { x: tunnelStartX + 17, z: z - 2 },
        { x: tunnelStartX + 19, z: z + 2 }, { x: tunnelStartX + 18, z: z + 5 },
        { x: tunnelStartX + 22, z: z + 8 },
        { x: chamberX - 5, z: tunnelEndZ + 5 }, { x: chamberX, z: tunnelEndZ - 5 },
        { x: chamberX + 5, z: tunnelEndZ + 1 }, { x: chamberX + 2, z: tunnelEndZ + 6 },
      ],
      active: false, open: false,
    };

    if(this.art)castle(this,this.castleDungeon);
    this._makeSign(x + 10, z + r + 6, t('ВЕЛИКИЙ ЗАМОК'), 0);
  }

  activateCastleMission() {
    const gate = this.castleGate;
    const dungeon = this.castleDungeon;
    if (!gate || !dungeon || gate.active) return false;
    gate.active = true;
    dungeon.active = true;
    gate.group.visible = true;
    dungeon.grate.visible = true;
    this.colliders.push(gate.collider, dungeon.collider);
    this.occluders.push(gate.occluder);
    this._buildGrid();
    return true;
  }

  destroyCastleGate() {
    const gate = this.castleGate;
    if (!gate || gate.destroyed) return false;
    gate.destroyed = true;
    gate.group.removeFromParent();
    disposeObject(gate.group);
    const ci = this.colliders.indexOf(gate.collider);
    if (ci >= 0) this.colliders.splice(ci, 1);
    const oi = this.occluders.indexOf(gate.occluder);
    if (oi >= 0) this.occluders.splice(oi, 1);
    this._buildGrid();
    return true;
  }

  openCastleDungeon() {
    const dungeon = this.castleDungeon;
    if (!dungeon || dungeon.open) return false;
    dungeon.open = true;
    if(dungeon.interior)dungeon.interior.disabled=false;
    dungeon.tunnel.visible=true;
    dungeon.mouth.visible = false;
    dungeon.grate.removeFromParent();
    disposeObject(dungeon.grate);
    const i = this.colliders.indexOf(dungeon.collider);
    if (i >= 0) this.colliders.splice(i, 1);
    this._buildGrid();
    return true;
  }

  // 🚂 залізничне депо: рейки, вагони, платформа
  _lmRailDepot({ x, z }) {
    const railM = toonMat(0x4a5160);
    const tieM = toonMat(0x5e4530);
    // рейки повз склад: короткі сегменти повторюють схил, щоб довга балка не висіла у повітрі
    for (const off of [-0.8, 0.8]) {
      for (let sx = -30; sx < 30; sx += 2.5) {
        const ax = x + sx, bx = x + Math.min(30, sx + 2.5);
        const rz = z + 9 + off;
        const ay = this.groundH(ax, rz), by = this.groundH(bx, rz);
        const len = Math.hypot(bx - ax, by - ay);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.15, 0.18), railM);
        rail.position.set((ax + bx) / 2, (ay + by) / 2 + 0.12, rz);
        rail.rotation.z = Math.atan2(by - ay, bx - ax);
        this.staticGroup.add(rail);
      }
    }
    for (let i = 0; i < 28; i++) {
      const tx = x - 29 + i * 2.1;
      const tz = z + 9;
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 2.4), tieM);
      tie.position.set(tx, this.groundH(tx, tz) + 0.06, tz);
      this.staticGroup.add(tie);
    }
    // вагони
    const carCols = [0x9c4a3e, 0x4a6da7, 0x5e7050];
    for (let i = 0; i < 3; i++) {
      const detailed=this.scenery?.name==='railway';
      const cx = x - 4 + (i-1)*(detailed?10.356:12);
      const cz = z + 9;
      const cy = this.groundH(cx, cz);
      if(detailed){
        const loco=i===2;
        this.scenery.place(this.scene,loco?'engine':'coach',cx,cy,cz);
        if(loco){
          this.engineStack={x:cx+2.988,z:cz,y0:cy+4.762};
          this.floors.push(
            {x:cx-3.102,z:cz,w:2.99,d:2.966,ry:0,top:cy+4.059},
            {x:cx+.966,z:cz,w:5.151,d:1.817,ry:0,top:cy+3.46},
            {x:cx+2.988,z:cz,w:1.051,d:1.051,ry:0,top:cy+4.735},
            {x:cx-.568,z:cz,w:.819,d:.819,ry:0,top:cy+4.016});
          for(const [dx,top] of [[-3,3.892],[-.65,3.285],[1.235,3.287],[3.17,3.285]])
            this._addCollider(cx+dx,cz,1.52,cy+top,1.384);
          this._addCollider(cx+2.988,cz,.51,cy+4.552,.47);
          continue;
        }
      }else{
        const car = new THREE.Mesh(new THREE.BoxGeometry(9, 3.0, 2.6), toonMat(carCols[i]));
        car.position.set(cx, cy + 1.9, cz);
        car.castShadow = true;
        const carRoof = new THREE.Mesh(new THREE.BoxGeometry(9.3, 0.25, 2.9), toonMat(0x3a4252));
        carRoof.position.set(cx, cy + 3.5, cz);
        this.staticGroup.add(car, carRoof);
        for (const wx of [-3, 3]) {
          for (const wzz of [-1, 1]) {
            const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.25, 10), toonMat(0x2a3138));
            wheel.rotation.x = Math.PI / 2;
            wheel.position.set(cx + wx, cy + 0.45, cz + wzz * 1.1);
            this.staticGroup.add(wheel);
          }
        }
      }
      // Зазор більший за допуск collide (0,1 м). Інакше у момент
      // приземлення дах виштовхує гравця з вагона назад до колії.
      for (const dx of [-3,0,3]) this._addCollider(cx+dx,cz,1.9,cy+3.46,1.6);
      this.floors.push({ x: cx, z: cz, ry: 0, w: 9, d: 2.6, top: cy + 3.65 });
    }
    // Край платформи починається за задньою стіною складу.
    const ty=this.groundH(x,z+6);
    for(let i=0;i<10;i++){
      const tx=x-11+i*2;
      const tile=new THREE.Mesh(new THREE.BoxGeometry(1.989,.239,2.369),toonMat(i%2?0xa9bbc9:0xbac7cd));
      tile.position.set(tx,ty+.067,z+5.885);
      const stripe=new THREE.Mesh(new THREE.BoxGeometry(1.982,.026,.13),toonMat(0xffbf43));
      stripe.position.set(tx,ty+.193,z+6.795);
      this.staticGroup.add(tile,stripe);
    }
    this.floors.push({x:x-2,z:z+5.885,ry:0,w:20,d:2.37,top:ty+.187});
    // окремий пульт сюжетного рятувального поїзда — не радіовежа
    const px = x + 9, pz = z + 4.2;
    const py = this.groundH(px, pz);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 0.7), toonMat(0x4d5a6e));
    panel.position.set(px, py + 0.7, pz);
    this.staticGroup.add(panel);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.46, 0.06), toonMat(0xff5544, 0xff2211, 0.6));
    screen.position.set(px, py + 0.92, pz - 0.38);
    this.scene.add(screen);
    this.trainStartPoint = { x: px, z: pz - 1.1 };
    this.trainControlScreen = screen;
    this.rescueTrainStarted = false;
  }

  startRescueTrain() {
    if (this.rescueTrainStarted) return false;
    this.rescueTrainStarted = true;
    // Після ремонту паротяг набирає пару. Хмаринки з того самого
    // пакета, що й дим міських коминів, окремого проходу немає.
    if(this.engineStack&&this.smokeMesh){
      for(let j=0;j<6;j++)this.smokePuffs.push({...this.engineStack,t:j*.54,dur:3.24,drift:.733});
      this.smokeMesh.count=this.smokePuffs.length;
    }
    if (this.trainControlScreen) this.trainControlScreen.material = toonMat(0x55ff88, 0x22ff66, 0.8);
    return true;
  }

  // 🎄 ялинки з гірляндами
  _lmGarlands({ spots }) {
    const lightCols = [0xff5d73, 0xffd23f, 0x6dff9c, 0x6fc3ff];
    const garlands = new THREE.Group();
    for (const [gx, gz] of spots) {
      const gy = this.groundH(gx, gz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.2, 7), toonMat(0x7a5230));
      trunk.position.set(gx, gy + 0.6, gz);
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.2, 9), toonMat(0x2c5f48));
      c1.position.set(gx, gy + 2.6, gz);
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.4, 9), toonMat(0x356b52));
      c2.position.set(gx, gy + 4.0, gz);
      this.staticGroup.add(trunk, c1, c2);
      // спіраль вогників
      for (let i = 0; i < 12; i++) {
        const t = i / 12;
        const a = t * Math.PI * 5;
        const rr = 1.6 * (1 - t * 0.75);
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.09, 6, 5),
          toonMat(lightCols[i % 4])
        );
        bulb.position.set(gx + Math.cos(a) * rr, gy + 1.3 + t * 3.6, gz + Math.sin(a) * rr);
        garlands.add(bulb);
      }
      const star = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 5), toonMat(0xffd23f, 0xffaa00, 1.4));
      star.position.set(gx, gy + 5.4, gz);
      garlands.add(star);
      this._addCollider(gx, gz, 0.6, gy + 3, 0.4);
    }
    const bulbs = bakeGroupMeshes(garlands);
    if (bulbs) {
      bulbs.material = new THREE.MeshBasicMaterial({ vertexColors: true });
      this.scene.add(garlands);
    }
  }

  // ---------- приколи: батути, бочки-позиції, секретний лут ----------
  _buildFun() {
    const fun = this.map.fun || {};
    this.roofCaches = this.art ? roofCaches(this,fun.secretLoot||[]) : [];
    // батути
    for (const hint of fun.jumpPads || []) {
      const cache = this.roofCaches[hint.cache];
      const stairs=hint.terrace&&this.pyramids&&pyramidJump(this.pyramids[0],hint);
      const goal=stairs?.target||(hint.ascent&&this.observation?.gallery);
      // Радіус ярусу сталий. Змінюємо місце старту відносно моделі,
      // навіть якщо всю карту зменшено до 500 м.
      const launch = cache && rooftopLaunch(this,hint,cache);
      const base=stairs?.pad||(goal?{x:goal.x,z:goal.z+5.715,power:hint.power}:hint);
      const jp = this.art ? launch || jumpPosition(this,base) : base;
      if (!jp) continue;
      const gy = this.groundH(jp.x, jp.z);
      if(this.art){
        if(goal){
          const rise=Math.max(0,goal.y-gy);
          const time=Math.max(Math.hypot(jp.x-goal.x,jp.z-goal.z)/5.5+.23,Math.sqrt((rise+1.6)/10.5));
          jp.power=Math.max(jp.power,Math.ceil(time*10.5+(rise+1.57)/time));
        }
        const pad=trampoline(this,jp,gy,goal||cache);
        this.jumpPads.push({x:jp.x,z:jp.z,y:gy,power:jp.power||14,cd:0,pad,cache,goal,linked:!!launch});
        continue;
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.22, 8, 18), toonMat(0xff8c42));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(jp.x, gy + 0.22, jp.z);
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.0, 1.0, 0.18, 18),
        new THREE.MeshToonMaterial({ color: 0x6fc3ff, emissive: 0x2288cc, emissiveIntensity: 0.5, gradientMap: toonMat(0).gradientMap })
      );
      pad.position.set(jp.x, gy + 0.16, jp.z);
      this.scene.add(ring, pad);
      this.jumpPads.push({ x: jp.x, z: jp.z, y: gy, power: jp.power || 14, cd: 0, pad });
    }
    // секретний лут на дахах (dy — висота над тереном)
    for (const sl of this.art?this.roofCaches:fun.secretLoot||[]) {
      const y=sl.y??(this.groundH(sl.x,sl.z)+(sl.dy||3.6));
      const next=this.art?this.floorAt(sl.x+.8,sl.z,Infinity):y;
      this.lootSpots.push({ x:sl.x, z:sl.z, y, rooftop:!!this.art, type:'coins' });
      this.lootSpots.push({ x:sl.x+.8, z:sl.z, y:Number.isFinite(next)?next:y, rooftop:!!this.art, type:'grenade' });
    }
  }

  // прибрати колайдер (вибухнула бочка тощо)
  removeCollider(c) {
    const i = this.colliders.indexOf(c);
    if (i >= 0) {
      this.colliders.splice(i, 1);
      this._buildGrid();
    }
  }

  _addDestructible(mesh, type, collider = null, occluder = null) {
    const maxHp = type === 'glass' ? 20 : type === 'door' ? 120 : 180;
    const item = { id: this.destructibles.length, type, hp: maxHp, maxHp, mesh, collider, occluder, destroyed: false };
    if (collider) collider.destructible = item;
    if (occluder) occluder.destructible = item;
    this.destructibles.push(item);
    return item;
  }

  // Найближчий явний руйнівний проп уздовж пострілу.
  hitTestDestructible(origin, dir, maxDist = Infinity) {
    const ray = this._destructibleRay;
    ray.set(origin, dir);
    ray.near = 0;
    ray.far = maxDist;
    let best = null;
    for (const destructible of this.destructibles) {
      if (destructible.destroyed || !destructible.mesh.visible) continue;
      destructible.mesh.updateWorldMatrix(true, true);
      const hits = this._destructibleHits;
      hits.length = 0;
      ray.intersectObject(destructible.mesh, true, hits);
      if (hits[0] && (!best || hits[0].distance < best.distance)) {
        best = { destructible, point: hits[0].point.clone(), distance: hits[0].distance, t: hits[0].distance };
      }
    }
    return best;
  }

  // Повертає true лише коли цей удар знищив об'єкт.
  damageDestructible(target, amount, point = null) {
    const destructible = typeof target === 'number' ? this.destructibles[target] : target?.destructible || target;
    if (!destructible || destructible.destroyed || amount <= 0 || !this.destructibles.includes(destructible)) return false;
    destructible.hp = Math.max(0, destructible.hp - amount);
    return destructible.hp === 0 ? this.removeDestructible(destructible, point || target?.point) : false;
  }

  removeDestructible(target, point = null) {
    const destructible = typeof target === 'number' ? this.destructibles[target] : target?.destructible || target;
    if (!destructible || destructible.destroyed || !this.destructibles.includes(destructible)) return false;
    destructible.destroyed = true;
    destructible.mesh.visible = false;
    const worldPoint = point?.clone?.() || destructible.mesh.getWorldPosition(new THREE.Vector3());
    destructible.mesh.removeFromParent();
    const geometries = new Set();
    destructible.mesh.traverse((child) => { if (child.geometry) geometries.add(child.geometry); });
    for (const geometry of geometries) geometry.dispose();
    const ci = this.colliders.indexOf(destructible.collider);
    if (ci >= 0) this.colliders.splice(ci, 1);
    const oi = this.occluders.indexOf(destructible.occluder);
    if (oi >= 0) this.occluders.splice(oi, 1);
    if (ci >= 0) this._buildGrid();
    this._spawnDestructibleShards(destructible, worldPoint);
    return true;
  }

  _spawnDestructibleShards(destructible, point) {
    const group = new THREE.Group();
    const geometry = new THREE.BoxGeometry(0.16, 0.12, 0.08);
    let material = destructible.mesh.material;
    if (!material) destructible.mesh.traverse((child) => { if (!material && child.material) material = child.material; });
    material ||= toonMat(destructible.type === 'glass' ? 0x9fd8ff : 0x8a5a32);
    const pieces = [];
    for (let i = 0; i < 5; i++) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set((Math.random() - 0.5) * 0.35, Math.random() * 0.35, (Math.random() - 0.5) * 0.35);
      group.add(mesh);
      pieces.push({ mesh, velocity: new THREE.Vector3((Math.random() - 0.5) * 3, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 3) });
    }
    group.position.copy(point);
    this.scene.add(group);
    this.destructibleShards.push({ group, geometry, pieces, ttl: 0.9 });
  }

  // ---------- хлів із людьми (місія 1) ----------
  // Оздоблення запікається в одну статичну геометрію разом із будинками.
  // Візуальні деталі не змінюють генератор карти та колізії проходів.
  _sunnyBarn(g, w, d, h) {
    const z = -d / 2;
    const beam = 0xffe6b2, oak = 0x834326, slate = 0x243346;
    const panel = (x, y, depth, width, height, thickness, color) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(width,height,thickness),toonMat(color));
      m.position.set(x,y,z + depth);
      g.add(m);
      return m;
    };
    for (const dir of [-1,1]) {
      for (let i=0;i<8;i++) {
        const x = dir*(1.71 + i*.363);
        panel(x,1.92,-.022,.343,3.22,.065,[0xe56842,0xc84831,0xd95636][i%3]);
      }
      for (const x of [1.59,4.38]) panel(x*dir,1.86,-.094,.18,3.42,.2,beam);
      panel(dir*3.1,.42,-.082,2.7,.18,.124,oak);
      panel(dir*3.1,1.88,-.096,1.31,1.35,.124,oak);
      panel(dir*3.1,1.88,-.168,1.13,1.17,.06,slate);
      panel(dir*3.1,1.88,-.211,.075,1.18,.06,beam);
      panel(dir*3.1,1.88,-.211,1.15,.075,.06,beam);
      panel(dir*3.1,1.16,-.16,1.58,.11,.39,beam);
      panel(dir*1.94,2.38,-.275,.216,.33,.204,0xffc957);
      for (const y of [2.18,2.58]) panel(dir*1.94,y,-.274,.293,.074,.263,slate);
      panel(dir*1.94,2.70,-.167,.067,.20,.245,slate);
      for (const depth of [0,d/2,d-.18]) panel(dir*(w*.5+.03),h*.51,depth,.16,h,.18,beam);
    }
    panel(0,h-.06,-.155,w+.36,.18,.37,oak);
    panel(0,3.12,-.168,2.35,.31,.169,slate);
    for(const dir of [-1,0,1]) {
      panel(.64*dir,3.12,-.267,.186,.186,.04,0xffca4e).rotation.z = Math.PI*.25;
    }
  }

  _sunnyPillar(block, w, h, i, ang) {
    const pillar = new THREE.Group();
    pillar.position.copy(block.position);
    pillar.rotation.y = -ang - Math.PI / 2; // локальна +Z спрямована до арени
    const put = (y, z, width, height, depth, color) => {
      const stone = new THREE.Mesh(new THREE.BoxGeometry(width,height,depth), toonMat(color));
      stone.position.set(0,y,z);
      pillar.add(stone);
      return stone;
    };
    const top = h*.5;
    put(-top+.28,0,1.64,.52,w+.21,0x535475);
    put(top-.14,0,1.62,.26,w+.28,0xbdb7ac);
    if (i%2 === 0) {
      // Стяги короля повторюють палітру його мантії та корони.
      const rise = 3.25 + .75 * (i%4);
      put(top+rise*.5,0,.117,rise,.117,0x613952);
      put(top+rise,0,.37,.37,.37,0xf3be46).rotation.z = Math.PI/4;
      put(top+rise-.48,0,1.82,.13,.13,0xffcf6a);
      const bottom = top+.12, length = rise-.65;
      put(bottom+length/2,.08,1.36,length,.08,0x6a284f);
      put(bottom+.128,.12,1.39,.21,.091,0xf2bc4d);
      put(bottom+length*.56,.141,.59,.59,.08,0xffc050).rotation.z = Math.PI/4;
      put(bottom+length*.56,.191,.32,.32,.03,0x357284).rotation.z = Math.PI/4;
    }
    this.staticGroup.add(pillar);
  }

  _buildBarn() {
    if (this.map.moon) return this._buildMoonRescueModule();
    const extra=this.art?.id==='SWE'?Math.min(8.019,this.map.bound*.033):0;
    const {x,z:front}=this.layout.rescue;
    const z=front+extra*.5;
    const gy=this.groundH(x,front);
    const g = new THREE.Group(); // динаміка — двері
    const gs = new THREE.Group(); // статика — стіни/дах
    const W = 9, D = 7+extra, H = 3.6;
    const local = this.map.art === 'UKR' ? null : this.art?.style;
    const wallM = toonMat(local?.wall || 0xc0463c);
    const trimM = toonMat(local?.wood || 0xf5efe0);

    // У старому хліві за відчиненими стулками лишалася глуха стіна.
    // Ті самі розміри для фасаду, колайдерів та маршруту до порога.
    const doorWidth = 3;
    const wall = (width, height, depth, cx, cy, cz) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallM);
      mesh.position.set(cx, cy, cz);
      gs.add(mesh);
    };
    for (const side of [-1, 1]) {
      wall(0.2, H, D, side * (W / 2 - 0.1), H / 2, 0);
      wall((W - doorWidth) / 2, H, 0.2, side * (W + doorWidth) / 4, H / 2, -D / 2 + 0.1);
    }
    wall(W, H, 0.2, 0, H / 2, D / 2 - 0.1);
    wall(doorWidth, H - 2.85, 0.2, 0, (H + 2.85) / 2, -D / 2 + 0.1);
    const roof = new THREE.Mesh(this._prismGeo(W + 1, 2.2, D + 1), toonMat(0x8a4b32));
    roof.position.y = H;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(W + 0.15, 0.3, D + 0.15), trimM);
    trim.position.y = 0.15;
    gs.add(trim);
    if (!local) gs.add(roof);
    if (this.art) shelter(this,extra);
    this.floors.push({ x, z, ry: 0, w: W, d: D, top: gy + 0.3 });

    // великі двостулкові двері на -Z
    this.barnDoors = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 1.5, 0, -D / 2 - 0.05);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.6, 0.12), toonMat(local?.accent || 0xa83a30));
      panel.position.set(-side * 0.75, 1.4, 0);
      const cross1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.14), trimM);
      cross1.position.copy(panel.position);
      cross1.rotation.z = 0.7;
      const cross2 = cross1.clone();
      cross2.rotation.z = -0.7;
      pivot.add(panel, cross1, cross2);
      if (local) {
        cross1.rotation.z = cross2.rotation.z = 0;
        cross1.position.y = .53;
        cross2.position.y = 2.32;
        for (let k=0;k<4;k++) {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(.035,2.503,.062),trimM);
          strip.position.set(-side*(.205+.362*k),1.414,-.053);
          pivot.add(strip);
        }
        const knob = new THREE.Mesh(new THREE.SphereGeometry(.094,8,5),toonMat(local.trim));
        knob.position.set(-side*1.315,1.228,-.119);
        pivot.add(knob);
      }
      bakeGroupMeshes(pivot,{castShadow:true,receiveShadow:true});
      g.add(pivot);
      this.barnDoors.push({ pivot, side, open: 0 });
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.25, 0.2), trimM);
    lintel.position.set(0, 2.85, -D / 2 - 0.05);
    gs.add(lintel);
    if (this.map.landmarkParams?.sunflowerField) this._sunnyBarn(gs, W, D, H);

    // віконце на фронтоні
    const loft = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.1), trimM);
    loft.position.set(0, H + 0.8, -D / 2 + 2.4);
    gs.add(loft);

    g.position.set(x, gy, z);
    gs.position.set(x, gy, z);
    this.scene.add(g);
    this.staticGroup.add(gs);
    this.barnGroup = g;
    this.barnDoorCollider = { x, z: z - D / 2, r: 1.6 };
    this.entrances.push({ x, z: z - D / 2, c: 1, s: 0, depth: D, half: W / 2, offset: 0, top: gy + H, barn: true });
    this._addWallColliders(x, z, 0, -W / 2, -D / 2, W / 2, -D / 2, gy + H, W / 2, doorWidth + 0.5);
    this._addWallColliders(x, z, 0, -W / 2, D / 2, W / 2, D / 2, gy + H);
    for (const sx of [-W / 2, W / 2]) this._addWallColliders(x, z, 0, sx, -D / 2, sx, D / 2, gy + H);
    this.colliders.push(this.barnDoorCollider);
    const closed = { ...this.barnDoorCollider, h: gy + 2.8 };
    this.occluders.push(closed);
    this.barnDoorDestructible = this._addDestructible(g, 'door', this.barnDoorCollider, closed);
    // багаття перед хлівом (декор)
    const fireG = new THREE.Group();
    const logM = toonMat(0x6b4226);
    for (let i = 0; i < 4; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 6), logM);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i / 4) * Math.PI;
      log.position.y = 0.1;
      fireG.add(log);
    }
    fireG.position.set(x + 4, this.groundH(x + 4, front - 5), front - 5);
    if (!this.art || ['UKR','POL','TUR'].includes(this.map.art)) this.staticGroup.add(fireG);
  }

  _buildMoonRescueModule() {
    const { x, z } = this.layout.rescue;
    const gy = this.groundH(x, z);
    const g = new THREE.Group();
    const gs = new THREE.Group();
    const shellM = toonMat(0xe9edf2);
    const trimM = toonMat(0x687384);
    const darkM = toonMat(0x252d39);
    const glassM = toonMat(0x4da3d4, 0x1d6188, 0.45);

    // Низький герметичний житловий модуль на опорах, а не земний хлів.
    const cabin = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.25, 9.5, 16), shellM);
    cabin.rotation.z = Math.PI / 2;
    cabin.position.y = 2.65;
    gs.add(cabin);
    for (const sx of [-3.2, 0, 3.2]) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(2.28, 0.1, 7, 16), trimM);
      rib.rotation.y = Math.PI / 2;
      rib.position.set(sx, 2.65, 0);
      gs.add(rib);
    }
    for (const sx of [-3.2, 3.2]) {
      const window = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 14), glassM);
      window.rotation.x = Math.PI / 2;
      window.position.set(sx, 2.85, -2.24);
      gs.add(window);
    }

    // Посадкові ноги й дві сонячні панелі роблять силует схожим на справжній модуль.
    for (const sx of [-3.6, 3.6]) {
      for (const sz of [-1.25, 1.25]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 1.3, 8), trimM);
        leg.position.set(sx, 0.65, sz);
        gs.add(leg);
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.12, 10), darkM);
        foot.position.set(sx, 0.08, sz);
        gs.add(foot);
      }
    }
    for (const sx of [-6.4, 6.4]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.12, 0.16), trimM);
      arm.position.set(sx > 0 ? 5.05 : -5.05, 1.45, 0.8);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 2.0), toonMat(0x244d78, 0x15395e, 0.25));
      panel.position.set(sx, 1.45, 0.8);
      gs.add(arm, panel);
    }

    // Двостулковий шлюз лишає старий надійний API openBarn(), але має місячний вигляд.
    this.barnDoors = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.78, 0, -2.29);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.55, 0.14), shellM);
      panel.position.set(-side * 0.775, 1.7, 0);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.18, 0.04), toonMat(0xd65a4a));
      stripe.position.set(-side * 0.775, 1.7, -0.09);
      pivot.add(panel, stripe);
      g.add(pivot);
      this.barnDoors.push({ pivot, side, open: 0 });
    }
    const hatchFrame = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.14, 8, 4), trimM);
    hatchFrame.scale.y = 0.82;
    hatchFrame.rotation.z = Math.PI / 4;
    hatchFrame.position.set(0, 1.7, -2.38);
    gs.add(hatchFrame);

    g.position.set(x, gy, z);
    gs.position.set(x, gy, z);
    g.userData.kind = 'moon-rescue-module';
    this.scene.add(g);
    this.staticGroup.add(gs);
    this.barnGroup = g;
    this.barnDoorCollider = { x, z: z - 2.3, r: 1.55 };
    this._addCollider(x - 3.7, z, 2.2, gy + 4.9, 2.0);
    this._addCollider(x + 3.7, z, 2.2, gy + 4.9, 2.0);
    this._addCollider(x, z + 1.4, 2.0, gy + 4.9, 1.9);
    this.colliders.push(this.barnDoorCollider);
  }

  openBarn() {
    if (this.barnOpened) return;
    this.barnOpened = true;
    this.barnOpening = true;
    this.art?.toggle('rescue',true);
    const i = this.colliders.indexOf(this.barnDoorCollider);
    if (i >= 0) this.colliders.splice(i, 1);
    const cover = this.occluders.indexOf(this.barnDoorDestructible?.occluder);
    if (cover >= 0) this.occluders.splice(cover, 1);
    this._buildGrid();
  }

  // ---------- радіовежа (місія 2) ----------
  _buildTower() {
    if (this.map.moon) return this._buildMoonOxygenRelay();
    if (this.art && buildStation(this)) return;
    const { x, z } = this.layout.tower;
    const gy = this.groundH(x, z);
    const g = new THREE.Group(); // динаміка: тарілка, вогник, промінь, екран
    const gs = new THREE.Group(); // статика: каркас
    const metalM = toonMat(0xb84a3a);
    const metalM2 = toonMat(0xe8e2d0);
    const H = 15;
    for (const [sx, sz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, H, 8), metalM);
      leg.position.set(sx * 0.55, H / 2, sz * 0.55);
      // нахил ніг всередину
      const tilt = Math.atan2(Math.hypot(sx, sz) * 0.55 * 0.6, H);
      leg.rotation.z = sx > 0 ? tilt : -tilt;
      leg.rotation.x = sz > 0 ? -tilt : tilt;
      leg.position.x = sx * (0.55 + 0.3);
      leg.position.z = sz * (0.55 + 0.3);
      gs.add(leg);
      this._addCollider(x + sx * 0.85, z + sz * 0.85, 0.22, gy + H * 0.7, 0.15);
    }
    for (let lvl = 1; lvl <= 3; lvl++) {
      const yy = (H / 4) * lvl;
      const w = lerp(3.4, 1.6, lvl / 3.5);
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 0.12), metalM2);
      b1.position.set(0, yy, -w / 2);
      const b2 = b1.clone(); b2.position.z = w / 2;
      const b3 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, w), metalM2);
      b3.position.set(-w / 2, yy, 0);
      const b4 = b3.clone(); b4.position.x = w / 2;
      gs.add(b1, b2, b3, b4);
    }
    const platform = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.25, 2.2), metalM2);
    platform.position.y = H;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4, 8), metalM);
    mast.position.y = H + 2;
    gs.add(platform, mast);
    // тарілка (зламана — звисає)
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.0, 14, 10, 0, Math.PI), toonMat(0xd8dde4));
    dish.position.y = H + 1.2;
    dish.rotation.x = Math.PI / 2 + 1.2; // звисає вниз — зламана
    dish.castShadow = true;
    g.add(dish);
    this.towerDish = dish;
    // вогник
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8),
      new THREE.MeshToonMaterial({ color: 0xff5544, gradientMap: toonMat(0).gradientMap, emissive: 0xff2211, emissiveIntensity: 1 }));
    light.position.y = H + 4.1;
    g.add(light);
    this.towerLight = light;
    this.towerFixed = false;
    // сигнальний промінь (з'являється після ремонту)
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.25, 60, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x66ffcc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    beam.position.y = H + 30;
    g.add(beam);
    this.towerBeam = beam;
    // щиток керування біля ноги — точка ремонту
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.1, 0.3), toonMat(0x4d5a6e));
    panel.position.set(2.6, 0.55, 0.4);
    gs.add(panel);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 0.05), toonMat(0xff5544, 0xff2211, 0.6));
    screen.position.set(2.6, 0.75, 0.23);
    g.add(screen);
    this.towerScreen = screen;
    this._addCollider(x + 2.6, z + 0.4, 0.5, gy + 1.2, 0.4);

    g.position.set(x, gy, z);
    gs.position.set(x, gy, z);
    this.scene.add(g);
    this.staticGroup.add(gs);
    this.towerGroup = g;
    this.repairPoint = { x: x + 2.6, z: z + 1.3 };
  }

  _buildMoonOxygenRelay() {
    const { x, z } = this.layout.tower;
    const gy = this.groundH(x, z);
    const g = new THREE.Group();
    const gs = new THREE.Group();
    const shellM = toonMat(0xdfe5ec);
    const metalM = toonMat(0x667282);
    const pipeM = toonMat(0x58a6c7);
    const darkM = toonMat(0x2d3541);

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 0.35, 12), darkM);
    pad.position.y = 0.18;
    gs.add(pad);
    this.oxygenIndicators = [];
    for (const sx of [-2.1, 0, 2.1]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 3.4, 14), shellM);
      tank.position.set(sx, 2.05, 0.5);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.81, 14, 8), shellM);
      cap.scale.y = 0.52;
      cap.position.set(sx, 3.72, 0.5);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.09, 6, 14), pipeM);
      band.rotation.x = Math.PI / 2;
      band.position.set(sx, 2.35, 0.5);
      gs.add(tank, cap, band);
      this._addCollider(x + sx, z + 0.5, 0.85, gy + 4.2, 0.8);

      const indicator = new THREE.Mesh(new THREE.SphereGeometry(0.13, 9, 7),
        new THREE.MeshToonMaterial({ color: 0xff5544, gradientMap: toonMat(0).gradientMap, emissive: 0xff2211, emissiveIntensity: 0.8 }));
      indicator.position.set(sx, 3.08, -0.33);
      g.add(indicator);
      this.oxygenIndicators.push(indicator);
    }
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.3, 10), pipeM);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 0.85, 0.5);
    gs.add(pipe);

    // Низький пульт і вентиль — точка взаємодії замість ноги радіовежі.
    const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 0.8), metalM);
    consoleBox.position.set(0, 0.83, -2.5);
    consoleBox.rotation.x = -0.12;
    gs.add(consoleBox);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.06), toonMat(0xff5544, 0xff2211, 0.65));
    screen.position.set(0, 1.05, -2.94);
    g.add(screen);
    this.towerScreen = screen;
    const valve = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.06, 7, 12), pipeM);
    valve.position.set(0, 0.5, -2.95);
    g.add(valve);
    this.towerDish = valve;
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8),
      new THREE.MeshToonMaterial({ color: 0xff5544, gradientMap: toonMat(0).gradientMap, emissive: 0xff2211, emissiveIntensity: 1 }));
    light.position.set(0, 1.65, -2.55);
    g.add(light);
    this.towerLight = light;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.5, 8, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x73dcff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    beam.position.set(0, 4.3, -2.5);
    g.add(beam);
    this.towerBeam = beam;

    g.position.set(x, gy, z);
    gs.position.set(x, gy, z);
    g.userData.kind = 'moon-oxygen-relay';
    this.scene.add(g);
    this.staticGroup.add(gs);
    this.towerGroup = g;
    this.towerFixed = false;
    this.moonOxygenRelay = true;
    this.oxygenRelayHeight = 4.2;
    this.repairPoint = { x, z: z - 3.2 };
    this._addCollider(x, z - 2.5, 0.9, gy + 1.7, 0.75);
  }

  setTowerFixed() {
    if (this.towerFixed) return;
    this.towerFixed = true;
    if (this.art?.sites.has('tower')) {
      this.art.toggle('tower', true);
      this.art.toggle('fountain', true);
      this.art.toggle('wall', true);
      if(this.ridge)for(const t of this.ridge.towers)t.setActive(true);
      return;
    }
    if (this.moonOxygenRelay) {
      this.towerDish.rotation.z = Math.PI / 2;
      for (const indicator of this.oxygenIndicators) {
        indicator.material = new THREE.MeshToonMaterial({
          color: 0x55ff88, gradientMap: toonMat(0).gradientMap, emissive: 0x22ff66, emissiveIntensity: 1.2,
        });
      }
      this.towerLight.material = new THREE.MeshToonMaterial({
        color: 0x55ff88, gradientMap: toonMat(0).gradientMap, emissive: 0x22ff66, emissiveIntensity: 1.2,
      });
      this.towerScreen.material = toonMat(0x55ff88, 0x22ff66, 0.8);
      this.towerBeam.material.opacity = 0.22;
      return;
    }
    this.towerDish.rotation.x = Math.PI / 2 - 0.5; // дивиться вгору
    this.towerLight.material = new THREE.MeshToonMaterial({
      color: 0x55ff88, gradientMap: toonMat(0).gradientMap, emissive: 0x22ff66, emissiveIntensity: 1.2,
    });
    this.towerScreen.material = toonMat(0x55ff88, 0x22ff66, 0.8);
    this.towerBeam.material.opacity = 0.35;
  }

  // ---------- склад зброї (місія 3) ----------
  _buildWarehouse() {
    if (this.map.moon) return this._buildMoonLaunchStation();
    const { x, z } = this.layout.warehouse;
    const gy = this.groundH(x, z);
    const W = 16, D = 9, H = 5;
    if (this.art) {
      store(this);
    } else {
      const g = new THREE.Group();
      const wallM = toonMat(0x7d8aa0);
      const walls = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), wallM);
      walls.position.y = H / 2;
      walls.castShadow = true;
      // ребра "гофри"
      const ribM = toonMat(0x6b7a92);
      for (let i = -3; i <= 3; i++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.3, H, 0.15), ribM);
        rib.position.set(i * 2.2, H / 2, -D / 2 - 0.05);
        g.add(rib);
      }
      const roof = new THREE.Mesh(this._prismGeo(W + 0.8, 1.6, D + 0.8), toonMat(0x55617a));
      roof.position.y = H;
      roof.castShadow = true;
      // великі ворота зі смугами
      const gate = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.6, 0.2), toonMat(0x55617a));
      gate.position.set(0, 1.8, -D / 2 - 0.08);
      const stripeM = toonMat(0xffd23f);
      for (let i = 0; i < 3; i++) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.6, 0.22), stripeM);
        st.position.set(-1.5 + i * 1.5, 1.8, -D / 2 - 0.09);
        st.rotation.z = 0;
        g.add(st);
      }
      g.add(walls, roof, gate);
      g.position.set(x, gy, z);
      this.staticGroup.add(g);
      // колайдери складу
      this._addCollider(x - 5, z, 4.7, gy + H, 4.7);
      this._addCollider(x, z, 4.7, gy + H, 4.7);
      this._addCollider(x + 5, z, 4.7, gy + H, 4.7);
    }
    // дах ангара — посадковий майданчик для батута (зі схилом)
    if (!this.art) this.floors.push({ x, z, ry: 0, w: W + 0.8, d: D + 0.8, top: gy + H, slope: 1.6 });

    // ящики навколо
    const crateM = toonMat(0xb08d57);
    const crateM2 = toonMat(0x8f6f42);
    const cratePos = [
      [x - 9, z - 7, 1.2], [x - 9, z - 7, 0, 1.2], [x - 7.8, z - 6.4, 1.1],
      [x + 8, z - 6, 1.3], [x + 9.4, z - 6.5, 1.0], [x + 8.6, z - 6, 0, 1.1],
      [x - 4, z - 8.5, 1.15], [x + 3, z - 9, 1.25],
    ];
    let barricades = 0;
    for (const c of cratePos) {
      const s = c[3] || c[2];
      const stacked = c.length === 4;
      const light=this.rng.chance(.5);
      const crate=this.art?freight(this,s,light):new THREE.Mesh(new THREE.BoxGeometry(s,s,s),light?crateM:crateM2);
      crate.position.set(c[0], this.groundH(c[0], c[1]) + (stacked ? s * 1.5 : s / 2), c[1]);
      crate.rotation.y = this.rng.next() * 0.8;
      if (!stacked && barricades < 2) {
        const collider = { x: c[0], z: c[1], r: s * 0.75, top: this.groundH(c[0], c[1]) + s };
        this.scene.add(crate);
        this.colliders.push(collider);
        this._addDestructible(crate, 'barricade', collider);
        barricades++;
      } else {
        this.staticGroup.add(crate);
        if (!stacked) this._addCollider(c[0], c[1], s * 0.75, this.groundH(c[0], c[1]) + s, s * 0.7);
      }
    }

    // військовий ящик зі зброєю (відкривається)
    const wg = new THREE.Group();
    const lid = new THREE.Group();
    if(this.art)chest(this,wg,lid);
    else {
      const boxM = toonMat(0x5e7050);
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 1.0), boxM);
      crate.position.y = 0.4;
      crate.castShadow = true;
      lid.position.set(0, 0.8, 0.5);
      const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.18, 1.05), toonMat(0x4d5e40));
      lidMesh.position.set(0, 0.09, -0.5);
      lid.add(lidMesh);
      const star = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 5), toonMat(0xffd23f));
      star.rotation.x = Math.PI / 2;
      star.position.set(0, 0.19, -0.5);
      lid.add(star);
      wg.add(crate, lid);
    }
    const tomb = this.map.art==='EGY' && this.map.landmarkParams.pyramids;
    const cx = tomb ? tomb.x - 3.74 : x - 2, cz = tomb ? tomb.z + 24.717 : z - 7.5;
    wg.position.set(cx, this.groundH(cx, cz), cz);
    this.scene.add(wg);
    this.weaponCrate = { group: wg, lid, open: 0, opening: false, x: cx, z: cz };
    this._addCollider(cx, cz, 1.1, this.groundH(cx, cz) + 0.9, 0.9);
  }

  _buildMoonLaunchStation() {
    const { x, z } = this.layout.warehouse;
    const gy = this.groundH(x, z);
    const g = new THREE.Group();
    const shell = toonMat(0xdce4eb);
    const trim = toonMat(0x546575);
    const glass = toonMat(0x59c5ed, 0x177ba5, 0.65);
    const solar = toonMat(0x214f86, 0x123761, 0.3);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 10, 18), shell);
    core.position.y = 7;
    const command = new THREE.Mesh(new THREE.SphereGeometry(3.1, 18, 12), glass);
    command.scale.y = 0.68;
    command.position.y = 12.2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.35, 8, 24), trim);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 7.5;
    g.add(core, command, ring);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(8, 0.5, 0.7), trim);
      arm.position.set(side * 6.5, 8.2, 0);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(7, 0.18, 4.2), solar);
      panel.position.set(side * 13, 8.2, 0);
      const engine = new THREE.Mesh(new THREE.ConeGeometry(1.25, 2.5, 12), trim);
      engine.position.set(side * 2, 0.8, 0); engine.rotation.x = Math.PI;
      g.add(arm, panel, engine);
    }
    const repairs = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const part = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 1.0), toonMat(0x69d2ff, 0x248db8, 0.45));
      part.position.set(Math.cos(a) * 3.6, 4 + i * 1.6, Math.sin(a) * 3.6);
      part.visible = false;
      g.add(part); repairs.push(part);
    }
    const flames = [];
    for (const sx of [-2, 2]) {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.9, 6, 12), new THREE.MeshBasicMaterial({ color: 0x65cfff, transparent: true, opacity: 0.85 }));
      flame.position.set(sx, -3.3, 0); flame.rotation.x = Math.PI; flame.visible = false;
      g.add(flame); flames.push(flame);
    }
    g.position.set(x, gy, z);
    g.userData.kind = 'moon-space-station';
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.scene.add(g);
    const colliders = [-2.2, 2.2].map((ox) => ({ x: x + ox, z, r: 3.2, top: gy + 14 }));
    this.colliders.push(...colliders);
    this.occluders.push({ x, z, r: 5.5, h: gy + 14 });
    this.moonStation = { group: g, repairs, flames, colliders, x, z, y: gy, repair: 0, launching: false, speed: 0 };
  }

  setMoonStationRepair(progress) {
    const station = this.moonStation;
    if (!station) return;
    station.repair = Math.max(station.repair, progress);
    station.repairs.forEach((part, i) => { part.visible = progress >= (i + 1) / 5; });
  }

  launchMoonStation() {
    const station = this.moonStation;
    if (!station || station.launching) return;
    this.setMoonStationRepair(1);
    station.launching = true;
    station.flames.forEach((flame) => { flame.visible = true; });
    this.colliders = this.colliders.filter((collider) => !station.colliders.includes(collider));
    this.occluders = this.occluders.filter((occluder) => Math.hypot(occluder.x - station.x, occluder.z - station.z) > 1);
    this._buildGrid();
  }

  openCrate() {
    this.art?.toggle('warehouse',true);
    this.crateOpened = true;
    this.weaponCrate.opening = true;
  }

  // ---------- арена боса ----------
  _buildArena() {
    if(this.forum)return;
    if(this.court){countryCourt(this);return}
    const { x, z, r } = this.layout.arena;
    const gy0 = this.groundH(x, z);
    const stoneM = toonMat(0x8d949c);
    const stoneM2 = toonMat(0x7a828c);
    const N = 26;
    for (let i = 0; i < N; i++) {
      const ang = (i / N) * Math.PI * 2;
      // ворота з півдня (кут ~ PI/2 в світі: +z бік)
      const gapCenter = Math.PI / 2;
      let dAng = Math.abs(ang - gapCenter);
      if (dAng > Math.PI) dAng = Math.PI * 2 - dAng;
      if (dAng < 0.28) continue;
      const bx = x + Math.cos(ang) * r;
      const bz = z + Math.sin(ang) * r;
      const by = this.groundH(bx, bz);
      const h = this.rng.range(1.6, 3.2);
      const w = this.rng.range(1.8, 2.6);
      const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.4), this.rng.chance(0.5) ? stoneM : stoneM2);
      block.position.set(bx, by + h / 2 - 0.2, bz);
      block.rotation.y = -ang + this.rng.range(-0.15, 0.15);
      if (this.map.landmarkParams?.sunflowerField) this._sunnyPillar(block, w, h, i, -block.rotation.y);
      this.staticGroup.add(block);
      this._addCollider(bx, bz, Math.max(w, 1.4) * 0.62, by + h, Math.max(w, 1.4) * 0.55);
    }
    // стовпи з прапорами біля воріт
    const poleM = toonMat(0x5e4a36);
    for (const side of [-1, 1]) {
      const px = x + side * 5.5, pz = z + r;
      const py = this.groundH(px, pz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 5, 8), poleM);
      pole.position.set(px, py + 2.5, pz);
      this.staticGroup.add(pole);
      const flagGeo = new THREE.PlaneGeometry(1.6, 0.9, 6, 2);
      const flag = new THREE.Mesh(flagGeo, new THREE.MeshToonMaterial({
        color: 0x8d3bbd, gradientMap: toonMat(0).gradientMap, side: THREE.DoubleSide,
      }));
      flag.position.set(px + 0.85, py + 4.4, pz);
      this.scene.add(flag);
      this.animatedFlags.push(flag);
      this._addCollider(px, pz, 0.25, py + 4.5, 0.15);
    }
    // черепи-декор (кумедні)
    for (let i = 0; i < 4; i++) {
      const sx = x + this.rng.range(-6, 6), sz = z + r - this.rng.range(2, 6);
      const sy = this.groundH(sx, sz);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), toonMat(0xf2efe4));
      skull.position.set(sx, sy + 0.22, sz);
      skull.scale.set(1, 0.85, 1.05);
      const eyeM = toonMat(0x2a3138);
      for (const es of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), eyeM);
        eye.position.set(sx + es * 0.12, sy + 0.28, sz - 0.26);
        this.staticGroup.add(eye);
      }
      this.staticGroup.add(skull);
    }
    this._makeSign(x + 10, z + r + 6, t('НЕБЕЗПЕКА: БОС!'), 0);
  }

  // ---------- хмари ----------
  _buildClouds() {
    this.clouds = [];
    if (this.biome.clouds === false) return;
    const cloudM = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonMat(0).gradientMap, transparent: true, opacity: 0.92 });
    // 🌙 спільний матеріал усіх хмар: setNight темнить його, щоб хмари не світились білим уночі
    this.cloudM = cloudM;
    this._cloudDay = new THREE.Color(0xffffff);
    this._cloudNight = new THREE.Color(0x39466a);
    for (let i = 0; i < 11; i++) {
      const g = new THREE.Group();
      const n = this.rng.int(3, 5);
      for (let k = 0; k < n; k++) {
        const s = this.rng.range(4, 9);
        const puff = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 8), cloudM);
        puff.position.set(this.rng.range(-10, 10), this.rng.range(-1.5, 1.5), this.rng.range(-4, 4));
        puff.scale.y = 0.55;
        g.add(puff);
      }
      g.position.set(this.rng.range(-350, 350), this.rng.range(65, 110), this.rng.range(-350, 350));
      // Один буфер на всю рухому хмару, зі спільною нічною палітрою.
      bakeGroupMeshes(g).material = cloudM;
      this.scene.add(g);
      this.clouds.push({ g, speed: this.rng.range(1.2, 2.8) });
    }
  }

  // ---------- снігопад ----------
  _buildSnowfall(dust = false) {
    const N = dust ? Math.round(this.quality.snow * 0.5) : this.quality.snow;
    const geo = new THREE.SphereGeometry(dust ? 0.04 : 0.05, 5, 4);
    const mat = new THREE.MeshBasicMaterial({
      color: dust ? 0xe8cf9a : 0xffffff,
      transparent: true,
      opacity: dust ? 0.4 : 0.85,
    });
    this.dustMode = dust;
    this.snowMesh = new THREE.InstancedMesh(geo, mat, N);
    this.snowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.snowMesh.frustumCulled = false;
    this.scene.add(this.snowMesh);
    this.snowFlakes = [];
    for (let i = 0; i < N; i++) {
      this.snowFlakes.push({
        x: this.rng.range(-35, 35), y: this.rng.range(0, 30), z: this.rng.range(-35, 35),
        spd: this.rng.range(1.6, 3.4), drift: this.rng.range(0.5, 1.6), ph: this.rng.range(0, 6.28),
      });
    }
    this._snowM4 = new THREE.Matrix4();
    this._snowQ = new THREE.Quaternion();
    this._snowS = new THREE.Vector3(1, 1, 1);
    this._snowV = new THREE.Vector3();
  }

  // ---------- 🍂 листопад (осінній біом) ----------
  _buildLeaffall() {
    const N = Math.round(this.quality.snow * 0.6);
    const geo = new THREE.BoxGeometry(0.22, 0.02, 0.16);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.leafMesh = new THREE.InstancedMesh(geo, mat, N);
    this.leafMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.leafMesh.frustumCulled = false;
    this.scene.add(this.leafMesh);
    this.leaves = [];
    const cols = [0xe89a3a, 0xd8742f, 0xc9582c, 0xe2b03d, 0xb85c38];
    const col = new THREE.Color();
    for (let i = 0; i < N; i++) {
      this.leaves.push({
        x: this.rng.range(-35, 35), y: this.rng.range(0, 25), z: this.rng.range(-35, 35),
        spd: this.rng.range(0.8, 1.8), drift: this.rng.range(0.8, 2.2), ph: this.rng.range(0, 6.28),
      });
      this.leafMesh.setColorAt(i, col.setHex(cols[i % cols.length]));
    }
    this._leafM4 = new THREE.Matrix4();
    this._leafQ = new THREE.Quaternion();
    this._leafE = new THREE.Euler();
    this._leafS = new THREE.Vector3(1, 1, 1);
    this._leafV = new THREE.Vector3();
  }

  _updateLeaffall(dt, px, pz) {
    if (!this.leafMesh) return;
    // листя косметичне — висоту землі семплимо раз/кадр (а не повним groundH на кожну)
    const gh0 = this.groundH(px, pz);
    for (let i = 0; i < this.leaves.length; i++) {
      const f = this.leaves[i];
      f.y -= f.spd * dt;
      f.x += Math.sin(this.time * f.drift + f.ph) * dt * 1.6;
      if (f.y < -2) {
        f.y = 22 + this.rng.range(0, 5);
        f.x = this.rng.range(-35, 35);
        f.z = this.rng.range(-35, 35);
      }
      this._leafE.set(this.time * f.drift + f.ph, f.ph, Math.sin(this.time * 2 + f.ph) * 0.8);
      this._leafQ.setFromEuler(this._leafE);
      this._leafM4.compose(
        this._leafV.set(px + f.x, gh0 + f.y, pz + f.z),
        this._leafQ, this._leafS
      );
      this.leafMesh.setMatrixAt(i, this._leafM4);
    }
    this.leafMesh.instanceMatrix.needsUpdate = true;
  }

  _updateSnowfall(dt, px, pz) {
    if (!this.snowMesh) return;
    // сніжинки косметичні й падають довкола гравця — висоту землі семплимо раз/кадр,
    // а не повним groundH() на кожну з ~380 (велика економія CPU на мобільному)
    const gh0 = this.groundH(px, pz);
    for (let i = 0; i < this.snowFlakes.length; i++) {
      const f = this.snowFlakes[i];
      if (this.dustMode) {
        // піщана імла: несеться вітром майже горизонтально
        f.x += f.spd * dt * 2.2;
        f.y -= f.spd * dt * 0.25;
        f.z += Math.sin(this.time * f.drift + f.ph) * dt * 1.4;
        if (f.x > 35) { f.x = -35; f.y = this.rng.range(0.5, 14); f.z = this.rng.range(-35, 35); }
      } else {
        f.y -= f.spd * dt;
        f.x += Math.sin(this.time * f.drift + f.ph) * dt * 0.8;
      }
      if (f.y < -2) {
        f.y = 26 + this.rng.range(0, 6);
        f.x = this.rng.range(-35, 35);
        f.z = this.rng.range(-35, 35);
      }
      this._snowM4.compose(
        this._snowV.set(px + f.x, gh0 + f.y, pz + f.z),
        this._snowQ, this._snowS
      );
      this.snowMesh.setMatrixAt(i, this._snowM4);
    }
    this.snowMesh.instanceMatrix.needsUpdate = true;
  }

  // ---------- просторова сітка колайдерів ----------
  _buildGrid() {
    this.grid.clear();
    const CELL = 16;
    for (const c of this.colliders) {
      const cx0 = Math.floor((c.x - c.r) / CELL), cx1 = Math.floor((c.x + c.r) / CELL);
      const cz0 = Math.floor((c.z - c.r) / CELL), cz1 = Math.floor((c.z + c.r) / CELL);
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cz = cz0; cz <= cz1; cz++) {
          const key = GKEY(cx, cz);
          if (!this.grid.has(key)) this.grid.set(key, []);
          this.grid.get(key).push(c);
        }
      }
    }
  }

  // Розв'язання колізій: повертає скориговану позицію {x, z}
  // Явний поверх потрібен на сходах, де дві поверхні майже збігаються.
  // Коли відома лише точка, розрізняємо поверхи за висотою та межами залу.
  inTunnel(x,z,y) {
    const d=this.castleDungeon;
    return !!(d?.open && Number.isFinite(y) && y<d.surfaceY-.72 && d.floorHeightAt(x,z)!=null);
  }

  collide(x, z, r, y = -Infinity, underground = this.inTunnel(x,z,y)) {
    const CELL = 16;
    for (let iter = 0; iter < 2; iter++) {
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      for (let gx = -1; gx <= 1; gx++) {
        for (let gz = -1; gz <= 1; gz++) {
          const list = this.grid.get(GKEY(cx + gx, cz + gz));
          if (!list) continue;
          for (const c of list) {
            if (!!c.dungeon !== underground || (c.base!=null&&y<c.base)) continue;
            // над перешкодою (на даху/в стрибку) — колайдер не діє.
            // top undefined (напр. меблі) = суцільна висота: не пропускаємо (явно, без покладання на NaN-порівняння)
            if(c.ramp){
              if(y>rampLevel(c.ramp,x,z)-.858)continue;
            }else if(c.top!=null&&y>c.top+.1)continue;
            const dx = x - c.x, dz = z - c.z;
            if(c.steps){
              const span=ledge(c.steps,y);
              if(!span)continue;
              const edge=span+r,ax=Math.abs(dx),az=Math.abs(dz);
              if(ax<edge&&az<edge){
                if(ax>az)x=c.x+(dx<0?-edge:edge);
                else z=c.z+(dz<0?-edge:edge);
              }
              continue;
            }
            const minD = c.r + r;
            const d2 = dx * dx + dz * dz;
            if (d2 < minD * minD) {
              if (d2 > 1e-12) {
                const d = Math.sqrt(d2);
                const push = (minD - d) / d;
                x += dx * push;
                z += dz * push;
              } else {
                x += minD;
              }
            }
          }
        }
      }
    }
    // межа світу
    const dC = Math.hypot(x, z);
    if (dC > this.layout.BOUND) {
      x *= this.layout.BOUND / dC;
      z *= this.layout.BOUND / dC;
    }
    this._collideOut.x = x;
    this._collideOut.z = z;
    return this._collideOut;
  }

  // Дистанція блокування пострілу (стіни/стовбури/терен). Infinity якщо вільно.
  shotBlockDist(origin, dir, maxT, underground = this.inTunnel(origin.x,origin.z,origin.y)) {
    let best = Infinity;
    const p0 = this._sbP0, p1 = this._sbP1;
    for (const oc of this.occluders) {
      if (!!oc.dungeon !== underground) continue;
      const dx = oc.x - origin.x, dz = oc.z - origin.z;
      const approx = Math.hypot(dx, dz);
      if (approx - oc.r > Math.min(maxT, best)) continue;
      p0.set(oc.x, underground ? this.castleDungeon.y-.3 : Math.min(-2,oc.h-9), oc.z);
      p1.set(oc.x, oc.h, oc.z);
      const res = closestRaySeg(origin, dir, p0, p1, this._raySegOut);
      if (res.dist < oc.r && res.t > 0.1 && res.t < Math.min(maxT, best)) best = res.t;
    }
    // терен — крокуємо променем
    const step = 4;
    const lim = Math.min(maxT, best, 250);
    for (let t = step; t < lim; t += step) {
      const x = origin.x + dir.x * t;
      const y = origin.y + dir.y * t;
      const z = origin.z + dir.z * t;
      if (y < (underground ? this.dungeonGroundH(x,z) : this.groundH(x,z)) - 0.1) {
        if (t < best) best = t;
        break;
      }
    }
    return best;
  }

  update(dt, playerPos) {
    this.time += dt;
    this.art?.update(dt, playerPos);
    if(this.scenery&&playerPos)this.scenery.update(playerPos);
    const crypt=this.castleDungeon;
    if(crypt?.open&&playerPos)crypt.tunnel.visible=!crypt.interior||crypt.interior.group.visible;
    if (this.waterMap) this.waterMap.offset.y = -this.time*.077%1;
    for (let i = this.destructibleShards.length - 1; i >= 0; i--) {
      const shards = this.destructibleShards[i];
      shards.ttl -= dt;
      for (const piece of shards.pieces) {
        piece.velocity.y -= 9 * dt;
        piece.mesh.position.addScaledVector(piece.velocity, dt);
        piece.mesh.rotation.x += dt * 8;
        piece.mesh.rotation.z += dt * 6;
      }
      if (shards.ttl <= 0) {
        shards.group.removeFromParent();
        shards.geometry.dispose();
        this.destructibleShards.splice(i, 1);
      }
    }
    if (this.moonStation && this.moonStation.launching) {
      const station = this.moonStation;
      station.speed = Math.min(42, station.speed + dt * 9);
      station.group.position.y += station.speed * dt;
      station.group.rotation.y += dt * 0.18;
      station.flames.forEach((flame, i) => { flame.scale.y = 0.8 + Math.abs(Math.sin(this.time * 18 + i)) * 0.45; });
    }
    if (this.skyGroup && playerPos) this.skyGroup.position.set(playerPos.x, 0, playerPos.z);
    // хмари
    for (const c of this.clouds) {
      c.g.position.x += c.speed * dt;
      if (c.g.position.x > 380) c.g.position.x = -380;
    }
    // прапори
    for (let i = 0; i < this.animatedFlags.length; i++) {
      const f = this.animatedFlags[i];
      const pos = f.geometry.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const px = pos.getX(v);
        pos.setZ(v, Math.sin(this.time * 4 + px * 2.5 + i) * 0.12 * (px + 0.8));
      }
      pos.needsUpdate = true;
    }
    // вогник вежі блимає поки зламана
    if (!this.towerFixed && this.towerLight) {
      this.towerLight.material.emissiveIntensity = 0.5 + Math.abs(Math.sin(this.time * 3)) * 0.8;
    }
    // двері хліва
    if (this.barnOpening) {
      let done = true;
      for (const d of this.barnDoors) {
        if (d.open < 1) {
          d.open = Math.min(1, d.open + dt * 1.2);
          const kind = this.art?.id;
          if(kind==='JPN'||kind==='CHN')d.pivot.position.x=d.side*(1.5+1.528*d.open);
          else if(kind==='DEU')d.pivot.position.y=d.open*2.661;
          else d.pivot.rotation.y=-d.side*d.open*1.9;
          done = false;
        }
      }
      if (done) this.barnOpening = false;
    }
    // кришка ящика
    const wc = this.weaponCrate;
    if (wc && wc.opening && wc.open < 1) {
      wc.open = Math.min(1, wc.open + dt * 1.4);
      wc.lid.rotation.x = wc.open * 1.8;
    }
    // обертові елементи (лопаті млина)
    for (const sp of this.spinners) {
      sp.group.rotation[sp.axis || 'z'] += sp.speed * dt;
    }
    // хвилі на ставку
    if (this.pond) {
      this.pond.t += dt;
      const pos = this.pond.mesh.geometry.attributes.position;
      const base = this.pond.base;
      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3], by = base[i * 3 + 1], bz = base[i * 3 + 2];
        pos.setY(i, by + Math.sin(this.pond.t * 1.7 + bx * 0.55 + bz * 0.4) * 0.16);
      }
      pos.needsUpdate = true;
      // ✨ блискітки: спалахують лише на піку синуса (більшість часу невидимі)
      const G = this.pondGlints;
      if (G) {
        for (let i = 0; i < G.pts.length; i++) {
          const p = G.pts[i];
          const tw = Math.sin(this.pond.t * p.spd + p.ph);
          const s = tw > 0.62 ? (tw - 0.62) * 2.4 : 0;
          G.m4.compose(G.v.set(p.x, p.y, p.z), G.q, G.s.set(s * 2.2, 1, s * 2.2));
          G.mesh.setMatrixAt(i, G.m4);
        }
        G.mesh.instanceMatrix.needsUpdate = true;
      }
    }
    // ⛲ фонтан на площі: струмінь-маківка пульсує вгору-вниз

    // дим з димарів
    if (this.smokeMesh) {
      for (let i = 0; i < this.smokePuffs.length; i++) {
        const p = this.smokePuffs[i];
        p.t += dt;
        if (p.t > p.dur) p.t = 0;
        const k = p.t / p.dur;
        const s = 0.5 + k * 1.6;
        this._smokeM4.compose(
          this._smokeV.set(p.x + Math.sin(p.t * p.drift * 3) * 0.4 + k * p.drift * 2, p.y0 + k * 4.5, p.z),
          this._smokeQ,
          this._smokeS.set(s, s, s)
        );
        this.smokeMesh.setMatrixAt(i, this._smokeM4);
      }
      this.smokeMesh.instanceMatrix.needsUpdate = true;
    }
    // птахи
    if (this.birds) {
      for (const b of this.birds) {
        b.ph += b.speed * dt;
        b.g.position.set(b.cx + Math.cos(b.ph) * b.r, b.h + Math.sin(b.ph * 2.3) * 2, b.cz + Math.sin(b.ph) * b.r);
        b.g.rotation.y = -b.ph - Math.PI / 2;
        const flap = Math.sin(this.time * 9 + b.ph * 7) * 0.5;
        const wL = b.g.children[0], wR = b.g.children[1];
        if (wL) wL.rotation.z = flap;
        if (wR) wR.rotation.z = -flap;
      }
    }
    // повітряна куля пливе колами
    if (this.balloonsExtra) {
      for (const b of this.balloonsExtra) {
        b.ph += dt * b.spd;
        b.g.position.x = b.cx + Math.cos(b.ph) * 14;
        b.g.position.z = b.cz + Math.sin(b.ph * 0.8) * 12;
        b.g.position.y = b.h + Math.sin(this.time * 0.3 + b.ph * 4) * 1.6;
      }
    }

    if (playerPos) {
      this.followSun(playerPos.x, playerPos.z);
      if (this.snowMesh) this._updateSnowfall(dt, playerPos.x, playerPos.z);
      if (this.leafMesh) this._updateLeaffall(dt, playerPos.x, playerPos.z);
    }
  }
}
