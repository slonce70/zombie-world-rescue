// Перша вулиця кожного поселення. Локальний початок координат лежить
// на осі дороги. Висоту кожної опори беремо з реального рельєфу.
import { PI, TAU, pair, gable, roof, windowFrame } from './shapes.js';
import { RNG } from '../utils.js';
import { lantern } from './towers.js';
import { tree, bush, herbs } from './gardens.js';
import { shield } from './north.js';
import { emblem, planter } from './houses.js';

const cream=0xffefcb, gold=0xffb534, iron=0x29354a, blue=0x1265b8;
const wood=0x753820, light=0xc2763f, dark=0x4c2631;
const fiesta=[0xff9920,0xe52355,0x24b4c6,0xffcf1c,0x7d4ca9,0x0c9d78];

function line(s,left,right,sag,n,mode) {
  const b=s.shell,q=s.detail;
  const point=t=>left.map((v,i)=>v+(right[i]-v)*t-(i===1?4*sag*t*(1-t):0));
  for(let i=0;i<n;++i){
    const a=point(i/n),c=point((i+1)/n);
    b.beam(a,c,.052,.054,dark);
    if(!i)continue;
    const [x,y,z]=a;
    const cloth=fiesta[(i+2)%fiesta.length];
    if(mode==='lantern'){
      const length=.13+(i%3)*.153;
      b.block(x,y-length/2,z,.046,length,.046,gold);
      lantern(s,x,y-length-.351,z,.281,i%2?0xff7c28:0xffe086);
    }else if(mode==='bulb'){
      s.lamps.oval(x,y-.111,z,.11,.142,.111,i%2?0xffca63:0xff8364,6);
      if(i%3===0)s.glow(x,y-.15,z);
    }else{
      const k=mode==='maritime'?.409:.576;
      const h=mode==='maritime'?.724:.893;
      const color=mode==='maritime'?[0xcf362d,cream,blue,gold][i%4]:cloth;
      const points=[[x-k*.59,y],[x+k*.59,y],[x+k*.54,y-h*.693],[x,y-h],[x-k*.54,y-h*.7]];
      b.panel(points,z,.039,color);
      if(mode==='fiesta'){
        for(const sign of pair)q.block(x,y-h*.354,z+.025*sign,.211,.211,.018,cream,[0,0,PI/4]);
        for(let j=-2;j<=2;j++)q.block(x+.122*j,y-h*.806,z,.065,.336,.042,color);
      }
    }
  }
}

function spoked(b,x,y,z,r,paint) {
  b.ring(x,y,z,r,r*.122,paint,0,16,5);
  for(let j=0;j<5;j++)b.block(x,y,z,r*1.95,.069,.069,paint,[0,0,PI*j/5]);
  b.drum(x,y,z,.144,.151,.277,iron,9,[PI/2,0,0]);
}

function well(s) {
  const b=s.shell,q=s.detail;
  b.drum(0,.42,0,1.269,1.332,1.047,cream,12);
  for(let i=0;i<16;i++){
    s.at(0,0,0,TAU*i/16,()=>{
      b.block(0,.929,1.122,.472,.133,.384,blue);
      q.block(0,.569,1.268,.163,.163,.074,i%2?0xd72e34:blue,[0,0,PI/4]);
    });
  }
  b.drum(0,.924,0,.958,.956,.072,0x214664,16);
  for(const sign of pair){
    const x=sign*1.037;
    b.block(x,1.887,0,.173,2.426,.259,wood);
    q.beam([x,2.177,0],[sign*.396,2.882,0],.117,.141,light);
    q.block(x,1.798,0,.236,.218,.323,blue);
  }
  b.block(0,2.866,0,2.941,.284,.287,light);
  gable(b,0,2.843,0,3.257,2.541,1.139,0x2077a0,cream,blue);
  b.drum(0,1.941,0,.172,.177,2.677,light,9,[0,0,PI/2]);
  b.block(.091,1.649,.158,.039,1.097,.045,cream);
  b.drum(.091,1.19,.158,.276,.207,.396,0xb07439,9);
  for(const sign of pair)q.drum(.091,1.18+sign*.129,.158,.273,.242,.051,iron,9);
  s.at(1.389,1.944,0,PI*.5,()=>spoked(q,0,0,0,.409,wood));
  for(let j=-6;j<=6;j++)q.block(j*.231,2.806,1.306,.117,.117,.042,j%2?blue:gold,[0,0,PI/4]);
}

