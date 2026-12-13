// UI кооперативу: модалка «Грати разом» і лобі кімнати.
// Потік: нік (раз) → панель з кнопками ліворуч і «життям» праворуч —
// лічильник онлайна, хто в мережі, відкриті кімнати з кнопкою «Зайти» без кода.
import { CoopSession, loadNick, saveNick, cleanNick, PING_PHRASES, COOP_ROLE_IDS, coopRoleIcon } from '../net/coop.js';
import { t } from '../i18n.js';
import { nickIsBad } from '../../worker/nick.mjs';
import { LobbyClient } from '../net/lobby.js';
import { COUNTRIES, CAMPAIGN_ORDER, isCountryOpen } from '../countries.js';
import { HERO_SKINS } from '../characters.js';
import { liberatedCount, hasLiberated } from '../net/cloudsave.js';
import { frontCountryState, frontStageConfig } from '../worldfront.js';
import { frontStageLabel } from './frontui.js';
import { frontCountryCopy } from './frontcopy.js';
import { specialistRank } from '../specialists.js';
import { shareLink } from './share.js';
import { inviteCardText, prepareCard, shareCard } from './sharecard.js';

const PUBLIC_KEY = 'zr-public';
const MODE_ICON = {
  campaign: '🎯', storm: '⛈️', arena: '👑', 'friendly-knockout': '🤝',
  'friendly-defense': '🛡️', 'friendly-zone-defense': '⭕', 'weekly-coop': '🗓️',
  radiation: '☢️', turretwar: '🗼', worldboss: '🌋',
  expedition: '🧭',
};

