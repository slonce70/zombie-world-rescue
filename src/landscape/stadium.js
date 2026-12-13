import {PI,TAU,pair,roof} from './shapes.js';

const wine=0x9b2439, red=0xd92d32, brick=0xab4e32, gold=0xffb12c;
const marble=0xffebc3, light=0xf5d69f, stone=0xd6ac78, shade=0xbe8f65, walnut=0x573130;
const spain=0xf4c160, cream=0xffedc2, teal=0x155b69;
const forward=[PI/2,0,0];

export function forumBase(w){
  if(w.art?.id!=='ITA'&&w.art?.id!=='ESP')return null;
  const italy=w.art.id==='ITA';
  const {x,z,r}=w.layout.arena,y=w.groundH(x,z);
  const n=italy?36:32,step=TAU/n;
  const aspect=italy?1.171:1;
  const inner=r*(italy?.527:.534),outer=r*(italy?.814:.789);
  const count=italy?9:7, rise=italy?.596:.489;
  return {x,z,r,y,n,italy,step,aspect,inner,outer,count,rise,
    width:(outer-inner)/count, height:rise*count, halfCos:Math.cos(step*.5)};
}

function gate(f,k){
  return Math.abs(k)<=1||Math.abs(k)>=f.n/2-1;
}

// Радіус багатокутника, а не описаного навколо нього кола.
// Край кожної сходинки збігається з ребром трапеції навіть біля стику.
export function standTop(f,x,z){
  const u=(x-f.x)/f.aspect,v=z-f.z;
  const d2=u*u+v*v;
  if(d2<f.inner*f.inner*f.halfCos*f.halfCos||d2>f.outer*f.outer)return -Infinity;
  const a=Math.atan2(u,v),k=Math.round(a/f.step);
  if(gate(f,k))return -Infinity;
  const distance=Math.sqrt(d2)*Math.cos(a-k*f.step)/f.halfCos;
  const tier=Math.floor((distance-f.inner)/f.width);
  if(tier<0||tier>=f.count)return -Infinity;
  return f.y+(tier+1)*f.rise;
}

function point(f,a,r,h){
  return [f.aspect*r*Math.sin(a),h,r*Math.cos(a)];
}
// Коробка з двома паралельними та двома радіальними сторонами.
function stoneCourse(b,f,a,r1,r2,bottom,top,paint,sealed=false){
  const l=a-f.step*.5,h=a+f.step*.5;
  const A=point(f,l,r1,top),B=point(f,h,r1,top),C=point(f,h,r2,top),D=point(f,l,r2,top);
  const E=point(f,l,r1,bottom),F=point(f,h,r1,bottom),G=point(f,h,r2,bottom),H=point(f,l,r2,bottom);
  b.face([A,D,C,B],paint);
  b.face([B,F,E,A],paint,.81);
  b.face([D,H,G,C],paint,.867);
  if(sealed){
    b.face([B,C,G,F],paint,.904);
    b.face([D,A,E,H],paint,.772);
    b.face([E,F,G,H],paint,.724);
  }
}

// Кут повороту колонади відповідає хорді еліпса. У Римі ширина
// сусідніх секцій відрізняється навіть за рівного кроку за кутом.
function side(f,a,r) {
  const [x0,,z0]=point(f,a-f.step/2,r,0),[x1,,z1]=point(f,a+f.step/2,r,0);
  return {x:(x1+x0)*.5,z:(z1+z0)*.5,w:Math.hypot(x1-x0,z1-z0),yaw:Math.atan2(z0-z1,x1-x0)};
}