function millCart(s,catchOfDay=false) {
  const b=s.shell,q=s.detail;
  const paint=catchOfDay?blue:wood;
  b.block(0,.781,0,2.321,.237,1.38,paint);
  for(const j of pair){
    b.block(j*1.061,1.173,0,.137,.786,1.457,light);
    b.block(0,1.428,j*.667,2.271,.155,.145,light);
    for(let i=-1;i<=1;i++)q.block(i*.78,1.116,j*.679,.135,.792,.109,paint);
    spoked(q,0,.579,j*.842,.528,paint);
  }
  if(catchOfDay){
    b.drum(0,1.14,0,.39,.39,1.722,0xb6b8a2,8,[0,0,PI/2]);
    for(let i=-4;i<=4;i++)q.ring(i*.188,1.133,0,.391,.021,cream,[0,PI/2,0],12,4);
    q.ring(.399,1.509,.857,.419,.101,0xf9512a);
  }else{
    for(let i=-1;i<=1;i++){
      b.drum(i*.625,1.442,0,.416,.412,1.127,0xe2a035,9,[0,0,PI/2]);
      q.drum(i*.625,1.442,0,.427,.43,.087,cream,9,[0,0,PI/2]);
    }
    b.block(0,1.785,.073,1.923,.441,1.037,0xf7bf34,[.045,0,-.061]);
  }
}

function sleeve(s,x,y,z,r,color) {
  const b=s.shell;
  b.drum(x,y,z,r,r*1.09,r*.431,color,9);
  b.drum(x,y+r*.229,z,r*.965,r*.966,r*.111,gold,9);
}

function ukraine(st) {
  const {s}=st;
  const small=s.district.world.map.bound<164;
  st.place(-5.96,small?8.742:2.91,1.42,3.26,.69,()=>well(s));
  st.place(small?8.83:7.5,small?8.99:-4.66,1.27,1.68,-.743,()=>millCart(s));
  st.place(-3.93,-6,.178,4.31,0,()=>{
    const b=s.shell;
    b.drum(0,2.077,0,.057,.091,4.96,dark,7);
    b.oval(0,4.57,0,.122,.122,.122,gold);
    for(let j=0;j<2;j++)for(let i=0;i<7;i++){
      const point=(k,d)=>[-k*.407,4.385-j*.816-d*.82-.056*k+.126*Math.sin(k*1.52),.216*Math.sin(k*1.147)];
      const face=[point(i,0),point(i+1,0),point(i+1,1),point(i,1)];
      b.face(face,j?0xffd21a:0x1069cf);b.face(face.reverse(),j?0xffd21a:0x1069cf);
    }
  });
  st.grow('oak',[[-9.32,small?10.87:.42,1.33],[10.911,-6.9,1.162],[-6.74,-11.94,.899]]);
}

function winterClock(s) {
  const b=s.shell,q=s.detail,p=s.district.style;
  b.block(0,2.926,0,3.188,6.105,3.164,0xf8deb2);
  for(const i of pair)for(const j of pair)b.block(i*1.523,2.952,j*1.502,.273,6.33,.294,p.wood);
  for(const y of [.498,3.167,6.209])b.block(0,y,0,3.508,.293,3.485,p.wood);
  for(let k=0;k<4;k++)s.at(0,0,0,k*PI/2,()=>{
    q.drum(0,4.735,1.649,1.233,1.233,.273,p.wood,18,[PI/2,0,0]);
    s.lamps.drum(0,4.735,1.81,1.056,1.072,.125,0xffdc8c,18,[PI/2,0,0]);
    for(let j=0;j<12;j++){
      const a=TAU*j/12;
      q.block(.864*Math.sin(a),4.735+.864*Math.cos(a),1.895,.072,.191,.061,dark,[0,0,-a]);
    }
    q.beam([-.445,4.982,1.917],[0,4.735,1.917],.141,.089,dark);
    q.beam([.369,5.386,1.927],[0,4.735,1.917],.099,.089,dark);
    q.ring(0,4.734,1.891,1.083,.076,gold);
    windowFrame(q,s.lamps,0,1.859,1.601,1.391,1.341,dark,p.window,true);
  });
  roof(b,0,6.252,0,4.201,4.201,1.374,.376,0xf7ffff,p.roof);
  b.block(0,8.52,0,1.43,1.868,1.43,p.accent);
  b.drum(0,10.578,0,.079,1.681,3.092,0x3c5177,6);
  b.drum(0,10.795,0,.056,1.573,2.847,0xefffff,6);
  b.oval(0,12.432,0,.283,.31,.293,gold);
  q.block(0,12.71,0,.074,1.742,.074,gold);
  q.block(.519,13.191,0,1.098,.521,.096,p.accent);
  q.block(.519,13.468,0,1.098,.287,.096,cream);
}