export class CoopUI {
  constructor(game) {
    this.game = game;
    this.session = new CoopSession(game);
    this.lobbyNet = new LobbyClient(game);
    const $ = (id) => document.getElementById(id);
    this.el = {
      open: $('btn-coop'),
      modal: $('overlay-coop'),
      stepNick: $('coop-step-nick'),
      stepMain: $('coop-step-main'),
      nick: $('coop-nick'),
      nickBtn: $('btn-coop-nick'),
      nickErr: $('coop-nick-error'),
      meNick: $('coop-me-nick'),
      rename: $('btn-coop-rename'),
      create: $('btn-coop-create'),
      join: $('btn-coop-join'),
      code: $('coop-code'),
      err: $('coop-error'),
      pub: $('coop-public'),
      onlineN: $('coop-online-n'),
      todayN: $('coop-today-n'),
      top3: $('coop-top3'),
      rooms: $('coop-rooms'),
      players: $('coop-players'),
      lobby: $('overlay-lobby'),
      lobbyCode: $('lobby-code'),
      lobbyPubRow: $('lobby-public-row'),
      lobbyPub: $('lobby-public'),
      roster: $('lobby-roster'),
      roles: $('lobby-roles'),
      countries: $('lobby-countries'),
      modes: $('lobby-modes'),
      front: $('btn-lobby-front'),
      frontSummary: $('lobby-front-summary'),
      ready: $('btn-lobby-ready'),
      start: $('btn-lobby-start'),
      leave: $('btn-lobby-leave'),
      invite: $('btn-coop-invite'),
      inviteCard: $('btn-coop-card'),
      hint: $('lobby-hint'),
    };

    // публічність кімнати — запам'ятовуємо вибір
    this.publicOn = this._loadPublic();
    this.el.pub.checked = this.publicOn;
    this.el.lobbyPub.checked = this.publicOn;

    // 🟢 лобі-сервіс: що анонсуємо і куди малюємо
    this.lobbyNet.getRoom = () => this._roomAnnounce();
    this.lobbyNet.onUpdate = (d) => this._renderSide(d);

    this.el.open.addEventListener('click', () => {
      game.audio.click();
      this.frontEntry = false;
      this._openCoop();
    });
    document.querySelectorAll('[data-close="overlay-coop"]').forEach((b) =>
      b.addEventListener('click', () => {
        game._hideOverlay('overlay-coop');
        this._syncPolling();
      }));

    // крок 1: нік
    const acceptNick = () => this._acceptNick();
    this.el.nickBtn.addEventListener('click', acceptNick);
    this.el.nick.addEventListener('keydown', (e) => { if (e.key === 'Enter') acceptNick(); });
    this.el.rename.addEventListener('click', () => {
      game.audio.click();
      this._showStep('nick');
    });

    // крок 2: створити / зайти
    this.el.create.addEventListener('click', () => this._create());
    this.el.join.addEventListener('click', () => this._join());
    this.el.code.addEventListener('keydown', (e) => { if (e.key === 'Enter') this._join(); });
    this.el.code.addEventListener('input', () => {
      this.el.code.value = this.el.code.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    });
    const onPub = (checked) => {
      this.publicOn = checked;
      this.el.pub.checked = checked;
      this.el.lobbyPub.checked = checked;
      this._savePublic(checked);
      this.lobbyNet.refresh();
    };
    this.el.pub.addEventListener('change', () => onPub(this.el.pub.checked));
    this.el.lobbyPub.addEventListener('change', () => { game.audio.click(); onPub(this.el.lobbyPub.checked); });

    this.el.invite.addEventListener('click', () => this._shareInvite());
    this.el.inviteCard.addEventListener('click', () => this._shareInviteCard());

    this.el.start.addEventListener('click', () => {
      if (this.session.role === 'host') {
        game.audio.click();
        if (this.session.mode === 'front') {
          const config = frontStageConfig(this.session.frontSnapshot());
          if (config) this.session.startFrontStage(config.countryId, config.modeOpts, config.operation);
        } else this.session.startLevel();
      }
    });
    this.el.ready.addEventListener('click', () => {
      game.audio.click();
      const mine = this.session.roster.get(this.session.myPid);
      this.session.setMyReady(!(mine && mine.ready));
    });
    this.el.front.addEventListener('click', () => {
      if (this.session.role !== 'host') return;
      game.audio.click();
      game.openFront();
    });
    this.el.leave.addEventListener('click', () => {
      game.audio.click();
      const code = this.session.role === 'host' ? this.session.room : null;
      this.session.leave();
      game._hideOverlay('overlay-lobby');
      if (code) this.lobbyNet.announceClose(code);
      this._syncPolling();
    });

    this.session.onRoster = () => {
      this._renderLobby();
      this.updateRoomChip();
      this.lobbyNet.refresh();
    };
    this.session.onCfg = () => this._renderLobby();
    this.session.onStarted = () => {
      game._hideOverlay('overlay-lobby');
      game._hideOverlay('overlay-net-wait');
      this.updateRoomChip();
      const n = this.session.roster.size;
      if (n > 1) game.hud.toast(t('⚔️ Вас {n} — зомбі сильніші ×{n}! Тримайтесь разом!', { n }));
      this.lobbyNet.refresh(); // у списку кімнат стане «⚔️ у грі»
    };
    // гість більше не заручник мовчазного хоста: з очікування можна вийти
    const netLeave = document.getElementById('btn-net-leave');
    if (netLeave) {
      netLeave.addEventListener('click', () => {
        game._hideOverlay('overlay-net-wait');
        this.session.leave();
        if (game.state === 'level') game.endLevel();
        game.hud.toast(t('🚪 Ти вийшов з кімнати'));
        this._syncPolling();
        this.updateRoomChip();
      });
    }
    this.session.onEnd = (reason, wasLevel) => {
      game._hideOverlay('overlay-lobby');
      if (wasLevel && game.state === 'level') {
        game.endLevel();
      }
      const msgs = {
        hostgone: t('😴 Хост закрив гру — кімнати більше немає'),
        lost: t('📡 Звʼязок втрачено'),
        closed: t('🚪 Кімнату закрито'),
      };
      game.hud.toast(msgs[reason] || t('🚪 Кімнату закрито'));
      this._syncPolling();
    };

    // швидкий вхід для тестів: ?coophost / ?coopjoin=CODE (&nick=)
    const params = game.params;
    if (params.has('coophost')) {
      this._autoHost(params.get('nick') || t('Хост'));
    } else if (params.get('coopjoin')) {
      this._autoJoin(params.get('coopjoin'), params.get('nick') || loadNick() || t('Гість'), params.get('from'));
    }
  }

  // ---------- 📨 поклич друга ----------
  // Лінк на цю ж гру з кодом кімнати — друг тисне й одразу заходить (?coopjoin=CODE).
  // 🎁 v780: `&from=НІК` — хто покликав. Живе лише в самому посиланні й у памʼяті кімнати:
  // хост звіряє його зі своїм ніком і дарує яйце обом (раз на кімнату). Ніде не зберігається.
  _inviteUrl(code) {
    const me = cleanNick(this.session.nick || loadNick());
    return location.origin + location.pathname + '?coopjoin=' + encodeURIComponent(code)
      + (me ? '&from=' + encodeURIComponent(me) : '');
  }

  async _shareInvite() {
    const code = this.session && this.session.room;
    if (!code) return; // нема кімнати → нічого не робимо
    this.game.audio.click();
    // спільний фолбек share → clipboard → тост живе в ui/share.js
    await shareLink(this.game, {
      text: t('Гайда грати разом проти зомбі! 🧟 Тисни — і ти в моїй грі:'),
      url: this._inviteUrl(code),
    });
  }

