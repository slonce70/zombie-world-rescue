import * as T from 'three';
import { loadRigSet } from '../cast.js';

// Довжина кроку та швидкість утечі залежать від тварини.
// Спільні форми потрібні лише для класичного режиму і без мережі.
export const habits={
  chickens: {pace:12.4,walk:1.2,flee:4.6,r:.25,base:'chickens'},
  hares: {pace:10.17,walk:1.33,flee:5.7,r:.25,base:'hares'},
  squirrels: {pace:13.12,walk:1.455,flee:5.94,r:.224,base:'hares'},
  dogs: {pace:8.8,walk:1.521,flee:5.731,r:.32,base:'cats'},
  lynxes: {pace:7.96,walk:1.392,flee:6.173,r:.41,base:'cats'},
  gulls: {pace:11.2,walk:1.248,flee:4.481,r:.25,base:'chickens'},
  tortoises: {pace:12.34,walk:.392,flee:.873,r:.334,base:'hares'},
  cats: {pace:10.17,walk:1.328,flee:4.941,r:.26,base:'cats'},
  reindeer: {pace:5.6,walk:1.37,flee:5.32,r:.602,base:'hares'},
  camels: {pace:4.7,walk:1.2,flee:3.72,r:.63,base:'camels'},
  foxes: {pace:8.3,walk:1.436,flee:6.27,r:.31,base:'cats'},
  pandas: {pace:5.93,walk:.827,flee:2.683,r:.445,base:'hares'},
};
const core=['body','neck','head','tail','backL','backR','backAnkleL','backAnkleR'];

export async function prepareFauna(name) {
  if(!Object.hasOwn(habits,name))return null;
  const abort=new AbortController();
  const timer=setTimeout(()=>abort.abort(),3800);
  try{
    const required=name==='gulls'?core.concat(['wingL','wingR']):name==='chickens'?core:core.concat(['frontL','frontR','frontAnkleL','frontAnkleR']);
    const rig=await loadRigSet('fauna',name,[0,1],required,abort.signal);
    rig.skinned.material.userData.shared=true;
    const soles=rig.lods.map(geo=>pawSamples(rig,geo));
    return {...rig,kind:name,soles};
  }catch(e){
    abort.abort();
    console.warn('Резервна фауна',name,e.message);
    return null;
  }finally{clearTimeout(timer)}
}

// Відбираємо лише підошви в локальних координатах відповідної кістки.
// Обробляти решту сітки для контакту з землею надто дорого.
function pawSamples(rig,geo) {
  const {position,skinWeight,skinIndex}=geo.attributes;
  const byBone=new Map();
  const v=new T.Vector3();
  for(let i=0;i<position.count;i++){
    const idx=skinIndex.getX(i);
    if(!rig.skeleton.bones[idx].name.includes('Ankle')||skinWeight.getX(i)<.999)continue;
    v.fromBufferAttribute(position,i).applyMatrix4(rig.skinned.bindMatrix);
    if(v.y>.112)continue;
    if(!byBone.has(idx))byBone.set(idx,[]);
    const point=v.clone().applyMatrix4(rig.skeleton.boneInverses[idx]);
    byBone.get(idx).push(point);
  }
  return [...byBone.entries()];
}

export function releaseFauna(source) {
  if(!source)return;
  for(const geo of source.lods)geo.dispose();
  source.skinned.material.dispose();
  source.skeleton.dispose();
}

// Положення окремих суглобів належать тварині. Два набори вершин й
// один матеріал спільні для всіх тварин цього рівня.
export function makeFauna(source,i) {
  const body=source.group.clone(true);
  const animal=body.getObjectByProperty('isSkinnedMesh',true);
  const joints={};
  body.traverse(n=>{if(n.isBone)joints[n.name]={bone:n,rest:n.quaternion.clone()}});
  const bones=source.skeleton.bones.map(b=>joints[b.name].bone);
  animal.bind(new T.Skeleton(bones,source.skeleton.boneInverses),source.skinned.bindMatrix);
  const camel=source.kind==='camels'||source.kind==='reindeer';
  animal.boundingSphere=new T.Sphere(new T.Vector3(0,camel?1.125:.39,0),camel?2.36:1.337);
  animal.castShadow=true;
  const scale=[1,.937,1.083,.877,1.025,.965][i%6];
  body.scale.setScalar(scale);
  const group=new T.Group();
  group.add(body);
  group.name='fauna/'+source.kind+'-'+i;
  return {source,group,joints,animal,scale,phase:i*2.351,age:0,speed:0,lod:-1};
}

