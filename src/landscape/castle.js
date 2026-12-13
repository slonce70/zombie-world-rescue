import {PI,TAU,pair,roof} from './shapes.js';

const slate=0x465168, ice=0x71879f, grey=0x697482, ivory=0xc4d8df,night=0x192a3e;
const brass=0xeaa552,snow=0xf5fbff,poppy=0xa91f39,hot=0xffb345, lime=0xffec93;
const axisZ=[PI/2,0,0],flat=[PI/2,0,0];

// Перед гротами лишаємо єдину сітку висот. У сніговому покриві є
// отвір рівно над маршем сходів, під мурованою галереєю.
function carveEntrance(w,d) {
  const mat=w.terrainMaterial;
  mat.customProgramCacheKey=()=> 'pol-castle-stairs';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.stairs={value:[d.tunnelStartX,d.entranceZ]};
    shader.vertexShader='varying vec2 vSteps;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vSteps=position.xz;');
    shader.fragmentShader='varying vec2 vSteps; uniform vec2 stairs;\n'+shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      vec2 local=vSteps-stairs;
      if(local.x>=-.04 && local.x<10.47 && abs(local.y)<3.989)discard;`);
  };
}

function torch(s,x,y,z,turn) {
  s.at(x,y,z,turn,()=>{
    const b=s.detail,l=s.lamps;
    b.block(0,.068,.011,.351,.642,.131,night);
    b.beam([0,-.183,.041],[0,.188,.48],.098,.097,brass);
    b.drum(0,.237,.477,.279,.153,.245,night,8);
    l.oval(0,.558,.474,.223,.348,.211,hot,7);
    l.drum(0,.84,.475,.008,.201,.433,hot,7);
    l.oval(.017,.562,.615,.134,.211,.125,lime,6);
    b.drum(0,.355,.477,.293,.277,.054,brass,8);
    s.glow(0,.649,.685,0xff9632);
  });
}

function rib(s,x,y,z,angle,span=3.35){
  s.at(x,y,z,angle,()=>{
    const b=s.detail;
    for(const k of pair){
      const x=k*(span+.227);
      b.block(x,1.633,0,.465,3.257,.693,slate);
      b.block(x,.49,0,.763,.736,.911,ice);
      b.block(x,.927,0,.641,.181,.856,grey);
      b.block(x,2.964,0,.851,.279,.894,ice);
      b.block(x,3.153,0,.779,.098,.886,brass);
    }
    b.arch(0,3.198,0,span,.498,.724,[slate,ice,grey,ice],13,2.233/span);
    b.block(0,5.403,0,.59,.499,.896,brass);
    s.lamps.block(0,5.302,0,.255,.255,.918,0xc0eafa,[0,0,PI/4]);
  });
}

function tapestry(b,p,x,y,z,w,c) {
  b.at(x,y,z,0,q=>{
    q.block(0,-1.469,.048,w,2.966,.112,c);
    q.panel([[-w/2,-2.899],[0,-3.518],[w/2,-2.899]],.057,.126,c);
    q.block(0,0,.043,w+.453,.136,.214,brass);
    q.block(0,-1.458,.168,.816,.816,.083,brass,[0,0,PI/4]);
    q.block(0,-1.458,.218,.574,.574,.068,p,[0,0,PI/4]);
    for(const k of pair)q.block(k*(w/2-.117),-1.465,.122,.056,2.929,.032,brass);
  });
}

function crest(s,x,y,z,scale) {
  const b=s.detail;
  b.drum(x,y,z,scale,scale,.202,night,12,axisZ);
  b.ring(x,y,z+.13,scale,.113,brass,0,18,6);
  for(let i=0;i<8;i++){
    const a=TAU*i/8;
    b.block(x+Math.sin(a)*scale*.72,y+Math.cos(a)*scale*.72,z+.139,.17*scale,.22*scale,.096,
      i%2?ivory:brass,[0,0,-a+PI/4]);
  }
  s.lamps.block(x,y,z+.178,.636*scale,.636*scale,.159,0x82e0ff,[0,0,PI/4]);
  b.block(x,y,z+.264,.344*scale,.344*scale,.052,0xf5fbff,[0,0,PI/4]);
}

// Лінія на сходинках триває за поворотом. Світліша смуга
// веде до зали, холодні вогники показують вихід назад у двір.
function underground(s,d) {
  const b=s.detail,l=s.lamps;
  const step=10/d.stairCount;
  for(let i=0;i<d.stairCount;++i){
    const y=d.depth*(1-i/(d.stairCount-1));
    const x=(i+.5)*step;
    b.block(x,y+.014,0,step-.018,.019,7.621,i%2?ice:grey);
    for(const side of pair) {
      b.block(x,y+.032,side*2.186,step,.019,.182,brass);
      b.block(x,y+.029,side*3.179,step,.012,1.073,slate);
      if(!(i%3))l.block(x,y+.11,side*3.712,.289,.207,.142,0x4abde8);
    }
  }
  for(const x of [1.32,4.728,8.107,11.816,16.481]){
    const y=d.floorHeightAt(d.tunnelStartX+x,d.entranceZ)-d.y;
    rib(s,x,y,0,PI/2);
    for(const k of pair)torch(s,x,y+1.569,k*3.292,k>0?PI:0);
  }
  for(const k of pair){
    const a=k*3.886;
    for(let i=0;i<12;i++){
      const x=.563+1.54*i,y=d.floorHeightAt(d.tunnelStartX+x,d.entranceZ)-d.y;
      for(let j=0;j<6;j++)b.block(x,y+.453+j*.847,a,1.51,.816,.106,[grey,slate,ice][(j+2*i)%3]);
    }
    b.beam([.028,6.724,k*3.677],[9.996,.724,k*3.677],.112,.148,ivory);
  }
  for(const [x,z,len,angle] of [[15,0,10,PI/2],[20,5,10,0],[30,10,20,PI/2]]){
    b.at(x,-.25,z,angle,q=>{
      const n=Math.ceil(len/1.26);
      for(let i=0;i<n;i++)q.block(0,.267,len*((i+.5)/n-.5),8.093,.037,len/n-.039,i%2?0x4c5c71:0x56697d);
      for(const k of pair)q.block(k*2.29,.309,0,.139,.029,len,brass);
    });
  }
  for(const [x,z,turn] of [[15,0,0],[19.9,3.5,-PI/2],[24.8,10,0],[33,10,0]]){
    b.at(x,.064,z,turn,q=>{
      for(const k of pair)q.beam([-.466,0,.7*k],[.393,0,0],.129,.097,0xffd484);
    });
  }
  for(const x of [25.64,31.24,36.57,40]){
    rib(s,x,0,10,PI/2);
    for(const k of pair)torch(s,x,1.891,10+k*3.301,k>0?PI:0);
  }
  for(const k of pair){
    const q=10+k*3.887;
    b.block(k>0?30.041:32.07,2.926,q,k>0?20.216:15.898,5.803,.099,slate);
    for(let i=0;i<9;i++)b.block(31.95,.36+i*.645,q-k*.057,15.954,.05,.058,night);
    b.block(31.926,.646,q-k*.071,15.863,.216,.281,ice);
  }
  // Візерунок на глухій стіні повертає лінію маршруту за ріг.
  s.at(23.806,1.734,1.941,-PI/2,()=>{
    b.block(0,.492,0,4.618,4.711,.123,slate);
    for(let i=-1;i<=1;i++)for(const k of pair)
      l.beam([.922*i-.214,.648*k,.192],[.922*i+.32,0,.192],.129,.098,0xffcb6e);
    for(const k of pair)torch(s,2.201*k,0,.19,0);
  });
  b.block(22.088,2.803,-1.035,4.154,5.59,.188,slate);
  b.block(17.23,2.791,9.638,2.846,5.523,.282,slate);
  // Алькови стоять за межами внутрішніх проходів, не перекривають двері.
  const cx=d.x-d.tunnelStartX;
  for(let i=0;i<4;i++){
    s.at(cx,0,10,i*PI/2,()=>{
      const wall=-8.717;
      if(i!==1)b.block(0,2.995,wall,17.796,5.883,.083,slate);
      else for(const k of pair)b.block(6.581*k,2.995,wall,4.504,5.883,.083,slate);
      for(const k of pair){
        const x=k*6.175;
        b.block(x,2.976,wall+.173,1.4,5.899,.628,ice);
        for(const y of [.613,4.647,5.536])b.block(x,y,wall+.262,1.777,.359,.913,grey);
        torch(s,x,2.017,wall+.566,0);
        tapestry(b,ivory,k*4.242,5.56,wall+.166,1.328,i%2?poppy:0x236786);
      }
      if(i!==1){
        b.arch(0,2.465,wall+.286,2.818,.46,.431,[ice,grey,ivory],13,1.033);
        for(const k of pair)b.block(k*3.033,1.315,wall+.348,.467,2.283,.451,grey);
        b.block(0,2.591,wall+.068,5.694,4.685,.099,0x273953);
        crest(s,0,3.317,wall+.262,1.273);
      }
    });
  }
  b.block(cx,.006,10,17.674,.031,17.706,0x44566b);
  for(const r of [2.83,3.173,6.64])b.ring(cx,.026,10,r,.048,brass,flat,36,4);
  for(let i=0;i<12;i++)b.at(cx,.033,10,i*PI/6,q=>{
    q.block(0,0,4.83,1.153,.016,1.175,i%2?ice:brass,PI/4);
    q.block(0,.011,4.83,.861,.023,.852,night,PI/4);
    q.block(0,.026,4.83,.4,.017,.399,ivory,PI/4);
  });
  for(const x of [-4,0,4]){
    b.block(cx+x,5.536,10,.522,.757,17.836,ice);
    b.block(cx,5.488,10+x,17.657,.678,.491,grey);
  }
  b.drum(cx,5.052,10,.21,.21,.945,brass,9);
  l.drum(cx,4.437,10,.886,.639,.305,0xffc566,12);
  b.drum(cx,4.217,10,.741,.434,.19,brass,12);
}

function gatehouse(s){
  const b=s.detail,o=s.shell;
  // Похилу стелю маршу прикриває вежа з внутрішнього боку муру.
  o.block(5.038,6.261,0,10.746,.568,8.724,grey);
  o.block(10.36,3.015,0,.574,6.144,8.665,slate);
  for(const k of pair){
    o.block(5.112,3.074,4.114*k,10.624,6.173,.491,slate);
    b.block(5.037,6.436,4.369*k,10.598,.334,.278,ivory);
    for(let i=0;i<5;i++){
      b.block(.721+i*2.166,2.959,4.433*k,.534,6.124,.551,ice);
      b.block(.721+i*2.166,5.643,4.522*k,.873,.395,.707,ivory);
    }
    b.block(10.769,3.081,k*2.865,.586,6.056,.766,ice);
  }
  roof(o,5.072,6.577,0,11.413,9.662,2.882,.239,snow,night);
  s.at(-2.01,0,0,-PI/2,()=>{
    b.arch(0,2.707,.059,3.221,.745,.863,[ivory,ice,grey],15,.932);
    for(const k of pair){
      b.block(k*3.643,1.311,.008,.907,3.644,.887,ice);
      for(const y of [.288,2.602])b.block(k*3.643,y,.036,1.276,.292,1.134,ivory);
      torch(s,k*3.643,1.492,.531,0);
    }
    crest(s,0,6.151,.43,.612);
  });
}

function gateTrim(s){
  s.at(0,0,1.485,0,()=>{
  const b=s.detail,l=s.lamps;
  b.block(0,8.795,.362,16.726,.346,.529,slate);
  b.block(0,8.968,.512,17.114,.149,.71,snow);
  b.block(0,6.38,.371,16.765,.289,.533,ice);
  for(let i=-9;i<=9;i++)b.block(.782*i,7.708,.683,.287,1.676,.294,grey);
  for(const k of pair){
    for(let i=0;i<5;i++)b.block(7.748*k,1.246+1.619*i,.792,1.014,.949,.378,ice);
    torch(s,k*6.315,3.483,1.01,0);
    l.block(k*10.624,4.457,-.214,.239,1.124,.131,0xffbb60);
  }
  crest(s,0,7.65,.945,1.034);
  });
}

// Світло від факелів обчислюємо по вершинах один раз. Випромінювання
// не додає дев'ять рухомих точкових джерел до решти рівня.
function torchLight(site) {
  const b=site.detail;
  for(let i=0;i<b.p.length;i+=3){
    const x=b.p[i],y=b.p[i+1],z=b.p[i+2];
    let direct=0;
    for(const {p} of site.halos){
      const dx=p.x-x,dy=p.y-y,dz=p.z-z;
      const d2=dx*dx+dy*dy+dz*dz;
      if(d2>58)continue;
      const facing=Math.max(.12,(b.n[i]*dx+b.n[i+1]*dy+b.n[i+2]*dz)/Math.sqrt(.04+d2));
      direct+=facing*6.24/(1.53+d2);
    }
    const sky=.53+.13*b.n[i+1]+.17*Math.sin(x*.742+z*1.642);
    b.c[i]*=sky+.77*direct;
    b.c[i+1]*=sky+.48*direct;
    b.c[i+2]*=sky+.254+.111*direct;
  }
}

export function castle(w,d) {
  const gate=w.castleGate;
  w.art.site('castle-banner',gate,gateTrim,{y:gate.y,range:188});
  w.art.site('gatehouse',{x:d.tunnelStartX,z:d.entranceZ},gatehouse,{y:d.surfaceY,range:208});
  // Сторона двору закрита. Східці на іншому поверсі мають окремі стіни.
  for(let j=0;j<=10;j++){
    for(const k of pair)w._addCollider(d.tunnelStartX+j,d.entranceZ+k*4.185,.553,d.surfaceY+6.386,.448);
    if(j<9)w._addCollider(d.tunnelStartX+10.492,d.entranceZ+j-4,.59,d.surfaceY+6.088,.511);
  }
  carveEntrance(w,d);
  d.interior=w.art.site('vault',{x:d.tunnelStartX,z:d.entranceZ},s=>{
    s.proximity=93;
    underground(s,d);
    torchLight(s);
  },{y:d.y,range:86});
  d.interior.trim.material=w.art.unlit;
  d.interior.trim.castShadow=false;
  d.interior.trim.receiveShadow=false;
  d.interior.disabled=true;
  d.interior.group.visible=false;
}
