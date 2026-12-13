import * as T from 'three';
import {Batch,PI,TAU,pair} from './shapes.js';

const iron=0x32304e, brass=0xe6a13d, wood=0x853929, plum=0x66265e;
const cream=0xfde5b1, purple=0xad55dc, steel=0x7787a7;
const front=[PI/2,0,0];

// Усі три преси мають окремі, відтворювані місця біля льоху.
// Геометрія перешкод однакова в обох клієнтів, навіть за різних RNG.
export function pressSite(w,k){
  const [dx,dz]=[[-14.64,-3.15],[-7.833,12.832],[9.727,8.52]][k];
  const base=w.layout.warehouse;
  for(let i=0;i<120;i++){
    const a=2.399963*i,r=.725*Math.sqrt(i);
    const x=base.x+dx+r*Math.cos(a),z=base.z+dz+r*Math.sin(a);
    const h=w.groundH(x,z),p=w.collide(x,z,1.9);
    if(Math.hypot(p.x-x,p.z-z)>.002||w.inWater(x,z)||w.roadDist(x,z)<3.58)continue;
    if(w.floorAt(x,z,Infinity)>h+.13||w.jumpPads.some(o=>Math.hypot(x-o.x,z-o.z)<3.418))continue;
    if(w.barrelSpots.some(([u,v])=>Math.hypot(x-u,z-v)<2.344))continue;
    return {x,z};
  }
  return {x:base.x+dx,z:base.z+dz};
}

// Сталева рамка, діжка з клепками, отруєний виноград та маховик.
// Рухома частина опускається разом з прогресом гравців.
export function winePress(w,group,index){
  const frame=new Batch(),press=new Batch();
  frame.drum(0,.034,0,1.556,1.685,.316,iron,12);
  frame.drum(0,.297,0,1.332,1.45,.226,steel,12);
  frame.drum(0,.957,0,1.095,1.115,1.167,wood,14);
  for(let j=0;j<14;j++)frame.at(0,0,0,j*TAU/14,b=>{
    b.block(0,.926,1.113,.421,1.156,.116,j%2?0xa64c2e:0xc46c31);
    for(const y of [.634,1.282])b.oval(0,y,1.219,.037,.036,.035,brass,5);
  });
  for(const y of [.614,1.268])frame.drum(0,y,0,1.206,1.21,.124,iron,14);
  for(const d of pair){
    const x=d*1.315;
    frame.block(x,1.879,0,.261,3.843,.45,iron);
    frame.block(x,.395,0,.434,.658,.624,brass);
    frame.block(x,3.501,0,.477,.436,.683,steel);
    frame.block(x,2.911,0,.305,.482,.48,plum);
    frame.block(x,2.952,0,.318,.106,.483,brass);
    frame.block(0,1.214,d*1.218,1.354,.747,.081,iron);
    // Від одного до трьох світлих ромбів.
    for(let i=0;i<=index;i++)frame.block((i-index/2)*.391,1.212,d*1.289,.216,.216,.113,cream,[0,0,PI/4]);
  }
  frame.block(0,3.429,0,3.363,.312,.519,wood);
  frame.block(0,3.578,0,3.599,.113,.616,brass);
  frame.drum(0,3.401,0,.291,.363,.471,iron,9);
  for(let j=0;j<10;j++){
    const a=TAU*j/10;
    frame.oval(.756*Math.sin(a),1.609,.756*Math.cos(a),.288,.237,.288,j%3?purple:plum,7);
  }
  press.drum(0,.022,0,.866,.856,.217,iron,12);
  press.drum(0,.131,0,.911,.924,.067,brass,12);
  press.drum(0,1.22,0,.132,.148,2.289,steel,10);
  for(let j=0;j<12;j++)press.drum(0,.309+j*.148,0,.194,.198,.062,iron,8);
  press.ring(0,2.301,0,.914,.086,brass,front,18);
  for(let i=0;i<3;i++)press.block(0,2.309,0,.112,.114,1.79,plum,i*PI/3);
  press.drum(0,2.375,0,.226,.229,.226,cream,9);
  press.drum(.813,2.481,0,.094,.069,.364,purple,8);
  const rotor=press.mesh(w.art.surface,'cellar/drive');
  group.add(frame.mesh(w.art.surface,'cellar/press'),rotor);
  rotor.position.y=2.24;
  return rotor;
}

export function paintStation(n){
  const t=performance.now()/350+n.x;
  if(n.press){
    n.pod.rotation.y=n.progress*TAU*3;
    n.pod.position.y=2.24-.616*n.progress+.031*Math.sin(t);
  }else n.pod.scale.y=1.25+Math.sin(t)*.07;
}
