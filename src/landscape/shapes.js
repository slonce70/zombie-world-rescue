// Архітектурні деталі складаються відразу у спільні буфери. Вихідні
// примітиви не входять у сцену, не потребують обходу або оновлення матриць.
import * as T from 'three';

export const PI = Math.PI, TAU = 2*PI;
export const pair = [-1, 1];
const unit = new Map();
function source(key, build) {
  if (!unit.has(key)) unit.set(key,build());
  return unit.get(key);
}
const box = new T.BoxGeometry();
const axis = new T.Vector3(0,1,0);
const euler = new T.Euler();
const color = new T.Color(), pos = new T.Vector3(), normal = new T.Vector3();
const matrix = new T.Matrix4(), normalMatrix = new T.Matrix3(), rot = new T.Quaternion();
const scale = new T.Vector3();
function rotation(angle) {
  if (typeof angle === 'number') return rot.setFromAxisAngle(axis,angle);
  if (angle.isQuaternion) return angle;
  return rot.setFromEuler(euler.set(angle[0],angle[1],angle[2],'YXZ'));
}

export class Batch {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.i = [];
    this.basis = new T.Matrix4();
  }

  at(x,y,z,angle,fn) {
    const saved = this.basis;
    this.basis = new T.Matrix4().compose(pos.set(x,y,z),rotation(angle),scale.setScalar(1)).premultiply(saved);
    fn(this);
    this.basis = saved;
  }

  add(geo,x,y,z,w,h,d,paint,angle=0) {
    const base=this.p.length/3, a=geo.attributes.position, b=geo.attributes.normal;
    matrix.compose(pos.set(x,y,z),rotation(angle),scale.set(w,h,d)).premultiply(this.basis);
    normalMatrix.getNormalMatrix(matrix);
    color.setHex(paint);
    // Під карнизом і біля цоколя світла менше. Зберігаємо це у вершинах,
    // тоді близький план не вимагає SSAO чи ще одного проходу сцени.
    for(let i=0;i<a.count;++i){
      pos.fromBufferAttribute(a,i).applyMatrix4(matrix);
      normal.fromBufferAttribute(b,i).applyNormalMatrix(normalMatrix);
      const grad=.91+.16*Math.max(-.6,Math.min(.6,a.getY(i)));
      this.p.push(pos.x,pos.y,pos.z);
      this.n.push(normal.x,normal.y,normal.z);
      this.c.push(color.r*grad,color.g*grad,color.b*grad);
    }
    const idx=geo.index?.array;
    if(idx)for(let i=0;i<idx.length;i++)this.i.push(base+idx[i]);
    else for(let i=0;i<a.count;i++)this.i.push(base+i);
  }

  block(x,y,z,w,h,d,paint,angle=0) {
    this.add(box,x,y,z,w,h,d,paint,angle);
  }

  drum(x,y,z,top,bottom,h,paint,n=12,angle=0) {
    const r=Math.max(top,bottom);
    if(!(r>0))return;
    const a=Math.round(1000*top/r), b=Math.round(1000*bottom/r);
    const geo=source('c'+n+':'+a+':'+b,()=>new T.CylinderGeometry(a/1000,b/1000,1,n));
    this.add(geo,x,y,z,r,h,r,paint,angle);
  }

  oval(x,y,z,w,h,d,paint,n=8,angle=0) {
    const geo=source('s'+n,()=>new T.SphereGeometry(1,n,Math.max(3,Math.floor(n*.58))));
    this.add(geo,x,y,z,w,h,d,paint,angle);
  }

  ring(x,y,z,r,tube,paint,angle=0,n=16,sides=5) {
    const ratio=Math.max(1,Math.round(1000*tube/r));
    const geo=source('t'+n+':'+ratio+':'+sides,()=>new T.TorusGeometry(1,ratio/1000,sides,n));
    this.add(geo,x,y,z,r,r,r,paint,angle);
  }

  beam(a,b,w,d,paint,round=0) {
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const len=Math.sqrt(dx*dx+dy*dy+dz*dz);
    if(len<1e-5)return;
    const orientation=rot.setFromUnitVectors(axis,normal.set(dx/len,dy/len,dz/len));
    const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,z=(a[2]+b[2])/2;
    if(round)this.drum(x,y,z,w/2,d/2,len,paint,round,orientation);
    else this.block(x,y,z,w,len,d,paint,orientation);
  }

  // Кожна грань має власну нормаль. На даху зберігаємо шви окремих
  // схилів, в арці — окремих клинчастих каменів.
  face(points,paint,shade=1) {
    const start=this.p.length/3;
    const a=points[0],b=points[1],c=points[2];
    pos.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    normal.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]).crossVectors(pos,normal);
    if(normal.lengthSq()<1e-14)return;
    normal.transformDirection(this.basis);
    color.setHex(paint).multiplyScalar(shade);
    for(const v of points){
      pos.fromArray(v).applyMatrix4(this.basis);
      this.p.push(pos.x,pos.y,pos.z);
      this.n.push(normal.x,normal.y,normal.z);
      this.c.push(color.r,color.g,color.b);
    }
    this.i.push(start,start+1,start+2);
    if(points.length===4)this.i.push(start,start+2,start+3);
  }

  // Опуклий контур у локальній площині XY. Товщина вздовж Z.
  panel(outline,z,depth,paint) {
    const cross=outline.reduce((s,[x,y],i)=>{
      const next=outline[(i+1)%outline.length];
      return s+x*next[1]-y*next[0];
    },0);
    const p=cross<0?[...outline].reverse():outline;
    const face=p.map(([x,y])=>[x,y,z+depth*.5]);
    const back=p.map(([x,y])=>[x,y,z-depth*.5]);
    for(let i=1;i<face.length-1;i++){
      this.face([face[0],face[i],face[i+1]],paint);
      this.face([back[0],back[i+1],back[i]],paint,.94);
    }
    for(let i=0;i<face.length;i++){
      const j=(i+1)%face.length;
      this.face([back[i],back[j],face[j],face[i]],paint,.83);
    }
  }

  arch(x,y,z,r,thickness,d,paint,n=13,rise=1) {
    for(let i=0;i<n;++i){
      const a=i*PI/n,b=(i+1)*PI/n;
      const stone=i===Math.floor(n/2);
      const outer=r+thickness*(stone?1.19:1);
      const inner=stone?r-thickness*.13:r;
      const at=(t,k)=>[x+Math.cos(t)*k,y+Math.sin(t)*k*rise];
      const tone=Array.isArray(paint)?paint[i%paint.length]:paint;
      this.panel([at(a,inner),at(a,outer),at(b,outer),at(b,inner)],z,d+(stone?.075:0),tone);
    }
  }

  mesh(material,name,shadow=true) {
    if(!this.i.length)return null;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    // На кожен будинок припадає кілька буферів. TypedArray.from з
    // callback повторно обходив сотні тисяч чисел через ітератор.
    const normals=new Int16Array(this.n.length),colors=new Uint16Array(this.c.length);
    for(let i=0;i<normals.length;i++){
      normals[i]=Math.round(Math.max(-1,Math.min(1,this.n[i]))*32767);
      colors[i]=Math.round(Math.min(1,this.c[i])*65535);
    }
    g.setAttribute('normal',new T.BufferAttribute(normals,3,true));
    g.setAttribute('color',new T.BufferAttribute(colors,3,true));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    const mesh=new T.Mesh(g,material);
    mesh.name=name;
    mesh.castShadow=shadow;
    mesh.receiveShadow=shadow;
    return mesh;
  }
}