  // 🖼️ Та сама механіка, але картинкою: код кімнати великими літерами + посилання.
  // Малювання й фолбек — спільні з листівкою перемоги (ui/sharecard.js).
  async _shareInviteCard() {
    const code = this.session && this.session.room;
    if (!code) return; // нема кімнати → нічого не робимо
    this.game.audio.click();
    const btn = this.el.inviteCard;
    btn.disabled = true; // PNG кодується не миттєво — не даємо натиснути двічі
    // готова листівка з _openLobby; якщо кімната встигла змінитись — малюємо на місці
    const ready = this._inviteCard;
    const card = ready && ready.headline === String(code).trim().toUpperCase()
      ? ready : this._inviteCardText(code);
    try {
      await shareCard(this.game, card);
    } finally { btn.disabled = false; }
  }

  // ---------- публічність ----------
  _loadPublic() {
    try { return localStorage.getItem(PUBLIC_KEY) === '1'; } catch (e) { return false; }
  }

  _savePublic(on) {
    try { localStorage.setItem(PUBLIC_KEY, on ? '1' : '0'); } catch (e) { /* ignore */ }
  }

  // що розповідаємо світу: хост публічної кімнати — її стан, решта — лише присутність
  _roomAnnounce() {
    const s = this.session;
    if (s.role !== 'host' || !s.room || !this.publicOn) return null;
    return {
      code: s.room, mode: s.mode, country: s.countryId,
      n: s.roster.size, state: s.state === 'level' ? 'game' : 'lobby',
      build: window.__APP_VERSION,
    };
  }

  // 🤝 чип у HUD: код кімнати + скільки нас (видно всім — клич друзів просто в бою)
  updateRoomChip() {
    const el = document.getElementById('coop-room');
    if (!el) return;
    const s = this.session;
    const show = s.state === 'level' && !!s.room;
    el.style.display = show ? '' : 'none';
    document.getElementById('hud').classList.toggle('has-room',show);
    if (show) {
      const n = s.roster.size;
      const label = this._esc(t('Пінг команді'));
      const share = this._esc(t('Поділитися посиланням на кімнату'));
      const code = this._esc(s.room);
      // Сусідні кнопки мають окремі зони дотику та працюють із клавіатури.
      el.innerHTML = `<button type="button" class="coop-room-ping" data-ping aria-label="${label} · ${code} · ${n}/4">
        <span class="room-label">${t('🤝 Код:', {})}</span><b>${code}</b>
        <span class="room-size">${n}/4${n > 1 ? ` · 🧟×${n}` : ''}</span></button>
        <button type="button" class="coop-room-share" data-share="1" aria-label="${share}">📤</button>`;
    }
    if (!this._chipPingWired) {
      this._chipPingWired = true;
      el.title = t('Пінг команді');
      el.addEventListener('click', (e) => {
        if (e.target && e.target.closest && e.target.closest('[data-share]')) {
          e.stopPropagation();
          this._shareInvite(); // сам грає audio.click()
          return;
        }
        if (this.session.state === 'level') this.openPingWheel();
      });
    }
  }

  // 📣 колесо стікерів: 12 фіксованих з PING_PHRASES, клік → sendPing + закрити.
  // Сітка 3×4 (див. #ping-wheel у styles.css): велика емодзі, підпис дрібним під нею —
  // щоб влізло в телефон без скролу і читалось без читання.
  openPingWheel() {
    if (this.session.state !== 'level') return;
    const wheel = document.getElementById('ping-wheel');
    if (!wheel) return;
    this.game.audio.click();
    let html = '';
    PING_PHRASES.forEach((p, i) => {
      html += `<button class="ping-btn" data-i="${i}"><i>${p.icon}</i>${this._esc(p.text)}</button>`;
    });
    wheel.innerHTML = html;
    wheel.querySelectorAll('.ping-btn').forEach((b) => {
      b.addEventListener('click', () => {
        this.session.sendPing(b.dataset.i | 0);
        this.game._hideOverlay('overlay-ping');
      });
    });
    this.game._showOverlay('overlay-ping');
  }

  // пінгуємо, поки видно модалку або жива сесія
  _syncPolling() {
    const modalOpen = this.el.modal.classList.contains('show');
    if (modalOpen || this.session.state !== 'idle') this.lobbyNet.start();
    else this.lobbyNet.stop();
  }

