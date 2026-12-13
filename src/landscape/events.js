import * as T from 'three';
import { PI, TAU, pair, roof } from './shapes.js';
import { lantern } from './towers.js';
import { shield } from './north.js';
import { clamp } from '../utils.js';

const cream=0xffe6a3,gold=0xffbe32,red=0xc8271e,wood=0x5f322f,iron=0x25364d;
const teal=0x177f7b;

// Розмітка зони завжди лежить поза землею і зверху настилу.
function targetRing(s,r,color,move=false) {
  const ring=s.part('marker',[0,.115,0],g=>{
    g.ring(0,0,0,r,.067,color,[PI/2,0,0],36);
    for(let i=0;i<8;i++){
      const angle=TAU*i/8;
      g.block(Math.sin(angle)*r,.014,Math.cos(angle)*r,.133,.066,.562,cream,angle);
    }
  },new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.913,depthWrite:false}),false);
  ring.visible=false;
  if(move)ring.frustumCulled=false;
  return ring;
}

function parade(s) {
  const set=s.district.world.scenery;
  if(set?.name==='fiesta'){
    set.place(s.group,'cart');
    s.wheels=set.place(s.group,'cartwheels',0,.497,0,0,47,2);
    const pose=new T.Matrix4();
    for(const d of pair)for(const k of pair)s.glow(d*.966,2.77,k*1.464,0xff882f);
    s.wheels.instanceMatrix.setUsage(T.DynamicDrawUsage);
    s.roll=distance=>{
      if(distance===s.travel)return;
      s.travel=distance;
      pose.makeRotationX(distance/.499);
      for(let i=0;i<2;i++){
        pose.setPosition(0,0,(i?1:-1)*.98/s.wheels.scale.x);
        s.wheels.setMatrixAt(i,pose);
      }
      s.wheels.instanceMatrix.needsUpdate=true;
    };
  }else{
    const b=s.shell,q=s.detail;
    b.block(0,.827,0,1.947,.472,2.833,0xb51e49);
    b.block(0,1.066,0,2.084,.13,2.968,gold);
    b.block(0,.586,0,2.017,.117,2.874,teal);
    for(const a of pair){
      for(const z of [-1,1]){
        const x=a*.946;
        b.drum(x,.468,z,.466,.466,.213,wood,12,[0,0,PI/2]);
        q.ring(x*1.107,.464,z,.387,.06,gold,[0,PI/2,0],11);
        q.drum(x*1.118,.464,z,.177,.172,.143,teal,8,[0,0,PI/2]);
        b.block(x,1.629,z,.079,2.172,.092,teal);
        lantern(s,x,2.61,z,.201,0xf77645);
      }
      q.block(a*.981,.856,0,.151,.121,2.516,gold);
    }
    for(let i=-1;i<=1;i++)s.at(.51*i,1.112,.257*i,[.179*i,0,-.214*i],()=>{
      const paint=[teal,red,0x7d4ca9][1+i];
      b.drum(0,.712,0,.17,.17,1.448,paint,9);
      for(const y of [.338,.627,1.077])q.drum(0,y,0,.173,.173,.095,cream,9);
      b.drum(0,1.706,0,.014,.268,.541,gold,9);
    });
    for(const k of pair){
      q.drum(0,1.432,k*1.175,.296,.302,.617,0xf74b33,10,[0,0,PI/2]);
      for(const side of pair)q.drum(.323*side,1.432,k*1.175,.309,.313,.06,cream,10,[0,0,PI/2]);
    }
  }
  s.group.matrixAutoUpdate=true;
  s.ring=targetRing(s,5.86,0xffcb49);
  s.animate=(t,age,on,dt)=>{
    if(!on||age>8||age<s.next)return;
    const fx=s.level.effects;
    const center=s.group.position;
    if(!fx)return;
    const n=s.firework||0;
    const color=[0xff3965,0xffb738,0x24ebb9,0x9d8aff,0x5bb6ff][n%5];
    const pos=new T.Vector3(center.x+6.6*Math.sin(n*2.39),center.y+11.7+4.1*Math.cos(n*4.283),center.z-4+7*Math.cos(n*2.39));
    fx.burst(pos,color,24,{speed:8,up:3,life:1.482,size:1.152});
    fx.burst(pos,cream,6,{speed:4,up:4,life:.84,size:.92});
    s.firework=n+1;s.next=age+.499;
  };
}

