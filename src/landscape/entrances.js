// Моделі перших завдань. Шар з дією зникає після порятунку, фасад
// і стулки використовують ту саму геометрію протягом усієї глави.
import {PI,TAU,pair} from './shapes.js';

const gold=0xffb52c,iron=0x233349,wood=0x784028,cream=0xffefbb,red=0xcb242a;
const mint=0x47ffc7,blue=0x28b2e2,leaf=0x479032;
const flat=[PI/2,0,0],side=[0,0,PI/2];

function winch(s,i) {
  const b=s.shell;
  if(i===1){
    for(let k=0;k<3;k++)for(const d of pair)
      s.lamps.beam([0,.086,.772-k*.827],[.596*d,.086,1.323-k*.827],.184,.157,gold);
    return;
  }
  for(const d of pair){
    b.block(.602*d,1.24,2.351,.195,1.138,.356,iron);
    b.drum(.583*d,1.236,2.331,.371,.371,.227,iron,14,side);
    b.drum(.583*d,1.236,2.331,.317,.317,.258,gold,12,side);
  }
  for(let k=-4;k<=4;k++)b.drum(k*.109,1.238,2.331,.253,.25,.102,0x59636e,10,side);
  b.block(0,.633,2.375,1.597,.165,.448,iron);
  for(let j=0;j<7;j++)b.block(-.669+j*.221,.636,2.129,.105,.158,.036,gold,.143);
  s.rope=s.part('cable',[0,1.2,2.187],g=>{
    g.drum(0,0,-.5,.043,.043,1,cream,8,flat);
    for(let j=1;j<5;j++)g.drum(0,0,-j*.196,.054,.054,.069,gold,8,flat);
  });
  s.hook=s.part('hook',[0,1.174,-.046],g=>{
    g.ring(0,0,0,.291,.082,iron);
    g.ring(0,0,-.021,.239,.052,gold);
    g.block(0,.293,0,.177,.212,.139,red);
  });
}

function bellows(s) {
  const b=s.shell;
  b.drum(0,.08,0,1.296,1.368,.218,wood,12);
  for(const d of pair)b.beam([.62*d,.144,.867],[.164*d,.363,2.16],.203,.211,gold);
  s.cushion=s.part('bellows',[0,.115,0],g=>{
    for(let k=0;k<5;k++)g.drum(0,.038+k*.047,0,k%2?1.271:1.123,k%2?1.106:1.296,.063,k%2?0xa02835:0xeb5542,12);
    g.drum(0,.273,0,1.229,1.269,.106,0x93392c,12);
    g.ring(0,.316,0,1.127,.053,gold,flat);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      g.oval(.986*Math.cos(a),.348,.986*Math.sin(a),.066,.054,.066,cream);
    }
    for(const dir of pair)g.beam([0,.34,.363],[dir*.558,.34,-.199],.191,.064,cream);
    g.block(0,.34,-.21,.193,.068,.624,cream);
  });
  s.puffs=s.part('steam',[0,1.62,2.865],g=>{
    for(let k=0;k<4;k++)g.oval(k%2?.28:-.127,.416*k,0,.323+.088*k,.32,.294,0xf5ebd3,8);
  });
}

function buoy(s,i) {
  const b=s.shell;
  const color=[0xe63c26,0x0aa3a5,0xf77a1c][i];
  if(i===1){
    // Діагональна сітка підвішена перед воротами.
    for(const d of pair){
      b.drum(d*1.77,1.357,2.193,.104,.121,2.564,wood,9);
      for(let j=-3;j<4;j++){
        const a=j*.421,u=Math.min(1.663,a+.984),v=Math.max(-1.663,a-.984);
        b.beam([d*v,1.231+(v-a),2.2],[d*u,1.231+(u-a),2.2],.042,.042,cream,5);
      }
    }
    for(const h of [.235,2.221])b.block(0,h,2.193,3.737,.084,.093,gold);
  }
  s.buoy=s.part('float',[0,.857,0],g=>{
    g.oval(0,0,0,.339,.486,.339,color);
    g.drum(0,0,0,.346,.346,.185,cream,10);
    g.ring(0,.519,0,.147,.05,iron);
    for(let j=0;j<3;j++)g.ring(0,-.352-j*.069,0,.311,.048,0xe29d4f,flat);
  });
}