function stairway(s,f,k){
  const w=s.district.world, a=k*f.step;
  const isEnd=Math.abs(k)===2||Math.abs(k)===f.n*.5-2;
  for(let n=0;n<f.count;n++){
    const r=f.inner+f.width*n,y=(n+1)*f.rise;
    const paint=f.italy?[0xe5c190,light,0xecc493][n%3]:n%2?0xd58148:0xf0af6c;
    stoneCourse(s.shell,f,a,r,r+f.width,-.394,y,paint,isEnd);
    if(f.italy){
      stoneCourse(s.detail,f,a,r-.036,r+.208,y-.067,y+.009,marble);
    }else{
      stoneCourse(s.shell,f,a,r-.039,r+.264,y-.106,y+.004,n%2?wine:red);
      if(n%2){
        for(const x of [-.314,.314]){
          const q=side(f,a,r+.52*f.width);
          s.detail.at(q.x,y,q.z,q.yaw,b=>b.block(x*q.w,.031,0,q.w*.25,.06,f.width*.477,k%3?cream:gold));
        }
      }
    }
    if(isEnd){
      // Бокова грань біля обох брам. Людина може зійти з трибуни
      // назовні, але не пройти під нею з боку вулиці.
      const offset=(Math.abs(k)===2?-1:1)*Math.sign(k)*f.step*.5;
      const len=Math.ceil(f.width/.812);
      for(let j=0;j<len;j++){
        const [x,,z]=point(f,a+offset,r+(j+.5)*f.width/len,0);
        w._addCollider(f.x+x,f.z+z,.355,f.y+y-.167,.313);
      }
    }
  }
  const q=side(f,a,f.outer);
  const n=Math.ceil(q.w/.963);
  for(let i=0;i<n;i++){
    const d=q.w*((i+.5)/n-.5);
    w._addCollider(f.x+q.x+d*Math.cos(q.yaw),f.z+q.z-d*Math.sin(q.yaw),.484,f.y+f.height-.172,.477);
  }
}

function gallery(s,f,k){
  const {shell:o,detail:b,lamps:l}=s;
  const a=k*f.step;
  const q=side(f,a,f.outer+.283);
  const w=q.w, half=w*.5, H=f.height;
  const levels=f.italy?(k>=2&&k<=9?1:k>=10&&k<=11?2:3):1;
  const cut=f.italy&&(k===9||k===10||k===-6);
  s.at(q.x,0,q.z,q.yaw,()=>{
    if(!f.italy){
      // Сім рядів червоних лавок. Зверху чергуються полотняні навіси.
      o.block(0,H-.314,0,w+.124,.63,.789,cream);
      b.block(0,H-.328,.406,w+.177,.162,.126,brick);
      for(const d of pair){
        const x=d*(half-.143);
        o.block(x,H+1.344,0,.303,2.822,.452,brick);
        b.block(x,H+.162,0,.414,.36,.594,gold);
        b.block(x,H+2.661,0,.464,.233,.64,cream);
      }
      o.block(0,H+2.942,0,w+.093,.324,.64,brick);
      b.arch(0,H+1.734,0,half-.265,.245,.502,cream,11,1.083/(half-.265));
      const outer=side(f,a,f.outer+.888).w;
      for(let i=0;i<6;i++){
        const x=outer*((i+.5)/6-.5);
        o.block(x,H+2.867,-1.035,outer/6+.004,.124,3.722,i%2?cream:k%2?red:spain,[-.14,0,0]);
        b.block(x,H+2.437,-2.841,outer/6+.002,.346,.092,i%2?cream:k%2?red:spain);
      }
      // Низькі вікна з вулиці, з того самого пакета скла.
      b.block(0,1.741,.187,w*.678,1.896,.261,wine);
      l.block(0,1.854,.34,w*.537,1.387,.084,0xffcb76);
      for(const d of pair)b.block(d*w*.129,1.835,.422,.073,1.471,.113,teal);
      b.block(0,1.041,.409,w*.69,.187,.219,cream);
      return;
    }
    // Римська аркада. Верхній ярус обривається на східному боці.
    b.block(0,2.447,.146,w+.149,4.858,.58,stone);
    o.block(0,1.719,.398,w*.648,3.456,.227,shade);
    b.block(0,1.318,.554,w*.419,2.644,.137,walnut);
    b.arch(0,2.591,.551,w*.206,.344,.247,marble,9);
    l.block(0,2.677,.63,w*.342,.219,.124,0xffc767);
    for(let i=0;i<levels;i++){
      const y=H+i*3.861;
      const edge=Math.min(.568,w*.207), rad=half-edge;
      const top=f.italy?light:cream;
      for(const d of pair){
        const x=(half-edge*.5)*d;
        o.block(x,y+1.842,0,edge+.133,3.782,.859,top);
        if(!cut||i<levels-1){
          b.drum(x,y+1.624,.467,.168,.192,2.81,marble,8);
          b.block(x,y+.371,.416,.563,.53,.588,stone);
          b.block(x,y+3.018,.473,.536,.242,.517,marble);
        }
      }
      if(!cut||i<levels-1){
        o.arch(0,y+1.948,0,rad,.381,.829,[light,0xe8c69a,light,marble],9,1.394/(rad+.361));
        o.block(0,y+3.651,0,w+.218,.454,1.159,light);
        b.block(0,y+3.483,0,w+.367,.128,1.224,shade);
        b.block(0,y+3.922,0,w+.356,.161,1.301,marble);
      }
      if((!i||i===levels-1)&&k%3===0){
        o.block(0,y+2.544,.029,w*.304,2.323,.084,wine);
        b.block(0,y+1.498,-.061,w*.313,.139,.054,gold);
        b.block(0,y+1.498,.061,w*.313,.139,.054,gold);
        b.drum(0,y+2.494,0,.377,.377,.286,gold,9,forward);
      }
    }
    o.block(0,H-.278,0,w+.255,.592,1.096,marble);
    b.block(0,H+.019,0,w+.301,.122,1.151,shade);
    if(!cut&&levels===3&&k%3===-1){
      s.at(0,H+11.815,0,0,()=>{
        b.block(0,.554,0,w+.088,1.109,.789,light);
        b.block(0,1.116,0,w+.113,.136,.894,shade);
        for(const d of [-1,0,1])b.block(d*w*.29,.524,.426,.482,.68,.064,walnut);
      });
    }
  });
  const wld=s.district.world;
  const [x,,z]=point(f,a+f.step*.5,f.outer+.268,0);
  wld.colliders.push({x:f.x+x,z:f.z+z,r:f.italy?.663:.421,base:f.y+f.height-.591,
    top:f.y+H+(f.italy?levels*3.86:3.413)});
}

