// Впізнавані породи для переднього плану. Силует у дальньому шарі,
// гілля, плоди й трава біля коріння — тільки біля гравця.
import * as T from 'three';
import { Batch, PI, TAU, pair } from './shapes.js';
import { RNG } from '../utils.js';

const crown=new T.DodecahedronGeometry(1,0);
const boulder=new T.IcosahedronGeometry(1,0);
const tones={
  oak:[0x30662a,0x49833b,0x629a36,0x89b732],
  maple:[0xc0351e,0xd95619,0xf78e1e,0xffbd36],
  olive:[0x3c5637,0x657947,0x76955e,0x98a762],
  sakura:[0xc64a73,0xde708e,0xf899aa,0xffc7cf],
  orange:[0x275838,0x40752e,0x4e9434,0x7bad37],
};
const wood=0x5d352c,bank=0x438848,stem=0x658528;
const span=(angle,len)=>[Math.cos(angle)*len,Math.sin(angle)*len];

function broad(s,rng,kind,scale) {
  const b=s.shell,q=s.detail,colors=tones[kind];
  const bark=kind==='sakura'?0x492334:kind==='olive'?0x705038:wood;
  const n=kind==='sakura'?7:5;
  const ax=.19*scale,az=-.21*scale,h=2.266*scale;
  b.beam([0,-.52,0],[ax,h,az],.51*scale,.786*scale,bark,8);
  for(let i=0;i<5;i++){
    const [u,v]=span(TAU*i/5,.69*scale);
    q.beam([u,-.154,v],[0,.619*scale,0],.25*scale,.355*scale,bark,5);
  }
  for(let i=0;i<n;++i){
    const a=TAU*(i/n+.135);
    const [u,v]=span(a,scale*rng.range(1.43,2.1));
    const alt=h+scale*rng.range(1.095,2.108);
    const limb=[u*.61,alt-.829*scale,v*.61];
    b.beam([ax,h*.79,az],limb,.297*scale,.453*scale,bark,7);
    b.beam(limb,[u,alt,v],.113*scale,.329*scale,bark,6);
    q.beam(limb,[u-.68*v,alt+.08,v+.658*u],.076*scale,.189*scale,bark,5);
    const w=scale*rng.range(1.43,1.71);
    b.add(crown,u,alt,v,w,w*.747,w,colors[i%2],[.163,a,.071]);
    b.add(crown,u*.93,alt+.67*scale,v*.93,w*.911,w*.634,w,colors[2+i%2],[.201,a+.27,.061]);
    q.add(boulder,u*1.52,alt+.217,v*1.52,w*.51,w*.469,w*.567,colors[1+i%3],a);
    if(kind==='orange')for(let j=0;j<5;j++){
      const [x,z]=span(a+(j-2)*.556,w*.974);
      q.add(boulder,u+x,alt-.187+rng.range(-.341,.17),v+z,.186,.196,.183,0xff7b1a,a);
    }
    if(kind==='sakura')for(let j=0;j<7;j++){
      const [x,z]=span(a+(j-3)*.52,w*.993);
      q.add(boulder,u+x,alt+.279+rng.range(-.481,.77),v+z,.33,.298,.352,colors[2+j%2],a);
    }
  }
  b.add(crown,0,h+2.996*scale,0,2.058*scale,1.336*scale,2.19*scale,colors[3],.38);
}

function conifer(s,rng,kind,k) {
  const snow=kind==='fir',b=s.shell,q=s.detail;
  const colors=snow?[0x18424b,0x205361,0x365962]:[0x1e4834,0x316347,0x518334];
  const height=(snow?8.21:9.537)*k;
  b.drum(0,height*.168,0,.148*k,.379*k,height*.418,wood,8);
  if(!snow){
    b.add(crown,0,.462*height,0,1.158*k,height*.414,k,colors[0],.29);
    b.add(crown,.081,height*.692,0,k*.879,height*.31,k*.793,colors[1],1.385);
    for(let i=0;i<9;i++){
      const [u,v]=span(2.4*i,(1-.049*i)*k);
      q.add(boulder,u,(.192+.071*i)*height,v,k*.438,k*1.282,k*.473,colors[1+i%2],i*.485);
    }
    return;
  }
  for(let i=0;i<5;i++){
    const r=(2.275-.331*i)*k,top=height*(.484+i*.129),h=(2.994-i*.253)*k;
    b.drum(0,top-h/2,0,0,r,h,colors[i%3],9,.41*i);
    b.drum(0,top-h*.31,0,0,r*.91,h*.792,0xe1efff,9,.41*i);
    for(let j=0;j<7;j++){
      const a=TAU*j/7+.41*i;
      const [u,v]=span(a,r*.686);
      q.add(boulder,u,top-h*.706,v,r*.367,.367*k,r*.279,rng.chance(.5)?0xd8effd:0xf9fdff,[0,-a,-.27]);
    }
  }
}

