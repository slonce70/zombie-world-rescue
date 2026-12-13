// Логіка підбору, магніт і мережа зберігають позицію та id кожного
// предмета. У сцені оновлюються лише щільно заповнені буфери матриць.
import * as T from 'three';
import { Batch, PI, TAU, pair } from './shapes.js';

const honey=0xe08c34, pastry=0xffc674, toast=0x9e4923, sugar=0xfff0d7;
const powers={speed:0x4fd8ff,rage:0xff5d73,bubble:0xffd23f,magnet:0xb086f2};
export const pickupValues={medkit:25,ammo:30,food:15,armor:40,speed:1,rage:1,bubble:1,magnet:1};

function dumpling(b,pleats) {
  b.oval(0,0,0,.259,.166,.134,sugar,10);
  for(let i=0;i<pleats;i++){
    const a=PI*(i+.33)/pleats;
    b.oval(.241*Math.cos(a),.154*Math.sin(a),0,.05,.077,.037,0xffd797,6,[0,0,a-PI/2]);
  }
}

function delicacy(b,country) {
  switch(country){
    case 'UKR':dumpling(b,7);break;
    case 'POL':
      b.ring(0,0,0,.151,.093,honey,[PI/2,0,0]);
      b.ring(0,.068,0,.151,.067,0xf684a6,[PI/2,0,0]);
      for(let i=0;i<9;i++)b.block(.151*Math.cos(i*.698),.131,.151*Math.sin(i*.698),.061,.026,.026,i%2?sugar:0xf7a94c,i);
      break;
    case 'DEU':
      for(const sign of pair){
        b.ring(.112*sign,0,0,.126,.045,0xca5c21,[0,0,.166],12);
        b.beam([.217*sign,-.077,0],[-.103*sign,.122,-.031],.076,.097,toast,6);
      }
      for(let j=-2;j<3;j++)b.oval(j*.102,-.118,.036,.027,.02,.026,sugar,5);
      break;
    case 'ESP':
      for(let i=-1;i<=1;i++){
        b.drum(.134*i,-.039*i,0,.062,.064,.446,pastry,7,[0,0,-.232]);
        b.drum(.134*i+.042,.156-.039*i,0,.069,.069,.093,toast,7,[0,0,-.232]);
      }
      break;
    case 'PRT':
      b.drum(0,-.052,0,.241,.179,.168,honey,12);
      b.oval(0,.036,0,.217,.063,.217,0xffdb64,9);
      b.ring(0,.054,0,.218,.048,pastry,[PI/2,0,0],12);
      for(const sign of pair)b.oval(sign*.073,.096,sign*.066,.048,.009,.039,0xad4826,6);
      break;
    case 'ITA':
      b.at(0,0,0,[-1.137,0,0],p=>{
        p.panel([[-.224,-.215],[.225,-.215],[0,.268]],0,.056,0xffb025);
        p.drum(0,-.191,0,.067,.067,.47,honey,8,[0,0,PI/2]);
        for(let i=0;i<3;i++)p.drum(i?(i-1.5)*.177:0,i?-.071:.064,.038,.057,.057,.018,0xec4529,8,[PI/2,0,0]);
      });
      break;
    case 'TUR':
      for(let i=0;i<3;i++){
        b.block((i-1)*.142,i===1?.101:-.061,0,.219,.183,.217,[0xed5c81,0xf4c986,0x6bb78d][i],.243*i);
        b.block((i-1)*.142,i===1?.198:.039,0,.213,.023,.213,sugar,.243*i);
      }
      break;
    case 'SWE':
      b.drum(0,0,0,.242,.212,.158,honey,12);
      for(let i=0;i<22;i++){
        const point=k=>[Math.cos(k*.565)*k*.01,.097,Math.sin(k*.565)*k*.01];
        b.beam(point(i),point(i+1),.061,.063,i<10?toast:pastry,6);
      }
      break;
    case 'EGY':
      b.drum(0,-.08,0,.282,.242,.069,0x18a5ae,12);
      for(let i=0;i<4;i++)b.oval(Math.sin(i*1.571)*.127,.024,Math.cos(i*1.571)*.136,.081,.087,.134,i%2?toast:0x672e1a,7,i*.648);
      break;
    case 'JPN':
      b.panel([[-.211,-.186],[.212,-.186],[.247,-.115],[.039,.245],[-.041,.245],[-.247,-.115]],0,.244,sugar);
      b.block(0,-.083,0,.197,.212,.256,0x1d3e2e);
      break;
    case 'CHN':
      b.oval(0,0,0,.231,.177,.231,sugar,9);
      for(let i=0;i<7;i++)b.oval(.077*Math.sin(i*TAU/7),.153,.077*Math.cos(i*TAU/7),.061,.074,.099,pastry,6,i*TAU/7);
      break;
    default:
      for(let i=-3;i<=3;i++)b.oval(.086*i,.098-.026*i*i,0,.097,.128-.021*Math.abs(i),.145-.014*Math.abs(i),i%2?honey:pastry,7,[0,0,-.331*i]);
  }
}