const rotation=new T.Quaternion(),rx=new T.Vector3(1,0,0),ry=new T.Vector3(0,1,0);
function bend(joint,angle,axis=rx){
  joint.bone.quaternion.copy(joint.rest).multiply(rotation.setFromAxisAngle(axis,angle));
}

const foot=new T.Vector3();
function support(rig,world) {
  let gap=-Infinity;
  const g=rig.group;
  g.updateMatrixWorld(true);
  for(const [idx,points] of rig.source.soles[rig.lod]){
    const matrix=rig.animal.skeleton.bones[idx].matrixWorld;
    let low=Infinity,x=0,z=0;
    for(const point of points){
      foot.copy(point).applyMatrix4(matrix);
      if(foot.y<low){low=foot.y;x=foot.x;z=foot.z}
    }
    const floor=world?world.walkH(x,z):g.position.y;
    gap=Math.max(gap,floor-low);
  }
  return Number.isFinite(gap)?T.MathUtils.clamp(gap,-.149,.229):0;
}
export function animalMotion(rig,dt,speed,eye,world=null) {
  const {source,group,joints,animal}=rig;
  const k=source.kind,camel=k==='camels',deer=k==='reindeer',hen=k==='chickens'||k==='gulls';
  const hare=k==='hares'||k==='squirrels',slow=k==='tortoises';
  rig.age+=dt;
  const d2=eye?(eye.x-group.position.x)**2+(eye.z-group.position.z)**2:0;
  const far=(camel||deer?31:14)+(rig.lod===1?-2:2);
  const lod=Number(d2>far*far);
  if(lod!==rig.lod){
    animal.geometry=source.lods[lod];
    animal.castShadow=lod===0;
    rig.lod=lod;
  }
  rig.speed+=(speed-rig.speed)*Math.min(1,12*dt);
  const strength=Math.min(1,rig.speed*.83);
  rig.phase+=dt*habits[k].pace*Math.min(2,rig.speed);
  const a=rig.phase,beat=Math.sin(a);
  const bob=Math.max(0,beat)*(k==='squirrels'?.078:.166);
  group.children[0].position.y=0;
  if(lod&&d2>10000)return;
  for(const side of ['L','R']){
    const s=side==='L'?1:-1;
    const back=hare?beat:beat*s;
    const lift=hare?Math.max(0,beat):Math.max(0,Math.cos(a)*s);
    bend(joints['back'+side],back*strength*(camel||deer?.259:hen?.671:slow?.285:.485));
    bend(joints['backAnkle'+side],(camel||deer?-.319:-.664)*lift*strength);
    if(k==='gulls'){
      const spread= Math.min(1,rig.speed*.31);
      bend(joints['wing'+side],s*spread*(.756+Math.sin(a*1.347)*.275),ry);
    }
    if(!hen){
      const offset=camel?Math.sin(a+.626)*s:hare?Math.sin(a+.591):-back;
      bend(joints['front'+side],offset*strength*(camel||deer?.294:slow?.281:.452));
      bend(joints['frontAnkle'+side],Math.max(0,Math.cos(a+(camel?.626:Math.PI))*s)*strength*.615);
    }
  }
  const flap=Math.sin(rig.age*2.21+a*.19);
  bend(joints.tail,(k==='cats'||k==='foxes'?.512:k==='dogs'?.753:.218)*flap,ry);
  bend(joints.neck,hen?strength*beat*.176-(1-strength)*.19:.061*flap);
  bend(joints.head,Math.sin(rig.age*1.717+a*.41)*.129);
  const contact=support(rig,world);
  group.children[0].position.y=contact+(hare?rig.scale*bob*strength:0);
}

export function safeHome(world,x,z,kind) {
  const radius=(habits[kind]?.r||.25)+.14;
  for(let i=0;i<64;i++){
    const step=i*.586,angle=i*2.397;
    const px=x+step*Math.sin(angle),pz=z+step*Math.cos(angle);
    const hit=world.collide(px,pz,radius);
    if(Math.hypot(hit.x-px,hit.z-pz)>.016||world.inWater(px,pz))continue;
    if(world.map?.houses?.some(h=>Math.hypot(px-h.x,pz-h.z)<5.2))continue;
    if(world.floorAt(px,pz,Infinity)>world.groundH(px,pz)+.61)continue;
    if(world.jumpPads?.some(p=>Math.hypot(p.x-px,p.z-pz)<1.9))continue;
    return {x:px,z:pz};
  }
  return {...world.layout.SPAWN};
}