function palm(s,rng,k,far=false) {
  const b=s.shell,q=s.detail;
  const head=[.59*k,5.93*k,0];
  const trunks=[[0,-.54,0],[-.131*k,2.171*k,0],[.138*k,3.911*k,0],head];
  if(far)b.beam(trunks[0],head,.353*k,.541*k,0x9e5e30,5);
  else for(let i=1;i<trunks.length;i++)b.beam(trunks[i-1],trunks[i],.451*k,.581*k,0x9e5e30,8);
  if(!far)for(let i=0;i<14;i++){
    const a=i/13*3,lo=Math.min(2,Math.floor(a)),t=a-lo;
    const pos=trunks[lo].map((v,j)=>v+(trunks[lo+1][j]-v)*t);
    q.drum(...pos,.34*k,.281*k,.232*k,0xb87537,7);
  }
  const colors=[0x28734a,0x559736,0x6dad3e,0x91b931];
  for(let i=0;i<14;i++){
    const a=TAU*i/14,up=(i%3)*.66;
    const len=rng.range(3.21,4.35)*k;
    if(far&&i%2)continue;
    const point=(t,off)=>[
      head[0]+Math.cos(a)*t*len-Math.sin(a)*off,
      head[1]+(2.92*t-4.183*t*t+t*up-Math.abs(off)*.48)*k,
      head[2]+Math.sin(a)*t*len+Math.cos(a)*off,
    ];
    const segments=far?3:7;
    for(let j=0;j<segments;j++){
      const t=j/segments,end=(j+1)/segments;
      const w=k*(.073+(far?.739:.52)*Math.sin(PI*(t+.042)));
      for(const sign of pair){
        const p=[point(t,0),point(end,0),point(end+.032,sign*w*.74),point(t+.085,sign*w)];
        if(sign>0)p.reverse();
        b.face(p,colors[i%3+1]);
        b.face(p.reverse(),colors[i%3],.76);
      }
    }
  }
  if(far)return;
  for(let i=0;i<5;i++){
    const [u,v]=span(i*TAU/5,k*.36);
    q.add(crown,head[0]+u,head[1]-k*.399,v,.239*k,.323*k,.247*k,0xa65722);
  }
}

// Вся оаза і дерева над дорогою користуються двома сітками. Розподіл
// за відстанню та відкидання тіней спільні з іншими типами дерев.
export function makePalms(w) {
  const points=w.palmSites;
  if(!points?.length)return;
  const geo=far=>{
    const b=new Batch();
    palm({shell:b,detail:b},new RNG(9177),.874,far);
    return b.mesh(w.art.surface,'date').geometry;
  };
  const group=new T.InstancedMesh(geo(false),w.art.surface,points.length);
  group.name='dates';
  group.receiveShadow=group.castShadow=true;
  const transform=new T.Object3D();
  for(const [i,t] of points.entries()){
    transform.position.set(t.x,t.y,t.z);
    transform.rotation.set(0,t.yaw,t.lean,'YXZ');
    transform.scale.set(t.scale*t.width,t.scale*t.height,t.scale*t.depth);
    transform.updateMatrix();
    group.setMatrixAt(i,transform.matrix);
    group.setColorAt(i,t.color);
    w.art.shade.push([t.x,t.z,2.067*t.scale]);
  }
  w.foliage.add(w.scene,group,geo(true),56);
}