function sleigh(s) {
  const b=s.shell,q=s.detail;
  for(const side of pair){
    const z=side*.593;
    b.block(.1,.113,z,3.018,.116,.104,gold);
    b.beam([1.54,.11,z],[1.94,.453,z],.124,.123,gold);
    q.ring(1.854,.552,z,.178,.057,gold);
    for(const j of pair)b.block(j*.792,.398,z,.074,.576,.117,wood);
    b.panel([[-1.431,.627],[1.488,.627],[1.52,1.098],[.408,1.034],[-1.436,1.573]],z,.203,0xa31d3a);
    b.beam([-1.45,1.571,z],[.416,1.047,z],.109,.203,cream);
  }
  b.block(0,.691,0,2.81,.196,1.217,0xaa2244);
  b.block(-1.309,1.124,0,.163,.969,1.261,wood);
  for(let i=0;i<3;i++){
    const x=i*.819-.871;
    q.block(x,1.111,0,.734,.724,.889,i%2?gold:0x25736d);
    q.block(x,1.122,0,.116,.735,.899,cream);
    q.block(x,1.488,0,.762,.043,.115,cream);
  }
}

function poland(st) {
  const {s}=st;
  st.place(-6.595,-1.516,2.03,7.89,.515,()=>winterClock(s));
  st.place(5.536,2.363,1.49,1.319,-.824,()=>sleigh(s));
  st.grow('fir',[[7.461,-2.962,1.073],[10.43,1.475,.773],[-11.26,3.966,.715],[-4.681,-12.411,.913],[5.452,-15.58,.836]]);
  st.cable(-6.602,5.703,-.49,5.123,1.338,19,'bulb');
}

function germany(st) {
  const {s}=st,p=s.district.style;
  st.grow('maple',[[-7.876,5.491,1.389],[8.47,.775,1.193],[-5.13,-6.552,.855],[7.141,-13.962,1.047],[-10.677,-14.363,1.219],[5.123,-25.72,.922]]);
  st.place(-5.378,-.734,1.32,4.302,.48,()=>{
    const b=s.shell,q=s.detail;
    b.block(0,.918,0,2.27,2.091,1.331,p.wood);
    b.block(0,2.57,0,2.474,1.578,1.603,cream);
    for(const j of pair){
      b.block(j*1.09,2.157,0,.196,4.51,1.683,p.wood);
      b.beam([0,2.887,.828],[j*1.095,1.837,.828],.141,.153,wood);
      b.beam([0,2.126,.816],[j*1.095,3.236,.816],.141,.153,wood);
    }
    b.block(0,3.356,0,2.514,.288,1.799,p.wood);
    gable(b,0,3.584,0,3.171,2.397,1.322,p.roof,gold,cream);
    emblem(s,0,2.645,1.053,.779);
    windowFrame(q,s.lamps,0,.997,.668,1.481,.946,wood,p.window);
  });
  for(const side of pair)for(let i=0;i<3;i++){
    st.place(side*4.12,-4.912-i*4.833,.183,1.126,0,()=>{
      const b=s.shell;
      b.block(0,.467,0,.271,1.237,.271,cream);
      b.block(0,.802,0,.295,.451,.295,iron);
      b.block(0,.795,.15,.167,.224,.03,0xff7417);
    });
  }
}

