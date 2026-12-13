import * as T from 'three';
import { pair, PI } from './shapes.js';
import { RNG, smoothstep, lerp } from '../utils.js';

export function crossings(map, rivers) {
  return (map.bridges||[]).map(b=>{
    const river=rivers[b.river||0];
    const ry=b.ry||0;
    return {...b,w:Math.max(b.w,5.7),ry,c:Math.cos(ry),s:Math.sin(ry),
      top:river.level+b.rise,water:river.level};
  });
}

export function bridgeAt(bridges,x,z,pad=0) {
  for(const b of bridges){
    const dx=x-b.x,dz=z-b.z;
    if(Math.abs(b.c*dx-b.s*dz)<=b.w*.5+pad && Math.abs(b.s*dx+b.c*dz)<=b.d*.5+pad)return b;
  }
  return null;
}

// На підході до моста поверхня сходиться з краєм настилу, але під самим
// мостом лишається справжнє русло. Дно і колізія настилу незалежні.
export function bankHeight(bridges,x,z,h) {
  for(const b of bridges){
    const dx=x-b.x,dz=z-b.z, u=Math.abs(dx*b.c-dz*b.s);
    if(u>b.w*.5+5)continue;
    const t=Math.abs(dx*b.s+dz*b.c)-b.d*.5;
    if(t>12)continue;
    // Крутий берег не повинен прорізати дошки. Не піднімаємо дно
    // і не прив’язуємо висоту води до висоти мосту.
    if(t<0)h=lerp(h,Math.min(h,b.top-.24),smoothstep(b.w*.5+3,b.w*.5,u));
    const k=smoothstep(-4,-1,t)*smoothstep(11,1,t)*smoothstep(b.w*.5+5,b.w*.5,u);
    h=lerp(h,b.top-.095,k);
  }
  return h;
}

export function buildBridges(w) {
  const {art}=w;
  const stone=['DEU','ITA','FRA','CHN'].includes(art.id);
  const eastern=['JPN','CHN'].includes(art.id);
  const timber=eastern?0xb6241e:stone?0x605467:0x714833;
  const planks=stone?[0xd9c298,0xf6d8b7,0xc9b18f]:[0xc58451,0xd99054,0xa96436];
  for(const [index,b] of w.bridges.entries()){
    const width=b.w,depth=b.d;
    w.floors.push({...b,bridge:true});
    art.site('bridge-'+index,b,(s,p)=>{
      const {shell:o,detail:q,lamps:l}=s;
      o.block(0,-.32,0,width,.4,depth,stone?0x948574:0x573a30);
      const n=Math.ceil(depth/(stone?1.14:.55));
      for(let i=0;i<n;++i){
        o.block(0,-.073,-depth/2+(i+.5)*depth/n,width+.06,.146,depth/n-.015,planks[i%3]);
      }
      const spans=Math.max(2,Math.round(depth/6));
      for(const side of pair) {
        const x=side*(width/2-.23);
        o.block(x,.856,0,.19,.19,depth+.2,timber);
        o.block(x,.34,0,.102,.136,depth,timber);
        o.block(x,-.29,0,.62,.491,depth+.04,timber);
        o.block(x,.971,0,.19,.047,depth+.25,p.trim);
        for(let i=0;i<=spans;i++){
          const z=depth*(i/spans-.5);
          const base=Math.min(-.61,b.water-b.top-1.6);
          o.block(x,.54,z,.244,1.08,.245,timber);
          o.block(x,base/2,z,stone?.77:.36,-base,.623,timber);
          q.block(x,1.1,z,.367,.115,.363,p.trim);
          if(i===0||i===spans){
            o.block(x,1.441,z,.19,1.17,.19,timber);
            o.block(x,2.079,z,.64,.121,.64,timber);
            l.block(x,2.374,z,.431,.531,.43,p.window);
            o.drum(x,2.819,z,0,.58,.378,timber,4,PI/4);
            s.glow(x,2.379,z);
            for(const sign of pair)q.block(x+sign*.214,2.373,z+side*.214,.048,.563,.048,timber);
          }
          if(i===spans)continue;
          const len=depth/spans, step=z+len;
          if(stone){
            q.at(x,-.5-len*.24,z+len/2,PI/2,g=>g.arch(0,0,0,len*.427,.29,.689,planks,11,.54));
          } else {
            q.beam([x,-1.85,z],[x,-.35,z+len*.34],.21,.18,timber);
            q.beam([x,-1.85,step],[x,-.35,step-len*.34],.21,.18,timber);
          }
          for(let j=1;j<=6;j++){
            const dz=z+j*len/7;
            q.block(x,.531,dz,.085,.74,.074,timber);
            if(j%2)q.block(x,.56,dz,.114,.21,.113,p.trim);
          }
        }
        w._addWallColliders(b.x,b.z,b.ry,x,-depth/2,x,depth/2,b.top+.99);
      }
    },{yaw:b.ry,y:b.top,range:216});
  }
}

// У спільній точці сусідніх відрізків обидві смуги спираються на
// ту саму пару вершин. Без щілин ззовні повороту й подвійної води зсередини.
export function riverStrip(rv,half) {
  const positions=[],uv=[],colors=[],indices=[];
  let distance=0;
  let previous=null;
  for(let i=0;i<rv.pts.length;i++){
    const [x,z]=rv.pts[i];
    const a=rv.pts[Math.max(0,i-1)], b=rv.pts[Math.min(i+1,rv.pts.length-1)];
    const incoming=Math.hypot(x-a[0],z-a[1]),outgoing=Math.hypot(b[0]-x,b[1]-z);
    const nx=(incoming?(a[1]-z)/incoming:0)+(outgoing?(z-b[1])/outgoing:0);
    const nz=(incoming?(x-a[0])/incoming:0)+(outgoing?(b[0]-x)/outgoing:0);
    const inv=half/(Math.hypot(nx,nz)||1);
    const sample={x,z,u:nx*inv,v:nz*inv};
    const steps=i?Math.max(1,Math.ceil(incoming/5)):0;
    for(let k=i?1:0;k<=steps;k++){
      const t=steps?k/steps:0;
      const p=previous||sample;
      const start=positions.length/3;
      for(const side of [-1,-.82,0,.82,1]){
        positions.push(lerp(p.x,x,t)+side*lerp(p.u,sample.u,t),rv.level,lerp(p.z,z,t)+side*lerp(p.v,sample.v,t));
        uv.push((side+1)*half/8,(distance+incoming*t)/8);
        const edge=Math.abs(side)**4;
        colors.push(.63+.37*edge,.79+.21*edge,.97);
      }
      if(start)for(let s=0;s<4;s++){
        const j=start+s;
        indices.push(j-5,j-4,j,j,j-4,j+1);
      }
    }
    previous=sample;
    distance+=incoming;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

export function ripples() {
  const rng=new RNG(991);
  const cv=document.createElement('canvas');
  cv.width=cv.height=256;
  const c=cv.getContext('2d');
  c.fillStyle='#d9fee5';c.fillRect(0,0,256,256);
  for(let i=0;i<111;++i){
    const x=rng.range(0,256),z=rng.range(3,251),r=rng.range(2,22);
    c.fillStyle=rng.pick(['#31849376','#5a95b045','#ffffffee']);
    for(const offset of [-256,0,256]){
      c.beginPath();c.ellipse(x+offset,z,r,rng.range(.4,1.59),-.088,0,2*PI);c.fill();
    }
  }
  const tex=new T.CanvasTexture(cv);
  tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  return tex;
}