function model(kind,country) {
  const b=new Batch();
  if(kind==='food')delicacy(b,country);
  if(kind==='medkit'){
    b.block(0,0,0,.47,.316,.27,0xfffaf0);
    b.block(0,.205,0,.189,.061,.092,0x326875);
    b.block(0,.012,0,.103,.261,.29,0xed2723);
    b.block(0,.011,0,.28,.093,.302,0xed2723);
    for(const sign of pair)b.block(sign*.216,-.13,0,.051,.081,.281,0x678881);
  }
  if(kind==='ammo'){
    b.block(0,0,0,.357,.248,.251,0x5e7050);
    b.block(0,.121,0,.371,.058,.263,0xffd23f);
    for(const sign of pair)b.block(sign*.127,0,0,.029,.272,.262,0x384446);
  }
  if(kind==='armor'){
    b.panel([[-.221,.257],[.213,.257],[.211,-.123],[0,-.279],[-.216,-.123]],0,.121,0x294975);
    b.block(0,.063,0,.443,.106,.133,0x60b5e3);
    b.block(0,.06,0,.159,.161,.143,0x97e9f4,[0,0,PI/4]);
  }
  return b.mesh(new T.MeshLambertMaterial({vertexColors:true}),kind,false);
}

function instanced(group,key,cap,geometry,material) {
  const mesh=new T.InstancedMesh(geometry,material,cap);
  mesh.name='pickup/'+key;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.count=0;
  // Форми малі, а положення оновлюються щокадру. Відсікаємо окремі
  // предмети дальністю туману, не перераховуємо загальну сферу.
  mesh.frustumCulled=false;
  group.add(mesh);
  return mesh;
}
function slot(group,key,cap,geo,mat,colors=false) {
  const mesh=instanced(group,key,cap,geo,mat);
  if(colors){
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(cap*3),3);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  }
  return mesh;
}

export class PickupDisplay {
  constructor(effects) {
    this.effects=effects;
    this.rows=new Map();
    this.colors=Object.fromEntries(Object.entries(powers).map(([k,v])=>[k,new T.Color(v)]));
    this.group=new T.Group();
    this.group.name='pickups';
    this.temp=new T.Matrix4();
    this.tilt=new T.Matrix4().makeRotationX(PI/2);
    effects.scene.add(this.group);
  }

  create(key) {
    const e=this.effects,cap=key==='coin'?64:16;
    const add=(g,m)=>slot(this.group,key,cap,g,m,key==='powers');
    let meshes;
    if(key==='coin')meshes=[add(e.coinGeo,e.coinMat)];
    else if(key==='powers')meshes=[
      add(new T.SphereGeometry(.26,10,7),new T.MeshBasicMaterial()),
      add(new T.TorusGeometry(.38,.035,5,16),
        new T.MeshBasicMaterial({transparent:true,opacity:.75,blending:T.AdditiveBlending,depthWrite:false})),
    ];
    else {
      const o=model(key,e.world.map?.art);
      meshes=[add(o.geometry,o.material)];
    }
    const row={key,cap,meshes};
    this.rows.set(key,row);
    return row;
  }

  grow(row) {
    row.cap*=2;
    row.meshes=row.meshes.map(prev=>{
      const next=slot(this.group,row.key,row.cap,prev.geometry,prev.material,!!prev.instanceColor);
      next.instanceMatrix.array.set(prev.instanceMatrix.array);
      if(prev.instanceColor)next.instanceColor.array.set(prev.instanceColor.array);
      next.count=prev.count;
      this.group.remove(prev);
      prev.dispose();
      return next;
    });
  }

  write(c) {
    const color=this.colors[c.type];
    const key=color?'powers':c.type;
    const row=this.rows.get(key)||this.create(key);
    if(row.meshes[0].count===row.cap)this.grow(row);
    c.mesh.updateMatrix();
    for(let i=0;i<row.meshes.length;i++){
      const target=row.meshes[i];
      if(color)target.setColorAt(target.count,color);
      target.setMatrixAt(target.count++,i?this.temp.multiplyMatrices(c.mesh.matrix,this.tilt):c.mesh.matrix);
    }
  }

  update(items,pos) {
    for(const row of this.rows.values())for(const mesh of row.meshes)mesh.count=0;
    const far=(this.effects.scene.fog?.far||Infinity)**2;
    for(const c of items){
      if(!c.pooled||!c.mesh.visible)continue;
      const p=c.mesh.position;
      if(pos&&((p.x-pos.x)**2+(p.z-pos.z)**2)>far)continue;
      this.write(c);
    }
    for(const row of this.rows.values())for(const mesh of row.meshes){
      mesh.visible=mesh.count>0;
      if(mesh.visible){
        mesh.instanceMatrix.needsUpdate=true;
        if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      }
    }
  }

  dispose() {
    this.group.removeFromParent();
    for(const row of this.rows.values())for(const mesh of row.meshes){
      mesh.dispose();
      if(row.key!=='coin'){
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    }
    this.rows.clear();
  }
}