  // ---------- кроки модалки ----------
  _openCoop() {
    this._err('');
    this.el.code.value = '';
    const nick = cleanNick(loadNick());
    this._showStep(nick.length >= 2 ? 'main' : 'nick');
    this.game._showOverlay('overlay-coop');
    this._syncPolling();
  }

  openForFront() {
    this.frontEntry = true;
    if (this.session.role === 'host' && this.session.state === 'lobby') {
      this.session.setMode('front');
      this.session.syncFront(this.game.save.front);
      this.frontEntry = false;
      this._openLobby();
      return;
    }
    this._openCoop();
  }

  _showStep(step) {
    const nick = cleanNick(loadNick());
    this.el.stepNick.style.display = step === 'nick' ? '' : 'none';
    this.el.stepMain.style.display = step === 'main' ? '' : 'none';
    if (step === 'nick') {
      this.el.nick.value = nick;
      this.el.nickErr.style.display = 'none';
      setTimeout(() => this.el.nick.focus(), 50);
    } else {
      this.el.meNick.textContent = nick;
      this._renderSide(this.lobbyNet.data);
    }
  }

  _acceptNick() {
    // 🧼 безпека дітей: лайку в ніку не приймаємо тихо — просимо обрати інший
    if (nickIsBad(this.el.nick.value)) {
      this.el.nickErr.textContent = t('Обери, будь ласка, інший нік 🙂');
      this.el.nickErr.style.display = 'block';
      return;
    }
    const nick = cleanNick(this.el.nick.value);
    if (nick.length < 2) {
      this.el.nickErr.textContent = t('Введи нік (хоча б 2 символи) 😊');
      this.el.nickErr.style.display = 'block';
      return;
    }
    saveNick(nick);
    this.game.audio.click();
    this._showStep('main');
    this.lobbyNet.refresh(); // одразу показатись у списку з новим ніком
  }

  // ---------- права панель: онлайн ----------
  _renderSide(d) {
    if (!this.el.modal.classList.contains('show')) return;
    const esc = (x) => this._esc(x);
    if (!d) {
      this.el.onlineN.textContent = '—';
      if (this.el.todayN) this.el.todayN.textContent = '—';
      if (this.el.top3) this.el.top3.innerHTML = '';
      this.el.rooms.innerHTML = t('<div class="coop-side-empty">📡 Сервер недоступний — перевір інтернет</div>');
      this.el.players.innerHTML = '';
      return;
    }
    this.el.onlineN.textContent = d.online;
    if (this.el.todayN) this.el.todayN.textContent = d.today != null ? d.today : '—';

    // 🏆 «Сьогодні найкращі»: топ-3 штормових результатів за добу
    if (this.el.top3) {
      const top3 = Array.isArray(d.top3) ? d.top3 : [];
      if (top3.length) {
        const medal = ['🥇', '🥈', '🥉'];
        let th = `<div class="coop-side-title">${t('🏆 Сьогодні найкращі')}</div>`;
        top3.forEach((e, i) => {
          th += `<div class="coop-top3-row"><span class="ct3-medal">${medal[i] || `${i + 1}.`}</span>`
            + `<span class="ct3-nick">${esc(e.nick)}</span>`
            + `<span class="ct3-score">${t('хвиля {s}', { s: e.score | 0 })}</span></div>`;
        });
        this.el.top3.innerHTML = th;
      } else {
        this.el.top3.innerHTML = '';
      }
    }

    // кімнати: лише сумісні з нашою версією і не наша власна
    const build = window.__APP_VERSION;
    const myNick = cleanNick(loadNick());
    const rooms = (d.rooms || []).filter((r) => r.build === build && r.code !== this.session.room);
    let rh = '';
    for (const r of rooms) {
      const c = COUNTRIES[r.country];
      const where = r.mode === 'arena' ? t('Арена') : c ? `${c.flag} ${c.name}` : '🌍'; // невідома country — нейтральний глобус (сирий id дітям не показуємо)
      const full = r.n >= 4;
      rh += `<div class="coop-room">
        <span class="cr-mode">${MODE_ICON[r.mode] || '🎯'}</span>
        <span class="cr-info"><b>${esc(r.host)}</b><small>${where} · ${r.state === 'game' ? t('⚔️ у грі') : t('🛋️ збирається')}</small></span>
        <span class="cr-n">${r.n}/4</span>
        <button class="btn cr-join" data-code="${esc(r.code)}" ${full ? 'disabled' : ''}>${full ? t('Повна') : t('Зайти')}</button>
      </div>`;
    }
    if (!rh) rh = t('<div class="coop-side-empty">Поки немає відкритих кімнат.<br>Створи свою — і на тебе чекатимуть! 🏠</div>');
    this.el.rooms.innerHTML = rh;
    this.el.rooms.querySelectorAll('.cr-join:not([disabled])').forEach((b) =>
      b.addEventListener('click', () => {
        this.game.audio.click();
        this._join(b.dataset.code);
      }));

    // гравці + короткі профілі
    let ph = '';
    const profiles = Array.isArray(d.profiles)
      ? d.profiles
      : (d.players || []).map((nick) => ({ nick, countries: 0, coins: 0, crystals: 0, kills: 0, star: 1, prestige: 0, title: '' }));
    for (let i = 0; i < profiles.length; i++) {
      const p = profiles[i];
      const me = p.nick === myNick;
      ph += `<div class="coop-player ${me ? 'me' : ''}">
        <span class="cp-main"><span class="cp-nick">${esc(p.nick)}${me ? t(' (ти)') : ''}</span>${p.title ? `<span class="cp-title">${esc(p.title)}</span>` : ''}</span>
        <button class="cp-profile" data-i="${i}">${t('Профіль')}</button>
      </div>`;
      if (this._profileNick === p.nick) ph += this._profileHtml(p);
    }
    this.el.players.innerHTML = ph || t('<div class="coop-side-empty">Тут зʼявляться гравці онлайн</div>');
    this.el.players.querySelectorAll('.cp-profile').forEach((b) => {
      b.addEventListener('click', () => {
        const p = profiles[b.dataset.i | 0];
        this.game.audio.click();
        this._profileNick = this._profileNick === p.nick ? null : p.nick;
        this._renderSide(this.lobbyNet.data);
      });
    });
  }

