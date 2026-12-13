import * as T from 'three';
import {Batch,TAU} from './shapes.js';

// Підганяємо текстуровану стрічку під конкретні трикутники рельєфу.
// Вершини полігона: світові X,Z і координати текстури U,V.
// Додаткових висот шуму та перевірок фізики для дороги не потрібно.
function cut(poly,a,b,c) {
  const clipped=[];
  let p=poly[poly.length-1];
  if(!p)return clipped;
  let d=p[0]*a+p[1]*b+c;
  for(const q of poly){
    const t=q[0]*a+q[1]*b+c;
    if((d<0)!==(t<0)){
      const r=d/(d-t);
      clipped.push([p[0]+r*(q[0]-p[0]),p[1]+r*(q[1]-p[1]),p[2]+r*(q[2]-p[2]),p[3]+r*(q[3]-p[3])]);
    }
    if(t>=0)clipped.push(q);
    p=q;d=t;
  }
  return clipped;
}

function sections(line,width) {
  let distance=0;
  let nx=0,nz=0;
  return line.map(([x,z],i)=>{
    const target=line[Math.min(i+1,line.length-1)];
    const dx=target[0]-x,dz=target[1]-z,len=Math.hypot(dx,dz);
    const ux=len?-dz/len:nx,uz=len?dx/len:nz;
    if(i===0){nx=ux;nz=uz}
    // Одна пара граничних вершин на стику, зі зрізом для крутих поворотів.
    const m=width/Math.max(.714,1+nx*ux+nz*uz);
    const xOff=(nx+ux)*m,zOff=(nz+uz)*m;
    const a=[x-xOff,z-zOff,0,distance/21.6];
    const b=[x+xOff,z+zOff,1,distance/21.6];
    distance+=len;nx=ux;nz=uz;
    return [a,b];
  });
}

