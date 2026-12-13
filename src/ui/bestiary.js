// Тривимірна картка відкритого зомбі. Беремо ігровий ріг без AI, світу та нагород.
import { createStage, bindStageControls } from './modelStage.js';
import { makeZombie, makeBoss, makeShieldMesh, updateRig, toonMat } from '../characters.js';
import { RNG } from '../utils.js';
import { t } from '../i18n.js';

function makeModel(id) {
  const rig = id === 'boss' ? makeBoss('king') : makeZombie(id === 'golden' ? 'walker' : id, new RNG(723));
  // У грі ці деталі додає Zombies.spawn уже після клонування ріга.
  if (id === 'shield' || id === 'wizard' || id === 'robot') {
    const shield = makeShieldMesh().group;
    if (id === 'robot') {
      shield.scale.setScalar(1.8);
      shield.position.set(0, 1.35, -0.78);
    } else shield.position.set(0, 1.05, -0.62);
    rig.body.add(shield);
  }
  if (id === 'golden') {
    const gold = toonMat(0xffd23f, 0xcc8800, 0.35);
    rig.group.traverse((o) => { if (o.isMesh) o.material = gold; });
  }
  rig.anim.speed = 4.4;
  rig.anim.phase = 1.2;
  updateRig(rig, 0);
  return rig;
}

export function openBestiary(entries, index) {
  const active = document.querySelector('.beast-view[open]');
  if (active) return active;
  const dialog = document.createElement('dialog');
  dialog.className = 'beast-view';
  dialog.setAttribute('aria-labelledby', 'beast-title');
  dialog.setAttribute('aria-describedby', 'beast-desc');
  dialog.innerHTML = `
    <header class="beast-head">
      <span class="beast-index"></span>
      <h2 class="beast-title" id="beast-title" aria-live="polite"></h2>
      <button type="button" class="beast-close" aria-label="${t('Закрити')}">×</button>
    </header>
    <div class="beast-stage">
      <canvas class="beast-canvas" tabindex="0" aria-describedby="beast-hint" aria-keyshortcuts="ArrowLeft ArrowRight Space"></canvas>
      <button type="button" class="beast-prev" aria-label="${t('Попередній зомбі')}">‹</button>
      <button type="button" class="beast-next" aria-label="${t('Наступний зомбі')}">›</button>
      <span class="beast-hint" id="beast-hint">${t('Потягни, щоб обертати')}</span>
    </div>
    <div class="beast-info">
      <p class="beast-desc" id="beast-desc"></p>
      <div class="beast-foot">
        <span class="beast-count"></span>
        <button type="button" class="beast-motion" aria-pressed="false">▶ ${t('Біг')}</button>
      </div>
    </div>`;
  const part = (name) => dialog.querySelector('.beast-' + name);
  const canvas = part('canvas'), motion = part('motion');
  const prev = part('prev'), next = part('next');
  document.body.append(dialog);
  dialog.showModal();

  let stage;
  try {
    stage = createStage(canvas, makeModel);
  } catch {
    part('hint').textContent = t('3D-перегляд недоступний');
    canvas.hidden = motion.hidden = true;
  }
  function show(delta) {
    index = (index + delta + entries.length) % entries.length;
    const entry = entries[index];
    dialog.dataset.beast = entry.id;
    part('title').textContent = entry.name;
    part('desc').textContent = entry.desc;
    part('count').textContent = t('переможено {n}', { n: entry.count });
    part('index').textContent = `${index + 1} / ${entries.length}`;
    canvas.setAttribute('aria-label', entry.name);
    stage?.show(entry.id);
  }
  prev.disabled = next.disabled = entries.length === 1;
  prev.onclick = () => show(-1);
  next.onclick = () => show(1);
  if (stage) bindStageControls(stage, canvas, motion);
  dialog.onkeydown = (event) => {
    // Не передаємо Escape і Tab контролеру гри за діалогом.
    event.stopPropagation();
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const dir = event.key === 'ArrowLeft' ? -1 : 1;
      if (entries.length > 1) show(dir);
    }
  };
  part('close').onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  };
  dialog.onclose = () => {
    stage?.dispose();
    dialog.remove();
  };
  show(0);
  return dialog;
}