function bamboo(s,rng,k) {
  const b=s.shell,q=s.detail;
  for(let i=0;i<6;i++) {
    const [x,z]=span(TAU*i/6,k*rng.range(.36,.812));
    const height=k*rng.range(4.294,7.692);
    b.beam([x,-.4,z],[x*1.41,height,z*1.41],.113,.201,0x549236,6);
    for(let j=1;j<=7;j++){
      const t=j/7,y=height*t,u=x*(1+.41*t),v=z*(1+.41*t);
      q.drum(u,y,v,.095,.105,.059,0xb6b556,7);
      if(j<3)continue;
      const a=2.4*j+i;
      const [dx,dz]=span(a,k*.82);
      b.beam([u,y,v],[u+dx,y+.436,v+dz],.053,.052,0x438845);
      for(let m=-2;m<=2;m++){
        const [h,g]=span(a+m*.614,.651*k);
        const point=[u+dx*.836,y+.367,v+dz*.836];
        const high=[point[0]+h,point[1]+(m%2?.226:-.301),point[2]+g];
        const f=[point,[point[0]+h*.44+g*.18,y+.446,point[2]+g*.444-h*.18],high,
          [point[0]+h*.44-g*.18,y+.366,point[2]+g*.447+h*.18]];
        b.face(f,0x6a9738);b.face(f.reverse(),0x589032);
      }
    }
  }
}

export function tree(s,rng,kind,k=1) {
  if(kind==='fir'||kind==='cypress')conifer(s,rng,kind,k);
  else if(kind==='palm')palm(s,rng,k);
  else if(kind==='bamboo')bamboo(s,rng,k);
  else broad(s,rng,kind,k);
}

export function bush(s,rng,k=1,flower=0) {
  const b=s.shell,q=s.detail;
  for(let i=0;i<4;i++){
    const [u,v]=span(TAU*i/4,k*.454);
    b.add(crown,u,k*(i%2?.46:.304),v,k*.657,k*.729,k*.592,i%2?bank:0x326338,i*1.612);
    if(flower)for(let j=0;j<6;j++){
      const [x,z]=span(rng.next()*TAU,rng.range(.154,.729)*k);
      q.add(boulder,u+x,k*rng.range(.71,1.102),v+z,.154*k,.132*k,.152*k,flower,j);
    }
  }
}

export function herbs(b,rng,color,k) {
  for(let j=0;j<7;j++){
    const [x,z]=span(TAU*j/7,k*rng.range(.155,.47));
    const h=k*rng.range(.36,.723);
    const a=[x*.491,-.129,z*.491], c=[x,h,z];
    const p=[a,[x-.076,h*.791,z+.025],c];
    b.face(p,stem);b.face(p.reverse(),bank);
    if(color)b.add(boulder,x,h,z,.064,k*.189,.073,color,[z*.46,j,-x*.575]);
    else b.add(boulder,x,h*.398,z,k*.281,k*.117,k*.079,bank,[0,j,1.24]);
  }
}

// У плоскому мобільному світлі додатковий шар контакту скріплює будинки
// й рослини з ґрунтом. Одна статична карта для всього рельєфу.
export function bakeContact(w) {
  const art=w.art,geo=w.terrainGeometry;
  const cv=document.createElement('canvas'),len=geo.parameters.width;
  const side=cv.width=cv.height=w.quality.shadow>=2048?1024:768;
  const c=cv.getContext('2d');
  c.fillStyle='#fff';c.fillRect(0,0,side,side);
  c.translate(side/2,side/2);c.scale(side/len,side/len);
  function oval(x,z,a,d,strength,yaw=0) {
    c.save();c.translate(x,z);c.rotate(-yaw);c.scale(a,d);
    const grad=c.createRadialGradient(0,0,.2,0,0,1);
    grad.addColorStop(0,'rgba(0,0,0,'+strength+')');
    grad.addColorStop(.58,'rgba(0,0,0,'+(strength*.51)+')');
    grad.addColorStop(1,'#0000');
    c.fillStyle=grad;c.fillRect(-1,-1,2,2);
    c.restore();
  }
  for(const house of w.map.houses)if(!house.skipAuto)oval(house.x,house.z,7.2,6.53,.843,house.ry);
  for(const f of art.foundations)if(f.w>3.1&&f.d>2.4&&f.w<52&&f.d<54){
    const o=f.origin,co=Math.cos(o.yaw),si=Math.sin(o.yaw);
    oval(o.x+co*f.x+si*f.z,o.z-si*f.x+co*f.z,f.w*.72+2.58,f.d*.816+2.235,.766,o.yaw);
  }
  for(const [x,z,r] of art.shade)oval(x,z,r,r*.863,.71);
  for(const row of w.foliage.rows){
    if(row.mesh.name!=='oak')continue;
    const a=row.matrices;
    for(let i=0;i<a.length;i+=16){
      oval(a[i+12],a[i+14],3.02,2.59,.335);
    }
  }
  const texture=new T.CanvasTexture(cv);
  w.terrainMaterial.aoMap=texture;
  w.terrainMaterial.aoMapIntensity=.93;
  art.contact=texture;
}
