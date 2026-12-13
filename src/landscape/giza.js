// Основа, уступи й фізичні поверхні читають ту саму таблицю. Ширина
// сходинок прив'язана до довжини кроку героя, не до масштабу країни.
import {PI,TAU,pair} from './shapes.js';
import {smoothstep,lerp} from '../utils.js';

const blue=0x143558,teal=0x148b8c,red=0xad4927,ochre=0xc3844f,
  shadow=0x9b6946,gold=0xfeb632,ivory=0xffe6aa;
const limestone=[0xe7bf80,0xe3b272,0xf1d398,0xe7c387,0xeabb76,0xf2cc8e,0xe0b876];

export function plateau(w){
  const p=w.map.landmarkParams?.pyramids;
  if(!w.art||!p)return null;
  const {x,z}=p;
  const site=(key,x,z,r,n,step,rise)=>({
    key,x,z,y:w.groundH(x,z),r,n,step,shrink:(r-rise)/(n-1),
  });
  const principal=site('tomb',x,z,17,13,1.25,17/13);
  // Східна стоїть осторонь дороги, західна далі від сфінкса.
  const west=site('westSanctuary',x-26.481,z-8.577,4.708,7,1.079,1.014);
  const east=site('eastSanctuary',x+24.086,z+15.793,3.951,6,1.103,.871);
  return [principal,west,east];
}

export function terrace(sites,x,z,h){
  for(const s of sites){
    const edge=Math.max(Math.abs(x-s.x),Math.abs(z-s.z))-s.r;
    const distance=s.key==='tomb'?8.173:4.227;
    if(edge<distance)h=lerp(h,s.y,smoothstep(distance,1.113,edge));
  }
  return h;
}

// Посередині заданого уступу, ліворуч від даху над брамою.
export function pyramidJump(s,hint){
  const i=hint.terrace;
  return {
    pad:{x:s.x-10.881,z:s.z+s.r+2.724,power:hint.power},
    target:{x:s.x-9.293,z:s.z+s.r-(i-.5)*s.shrink,y:s.y+i*s.step},
  };
}

// Квадрат кам'яної кладки на висоті ніг. Після стрибка наступний
// ряд стає підлогою, а ще вищий не пропускає всередину піраміди.
export function ledge(s,y){
  const level=Math.max(0,Math.floor((y-s.y+.394)/s.step));
  return level>=s.n?0:s.r-s.shrink*level;
}

// Великі камені з фаскою. Вершини розташовані у площині поверхні
// підлоги, незалежно від того, який рівень деталізації зараз видно.
function slabs(b,r,v,h,row,side,small){
  const n=Math.max(2,Math.round(r*2/(small?1.713:2.842))+(row+side)%2);
  const dx=2*r/n;
  let left=-r;
  for(let i=0;i<n;i++){
    const seed=11*i+5*row+side;
    const right=i===n-1?r:-r+(i+1)*dx+Math.sin(seed)*.127*dx;
    const a=left+.023,e=right-.023;
    const y=v+.041,top=v+h-.011;
    const inset=.022+.045*Math.abs(Math.cos(seed));
    const paint=limestone[seed%limestone.length];
    const p0=[a,y,r+inset],p1=[e,y,r+inset],p2=[e,top-.036,r+inset],p3=[a,top-.036,r+inset];
    b.face([p0,p1,p2,p3],paint);
    b.face([p3,p2,[e,top,r],[a,top,r]],paint,.99);
    b.face([[a,y,r],p0,p3,[a,top,r]],paint,.71);
    b.face([p1,[e,y,r],[e,top,r],p2],paint,.83);
    left=right;
  }
  b.block(0,v+.02,r+.011,r*2,.044,.036,shadow);
}

function feathers(b,x,y,z,k){
  for(let i=0;i<5;i++){
    const w=1.531-i*.144;
    b.block(x+k*w,y+.274-i*.152,z,w*.553,.134,.09,
      [gold,blue,teal,red,blue][i],[0,0,k*.135]);
  }
}

// У західної та східної гробниць різний рельєф і колір фриза.
function sunGate(s,r,west){
  const b=s.detail,a=s.shell;
  const main=west?teal:red;
  const base=r+.077;
  const z=base+.214;
  a.block(0,1.134,base-.377,2.273,2.425,1.07,ochre);
  a.block(0,1.082,base+.113,1.888,1.885,.185,blue);
  for(const k of pair){
    a.block(k*1.129,1.139,base-.322,.273,2.372,1.103,0xd3984b);
    for(let i=0;i<6;i++)b.block(k*1.122,i*.328+.292,base+.256,.207,.28,.085,[main,gold,blue][i%3]);
    b.block(k*.934,1.071,z,.082,1.926,.102,gold);
    b.block(k*.766,1.082,z,.043,1.85,.059,main);
    feathers(b,0,1.874,z+.05,k);
  }
  a.block(0,2.096,base-.416,2.784,.277,1.455,main);
  a.block(0,2.295,base-.426,2.906,.127,1.522,gold);
  b.drum(0,2.114,z+.14,.281,.264,.141,blue,12,[PI/2,0,0]);
  s.lamps.drum(0,2.128,z+.224,.167,.179,.077,0xffff8c,12,[PI/2,0,0]);
  s.glow(0,2.169,z+.401,0xffc042);
  if(west){
    b.ring(0,1.481,z+.124,.227,.072,gold,0,12);
    b.block(0,.873,z+.131,.146,.947,.112,gold);
    b.block(0,1.179,z+.127,.741,.158,.112,gold);
  }else{
    b.panel([[-.685,1.28],[-.221,1.546],[.217,1.523],[.68,1.199],[.117,.989],[-.268,1.036]],z+.1,.102,ivory);
    b.drum(0,1.276,z+.184,.248,.251,.087,gold,12,[PI/2,0,0]);
    b.drum(0,1.276,z+.232,.173,.181,.074,0x042837,12,[PI/2,0,0]);
    b.oval(-.031,1.344,z+.287,.04,.04,.044,ivory,5);
    b.beam([.57,1.164,z+.134],[.128,.63,z+.134],.092,.1,teal);
    b.ring(-.023,.703,z+.145,.157,.041,teal);
    b.block(-.308,.819,z+.134,.083,.46,.104,red,[0,0,-.116]);
  }
  for(const k of pair)b.block(k*1.686,.33,r-.011,.556,.183,.501,0xf5c682);
}