function parcel(s) {
  s.ring=targetRing(s,2.426,0x61ffc1);
  s.box=s.part('catch',[0,0,0],b=>{
    b.block(0,.471,0,1.043,.934,1.066,0x148b92);
    for(const y of [.135,.828])b.block(0,y,0,1.136,.174,1.144,cream);
    for(const sign of pair){
      b.block(sign*.314,.485,0,.16,.98,1.166,0xdf7d27);
      b.block(0,.466,sign*.587,.221,.541,.04,cream);
      b.block(0,.466,sign*.591,.546,.194,.04,cream);
      for(const side of pair)b.beam([sign*.518,.932,side*.475],[sign*1.872,3.54,side*1.871],.037,.041,wood);
    }
    const sail=(i,t)=>[Math.cos(i*TAU/16)*2.878*Math.cos(t*PI/2),3.397+1.843*Math.sin(t*PI/2),
      Math.sin(i*TAU/16)*2.878*Math.cos(t*PI/2)];
    for(let i=0;i<16;i++)for(let j=0;j<4;j++){
      const f=[sail(i,j/4),sail(i+1,j/4),sail(i+1,(j+1)/4),sail(i,(j+1)/4)];
      b.face(f,i%2?red:cream);b.face(f.reverse(),i%2?red:cream,.79);
    }
  });
  s.box.visible=false;
  s.group.matrixAutoUpdate=true;
}

function spout(s) {
  const b=s.shell,q=s.detail;
  b.drum(0,-.041,0,1.641,1.779,.262,0x9b6849,14);
  b.drum(0,.122,0,1.414,1.47,.111,0x38aac1,14);
  q.ring(0,.166,0,1.451,.074,cream,[PI/2,0,0],16);
  b.ring(0,4.118,0,2.086,.199,gold,[PI/2,0,0],26);
  for(let j=0;j<12;j++){
    const a=TAU*j/12;
    q.oval(Math.sin(a)*2.133,4.219,Math.cos(a)*2.142,.235,.284,.254,cream,6,a);
    s.signal.drum(Math.sin(a)*1.947,4.462,Math.cos(a)*1.947,.021,.156,.393,0x73ecff,6);
  }
  s.jet=s.part('jet',[0,.169,0],g=>{
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      const r=.673+.235*(i%2);
      const h=2.411+.446*(i%4);
      g.drum(Math.sin(a)*r,h/2,Math.cos(a)*r,.032,.141,h,i%2?0x84f7ff:0x2dcdf3,6);
      g.oval(Math.sin(a)*r,h+.172,Math.cos(a)*r,.142,.187,.142,0xddfaff,6);
    }
  },new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.619,depthWrite:false}),false);
  s.ring=targetRing(s,1.319,0x66ffcb);
  s.jet.visible=false;
  s.animate=t=>{
    s.jet.scale.y=.873+.113*Math.sin(t*4.234);
    s.jet.rotation.y=t*1.227;
  };
}

function iceGate(s,i) {
  const b=s.shell,q=s.detail,cyan=0x5aeccf;
  for(const sign of pair){
    const x=sign*3.014;
    const h=3.815+(.277*(i%2));
    b.drum(x,.324,0,.417,.602,.954,0xd4eaff,6);
    b.drum(x,h*.5,0,.102,.164,h,wood,7);
    b.drum(x,h+.37,0,.023,.24,.769,cyan,6);
    b.panel([[x,h-.092],[x+2.057*sign,h-.12],[x+1.528*sign,h-.677],[x+1.964*sign,h-1.11],[x,h-1.073]],0,.055,i%2?teal:red);
    shield(q,x,1.825,0,.565,teal);
    s.signal.drum(x,3.019,0,.159,.217,1.412,cyan,8);
    s.glow(x,h,0,cyan);
  }
  b.beam([-3.016,3.775,0],[0,4.413,0],.204,.256,wood);
  b.beam([3.016,3.775,0],[0,4.413,0],.204,.256,wood);
  for(let j=0;j<=i;j++)s.signal.drum((j-i*.5)*.454,3.896,0,.197,.025,.486,cyan,4,PI/4);
  s.ring=targetRing(s,2.496,cyan);
}

