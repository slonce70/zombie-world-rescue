import * as T from 'three';
import { t, interactKey } from '../i18n.js';
import { clamp, lerp, smoothstep } from '../utils.js';
import { Batch, PI } from '../landscape/shapes.js';
import {basketPoints,liftPlayer} from '../landscape/cabin.js';

export function rescueCue(country) {
  const k=interactKey();
  switch(country){
    case 'UKR':return t('Натисни {k} — відчини хлів',{k});
    case 'MOON':return t('Натисни {k} — відкрий аварійний модуль',{k});
    case 'DEU':return t('{k} · Відчини майстерню',{k});
    case 'FRA':return t('{k} · Відчини пекарню',{k});
    case 'ESP':return t('{k} · Випусти музикантів',{k});
    case 'PRT':return t('{k} · Звільни рибалок',{k});
    case 'ITA':return t('{k} · Відчини тратторію',{k});
    case 'SWE':return t('{k} · Увійди до довгого дому',{k});
    case 'JPN':return t('{k} · Відчини чайний дім',{k});
    case 'CHN':return t('{k} · Відчини дім сувоїв',{k});
    default:return t('{k} · Відчини двері',{k});
  }
}

// Окремі оригінальні предмети у світі замість однакового куба.
export function relic(world,id) {
  const b=new Batch();
  if(id==='balloon'){
    b.drum(0,.596,0,.353,.353,.954,0xc83565,14);
    b.oval(0,1.091,0,.354,.266,.353,0x952b50,12);
    b.drum(0,1.366,0,.123,.123,.201,0xdd8e2e,9);
    b.ring(0,1.542,0,.135,.039,0xffcb45);
    for(const y of [.15,.396,.88])b.drum(0,y,0,.378,.378,.104,0xffcc66,14);
    b.drum(0,.081,0,.396,.409,.126,0x382842,14);
  }else if(id==='bazaar'){
    for(let i=0;i<3;i++){
      const mat=[0xb42039,0x126496,0xda483e][i];
      const x=(i-1)*.34,y=i===1?.651:.279;
      b.drum(x,y,0,.273,.273,1.303,mat,12,[PI/2,0,0]);
      for(const sign of [-1,1]){
        for(const z of [.29,.512,.59])b.drum(x,y,sign*z,.284,.284,.04,0xffcf6c,12,[PI/2,0,0]);
        for(let j=0;j<3;j++)b.drum(x,y,sign*(.657+j*.009),.207-.069*j,.207-.069*j,.021,j%2?mat:0xffe6aa,12,[PI/2,0,0]);
      }
    }
  }else if(id==='tomb'){
    b.drum(0,.143,0,.549,.671,.286,0x986135,7);
    b.drum(0,.368,0,.244,.443,.277,0xe8a948,7);
    for(const side of [-1,1]){
      b.drum(0,.946,side*.084,.464,.463,.081,0x057682,16,[PI/2,0,0]);
      b.drum(0,.967,side*.133,.315,.309,.074,0x27dbd9,14,[PI/2,0,0]);
      b.ring(0,.946,side*.153,.437,.066,0xffc42c);
      b.ring(0,1.061,side*.192,.117,.034,0xffdf70);
      b.block(0,.831,side*.191,.061,.302,.061,0xffdf70);
      b.block(0,.925,side*.194,.281,.067,.048,0xffdf70);
    }
  }else return null;
  return b.mesh(world.art.surface.clone(),id+'/item');
}

// Ціль завжди на доступному боці орієнтира, вільна від дерев і води.
// Враховуємо, що розміри самої піраміди не масштабуються разом із картою.
export function missionItem(world,id,i) {
  const params=world.map.landmarkParams;
  if(id==='tomb'){
    const p=i?params.pyramids:params.sphinx;
    return {x:p.x+(i?20.34:-8.92),z:p.z+(i?2.16:1.75)};
  }
  if(id==='balloon')return world.map.canisters?.[i];
  if(id==='bazaar')return world.map.rugs?.[i];
  return null;
}

