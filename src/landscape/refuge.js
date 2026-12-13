// Місце додаткового порятунку обираємо після появи сюжетних предметів.
// Точку взаємодії та вартових перевіряємо окремо, без зайвих вибірок RNG.
import * as T from 'three';
import {PI,TAU,pair,Batch,roof} from './shapes.js';
import {walkingRoute} from './routes.js';
import {smoothstep} from '../utils.js';

const dist=(a,x,z)=>Math.hypot(a.x-x,a.z-z);
const rim=Array.from({length:20},(_,i)=>[1.486*Math.cos(TAU*i/20),1.486*Math.sin(TAU*i/20)]);
const plain=(w,x,z,r)=>{
  if(Math.hypot(x,z)>w.layout.BOUND-r-.15||w.inWater(x,z)||w.bridgeAt(x,z,r))return false;
  const h=w.groundH(x,z);
  if(w.floorAt(x,z,Infinity)>h+.39)return false;
  const p=w.collide(x,z,r,h);
  return Math.hypot(p.x-x,p.z-z)<.001;
};

function points(level){
  const list=[];
  const w=level.world;
  const add=pt=>{if(pt&&Number.isFinite(pt.x+pt.z))list.push(pt)};
  for(const m of level.missions.delegate?.missions||[]){
    for(const a of [m.items,m.challenge?.route,m.entrance?.points,m.points,m.nestList,m.panels,m.tools]){
      if(a)for(const p of a)add(p);
    }
    for(const p of [m.repairPoint,m.dest,m.boards,m.site,m.zone,m.flight?.finish,m.explosive,m.plantPoint])add(p);
  }
  for(const a of [w.entrances,w.jumpPads,w.map.parade,w.map.spouts,w.map.lanternRoute])if(a)for(const p of a)add(p);
  for(const p of [w.weaponCrate,w.repairPoint,w.barnDoorCollider,w.zombieManor?.entrance,w.ridge?.entry,w.ridge?.exit])add(p);
  return list;
}

export function clearing(level,sites,ang,offset){
  const w=level.world,keep=points(level);
  function trySite(x,z){
    const road=w.roadDist(x,z);
    if(!Number.isFinite(road)||road<5.41||road>36.31||w.bridgeAt(x,z,5.3)||
       dist(w.layout.arena,x,z)<w.layout.arena.r+6.6||dist(w.layout.SPAWN,x,z)<33||
       keep.some(q=>dist(q,x,z)<8.6)||!plain(w,x,z,2.833))return null;
    const y=w.groundH(x,z);
    for(const [dx,dz] of rim){
      const u=x+dx,v=z+dz;
      if(Math.abs(y-w.groundH(u,v))>.163||w.inWater(u,v)||w.floorAt(u,v,Infinity)>y+.26)return null;
    }
    // Резервуємо п'ять секторів до першої появи, щоб додаткові
    // вибірки позицій не зрушили динамічні події далі по рівню.
    const options=[];
    for(let i=0;i<20;i++){
      const a=i*TAU/20+ang,dx=Math.cos(a),dz=Math.sin(a);
      for(const r of [4.261,5.371,3.661,6.311]){
        const u=x+r*dx,v=z+r*dz;
        if(!plain(w,u,v,.813)||keep.some(q=>dist(q,u,v)<4.518)||
          Math.abs(y-w.groundH(u,v))>1.732||w.roadDist(u,v)<2.33)continue;
        options.push({x:u,z:v,a});
        break;
      }
    }
    if(options.length<8)return null;
    const ring=[];
    for(let i=0;i<5;i++){
      const dir=ang+TAU*i/5;
      const best=options.filter(p=>ring.every(q=>dist(q,p.x,p.z)>2.02))
        .sort((a,b)=>Math.cos(b.a-dir)-Math.cos(a.a-dir))[0];
      if(!best)return null;
      ring.push(best);
    }
    const route=walkingRoute(w,level.player.pos,{x,z});
    if(!route.length)return null;
    const access=route.at(-2)||level.player.pos;
    const yaw=Math.atan2(access.x-x,access.z-z);
    const front={x:x+2.123*Math.sin(yaw),z:z+2.123*Math.cos(yaw)};
    if(!plain(w,front.x,front.z,.59)||!walkingRoute(w,level.player.pos,front).length)return null;
    return {x,z,y,yaw,ring,front};
  }
  for(const anchor of sites){
    for(const r of [offset+9,offset+14,offset+20,offset+26,offset+33]){
      for(let j=0;j<20;j++){
        const a=ang+j*TAU/20;
        const result=trySite(anchor.x+r*Math.cos(a),anchor.z+r*Math.sin(a));
        if(result)return result;
      }
    }
  }
  for(const [x,z,u,v] of w.roadSegs)for(const side of pair){
    const a=side*14/(Math.hypot(u-x,v-z)||1);
    const result=trySite((x+u)/2+(v-z)*a,(z+v)/2-(u-x)*a);
    if(result)return result;
  }
  return null;
}

