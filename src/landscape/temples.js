import * as T from 'three';
import { PI, TAU, pair, roof, windowFrame } from './shapes.js';
import {necropolis} from './giza.js';
import { lantern } from './towers.js';
import { emblem } from './houses.js';
import { smoothstep } from '../utils.js';

const indigo=0x143a5e,gold=0xf5b338,sand=0xe6b367,shade=0x9c5e33;

export function pyramidEntrance(w,site) {
  const {x,z}=site;
  const entry=w.art.site('tomb',site,(s,p)=>{
    const {shell:o,detail:b,lamps:l}=s;
    necropolis(w,s);
    s.footing(0,15.72,12.989,8.094,.151,shade);
    // Відкрита темна ніша відділяє вхід від несучих уступів.
    o.block(0,2.411,17.177,5.51,4.963,.295,0x211d37);
    for(const sign of pair){
      const x=sign*3.926;
      o.block(x,2.68,16.386,2.541,5.608,5.849,0xd3984b);
      o.block(x,2.685,19.254,1.323,4.823,.381,indigo);
      o.block(x,5.476,16.932,3.126,.434,5.853,sand);
      for(const side of pair)o.block(x+.721*side,2.754,19.439,.108,5.09,.164,gold);
      for(let j=0;j<5;j++){
        const y=.795+j*.958;
        b.ring(x,y,19.475,.271,.063,j%2?gold:0x42c7b2,0,9);
        b.block(x,y-.092,19.49,.117,.591,.081,j%2?gold:0x42c7b2,[0,0,(j-2)*.433]);
      }
      o.drum(sign*5.667,3.191,17.633,.282,.621,6.531,sand,4,PI/4);
      o.drum(sign*5.667,6.873,17.633,0,.314,.914,gold,4,PI/4);
      for(let j=0;j<3;j++)b.drum(sign*5.667,5.661+.162*j,17.633,.382,.398,.086,indigo,4,PI/4);
      const tx=sign*2.326;
      o.drum(tx,1.614,18.272,.29,.327,2.984,indigo,8);
      o.drum(tx,3.411,18.272,.553,.316,.752,gold,10);
      l.oval(tx,3.741,18.272,.342,.413,.321,0xff8824,9);
      s.glow(tx,3.765,18.633,0xff892e);
    }
    o.block(0,5.163,16.911,10.778,1.047,4.793,0x166778);
    for(const h of [4.731,5.658,5.971])o.block(0,h,16.888,11.419,.172,5.277,gold);
    for(let i=-9;i<=9;i++){
      const dx=i*.531;
      b.block(dx,5.202,19.373,.271,.491,.074,i%2?gold:0xc34c31,[0,0,i%3*.16]);
    }
    emblem(s,0,5.405,19.581,.847,'EGY');
    // Незалежна плита з рельєфом відходить вгору після обох печаток.
    const door=s.part('vault',[0,.142,17.55],g=>{
      g.block(0,2.242,0,4.233,4.438,.392,0x40303a);
      for(let i=-3;i<=3;i++)g.block(i*.55,2.25,.211,.101,4.43,.161,0x8c5a3c);
      for(const y of [.29,1.228,3.283,4.01])g.block(0,y,.271,4.196,.195,.179,0xec9738);
      g.ring(0,2.211,.401,.919,.138,gold,0,18);
      g.oval(0,2.209,.361,.64,.462,.254,0x186c77,10);
      g.ring(0,2.337,.624,.211,.057,gold);
      g.block(0,1.954,.62,.11,.417,.093,gold);
    });
    const treasure=s.part('relics',[0,.383,17.521],g=>{
      for(let i=-4;i<=4;i++)g.oval(i*.372,.26,.12,.438,.433+Math.cos(i)*.152,.379,gold,8);
      g.drum(0,.957,0,.322,.637,.663,indigo,9);
      g.ring(0,1.49,.086,.516,.094,gold);
      g.oval(0,1.49,.096,.326,.421,.22,0x54f7d8,9);
    },new T.MeshBasicMaterial({vertexColors:true}),false);
    treasure.visible=false;
    s.animate=(t,age,on)=>{
      door.position.y=.142+(on?smoothstep(0,1.92,age)*4.44:0);
      treasure.visible=on;
      treasure.position.y=.464+.081*Math.sin(t*1.68);
    };
  });
  w.tombDoor=entry;
  const roof=entry.origin.y+6.057;
  w.floors.push({x,z:z+16.888,ry:0,w:11.419,d:5.277,top:roof});
  w.floors.push({x,z:z+18.29,ry:0,w:4.372,d:2.954,top:entry.origin.y+.151});
  for(const side of pair){
    for(const step of [14.508,16.498,18.156])
      w._addCollider(x+side*3.9,z+step,1.291,roof-.164,1.207);
    w._addCollider(x+side*5.667,z+17.633,.516,roof-.162,.333);
    w._addCollider(x+side*2.326,z+18.272,.331,entry.origin.y+3.99,.313);
  }
  w._addWallColliders(x,z,0,-2.681,17.402,2.681,17.402,roof-.163);
}