function cafe(s) {
  const b=s.shell,q=s.detail;
  b.drum(0,1.397,0,.075,.088,3.212,iron,7);
  for(let i=0;i<12;i++){
    const a=i*TAU/12,c=(i+1)*TAU/12,color=i%2?cream:0x9d3e64;
    const tip=[0,3.433,0],e=t=>[2.244*Math.sin(t),2.729,2.244*Math.cos(t)];
    const p=e(a),r=e(c);
    b.face([tip,p,r],color);b.face([tip,r,p],color,.63);
    const v=p.slice(),w=r.slice();v[1]-=.276;w[1]-=.276;
    b.face([p,v,w,r],color);b.face([r,w,v,p],color,.69);
  }
  b.oval(0,3.413,0,.134,.176,.134,gold);
  b.drum(0,.995,0,1.114,1.135,.119,cream,16);
  for(let i=0;i<3;i++)s.at(0,0,0,TAU*i/3,()=>{
    q.block(0,.565,1.372,.623,.158,.657,0x7f4550);
    q.block(0,1.067,1.739,.581,.566,.084,0x7f4550);
    for(const u of pair){
      q.block(u*.229,.427,1.356,.06,.831,.096,iron);
      q.block(u*.243,.843,1.765,.057,1.079,.059,iron);
    }
    q.drum(0,1.227,.783,.126,.091,.301,cream,8);
    q.ring(.147,1.211,.791,.079,.023,cream,0,7);
  });
}

function france(st) {
  const {s}=st;
  st.place(-6.079,.609,1.708,1.011,.473,()=>cafe(s));
  st.place(6.433,-8.22,1.632,1.147,-.131,()=>cafe(s));
  st.grow('cypress',[[6.819,1.312,.841],[-8.37,-6.143,1.113],[-8.743,-10.711,.876],[-8.852,-15.261,.958],[10.757,-4.319,.695]]);
  for(const side of pair){
    for(let j=0;j<4;j++)for(let i=0;i<23;i++){
      const x=side*(3.653+j*.652+st.rng.range(-.099,.12)),z=6.121-i*.886;
      st.patch(x,z,()=>herbs(s.detail,st.rng,st.rng.pick([0xbd5ede,0x9357ed,0x7842bf]),1.061+j*.115));
    }
  }
}

function arcade(s,id) {
  const b=s.shell,q=s.detail,style=s.district.style;
  const wall=id==='ESP'?0xf5bc68:cream;
  for(const sign of pair){
    const x=sign*1.684;
    b.block(x,1.722,0,.53,4.307,.867,wall);
    b.block(x,.331,0,.821,1.103,.995,style.wood);
    for(const y of [.893,3.012,4.966])b.block(x,y,0,.764,.239,1.088,cream);
    for(let i=0;i<5;i++){
      q.block(x,1.154+i*.36,.437,.393,.384,.055,style.accent);
      q.block(x,1.154+i*.36,.483,.202,.202,.058,cream,[0,0,PI/4]);
    }
    sleeve(s,x,5.51,0,.347,style.accent);
  }
  b.arch(0,3.027,0,1.433,.443,.841,[cream,wall,0xf4ca94],13,1.026);
  b.block(0,4.991,0,4.126,.367,.783,wall);
  b.block(0,5.204,0,4.374,.125,1.134,style.roof);
  q.block(0,3.916,0,.048,1.152,.048,iron);
  lantern(s,0,3.246,0,.324,style.window);
  planter(s,0,.564,0,3.183,id==='ESP'?0xeb2c4d:0xef4397);
  b.block(0,.176,0,3.393,.777,.476,wall);
  emblem(s,0,4.779,.55,.319);
}

function spain(st) {
  const {s}=st;
  for(const i of [0,1,2])st.cable(-4.65,4.65,4.21-9.079*i,5.308+i*.34,1.248,11,'fiesta');
  st.place(-6.967,-1.074,1.738,1.017,.923,()=>arcade(s,'ESP'));
  st.place(7.238,-8.959,1.822,1.017,-1.096,()=>arcade(s,'ESP'));
  st.grow('orange',[[6.853,4.489,1.07],[-5.74,-11.257,1.093],[5.16,-21.013,1.184],[-11.024,-6.8,1.14]]);
}

