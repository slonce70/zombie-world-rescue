// Штаб Рятівника: екран «Моя пригода» — мої цифри, печаті країн, бестіарій, ранг.
// Сцену перегляду створюємо лише для відкритої картки бестіарію.
import { t } from '../i18n.js';
import { openBestiary } from './bestiary.js';
import { BESTIARY_TYPE_IDS } from '../zombies.js';
import { COUNTRIES, CAMPAIGN_ORDER, isCountryOpen } from '../countries.js';
import { goalInfo } from '../shop.js';
import { CHAPTER1, CHAPTER2, CHAPTER2_UNLOCK_COUNTRIES } from '../chapter.js';

const BESTIARY = {
  walker: { icon: '🧟', name: t('Волоцюга'), desc: t('Повільний, зате їх багато!') },
  runner: { icon: '🏃', name: t('Бігун'), desc: t('Мчить на тебе — не лови ґав!') },
  headphones: { icon: '🎧', name: t('Меломан'), desc: t('Навушники на місці! Оглушення на нього не діє.') },
  boxer: { icon: '🥊', name: t('Боксер'), desc: t('Рахуй удари! Кожен третій відкидає тебе назад.') },
  tank: { icon: '🦣', name: t('Здоровань'), desc: t('Великий і живучий, б’є боляче.') },
  stone: { icon: '🪨', name: t('Камʼяний зомбі'), desc: t('Ледве рухається, зате його удар оглушує на пів секунди.') },
  moonbrute: { icon: '🌒', name: t('Місячний велетень'), desc: t('Має 1000 здоров’я, але крокує повільно. Легко оббігти!') },
  shield: { icon: '🛡', name: t('Щитоносець'), desc: t('Ховається за щитом — зайди ззаду!') },
  snowman: { icon: '⛄', name: t('Сніговик'), desc: t('Кидається сніжками!') },
  spitter: { icon: '🤮', name: t('Плювака'), desc: t('Плюється отрутою — ухиляйся.') },
  gunner: { icon: '🔫', name: t('Стрілець'), desc: t('Тримає дистанцію і стріляє.') },
  archer: { icon: '🏰', name: t('Лучник'), desc: t('Вартує замок. Бачить далеко, але з поста не сходить.') },
  ironclad: { icon: '🦾', name: t('Броньовик'), desc: t('Залізний нагрудник, та голова вразлива.') },
  wizard: { icon: '🧙', name: t('Чаклун'), desc: t('Кайтить, ставить собі щит і шпурляє магію — добивай швидко!') },
  mummy: { icon: '🧻', name: t('Мумія'), desc: t('Повільна, але жилава і боляче хапає.') },
  toro: { icon: '🐂', name: t('Торо'), desc: t('Зомбі-бик — розганяється і б’є рогами!') },
  gladiator: { icon: '🛡️', name: t('Гладіатор'), desc: t('Бронзовий шолом, меч і щит — розганяється у випад!') },
  samurai: { icon: '🗡️', name: t('Самурай'), desc: t('Катана, темна броня і швидкий ривок.') },
  terracotta: { icon: '🏺', name: t('Теракотовий воїн'), desc: t('Глиняна броня і спис — розганяється у важкий випад!') },
  imp: { icon: '🧟', name: t('Шкет'), desc: t('Дрібний і дуже швидкий — наздожене будь-кого!') },
  ghost: { icon: '👻', name: t('Привид'), desc: t('Невидимий! Увімкни гаджет Ікс-рей, щоб його побачити.') },
  shaman: { icon: '🪬', name: t('Зомбі-шаман'), desc: t('Воскресає один раз — добий двічі! Може лишити тотем безсмертя.') },
  robot: { icon: '🤖', name: t('Зомбі-робот'), desc: t('Бойовий мех із пілотом-зомбі: меч зблизька, гармата здаля. Коли падає — ВИБУХАЄ! Відскоч.') },
  vampire: { icon: '🧛', name: t('Вампір'), desc: t('Полює вночі, а на світанку втрачає здоров’я.') },
  splitter: { icon: '🪓', name: t('Розділювач'), desc: t('Щойно впаде, на його місці з’являться два прудкі малюки!') },
  exploder: { icon: '💥', name: t('Підривник'), desc: t('Бачиш червоне коло? Мерщій за його межі!') },
  boss: { icon: '👑', name: t('Бос'), desc: t('Велетенський ватажок орди. Переможи — і врятуй країну!') },
  golden: { icon: '🌟', name: t('Золотий зомбі'), desc: t('Тікає від тебе — дожени і отримай джекпот!') },
};

