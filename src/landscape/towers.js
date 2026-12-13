import {galata} from './istanbul.js';
import * as T from 'three';
import { PI, TAU, pair, roof, gable, windowFrame } from './shapes.js';

const amber=0xffcb59, ink=0x342739, stone=0x746876;

export function lantern(s,x,y,z,r,paint=0xff6532,active=false) {
  const b=s.detail, lights=active?s.signal:s.lamps;
  lights.oval(x,y,z,r,r*1.14,r,paint,9);
  for(const sign of pair){
    b.drum(x,y+r*sign,z,r*.55,r*.57,r*.29,ink,8);
    b.drum(x,y+r*.79*sign,z,r*.768,r*.771,r*.093,amber,8);
  }
  b.drum(x,y-r*1.46,z,r*.056,r*.149,r*.54,amber,6);
  if(!active)s.glow(x,y,z,paint);
}

function belfry(s,p) {
  const {shell:o,detail:q,lamps:l}=s;
  s.footing(0,0,4.52,4.52,.56,0xaa6546);
  o.block(0,4.02,0,3.98,7.36,3.98,0xffdb94);
  for(const h of [.73,4.66,7.64,11.06]){
    o.block(0,h,0,4.57,.246,4.57,p.wood);
    o.block(0,h+.18,0,4.33,.142,4.33,p.trim);
  }
  for(const i of [0,1,2,3])s.at(0,0,0,i*PI/2,({shell:b,detail:a,lamps:l})=>{
    b.block(-1.85,9.37,1.85,.48,3.36,.48,p.wall);
    b.block(-1.856,4.18,1.86,.369,6.83,.38,p.wood);
    windowFrame(a,l,0,2.273,2.012,1.088,1.84,p.wood,p.window,true);
    for(const x of pair)windowFrame(a,l,.734*x,6.088,2.018,.586,1.07,p.wood,p.window,true);
    b.arch(0,9.6,1.85,1.56,.31,.52,[p.wall,0xeeac6a,p.wall],13,.781);
    for(let k=-4;k<=4;k++)a.block(k*.44,4.292,2.032,.201,.24,.084,
      k%2?p.accent:0x257682,[0,0,PI/4]);
  });
  const bell=s.part('fiesta-bell',[0,10.32,0],b=>bellBody(b,1.05,amber));
  const rope=s.part('rope',[0,8.85,.26],b=>b.drum(0,-.52,0,.053,.065,1.04,p.wood,6));
  o.block(0,10.54,0,3.88,.18,.22,ink);
  roof(o,0,11.36,0,5.49,5.49,1.55,.24,p.roof,p.wood,.09);
  o.drum(0,13.43,0,.069,.113,1.28,p.trim,8);
  o.oval(0,13.91,0,.186,.19,.185,p.trim);
  for(const side of pair){
    s.signal.drum(0,5.57,side*2.081,.443,.443,.139,0xffae33,14,[PI/2,0,0]);
    o.ring(0,5.57,side*2.123,.505,.087,p.wood);
  }
  s.animate=(t,age,on)=>{
    const swing=on?Math.sin(7*t)*(.12+.46*Math.exp(-age*.39)):0;
    bell.rotation.z=swing;
    rope.position.x=1.48*Math.sin(swing);
    rope.rotation.z=-swing*1.17;
  };
}

export function bellBody(b,size,paint) {
  for(const [y,r,R,h,color] of [[-.075,.149,.209,.16,ink],[-.356,.419,.53,.463,paint],
    [-.812,.529,.672,.49,paint],[-1.135,.662,.88,.18,paint],
    [-1.25,.913,.93,.112,0xa6501f],[-1.339,.951,.953,.096,paint]]){
    b.drum(0,y*size,0,r*size,R*size,h*size,color,16);
  }
  b.drum(0,-.973*size,0,.692*size,.713*size,.062*size,0xa4572c,16);
  b.oval(0,-1.419*size,0,.175*size,.214*size,.177*size,ink,10);
}