function portugal(st) {
  const {s}=st,b=s.shell,q=s.detail;
  st.place(6.512,-.825,1.661,1.047,-.72,()=>arcade(s,'PRT'));
  st.place(-5.973,1.121,1.293,1.431,.634,()=>millCart(s,true));
  st.place(-5.241,-4.863,.541,6.331,.637,()=>{
    b.drum(0,3.82,0,.081,.224,8.118,wood);
    b.block(-1.842,6.6,0,4.911,.174,.167,dark);
    b.panel([[-3.903,6.472],[-.256,6.43],[-.397,1.7]],.123,.059,cream);
    b.panel([[-3.732,6.338],[-.404,6.339],[-.398,5.726]],.163,.041,blue);
    q.ring(0,1.686,.34,.65,.129,0xfb3c1a);
    for(let i=0;i<4;i++){
      const a=i*PI/2;
      q.block(.647*Math.cos(a),1.691+.645*Math.sin(a),.348,.279,.265,.279,cream,[0,0,a]);
    }
    for(let i=0;i<8;i++)q.ring(0,.218+.106*i,0,.239,.062,0xf2bd7a,[PI/2,0,0],10,4);
    b.panel([[.12,7.349],[1.895,7.699],[.122,8.016]],0,.056,0xe82f38);
  });
  st.cable(-5.303,4.798,-4.819,5.401,1.221,14,'maritime');
  st.grow('palm',[[-10.641,1.326,.899],[7.344,-11.592,1.132],[-5.991,-18.284,.812]]);
}

function italy(st) {
  const {s}=st,b=s.shell,q=s.detail;
  const marble=[0xf1c994,0xf3b677,0xe9a969,0xf5d697];
  const z=-3.294;
  const xs=[-13.886,-4.629,4.629,13.886];
  // Арки з одним водяним жолобом. Точки опор задані до перевірки
  // проходу, тому на тісній карті зберігається хоча б центральний проліт.
  const pylons=[];
  for(const x of xs){
    const y=st.height(x,z);
    if(!st.place(x,z,1.017,7.828,0,()=>{
      const h=4.504-y;
      b.block(0,h/2-.146,0,1.391,h+.312,2.423,0xb96841);
      b.block(0,.474,0,1.961,1.524,2.887,marble[1]);
      b.block(0,1.244,0,1.906,.211,2.737,cream);
      for(const sign of pair)for(let i=0;i<6;i++)q.block(sign*.426,1.523+i*.464,1.211,.288,.471,.205,marble[(i+2)%4]);
      b.block(0,h-.379,0,1.748,.619,2.773,marble[0]);
      b.block(0,h-.084,0,1.924,.267,2.981,cream);
      emblem(s,0,h-.699,1.518,.452);
    }))continue;
    pylons.push(x);
  }
  for(const x of pylons){
    const t=pylons.find(v=>Math.abs(v-x-9.258)<.02);
    if(!t)continue;
    const c=(t+x)/2;
    b.arch(c,4.504,z,3.931,.775,2.416,marble,19,.818);
    b.block(c,8.479,z,9.264,.854,2.324,0xb96841);
    b.block(c,8.15,z,9.274,.208,2.68,cream);
    b.block(c,8.957,z,9.279,.236,2.772,marble[0]);
    for(const side of pair)for(let j=0;j<4;j++)q.block(c+side*(4.318-j*.574),6.301+j*.184,z,.599,3.487-j*.373,2.203,0xb86941);
  }
  st.grow('cypress',[[-5.559,5.601,.939],[5.502,2.517,.732],[-7.687,-9.736,1.164],[9.594,-6.841,1.061],
    [5.071,-16.732,.824],[-5.377,-16.732,1.042],[6.882,-22.927,.895],[-6.832,-22.927,.984]]);
}

function bazaar(s) {
  const b=s.shell,q=s.detail,p=s.district.style;
  for(const sign of pair)for(const k of pair){
    const x=sign*1.832,z=k*.987;
    b.block(x,1.551,z,.132,3.546,.139,dark);
    if(k>0)lantern(s,x,2.388,z,.237,p.window);
  }
  b.block(0,.468,0,3.719,1.081,1.913,wood);
  b.block(0,.951,0,3.891,.173,2.119,light);
  for(let i=0;i<9;i++){
    const x=(i-4)*.478;
    const cloth=[0xc82e38,0xe68c2c,0x296992][i%3];
    b.block(x,3.401,0,.481,.105,2.914,cloth,[.175,0,0]);
    b.panel([[x-.239,3.212],[x+.239,3.212],[x+.19,2.835],[x,2.701],[x-.198,2.847]],1.413,.098,cloth);
    q.block(x,2.956,1.473,.169,.169,.039,gold,[0,0,PI/4]);
    q.block(x,.527,1.016,.466,.755,.119,cloth);
    q.block(x,.554,1.096,.263,.263,.031,cream,[0,0,PI/4]);
  }
  for(let j=0;j<4;j++){
    const x=(j-1.5)*.823;
    q.drum(x,1.19,.401,.428,.342,.335,0xd18d37,10);
    q.drum(x,1.48,.401,.167,.381,.271,[0xf83e22,0xffb519,0x648432,0x985139][j],10);
    q.oval(x,1.367,-.481,.392,.397,.345,fiesta[j],8);
  }
}

