// 💾 Хмарний сейв: прогрес автоматично летить у SaveVault на zr-relay.
// Усі фейли тихі — гра НІКОЛИ не залежить від доступності хмари.
//  - після кожного saveGame() — пуш у хмару з дебаунсом (сервер приймає раз на 15с)
//  - на старті: якщо локальний сейв порожній, а в хмарі є прогрес за цим cid — беремо хмарний
//  - постійний код відновлення (8 знаків) повертає прогрес на будь-якому пристрої
import { apiBase } from './transport.js';
import { ensureCid } from './league.js';

const PUSH_DELAY_MS = 25_000;
export const SAVE_KEY = 'zr-save-v1';
const SAVE_CONFLICT_KEY = 'zr-save-conflict-v1';
const SHIPPED_ORIGIN = 'https://slonce70.github.io';

export function cloudSaveEnabled({ origin = '', testMode = false, cloudParam = false } = {}) {
  if (origin === SHIPPED_ORIGIN) return !testMode;
  let hostname = '';
  try { hostname = new URL(origin).hostname; } catch (e) { /* disabled for unknown origins */ }
  const local = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  return local && cloudParam;
}

// 🎨 Дефолтний герой і стартові монети — ЄДИНЕ ДЖЕРЕЛО для _newSave (main.js) і
// для saveHasProgress. Якщо порівнювати «чи кастомний герой» з інлайн-числами в
// двох місцях, вони розійдуться при будь-якій зміні палітри. Тримаємо тут, бо саме
// тут живе захист від перезапису прогресу.
export const DEFAULT_HERO = {
  shirt: 0x2f80c3, pants: 0x474f63, skin: 0xffc9a3, shoes: 0x303642, hatColor: 0x2f80c3,
  hat: 'cap', face: 'smile', body: 'regular', hair: 'none', accessory: 'none', back: 'pack',
};
export const NEW_SAVE_COINS = 50;

export const liberatedIds = (liberated = {}) => Object.keys(liberated || {}).filter((id) => !!liberated[id]);
export const liberatedCount = (liberated = {}) => liberatedIds(liberated).length;
export const hasLiberated = (liberated = {}, id) => !!(liberated && liberated[id]);

// Drift guard for permanent save/progress keys. Any new top-level permanent key in
// _newSave() should either be added here if it can protect real progress, or be
// explicitly listed as non-progress in the focused cloudsave test.
export const SAVE_PROGRESS_KEYS = Object.freeze([
  'liberated', 'xp', 'passLvl', 'missionRuns', 'moonRegions', 'stormBest', 'worldBosses',
  'modeBest', 'modeWins', 'modeRewards', 'weekly',
  'coins', 'crystals', 'upgrades', 'bestiary', 'bestiaryGoals',
  'chapter', 'infected', 'megaQuests', 'medals', 'stats',
  'goal', 'hero', 'skins', 'dances', 'tracers', 'titles',
  'souls', 'soulLevel', 'gadgetsOwned', 'gadgetHypers', 'pets',
  'towerSkins', 'diffStar', 'weapons', 'radiationCoins', 'cloneSkins', 'activeCloneSkin',
  'gift', 'weeklyGoal', 'donations',
  'coopWins', 'coopBonusDay',
  // ⭐ R3 «Зірки та милосердя»: зірки країн, видані пороги-нагороди, лічильник милосердя
  'stars', 'starClaims', 'mercyDeaths',
  // 🤝 R4 «Врятовані друзі»: врятовані НПС і день останнього «щоденного дякую» табору
  'friends', 'friendThanks',
  // 🥚 R5 «Колекція та яйця»: яйця, видані пороги (зірки/друзі), корм і рівні петсів
  'eggs', 'eggClaims', 'friendEggClaims', 'petFood', 'petLevels',
  // 🏕️ R4 (v299) «Табір кличе»: тижневий квест табору (тиждень/квест/прогрес/забрано)
  'weeklyCamp',
  // 🌍 v303 «Світ врятовано»: одноразовий прапорець фіналу кампанії (усі 12 країн вільні)
  'worldSaved',
  // 🧭 v400: активний маршрут, збірка і незабрана нагорода експедиції
  'expedition', 'specialistXp', 'specialistClaims', 'fighterLevels', 'bastionGadget',
  'bastionGadgetsOwned', 'bastionHyperOwned', 'bastionStarPower', 'squad', 'season',
  // 🛰️ v500: дошка Живого фронту, активна операція, проєкти та id вже виданих нагород
  'front', 'frontCoopClaims',
  // 🌙 відновлені реле й одноразова нагорода живої місячної бази
  'moonRescue',
  'settlement',
  'customMap',
  'customMap2',
  'customMapSlot',
]);

