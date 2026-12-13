import { makeCivilian, setAnim, updateRig } from '../characters.js';
import { disposeObject } from '../utils.js';

function fallbackRng() {
  return {
    f: Math.random,
    range(a, b) { return a + (b - a) * this.f(); },
    pick(arr) { return arr[Math.floor(this.f() * arr.length) % arr.length]; },
  };
}

export function spawnStoryNpc(level, npc, site) {
  if (!level || !npc || !site) return null;
  const anchor = Array.isArray(site) ? site[0] : site;
  if (!anchor) return null;
  const rng = level.rng || fallbackRng();
  const rig = makeCivilian(npc.kind || 'kid', rng, level.countryId==='DEU'?'FRA':level.countryId);
  const angle = rng.range ? rng.range(0, Math.PI * 2) : Math.random() * Math.PI * 2;
  const radius = Math.min(Math.max((anchor.r || 8) * 0.45, 2.5), 7);
  const world = level.world;
  let x = anchor.x + Math.cos(angle) * radius, z = anchor.z + Math.sin(angle) * radius;
  // Гід чекає на сухому місці з боку підходу, за межами стін та проходу.
  const from = world?.map?.spawn || {x:0,z:0};
  if (world?.art) {
    let best = Infinity;
    for (let ring=0;ring<=4;ring++) {
      for (let k=0;k<16;k++) {
        const a = Math.atan2(from.z-anchor.z,from.x-anchor.x)+k*Math.PI/8;
        const u = anchor.x+Math.cos(a)*(radius+ring*2);
        const v = anchor.z+Math.sin(a)*(radius+ring*2);
        if (world.inWater(u,v)||Math.hypot(u,v)>world.map.bound-2) continue;
        const p = world.collide(u,v,.83);
        if (Math.hypot(p.x-u,p.z-v)>.01 || world.entrances.some(e=>{
          const dx=u-e.x,dz=v-e.z;
          const back=dx*e.s+dz*e.c;
          return Math.abs(dx*e.c-dz*e.s)<e.half+.5 && back>-1 && back<e.depth+.5;
        })) continue;
        if (Math.abs(world.walkH(u,v)-world.groundH(u,v))>.41) continue;
        const score=Math.abs(world.roadDist(u,v)-3.4)*.69+ring*.8+Math.min(k,16-k)*.49;
        if (score<best) {best=score;x=u;z=v}
      }
    }
  }
  const surface=world?.walkH?.(x,z) ?? world?.groundH?.(x,z) ?? 0;
  const y=Math.max(surface,world?.floorAt?.(x,z,surface,.41)??surface);
  rig.group.position.set(x, y, z);
  rig.group.rotation.y = Math.atan2(x-from.x,z-from.z);
  setAnim(rig, 'cheer');
  if (level.scene) level.scene.add(rig.group);
  return { id: npc.id, npc, site: anchor, rig, x, z, level };
}

export function updateStoryNpc(npcState, dt) {
  if (!npcState || !npcState.rig) return;
  const {rig,x,z,level} = npcState;
  const p = level.player?.pos;
  const d = p ? Math.hypot(x-p.x,z-p.z) : 0;
  rig.group.visible = d < 85;
  if (!rig.group.visible) return;
  if (p && d<15 && d>.7) {
    const dy = Math.atan2(x-p.x,z-p.z)-rig.group.rotation.y;
    rig.group.rotation.y += Math.atan2(Math.sin(dy),Math.cos(dy))*Math.min(1,dt*6);
  }
  setAnim(npcState.rig, d>3 && d<16 ? 'cheer' : 'idle');
  updateRig(npcState.rig, dt);
}

export function removeStoryNpc(level, npcState) {
  if (!level || !npcState || !npcState.rig || !npcState.rig.group) return;
  if (level.scene) level.scene.remove(npcState.rig.group);
  disposeObject(npcState.rig.group);
}