function turkey(st) {
  const {s}=st;
  for(const side of pair){
    st.place(side*6.456,1.252,1.593,1.236,-side*1.322,()=>bazaar(s));
    st.place(side*6.271,-9.821,1.615,1.231,-side*1.341,()=>bazaar(s));
  }
  for(let i=0;i<3;i++)st.cable(-4.146,4.146,4.319-7.198*i,5.842-.171*i,1.034,8,i===1?'bulb':'lantern');
  st.grow('palm',[[-10.781,-5.381,1.23],[8.704,-5.069,1.163],[-6.017,-18.477,.993]]);
}

function sweden(st) {
  const {s}=st,b=s.shell,q=s.detail;
  for(const side of pair){
    st.place(side*4.771,-1.279,.565,4.56,-side*.411,()=>{
      b.drum(0,2.14,0,.351,.517,5.387,wood,8);
      for(const h of [.475,1.847,3.312,4.433])sleeve(s,0,h,0,.514,iron);
      b.block(0,4.279,0,2.543,.299,.261,wood);
      b.block(0,4.501,0,2.585,.189,.289,cream);
      b.panel([[-.388,4.393],[.437,4.393],[0,5.416]],0,.644,gold);
      shield(q,0,2.676,.473,.826,side<0?0xc33833:0x128692);
      for(const j of pair){
        const x=j*1.113;
        lantern(s,x,3.729,0,.281,0xffbc53);
        q.beam([.153*j,4.686,0],[.864*j,5.296,0],.172,.153,0xf7dab2);
        q.beam([.864*j,5.296,0],[.972*j,5.761,0],.144,.153,0xf7dab2);
        q.beam([.854*j,5.294,0],[1.274*j,5.491,0],.116,.153,0xf7dab2);
      }
    });
  }
  st.place(-6.421,4.818,1.438,1.267,.579,()=>sleigh(s));
  st.grow('fir',[[10.826,-1.141,1.271],[-8.75,-1.556,1.095],[-6.712,-6.857,.875],[6.888,-6.151,1.057],[8.365,-10.567,1.287],[-5.883,-18.298,.976]]);
}

function egypt(st) {
  const {s}=st,b=s.shell,q=s.detail;
  for(const j of [0,1])for(const side of pair){
    const x=side*(4.583+j*.734),z=3.517-13.467*j;
    st.place(x,z,.99,7.982,0,()=>{
      for(let i=0;i<3;i++)b.block(0,.212+i*.286,0,2.412-i*.314,.354,2.414-i*.314,i%2?0xa35e2b:0xf9cb73);
      b.drum(0,4.382,0,.789,1.106,7.214,0xe6a24d,4,PI/4);
      b.drum(0,8.781,0,.018,.906,1.687,gold,4,PI/4);
      for(let i=0;i<4;i++)s.at(0,0,0,i*PI/2,()=>{
        b.block(0,4.196,.699,.499,5.821,.121,0x156775,[-.032,0,0]);
        for(let v=0;v<8;v++){
          const y=1.928+v*.634,t=.851-y*.032;
          if(v%2){
            q.ring(0,y,t,.119,.047,gold,0,8,4);
            q.block(0,y-.212,t,.069,.271,.071,gold);
          }else{
            q.block(0,y,t,.212,.212,.092,gold,[0,0,PI*.25]);
            q.block(0,y+.231,t,.394,.071,.088,cream);
          }
        }
        for(const y of [1.207,7.564])q.block(0,y,.82-y*.031,1.304,.168,.135,gold);
      });
      emblem(s,0,6.491,.778,.557);
    });
  }
  st.grow('palm',[[8.437,-.988,1.145],[-9.44,-1.153,1.423],[7.544,-18.214,.942],[-8.29,-15.86,.877],[-5.78,8.171,.939]]);
}

