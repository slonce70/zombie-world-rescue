// Відтворюємо перекритий на ходу шлях та звукову чергу без WebGL.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');
const load = (file, names = {}) => {
  const src = read(file).replace(/^import .*$/gm, '').replace(/^export /gm, '');
  return new Function(...Object.keys(names), src + '\nreturn ' + (file === 'story/sunny.js' ? 'SunnyStory' : 'AudioMan'))(...Object.values(names));
};
const { startEvacuation, advanceEvacuation } = await import('data:text/javascript;base64,' +
  Buffer.from(read('story/evacuation.js')).toString('base64'));

test('троє людей по черзі виходять і обходять нову перешкоду без ривка', () => {
  let block = false;
  const world = {
    barnDoorCollider: { x: 0, z: 0 }, layout: { village: { x: 0, z: -35 } },
    groundH: () => 0, inWater: () => false,
    collide(x, z, r) {
      if (block && Math.abs(z + 15) < r + 1 && Math.abs(x) < 4 + r) return { x: 6, z };
      return { x, z };
    },
  };
  const group = () => ({ position: { set() {} }, rotation: {} });
  const people = [0, 1, 2].map(i => {
    const c = { rig: { group: group() } };
    startEvacuation({ world }, c, i);
    return c;
  });
  assert.deepEqual(people.map(c => c.route.length), [1, 1, 1]);
  for (let i = 0; i < 250; i++) {
    if (i === 40) block = true;
    for (const c of people) {
      const { x, z } = c;
      advanceEvacuation(world, c, 0.05);
      assert.ok(Math.hypot(c.x - x, c.z - z) < 0.24);
      assert.ok(!(Math.abs(c.z + 15) < 1 && Math.abs(c.x) < 4));
    }
  }
  for (const c of people) {
    assert.equal(c.state, 'safe');
    assert.equal(c.x, c.dest.x);
    assert.equal(c.z, c.dest.z);
  }
});

test('локальний голос не накладається на запис, пропуск звільняє аудіо', () => {
  const speech = {
    spoken: [], speaking: false,
    getVoices: () => [{ lang: 'uk-UA', localService: false }, { lang: 'uk-UA', localService: true }],
    speak(line) { this.spoken.push(line); this.speaking = true; },
    cancel() { this.speaking = false; },
  };
  class SpeechSynthesisUtterance { constructor(text) { this.text = text; } }
  const AudioMan = load('audio.js');
  const SunnyStory = load('story/sunny.js', {
    window: { speechSynthesis: speech, SpeechSynthesisUtterance }, SpeechSynthesisUtterance, getLang: () => 'uk',
  });
  const audio = new AudioMan();
  audio.ctx = { currentTime: 2 };
  audio._loadVoice = () => { throw Error('Одночасно запущено два голоси'); };
  const sunny = new SunnyStory({ level: { audio, bus: { on() {} } } });
  sunny.speak('Тест');
  assert.equal(audio.voiceBusy, true);
  assert.equal(speech.spoken[0].voice.localService, true);
  audio.voice('boss-ukr');
  sunny.stop();
  assert.equal(audio.voiceBusy, false);
  assert.equal(speech.speaking, false);
  audio._voiceBusyUntil = 5;
  sunny.speak('Друга репліка');
  audio.ctx.currentTime = 6;
  audio.muted = true;
  sunny.speak('Третя репліка');
  assert.equal(speech.spoken.length, 1);
});