const BOARD=5, FLIGHT=12, FINISH=BOARD+FLIGHT;

export function makeFlight(w) {
  const end=w.layout.warehouse;
  const x=end.x,z=end.z-12;
  const row=()=>Array.from({length:4},()=>new T.Vector3());
  return {time:0,riders:0,seats:row(),pets:row(),finish:{x,z,y:w.groundH(x,z)},riding:false,landed:false};
}

// За повільної мережі останній знімок польоту може одразу перейти
// до стану після висадки. Не губимо локального пасажира між кадрами.
export function syncFlight(level,m,time,riders) {
  const f=m.flight;
  const mask=1<<(level.net?.myPid?.()||1);
  const remoteTime=clamp((time||0)/100,0,FINISH);
  const arriving=remoteTime===FINISH&&!f.landed&&(f.riders&mask);
  f.time=remoteTime;
  f.riders=(riders|0)|(arriving?mask:0);
}
export function boarding(level,m,pid,near) {
  if(!m?.flight||!m.delivered||m.flight.time>=BOARD||!near(m.dest.x,m.dest.z,5.75))return;
  m.flight.riders|=(1<<pid);
}

export function animateFlight(owner,m,dt,input,allow) {
  const l=owner.level,w=l.world, f=m.flight, craft=w.balloon;
  if(!craft||!f||f.landed)return;
  const local=l.player,pid=l.net?.myPid?.()||1;
  const mask=1<<pid;
  if(m.delivered)f.time=Math.min(FINISH,f.time+dt);
  const close=(x,z,r)=>Math.hypot(x-local.pos.x,z-local.pos.z)<r;
  if(m.delivered&&f.time<BOARD&&close(m.dest.x,m.dest.z,5.68)&&!(f.riders&mask)){
    owner.prompt={text:t('{k} · Злетіти до льоху · {n} с',{k:interactKey(),n:Math.ceil(BOARD-f.time)}),hold:false};
    if(allow&&input.pressed('KeyE')&&local.health>0){
      if(l.mirror)l.net.sendUse('balloon');
      else boarding(l,m,pid,close);
      input.justPressed.delete('KeyE');
    }
  }
  if(!l.mirror&&local.health<=0)f.riders&=~mask;
  const u=clamp((f.time-BOARD)/FLIGHT,0,1);
  const travel=smoothstep(.047,.954,u);
  const x=lerp(craft.cx,f.finish.x,travel);
  const z=lerp(craft.cz,f.finish.z,travel)+11.73*Math.sin(PI*u);
  const y=lerp(craft.base,f.finish.y+.091,travel)+Math.sin(PI*u)*23.3+(1-travel)*.066*Math.sin(w.time*1.7);
  craft.g.position.set(x,y,z);
  craft.g.rotation.z=Math.sin(w.time*1.31)*.025;
  craft.g.rotation.y=.176*Math.sin(w.time*.519);
  l.balloonRide=f.riders?f:null;
  if(f.riders)basketPoints(w,craft,f,smoothstep(.957,1,u));
  if(f.riders&mask&&local.health>0){
    // Посадка за окремим натисканням. Інші гравці лишаються на землі.
    const dest=f.seats[pid-1];
    if(!f.boarding)f.boarding={start:local.pos.clone(),duration:0};
    const b=f.boarding;
    b.duration+=dt;
    const blend=u>=1?1:smoothstep(0,.433,b.duration);
    const lift=.894*Math.sin(PI*blend);
    liftPlayer(local,lerp(b.start.x,dest.x,blend),lerp(b.start.y,dest.y,blend)+lift,lerp(b.start.z,dest.z,blend));
    f.riding=blend===1;
  }
  if(u===1){f.landed=true;f.riding=false;f.riders=0;l.balloonRide=null}
}