  _profileHtml(p) {
    const star = Math.max(1, Math.min(40, p.star | 0));
    const prestige = Math.max(0, p.prestige | 0);
    const starText = prestige > 0 ? `${star} · ${t('Ранг Рятівника')} ${prestige}` : `${star}`;
    return `<div class="coop-profile">
      <div>🌍 ${t('Звільнені країни')}: <b>${p.countries | 0}</b></div>
      <div>🪙 ${t('Монети')}: <b>${p.coins | 0}</b></div>
      <div>💎 ${t('Кристали')}: <b>${p.crystals | 0}</b></div>
      <div>🧟 ${t('Зомбі вбито')}: <b>${p.kills | 0}</b></div>
      <div>⭐ ${t('Зоряний шлях')}: <b>${starText}</b></div>
    </div>`;
  }

  // ---------- вхід у кімнату ----------
  async _autoHost(nick) {
    try {
      saveNick(cleanNick(nick) || t('Хост'));
      const code = await this.session.create(nick);
      this._openLobby();
      this._syncPolling();
      console.log('[coop] room', code);
    } catch (e) { console.error('coophost failed', e); }
  }

  async _autoJoin(code, nick, from = null) {
    try {
      const clean = cleanNick(nick);
      // 🎁 хто покликав — тільки для hello цієї кімнати (session._reset її стирає)
      this.session.invitedBy = cleanNick(from) || null;
      await this.session.join(code.toUpperCase(), clean.length >= 2 ? clean : t('Гість'));
      this._openLobby();
      this._syncPolling();
    } catch (e) {
      // Посилання-запрошення минає звичайний крок введення коду.
      // У разі відмови показуємо ту саму причину й можливість повторити.
      this._openCoop();
      this.el.code.value = code.toUpperCase();
      this._err(this._connErr(e));
    }
  }

  _err(text) {
    this.el.err.textContent = text;
    this.el.err.style.display = text ? 'block' : 'none';
  }

  _myNick() {
    const nick = cleanNick(loadNick());
    if (nick.length < 2) { this._showStep('nick'); return null; }
    return nick;
  }

  async _create() {
    const nick = this._myNick();
    if (!nick) return;
    this._err('');
    this.el.create.disabled = true;
    this.el.create.textContent = t('⏳ Створюємо…');
    try {
      await this.session.create(nick);
      if (this.frontEntry) {
        this.session.mode = 'front';
        this.session.syncFront(this.game.save.front);
        this.frontEntry = false;
      }
      this.game._hideOverlay('overlay-coop');
      this._openLobby();
      this.lobbyNet.refresh(); // публічна кімната одразу в списку
      this.game.audio.mission();
    } catch (e) {
      this._err(this._connErr(e));
    } finally {
      this.el.create.disabled = false;
      this.el.create.textContent = t('🏠 СТВОРИТИ КІМНАТУ');
    }
  }

