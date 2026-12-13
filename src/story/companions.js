// На вузьких вулицях ціллю є останній прохідний крок гравця.
// Не переносимо людей крізь стіни й не прокладаємо шлях навпростець через воду.
import {markCrossing,crossingGoal,nextStep} from '../landscape/highroad.js';
import {walkingRoute} from '../landscape/routes.js';
import {dampAngle} from '../utils.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const radius=.392;

export function standingHeight(world,x,z,lastHeight) {
  const h=world.walkH(x,z);
  return Math.max(h,world.floorAt(x,z,lastHeight??h,.72));
}

function dry(w,x,z) {
  return !w.inWater(x,z)||w.bridgeAt(x,z,-radius);
}
function open(w,x,z) {
  const p=w.collide(x,z,radius);
  return Math.abs(x-p.x)+Math.abs(z-p.z)<.001 && dry(w,x,z);
}
function clear(w,p,q) {
  const n=Math.max(1,Math.ceil(distance(p,q)*2.65));
  for(let i=1;i<=n;i++){
    if(!open(w,p.x+(q.x-p.x)*i/n,p.z+(q.z-p.z)*i/n))return false;
  }
  return true;
}

export class RescueParty {
  constructor(level,flight) {
    this.level=level;
    this.flight=flight;
    this.leaders=new Map();
    this.time=0;
    this.nextRoute=0;
  }
  start(c,index) {
    const door=this.level.world.barnDoorCollider;
    c.exit={x:door.x+(index-1)*.674,z:door.z-2.46};
    c.delay=.264+.115*index;
    c.lane=index;
    c.next=0;
    c.gap=0;
  }
  sample(dt) {
    const {world,players,player}=this.level;
    this.time+=dt;
    const record=pl=>{
      if(pl.health<=0)return;
      const pid=pl.pid||1;
      let path=this.leaders.get(pid);
      if(!path){
        path={pid,steps:[],seq:0};
        this.leaders.set(pid,path);
      }
      const {steps}=path,flight=this.flight;
      // Поки пасажири летять, мешканці йдуть наземним шляхом до льоху.
      // Не прокладаємо маршрут назад до кошика, який уже злетів.
      const isFlying=flight?.time>=3 && flight.riders&(1<<pid);
      if(isFlying&&!path.flying)steps.length=0;
      path.flying=!!isFlying;
      const p=isFlying?flight.finish:pl.pos;
      path.here=this.time;
      path.pos=p;
      if(world.ridge&&markCrossing(world,path,p))return;
      if(steps.length&&distance(steps.at(-1),p)<.68)return;
      // Політ повітряної кулі, стрибки та запливи не є наземним маршрутом.
      if(p.y>world.walkH(p.x,p.z)+1.2 || !open(world,p.x,p.z))return;
      steps.push({x:p.x,z:p.z,seq:++path.seq});
      if(steps.length>200)steps.splice(0,32);
    };
    if(players)for(const pl of players)record(pl);
    else record(player);
    for(const [pid,p] of this.leaders)if(p.here!==this.time)this.leaders.delete(pid);
  }
  choose(c) {
    const w=this.level.world;
    let best=Infinity,guide=null;
    for(const path of this.leaders.values()){
      const d=distance(c,path.pos)-(path.pid===c.leader?3:0);
      if(d<best){best=d;guide=path}
    }
    c.goal=null;
    if(!guide)return;
    const {pos:p,steps}=guide;
    if(c.leader!==guide.pid){
      c.leader=guide.pid;
      c.passed=0;
      c.detour=null;
    }
    const d=distance(c,p);
    if(guide.crossing){
      const entry=crossingGoal(c,guide);
      if(distance(c,entry)<14&&clear(w,c,entry)){
        c.detour=null;
        c.goal=entry;
        return;
      }
    }
    if(!guide.crossing&&d<13 && p.y<w.walkH(p.x,p.z)+2.25){
      // На вільній площі люди розходяться, залишаючи центр для гравця.
      const offset={x:p.x+2.55*Math.cos(c.angle),z:p.z+2.55*Math.sin(c.angle)};
      if(clear(w,c,offset)) {
        c.detour=null;
        c.passed=guide.seq;
        if(distance(c,offset)>.82)c.goal=offset;
        return;
      }
    }
    for(let i=steps.length-1;i>=0;i--){
      const q=steps[i];
      if(q.seq<=c.passed)break;
      const gap=distance(c,q);
      if(gap>12)continue;
      if(gap<.241){c.passed=q.seq;break}
      if(clear(w,c,q)){
        c.detour=null;
        if(d>1.92||distance(p,q)>.81)c.goal=q;
        return;
      }
    }
    // Коли мандрівник перелетів на інший берег, ідемо до нього мостом.
    // Довгий шлях будуємо по черзі й тільки до останньої сухої точки.
    if(d<3||!steps.length)return;
    while(c.detour?.length && distance(c,c.detour[0])<.44)c.detour.shift();
    if(!c.detour?.length && this.time>=this.nextRoute){
      this.nextRoute=this.time+.42;
      c.detour=walkingRoute(w,c,steps.at(-1),radius);
    }
    c.goal=c.detour?.[0];
  }
  advance(c,dt) {
    if(c.delay>0){c.delay-=dt;return 0}
    if(c.march){
      if(!this.leaders.has(c.leader)){
        // Після виходу власника з кімнати учасники не залишаються на мурі.
        c.march.finished=true;
        c.march.limit=c.progress<c.march.r.lengths.at(-1)/2?0:c.march.r.lengths.at(-1);
      }
      const q=nextStep(c,dt),dx=q.x-c.x,dz=q.z-c.z,step=Math.hypot(dx,dz);
      if(step<.0001)return 0;
      c.x=q.x;c.z=q.z;
      c.rig.group.rotation.y=dampAngle(c.rig.group.rotation.y,Math.atan2(-dx,-dz),10,dt);
      return Math.min(6.4,step/dt);
    }
    const exiting=c.state==='exit';
    if(exiting)c.goal=c.exit;
    else if(this.time>=c.next) {
      this.choose(c);
      c.next=this.time+.167+c.lane*.016;
    }
    const p=c.goal;
    if(!p)return 0;
    const d=distance(c,p);
    if(d<(p.join ? .001 : .039)){
      if(p.join&&!p.join.finished){
        c.march=p.join;
        c.progress=c.march.r.lengths[c.march.begin];
      }
      if(exiting)c.state='follow';
      if(p.seq)c.passed=p.seq;
      c.goal=null;
      c.next=this.time;
      return 0;
    }
    const player=this.leaders.get(c.leader)?.pos;
    c.gap=player?distance(c,player):d;
    const speed=exiting?4.13:c.gap>9?10.16:c.gap>5?7.46:4.65;
    const k=Math.min(1,dt*speed/d),dx=p.x-c.x,dz=p.z-c.z;
    const x=c.x+dx*k,z=c.z+dz*k;
    if(!open(this.level.world,x,z)){
      c.detour=c.goal=null;
      c.next=this.time;
      return 0;
    }
    c.x=x;c.z=z;
    c.rig.group.rotation.y=dampAngle(c.rig.group.rotation.y,Math.atan2(-dx,-dz),10,dt);
    return Math.min(speed,6.4);
  }
}