function drum(s) {
  const b=s.shell,q=s.detail,set=s.district.world.scenery;
  const detailed=set?.name==='matsuri';
  if(detailed)set.place(s.group,'taiko',0,2.153,0);
  for(const side of pair) {
    b.block(side*2.799,1.843,0,.332,4.659,.32,red);
    b.block(side*2.801,.532,0,.677,1.353,.659,iron);
    q.block(side*2.765,3.539,0,.676,.272,.686,gold);
    b.beam([side*1.633,.107,.342],[side*.79,1.962,.083],.203,.251,wood);
    lantern(s,side*2.104,3.178,.066,.329,0xf2552e);
    s.glow(side*2.124,3.178,.067,0xff6217);
    s.signal.drum(0,2.149,side*.886,.544,.541,.067,0xff3926,18,[PI/2,0,0]);
    if(detailed)continue;
    b.drum(0,2.152,side*.764,1.321,1.313,.136,cream,24,[PI/2,0,0]);
    q.ring(0,2.154,side*.829,1.304,.095,iron,0,24);
    for(let i=0;i<24;i++){
      q.oval(1.194*Math.cos(i*TAU/24),2.154+1.194*Math.sin(i*TAU/24),side*.867,.051,.056,.031,iron,5);
    }
  }
  if(!detailed)b.drum(0,2.157,0,1.366,1.352,1.435,red,23,[PI/2,0,0]);
  b.block(0,4.048,0,6.11,.29,.538,iron);
  roof(b,0,4.215,0,7.287,3.18,1.151,.411,0x293d5d,gold,.316);
  s.wave=targetRing(s,1,0xff9a32);
  s.wave.position.y=.238;
  s.ring=targetRing(s,2.897,0x73ffdf);
  s.ring.position.z=5.764;
}

function sentinel(s,i) {
  const b=s.shell,q=s.detail;
  const clay=[0xaf5133,0xb65e34,0x9a442c][i];
  const stone=0x705349;
  b.drum(0,.239,0,1.232,1.484,.528,stone,8,PI/8);
  b.drum(0,.589,0,1.101,1.198,.221,0xbf8668,8,PI/8);
  q.ring(0,.714,0,.999,.077,gold,[PI/2,0,0],16);
  const set=s.district.world.scenery;
  if(set?.name==='terracotta')s.guard=set.place(s.group,'sentinel',0,.701,0,0,49);
  else s.guard=s.part('guardian',[0,.701,0],a=>{
    const hair=0x67312a,shade=0x873a2b;
    for(const sign of pair){
      const x=sign*.293;
      a.block(x,.133,.119,.451,.319,.728,shade);
      a.drum(x,.586,0,.232,.203,.764,clay,8);
      a.drum(x,.838,0,.247,.233,.097,shade,8);
      a.oval(sign*.56,1.793,0,.277,.361,.274,clay,8);
      a.beam([sign*.632,1.774,.032],[sign*.563,1.319,.311],.322,.427,clay,9);
      a.beam([sign*.512,1.349,.349],[sign*.186,1.421,.522],.296,.362,shade,8);
      a.oval(sign*.217,1.427,.559,.161,.163,.161,clay,8);
    }
    a.drum(0,1.137,0,.46,.726,.736,shade,8,PI/8);
    a.drum(0,1.778,0,.586,.511,.691,clay,10);
    for(let j=0;j<4;j++)for(let k=-2;k<=2;k++)
      a.block(k*.192,1.619+j*.124,.517-.034*k*k,.179,.104,.091,(j+k)%2?shade:clay);
    a.drum(0,1.486,0,.563,.569,.131,0x733738,11);
    a.oval(0,2.369,0,.396,.384,.499,clay,12);
    a.oval(0,2.716,-.061,.421,.382,.286,hair,10);
    a.drum(0,2.984,-.119,.206,.167,.222,shade,10);
    a.drum(0,2.716,0,.443,.421,.143,shade,10);
    for(const sign of pair){
      a.block(sign*.149,2.469,.35,.192,.076,.064,hair,[0,0,.189*sign]);
      a.oval(sign*.154,2.404,.343,.066,.051,.032,iron,7);
      a.oval(sign*.379,2.322,.007,.084,.093,.142,clay,7);
      a.block(sign*.087,2.198,.392,.179,.057,.085,hair,[0,0,-.331*sign]);
    }
    a.block(0,2.337,.391,.099,.206,.083,clay);
    a.drum(0,1.429,.543,.089,.092,1.179,0xc58245,8,[0,0,PI/2]);
    a.panel([[-.451,0],[.451,0],[0,.494]],0,.099,gold);
    a.block(0,.081,.955,.171,.118,.637,gold);
    a.at(0,.078,1.238,[-PI/2,0,0],p=>p.panel([[-.477,0],[.477,0],[0,-.472]],0,.123,gold));
  });
  // Блакитний рельєф на підлозі вказує бік, до якого треба повернути обличчя.
  s.signal.block(0,.158,1.966,.264,.129,.986,0x66ffd2);
  s.signal.at(0,.186,2.282,[-PI/2,0,0],a=>a.panel([[-.667,0],[.669,0],[0,-.7]],0,.137,0x66ffd2));
  s.ring=targetRing(s,2.179,0xffbf42);
}