function lighthouse(s,p) {
  const {shell:o,detail:q,lamps:l}=s;
  o.drum(0,.068,0,2.544,2.911,1.26,p.wood,20);
  for(let i=0;i<5;i++){
    const r=2.33-.171*i;
    o.drum(0,1.809+i*2.263,0,r-.171,r,2.27,i%2?0xc22e29:0xfffae7,20);
    const yaw=[0,1.31,2.68,4.07,5.72][i];
    s.at(0,0,0,yaw,({detail:b,lamps:lights})=>{
      const y=1.82+2.25*i;
      if(!i){
        b.block(0,1.463,r,1.318,1.724,.165,p.wood);
        b.arch(0,2.295,r+.02,.619,.208,.31,p.trim,11,.74);
        b.drum(0,2.308,r,.607,.607,.116,p.wood,14,[PI/2,0,0]);
        for(let x=-2;x<=2;x++)b.block(x*.231,1.511,r+.118,.198,1.534,.081,p.accent);
        b.oval(.387,1.498,r+.174,.067,.067,.067,amber,6);
      } else {
        windowFrame(b,lights,0,y,r-.074,.534,1.044,p.wood,p.window,true);
      }
    });
  }
  o.drum(0,12.188,0,2.483,1.517,.514,p.wall,20);
  o.drum(0,12.547,0,2.505,2.499,.234,p.wood,24);
  for(let i=0;i<20;i++){
    const a=TAU*i/20;
    q.drum(2.32*Math.sin(a),13.1,2.32*Math.cos(a),.045,.049,1.025,ink,5);
    if(!(i%2)){
      o.drum(1.303*Math.sin(a),13.872,1.303*Math.cos(a),.087,.078,2.526,p.wood,6);
    }
  }
  for(const y of [12.87,13.58])q.ring(0,y,0,2.334,.066,ink,[PI/2,0,0],24);
  o.drum(0,13.103,0,.331,.684,1.02,ink,14);
  s.signal.oval(0,13.955,0,.869,.987,.87,0xffee8e,18);
  for(let i=-3;i<=3;i++)q.ring(0,13.96+.211*i,0,1.045-.024*i*i,.043,p.trim,[PI/2,0,0],16);
  o.drum(0,15.151,0,1.915,1.93,.246,p.wood,20);
  o.drum(0,15.906,0,.115,1.915,1.336,0xbe3627,20);
  o.drum(0,16.807,0,.041,.09,.945,ink,8);
  o.oval(0,17.221,0,.141,.182,.139,amber,10);
  // Спрямований промінь має згасати вдалині. Немає нового SpotLight
  // або карти тіней, прозора поверхня не закриває орієнтири й персонажів.
  const beam=new T.CylinderGeometry(3.9,.51,68,16,1,true);
  beam.rotateX(PI/2);beam.translate(0,0,34);
  const a=beam.attributes.position,opacity=[];
  for(let i=0;i<a.count;i++)opacity.push(1,.893,.42,a.getZ(i)<1?.225:.001);
  beam.setAttribute('color',new T.Float32BufferAttribute(opacity,4));
  const light=new T.Mesh(beam,new T.MeshBasicMaterial({vertexColors:true,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));
  light.material.forceSinglePass=true;
  light.name='Fresnel';light.position.y=13.951;
  s.group.add(light);s.sweep=light;
  s.animate=(t,age,on)=>{
    light.rotation.y=on?t*.64:s.angle??-.42;
    light.visible=on||!!s.tracking;
    light.rotation.x=on?.205:(s.pitch??.362);
    light.material.opacity=.66+s.district.dark*.65;
    if(s.tracking)s.indicator.material.color.setScalar(1.35);
  };
}

function aqueduct(s,p) {
  const {shell:o,detail:q}=s;
  const w=s.district.world;
  const colors=[0xd4a379,0xf3cb95,0xe6b889,0xc8906d];
  for(let i=-2;i<=2;++i){
    const x=i*7.25;
    s.footing(x,0,2.287,3.263,.491,0xae7350);
    o.block(x,3.403,0,1.856,6.45,2.81,p.wall);
    for(const y of [.51,3.87,6.38,8.859]){
      o.block(x,y,0,2.258,.275,3.168,0xa9613c);
      q.block(x,y+.21,0,2.152,.18,3.12,0xffe6bd);
    }
    for(let j=0;j<7;j++){
      q.block(x,.887+j*.459,1.437,1.842,.438,.104,colors[(i+2+j)%4]);
      q.block(x,.887+j*.459,-1.437,1.842,.438,.104,colors[(i+3+j)%4]);
    }
    o.block(x,7.61,0,1.337,2.37,2.485,0xe9bf90);
    if(i!==0)w._addCollider(s.origin.x+x,s.origin.z,1.52,s.origin.y+9,1.272);
  }
  o.block(0,6.481,0,31.43,.451,3.195,0xdaaa7e);
  for(let i=0;i<4;i++){
    const x=-10.875+i*7.25;
    o.arch(x,4.137,0,2.626,.542,2.83,colors,13,.803);
    o.block(x,7.587,0,.61,2.21,2.387,p.wall);
    for(const sign of pair)o.arch(x+sign*1.784,7.663,0,1.214,.31,2.38,colors,7,.82);
  }
  o.block(0,8.996,0,31.035,.446,2.91,p.wall);
  for(const side of pair)o.block(0,9.29,side*1.321,31.76,.483,.34,0xbc6042);
  s.signal.block(0,9.51,0,31.231,.18,2.34,0x53e8ff);
  const water=s.part('cascade',[0,8.91,1.391],b=>{
    for(const sign of pair){
      const x=sign*10.86;
      b.beam([x,0,0],[x,-8.591,1.141],.638,.172,0x54f0ff);
      for(let j=0;j<4;j++)b.oval(x+(j-2)*.233,-8.525,.951,.292,.242,.356,0xbbfaff,7);
    }
  },new T.MeshBasicMaterial({transparent:true,opacity:.74,vertexColors:true,depthWrite:false}),false);
  s.animate=(t,age,on)=>{
    water.visible=on;
    if(on)water.scale.y=Math.min(1,age*.633)*(1+.007*Math.sin(t*7.21));
  };
}

function northernLight(s,p) {
  const {shell:o,detail:q,lamps:l}=s;
  s.footing(0,0,4.417,4.417,.443,0x646079);
  for(let i=0;i<4;i++)s.at(0,0,0,i*PI/2,({shell:b,detail:a,lamps:lights})=>{
    b.beam([-1.83,.42,1.83],[-1.064,8.29,1.064],.543,.444,p.wood,8);
    b.beam([-1.78,.44,1.616],[1.407,4.319,1.383],.231,.263,p.wall);
    b.beam([1.711,.44,1.616],[-1.407,4.319,1.383],.228,.263,p.wall);
    b.block(0,6.248,1.036,1.975,3.54,.097,p.accent);
    for(let k=-1;k<=1;k++)a.block(0,6.188+k*.936,1.131,.554,.554,.152,p.trim,[0,0,PI/4]);
    lights.block(0,6.166,1.22,.357,.357,.092,0x73ffe6,[0,0,PI/4]);
    b.beam([-1.043,8.347,1.043],[-2.001,11.551,2.001],.192,.38,p.wood,7);
    b.oval(-2,11.522,2,.213,.312,.221,amber,7);
  });
  for(const [h,w] of [[.704,4.284],[4.408,3.731],[8.194,3.931]]){
    o.block(0,h,0,w,.372,w,p.wall);
    o.block(0,h+.198,0,w+.123,.111,w+.126,0xe5f9ff);
  }
  o.drum(0,8.722,0,1.661,.869,.75,0x51516c,8,PI/8);
  o.drum(0,9.127,0,1.72,1.72,.129,p.trim,8,PI/8);
  s.signal.drum(0,10.031,0,.922,.031,1.359,0x44fff4,6);
  s.signal.drum(0,11.816,0,.026,.925,2.226,0x70fffb,6);
  const orbit=s.part('aurora-rings',[0,10.903,0],b=>{
    b.ring(0,0,0,1.683,.082,amber,[0,0,0],28);
    b.ring(0,0,0,1.814,.093,0x94cbea,[0,PI/2,0],28);
    for(const k of pair)b.oval(k*1.7,0,0,.205,.211,.218,p.trim,8);
  });
  s.animate=(t,age,on)=>{
    orbit.rotation.y=on?t*1.25:t*.12;
    orbit.rotation.z=Math.sin(t*.934)*.173;
    s.indicator.position.y=Math.sin(t*2.28)*.12;
    if(on)s.indicator.material.color.setScalar(1.13+.34*Math.sin(3*t));
  };
}

function festival(s,p) {
  const {shell:o,detail:q,lamps:l}=s;
  s.footing(0,0,4.639,4.639,.384,stone);
  for(let i=0;i<2;++i){
    const y=.49+i*4.47,w=4.22-i*.779;
    for(const sign of pair)for(const side of pair){
      o.drum(sign*(w/2-.353),y+1.822,side*(w/2-.353),.152,.206,3.842,p.accent,9);
    }
    o.block(0,y+.151,0,w,.324,w,p.wood);
    o.block(0,y+3.536,0,w+.179,.218,w+.179,p.accent);
    roof(o,0,y+3.675,0,w+2.436,w+2.436,1.193,.46,p.roof,p.trim,.582);
    for(let k=0;k<4;k++)s.at(0,0,0,k*PI/2,()=>{
      o.block(0,y+2.759,w/2-.321,w-.56,.163,.189,p.wood);
      for(const sign of pair){
        q.beam([sign*(w/2-.37),y+1.822,w/2-.31],[sign*.72,y+2.773,w/2-.326],.135,.136,p.accent);
        lantern(s,sign*(w/2-.23),y+2.598,w/2+.18,.311,0xff6532);
      }
    });
  }
  for(const y of [2.068,6.342]) {
    s.signal.drum(0,y,0,.923,.923,2.175,0xffb637,16);
    for(const k of [-1,-.77,0,.77,1]){
      q.drum(0,y+k*1.014,0,.955,.956,k===0?.049:.072,ink,16);
    }
  }
  o.drum(0,10.242,0,.044,.226,2.381,p.trim,8);
  for(let k=0;k<4;k++)o.drum(0,9.969+k*.338,0,.334-k*.059,.549-k*.069,.166,p.trim,12);
}

function watchtower(s,p) {
  const {shell:o,detail:q}=s;
  const w=s.district.world;
  const brick=[0x756861,0x947f6e,0xb7a58d,0x887968];
  s.footing(0,0,5.567,5.351,.565,0x76666b);
  o.block(0,3.974,0,5.033,7,5.033,0x92877a);
  for(let i=0;i<4;i++)s.at(0,0,0,i*PI/2,()=>{
    windowFrame(q,s.lamps,0,4.53,2.519,.93,1.936,0x422f35,0xff9a32,true);
    for(const sign of pair){
      o.block(sign*2.291,3.917,2.454,.441,6.761,.397,p.wood);
      for(let j=0;j<7;j++){
        q.block(sign*(1.834-j%2*.468),.954+j*.747,2.529,.843,.317,.057,brick[(i+j)%4]);
      }
    }
    for(let j=-2;j<=2;j++)o.block(j*1.082,7.665,2.463,.618,.873,.506,p.wall);
    o.block(0,8.876,1.782,3.19,2.567,.262,p.accent);
    for(const sign of pair){
      o.block(sign*1.621,8.988,1.633,.239,3.035,.379,p.wood);
      lantern(s,sign*1.879,9.426,2.223,.313,0xff5d13);
    }
    s.signal.block(0,9.113,1.949,1.641,.822,.082,0xffb135);
    for(let j=-2;j<=2;j++)q.block(j*.344,9.123,2.008,.078,.933,.092,ink);
  });
  for(const sign of pair){
    const x=sign*7.24;
    s.footing(x,0,9.63,3.11,.339,0x5c5356);
    o.block(x,2.591,0,9.45,4.627,2.997,0x887e70);
    o.block(x,4.876,0,9.42,.258,3.235,p.wall);
    for(const side of pair){
      for(let j=0;j<7;j++)o.block(x+(j-3)*1.381,5.314,side*1.247,.779,.871,.519,brick[j%4]);
    }
    for(let k=0;k<5;k++)w._addCollider(s.origin.x+sign*(3.174+2*k),s.origin.z,1.874,s.origin.y+4.998,1.584);
  }
  o.block(0,6.964,0,5.76,.354,5.76,p.wall);
  roof(o,0,10.17,0,6.523,6.523,1.737,.36,p.roof,p.trim,.65);
  o.drum(0,12.407,0,1.223,.821,.809,ink,12);
  o.drum(0,12.841,0,1.273,1.273,.164,p.trim,12);
  const fire=s.part('beacon',[0,12.941,0],b=>{
    b.drum(0,1.04,0,0,.918,2.143,0xff8524,9);
    for(let k=0;k<7;k++){
      const a=k*TAU/7;
      b.oval(.67*Math.sin(a),.652,.67*Math.cos(a),.312,.943,.344,k%2?0xffdb53:0xff6823,7,
        [.163*Math.cos(a),0,-.309*Math.sin(a)]);
    }
  },new T.MeshBasicMaterial({vertexColors:true}),false);
  s.animate=(t,age,on)=>{
    fire.visible=on||!!s.tracking;
    fire.rotation.y=t*1.51;
    fire.scale.y=(on?1.26:.2+.684*(s.stage||0))*(.944+.081*Math.sin(9*t)+.104*Math.sin(14.43*t));
  };
}

function station(s,p) {
  const {shell:o,detail:q,lamps:l}=s;
  const id=s.district.id;
  s.footing(0,0,4.788,4.452,.591,stone);
  if(id==='EGY'){
    o.drum(0,6.985,0,1.183,2.735,13.553,p.wall,4,PI/4);
    o.drum(0,14.57,0,0,1.198,1.896,p.trim,4,PI/4);
    for(let k=0;k<4;k++)s.at(0,0,0,k*PI/2,()=>{
      for(let i=0;i<7;i++){
        const y=1.896+1.526*i,z=1.976-y*.08;
        q.block(0,y,z,.741-i*.042,.577,.061,i%2?p.wood:p.accent,[.08,0,PI/4]);
        q.block(0,y,z+.03,.367,.273,.077,p.wall,[.08,0,PI/4]);
      }
      o.block(0,12.739,.943,1.943,.318,.183,p.accent);
    });
    s.signal.ring(0,10.496,0,3.136,.186,p.trim,0,32);
    return;
  }
  const clock=id==='DEU';
  for(let i=0;i<4;i++)s.at(0,0,0,i*PI/2,()=>{
    o.block(-1.72,5.421,1.72,.365,10.274,.365,p.wood);
    o.block(0,5.094,1.524,3.484,9.617,.329,p.wall);
    o.block(0,5.301,1.764,3.712,.171,.222,p.wood);
    for(const sign of pair)q.beam([0,5.251,1.774],[sign*1.654,7.981,1.774],.177,.21,p.wood);
    windowFrame(q,l,0,2.654,1.708,1.237,2.335,p.wood,p.window,true);
  });
  if(clock){
    for(const side of pair){
      o.drum(0,8.551,side*1.804,1.34,1.34,.235,ink,24,[PI/2,0,0]);
      l.drum(0,8.551,side*1.946,1.197,1.197,.095,0xffe6a1,24,[PI/2,0,0]);
      for(let i=0;i<12;i++){
        const a=i*TAU/12;
        q.block(1.047*Math.sin(a),8.55+1.047*Math.cos(a),side*2.029,.066,.213,.11,ink,[0,0,-a]);
      }
      q.beam([0,8.55,side*2.06],[-.61,8.91,side*2.06],.113,.112,ink);
    }
    const hands=s.part('minute',[0,8.55,2.073],b=>b.block(0,.448,0,.084,.945,.121,p.accent));
    s.animate=t=>{hands.rotation.z=-t*.10472};
  }else{
    o.oval(0,10.187,0,2.221,2.244,2.221,p.roof,16);
  }
  roof(o,0,10.161,0,5.413,5.413,clock?3.082:1.021,.17,p.roof,p.wood);
  o.drum(0,13.653,0,.049,.124,3.944,p.trim,8);
  s.signal.oval(0,15.566,0,.293,.311,.282,p.trim,10);
}

// У Туреччині оглядовий майданчик уже є. Репітер стоїть на справжній
// вежі Галата, а панель винесено з кам’яної основи на бік сходів.
const stations={DEU:station,FRA:station,ESP:belfry,PRT:lighthouse,ITA:aqueduct,
  TUR:galata,SWE:northernLight,EGY:station,JPN:festival,CHN:watchtower};

export function buildStation(w) {
  const art=w.art, draw=stations[art.id];
  if(!draw)return false;
  const site=w.layout.tower;
  const x=site.x,z=site.z,y=w.groundH(x,z);
  const offset=art.id==='TUR'?5.39:art.id==='CHN'?4.131:3.413;
  // Шлях до щитка завжди на південній стороні, поза основою і її кутами.
  const tower=art.site('tower',site,(s,p)=>{
    draw(s,p);
    const metal=0x344256;
    s.shell.block(0,.596,offset,.879,1.322,.426,metal);
    s.detail.block(0,1.267,offset,.97,.185,.667,p.trim);
    s.detail.block(0,.905,offset+.219,.734,.517,.114,ink);
    s.signal.block(0,.93,offset+.286,.596,.377,.078,0x52ffbf);
    for(let k=-1;k<=1;k++)s.detail.oval(.176*k,.519,offset+.216,.063,.063,.073,p.trim,7);
  });
  if(art.id!=='TUR'){
    const r={CHN:2.891,PRT:2.564,EGY:2.06,ITA:1.568}[art.id]||2.307;
    w._addCollider(x,z,r,y+9.36,r);
  }
  w._addCollider(x,z+offset,.535,y+1.39,.423);
  w.towerGroup=tower.group;
  w.towerFixed=false;
  w.repairPoint={x,z:z+offset+1.438};
  return true;
}