export function sphinx(w,site) {
  const {x,z}=site;
  const a=w.art.site('sphinx',site,(s,p)=>{
    const {shell:o,detail:q}=s;
    s.footing(0,1.387,4.692,11.553,.422,shade);
    for(const dir of pair){
      q.block(dir*2.351,.286,1.407,.081,.099,11.432,gold);
      for(let j=0;j<20;j++){
        q.block(dir*2.351,.124,-3.982+j*.57,.093,.149,.301,j%2?indigo:sand);
      }
    }
    if(w.scenery?.name==='guardian'){
      w.scenery.place(s.group,'sphinx',0,0,0,0,76);
      return;
    }
    o.oval(0,1.611,-.449,1.809,1.272,4.429,0xd39955,15);
    o.oval(0,2.41,3.201,1.559,1.885,1.478,sand,14);
    for(const sign of pair){
      o.oval(sign*1.023,1.542,-2.576,1.022,1.412,1.942,sand,11);
      o.oval(sign*1.159,.981,4.874,.621,.618,2.213,sand,12);
      for(const j of [-1,0,1])q.oval(sign*1.157+j*.294,.736,6.694,.196,.309,.489,sand,7);
    }
    o.oval(0,4.992,3.354,1.221,1.45,1.123,0xd39b57,18);
    o.oval(0,5.501,3.023,1.594,1.23,1.166,indigo,14);
    for(const sign of pair){
      o.panel([[sign*.671,5.987],[sign*1.797,6.002],[sign*2.041,5.762],
        [sign*1.588,3.12],[sign*.837,3.216]],3.449,.883,0x154564);
      for(let i=0;i<8;i++)q.block(sign*(1.281+i*.021),3.429+i*.339,3.918,
        .812+.041*i,.112,.077,gold,[0,0,.068*sign]);
      q.oval(sign*.531,5.104,4.345,.369,.111,.149,indigo,9);
      q.block(sign*.53,5.318,4.343,.884,.101,.142,indigo,[0,0,.116*sign]);
      s.lamps.oval(sign*.48,5.112,4.441,.104,.104,.064,0xffc763,9);
    }
    o.block(0,5.952,3.991,3.396,.335,.483,gold);
    o.drum(0,5.006,4.444,.071,.241,.782,sand,6);
    q.block(0,4.362,4.301,.806,.089,.148,shade);
    o.drum(0,3.541,4.412,.275,.205,1.219,indigo,7);
    q.drum(0,3.074,4.413,.232,.249,.168,gold,7);
    o.ring(0,6.417,4.27,.446,.09,gold);
    o.drum(0,6.418,4.276,.359,.351,.129,0x26acaf,13,[PI/2,0,0]);
  },{yaw:-PI/2});
  for(const dx of [-5.47,-2.16,1.33,3.19]){
    const tall=dx===-2.16;
    w._addCollider(x+dx,z,2.022,a.origin.y+(tall?6.59:dx<0?1.485:2.694),1.665);
  }
  w.floors.push(
    {x:x+1.031,z,ry:0,w:4.71,d:2.404,top:a.origin.y+2.886},
    {x:x-5.556,z,ry:0,w:2.804,d:3.74,top:a.origin.y+1.65});

}