function japan(st) {
  const {s}=st,b=s.shell,q=s.detail;
  for(const sign of pair){
    for(let i=0;i<5;i++){
      const z=5.978-5.241*i;
      st.place(sign*3.759,z,.417,1.827,-sign*.317,()=>{
        b.drum(0,.162,0,.444,.531,.654,0x535469,6);
        b.drum(0,.777,0,.136,.207,1.354,0x7d7a85,8);
        b.block(0,1.328,0,.808,.163,.796,0x565467);
        s.lamps.block(0,1.695,0,.498,.625,.497,0xffcb71);
        b.drum(0,2.139,0,.139,.738,.357,0x324658,4,PI/4);
        q.oval(0,2.399,0,.146,.186,.146,0x424158,6);
        for(const a of pair)for(const c of pair)q.block(a*.24,1.687,c*.237,.051,.618,.061,dark);
        s.glow(0,1.715,0);
      });
    }
  }
  st.grow('sakura',[[-6.334,5.091,1.458],[6.346,1.163,1.618],[-5.963,-4.897,1.726],[7.544,-7.228,1.497],
    [-6.512,-14.691,1.487],[5.752,-14.981,1.168],[-7.672,-22.913,1.536],[6.242,-24.532,1.493]]);
  for(let i=0;i<136;i++){
    const x=st.rng.range(-5.539,5.539),z=st.rng.range(-21,9.212);
    st.patch(x,z,()=>q.oval(0,Math.abs(x)<2.78?.089:.017,0,.138,.016,.063,i%2?0xffbecd:0xf9a8b5,5,i*2.311),true);
  }
}

function china(st) {
  const {s}=st,b=s.shell,q=s.detail,p=s.district.style;
  const posts=[];
  for(const side of pair) {
    const x=side*4.227;
    if(st.place(x,0,.642,6.821,0,()=>{
      const y=st.height(x,0);
      b.drum(0,3.319-y/2,0,.337,.376,7.595-y,p.accent,10);
      b.block(0,.269,0,1.285,.983,1.212,0x48475a);
      b.block(0,.854,0,1.096,.284,1.092,0xdbbc8b);
      for(const h of [1.046,4.939-y,5.759-y,6.866-y])sleeve(s,0,h,0,.422,gold);
      for(let j=0;j<5;j++)q.block(0,1.719+j*.574,.362,.293,.277,.073,gold,[0,0,PI/4]);
    }))posts.push(side);
  }
  if(posts.length===2){
    b.block(0,6.117,0,11.021,1.262,1.129,p.wood);
    b.block(0,5.286,0,10.741,.249,.836,p.accent);
    b.block(0,6.354,.609,9.513,.13,.177,gold);
    b.block(0,5.729,.609,9.585,.13,.177,gold);
    roof(b,0,6.74,0,12.656,4.397,1.885,.486,p.roof,gold,.925);
    b.block(0,8.781,0,6.634,.317,.424,p.roof);
    emblem(s,0,6.067,.927,.951);
    for(const j of pair){
      b.beam([4.226*j,4.032,0],[2.537*j,5.507,0],.262,.299,gold);
      b.block(j*4.226,6.619,0,1.638,.296,2.969,p.accent);
      q.block(j*4.226,6.412,0,1.32,.219,2.451,gold);
      for(let i=0;i<3;i++)q.block(j*(1.558+.863*i),6.049,.621,.784,.396,.169,p.roof);
      lantern(s,j*2.419,4.325,.349,.577,0xff3f18);
      lantern(s,j*5.139,4.638,.476,.398,0xff6821);
    }
  }
  st.grow('bamboo',[[-7.337,4.039,1.075],[6.729,2.741,.987],[6.016,-6.687,.941],[-6.087,-6.131,1.288],
    [5.052,-10.492,1.042],[-6.821,-13.471,1.036]]);
}

const streets={UKR:ukraine,POL:poland,DEU:germany,FRA:france,ESP:spain,PRT:portugal,ITA:italy,
  TUR:turkey,SWE:sweden,EGY:egypt,JPN:japan,CHN:china};