// ЄДИНА функція-джерело «чи в цьому сейві є що втрачати». Її бачать і захист
// імпорту/claim (adopt + confirm-діалоги в saveui), і newest-wins у bootSync.
// F24+F27: раніше рахувались лише 4 поля (liberated/xp/missionRuns/stormBest), тож
// дитина, яка зробила кастом-героя / поставила ціль / накопичила монети ДО першого
// вбивства, мала saveHasProgress=false → claim/імпорт ТИХО перезаписував без
// попередження, а bootSync міг adopt-нути хмару поверх живого локального.
export function saveHasProgress(s) {
  if (!s || typeof s !== 'object') return false;
  const hero = s.hero && typeof s.hero === 'object' ? { ...DEFAULT_HERO, ...s.hero } : null;
  const heroChanged = s.hero && typeof s.hero === 'object'
    && Object.keys(DEFAULT_HERO).some((k) => hero[k] !== DEFAULT_HERO[k]);
  return liberatedCount(s.liberated) > 0
    || (s.xp | 0) > 0
    || Object.keys(s.missionRuns || {}).length > 0
    || Object.keys(s.moonRegions || {}).length > 0
    || Object.keys(s.stormBest || {}).length > 0
    || Object.keys(s.worldBosses || {}).length > 0
    || !!(s.moonRescue && (s.moonRescue.done || (s.moonRescue.relays || []).length > 0
      || Object.values(s.moonRescue.space?.regions || {}).some((regions) => Object.keys(regions || {}).length > 0)
      || Object.values(s.moonRescue.space?.colonies || {}).some((colonies) => Object.values(colonies || {}).some((level) => (level | 0) > 0))
      || (s.moonRescue.space?.ship?.level | 0) > 1 || (s.moonRescue.space?.ship?.parts | 0) > 0))
    || !!(s.settlement && ((s.settlement.level | 0) > 0 || (s.settlement.wood | 0) > 0
      || (s.settlement.stone | 0) > 0 || (s.settlement.survivors | 0) > 0))
    || Object.keys(s.modeBest || {}).length > 0             // рекорди соло-режимів
    || Object.keys(s.modeWins || {}).length > 0             // перемоги/віхи соло-режимів (modeRewards похідні)
    || Object.keys(s.weekly || {}).length > 0               // недільні нагороди (weekly-випробування/бос тижня)
    || (s.coins | 0) > NEW_SAVE_COINS                       // більше за стартові монети
    || (s.crystals | 0) > 0                                  // преміальна валюта зі скінів
    || Object.keys(s.upgrades || {}).length > 0             // куплені прокачування
    || Object.keys(s.bestiary || {}).length > 0             // бачені вороги
    || !!(s.bestiaryGoals && (s.bestiaryGoals.b10 || s.bestiaryGoals.b20 || s.bestiaryGoals.all)) // видані нагороди бестіарію
    || (s.chapter && (s.chapter.done || Object.keys(s.chapter.p || {}).length > 0))
    || (s.infected && (s.infected.done || Object.keys(s.infected.cleared || {}).length > 0))
    || Object.values(s.megaQuests || {}).some((q) => q && ((q.progress | 0) > 0 || q.done))
    || (s.medals || []).length > 0                          // медалі
    || (s.stats && (s.stats.killed | 0) > 0)               // хоч одне вбивство в статистиці
    || (s.stats && (s.stats.coinsSpent | 0) > 0)           // витрати монет для титулів
    || (s.stats && ((s.stats.cloneUses | 0) > 0 || (s.stats.gadgetUses | 0) > 0 || (s.stats.damageDealt | 0) > 0))
    || !!s.goal                                             // поставлена ціль
    || heroChanged                                          // кастом-герой ≠ дефолт
    || (s.skins || []).length > 2                           // більше за ['classic','custom']
    || (s.dances || []).length > 1                          // більше за ['shuffle']
    || (s.tracers || []).length > 1                         // більше за ['classic']
    || (s.titles || []).length > 0 || !!s.activeTitle        // відкриті/активні титули
    || (s.souls | 0) > 0 || (s.soulLevel | 0) > 1            // шлях душ
    || (s.gadgetsOwned || []).length > 0                    // куплені гаджети
    || (s.gadgetHypers || []).length > 0                    // постійні гіперзаряди гаджетів
    || (s.pets || []).length > 0                            // куплені улюбленці
    || (s.towerSkins || []).length > 1                      // куплені скіни башти
    || (s.diffStar | 0) > 1                                 // піднята складність
    || (s.radiationCoins | 0) > 0                            // валюта режиму Радіація
    || (s.cloneSkins || []).length > 0 || (!!s.activeCloneSkin && s.activeCloneSkin !== 'ninja')
    || !!(s.gift && (s.gift.streak | 0) > 0)                 // стрик подарунка дня — щоб зміна пристрою не обнуляла його
    || (s.stars && typeof s.stars === 'object' && Object.values(s.stars).some((v) => (v | 0) > 0)) // ⭐ зароблені зірки країн
    || (s.friends && typeof s.friends === 'object' && Object.values(s.friends).some((v) => !!v)) // 🤝 врятовані друзі
    || (s.eggs | 0) > 0                                     // 🥚 зароблені яйця петсів
    || (Array.isArray(s.eggClaims) && s.eggClaims.length > 0) // видані пороги-яйця (зірки)
    || (Array.isArray(s.friendEggClaims) && s.friendEggClaims.length > 0) // видані пороги-яйця (друзі)
    || (s.petFood | 0) > 0                                  // 🍖 корм для росту петсів
    || (s.petLevels && typeof s.petLevels === 'object' && Object.values(s.petLevels).some((v) => (v | 0) > 1)) // рівні петсів
    || (s.weeklyCamp && typeof s.weeklyCamp === 'object' && ((s.weeklyCamp.p | 0) > 0 || !!s.weeklyCamp.claimed)) // 🏕️ прогрес/нагорода тижневого квесту табору
    || (s.worldSaved | 0) > 0                               // 🌍 фінал кампанії пройдено (усі 12 країн вільні)
    || !!s.expedition                                      // 🧭 активний/завершений маршрут і нагорода
    || (s.specialistXp && Object.values(s.specialistXp).some((xp) => (xp | 0) > 0))
    || (Array.isArray(s.specialistClaims) && s.specialistClaims.length > 0)
    || (s.fighterLevels && Object.values(s.fighterLevels).some((level) => (level | 0) > 1))
    || (Array.isArray(s.bastionGadgetsOwned) && s.bastionGadgetsOwned.length > 0)
    || s.bastionHyperOwned === true
    || !!s.bastionStarPower                                // ⭐ куплена Зоряна сила Бастіона
    || (Array.isArray(s.squad) && s.squad.length > 0)      // 🎒 зібраний загін друзів
    || !!(s.season && Array.isArray(s.season.claimed) && s.season.claimed.length > 0) // 🗓️ пройдені сходинки сезону
    || !!s.front                                           // 🛰️ операції, проєкти Бази та незабраний прогрес Front
    || !!(s.customMap && Array.isArray(s.customMap.objects) && s.customMap.objects.length)
    || !!(s.customMap2 && Array.isArray(s.customMap2.objects) && s.customMap2.objects.length)
    || (Array.isArray(s.frontCoopClaims) && s.frontCoopClaims.length > 0) // 🤝 канонічні нагороди Front, отримані гостем
    || (Array.isArray(s.weapons) && s.weapons.some((id) => id !== 'pistol')); // здобута/розблокована зброя
}