function tray(s,i) {
  const b=s.shell;
  b.drum(0,.081,0,.973,1.039,.176,0x483037,12);
  b.drum(0,.201,0,.863,.769,.147,cream,14);
  b.ring(0,.284,0,.826,.045,0x238480,flat);
  s.food=s.part('ingredient',[0,.829,0],g=>{
    if(i===0){
      for(const d of pair)g.oval(d*.254,0,0,.3,.293,.311,0xe03223,11);
      g.oval(0,.296,.052,.298,.301,.295,red,11);
      for(let j=0;j<5;j++)g.oval(Math.sin(j*1.257)*.111,.59,.041+Math.cos(j*1.257)*.101,.078,.032,.164,leaf,7,j*1.257);
    }else if(i===1){
      g.at(0,.123,0,-.242,h=>{
        h.panel([[-.519,-.318],[.529,-.318],[.024,.421]],0,.653,0xffcb38);
        for(const [x,y,r] of [[-.232,-.14,.085],[.14,-.098,.114],[.006,.178,.065]]){
          h.drum(x,y,-.329,r,r,.025,0xd97520,12,flat);
        }
      });
    }else{
      for(let j=0;j<5;j++){
        const a=j*TAU/5;
        g.oval(.267*Math.cos(a),.153,.267*Math.sin(a),.214,.437,.086,j%2?leaf:0x74c24c,9,[0,-a,1.08]);
      }
      g.drum(0,.037,0,.056,.049,.52,0x377928,8);
    }
  });
}

function hearth(s,i){
  const b=s.shell;
  if(i){
    s.ice=s.part('ice',[0,.041,1.982],g=>{
      for(let j=-4;j<=4;j++){
        const h=1.677+.67*Math.cos(1.61*j);
        g.drum(j*.421,h/2,0,.053,.488,h,0x49ace0,6,[0,0,-.07*j]);
        g.drum(j*.421,h*.726,0,.019,.287,h*.613,0xacedff,6,[0,0,-.07*j]);
      }
    });
    return;
  }
  for(let j=0;j<11;j++)b.oval(.822*Math.cos(j*TAU/11),.144,.822*Math.sin(j*TAU/11),.285,.182,.304,0x575361,7);
  for(const d of pair)b.drum(0,.256,0,.156,.159,1.533,wood,9,[0,d*.614,PI/2]);
  s.fire=s.part('flames',[0,.24,0],g=>{
    for(let i=0;i<7;i++){
      const a=i*TAU/7;
      g.drum(.371*Math.cos(a),.421,.371*Math.sin(a),0,.237,.924+i%3*.209,i%2?0xff6623:gold,6);
    }
    g.drum(0,.682,0,0,.274,1.624,cream,7);
  },s.district.warm,false);
  s.glow(0,.64,0,0xff7438);
}

function bamboo(s) {
  const b=s.shell;
  // Бамбуковий водограй перед чайним домом. За три удари чаші
  // розкриваються три квітки. Сам водограй стоїть збоку від дороги.
  b.drum(-2.836,.239,1.763,.953,.829,.52,0x645968,10);
  b.drum(-2.836,.51,1.763,.812,.817,.065,blue,13);
  for(const d of pair)b.drum(-2.842,1.02,1.763+.225*d,.077,.081,1.166,0xf5c864,7);
  b.drum(-3.603,1.362,1.987,.135,.137,2.139,leaf,9);
  b.drum(-3.323,2.356,1.987,.099,.098,.71,leaf,9,side);
  b.drum(-3.017,1.916,1.928,.031,.042,.844,blue,6);
  s.tube=s.part('bamboo',[-2.839,1.434,1.763],g=>{
    g.drum(0,0,0,.146,.151,1.37,0xacc446,10,side);
    for(let d=-1;d<=1;d++)g.drum(.469*d,0,0,.154,.156,.095,leaf,10,side);
    g.drum(.689,0,0,.103,.101,.017,wood,10,side);
  });
  s.flowers=[-1,0,1].map((x,i)=>s.part('bloom'+i,[x*.69,1.314,1.289],g=>{
    for(let j=0;j<5;j++)g.oval(Math.sin(j*TAU/5)*.136,Math.cos(j*TAU/5)*.136,0,.131,.129,.072,0xff86bf,8);
    g.oval(0,0,-.076,.103,.099,.077,gold);
  }));
}