export function drapeRoads(world) {
  const plane=world.terrainGeometry;
  const {width,widthSegments:n}=plane.parameters;
  const {position,normal}=plane.attributes;
  const bucket=x=>Math.max(0,Math.min(n-1,Math.floor((x/width+.5)*n)));
  const pos=[],uv=[],norm=[],idx=[];
  let pad;
  function emit(poly,ix,iz,upper) {
    if(poly.length<3)return;
    const index=iz*(n+1)+ix;
    const o=upper?index+n+2:index;
    const a=upper?index+n+1:index+1,b=upper?index+1:index+n+1;
    const x0=position.getX(o),z0=position.getZ(o);
    const dx=position.getX(a)-x0,dz=position.getZ(b)-z0;
    const base=pos.length/3;
    for(const [x,z,u,v] of poly){
      const f=(x-x0)/dx,s=(z-z0)/dz,r=1-f-s;
      pos.push(x,r*position.getY(o)+f*position.getY(a)+s*position.getY(b)+pad,z);
      for(let j=0;j<3;j++)norm.push(normal.array[3*o+j]*r+normal.array[3*a+j]*f+normal.array[3*b+j]*s);
      uv.push(u,v);
    }
    const p=poly[0];
    for(let i=2;i<poly.length;i++){
      const v=poly[i-1],w=poly[i];
      if((v[1]-p[1])*(w[0]-p[0])-(w[1]-p[1])*(v[0]-p[0])>1e-8)idx.push(base,base+i-1,base+i);
    }
  }
  function place(quad) {
    const zx=quad.map(p=>p[0]),zz=quad.map(p=>p[1]);
    const xmin=bucket(Math.min(...zx)),xmax=bucket(Math.max(...zx));
    const zmin=bucket(Math.min(...zz)),zmax=bucket(Math.max(...zz));
    for(let j=zmin;j<=zmax;j++){
      const j0=position.getZ(j*(n+1)),j1=position.getZ((j+1)*(n+1));
      const strip=cut(cut(quad,0,1,-j0),0,-1,j1);
      if(strip.length<3)continue;
      for(let i=xmin;i<=xmax;i++){
        const i0=position.getX(i),i1=position.getX(i+1);
        const tile=cut(cut(strip,1,0,-i0),-1,0,i1);
        if(tile.length<3)continue;
        // PlaneGeometry розтинає комірку від нижнього лівого кута
        // до верхнього правого. Ураховуємо округлення до Float32.
        const u=j1-j0,v=i1-i0,c=i1*u+j0*v;
        emit(cut(tile,-u,-v,c),i,j,false);
        emit(cut(tile,u,v,-c),i,j,true);
      }
    }
  }
  for(const [i,line] of world.roads.entries()){
    pad=.024+i*.0022;
    const stops=sections(line,2.7);
    for(let k=1;k<line.length;k++){
      const [a,b]=stops[k-1],[d,c]=stops[k];
      place([a,b,c,d]);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);
  return geo;
}

// Опора стоїть за краєм проїзду й залишає вільними підходи до дверей.
// Вибір детермінований, не змінює послідовність предметів або ворогів.
export function streetLights(w) {
  const anchors=[];
  const excluded=[...w.map.houses,...Object.values(w.map.sites),...(w.map.lanternRoute||[]),
    ...(w.map.spouts||[]),...(w.map.canisters||[]),...(w.map.rugs||[]),
    ...Object.values(w.map.landmarkParams||{}).filter(q=>q&&Number.isFinite(q.x))];
  for(const [x,z,u,v] of w.roadSegs){
    const len=Math.hypot(u-x,v-z);
    if(len<18)continue;
    for(const sign of [-1,1]){
      const t=sign===-1?.34:.69;
      const a=x+t*(u-x)-sign*3.958*(v-z)/len;
      const b=z+t*(v-z)+sign*3.958*(u-x)/len;
      if(w.roadDist(a,b)<3.454||w.bridgeAt(a,b,3)||w.inWater(a,b))continue;
      if(Math.hypot(a,b)>w.map.bound-8||Math.hypot(a-w.map.spawn.x,b-w.map.spawn.z)<31)continue;
      if(anchors.some(([ax,az])=>Math.hypot(ax-a,az-b)<18.3))continue;
      if(excluded.some(q=>Math.hypot(q.x-a,q.z-b)<Math.max(6.7,Math.min(22,q.r||8))))continue;
      if(w.colliders.some(o=>(o.x-a)**2+(o.z-b)**2<(o.r+1.228)**2))continue;
      anchors.push([a,b]);
      if(anchors.length>=9)return anchors;
    }
  }
  return anchors;
}

// Грановані ліхтарі караванної дороги. Скло й керування добою
// спільне для всіх країн, підставка та ажурний каркас є окремою сіткою.
export function desertLanterns(w,points){
  const b=new Batch(),blue=0x14395b,gold=0xf2ad32,green=0x149886;
  b.drum(0,.271,0,.238,.327,.946,blue,8);
  b.drum(0,1.892,0,.083,.162,2.511,green,8);
  for(const [r,h] of [[.321,.192],[.278,.596],[.244,.782],[.166,1.261],[.165,2.707],[.207,2.902]])
    b.drum(0,h,0,r,r,.083,gold,8);
  b.drum(0,3.081,0,.351,.156,.284,blue,6);
  b.drum(0,3.211,0,.399,.362,.074,gold,6);
  for(let i=0;i<6;i++)b.at(0,0,0,i*TAU/6,()=>{
    b.beam([0,3.24,.311],[0,3.746,.251],.044,.049,blue);
    b.block(0,.399,.276,.106,.157,.056,gold,[0,0,.785]);
  });
  b.drum(0,3.756,0,.379,.326,.081,gold,6);
  b.drum(0,3.938,0,.1,.422,.283,blue,6);
  b.drum(0,4.163,0,.024,.122,.332,gold,6);
  const post=new T.InstancedMesh(b.mesh(w.art.surface,'fanous').geometry,w.art.surface,points.length);
  const at=new T.Matrix4();
  for(const [i,[x,z]] of points.entries())post.setMatrixAt(i,at.makeTranslation(x,w.groundH(x,z),z));
  post.name='fanous';
  post.castShadow=post.receiveShadow=true;
  w.scene.add(post);
}
