// Процедурний звук через Web Audio API — без жодного аудіофайлу
import { getLang } from './i18n.js';

const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

// усі реплики озвучки — файли assets/voice/<мова>/<id>.m4a (Gemini TTS, голос Zephyr)
const VOICE_IDS = ['wave', 'victory', 'defeat', 'levelup', 'boss', 'heal', 'combo', 'golden', 'airdrop', 'horde', 'megabox', 'quest', 'powerup', 'mission'];
// країни з персональною сценкою боса «Леся + бос» (двоголосий Gemini TTS):
// assets/voice/<мова>/boss-<id>.m4a; НЕ в VOICE_IDS — вантажаться ліниво при появі боса
const BOSS_VOICE_IDS = new Set(['ukr', 'pol', 'deu', 'fra', 'esp', 'prt', 'ita', 'tur', 'swe', 'egy', 'jpn', 'chn', 'lost', 'lab']);

// ---------- 🎼 варіації музики ----------
// Музика лишається повністю синтезованою (жодного аудіофайлу), але раніше це була
// ОДНА фраза на 64 шістнадцятих ≈ 10 секунд, яка крутилась усю сесію. Тепер кожен
// режим має банк із 4 варіацій фрази і власний порядок їх чергування на 12 фраз,
// тож повний цикл — понад дві хвилини для спокійної теми замість десяти секунд.
//
// Варіацію обирає НОМЕР ФРАЗИ (64 кроки), а не номер кроку, тож зміна завжди
// припадає на межу фрази: жодна нота не рветься посеред звучання і клацання не чути.
//
// Крокова нотація: індекс символу = 16-та доля такту, '.' — пауза.
//   бас: 'x' — корінь такту, '3' — мала терція, '5' — квінта, '8' — октава;
//   барабани: будь-який символ, крім '.', — удар.
// Патерн може бути коротшим за такт — тоді він просто зациклюється всередині такту.
const BASS_INT = { x: 0, 3: 3, 5: 7, 8: 12 };
const patHit = (pat, st) => pat.charAt(st % pat.length) !== '.';
// скільки 16-х лишилось до наступного удару патерна — звідси довжина ноти баса,
// щоб сусідні ноти не накладались одна на одну незалежно від темпу
const patGap = (pat, st) => {
  for (let i = 1; i <= pat.length; i++) if (pat.charAt((st + i) % pat.length) !== '.') return i;
  return pat.length;
};

// Спокійна пригодницька тема (A-мінорна пентатоніка) — «глобус» і «затишшя».
// phr — у яких тактах звучить мелодія; lift — зсув мелодії по тактах;
// skip — прорідження мелодії ((st + bar) % skip !== 1), 0 = без прорідження.
const CALM_VARS = [
  { // 0 — «Мандрівка»: вихідна тема гри
    roots: [45, 45, 41, 43], bass: 'x.......5.......',
    mel: [69, 0, 72, 0, 74, 0, 76, 0, 79, 0, 76, 0, 74, 0, 72, 0],
    phr: [1, 0, 1, 1], lift: [0, 0, -2, 0], skip: 3, melDur: 0.35, melType: 'sine',
    hat: '....x.......x...',
  },
  { // 1 — «Дорога»: бас крокує, останній такт злітає на октаву вгору
    roots: [41, 43, 45, 45], bass: 'x...5...x...8...',
    mel: [0, 0, 76, 0, 74, 0, 72, 0, 0, 0, 69, 0, 72, 0, 76, 0],
    phr: [1, 1, 0, 1], lift: [0, 0, 0, 12], skip: 0, melDur: 0.3, melType: 'sine',
    hat: '..x...x...x...x.',
  },
  { // 2 — «Спокій»: довгі ноти у верхньому регістрі, майже без перкусії
    roots: [45, 43, 41, 45], bass: 'x...............',
    mel: [81, 0, 0, 0, 79, 0, 0, 0, 76, 0, 0, 0, 74, 0, 72, 0],
    phr: [1, 1, 1, 0], lift: [0, 0, 0, 0], skip: 0, melDur: 0.7, melType: 'triangle',
    hat: '........x.......',
  },
  { // 3 — «Низька хода»: мелодія на октаву нижче, бас частіший
    roots: [45, 41, 43, 41], bass: 'x...x...5...5...',
    mel: [72, 0, 74, 0, 0, 0, 76, 0, 74, 0, 0, 0, 69, 0, 67, 0],
    phr: [1, 1, 1, 1], lift: [-12, 0, -12, 0], skip: 4, melDur: 0.4, melType: 'sine',
    hat: '....x...x...x...',
  },
];