function monumentalGate(s,f,dir){
  const {shell:o,detail:b,lamps:l}=s;
  const [radius,,z]=point(f,1.5*f.step,f.outer+.119,0);
  const roman=f.italy;
  const base=roman?5.353:3.64;
  const rise=roman?4.113:2.824;
  const high=base+rise;
  const frame=roman?light:brick;
  const sign=roman?wine:red;
  s.at(0,0,dir*z,dir<0?PI:0,()=>{
    for(const d of pair){
      const x=d*(radius+.385);
      o.block(x,high*.5,0,1.312,high,2.155,frame);
      b.block(x,.337,0,1.546,1.117,2.461,shade);
      b.block(x,base,0,1.693,.489,2.567,marble);
      for(const flip of pair){
        b.drum(x,base*.559,flip*1.117,.269,.312,base-.543,marble,10);
        b.block(x,base*1.146,flip*1.101,.834,1.486,.422,sign);
        l.drum(x,base*1.184,flip*1.317,.169,.169,.109,0xffc451,7,forward);
      }
      s.district.world._addCollider(f.x+x,f.z+dir*z,.846,f.y+high,.795);
    }
    o.arch(0,base,0,radius-.097,.946,2.007,[marble,light,roman?stone:brick],21,rise/(radius+.829));
    o.block(0,high+.452,0,2*radius+2.513,1.071,2.414,frame);
    b.block(0,high+1.042,0,2*radius+2.922,.213,2.827,marble);
    if(!roman){
      roof(o,0,high+1.183,0,radius*2+3.328,4.112,.829,.781,red,brick);
      o.block(0,high+1.942,0,2*radius*.782+2.687,.236,3.01,brick);
    }
    for(const d of pair){
      const mid=high+.483;
      b.block(0,mid,d*1.269,Math.min(7,radius*1.54),.833,.124,walnut);
      const n=roman?4:6;
      for(let i=-n;i<=n;i++){
        const x=i*.474;
        if(Math.abs(x)>radius*.703||i===0)continue;
        b.block(x,mid,d*1.344,.267,.267,.161,roman?gold:i%2?red:cream,[0,0,PI/4]);
      }
      b.drum(0,mid,d*1.482,.661,.661,.283,gold,16,forward);
      b.drum(0,mid,d*1.637,.523,.523,.108,sign,14,forward);
      b.block(0,mid,d*1.714,.469,.469,.107,gold,[0,0,PI/4]);
    }
    for(const d of pair){
      const x=(radius+.54)*d;
      o.drum(x,high+2.536,0,.064,.091,3.406,walnut,8);
      if(roman){
        o.block(x,high+3.718,0,1.694,.113,.113,gold);
        b.panel([[-.649+x,high+3.693],[x+.649,high+3.693],[x+.649,high+2.333],
          [x,high+1.991],[x-.649,high+2.333]],0,.103,wine);
        b.ring(x,high+2.955,0,.331,.079,gold);
      }else{
        o.block(x-d*.797,high+3.64,0,1.592,.946,.078,sign);
        b.block(x-d*.839,high+3.571,0,1.516,.237,.098,gold);
      }
    }
  });
}