// 🧳 Що дитина реально втратить, якщо накотити сюди гру з іншого пристрою.
// Тільки видиме й дороге — країни, монети, зірки, улюбленці: попередження мусить
// називати конкретні речі, які шкода, а не «весь прогрес». Чисті дані: назви
// петів і переклад підставляє UI (saveui.js).
export function progressLoss(save) {
  const s = save && typeof save === 'object' ? save : {};
  return {
    countries: liberatedCount(s.liberated),
    coins: s.coins | 0,
    stars: Object.values(s.stars || {}).reduce((sum, v) => sum + (v | 0), 0),
    pets: Array.isArray(s.pets) ? s.pets.slice() : [],
  };
}

// Порівнюємо прогрес, ігноруючи службові поля, які могла вже оновити інша
// відповідь сервера. У сховищі та запиті лишається повний сейв звичного формату.
const progressSnapshot = (save) => JSON.stringify({ ...save, cloudTs: undefined, _cloudDirty: undefined });
// У старій відповіді є лише ts. У новій ревізія rev і мітка ts збігаються.
const revision = (row) => Number(row?.rev ?? row?.ts) || 0;
const uploadBody = (game, baseRev = Number(game.save.cloudTs) || 0) =>
  JSON.stringify({ cid: ensureCid(game), baseRev, data: JSON.stringify(game.save) });