export class RescueHQ {
  constructor(game) { this.game = game; }

  render() {
    const root = document.getElementById('hq-content');
    if (!root) return;
    // ⭐ складність (і пресети, і зірки) живе в одному місці — у Налаштуваннях
    const save = this.game.save;
    const got = BESTIARY_TYPE_IDS.filter((id) => save.bestiary?.[id] > 0).length;
    const title = t('📖 Бестіарій {got}/{tot}', { got, tot: BESTIARY_TYPE_IDS.length });
    const shortcut = `<button class="hq-index-link" type="button" aria-controls="hq-index">
      <b>${title}</b><span>${got || save.bestiary?.golden ? t('Гортай відкриті картки у 3D') : t('Перемагай зомбі, щоб відкривати картки')} ↓</span>
    </button>`;
    root.innerHTML = shortcut + this._goalHtml(save) + this._statsHtml(save)
      + this._adventureHtml(save) + this._chapterHtml(save) + this._bestiaryHtml(save, title);
    root.querySelector('.hq-index-link').onclick = () => {
      const heading = root.querySelector('#hq-index');
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: 'start' });
    };
    const cards = [...root.querySelectorAll('button.hq-beast[data-beast]')];
    const entries = cards.map(({ dataset: { beast: id } }) => ({
      id, ...BESTIARY[id], count: Number(this.game.save.bestiary[id]),
    }));
    cards.forEach((card, i) => card.addEventListener('click', () => {
      this.game.audio.click();
      this.viewer = openBestiary(entries, i);
      this.viewer.addEventListener('close', (e) => {
        if (this.viewer === e.target) this.viewer = null;
      }, { once: true });
    }));
  }

  _goalHtml(save) {
    const gi = goalInfo(this.game);
    if (!gi) return `<h3 class="hq-h">${t('🎯 Моя ціль')}</h3><div class="hq-goal empty">${t('Обери ціль у магазині — тисни 🎯 на товарі, на який збираєш монети.')}</div>`;
    const line = gi.done
      ? t('Можна купити! 🎉')
      : t('Ще {r} монет', { r: gi.remaining });
    const desc = typeof gi.item.desc === 'function' ? gi.item.desc() : gi.item.desc;
    return `<h3 class="hq-h">${t('🎯 Моя ціль')}</h3><div class="hq-goal"><span class="hq-goal-i">${gi.item.icon}</span><div class="hq-goal-b"><div class="hq-goal-n">${gi.item.name}</div><div class="hq-goal-r">${line}</div><div class="hq-goal-d">${desc}</div></div></div>`;
  }

  _statsHtml(save) {
    const s = save.stats || {};
    const rows = [
      ['🧟', t('Зомбі переможено'), s.killed || 0],
      ['🎯', t('Влучань у голову'), s.headshots || 0],
      ['👑', t('Босів переможено'), s.bosses || 0],
      ['🌟', t('Золотих зомбі'), s.golden || 0],
      ['🦙', t('Мегабоксів відкрито'), s.megaboxes || 0],
      ['🔥', t('Найкраще комбо'), s.bestCombo || 0],
    ];
    // 🤝 кооп-перемоги показуємо лише коли вони є — не захаращуємо соло-гравцям
    if ((save.coopWins || 0) > 0) rows.push(['🤝', t('Кооп-перемог'), save.coopWins || 0]);
    let h = `<h3 class="hq-h">${t('🏅 Мої цифри')}</h3><div class="hq-stats">`;
    for (const [i, label, n] of rows) {
      h += `<div class="hq-stat"><span class="hq-stat-i">${i}</span><span class="hq-stat-l">${label}</span><span class="hq-stat-n">${n}</span></div>`;
    }
    h += '</div>';
    const stars = this.game.progress ? this.game.progress.prestigeStars : 0;
    h += `<div class="hq-prestige">${t('🎖️ Ранг Рятівника: {n} ⭐', { n: stars })}</div>`;
    // 🌟 зірки за пожертви рятівнику — окремим рядком, щоб не чіпати обчислюваний престиж
    const donStars = save.donations || 0;
    if (donStars > 0) h += `<div class="hq-prestige">${t('🌟 Зірки пожертв: {n}', { n: donStars })}</div>`;
    return h;
  }

  _adventureHtml(save) {
    let h = `<h3 class="hq-h">${t('🗺️ Моя пригода')}</h3><div class="hq-countries">`;
    for (const id of CAMPAIGN_ORDER) {
      const c = COUNTRIES[id];
      if (!isCountryOpen(save.liberated, id)) { h += `<div class="hq-country locked">❓<div class="hq-c-name">???</div></div>`; continue; }
      const saved = !!(save.liberated && save.liberated[id]);
      const rec = save.records && save.records[id];
      const runs = (save.missionRuns && save.missionRuns[id]) || 0;
      const seals = [saved ? '✅' : '⬜', rec ? '⏱' : '⬜', runs > 0 ? `🔁${runs}` : '⬜'].join(' ');
      h += `<div class="hq-country ${saved ? 'saved' : ''}">${c.flag}<div class="hq-c-name">${c.name}</div><div class="hq-c-seals">${seals}</div></div>`;
    }
    h += '</div>';
    return h;
  }

  _chapterHtml(save) {
    const ch = save.chapter || { p: {}, done: false };
    const p = ch.p || {};
    const doneAll = !!ch.done;
    let h = `<h3 class="hq-h">${t('📖 Глава 1: Я рятівник')} ${doneAll ? '🎖️' : ''}</h3><div class="hq-chapter">`;
    for (const st of CHAPTER1.steps) {
      const done = (p[st.id] || 0) >= st.target;
      const prog = st.target > 1 ? ` (${Math.min(p[st.id] || 0, st.target)}/${st.target})` : '';
      h += `<div class="hq-step ${done ? 'done' : ''}"><span class="hq-st-c">${done ? '✅' : '⬜'}</span><span class="hq-st-i">${st.icon}</span><span class="hq-st-t">${st.title}${prog}</span></div>`;
    }
    h += '</div>';
    if (doneAll) h += `<div class="hq-medal">${t('🎖️ {m} — отримано!', { m: CHAPTER1.medalName })}</div>`;
    const libN = Object.values(save.liberated || {}).filter(Boolean).length;
    const inf = save.infected || {};
    const cleared = Object.keys(inf.cleared || {}).length;
    h += `<h3 class="hq-h">${t('🧟 Глава 2: Заражені країни')} ${inf.done ? '🎖️' : ''}</h3><div class="hq-chapter">`;
    h += `<div class="hq-step ${libN >= CHAPTER2_UNLOCK_COUNTRIES ? 'done' : ''}"><span class="hq-st-c">${libN >= CHAPTER2_UNLOCK_COUNTRIES ? '✅' : '🔒'}</span><span class="hq-st-i">🌍</span><span class="hq-st-t">${t('Звільни {n} країн', { n: CHAPTER2_UNLOCK_COUNTRIES })} (${Math.min(libN, CHAPTER2_UNLOCK_COUNTRIES)}/${CHAPTER2_UNLOCK_COUNTRIES})</span></div>`;
    h += `<div class="hq-step ${cleared >= CHAPTER2.target ? 'done' : ''}"><span class="hq-st-c">${cleared >= CHAPTER2.target ? '✅' : '⬜'}</span><span class="hq-st-i">🧪</span><span class="hq-st-t">${t('Очисти заражені країни')} (${Math.min(cleared, CHAPTER2.target)}/${CHAPTER2.target})</span></div>`;
    h += '</div>';
    if (inf.done) h += `<div class="hq-medal">${t('🎖️ {m} — отримано!', { m: CHAPTER2.medalName })}</div>`;
    return h;
  }

  _bestiaryHtml(save, title) {
    const b = save.bestiary || {};
    // Види для нагород і лічильника одні й ті самі. Золотим може бути звичайний зомбі.
    const card = (id) => {
      const n = Number(b[id]) || 0;
      if (n <= 0) return '<div class="hq-beast locked"><span class="hq-beast-i">❓</span><div class="hq-beast-name">???</div></div>';
      const e = BESTIARY[id];
      return `<button type="button" class="hq-beast" data-beast="${id}" aria-haspopup="dialog">
        <span class="hq-beast-i">${e.icon}</span>
        <span class="hq-beast-name">${e.name}</span>
        <span class="hq-beast-desc">${e.desc}</span>
        <span class="hq-beast-n">${t('переможено {n}', { n })}</span>
      </button>`;
    };
    return `<h3 id="hq-index" tabindex="-1" class="hq-h">${title}</h3>
      <div class="hq-bestiary">${BESTIARY_TYPE_IDS.map(card).join('')}</div>
      <h3 class="hq-h">${t('🌟 Рідкісний варіант')}</h3>
      <div class="hq-bestiary hq-bestiary-bonus">${card('golden')}</div>`;
  }
}
