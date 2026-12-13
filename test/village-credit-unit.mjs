// Працюємо зі справжніми _complete, netState та applyNetFull, без побудови 3D-сцени.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (file) => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');
const source = read('missionpool.js').replace(/^import .*$/gm, '').replace(/^export /gm, '');
const DynamicMissions = new Function('t', source + '\nreturn DynamicMissions;')((key) => key);
const coop = read('net/coop.js');
const dropGuest = new Function('t', 'return ({' + coop.match(/\n  (_dropGuest\(pid, why\)[\s\S]*?\n  \})/)[1] + '})._dropGuest;')((s) => s);
const tag = 'a0a0a0a0a0a0a0a0';
const other = 'b1b1b1b1b1b1b1b1';
const rid = 'aabbccdd11223344';

function level(pid = 1, save = { coins: 50, settlement: { level: 0, survivors: 0, wood: 0, stone: 0 } }) {
  const ms = Object.create(DynamicMissions.prototype);
  const session = {
    roster: new Map([[1, { pid: 1 }], [2, { pid: 2, vtag: tag }]]),
    mode: 'campaign', _helloAt: new Map(), _invited: new Set(), frontResumeReady: new Map(),
    _dropGuest: dropGuest, _broadcastRoster() {}, _resetReady() {}, game: { hud: { toast() {} } },
  };
  Object.assign(ms, {
    mirror: pid !== 1, civilians: [], sunny: { story: { _syncObjectiveStates() {} } },
    _maybeStartLivingWorld() {},
    missions: ['rescue', 'repair', 'defense', 'rebuild'].map((type, slotIndex) => ({
      type, id: type, slotIndex, state: slotIndex ? 'locked' : 'active',
      horde: 0, reward: 100 + slotIndex, tools: [], points: [], dest: {}, required: { wood: 120, stone: 50 },
      timer: 22, progress: 0, buildProgress: 0, buildWaves: 0,
    })),
    level: {
      game: { save }, audio: { mission() {} }, bus: { emit() {} }, addCoins(n) { save.coins += n; },
      netEv(type) { assert.notEqual(type, 'md', 'безадресна подія може дістатися новому гостю'); },
    },
  });
  ms.level.net = session.net = { myPid: () => pid, session, spec: { rid }, level: { missions: ms }, removeGuest() {} };
  return { ms, save, session };
}

test('повернення під іншим pid зберігає виплату, новачок на старому місці нічого не отримує', () => {
  const host = level();
  host.session._dropGuest(2, 'lost');
  host.ms._complete('rescue');
  host.session.roster.set(2, { pid: 2, vtag: other });
  host.session.roster.set(3, { pid: 3, vtag: tag });
  const state = host.ms.netFullState();
  assert.deepEqual(state.village[0], [3]);
  assert.ok(!JSON.stringify(state).includes(tag), 'мітка вкладки не має потрапити до гостей');
  const late = level(2), back = level(3);
  late.ms.applyNetFull(state);
  back.ms.applyNetFull(state);
  back.ms.applyNet(state);
  assert.equal(late.ms.get('rescue').state, 'done');
  assert.equal(late.save.coins, 50);
  assert.equal(back.save.coins, 150);
  assert.equal(back.save.settlement.coop.claims[rid], 1);
  host.session.roster.delete(3);
  host.session.roster.set(4, { pid: 4, vtag: tag });
  const reloaded = level(4, structuredClone(back.save));
  reloaded.ms.applyNetFull(host.ms.netFullState());
  assert.deepEqual(reloaded.save, back.save, 'повторне завантаження рівня не подвоює виплату');
});

test('розрив зберігає право лише на поточний етап і лише протягом 30 с', (t) => {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const host = level();
  host.session._dropGuest(2, 'lost');
  now = 29_999;
  host.ms._complete('rescue');
  host.ms.get('repair').state = 'active';
  host.ms._complete('repair');
  host.session.roster.set(3, { pid: 3, vtag: tag });
  assert.deepEqual(host.ms.netState().village, [[3], [], [], []]);
  host.ms.get('defense').state = 'active';
  host.session._dropGuest(3, 'lost');
  now += 30_001;
  host.ms._complete('defense');
  host.session.roster.set(4, { pid: 4, vtag: tag });
  assert.deepEqual(host.ms.netState().village, [[4], [], [], []]);
});

test('повернення після втрати зв’язку і явний вихід до завершення не дають нагороди', () => {
  const host = level();
  host.session._dropGuest(2, 'lost');
  host.session.roster.set(3, { pid: 3, vtag: tag });
  host.session._dropGuest(3, 'left');
  host.ms._complete('rescue');
  host.session.roster.set(2, { pid: 2, vtag: tag });
  assert.deepEqual(host.ms.netState().village[0], []);
});

test('повторний вхід після відбудови не додає матеріали, монети або мешканців двічі', () => {
  const host = level();
  for (const stage of host.ms.missions) {
    stage.state = 'active';
    host.ms._complete(stage.id);
  }
  const guest = level(2);
  guest.ms.applyNetFull(host.ms.netFullState());
  const s = guest.save.settlement;
  assert.deepEqual([s.coop.claims[rid], s.level, s.wood, s.stone, s.survivors, guest.save.coins], [15, 1, 120, 50, 3, 456]);
  host.session._dropGuest(2, 'lost');
  host.session.roster.set(3, { pid: 3, vtag: tag });
  const back = level(3, structuredClone(guest.save));
  back.ms.applyNetFull(host.ms.netFullState());
  assert.deepEqual(back.save, guest.save);
});

test('знімок до привітання не з’їдає виплату після повернення гравця', () => {
  const host = level(), player = level(3);
  host.session._dropGuest(2, 'lost');
  host.ms._complete('rescue');
  player.ms.applyNet(host.ms.netState());
  assert.equal(player.save.coins, 50, 'до привітання слот ще невідомий');
  host.session.roster.set(3, { pid: 3, vtag: tag });
  player.ms.applyNetFull(host.ms.netFullState());
  player.ms.applyNet(host.ms.netState());
  assert.equal(player.save.coins, 150);
  assert.equal(player.save.settlement.coop.claims[rid], 1);
});

test('біля каменя рахується ближня поверхня, а не віддалений край за каменем',()=>{
  const {ms}=level();
  const task=ms.get('rebuild');
  const node={kind:'stone',x:0,y:0,z:0};
  Object.assign(task,{state:'active',phase:'resources',points:[node]});
  const probe=(z,d,range=3.6)=>{
    const origin={x:0,y:1.2,z,clone(){return {addScaledVector(dir,t){return z+t*dir.z}}}};
    return ms.resourceHitTest(origin,{x:0,y:0,z:d},range,'pickaxe');
  };
  assert.equal(probe(1,-1)?.t,0);
  assert.equal(probe(-1,1,.1)?.node,node);
  assert.equal(probe(1,1),null);
  assert.equal(probe(-1,-1),null);
  assert.equal(probe(6,-1),null);
  assert.ok(probe(2.7,-1).t>1);
  node.done=true;
  assert.equal(probe(1,-1),null);
});