// За звільненням у крипті та в палаці йде самостійний вихід до місця
// зустрічі. На сходах вибір поверху залежить від останньої висоти стоп.
export function exitRoute(w,index){
  if(w.castleDungeon){
    const t=w.castleDungeon,lane=(index-1)*.674;
    return [
      {x:t.x-5,z:t.z+lane},
      {x:t.tunnelStartX+21+lane,z:t.z+lane},
      {x:t.tunnelStartX+20+lane,z:t.z-1+lane},
      {x:t.tunnelStartX+20+lane,z:t.entranceZ+1+lane},
      {x:t.tunnelStartX+19+lane,z:t.entranceZ+lane},
      {x:t.tunnelStartX-.485,z:t.entranceZ+lane},
      {x:t.tunnelStartX-3.52,z:t.entranceZ+lane*2.087},
    ];
  }
  const a=w.zombieManor,t=a.stairs,lane=(index-2)*.627;
  const x=a.doors.at(-1)+lane;
  return [
    {x,z:a.hostage.z-.414},
    {x,z:t.z+lane},
    {x:t.startX+(t.steps+2)*t.stepD,z:t.z+lane},
    {x:t.startX-2,z:t.z+lane},
    {x:a.entrance.x-3.4,z:t.z+lane},
    {x:a.entrance.x-6.349,z:t.z+lane*2.235},
  ];
}

export function advanceExit(w,c,dt){
  if(c.delay>0){c.delay-=dt;return 0}
  const goal=c.route[c.next];
  if(!goal)return 0;
  const dx=goal.x-c.x,dz=goal.z-c.z,remaining=Math.hypot(dx,dz);
  const speed=w.castleDungeon?4.741:6.11;
  const mix=Math.min(1,dt*speed/Math.max(.00001,remaining));
  c.x+=mix*dx;c.z+=mix*dz;
  const dungeon=w.castleDungeon?.floorHeightAt(c.x,c.z);
  c.y=dungeon??standingHeight(w,c.x,c.z,c.y);
  c.rig.group.rotation.y=dampAngle(c.rig.group.rotation.y,Math.atan2(-dx,-dz),10,dt);
  if(mix===1&&++c.next===c.route.length){c.state='safe';c.cheerT=3.1}
  return speed;
}