// Дві хвилі виходять з різних боків входу. Усі десять противників
// обліковуються цим етапом, а не віддаленою зоною складу.
export function awaken(owner,m,dt) {
  const l=owner.level, fight=m.ambush, center=m.site;
  const alive=fight.guards.filter(z=>!z.gone&&z.state!=='dead');
  const present=(l.players||[l.player]).some(pl=>pl.health>0&&Math.hypot(pl.pos.x-center.x,pl.pos.z-center.z)<24);
  if(present&&fight.spawned<10){
    fight.timer-=dt;
    if(fight.timer<=0&&(fight.spawned===0||alive.length<3)){
      const sign=fight.spawned?1:-1;
      for(let j=0;j<5;j++){
        const x=center.x+sign*(2.5+j*1.35),z=center.z+.73+(j%2)*2.25;
        const e=l.zombies.spawn(j===4?'runner':'mummy',x,z,{guard:true,zone:'tomb'});
        e.aggroed=true;e.state='chase';
        fight.guards.push(e);
        alive.push(e);
      }
      fight.spawned+=5;
      fight.timer=1.992;
    }
  }
  fight.left=10-fight.spawned+alive.length;
  fight.target=alive.length?{x:alive[0].x,z:alive[0].z}:center;
  m.title=t('Відбий напад мумій · {n}/10',{n:10-fight.left});
  return !fight.left;
}

// У польському кварталі вогонь — окрема анімована частина. До моменту
// запалення видимі лише каміння, поліна й підставка.
export function hearth(w,x,z,i) {
  const b=new Batch(),fire=new Batch();
  for(let j=0;j<11;j++){
    const a=2*PI*j/11;
    b.oval(Math.sin(a)*.95,.102,Math.cos(a)*.95,.265,.208,.353,
      [0x65444b,0x654f52,0x847077][j%3],6,a);
    const u=.33*Math.sin(a),v=.33*Math.cos(a);
    fire.drum(u,.65+.12*(j%3),v,.025,.225,1.052+.25*(j%3),j%2?0xffe186:0xff6929,5,[u*.74,0,v*.65]);
  }
  for(const sign of [-1,1]){
    b.drum(.375*sign,.214,0,.147,.147,1.586,0x532633,8,[PI/2,0,0]);
    b.drum(0,.433,.367*sign,.137,.137,1.613,0x8c4e33,8,[0,0,PI/2]);
  }
  fire.drum(0,1.17,0,.017,.399,1.653,0xffe1a3,6);
  const base=b.mesh(w.art.surface,'bonfire/'+i);
  const lamp=fire.mesh(new T.MeshBasicMaterial({vertexColors:true}),'flame/'+i,false);
  lamp.visible=false;
  const site=w.art.site('campfire-'+i,{x,z},s=>{
    s.glow(0,.798,0,0xff8c3d);
    s.animate=t=>{
      s.bloom.visible=lamp.visible;
      if(lamp.visible){
        lamp.rotation.y=t*1.72;
        lamp.scale.y=.891+.115*Math.sin(t*7.7+i)+.042*Math.sin(t*12);
      }
    };
  });
  return {base,lamp,site};
}

// У крамниці велика плоска позначка затуляла сам предмет. Вона тане,
// щойно можна взаємодіяти. До початку завдання вільно оглядаємо зал.
export function showRelics(m,player){
  const active=m.state==='active';
  const p=player.pos;
  for(const item of m.items){
    if(item.taken)continue;
    item.mesh.visible=active;
    if(!active||!item.icon)continue;
    const d2=(p.x-item.x)**2+(p.z-item.z)**2;
    item.icon.visible=d2>2.65;
    item.icon.material.opacity=smoothstep(2.65,24,d2);
  }
  const q=m.dest;
  if(!q.ring)return;
  q.icon.visible=q.ring.visible=active&&m.found===m.items.length;
  if(q.icon.visible){
    const d2=(p.x-q.x)**2+(p.z-q.z)**2;
    q.icon.material.opacity=smoothstep(.86,15.1,d2);
  }
}