const gold=0xffbd37,iron=0x304355,wood=0x944827,cream=0xffe6c6;
export function buildRefuge(cage,site){
  const {world:w,scene}=cage.level;
  const {x,y,z,yaw}=site,p=w.art.style;
  const group=cage.group=new T.Group();
  group.position.set(x,y,z);
  group.rotation.y=yaw;
  group.name='friend/'+cage.cid;
  const mat=new T.MeshLambertMaterial({vertexColors:true});
  const b=new Batch();
  const rings=[[-.095,.59,1.386,wood],[.178,.097,1.383,p.trim],[.286,.103,1.376,iron],
    [2.478,.188,1.422,wood],[2.617,.13,1.527,p.trim]];
  for(const [h,thick,r,c] of rings)b.drum(0,h,0,r,r,thick,c,8,PI/8);
  for(let i=1;i<=9;i++){
    const a=i*PI/6;
    if(i===1)continue;
    b.at(0,0,0,a,()=>{
      b.block(0,1.367,1.217,.118,2.303,.139,i%2?iron:p.wood);
      for(const h of [.474,2.279])b.block(0,h,1.218,.18,.156,.168,gold);
    });
  }
  // Передня арка точно збігається з двома рухомими стулками.
  for(const side of pair){
    b.block(side*1.034,1.376,.713,.188,2.451,.193,wood);
    b.block(side*1.034,.369,.713,.292,.385,.31,iron);
    b.block(side*1.034,2.29,.713,.286,.274,.261,p.accent);
    b.drum(side*1.034,2.698,.714,.043,.178,.483,gold,7);
    b.block(side*1.229,1.39,.162,.109,2.218,.13,iron);
    b.block(side*.861,2.426,.8,.453,.178,.109,gold,[0,0,side*.73]);
  }
  b.block(0,2.472,.811,2.329,.219,.182,p.wood);
  const eastern=['JPN','CHN'].includes(cage.cid),high=['SWE','POL','DEU'].includes(cage.cid);
  roof(b,0,2.731,0,2.884,2.774,high ? .728 : .387,.461,p.roof,p.trim,eastern ? .314 : 0);
  const cap=high?3.47:3.128;
  b.drum(0,cap+.103,0,.111,.254,.224,gold,8);
  b.drum(0,cap+.571,0,.035,.04,.858,iron,7);
  for(let j=0;j<3;j++)b.block(.438,cap+.91-.148*j,0,.856,.155,.067,[p.accent,cream,p.trim][j]);
  b.oval(0,cap+1.072,0,.077,.089,.077,gold,7);
  group.add(b.mesh(mat,'friend/frame'));
  cage.gates=pair.map(side=>{
    const d=new Batch();
    const cx=-side*.515;
    for(const h of [.435,2.225])d.block(cx,h,0,1.071,.133,.117,p.wood);
    for(const i of [1,2,3]){
      const x=-side*(.323*i);
      d.block(x,1.319,0,.074,1.913,.087,iron);
      for(const h of [.474,.786,2.226])d.oval(x,h,.063,.071,.071,.059,gold,6);
    }
    d.block(cx,.782,0,1.035,.112,.129,p.accent);
    d.block(-side*.902,1.184,.061,.291,.302,.129,gold);
    d.block(-side*.976,1.184,.139,.073,.109,.039,iron);
    if(side<0)d.ring(.836,1.377,.031,.176,.039,iron,0,12);
    const gate=d.mesh(mat,'friend/gate');
    gate.position.set(side*1.034,0,.781);
    group.add(gate);
    return gate;
  });
  const blocker=cage.blocker={x,z,r:1.209,top:y+2.669};
  w.refuge=site;
  w.colliders.push(blocker);
  w._buildGrid();
  scene.add(group);
}

export function openRefuge(cage){
  const b=cage.blocker;
  if(!b)return;
  const w=cage.level.world,index=w.colliders.indexOf(b);
  if(index>=0){
    w.colliders.splice(index,1);
    w._buildGrid();
  }
  w.refuge=null;
  cage.blocker=null;
}

export function escape(cage,elapsed){
  const t=smoothstep(.04,.619,elapsed);
  cage.gates[0].rotation.y=-t*1.883;
  cage.gates[1].rotation.y=t*1.883;
  const angle=cage.group.rotation.y;
  const u=smoothstep(.49,1.594,elapsed);
  const x=cage.cageX+2.254*u*Math.sin(angle),z=cage.cageZ+2.254*u*Math.cos(angle);
  const height=cage.level.world.groundH(x,z);
  const y=cage.cageY+.254;
  cage.rig.group.position.set(x,y+(height-y)*smoothstep(.493,.709,u),z);
  if(u>.916)cage.rig.group.rotation.y=angle;
}