function summit(s,top,r,main,west){
  const a=s.shell,b=s.detail;
  a.block(0,top-.177,0,2*r+.071,.358,2*r+.071,main?gold:west?teal:blue);
  b.drum(0,top+.011,0,r*.841,r*.841,.036,blue,16);
  b.drum(0,top+.028,0,r*.622,r*.666,.035,0x139999,16);
  for(let i=0;i<12;i++){
    const theta=i*TAU/12;
    b.block(r*.741*Math.sin(theta),top+.046,r*.741*Math.cos(theta),r*.108,.035,r*.143,gold,theta);
  }
  for(let i=0;i<4;i++)a.at(0,0,0,i*PI/2,()=>{
    a.block(0,top-.179,r+.071,r*2+.134,.346,.043,main?gold:west?teal:blue);
    b.block(0,top-.339,r+.089,r*2+.146,.067,.053,gold);
    b.block(0,top-.151,r+.089,r*2+.139,.081,.055,main?blue:ivory);
  });
  if(main){
    // Позначка над скарбом лишає місце для голови при приземленні.
    // Сонячний жук із золотими крилами на чотирьох сторонах медальйона.
    for(const d of pair){
      b.at(0,top+2.634,0,d<0?PI:0,()=>{
        for(const k of pair)for(let i=0;i<5;i++){
          const length=1.135-.146*i;
          const yaw=k*(.397-.075*i);
          b.block(k*(.284+.456*length),.327-.111*i,.022,length,.138,.059,
            [gold,blue,teal,blue,gold][i],[0,0,yaw]);
          b.oval(k*.124,-.031,.066,.132,.284,.121,teal,9,[0,0,k*.148]);
        }
        b.ring(0,.419,.038,.286,.061,gold,0,13);
        b.oval(0,.188,.106,.161,.136,.092,blue);
      });
    }
    s.signal.drum(0,top+3.066,0,.253,.251,.094,0xffc241,14,[PI/2,0,0]);
    s.glow(0,top+3.087,0xffcc3d);
  }
}

function masonry(w,s,record,main,west){
  const a=s.shell,b=s.detail;
  const {x,z,y,r,n,step,shrink}=record;
  s.footing(0,0,2*r-.021,2*r-.021,.122,shadow);
  for(let i=0;i<n;i++){
    const radius=r-i*shrink;
    const v=i*step;
    const paint=limestone[(i*3+1)%limestone.length];
    a.block(0,v+step*.5,0,2*radius,step,2*radius,paint);
    for(let j=0;j<4;j++)b.at(0,0,0,j*PI/2,()=>slabs(b,radius,v,step,i,j,!main));
    w.floors.push({x,z,ry:0,w:2*radius,d:2*radius,top:y+v+step});
  }
  const h=n*step;
  w.colliders.push({x,z,r,steps:record,top:y+h-.122});
  // Для інших систем достатньо контуру на рівні очей.
  for(const k of pair)for(let i=-1;i<=1;i++){
    const offset=r*.642;
    w.occluders.push({x:x+k*offset,z:z+offset*i,r:r*.355,h:y+h*.421});
    if(!i)w.occluders.push({x,z:z+k*offset,r:r*.355,h:y+h*.421});
  }
  w.occluders.push({x,z,r:r*.354,h:y+h});
  summit(s,h,r-(n-1)*shrink,main,west);
  if(main)w.lootSpots.push({x:x-.718,z:z-.514,y:y+h+.064,type:'coins'});
  else{
    sunGate(s,r,west);
    w.lootSpots.push({x,z,y:y+h+.057,type:'food',localDish:true});
    // На верх порталу можна стати з другого уступу.
    w.floors.push({x,z:z+r-.349,ry:0,w:2.906,d:1.522,top:y+2.3585});
    for(const k of [-1,0,1])w._addCollider(x+k*.914,z+r-.174,.617,y+2.183,.537);
  }
}

export function necropolis(w,entrance){
  const [main,west,east]=w.pyramids;
  masonry(w,entrance,main,true,false);
  for(const q of [west,east]){
    w.art.site(q.key,q,s=>masonry(w,s,q,false,q===west),{y:q.y});
  }
}
