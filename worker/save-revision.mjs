// Ревізія — монотонна серверна мітка цього профілю. Старі записи в SQLite
// та клієнти з cloudTs вже мають її. Нуль означає створення нового профілю.
export function saveSnapshot(row) {
  const rev = row?.ts ?? 0;
  return { data: row?.data ?? null, ts: rev, rev };
}

// Збереження після відкриття меню чи відновлення профілю може відрізнятися
// лише ознакою синхронізації. Воно не має блокувати запис іншого гравця.
const progress = (save) => JSON.stringify({ ...save, cloudTs: undefined, _cloudDirty: undefined });

// Читання чинного рядка, перевірка й заміна виконуються без await:
// в одній транзакції Durable Object або одному виклику Map у dev relay.
export function compareSave(request, current, now, lastPut, cooldown) {
  let save;
  try { save = JSON.parse(request.data); } catch { save = null; }
  const legacy = request.baseRev === undefined;
  const base = legacy ? (save?.cloudTs ?? 0) : request.baseRev;
  if (!save || typeof save !== 'object' || Array.isArray(save) || !Number.isSafeInteger(base) || base < 0) {
    return { status: 400, body: { error: 'bad' } };
  }
  const rev = current?.ts ?? 0;
  const throttled = lastPut !== undefined && now - lastPut < cooldown;
  // Старий клієнт може повторити ідентичний запит до отримання відповіді.
  // Для нього зберігаємо попередню відповідь 429. Зміни з іншої ревізії
  // повертають 409 навіть під час ліміту, щоб гравець міг вибрати копію.
  if (base !== rev && !(legacy && throttled && request.data === current?.data)) {
    return { status: 409, body: { error: 'conflict', ...saveSnapshot(current) } };
  }
  if (throttled) return { status: 429, body: { error: 'slow' } };
  if (current && progress(save) === progress(JSON.parse(current.data))) {
    return { status: 200, unchanged: true, body: { ok: true, ts: rev, rev } };
  }
  const next = Math.max(now, rev + 1);
  return { status: 200, body: { ok: true, ts: next, rev: next } };
}
