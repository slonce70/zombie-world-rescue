// Локальна режисура Сонячного. Кожен гравець сам обирає, коли пропустити
// сценку. Камера, голос і пропуск не входять до знімка кімнати.
import * as THREE from 'three';
import { getLang, t } from '../i18n.js';

export class SunnyStory {
  constructor(story) {
    this.story = story;
    this.level = story.level;
    this.seen = new Set();
    this.camera = null;
    this.level.bus.on('bossStart', () => this.play('boss'));
  }

  get safe() {
    return this.story.civilians.filter(c => c.state === 'safe').length;
  }

  play(kind) {
    if (this.seen.has(kind)) return;
    this.seen.add(kind);
    const { game, player } = this.level;
    if (player.health <= 0 || game.paused || game.victoryShown) return;
    this.stop();
    const boss = kind === 'boss';
    const tower = kind === 'signal';
    const text = boss ? t('Бос на арені! Захисти Сонячне!')
      : tower ? t('Бачу тебе біля вежі! Віднови сигнал, я допоможу людям на площі.')
        : t('Ми йдемо на площу. До вежі!');
    // На повторі не перехоплюємо камеру й керування.
    if (!tower && this.story.replayNightRaid) {
      this.level.bus.emit('toast', text);
      return;
    }
    const panel = document.createElement('div');
    panel.className = 'sunny-scene';
    panel.dataset.scene = kind;
    panel.innerHTML = `<div class="sunny-caption" role="status"><strong>${t('Медик Олена')}</strong>
      <span>${text}</span></div>`;
    this.panel = panel;
    this.kind = kind;
    this.duration = tower ? 4.8 : boss ? 3.2 : 1.95;
    this.elapsed = 0;
    this.start = performance.now();
    document.body.append(panel);
    if (!tower) {
      this.camera = new THREE.PerspectiveCamera(boss ? 50 : 46, innerWidth / innerHeight, 0.1, player.camera.far);
      this.skip = (e) => {
        if (e.type === 'keydown' && (e.repeat || !['Space', 'KeyE', 'Enter', 'Escape'].includes(e.code))) return;
        e.preventDefault();
        e.stopPropagation();
        this.stop();
      };
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sunny-skip';
      btn.textContent = t('Пропустити') + '  ››';
      btn.onclick = this.skip;
      panel.append(btn);
      window.addEventListener('keydown', this.skip, true);
      window.addEventListener('pointerdown', this.skip, true);
      document.body.classList.add('sunny-cinema');
      this.updateCamera();
    }
    this.speak(text);
  }

  speak(text) {
    const audio = this.level.audio;
    const synth = window.speechSynthesis;
    if (!synth || audio.muted || audio.voiceBusy || !window.SpeechSynthesisUtterance) return;
    const voice = synth.getVoices().find(v => v.localService && v.lang.split(/[-_]/)[0] === getLang());
    if (!voice || synth.speaking) return;
    const line = new SpeechSynthesisUtterance(text);
    line.voice = voice;
    line.lang = voice.lang;
    line.rate = 1.08;
    this.line = audio.storyLine = line;
    line.onend = line.onerror = () => {
      if (this.line === line) this.line = audio.storyLine = null;
    };
    try { synth.speak(line); }
    catch { this.line = audio.storyLine = null; }
  }

  updateCamera() {
    const { world, player, zombies } = this.level;
    const cam = this.camera;
    const k = this.elapsed / this.duration;
    const pan = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.5 : k * k * (3 - 2 * k);
    if (cam.aspect !== player.camera.aspect) {
      cam.aspect = player.camera.aspect;
      cam.updateProjectionMatrix();
    }
    // Поки екран зайнятий, сусідні вороги не можуть скривдити гравця.
    player.respawnProtect = Math.max(player.respawnProtect, 0.12);
    if (this.kind === 'boss') {
      const b = zombies.boss || world.layout.arena;
      const y = world.groundH(b.x, b.z);
      const yaw = zombies.boss?.rig.group.rotation.y || 0;
      const d = (11 - pan * 2) / Math.min(1, cam.aspect * 1.3);
      cam.position.set(b.x - Math.sin(yaw + 0.2) * d, y + 2.2, b.z - Math.cos(yaw + 0.2) * d);
      cam.lookAt(b.x, y + 2.6, b.z);
    } else {
      const { x, z } = world.barnDoorCollider;
      const y = world.groundH(x, z);
      cam.position.set(x + 2.5 + pan * 2.5, y + 2.25, z - 7 - pan * 3);
      cam.lookAt(x, y + 1.2, z - pan * 4);
    }
  }

  update(dt) {
    const { player, world, game } = this.level;
    const p = world.repairPoint;
    if (this.story._activeId === 'ukr-signal' && p && Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 14) {
      this.play('signal');
    }
    if (!this.panel) return;
    this.elapsed = Math.max(this.elapsed + dt, (performance.now() - this.start) / 1000);
    if (this.elapsed >= this.duration || player.health <= 0 || game.victoryShown || game.paused) return this.stop();
    if (this.line && this.level.audio.muted) window.speechSynthesis.cancel();
    if (this.camera) this.updateCamera();
  }

  render(renderer) {
    const { player, scene, world } = this.level;
    // Зберігаємо стан HUD і маяка для повернення у гру. Зелений стовп
    // перед дверима хліва не повинен затуляти людей у крупному плані.
    const visible = player.weaponRoot.visible;
    const beam = this.story.delegate.get('rescue')?.beam?.group;
    const lit = beam?.visible;
    player.weaponRoot.visible = false;
    if (beam) beam.visible = false;
    // Уночі обличчя проти неба ставало суцільним силуетом.
    // На час кадру підсилюємо наявне розсіяне та місячне світло.
    const fill = world.hemi.intensity;
    const moon = world.sun.intensity;
    const night = world.nightK || 0;
    world.hemi.intensity += 1.25 * night;
    world.sun.intensity += 0.84 * night;
    try { renderer.render(scene, this.camera); }
    finally {
      world.hemi.intensity = fill;
      world.sun.intensity = moon;
      player.weaponRoot.visible = visible;
      if (beam) beam.visible = lit;
    }
  }

  stop() {
    if (this.skip) {
      window.removeEventListener('keydown', this.skip, true);
      window.removeEventListener('pointerdown', this.skip, true);
      this.skip = null;
      document.body.classList.remove('sunny-cinema');
    }
    if (this.line) {
      this.level.audio.storyLine = null;
      window.speechSynthesis.cancel();
    }
    this.panel?.remove();
    this.line = this.camera = this.panel = null;
  }
}