function readCopy(row, cid) {
  try {
    const save = JSON.parse(row.data);
    if (!save || typeof save !== 'object' || Array.isArray(save)) return null;
    save.cid = cid;
    save.cloudTs = revision(row);
    delete save._cloudDirty;
    delete save._justImported;
    return save;
  } catch { return null; }
}

export class CloudSave {
  constructor(game) {
    this.game = game;
    // Production-тести ніколи не торкаються реального SaveVault; localhost вмикає dev-cloud лише через ?cloud.
    this.enabled = cloudSaveEnabled({
      origin: typeof location !== 'undefined' ? location.origin : '',
      testMode: !!game.testMode,
      cloudParam: game.params.has('cloud'),
    });
    this.lastOkTs = 0;   // коли востаннє успішно синхронізувались
    this.lastFailTs = 0;
    this.lastFailStatus = 0;
    this._timer = null;
    this._writesStopped = false;
    this.conflict = null;
    this._resolving = false;
    this._sync = null;
    this._readState = 'pending';
    this._legacyVault = false;
    // дебаунс 25с не встигає при швидкому закритті вкладки → флашимо стан при відході зі сторінки,
    // щоб остання нагорода не загубилась при переході телефон↔планшет
    if (typeof addEventListener === 'function') {
      const flush = () => {
        if (!this.enabled || this._writesStopped || this._sync || this._readState !== 'ready') return;
        if (!this.game.save._cloudDirty || this._legacyVault) return;
        clearTimeout(this._timer);
        try {
          const body = uploadBody(this.game);
          if (navigator.sendBeacon) navigator.sendBeacon(`${apiBase()}/save/put`, new Blob([body], { type: 'application/json' }));
          else this.push();
        } catch (e) { /* ignore */ }
      };
      addEventListener('pagehide', flush);
      addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
    }
  }

  // Після прийняття сейва стара сторінка ще отримує pagehide, а після конфлікту
  // панель прогресу викликає push(). До явного вибору обидві копії захищені.
  _stopWrites() {
    this._writesStopped = true;
    clearTimeout(this._timer);
    this._timer = null;
  }

  _clearConflict() {
    this.conflict = null;
    try { localStorage.removeItem(SAVE_CONFLICT_KEY); } catch { /* приватний режим */ }
  }

  _fail(status) {
    this.lastFailTs = Date.now();
    this.lastFailStatus = status;
    return false;
  }

