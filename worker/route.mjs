// Гра має чотири слоти. Перший завжди залишається в хоста, навіть під
// час розриву. Для гостей зберігаємо місце на час тихого повернення.
export const MAX_PLAYERS = 4;
export function freeGuestSlot(peers, next, reserved, now = Date.now()) {
  for (let i = 0; i < MAX_PLAYERS - 1; i++) {
    const id = 2 + ((next - 2 + i) % (MAX_PLAYERS - 1));
    if (!peers.has(id) && !(reserved[id] > now)) return id;
  }
  return 0;
}

export function guestReservation(code, reason) {
  return code === 1000 && String(reason) === 'leave' ? 0 : Date.now() + 30_000;
}

// 📦 Спільна логіка фан-ауту пачки {t:'b', m:[{to,d},…]} по отримувачах.
// Ідентична у dev-relay (ws) і Cloudflare-воркері (Hibernation) — самі виклики
// send() різні, тож тут ЛИШЕ чиста трансформація: групуємо d по pid у порядку
// надсилання й повертаємо готові конверти. to===0 → всім, крім себе.
//
// Повертає [{ pid, msg }] у порядку обходу отримувачів; msg — те, що треба
// сериалізувати й надіслати: {from, d} для одного айтема, інакше {from, b:[…]}.
export function routeBatch(items, selfId, peerIds, hasPeer, maxItems) {
  const per = new Map(); // pid -> [d, …] у порядку надсилання
  for (const it of items.slice(0, maxItems)) {
    if (!it || it.d === undefined) continue;
    if (it.to === 0) {
      for (const pid of peerIds) {
        if (pid === selfId) continue;
        if (!per.has(pid)) per.set(pid, []);
        per.get(pid).push(it.d);
      }
    } else {
      const pid = it.to | 0;
      if (pid === selfId || !hasPeer(pid)) continue;
      if (!per.has(pid)) per.set(pid, []);
      per.get(pid).push(it.d);
    }
  }
  const out = [];
  for (const [pid, list] of per) {
    out.push({ pid, msg: list.length === 1 ? { from: selfId, d: list[0] } : { from: selfId, b: list } });
  }
  return out;
}