  async _join(codeArg) {
    const nick = this._myNick();
    if (!nick) return;
    const code = (codeArg || this.el.code.value).trim().toUpperCase();
    if (code.length < 4) { this._err(t('Введи код кімнати з 4 літер')); return; }
    this._err('');
    this.el.join.disabled = true;
    this.el.join.textContent = t('⏳ Заходимо…');
    try {
      await this.session.join(code, nick);
      this.frontEntry = false;
      this.game._hideOverlay('overlay-coop');
      this._openLobby();
      this.game.audio.mission();
    } catch (e) {
      this._err(this._connErr(e));
    } finally {
      this.el.join.disabled = false;
      this.el.join.textContent = t('🚪 ЗАЙТИ');
    }
  }

  _connErr(e) {
    const m = String(e && e.message || e);
    if (m === 'norelay') {
      // 🤝 F15: дитині — дружнє повідомлення; технічну деталь лишаємо в консолі для дорослих
      console.warn('[coop] norelay: deploy worker/ and set its address in src/net/transport.js (see README)');
      return t('🤝 Гра разом поки недоступна');
    }
    if (m === 'noroom') return t('Кімнати з таким кодом немає 🤔 Перевір код!');
    if (m === 'full') return t('Кімната вже повна (4 гравці) 😅');
    if (m === 'taken') return t('Спробуй ще раз — код зайнятий');
    if (m.startsWith('build:')) return t('У вас різні версії гри! Онови сторінку: Ctrl(⌘)+Shift+R');
    if (m === 'timeout' || m === 'closed' || m === 'badurl') return t('Не вдалося звʼязатися з сервером 📡 Перевір інтернет');
    return t('Щось пішло не так… Спробуй ще раз');
  }

  _openLobby() {
    this._renderLobby();
    this.game._showOverlay('overlay-lobby', this.el.open);
    this._syncPolling();
    // 🖼️ листівку-запрошення малюємо вже тут (фоном) — на тапі кнопки має лишитись
    // самий navigator.share, інакше Safari/iOS втрачає жест користувача
    const code = this.session && this.session.room;
    this._inviteCard = code ? prepareCard(this._inviteCardText(code)) : null;
  }

  _inviteCardText(code) {
    return inviteCardText({ code, nick: loadNick(), url: this._inviteUrl(code) });
  }