// Під час розсипання далеких дерев не займаємо передній план випадковою
// ялинкою посеред крамниці. Дрібна трава не має колізій.
export function onApproach(w,x,z) {
  const start=w.layout.SPAWN;
  return Math.abs(x-start.x)<12.41 && z>start.z-36 && z<start.z+3;
}

export function approach(w) {
  const art=w.art,id=art.id;
  if(!streets[id])return;
  const start=w.layout.SPAWN;
  const center={x:start.x,z:start.z-(w.map.bound<164?12.96:16.937)};
  const rng=new RNG(52+id.charCodeAt(1)*23+id.charCodeAt(0));
  const winter=id==='POL'||id==='SWE';
  art.site('arrival',center,s=>{
    s.proximity=66;
    const origin=s.origin;
    const height=(x,z)=>w.groundH(center.x+x,center.z+z)-origin.y;
    function open(x,z,r,street=false) {
      const px=center.x+x,pz=center.z+z;
      if(Math.hypot(px,pz)+r>w.map.bound||w.inWater(px,pz)||w.bridgeAt(px,pz,r+1))return false;
      if(!street&&w.roadDist(px,pz)<2.72+r)return false;
      if(w.map.houses.some(h=>Math.hypot(h.x-px,h.z-pz)<4.96+r))return false;
      if(w.map.signs?.some(h=>Math.hypot(h.x-px,h.z-pz)<1.17+r))return false;
      return !w.colliders.some(o=>(o.x-px)**2+(o.z-pz)**2<(o.r+r+.14)**2);
    }
    function place(x,z,r,h,yaw,build) {
      if(!open(x,z,r))return false;
      const y=height(x,z);
      const px=x+center.x,pz=z+center.z;
      s.at(x,y,z,yaw,build);
      w._addCollider(px,pz,r,y+origin.y+h,.84*r);
      art.approach.push({x:px,z:pz,r});
      art.shade.push([px,pz,Math.max(1.687,r*1.93)]);
      return true;
    }
    function grow(kind,rows){
      for(const [x,z,k] of rows){
        for(const extra of [0,1.393,2.751,-1.013]){
          const ax=x+Math.sign(x)*extra;
          if(place(ax,z,.417*k,4*k,0,()=>{
            tree(s,rng,kind,k);
            art.shade.push([center.x+ax,center.z+z,2.935*k]);
          }))break;
        }
      }
    }
    function patch(x,z,build,street=false){
      if(open(x,z,.174,street))s.at(x,height(x,z),z,0,build);
    }
    function cable(left,right,z,high,sag,n,mode){
      // Дроти тільки між двома наявними опорами.
      const posts=[left,right].map(x=>{
        const y=height(x,z);
        const ok=place(x,z,.142,high,0,()=>{
          s.shell.drum(0,(high-y)/2-.142,0,.092,.139,high-y+.429,wood,7);
          s.shell.drum(0,high-y+.163,0,.068,.207,.456,gold,7);
        });
        if(!ok&&!w.colliders.some(h=>Math.hypot(h.x-center.x-x,h.z-center.z-z)<1.88))return null;
        return [x,high,z];
      });
      if(posts.every(Boolean))line(s,posts[0],posts[1],sag,n,mode);
    }
    streets[id]({s,place,grow,patch,cable,rng,height});
    for(const side of pair){
      for(let i=0;i<13;i++){
        const x=side*rng.range(4.911,10.736),z=rng.range(-19.331,10.611);
        if(winter||id==='EGY'){
          patch(x,z,()=>s.shell.oval(0,.197,0,.932,.678,.863,winter?0xdeecff:0xb96638,7));
        }else{
          const paint=id==='UKR'?0xffd839:id==='JPN'?0xfc8b9e:id==='PRT'?0xed45a0:0xe83235;
          patch(x,z,()=>bush(s,rng,rng.range(.511,1.013),i%3===0?paint:0));
        }
      }
      if(!winter&&id!=='FRA')for(let i=0;i<24;i++){
        patch(side*rng.range(3.127,5.291),rng.range(-15.247,13.245),()=>{
          herbs(s.detail,rng,i%3===0?art.style.grass[2]:0,rng.range(.423,.998));
        });
      }
    }
  },{range:178});
}