export function eventArt(finale) {
  const {level,id,points}=finale;
  const w=level.world;
  const craft=({ESP:parade,PRT:parcel,ITA:spout,SWE:iceGate,JPN:drum,CHN:sentinel})[id];
  const anchors=['ESP','PRT'].includes(id)?points.slice(0,1):points;
  return anchors.map((origin,i)=>{
    const anchor=id==='JPN'?{x:origin.x,z:origin.z-5.764}:origin;
    const site=w.art.site('finale-'+i,anchor,s=>craft(s,i),{yaw:origin.yaw||0,
      y:id==='PRT'?w.quay.top:w.walkH(anchor.x,anchor.z),range:191});
    if(id==='ESP')site.level=level;
    if(id==='ITA'){
      site.pad={x:origin.x,z:origin.z,y:site.origin.y,power:16.279,cd:Infinity};
      w.jumpPads.push(site.pad);
    }
    return site;
  });
}

function move(site,p,y) {
  site.group.position.set(p.x,y,p.z);
  site.origin.x=p.x;site.origin.z=p.z;site.origin.y=y;
}

export function paintEvent(f,instant=false,dt=.016) {
  const {id,sites,step,points,level,phase}=f;
  const active=f.m.state==='active';
  const complete=f.m.state==='done';
  const w=level.world;
  for(let i=0;i<sites.length;i++){
    const s=sites[i];
    const current=active&&i===f.index;
    const done=complete||i<step;
    s.ring.visible=current;
    if(id==='PRT'){
      const point=f.target;
      move(s,point,w.quay.top);
      s.box.visible=active&&f.started;
      s.box.position.set(1.38*Math.sin(phase*TAU)*(1-phase),Math.max(0,1-phase)*10,0);
      s.box.rotation.z=.137*Math.sin(TAU*phase*2);
      s.setActive(complete);
    }else if(id==='ESP'){
      const q=f.cart();
      move(s,q,w.walkH(q.x,q.z)+.063);
      const dx=Math.sin(q.yaw),dz=Math.cos(q.yaw);
      const tilt=(w.walkH(q.x+dx,q.z+dz)-w.walkH(q.x-dx,q.z-dz))/2;
      s.group.rotation.set(-Math.atan(tilt),q.yaw,0,'YXZ');
      s.roll?.(phase*f.length);
      s.ring.visible=active;
      if(instant&&complete)s.next=10;
      s.setActive(complete);
    }else if(id==='ITA'){
      const enable=current&&!done;
      if(enable!==s.enabled){
        s.enabled=enable;
        s.pad.cd=enable?0:Infinity;
      }
      s.jet.visible=enable;
      s.setActive(done||current);
    }else if(id==='SWE'){
      s.setActive(done||current);
    }else if(id==='JPN'){
      s.wave.visible=active&&f.started;
      const r=clamp(phase*6.958,.113,8.52);
      s.wave.scale.set(r,1,r);
      s.wave.material.color.setHex(phase>.747&&phase<1.097?0x76ffc6:0xff7844);
      s.setActive(complete||phase>.738);
    }else{
      const angle=f.facing(i)*PI/2;
      const delta=angle-s.guard.rotation.y;
      s.guard.rotation.y+=instant?delta:Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-11*dt));
      s.setActive(f.facing(i)===0);
    }
  }
}