  _renderLobby() {
    const s = this.session;
    if (s.state === 'idle') return;
    this.el.lobbyCode.textContent = s.room || '';
    const isHost = s.role === 'host';
    this.el.lobbyPubRow.style.display = isHost ? '' : 'none';

    // ростер
    let html = '';
    for (const [pid, r] of s.roster) {
      const skin = HERO_SKINS[r.skin] ? HERO_SKINS[r.skin].icon : '🙂';
      const roleIcon = coopRoleIcon(r.role); // 🎭 емодзі ролі біля ніка
      const roleRank = r.role ? ` · ${t('Ранг')} ${r.rank || 1}` : '';
      html += `<div class="lobby-player ${pid === s.myPid ? 'me' : ''}">
        <span class="lp-skin">${skin}</span>
        <span class="lp-nick">${roleIcon ? roleIcon + ' ' : ''}${this._esc(r.nick || '...')}</span>
        <span class="lp-role">${r.ready ? '✅' : '○'} ${pid === 1 ? t('👑 хост') : ''}${roleRank}</span>
      </div>`;
    }
    for (let i = s.roster.size; i < 4; i++) {
      html += t('<div class="lobby-player empty"><span class="lp-skin">➕</span><span class="lp-nick">вільне місце</span></div>');
    }
    this.el.roster.innerHTML = html;

    const frontRun = s.mode === 'front' ? s.frontSnapshot() : null;
    const frontConfig = frontRun ? frontStageConfig(frontRun) : null;
    const frontOperation = frontRun && frontRun.active
      ? frontRun.board.find((entry) => entry.id === frontRun.active.operationId) : null;
    const owner = s.roster.get(1);
    if (frontConfig && frontOperation) {
      const country = COUNTRIES[frontConfig.countryId];
      const countryState = frontCountryCopy(frontCountryState(frontRun, frontConfig.countryId), country?.name || frontConfig.countryId).label;
      this.el.frontSummary.innerHTML = `<strong>${t('Світ хоста: {n}', { n: this._esc(owner && owner.nick || t('Хост')) })}</strong>`
        + `<span>${this._esc(country ? `${country.flag} ${country.name}` : frontConfig.countryId)} · ${countryState}</span>`
        + `<span>${t('Етап {n}/3', { n: frontRun.active.stage + 1 })} · ${t('Ціль: {objective}', { objective: t(frontStageLabel(frontConfig.missionPreset)) })}</span>`;
    }
    this.el.frontSummary.hidden = !frontConfig;

    // 🏘️ карта спільноти: кімната бачить лише ID і ревізію — ні карти, ні автора
    const communityLine = document.getElementById('lobby-community');
    if (communityLine) {
      const cm = s.mode === 'community-map' ? s.communityMap : null;
      communityLine.textContent = cm
        ? t('🏘️ Карта спільноти #{id} · ревізія {r}', { id: cm.id, r: cm.revision })
        : '';
      communityLine.hidden = !cm;
    }

    // 🎭 ряд вибору ролі (спільний для хоста і гостя): guard/medic/scout + «без ролі»
    this._renderRoles(s);

    // режим
    const save = this.game.save;
    const anyLib = liberatedCount(save.liberated) > 0;
    let mh = '';
    // 🗓️ командне випробування тижня: реальний режим цього тижня — у назві рядка
    const wkCoopMode = this.game.weeklyCoopModeId ? this.game.weeklyCoopModeId() : null;
    for (const [mid, label] of [
      ['campaign', t('🎯 Кампанія')],
      ['expedition', t('🧭 Експедиція')],
      ['storm', t('⛈️ Шторм')],
      ['friendly-knockout', t('🤝 Дружній нокаут')],
      ['friendly-defense', t('🛡️ Дружня оборона')],
      ['friendly-zone-defense', t('⭕ Дружня оборона в зоні')],
      ['radiation', t('☢️ Радіація')],
      ['turretwar', t('🗼 Оборона турелі')],
      ['worldboss', t('🌋 Світовий бос')],
      ['arena', t('👑 Арена')],
      ['weekly-coop', t('🗓️ Командний тиждень: {i} 💎', { i: MODE_ICON[wkCoopMode] || '🎲' })],
    ]) {
      const sel = s.mode === mid;
      // 🔓 доступ до режимів більше не залежить від кількості звільнених країн —
      // соло-каталог і лобі мусять збігатися, інакше режим «є соло, але закритий разом».
      // Лишається тільки тижнева нагорода: вона прив'язана до першої перемоги.
      const locked = isHost && mid === 'weekly-coop' && !anyLib;
      mh += `<button type="button" class="lobby-mode ${sel ? 'sel' : ''} ${isHost && !locked ? 'pick' : ''} ${locked ? 'locked' : ''}" data-mode="${mid}" aria-pressed="${sel}" ${!isHost || locked ? 'disabled' : ''}>${label}${locked ? ' 🔒' : ''}</button>`;
    }
    this.el.modes.innerHTML = mh;
    document.getElementById('lobby-mode-section').hidden = s.mode === 'front';
    this.el.modes.hidden = s.mode === 'front';
    if (isHost) {
      this.el.modes.querySelectorAll('.lobby-mode.pick').forEach((el) => {
        el.addEventListener('click', () => {
          this.game.audio.click();
          s.setMode(el.dataset.mode);
          // шторм лише на звільнених — перескакуємо, якщо поточна не пасує
          // (weekly-coop у тиждень Шторму — те саме правило)
          const stormish = s.mode === 'storm' || (s.mode === 'weekly-coop' && wkCoopMode === 'storm');
          if (stormish && !hasLiberated(save.liberated, s.countryId)) {
            const lib = CAMPAIGN_ORDER.filter((c) => hasLiberated(save.liberated, c));
            if (lib.length) s.setCountry(lib[lib.length - 1]);
          }
          this._renderLobby();
          this.lobbyNet.refresh();
        });
      });
    }

    // вибір країни (кімнатні режими мають свою кімнату — пікер ховаємо;
    // weekly-coop показує пікер лише коли режим тижня — Шторм)
    const hideCountries = s.mode === 'arena' || s.mode === 'friendly-knockout'
      || s.mode === 'friendly-defense' || s.mode === 'friendly-zone-defense'
      || s.mode === 'radiation' || s.mode === 'turretwar' || s.mode === 'worldboss' || s.mode === 'expedition'
      || s.mode === 'community-map'
      || (s.mode === 'weekly-coop' && wkCoopMode !== 'storm');
    document.getElementById('lobby-country-section').hidden = hideCountries || s.mode === 'front';
    this.el.countries.style.display = hideCountries ? 'none' : '';
    if (s.mode === 'front') this.el.countries.style.display = 'none';
    let ch = '';
    for (const id of CAMPAIGN_ORDER) {
      const c = COUNTRIES[id];
      // у шторм-режимі грають лише ЗВІЛЬНЕНІ хостом країни
      const unlocked = s.mode === 'storm'
        ? hasLiberated(save.liberated, id)
        : isCountryOpen(save.liberated, id);
      const sel = s.countryId === id;
      const cls = `lobby-country ${sel ? 'sel' : ''} ${isHost && unlocked ? 'pick' : ''} ${!unlocked && isHost ? 'locked' : ''}`;
      ch += `<button type="button" class="${cls}" data-id="${id}" aria-pressed="${sel}" ${!isHost || !unlocked ? 'disabled' : ''}>${c.flag}<span>${c.name}</span>${!unlocked && isHost ? '🔒' : ''}</button>`;
    }
    this.el.countries.innerHTML = ch;
    if (isHost) {
      this.el.countries.querySelectorAll('.lobby-country.pick').forEach((el) => {
        el.addEventListener('click', () => {
          this.game.audio.click();
          s.setCountry(el.dataset.id);
          this._renderLobby();
          this.lobbyNet.refresh();
        });
      });
    }

    this.el.start.style.display = isHost ? '' : 'none';
    const front = this.game.getFrontViewModel ? this.game.getFrontViewModel() : null;
    this.el.front.hidden = !(isHost && s.mode !== 'front' && front && front.unlocked);
    const mine = s.roster.get(s.myPid);
    this.el.ready.textContent = mine && mine.ready ? t('Скасувати готовність') : t('Готовий до старту');
    this.el.ready.setAttribute('aria-pressed', mine && mine.ready ? 'true' : 'false');
    this.el.start.disabled = ![...s.roster.values()].every((entry) => entry.ready);
    const modeTxt = s.mode === 'storm' ? t('⛈️ ШТОРМ') : s.mode === 'arena' ? t('👑 АРЕНУ БОСІВ') : s.mode === 'friendly-knockout' ? t('🤝 ДРУЖНІЙ НОКАУТ') : t('кампанію');
    const hint = isHost
      ? (s.roster.size > 1 ? t('Усі в зборі? Тисни СТАРТ!') : (this.publicOn
        ? t('Кімнату видно у списку — чекай гостей або продиктуй код 👆')
        : t('Продиктуй другу код кімнати 👆')))
      : t('Хост обрав {m} · {c} — чекаємо на СТАРТ…', { m: modeTxt, c: COUNTRIES[s.countryId] ? COUNTRIES[s.countryId].flag + ' ' + COUNTRIES[s.countryId].name : '' });
    // ⭐ складність кімнати задає ХОСТ — гість мусить бачити її ДО старту, а не в бою
    const star = s.difficultyStar ? s.difficultyStar() : 1;
    const starTxt = isHost
      ? t('⭐ Твоя складність: {n} — грає вся кімната', { n: star })
      : t('⭐ Складність хоста: {n}', { n: star });
    this.el.hint.textContent = `${hint} · ${starTxt}`;
  }