// Бойова тема — швидкий пульс. Бос грає той самий банк, але нижче (root 43)
// і з рифом на два півтони нижче, як було й до варіацій.
const BATTLE_VARS = [
  { // 0 — вихідний пульс
    kick: 'x...x...x...x...', hat: '..x...x...x...x.', bass: 'x.x.x.3.x.x.x.3.',
    riff: [57, 0, 60, 57, 0, 62, 0, 60, 57, 0, 63, 62, 0, 60, 57, 0],
    riffBars: [0, 1, 0, 1], riffType: 'square',
  },
  { // 1 — синкопа: бочка збивається з долі, риф переїжджає на парні такти
    kick: 'x...x..x.x..x...', hat: '..x...x...x.x.x.', bass: 'x..x..x.x..x..3.',
    riff: [0, 0, 57, 0, 60, 0, 62, 0, 0, 0, 63, 0, 62, 0, 60, 0],
    riffBars: [1, 0, 1, 0], riffType: 'square',
  },
  { // 2 — напів-темп: важкі рідкі удари, довгий бас
    kick: 'x.......x..x....', hat: '....x.......x...', bass: 'x...x...5...x...',
    riff: [57, 0, 0, 60, 0, 0, 62, 0, 63, 0, 0, 62, 0, 0, 60, 0],
    riffBars: [0, 1, 1, 0], riffType: 'sawtooth', bassDur: 0.3, riffDur: 0.28,
  },
  { // 3 — гонка: рівні шістнадцяті в хеті, риф суцільний у другій половині
    kick: 'x...x...x...x.x.', hat: 'x.x.x.x.x.x.x.x.', bass: 'x.x.3.x.x.x.3.x.',
    riff: [57, 0, 59, 0, 60, 0, 62, 63, 0, 62, 0, 60, 0, 59, 57, 0],
    riffBars: [0, 0, 1, 1], riffType: 'square',
  },
];

// order — порядок варіацій по фразах. Довжина 12 при 4 варіаціях: повний цикл
// утричі довший за банк, а сусідні фрази ніколи не повторюють одна одну підряд.
const MUSIC = {
  globe: { theme: 'calm', vars: CALM_VARS, order: [0, 1, 0, 2, 3, 2, 1, 3, 0, 2, 1, 3] },
  calm: { theme: 'calm', vars: CALM_VARS, hat: true, order: [0, 1, 2, 0, 3, 1, 2, 3, 1, 0, 3, 2] },
  battle: { theme: 'battle', vars: BATTLE_VARS, root: 45, shift: 0, order: [0, 1, 2, 3, 0, 2, 1, 3, 2, 0, 3, 1] },
  boss: { theme: 'battle', vars: BATTLE_VARS, root: 43, shift: -2, order: [0, 2, 1, 3, 2, 0, 3, 1, 0, 3, 2, 1] },
};

const PHRASE_STEPS = 64; // фраза = 4 такти по 16 шістнадцятих

