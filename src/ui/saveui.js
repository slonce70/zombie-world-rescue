// 💾 Панель «Моя гра всюди»: код переїзду на інший пристрій, статус хмари,
// резервна копія файлом. Логіка хмари — у net/cloudsave.js.
//
// Найважливіше тут — крок-попередження перед заміною прогресу. Дитина мусить
// побачити ІМЕННО ТЕ, що зникне (скільки країн, монет, зірок, які улюбленці),
// ДО натискання, а не системний confirm() дрібним шрифтом після. Скасувати
// можна на будь-якому кроці: ✕ панелі і велика кнопка «Ні, залишити цю гру».
import { saveHasProgress, progressLoss } from '../net/cloudsave.js';
import { PETS } from '../characters.js';
import { t } from '../i18n.js';

export class SaveUI {
  constructor(game) {
    this.game = game;
    this._pending = null;   // {run, ask} — заміна, яка чекає на «Так, замінити»
    this._wire();
  }

  _wire() {
    const g = this.game;
    g.cloud.onConflict = () => {
      if (!this._pending && document.getElementById('overlay-progress').classList.contains('show')) this._renderStatus();
    };
    document.getElementById('btn-progress').addEventListener('click', () => {
      g.audio.click();
      document.getElementById('cloud-code').textContent = '';
      document.getElementById('cloud-code-input').value = '';
      document.getElementById('btn-cloud-copy').hidden = true;
      this._hideWarn();
      this._renderStatus();
      g._showOverlay('overlay-progress');
      // відкриття панелі — гарний момент дослати свіжий сейв у хмару
      if (g.cloud.enabled) g.cloud.push().then(() => this._renderStatus());
    });

    document.getElementById('btn-cloud-code').addEventListener('click', async () => {
      g.audio.click();
      const out = document.getElementById('cloud-code');
      const copyBtn = document.getElementById('btn-cloud-copy');
      out.textContent = '…';
      copyBtn.hidden = true;
      const code = await g.cloud.fetchCode();
      if (!code) {
        out.textContent = t('😕 хмара недоступна');
        return;
      }
      out.textContent = `${code.slice(0, 4)}-${code.slice(4)}`;
      copyBtn.hidden = false;
      copyBtn.dataset.code = code;
      this._status(t('🔑 Запиши цей код — саме він поверне твою гру на будь-якому пристрої!'));
    });

    document.getElementById('btn-cloud-copy').addEventListener('click', async () => {
      g.audio.click();
      const code = document.getElementById('btn-cloud-copy').dataset.code || '';
      try {
        await navigator.clipboard.writeText(code);
        this._status(t('📋 Код скопійовано — надішли його собі, щоб не загубити'));
      } catch (e) {
        // без буфера обміну (http, старий браузер) код і так великий на екрані
        this._status(t('Перепиши код з екрана — скопіювати не вийшло'));
      }
    });

    document.getElementById('btn-cloud-claim').addEventListener('click', async () => {
      g.audio.click();
      const inp = document.getElementById('cloud-code-input');
      const code = (inp.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length !== 8) { this._status(t('Код має 8 знаків — перевір і спробуй ще раз')); return; }
      this._status(t('Шукаю твою гру…'));
      const res = await g.cloud.claim(code);
      if (!res || !res.data) { this._status(t('😕 Не знайшов гру за цим кодом')); return; }
      this._askOverwrite(t('Точно замінити цю гру на ту, що за кодом?'), () => {
        if (!g.cloud.adopt(res.data)) this._status(t('😕 Сейв пошкоджений — не можу відновити'));
      });
    });

    document.getElementById('btn-progress-keep').addEventListener('click', () => {
      g.audio.click();
      this._hideWarn();
      this._status(t('👍 Нічого не змінилось — твоя гра на місці'));
    });

    document.getElementById('btn-progress-replace').addEventListener('click', () => {
      g.audio.click();
      const pending = this._pending;
      this._hideWarn();
      if (pending) pending();
    });

    document.getElementById('btn-save-export').addEventListener('click', () => {
      g.audio.click();
      this._download(g.save, 'zr-progres.json');
    });

    const fileInput = document.getElementById('save-file-input');
    document.getElementById('btn-save-import').addEventListener('click', () => {
      g.audio.click();
      fileInput.click();
    });
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!f) return;
      const text = await f.text();
      let parsed = null;
      try { parsed = JSON.parse(text); } catch (e) { /* нижче скажемо */ }
      if (!parsed || typeof parsed !== 'object') { this._status(t('😕 Це не файл прогресу гри')); return; }
      this._askOverwrite(t('Точно замінити цю гру на ту, що у файлі?'), () => {
        // F25: justImported → bootSync зробить імпортований файл найновішим у хмарі,
        // інакше новіший хмарний сейв тихо перезаписав би його після перезавантаження.
        g.cloud.adopt(text, { justImported: true });
      });
    });
  }

  _download(save, filename) {
    const blob = new Blob([JSON.stringify(save)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
    this._status(t('⬇️ Файл збережено — поклади його в надійне місце'));
  }

  // Дві копії можна зберегти у файл ще до вибору. Обидві кнопки заміни
  // використовують те саме попередження з конкретними втратами, що й переїзд.
  _renderConflict() {
    this._comparison?.remove();
    const { cloud, save, audio } = this.game;
    const conflict = cloud.conflict;
    if (!conflict) return;
    const panel = this._comparison = document.createElement('section');
    panel.id = 'progress-conflict';
    panel.className = 'transfer-step';
    const add = (parent, tag, klass, text) => {
      const el = document.createElement(tag);
      el.className = klass;
      el.textContent = text;
      parent.appendChild(el);
      return el;
    };
    add(panel, 'h3', 'step-title', t('ДВІ ВЕРСІЇ ГРИ'));
    add(panel, 'p', 'step-text', t('Обери одну гру для обох пристроїв. Перед вибором можеш зберегти кожну копію у файл.'));
    for (const side of ['local', 'cloud']) {
      const local = side === 'local';
      const copy = local ? save : conflict.save;
      const stats = progressLoss(copy);
      const label = local ? t('На цьому пристрої') : t('У хмарі');
      const summary = add(panel, 'p', 'step-text', `${label} · 🌍 ${stats.countries} · ⭐ ${stats.stars} · 🪙 ${stats.coins} · 🐾 ${stats.pets.length}`);
      summary.id = 'conflict-' + side;
      const row = add(panel, 'div', 'progress-row', '');
      const choose = add(row, 'button', 'btn', local ? t('Залишити гру з пристрою') : t('Залишити гру з хмари'));
      choose.id = 'btn-conflict-' + side;
      choose.setAttribute('aria-describedby', summary.id);
      choose.onclick = () => {
        audio.click();
        const ask = local ? t('Замінити гру в хмарі копією з цього пристрою?') : t('Замінити гру на цьому пристрої копією з хмари?');
        this._askOverwrite(ask, async () => {
          for (const btn of panel.querySelectorAll('button')) btn.disabled = true;
          this._status(t('☁️ Синхронізую з хмарою…'));
          await cloud.resolveConflict(side, conflict);
          this._renderStatus();
        }, local ? conflict.save : null);
      };
      const download = add(row, 'button', 'btn', t('⬇️ Копія у файл'));
      download.id = 'btn-copy-' + side;
      download.setAttribute('aria-label', label + ' · ' + download.textContent);
      download.onclick = () => this._download(copy, `zr-${side}.json`);
    }
    document.getElementById('progress-steps').prepend(panel);
  }

  // 🐾 «які пети» — саме імена, а не кількість: дитині шкода Дружка, а не «3 шт.»
  _petNames(ids) {
    return ids.map((id) => (PETS[id] ? `${PETS[id].icon} ${PETS[id].name}` : id)).join(', ');
  }

  // Рядки втрати: тільки те, що в цьому сейві справді є.
  _lossLines(save = this.game.save) {
    const loss = progressLoss(save);
    const lines = [];
    if (loss.countries > 0) lines.push(t('🌍 Звільнені країни: {n}', { n: loss.countries }));
    if (loss.coins > 0) lines.push(t('🪙 Монети: {n}', { n: loss.coins }));
    if (loss.stars > 0) lines.push(t('⭐ Зірки: {n}', { n: loss.stars }));
    if (loss.pets.length) lines.push(t('🐾 Улюбленці: {list}', { list: this._petNames(loss.pets) }));
    if (!lines.length) lines.push(t('🎒 Усе, що ти тут зібрав'));
    return lines;
  }

  // Крок-попередження. Якщо втрачати нічого — заміна йде одразу, без зайвого страху.
  _askOverwrite(ask, run, replacingCloud = null) {
    if (!replacingCloud && !saveHasProgress(this.game.save)) { run(); return; }
    if (replacingCloud) {
      const text = document.querySelector('#progress-warn .warn-text');
      this._originalWarning = text.textContent;
      text.textContent = t('Якщо залишити гру з цього пристрою, з хмарної копії зникне цей прогрес.');
    }
    const list = document.getElementById('progress-warn-list');
    list.textContent = '';
    for (const line of this._lossLines(replacingCloud || this.game.save)) {
      const li = document.createElement('li');
      li.textContent = line;
      list.appendChild(li);
    }
    document.getElementById('progress-warn-ask').textContent = ask;
    this._pending = run;
    document.getElementById('progress-steps').hidden = true;
    document.getElementById('progress-warn').hidden = false;
    this._status('');
    // 📱 На телефоні (375×812) попередження вище за екран, і кнопка «Так, замінити»
    // лишалась під згином: дитина, яка СПРАВДІ переїжджає, бачила саму лише «Ні»
    // і не розуміла, як завершити. Підкручуємо картку рівно настільки, щоб обидві
    // кнопки були на екрані — вибір мусить бути видимий цілком.
    document.getElementById('btn-progress-replace').scrollIntoView({ block: 'nearest' });
  }

  _hideWarn() {
    if (this._originalWarning) {
      document.querySelector('#progress-warn .warn-text').textContent = this._originalWarning;
      this._originalWarning = null;
    }
    this._pending = null;
    document.getElementById('progress-warn').hidden = true;
    document.getElementById('progress-steps').hidden = false;
  }

  _status(text) {
    document.getElementById('cloud-status').textContent = text;
  }

  // Після запиту оновлюємо тільки статус і порівняння, зберігаємо набраний код.
  _renderStatus() {
    const g = this.game;
    this._renderConflict();
    if (!g.cloud.enabled) { this._status(t('☁️ Хмара вимкнена (тестовий режим)')); return; }
    if (g.cloud.lastFailTs && g.cloud.lastFailTs >= g.cloud.lastOkTs) {
      if (g.cloud.lastFailStatus === 429) {
        this._status(t('☁️ Хмара тимчасово зайнята — прогрес лишився на пристрої, спробуй ще раз трохи пізніше'));
      } else if (g.cloud.lastFailStatus === 409) {
        this._status(t('☁️ Є новіша хмарна копія, але локальний прогрес не перезаписано'));
      } else {
        this._status(t('😕 хмара недоступна'));
      }
      return;
    }
    if (g.cloud.lastOkTs) {
      // не t: затінило б функцію перекладу нижче
      const d = new Date(g.cloud.lastOkTs);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      this._status(t('☁️ Прогрес у хмарі • остання синхронізація {h}:{m}', { h: hh, m: mm }));
    } else {
      this._status(t('☁️ Синхронізую з хмарою…'));
    }
  }
}