  // 🎭 ряд вибору кооп-ролі: 3 чипи (Захисник/Медик/Розвідник) + «без ролі».
  // Тап → session.setMyRole (зберігає в сейв, синхронізує кімнату). Чипи ≥44px, з aria-label.
  _renderRoles(s) {
    if (!this.el.roles) return;
    const my = s.roster.get(s.myPid);
    const cur = (my && my.role) || null;
    const chips = [
      [null, '🚫', t('Без ролі')],
      ['guard', coopRoleIcon('guard'), `${t('Захисник')} · ${t('Ранг')} ${specialistRank(this.game.save.specialistXp.guard)}`],
      ['medic', coopRoleIcon('medic'), `${t('Медик')} · ${t('Ранг')} ${specialistRank(this.game.save.specialistXp.medic)}`],
      ['scout', coopRoleIcon('scout'), `${t('Розвідник')} · ${t('Ранг')} ${specialistRank(this.game.save.specialistXp.scout)}`],
    ];
    let rh = '';
    for (const [id, icon, label] of chips) {
      const sel = cur === id;
      rh += `<button type="button" class="lobby-role ${sel ? 'sel' : ''}" data-role="${id || ''}"`
        + ` aria-pressed="${sel}" aria-label="${t('Роль: {r}', { r: label })}">${icon}<span>${this._esc(label)}</span></button>`;
    }
    this.el.roles.innerHTML = rh;
    this.el.roles.querySelectorAll('.lobby-role').forEach((el) => {
      el.addEventListener('click', () => {
        this.game.audio.click();
        const raw = el.dataset.role;
        s.setMyRole(COOP_ROLE_IDS.includes(raw) ? raw : null);
      });
    });
  }

  _esc(str) {
    return String(str).replace(/[<>&"]/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[ch]));
  }
}