function seal(s,i) {
  const b=s.shell;
  b.drum(0,.044,0,1.377,1.448,.188,iron,8,PI/8);
  b.ring(0,.133,0,1.227,.061,0xf8b435,flat,16);
  s.plate=s.part('seal',[0,.216,0],g=>{
    g.drum(0,0,0,1.084,1.119,.155,i?0xbf2844:0x100e31,8,PI/8);
    for(let j=0;j<8;j++){
      const a=j*PI/4;
      g.block(Math.sin(a)*.872,.093,Math.cos(a)*.872,.375,.026,.069,gold,a);
    }
    const y=.105;
    if(i){
      for(const d of pair)g.beam([0,y,.576],[d*.629,y,-.395],.131,.036,cream);
      g.block(0,y,-.395,1.277,.035,.121,cream);
    }else{
      g.ring(0,y,0,.462,.066,cream,flat,18);
    }
  });
  s.rolls=s.part('scrolls',[0,.521,0],g=>{
    for(const [x,y] of [[-.225,0],[.225,0],[0,.316]]){
      g.drum(x,y,0,.219,.219,1.145,cream,12,flat);
      for(const z of [-.526,0,.526])g.drum(x,y,z,.223,.223,.113,z?wood:red,10,flat);
      g.drum(x,y,0,.097,.097,1.336,gold,9,flat);
    }
  });
}

const builders={DEU:winch,FRA:bellows,PRT:buoy,ITA:tray,SWE:hearth,JPN:bamboo,CHN:seal};
export function buildEntrance(level,points) {
  const w=level.world;
  return points.map((p,i)=>w.art.site('shelter-'+i,p,s=>{
    builders[level.countryId](s,i);
    s.marker=s.part('reach',[0,.149,0],g=>g.ring(0,0,0,1.482,.059,mint,flat,32),w.art.warm,false);
  },{range:87,y:w.walkH(p.x,p.z)}));
}

export function paintEntrance(a) {
  const now=a.level.world.time;
  for(const [i,s] of a.art.entries()){
    const done=a.m.opened||a.m.state!=='active';
    const on=a.current===i;
    s.disabled=done || a.id==='DEU'&&i===1&&!a.stage;
    if(s.disabled){s.group.visible=false;continue}
    s.marker.visible=on;
    if(s.hook){
      const offset=a.progress*5.113;
      s.rope.scale.z=2.239+offset;
      s.hook.position.z=-.046-offset;
    }
    if(s.cushion){
      s.cushion.scale.y=1-a.bounce*.78;
      s.puffs.position.y=1.583+1.042*(now%1.56);
      s.puffs.scale.setScalar(.32+(now%1.56)*.315);
    }
    if(s.buoy) {
      s.buoy.visible=!(a.stage&(1<<i));
      s.buoy.position.y=.861+.137*Math.sin(now*3+i*1.72);
    }
    if(s.food)s.food.position.y=.916+.137*Math.sin(now*2+i);
    if(s.fire)s.fire.scale.y=.94+.146*Math.sin(now*12.77);
    if(s.ice)s.ice.scale.y=1-.91*a.progress;
    if(s.tube){
      s.tube.rotation.z=.51*Math.sin(now*7.61);
      s.flowers.forEach((g,k)=>g.scale.setScalar(.274+.76*Math.min(1,Math.max(0,3*a.progress-k))));
    }
    if(s.plate){
      s.plate.position.y=a.occupied&(1<<i)?.097:.235;
      s.rolls.visible=!!(a.stage&(1<<i));
    }
  }
}