export class AudioMan {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.mode = null; // 'globe' | 'calm' | 'battle' | 'boss' | null
    this.bpm = 92;
    this.musStep = 0;
    this.nextT = 0;
    this._groanCd = 0;
    // озвучка (українською, голос Lesya)
    this._voiceBufs = new Map();
    this._voiceBusyUntil = 0;
    this._voiceCd = new Map(); // кулдаун на кожну репліку окремо
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.ctx.destination);
      this.musGain = this.ctx.createGain();
      this.musGain.gain.value = 0.14;
      this.musGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 1.0;
      this.sfxGain.connect(this.master);
      // буфер білого шуму
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      setInterval(() => this._schedule(), 80);
      // передзавантаження всіх реплік (fire-and-forget, помилки ковтаємо)
      VOICE_IDS.forEach((id) => this._loadVoice(id));
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.55;
  }

  // ---------- примітиви ----------
  _osc(type, freq, t0, dur, vol, freqEnd = null, dest = null) {
    if (!this.ctx) return null;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) o.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(dest || this.sfxGain);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
    return { o, g };
  }

  _noise(t0, dur, vol, filterType = 'lowpass', freq = 1000, q = 1, freqEnd = null) {
    if (!this.ctx) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) f.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f).connect(g).connect(this.sfxGain);
    s.start(t0);
    s.stop(t0 + dur + 0.05);
  }

  get t() { return this.ctx ? this.ctx.currentTime : 0; }

  // ---------- ефекти ----------
  ferryHorn() {
    if (!this.ctx || this.muted) return;
    const t = this.t;
    for (const delay of [0, 0.53]) {
      this._osc('triangle', 196, t + delay, 0.46, 0.23, 191);
      this._osc('sine', 294, t + delay, 0.39, 0.14, 288);
    }
    this._noise(t + 0.35, 1.4, 0.11, 'bandpass', 620, 0.7, 1700);
  }

  // Короткі місцеві сигнали. Лише одноразові вузли на наявній шині
  // ефектів, без циклічного джерела або нових завантажень звуку.
  landmark(id, step = 0) {
    if (!this.ctx || this.muted) return;
    const time=this.t;
    const tone=(freq, delay, duration, volume, type='sine', end=null)=>
      this._osc(type,freq,time+delay,duration,volume,end);
    switch (id) {
      case 'DEU':
        this._noise(time,.58,.128,'lowpass',342,.92,124);
        tone(74,.04,.86,.116,'triangle',138);
        tone(202,.23,.22,.076,'triangle');
        break;
      case 'FRA':
        this._noise(time,1.52,.185,'bandpass',380,.48,1730);
        tone(244,.16,.9,.085,'sine',523);
        tone(369,.37,1.13,.061,'sine',784);
        break;
      case 'ESP': {
        const f=[659.25,523.25,392][step%3];
        for (const [k,d,v] of [[1,1.65,.18],[2.006,.98,.088],[2.68,.37,.036],[4.09,.21,.019]]){
          tone(k*f,0,d,v);
        }
        break;
      }
      case 'PRT':
        for(const f of [172,218,341])tone(f,0,1.274,.077,'triangle',f*1.013);
        this._noise(time+.119,1.33,.092,'bandpass',631,.8,230);
        break;
      case 'ITA':
        this._noise(time,1.37,.11,'bandpass',1280,.58,564);
        for(let i=0;i<5;i++)tone(490+i*47,.069*i,.179,.046,'sine',807+step*71+i*67);
        break;
      case 'SWE':
        for(const [i,f] of [293.66,440,587.33,880].entries())tone(f,i*.173,2.01,.087,'sine',f*1.011);
        break;
      case 'EGY':
        this._noise(time,1.74,.22,'lowpass',314,1,86);
        tone(67,.064,1.6,.139,'triangle',39);
        tone(393,.493,1.33,.063);
        break;
      case 'JPN': {
        const f=[392,440,523,659,784,880,1047,1318][step%8];
        tone(f,.014,1.315,.138);
        tone(f*2.013,0,.341,.046);
        break;
      }
      case 'CHN':
        tone(114,0,1.41,.148,'sine',94);
        for(const f of [173,272,385,421])tone(f,.049,1.76,.062);
        this._noise(time,.326,.158,'lowpass',617,.6,154);
        break;
    }
  }

  castleBell() {
    if (!this.ctx || this.muted) return;
    const t = this.t;
    for (const [freq, delay] of [[392, 0], [294, 0.55]]) {
      this._osc('sine', freq, t + delay, 1.9, 0.22);
      this._osc('sine', freq * 2.02, t + delay, 1.1, 0.11);
      this._osc('sine', freq * 3.15, t + delay, 0.42, 0.07);
    }
  }

  shot(kind) {
    if (!this.ctx) return;
    const t = this.t;
    if (kind === 'rifle') {
      this._noise(t, 0.09, 0.5, 'lowpass', 2800, 1, 400);
      this._noise(t, 0.03, 0.35, 'highpass', 3000, 1);
      this._osc('sine', 160, t, 0.08, 0.5, 50);
    } else if (kind === 'shotgun') {
      this._noise(t, 0.22, 0.6, 'lowpass', 1100, 1, 140);
      this._noise(t, 0.06, 0.4, 'highpass', 1800, 1);
      this._osc('sine', 110, t, 0.18, 0.6, 32);
    } else {
      this._noise(t, 0.12, 0.55, 'lowpass', 1900, 1, 250);
      this._osc('sine', 180, t, 0.1, 0.55, 45);
    }
  }

  step() {
    if (!this.ctx) return;
    // гучніше і з випадковою висотою, щоб кроки не були монотонними
    this._noise(this.t, 0.05, 0.14 + Math.random() * 0.04, 'lowpass', 300 + Math.random() * 300);
  }

  shriek(vol = 1, pitch = 1) {
    if (!this.ctx || (this._shriekCd || 0) > this.t) return;
    this._shriekCd = this.t + 0.6;
    const t = this.t;
    this._osc('sawtooth', 280 * pitch, t, 0.45, 0.25 * Math.min(1, vol), 850 * pitch);
  }

  bounce() {
    this._osc('square', 500, this.t, 0.04, 0.1, 300);
  }

  explosion() {
    const t = this.t;
    this._osc('sine', 80, t, 0.6, 0.7, 24);
    this._noise(t, 0.5, 0.55, 'lowpass', 600, 1, 90);
    this._noise(t, 0.15, 0.3, 'highpass', 1500, 1);
  }

  throwWhoosh(vol = 1) {
    this._noise(this.t, 0.25, 0.18 * Math.min(1, vol), 'bandpass', 600, 2, 1800);
  }

  boing() {
    if (!this.ctx) return;
    const t = this.t;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(650, t + 0.18);
    o.frequency.exponentialRampToValueAtTime(420, t + 0.3);
    g.gain.setValueAtTime(0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g).connect(this.sfxGain);
    o.start(t); o.stop(t + 0.4);
  }

  cluck() {
    if (!this.ctx || (this._cluckCd || 0) > this.t) return;
    this._cluckCd = this.t + 0.4;
    const t = this.t;
    this._osc('square', 820, t, 0.06, 0.09, 500);
    this._osc('square', 700, t + 0.09, 0.08, 0.08, 420);
  }

  goldenJingle(speak = true) {
    if (speak) this.voiceOnce('golden', 15);
    const t = this.t;
    [79, 83, 86, 91, 95].forEach((m, i) => {
      this._osc('triangle', midi(m), t + i * 0.09, 0.25, 0.28);
    });
  }

  kick() {
    this._osc('sine', 140, this.t, 0.09, 0.3, 70);
  }

  comboDing(level = 1) {
    if (level >= 3) this.voiceOnce('combo', 14);
    const t = this.t;
    const base = 72 + Math.min(level, 6) * 2;
    this._osc('triangle', midi(base), t, 0.12, 0.25);
    this._osc('triangle', midi(base + 4), t + 0.07, 0.12, 0.25);
    this._osc('triangle', midi(base + 7), t + 0.14, 0.25, 0.28);
  }

  empty() { this._osc('square', 900, this.t, 0.05, 0.12, 500); }

  reload(kind) {
    if (!this.ctx) return;
    const t = this.t;
    this._noise(t, 0.05, 0.2, 'bandpass', 2500, 4);
    this._noise(t + (kind === 'rifle' ? 0.5 : 0.35), 0.06, 0.25, 'bandpass', 1800, 4);
  }

  hit(crit) {
    const t = this.t;
    this._osc('square', crit ? 1500 : 1000, t, 0.05, 0.18, crit ? 2200 : 1200);
    if (crit) this.headshotDing(); // ✨ крит одразу чути
  }

  // 🛡 дзвін щита: куля відскочила
  clang() {
    if (!this.ctx || (this._clangCd || 0) > this.t) return;
    this._clangCd = this.t + 0.06;
    const t = this.t;
    this._osc('square', 2200, t, 0.07, 0.16, 1400);
    this._noise(t, 0.05, 0.18, 'highpass', 4000, 2);
  }

  // 💥 щит розлетівся
  shieldBreak() {
    const t = this.t;
    this._noise(t, 0.35, 0.5, 'bandpass', 2400, 1.5, 500);
    this._osc('square', 900, t, 0.18, 0.3, 220);
    this._osc('sawtooth', 320, t + 0.08, 0.3, 0.3, 90);
  }

  // 🚀 пуск ракети
  rocket() {
    const t = this.t;
    this._noise(t, 0.5, 0.5, 'lowpass', 2200, 1, 300);
    this._osc('sawtooth', 130, t, 0.45, 0.4, 60);
  }

  // 🔫 безперервний промінь лазера: короткий «дзум»-тик (гравець дросселить виклик)
  beamTick() {
    const t = this.t;
    this._osc('sawtooth', 1200, t, 0.09, 0.06, 1700);
    this._osc('square', 600, t, 0.07, 0.04, 900);
  }

  // 🔥 безперервний потік вогнемета: шиплячий шум (гравець дросселить виклик)
  flameTick() {
    this._noise(this.t, 0.12, 0.16, 'bandpass', 900, 0.7, 1300);
  }

  // континуальні зброї не тримають живий вузол — глушити нічого, але метод існує для player.js
  stopBeam() { /* короткі тики згасають самі */ }

  // ✨ підняв підсилення
  powerup() {
    this.voiceOnce('powerup', 45);
    const t = this.t;
    [67, 72, 76, 79, 84].forEach((m, i) => {
      this._osc('square', midi(m), t + i * 0.06, 0.14, 0.16);
      this._osc('triangle', midi(m + 12), t + i * 0.06, 0.12, 0.1);
    });
  }

  // 🌟 супер-сила схоплена — гучний висхідний стінгер (соковитіший за powerup)
  superStart(type) {
    this.voiceOnce('super', 6);
    const t = this.t;
    const notes = type === 'shkval' ? [60, 64, 67, 72, 76, 79] : [62, 66, 69, 74, 78, 81];
    notes.forEach((m, i) => {
      this._osc('square', midi(m), t + i * 0.05, 0.18, 0.18);
      this._osc('triangle', midi(m + 12), t + i * 0.05, 0.14, 0.09);
    });
    this._osc('triangle', midi(notes[notes.length - 1] + 5), t + 0.42, 0.5, 0.16);
  }

  // 🌟 супер-сила скінчилась — м'який низхідний дзвіночок
  superEnd() {
    const t = this.t;
    [76, 72, 67].forEach((m, i) => {
      this._osc('sine', midi(m), t + i * 0.09, 0.24, 0.12);
    });
  }

  // 🎖️ новий зірковий рівень — урочистий фанфар
  levelUp() {
    this.voiceOnce('levelup', 8);
    const t = this.t;
    [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => {
      this._osc('triangle', midi(m), t + i * 0.07, 0.22, 0.18);
      this._osc('square', midi(m + 12), t + i * 0.07, 0.14, 0.07);
    });
    this._osc('triangle', midi(88), t + 0.55, 0.5, 0.16);
  }

  // 📅 завдання дня виконано
  questDone() {
    this.voiceOnce('quest', 30);
    const t = this.t;
    [72, 76, 79, 76, 84].forEach((m, i) => this._osc('square', midi(m), t + i * 0.07, 0.12, 0.14));
  }

  // 💃 фанковий джингл для танцю
  dance() {
    const t = this.t;
    const line = [60, 0, 63, 65, 0, 60, 67, 65];
    line.forEach((m, i) => {
      if (m) this._osc('square', midi(m), t + i * 0.11, 0.1, 0.13);
      this._noise(t + i * 0.11, 0.03, 0.07, 'highpass', 6000, 1);
    });
    [48, 0, 51, 53].forEach((m, i) => {
      if (m) this._osc('triangle', midi(m), t + i * 0.22, 0.2, 0.16);
    });
  }

  // 🐶 гавкіт песика
  bark() {
    const t = this.t;
    this._osc('sawtooth', 480, t, 0.07, 0.16, 220);
    this._osc('sawtooth', 520, t + 0.12, 0.06, 0.14, 240);
  }

  // 🦙 мегабокс: барабанний дріб + тада!
  megabox() {
    this.voiceOnce('megabox', 30);
    const t = this.t;
    for (let i = 0; i < 10; i++) this._noise(t + i * 0.06, 0.04, 0.08, 'bandpass', 1800, 2);
    [72, 76, 79, 84].forEach((m, i) => {
      this._osc('triangle', midi(m), t + 0.65 + i * 0.08, 0.3, 0.2);
      this._osc('square', midi(m + 12), t + 0.65 + i * 0.08, 0.18, 0.08);
    });
  }

  // ⛈️ сирена шторму — коло звужується
  stormSiren() {
    this.voiceOnce('wave', 18);
    const t = this.t;
    for (let i = 0; i < 2; i++) {
      this._osc('sawtooth', 380, t + i * 0.5, 0.4, 0.1, 560);
    }
  }

  // 🌪️ телеграф піщаної бурі — вітер наростає (єгипетський хазард)
  sandstormWarn() {
    const t = this.t;
    this._noise(t, 3.6, 0.16, 'bandpass', 220, 1.2, 1500); // фільтр повзе вгору = вітер дужчає
    this._osc('sawtooth', 120, t, 3.4, 0.05, 320);          // низький гул, що піднімається
  }

  // 🌬️ буря вщухає — вітер спадає
  sandstormSettle() {
    const t = this.t;
    this._noise(t, 1.8, 0.14, 'lowpass', 1400, 1, 240);     // фільтр повзе вниз = стихає
    this._osc('sawtooth', 300, t, 1.4, 0.045, 90);
  }

  // 🛴 дзвоник самоката
  bell() {
    const t = this.t;
    this._osc('triangle', 1320, t, 0.18, 0.18);
    this._osc('triangle', 1760, t + 0.02, 0.14, 0.1);
  }

  zgroan(vol = 1, pitch = 1) {
    if (!this.ctx || this._groanCd > this.t) return;
    this._groanCd = this.t + 0.25;
    const t = this.t;
    const dur = 0.6 + Math.random() * 0.5;
    const base = (60 + Math.random() * 50) * pitch;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(base, t);
    o.frequency.linearRampToValueAtTime(base * (0.8 + Math.random() * 0.6), t + dur);
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 4 + Math.random() * 4;
    const lfoG = this.ctx.createGain();
    lfoG.gain.value = base * 0.18;
    lfo.connect(lfoG).connect(o.frequency);
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = 1.6;
    const g = this.ctx.createGain();
    const v = 0.35 * Math.min(1, vol);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.15);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(this.sfxGain);
    o.start(t); o.stop(t + dur + 0.05);
    lfo.start(t); lfo.stop(t + dur + 0.05);
  }

  zdie(vol = 1) {
    const t = this.t;
    this._osc('sawtooth', 130, t, 0.45, 0.3 * Math.min(1, vol), 35);
    this._noise(t + 0.25, 0.15, 0.15 * Math.min(1, vol), 'lowpass', 500);
  }

  zattack(vol = 1) {
    this._noise(this.t, 0.12, 0.3 * Math.min(1, vol), 'bandpass', 1200, 2, 300);
  }

  hurt() {
    const t = this.t;
    this._osc('square', 220, t, 0.15, 0.3, 110);
    this._noise(t, 0.1, 0.2, 'lowpass', 800);
  }

  heal() {
    this.voiceOnce('heal', 25);
    const t = this.t;
    [72, 76, 79].forEach((m, i) => this._osc('sine', midi(m), t + i * 0.07, 0.18, 0.18));
  }

  coin() {
    const t = this.t;
    this._osc('sine', 988, t, 0.07, 0.22);
    this._osc('sine', 1319, t + 0.07, 0.16, 0.22);
  }

  pickup() {
    const t = this.t;
    this._osc('triangle', 523, t, 0.08, 0.25, 660);
    this._osc('triangle', 784, t + 0.08, 0.12, 0.25);
  }

  // ✅ Проміжний чекпойнт (1 з N точок активовано): два бадьорі ноти, БЕЗ голосу.
  // Легкий «дзинь» — щоб «квест виконано» звучало ЛИШЕ на фінальній точці (mission()).
  checkpoint() {
    if (!this.ctx) return;
    const t = this.t;
    this._osc('triangle', midi(72), t, 0.1, 0.22);
    this._osc('triangle', midi(79), t + 0.09, 0.14, 0.22);
  }

  mission() {
    this.voiceOnce('mission', 20);
    const t = this.t;
    [60, 64, 67, 72].forEach((m, i) => this._osc('triangle', midi(m), t + i * 0.11, 0.3, 0.3));
    this._osc('triangle', midi(76), t + 0.44, 0.5, 0.3);
  }

  horde() {
    this.voiceOnce('horde', 25);
    const t = this.t;
    this._osc('sawtooth', 80, t, 1.2, 0.4, 50);
    this._osc('sawtooth', 84, t, 1.2, 0.3, 52);
    this._noise(t, 1.0, 0.2, 'lowpass', 300);
  }

  // 👹 Елітна хвиля (v287): тривожний сплеск-стінгер — три висхідні акорди + гонг.
  eliteWave() {
    if (!this.ctx) return;
    const t = this.t;
    // висхідне тризвуччя (мінор) — «увага, щось сильне йде»
    [55, 58, 62].forEach((m, i) => {
      this._osc('sawtooth', midi(m), t + i * 0.14, 0.5, 0.24);
      this._osc('square', midi(m + 12), t + i * 0.14, 0.3, 0.1);
    });
    // гонг-удар наприкінці
    this._osc('sine', midi(43), t + 0.5, 0.9, 0.35, midi(38));
    this._noise(t + 0.5, 0.5, 0.18, 'lowpass', 500, 1, 120);
  }

  // countryId (напр. 'UKR') → персональна сценка цього боса, інакше загальна репліка
  bossRoar(countryId) {
    const cid = countryId ? String(countryId).toLowerCase() : '';
    this.voiceOnce(BOSS_VOICE_IDS.has(cid) ? 'boss-' + cid : 'boss', 45);
    const t = this.t;
    this._osc('sawtooth', 70, t, 1.6, 0.55, 40);
    this._osc('sawtooth', 95, t + 0.1, 1.4, 0.4, 55);
    this._noise(t, 1.2, 0.35, 'lowpass', 400, 1, 100);
  }

  slam() {
    const t = this.t;
    this._osc('sine', 70, t, 0.5, 0.6, 28);
    this._noise(t, 0.4, 0.4, 'lowpass', 250);
  }

  chargeWarn() {
    const t = this.t;
    this._osc('sawtooth', 150, t, 0.5, 0.35, 300);
  }

  purchase() {
    const t = this.t;
    [76, 81].forEach((m, i) => this._osc('sine', midi(m), t + i * 0.08, 0.15, 0.25));
  }

  denied() { this._osc('square', 200, this.t, 0.2, 0.2, 140); }
  // «поп» бульбашки: два короткі синуси
  click() {
    const t = this.t;
    this._osc('sine', 660, t, 0.045, 0.12, 880);
    this._osc('sine', 880, t + 0.045, 0.06, 0.1, 1100);
  }

  // ✨ яскравий дзвін за хедшот/крит
  headshotDing() {
    const t = this.t;
    this._osc('triangle', 1320, t, 0.12, 0.22);
    this._osc('triangle', 1760, t + 0.02, 0.1, 0.14);
  }

  // 🎈 мультяшний «поп» — смерть звичайного зомбі
  killPop(vol = 1) {
    const t = this.t;
    const v = Math.min(1, vol);
    this._osc('sine', 300, t, 0.12, 0.3 * v, 80);
    this._noise(t, 0.04, 0.15 * v, 'bandpass', 2500, 2);
  }
  door() { this._noise(this.t, 0.4, 0.3, 'lowpass', 400, 1, 150); }
  repairTick() { this._osc('square', 1200 + Math.random() * 600, this.t, 0.04, 0.08); }

  victory() {
    this.voiceOnce('victory', 6);
    const t = this.t;
    const seq = [60, 64, 67, 72, 67, 72, 76, 79];
    seq.forEach((m, i) => {
      this._osc('triangle', midi(m), t + i * 0.16, 0.4, 0.3);
      this._osc('triangle', midi(m + 12), t + i * 0.16, 0.3, 0.12);
    });
    this._osc('triangle', midi(84), t + seq.length * 0.16, 1.2, 0.35);
  }

  defeat() {
    this.voiceOnce('defeat', 6);
    const t = this.t;
    [55, 51, 48].forEach((m, i) => this._osc('triangle', midi(m), t + i * 0.3, 0.5, 0.3));
  }

  // ---------- озвучка ----------
  // завантажити й закешувати буфер репліки (кешуємо промис, щоб не грузити двічі)
  async _loadVoice(id) {
    if (this._voiceBufs.has(id)) return this._voiceBufs.get(id);
    const p = fetch(`./assets/voice/${getLang()}/${id}.m4a`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
      .then((ab) => this.ctx.decodeAudioData(ab))
      .catch(() => {
        // offline-запобіжник: тихо ковтаємо, але НЕ кешуємо фейл —
        // наступний viклик спробує ще раз (мережа могла повернутись)
        this._voiceBufs.delete(id);
        return null;
      });
    this._voiceBufs.set(id, p);
    return p;
  }

  // проиграти репліку; якщо інша ще звучить — пропустити (не черга!)
  // незавантажена репліка (сценки босів поза VOICE_IDS) граєтся одразу після довантаження
  get voiceBusy() {
    return !!this.storyLine || (this.ctx && this._voiceBusyUntil > this.ctx.currentTime);
  }

  voice(id, vol = 1) {
    if (this.muted || !this.ctx || this.storyLine) return;
    const p = this._voiceBufs.get(id) || this._loadVoice(id);
    p.then((buf) => {
      if (!buf || this.muted || this.voiceBusy) return;
      const s = this.ctx.createBufferSource();
      s.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.value = vol * 0.9;
      s.connect(g).connect(this.sfxGain);
      s.start();
      this._voiceBusyUntil = this.ctx.currentTime + buf.duration + 0.4;
      this._voiceCd.set(id, this.ctx.currentTime); // кулдаун — лише коли РЕАЛЬНО зіграла
    });
  }

  // репліка з персональним кулдауном — щоб Леся не тараторила одну й ту саму фразу
  voiceOnce(id, cdSec = 20, vol = 1) {
    const now = this.ctx ? this.ctx.currentTime : 0;
    if ((this._voiceCd.get(id) ?? -1e9) + cdSec > now) return;
    this.voice(id, vol); // мітку часу ставить voice() у момент старту звуку
  }

  // ---------- музика ----------
  setMode(mode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.bpm = mode === 'battle' ? 132 : mode === 'boss' ? 140 : 92;
  }

  _note(m, t0, dur, vol, type = 'triangle') {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = midi(m);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.musGain);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  _drum(kind, t0) {
    if (!this.ctx) return;
    if (kind === 'kick') {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.frequency.setValueAtTime(120, t0);
      o.frequency.exponentialRampToValueAtTime(40, t0 + 0.12);
      g.gain.setValueAtTime(0.5, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.15);
      o.connect(g).connect(this.musGain);
      o.start(t0); o.stop(t0 + 0.2);
    } else {
      const s = this.ctx.createBufferSource();
      s.buffer = this.noiseBuf; s.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = 6000;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.04);
      s.connect(f).connect(g).connect(this.musGain);
      s.start(t0); s.stop(t0 + 0.08);
    }
  }

  _schedule() {
    if (!this.ctx || !this.mode || this.muted) return;
    const step16 = (60 / this.bpm) / 4;
    if (this.nextT < this.ctx.currentTime) this.nextT = this.ctx.currentTime + 0.05;
    while (this.nextT < this.ctx.currentTime + 0.3) {
      // musStep — наскрізний лічильник, тож номер фрази росте й через зміну режиму:
      // повернувшись у 'calm' після бою, гравець чує НАСТУПНУ варіацію, а не ту саму
      this._playStep(this.musStep % PHRASE_STEPS, this.nextT,
        Math.floor(this.musStep / PHRASE_STEPS));
      this.musStep++;
      this.nextT += step16;
    }
  }

  // варіація фрази для режиму; змінюється лише на межі фрази, тож нота не рветься
  _variant(bank, phrase) {
    const n = bank.order.length;
    return bank.vars[bank.order[(((phrase % n) + n) % n)] % bank.vars.length];
  }

  _playStep(s, t, phrase = 0) {
    const bank = MUSIC[this.mode];
    if (!bank) return;
    const v = this._variant(bank, phrase);
    const bar = Math.floor(s / 16); // 0..3
    const st = s % 16;
    if (bank.theme === 'calm') {
      // спокійна пригодницька тема — A-мінорна пентатоніка
      if (patHit(v.bass, st)) {
        const iv = BASS_INT[v.bass.charAt(st % v.bass.length)] || 0;
        // трохи довше за паузу до наступної ноти — легато, підкладка без дірок
        const dur = patGap(v.bass, st) * ((60 / this.bpm) / 4) * 1.2;
        this._note(v.roots[bar] + iv, t, dur, iv ? 0.12 : 0.22, 'triangle');
      }
      if (v.phr[bar] && v.mel[st] && (!v.skip || (st + bar) % v.skip !== 1)) {
        this._note(v.mel[st] + v.lift[bar], t, v.melDur, 0.1, v.melType);
      }
      if (bank.hat && patHit(v.hat, st)) this._drum('hat', t);
    } else {
      // бойова тема — швидкий пульс
      if (patHit(v.kick, st)) this._drum('kick', t);
      if (patHit(v.hat, st)) this._drum('hat', t);
      if (patHit(v.bass, st)) {
        const iv = BASS_INT[v.bass.charAt(st % v.bass.length)] || 0;
        this._note(bank.root + iv, t, v.bassDur || 0.16, 0.2, 'sawtooth');
      }
      if (v.riff[st] && v.riffBars[bar]) {
        this._note(v.riff[st] + bank.shift, t, v.riffDur || 0.2, 0.12, v.riffType);
      }
    }
  }
}