export function torii(w,site) {
  const s=w.art.site('torii',site,(s,p)=>{
    const {shell:b,detail:q}=s;
    for(const side of pair){
      const x=side*5;
      s.footing(x,0,1.427,1.414,.236,p.wood);
      b.drum(x,3.392,0,.301,.415,6.707,p.accent,14);
      for(const y of [.65,4.504,6.36])b.drum(x,y,0,.461,.487,y<1?.855:.213,p.wood,12);
      b.drum(x,1.178,0,.474,.477,.12,p.trim,12);
      b.block(x,6.516,0,1.327,.28,.84,p.wood);
      q.beam([side*4.881,4.794,.04],[side*3.577,6.522,.049],.163,.223,p.accent);
      lantern(s,side*4.04,3.553,.189,.449,0xff7644);
    }
    b.block(0,4.664,0,11.933,.382,.59,p.accent);
    b.block(0,6.534,0,13.269,.429,.884,p.accent);
    for(let i=0;i<16;i++){
      const pt=t=>[t*7.281,6.904+.818*t**4,0];
      const a=i/8-1,bx=(i+1)/8-1;
      const start=pt(a),end=pt(bx);
      b.beam(start,end,.493,1.154,p.roof);
      q.beam([start[0],start[1]-.2,.573],[end[0],end[1]-.2,.573],.062,.083,p.trim);
    }
    b.block(0,5.59,.369,1.673,2.157,.208,p.wood);
    emblem(s,0,5.598,.558,.804,'JPN');
    for(let i=0;i<21;i++){
      const pt=t=>[4.892*t,3.382+.956*t*t,.067];
      const start=pt(i/10.5-1),end=pt((i+1)/10.5-1);
      q.beam(start,end,.12,.12,0xecc17c,7);
      if(i%2){
        const x=(start[0]+end[0])*.5,y=(start[1]+end[1])*.5;
        q.block(x,y-.23,.067,.124,.47,.079,0xfff1de,[0,0,.16]);
        q.block(x+.112,y-.572,.067,.128,.339,.077,0xfff1de,[0,0,.4]);
      }
    }
  });
  for(const j of pair){
    w._addCollider(site.x+j*5,site.z,.565,s.origin.y+6.6,.44);
    if(w.scenery?.name!=='matsuri')continue;
    for(const dz of [2.633,3.737,-2.613]){
      const x=site.x+j*5.224,z=site.z+dz;
      if(w.roadDist(x,z)<3.637||w.colliders.some(o=>(o.x-x)**2+(o.z-z)**2<(o.r+1.273)**2))continue;
      const y=w.groundH(x,z);
      w.scenery.place(s.group,'fox',x-site.x,y-s.origin.y,dz,-j*.473,51);
      w._addCollider(x,z,.783,y+3.263,.635);
      break;
    }
  }
}

export function pagoda(w,site) {
  const china=w.art.id==='CHN';
  const s=w.art.site('pagoda',site,(s,p)=>{
    const {shell:b,detail:q}=s;
    s.footing(0,0,9.082,9.089,.677,0x756963);
    for(let i=0;i<5;i++){
      const y=.661+i*3.046, half=3.972-i*.494;
      const color=china?(i%2?p.accent:p.wall):(i%2?0xf9dbac:0xffe6d5);
      b.block(0,y+1.092,0,half*2,2.197,half*2,color);
      b.block(0,y+.116,0,half*2+.918,.249,half*2+.91,p.wood);
      for(let j=0;j<4;j++)s.at(0,0,0,PI*j/2,()=>{
        b.block(-half,y+1.071,half,.28,2.177,.28,china?p.wood:p.accent);
        for(const sign of pair) {
          windowFrame(q,s.lamps,sign*half*.411,y+1.086,half+.051,half*.379,1.28,p.wood,p.window);
          q.beam([sign*half,y+1.206,half],[sign*(half+.56),y+1.959,half+.631],.169,.184,p.wood);
        }
        if(china){
          q.block(0,y+.793,half+.358,half*2+.492,.122,.125,p.trim);
          for(let k=-3;k<=3;k++)q.block(half*k/3,y+.503,half+.356,.086,.744,.077,p.wood);
        }
        if(i%2===0)lantern(s,half+.349,y+1.726,half+.515,.267,china?0xff5426:0xffab57);
      });
      roof(b,0,y+2.15,0,half*2+2.821,half*2+2.821,1.162,.527,p.roof,china?p.trim:p.accent,china?.83:.511);
    }
    b.drum(0,16.955,0,.083,.194,2.114,p.trim,8);
    for(let i=0;i<6;i++)b.drum(0,16.213+i*.255,0,.35-.039*i,.54-.05*i,.161,p.trim,10);
    b.oval(0,18.133,0,.234,.317,.231,p.trim);
  });
  for(const dx of [-1.992,1.992])for(const dz of [-1.992,1.992]){
    w._addCollider(site.x+dx,site.z+dz,2.486,s.origin.y+13,2.241);
  }
}