// Чотирисхилий дах з опуклим карнизом. Підняті кінці й вигнуті ребра
// видно навіть у силуеті. Нульовий підйом дає дах без загину.
export function roof(batch,x,y,z,w,d,height,top,paint,trim,lift=0) {
  const count=lift?6:1;
  const point=(side,t,k)=>{
    const u=(2*t-1);
    const extent=.5-(.5-.5*top)*k;
    const a=w*extent,b=d*extent;
    const h=y+height*k+lift*(1-k)*u**4;
    return [[x+a*u,h,z+b],[x+a,h,z-b*u],[x-a*u,h,z-b],[x-a,h,z+b*u]][side];
  };
  for(let side=0;side<4;side++){
    for(let i=0;i<count;i++){
      const a=point(side,i/count,0),b=point(side,(i+1)/count,0);
      const c=point(side,(i+1)/count,1),e=point(side,i/count,1);
      const low=v=>[v[0],v[1]-.14,v[2]];
      batch.face([a,b,c,e],paint,i%2?.925:1);
      batch.face([low(a),low(b),b,a],trim);
      batch.face([low(a),low(e),low(c),low(b)],paint,.45);
      if(!i)batch.beam(a,e,.116,.15,trim,6);
    }
  }
  batch.block(x,y+height-.042,z,w*top,.12,d*top,trim);
}

// Дах із гребенем уздовж осі X. Накриття та крокви мають однаковий ухил.
export function gable(b,x,y,z,w,d,h,paint,edge,front) {
  const slope=Math.atan2(h,d/2);
  for(const s of pair){
    b.block(x,y+h/2,z+s*d/4,w,.19,Math.hypot(d/2,h),paint,[s*slope,0,0]);
    b.block(x,y-.04,z+s*d/2,w+.11,.21,.18,edge);
  }
  b.block(x,y+h+.056,z,w+.14,.21,.24,edge);
  if(front)for(const s of pair)b.at(x+s*(w/2-.45),y,z,s*PI/2,g=>{
    g.panel([[-d/2+.24,0],[d/2-.24,0],[0,h-.05]],0,.14,front);
  });
}

// Світло вікон і металеві поперечки належать різним шарам.
export function windowFrame(b,lights,x,y,z,w,h,frame,glass,arch=false) {
  b.block(x,y,z,w+.19,h+.14,.105,frame);
  lights.block(x,y,z+.065,w,h,.058,glass);
  b.block(x,y,z+.119,.068,h+.08,.075,frame);
  b.block(x,y+.08*h,z+.119,w+.095,.066,.075,frame);
  b.block(x,y-h/2-.06,z+.075,w+.32,.105,.25,frame);
  if(arch){
    const cy=y+h/2;
    b.arch(x,cy,z+.033,w*.5,.135,.152,frame,7,.82);
    for(let i=0;i<7;i++){
      const a=i*PI/7, e=(i+1)*PI/7;
      lights.face([[x,cy,z+.093],[x+Math.cos(a)*w*.501,cy+Math.sin(a)*w*.413,z+.093],
        [x+Math.cos(e)*w*.501,cy+Math.sin(e)*w*.413,z+.093]],glass);
    }
  }
}
