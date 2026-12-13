// Короткі маршрути для людей у Сонячному. Сітка локальна, рахується один
// раз після відчинення хліва, коли фізика карти вже знає про вільний прохід.
const directions = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];

function clear(world, x, z, radius) {
  const pos = world.collide(x, z, radius);
  return Math.abs(pos.x - x) + Math.abs(pos.z - z) < 0.001 && (!world.inWater(x, z) || !!world.bridgeAt?.(x,z,-radius));
}

function freeSegment(world, a, b, radius) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 3);
  for (let i = 1; i <= n; i++) {
    if (!clear(world, a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, radius)) return false;
  }
  return true;
}

// A* на метровій сітці. Перед згладжуванням перевіряємо кути й увесь
// відрізок, аби діагональ між двома будинками не проходила наскрізь.
export function villagePath(world, start, dest, radius = 0.55, budget=Infinity) {
  if (freeSegment(world, start, dest, radius)) return [dest];
  const sx = Math.round(start.x), sz = Math.round(start.z);
  const x0 = Math.min(sx, Math.floor(dest.x)) - 24;
  const z0 = Math.min(sz, Math.floor(dest.z)) - 24;
  const w = Math.max(sx, Math.ceil(dest.x)) - x0 + 25;
  const h = Math.max(sz, Math.ceil(dest.z)) - z0 + 25;
  const nodes = new Array(w * h);
  const open = [];
  function visit(x, z, prev, cost) {
    const k = (z - z0) * w + x - x0;
    if (x < x0 || z < z0 || x >= x0 + w || z >= z0 + h || nodes[k] !== undefined) return;
    if (!clear(world, x, z, radius)) { nodes[k] = null; return; }
    const node = { x, z, prev, cost, score: cost + 1.1 * Math.hypot(dest.x - x, dest.z - z) };
    nodes[k] = node;
    let lo = 0, hi = open.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (open[mid].score > node.score) lo = mid + 1;
      else hi = mid;
    }
    open.splice(lo, 0, node);
  }
  for (const [dx, dz] of [[0, 0], ...directions]) {
    const point = { x: sx + dx, z: sz + dz };
    if (freeSegment(world, start, point, radius)) visit(point.x, point.z, null, Math.hypot(dx, dz));
  }
  while (open.length && budget-->0) {
    const node = open.pop();
    if (Math.hypot(node.x - dest.x, node.z - dest.z) <= 1.5 && freeSegment(world, node, dest, radius)) {
      const route = [dest];
      for (let cur = node; cur; cur = cur.prev) {
        if (!freeSegment(world, cur.prev || start, route.at(-1), radius)) route.push({ x: cur.x, z: cur.z });
      }
      return route.reverse();
    }
    for (const [dx, dz] of directions) {
      const x = node.x + dx, z = node.z + dz;
      if (nodes[(z - z0) * w + x - x0] !== undefined) continue;
      if (freeSegment(world, node, { x, z }, radius)) visit(x, z, node, node.cost + (dx && dz ? Math.SQRT2 : 1));
    }
  }
  return [];
}

export function startEvacuation(level, civilian, i) {
  const door = level.world.barnDoorCollider, village = level.world.layout.village;
  // Виходять праворуч до села. Перший займає крайній правий ряд,
  // щоб не перетинати шлях тим, хто ще в дверях.
  const lane = 1 - i;
  civilian.x = door.x + lane * 0.72;
  civilian.z = door.z + 0.75;
  civilian.rig.group.position.set(civilian.x, level.world.groundH(civilian.x, civilian.z), civilian.z);
  if (level.mirror) return;
  const exit = { x: door.x + lane * 0.6, z: door.z - 2 };
  const dest = { x: village.x + lane * 1.8, z: village.z + 9 + Math.abs(lane) * 0.8 };
  // Спочатку всім достатньо дійти до дверей. Три пошуки шляху до
  // площі виконуємо у різних кадрах, коли кожен починає рух.
  civilian.route = [exit];
  civilian.dest = dest;
  civilian.delay = 0.3 + i * 0.42;
  civilian.state = 'evacuating';
}

export function advanceEvacuation(world, c, dt) {
  if (c.state === 'safe') return 0;
  if (c.delay > 0) {
    c.delay -= dt;
    if (c.delay <= 0 && c.route.length === 1 && c.route[0] !== c.dest) {
      c.route.push(...villagePath(world, c.route[0], c.dest));
    }
    return 0;
  }
  const next = c.route[0];
  if (!next) {
    c.route = villagePath(world, c, c.dest, 0.42);
    c.delay = 0.4;
    return 0;
  }
  const dx = next.x - c.x, dz = next.z - c.z;
  const distance = Math.hypot(dx, dz);
  const speed = 4.65;
  const k = Math.min(1, dt * speed / Math.max(distance, 0.001));
  const solved = world.collide(c.x + dx * k, c.z + dz * k, 0.4);
  // Нова перепона на вже вибраному шляху. Перераховуємо маршрут від
  // останньої безпечної позиції, не переміщуючи мешканця крізь перешкоду.
  if (Math.hypot(solved.x - c.x - dx * k, solved.z - c.z - dz * k) > 0.001) {
    c.route = [];
    return 0;
  }
  c.x = solved.x;
  c.z = solved.z;
  c.rig.group.rotation.y = Math.atan2(-dx, -dz);
  if (k === 1) {
    c.route.shift();
    if (!c.route.length && Math.hypot(c.x - c.dest.x, c.z - c.dest.z) < 0.1) {
      c.state = 'safe';
      c.cheerT = 2;
    }
  }
  return speed;
}