  _keepBoth(save) {
    this._stopWrites();
    this.conflict = { ts: save.cloudTs, save };
    // У разі перезавантаження маємо знову запропонувати вибір, навіть якщо
    // перший конфлікт виявлено під час ручного імпорту або відкриття панелі.
    this.game.save._cloudDirty = true;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.game.save));
      localStorage.setItem(SAVE_CONFLICT_KEY, JSON.stringify(this.conflict));
    } catch { /* обидві копії доступні в пам'яті */ }
    this._fail(409);
    this.onConflict?.();
    return false;
  }

  // Вибір стосується саме тієї пари копій, яку бачив гравець. Якщо інший
  // пристрій встиг зіграти ще, показуємо нову пару й просимо вибрати повторно.
  async resolveConflict(choice, expected) {
    if (!expected || expected !== this.conflict || this._resolving) return false;
    this._resolving = true;
    try {
      if (choice === 'local') return await this._put(expected.ts, expected);
      if (choice !== 'cloud') return false;
      const local = progressSnapshot(this.game.save);
      const row = await this.pull();
      if (expected !== this.conflict) return false;
      const current = readCopy(row, this.game.save.cid);
      if (!current) return this._fail(0);
      if (current.cloudTs !== expected.ts || progressSnapshot(this.game.save) !== local) {
        return this._keepBoth(current);
      }
      return this.adopt(JSON.stringify(current)) || this._fail(0);
    } finally { this._resolving = false; }
  }

  schedulePush() {
    if (!this.enabled || this._writesStopped) return;
    clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      if (this._readState === 'pending') this.bootSync();
      else this.push();
    }, PUSH_DELAY_MS);
  }

  async push() {
    if (!this.enabled || this._writesStopped) return false;
    if (this._sync) return this._sync;
    if (this._readState === 'failed') return this.bootSync();
    return this._put();
  }

  // Штамп потрібен навіть для проміжного знімка, інакше при старті сплутаємо
  // власний останній запис із прогресом від іншого пристрою.
  _confirm(save, snapshot, ts, sentTs) {
    if (ts && ts < save.cloudTs && sentTs !== save.cloudTs) return false;
    this.lastOkTs = Date.now();
    this.lastFailTs = 0;
    this.lastFailStatus = 0;
    this._readState = 'ready';
    if (ts) {
      if (progressSnapshot(save) === snapshot) {
        clearTimeout(this._timer);
        delete save._cloudDirty;
      } else {
        save._cloudDirty = true;
        this.schedulePush();
      }
      save.cloudTs = ts;
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ }
    }
    return true;
  }

  async _put(baseRev, resolving = null) {
    const save = this.game.save;
    const sentTs = save.cloudTs;
    const obsolete = () => this.game.save !== save || (resolving ? this.conflict !== resolving : this._writesStopped);
    try {
      const body = uploadBody(this.game, baseRev);
      const snapshot = progressSnapshot(save);
      // Тимчасова сумісність зі старим воркером: звірити ts ще раз до
      // відправлення. Лише новий сервер перевіряє ревізію атомарно.
      if (this._legacyVault && (baseRev === undefined || resolving)) {
        const latest = await this.pull();
        if (obsolete()) return false;
        if (!latest) return this._fail(0);
        if (revision(latest) !== (baseRev ?? (Number(sentTs) || 0))) {
          const remote = readCopy(latest, save.cid);
          if (!remote) return this._fail(0);
          return this._keepBoth(remote);
        }
      }
      const res = await fetch(`${apiBase()}/save/put`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      const j = res.ok || res.status === 409 ? await res.json().catch(() => null) : null;
      if (obsolete()) return false;
      if (res.status === 409) {
        const remote = readCopy(j, save.cid);
        if (!remote) {
          this._readState = 'failed';
          return this._fail(0);
        }
        // Маячок міг уже передати цей самий знімок. Запізнілий конфлікт
        // старішого запиту теж не має скасовувати успішну синхронізацію.
        if (!resolving && sentTs !== save.cloudTs && remote.cloudTs <= save.cloudTs) return false;
        if (progressSnapshot(remote) !== snapshot) return this._keepBoth(remote);
      } else if (!res.ok) return this._fail(res.status);
      if (resolving) {
        this._clearConflict();
        this._writesStopped = false;
      }
      return this._confirm(save, snapshot, revision(j), sentTs);
    } catch {
      return obsolete() ? false : this._fail(0);
    }
  }

  async pull() {
    try {
      const res = await fetch(`${apiBase()}/save/get?cid=${encodeURIComponent(ensureCid(this.game))}`);
      if (res.status === 404) {
        this._legacyVault = (await res.json().catch(() => null))?.rev !== 0;
        return { data: null, ts: 0 };
      }
      if (!res.ok) return null;
      const row = await res.json();
      this._legacyVault = row.rev === undefined;
      return row;
    } catch (e) {
      return null;
    }
  }

  // постійний код відновлення (створюється на сервері один раз)
  async fetchCode() {
    try {
      const res = await fetch(`${apiBase()}/save/link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cid: ensureCid(this.game) }),
      });
      if (!res.ok) return null;
      return (await res.json()).code || null;
    } catch (e) {
      return null;
    }
  }

  // ввести код на новому пристрої → {cid, data} або null
  async claim(code) {
    try {
      const res = await fetch(`${apiBase()}/save/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      if (!res.ok) return null;
      const result = await res.json();
      // Час у тілі сейва стосується попередньої синхронізації. Зі старим
      // штампом перша міграція на новому пристрої спричинила б конфлікт.
      if (revision(result) && result.data) {
        const save = readCopy(result, result.cid);
        if (!save) return null;
        result.data = JSON.stringify(save);
      }
      return result;
    } catch (e) {
      return null;
    }
  }

  // прийняти чужий сейв (з коду або файлу) і перезапустити гру.
  // Прапорець імпорту пропускає автоматичну заміну файлу хмарною копією.
  // Якщо ревізії різні, сервер надасть обидві копії на вибір.
  adopt(rawJson, opts = {}) {
    try {
      const s = JSON.parse(rawJson);
      if (!s || typeof s !== 'object' || Array.isArray(s)) return false;
      // захист від випадкового імпорту порожнього/обрізаного файлу поверх реального прогресу
      if (!saveHasProgress(s) && saveHasProgress(this.game.save)) return false;
      if (opts.justImported) {
        s._justImported = true;
        s._cloudDirty = true;
      } else {
        // Прапорець пристрою-відправника не описує стан копії, яку ми щойно прийняли.
        delete s._cloudDirty;
        delete s._justImported;
      }
      localStorage.setItem(SAVE_KEY, JSON.stringify(s));
      this._clearConflict();
      this._stopWrites();
      location.reload();
      return true;
    } catch (e) {
      return false;
    }
  }

  // На старті звіряємо ревізії. Новіша хмара може автоматично замінити
  // порожній профіль або профіль без локальних змін після синхронізації.
  async bootSync() {
    if (this._writesStopped) return false;
    if (this._sync) return this._sync;
    this._sync = this._syncAtBoot();
    try { return await this._sync; }
    finally { this._sync = null; }
  }

  async _syncAtBoot() {
    const local = this.game.save;
    // F25: щойно імпортований файл має стати найновішим у хмарі — пропускаємо adopt раз і пушимо.
    // Прапорець споживаємо навіть коли хмара вимкнена, щоб він не «залип» у localStorage.
    if (local._justImported) {
      delete local._justImported;
      this._readState = 'ready';
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(local)); } catch (e) { /* ignore */ }
      return this.enabled && this._put();
    }
    if (!this.enabled) return false;
    const initial = progressSnapshot(local);
    const cloud = await this.pull();
    if (this._writesStopped || this.game.save !== local) return false;
    // 404 означає, що сейва ще немає. Якщо сервер недоступний, спершу
    // повторимо звірку під час наступного push, і лише тоді щось запишемо.
    if (!cloud) {
      this._readState = 'failed';
      this.lastFailTs = Date.now();
      this.lastFailStatus = 0;
      return false;
    }
    this._readState = 'ready';
    const ts = revision(cloud);
    const cloudObj = readCopy(cloud, local.cid);
    if (cloud.data && !cloudObj) {
      this._readState = 'failed';
      return this._fail(0);
    }
    // sendBeacon не дає прочитати ts. Збіг на сервері підтверджує той самий
    // знімок, а нагорода, отримана за час звірки, лишається в черзі.
    if (ts && cloudObj && progressSnapshot(cloudObj) === initial) return this._confirm(local, initial, ts);
    const localHas = saveHasProgress(local); // нагорода могла надійти, поки чекали
    const cloudHas = cloudObj && saveHasProgress(cloudObj);
    if (!cloudHas) return localHas && this._put(ts);
    if (localHas && ts === Number(local.cloudTs)) return this._put(ts);
    if (localHas && (local._cloudDirty || !local.cloudTs || ts < local.cloudTs)) return this._keepBoth(cloudObj);
    this._stopWrites();
    return this.adopt(JSON.stringify(cloudObj));
  }
}