function surface(s,f){
  const b=s.shell;
  // Сам диск та тонкі лінії мають нормаль угору. Дорога закінчується
  // біля брам і не просвічує через ділянку бою.
  const tone=f.italy?0xe9c687:0xf5c15d;
  for(let k=0;k<f.n;k++){
    const a=k*f.step;
    b.face([[0,.074,0],point(f,a-f.step*.5,f.inner+.084,.074),point(f,a+f.step*.5,f.inner+.084,.074)],tone);
    for(const r of [.22,.841,.916]){
      stoneCourse(b,f,a,f.inner*r,f.inner*r+(r<.3?.183:.17),.077,.097,r===.916?marble:f.italy?brick:wine);
    }
    if(f.italy&&k%3===0){
      const h=.092;
      b.face([point(f,a-.076,f.inner*.198,h),point(f,a,f.inner*.299,h),point(f,a+.076,f.inner*.198,h)],brick);
    }else if(!f.italy&&k%2===0){
      const c=f.inner*.155,d=f.inner*.064;
      b.face([point(f,a-.252,d,.091),point(f,a,c,.091),point(f,a+.252,d,.091)],f.italy?brick:cream);
    }
  }
  if(f.italy){
    b.block(0,.097,0,f.r*.124,.029,f.r*.124,brick,PI/4);
    b.block(0,.113,0,f.r*.098,.029,f.r*.098,marble,PI/4);
    for(const d of pair)for(let i=0;i<7;i++){
      const a=i*.359+.251;
      b.oval(d*f.r*.088*Math.sin(a),.142,f.r*.09*Math.cos(a),f.r*.013,.023,f.r*.021,
        0x757b34,7,PI*.21*d-a*d);
    }
  }
}

export function buildStadium(w){
  const f=w.forum;
  const art=w.art;
  w.finaleGround={...f,yaw:0};
  const key=f.italy?'colosseum':'bullring';
  const site=art.site(key,f,s=>{
    surface(s,f);
    for(let i=0;i<f.n;i++){
      const k=i>=f.n/2?i-f.n:i;
      if(gate(f,k))continue;
      stairway(s,f,k);
      gallery(s,f,k);
    }
    for(const dir of pair)monumentalGate(s,f,dir);
  },{y:f.y,range:216});
  site.proximity=88;
  for(const d of pair){
    const x=f.x+d*f.aspect*(f.outer-f.width*.63),z=f.z;
    w.lootSpots.push({x,z,y:f.y+f.height,type:d>0?'coins':'grenade'});
  }
}
