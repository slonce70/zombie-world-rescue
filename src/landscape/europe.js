import * as T from 'three';
import { Batch, PI, TAU, pair, roof, windowFrame } from './shapes.js';
import { emblem } from './houses.js';
import { clamp, smoothstep } from '../utils.js';

const iron=0x253345,stone=0xaf8667,linen=0xffe6af,brass=0xffb332;

export function cityGate(w,site) {
  const {x,z}=site,y=w.groundH(x,z);
  w.art.site('gate',site,(s,p)=>{
    const {shell:o,detail:b}=s;
    for(const sign of pair){
      const tx=sign*6;
      s.footing(tx,0,4.413,4.437,.713,0x76504a);
      o.block(tx,4.473,0,4.063,8.094,4.064,p.wall);
      for(const h of [.882,3.54,6.967,9.43]){
        o.block(tx,h,0,4.359,.284,4.388,p.wood);
        o.block(tx,h+.177,0,4.277,.112,4.283,0xbb7449);
      }
      o.block(tx,8.222,0,4.432,2.214,4.428,linen);
      roof(o,tx,9.641,0,5.34,5.362,2.923,.18,p.roof,p.wood);
      o.drum(tx,12.904,0,.063,.133,1.121,p.trim,6);
      o.oval(tx,13.579,0,.153,.236,.153,brass);
      for(let k=0;k<4;k++)s.at(tx,0,0,k*PI/2,()=>{
        for(const j of pair) {
          b.block(j*1.939,4.038,1.926,.226,6.72,.38,p.wood);
          b.beam([j*2.087,7.218,2.238],[j*.872,9.322,2.238],.204,.167,p.wood);
          b.beam([j*.847,7.21,2.232],[j*2.146,9.293,2.232],.187,.191,p.wood);
          for(let row=0;row<8;row++){
            b.block(j*(row%2?1.798:1.923),1.281+row*.758,2.082,row%2?.526:.31,.381,.237,stone);
          }
        }
        windowFrame(b,s.lamps,0,8.234,2.244,.992,.886,p.wood,p.window,true);
        windowFrame(b,s.lamps,0,2.127,2.067,.559,.993,p.wood,p.window,true);
        if(k%2===0){
          for(let j=0;j<3;j++)b.block(0,5.991-.768*j,2.188,1.202,.793,.088,[iron,0xd2292d,p.trim][j]);
          b.drum(0,6.41,2.204,.079,.079,1.635,p.trim,8,[0,0,PI/2]);
        } else windowFrame(b,s.lamps,0,4.976,2.067,.861,1.328,p.wood,p.window,true);
      });
      w._addCollider(x+tx,z,2.61,y+9.644,2.35);
    }
    o.arch(0,4.29,0,3.92,.697,3.225,[0xb7845a,0xe9bf91,0xd7a371],19,.802);
    o.block(0,7.987,0,8.331,1.227,3.419,0xc88b5d);
    for(const sign of pair){
      o.block(0,8.602,sign*1.608,8.443,.217,.429,p.wood);
      for(let i=-3;i<=3;i++)o.block(i*1.23,9.023,sign*1.666,.747,.802,.387,p.wall);
    }
    emblem(s,0,7.951,1.823,.965,'DEU');
    const grating=s.part('grating',[0,0,0],g=>{
      for(let i=-5;i<=5;i++){
        const dx=i*.633,h=2.3-.045*i*i;
        g.block(dx,7.473-h/2,0,.107,h,.109,iron);
        g.drum(dx,7.39-h,0,.163,0,.477,iron,4,PI/4);
      }
      g.block(0,6.457,0,6.492,.183,.196,iron);
    });
    for(const sign of pair){
      s.signal.block(sign*3.189,6.858,1.766,.673,.773,.124,0x51ff96);
      s.glow(sign*3.189,6.858,1.883,0xffd070);
    }
    s.animate=(t,age,on)=>{grating.position.y=on?smoothstep(0,2.1,age)*1.13:0};
  });
  w.floors.push({x,z,ry:0,w:8.362,d:3.419,top:y+8.6});
  w._makeSign(x+9,z+4,w.biome.signText,.3);
}

export function cargoTruck(w,i) {
  const g=new T.Group(), lamps=new Batch();
  if(w.scenery?.name==='convoy'){
    w.scenery.place(g,'truck',0,0,0,0,56);
    // Три осі в одному проході. Оберт від пройдених метрів, тому
    // швидкість коліс однакова у гостя, хоста й після пропущеного кадру.
    const wheels=w.scenery.place(g,'axle',0,.505,0,0,56,3);
    const centers=[1.961,-1.19,-2.262],pose=new T.Matrix4();
    wheels.instanceMatrix.setUsage(T.DynamicDrawUsage);
    g.userData.roll=meters=>{
      pose.makeRotationZ(-meters/.527);
      for(let j=0;j<3;j++){
        pose.setPosition(centers[j]/wheels.scale.x,0,0);
        wheels.setMatrixAt(j,pose);
      }
      wheels.instanceMatrix.needsUpdate=true;
    };
    g.userData.roll(0);
    // Смуги на бортах показують номер машини навіть без кольору.
    for(const dir of pair)for(let k=0;k<=i;k++)
      lamps.block(-.958+(k-i*.5)*.371,2.573,dir*1.155,.207,.623,.057,0xffcf3c,[0,0,.24]);
  }else classicTruck(w,g,i);
  for(const s of pair){
    lamps.drum(2.857,1.325,s*.867,.185,.193,.083,0xffeb9f,8,[0,0,PI/2]);
    lamps.block(-2.934,1.068,s*.941,.082,.326,.219,0xff5233);
  }
  const lamp=lamps.mesh(new T.MeshBasicMaterial({color:0x343b46,vertexColors:true}),'headlamps',false);
  g.add(lamp);
  return {g,lamp};
}

function classicTruck(w,g,i){
  const body=new Batch();
  const color=[0x157f9d,0xc42f38,0xe28624][i%3];
  body.block(0,.723,0,5.684,.3,2.217,iron);
  body.block(-.96,1.408,0,3.71,1.188,2.226,color);
  body.block(-.96,2.088,0,3.749,.242,2.343,linen);
  body.block(-.96,2.516,0,3.649,.856,2.193,0x677956);
  body.block(-.96,3.014,0,3.723,.247,2.084,0x7d8c64);
  body.block(1.861,1.219,0,1.858,.82,2.287,color);
  body.block(1.697,2.072,0,1.497,.941,2.182,0x244562);
  body.block(1.698,2.64,0,1.67,.232,2.312,color);
  body.block(2.738,.772,0,.346,.221,2.445,0xaab5be);
  body.block(2.807,1.238,0,.066,.551,1.081,iron);
  for(let k=0;k<4;k++)body.block(2.85,1.066+k*.106,0,.042,.044,.968,0x8190a4);
  for(const s of pair){
    for(const wx of [1.961,-1.19,-2.262]){
      body.drum(wx,.516,s*1.062,.522,.522,.385,0x192132,12,[PI/2,0,0]);
      body.drum(wx,.516,s*1.273,.307,.307,.061,0x89919f,9,[PI/2,0,0]);
      body.drum(wx,.516,s*1.32,.148,.148,.066,iron,8,[PI/2,0,0]);
    }
    body.block(1.657,1.427,s*1.146,1.266,.647,.088,color);
    for(const side of pair)body.block(1.712+side*.716,2.076,s*1.07,.116,.991,.142,color);
    body.block(2.272,2.074,s*1.333,.192,.359,.193,iron);
    for(let k=0;k<5;k++)body.block(-2.688+k*.875,2.236,s*1.139,.112,1.736,.116,0x3c5340);
    for(let k=0;k<3;k++)body.block(-.969,1.174+.269*k,s*1.119,3.622,.064,.053,0xd9e4c5);
    body.block(2.447,2.104,s*.412,.037,.928,.066,color);
  }
  g.add(body.mesh(w.art.surface,'convoy-'+i));
}

// Точка взаємодії біля пасажирських дверей. Зсув кузова не рухає саму
// ціль. Після старту фургони з інтервалом повертають під арку брами.
export function updateConvoy(level,m) {
  const gate=level.world.map.landmarkParams.cityGate;
  const w=level.world, art=w.art;
  const active=m.state==='done';
  const elapsed=Math.max(0,level.stats.time-(m.departure??level.stats.time));
  art.toggle('gate',active);
  for(let i=0;i<m.points.length;i++){
    const p=m.points[i];
    if(!p.truck)continue;
    const g=p.truck;
    if(g.userData.parked)continue;
    const z=p.z-2.59, turn=8;
    const east=gate.x-turn-p.x, length=Math.max(0,east)+PI*turn/2;
    const end=z-turn-gate.z+17+(2-i)*6.52;
    const meters=active?clamp((elapsed-(2-i)*.95)*7.117,0,length+end):0;
    let cx=p.x+meters,cz=z,heading=0;
    if(meters>east){
      const angle=Math.min(PI/2,(meters-east)/turn);
      cx=gate.x-turn+turn*Math.sin(angle);
      cz=z-turn*(1-Math.cos(angle))-Math.max(0,meters-length);
      heading=angle;
    }
    if(!active||meters<=0){p.icon.visible=!p.done;continue}
    p.icon.visible=false;
    const park=smoothstep(length+end-13.84,length+end,meters);
    cx+=park*6.21;
    heading-=.49*Math.sin(PI*park);
    const h=w.groundH(cx,cz);
    const a=2.082*Math.cos(heading),b=-2.082*Math.sin(heading);
    g.position.set(cx-p.x,h-p.y+.045,cz-p.z);
    g.rotation.set(0,heading,Math.atan2(w.groundH(cx+a,cz+b)-w.groundH(cx-a,cz-b),4.164),'YXZ');
    g.userData.roll?.(meters);
    if(meters>=length+end-.01)g.userData.parked=true;
  }
}

function balloonFabric(b) {
  const panels=16,count=panels*3;
  const rows=[[3.766,.968],[4.458,1.32],[5.273,2.229],[6.633,3.352],
    [8.263,3.949],[9.985,3.861],[11.216,3.043],[12.105,1.741],[12.476,.362]];
  const palette=[0xd52048,0xffd778,0x3165b3,0xffedb5];
  const point=([y,r],i)=>{
    const a=i*TAU/count;
    const size=r*(i%3?1.014:.982);
    return [Math.sin(a)*size,y,Math.cos(a)*size];
  };
  for(let j=0;j<rows.length-1;j++){
    for(let i=0;i<count;i++){
      const red=Math.floor(i/3)%4;
      const paint=j===0||j===7?0xbb3040:palette[red];
      b.face([point(rows[j],i),point(rows[j],i+1),point(rows[j+1],i+1),
        point(rows[j+1],i)],paint,i%3===0?.8:i%3===1?1:.916);
    }
  }
  b.drum(0,12.459,0,.339,.427,.183,0xd79c3a,16);
  b.ring(0,4.564,0,1.48,.079,brass,[PI/2,0,0],32);
  for(let i=0;i<16;i++){
    const a=i*TAU/16;
    b.beam([.883*Math.sin(a),3.861,.883*Math.cos(a)],[1.461*Math.sin(a),4.532,1.461*Math.cos(a)],.064,.052,brass);
    b.oval(3.993*Math.sin(a),9.062,3.993*Math.cos(a),.076,.125,.076,brass,6);
  }
}

export function balloonStation(w,site) {
  const station=w.art.site('balloon',site,(s,p)=>{
    const {shell:b,detail:q}=s;
    s.footing(0,0,8.662,7.666,.174,0x694831);
    for(let i=-6;i<=6;i++)b.block(0,.218,i*.575,8.687,.125,.56,i%2?0xa66940:0xc48355);
    for(const side of pair){
      for(const sign of pair){
        const x=side*4.046,z=sign*3.31;
        b.block(x,1.621,z,.219,3.248,.242,p.wood);
        b.block(x,3.121,z,.637,.142,.64,p.wood);
        s.lamps.block(x,3.376,z,.386,.402,.361,p.window);
        b.drum(x,3.687,z,.033,.522,.296,p.roof,4,PI/4);
        s.glow(x,3.376,z,p.window);
        for(let i=0;i<3;i++)q.ring(x,1.041+i*.087,z,.19,.039,0xf5c276,[PI/2,0,0],9);
      }
      for(let i=0;i<4;i++){
        const z=1.673*i-2.47;
        b.block(side*4.05,1.301,z,.185,.143,1.77,p.wood);
        for(let k=0;k<2;k++)q.block(side*4.05,.778,z+k*.71-.32,.121,1.082,.139,p.wood);
      }
      for(let i=0;i<3;i++){
        q.drum(side*(2.397+.532*i),.786,2.643,.221,.231,1.09,i===1?p.accent:p.trim,10);
        q.drum(side*(2.397+.532*i),1.382,2.643,.071,.104,.168,iron,8);
      }
    }
    s.craft=s.part('montgolfiere',[0,0,0],b=>{
      balloonFabric(b);
      b.block(0,.211,0,3.33,.362,2.43,0x94572f);
      for(let j=-5;j<=5;j++)b.block(.293*j,.384,0,.286,.041,2.311,j%2?0xa35f38:0xca8747);
      for(const sign of pair){
        for(let i=0;i<7;i++){
          b.block(0,.416+i*.123,sign*1.222,3.423,.118,.145,i%2?0x995031:0xc27c3e);
          b.block(sign*1.642,.419+i*.123,0,.137,.117,2.451,i%2?0xae613a:0xdfa454);
        }
        for(const side of pair){
          b.beam([sign*1.587,.345,side*1.161],[sign*.88,3.911,side*.783],.072,.075,0x492c2a,6);
          b.oval(sign*1.134,.741,side*1.384,.206,.326,.186,0xffcb69,7);
          b.drum(sign*1.134,1.055,side*1.375,.044,.097,.192,0x572c22,7);
          b.block(sign*1.622,.829,side*1.174,.188,.973,.182,0x683523);
          b.block(sign*1.622,1.318,side*1.174,.204,.077,.201,0xf6c776);
          for(let j=0;j<3;j++)b.block(sign*(.14+j*.348),.823,side*1.31,.048,.783,.041,0xecc086);
        }
      }
      b.block(0,2.784,0,1.58,.143,1.432,iron);
      b.drum(0,3.102,0,.364,.24,.619,iron,12);
      b.drum(0,3.553,0,.061,.291,.741,0xff922c,7);
    });
    s.lightRange=190;
  });
  // Кошик летить далеко за межі видимості станції. Його світова
  // позиція та відсікання камерою незалежні від місця старту.
  w.scene.add(station.craft);
  station.craft.position.set(site.x,station.origin.y+.411,site.z);
  w.balloon={site:station,g:station.craft,cx:site.x,cz:site.z,base:station.origin.y+.411};
  w.floors.push({x:site.x,z:site.z,ry:0,w:8.676,d:7.67,top:station.origin.y+.281});
}

// Чаша фонтану у Римі справді порожня до запуску каналів. Єдині
// індексовані поверхні струменів незалежні від стаціонарних стін.
export function plaza(w,site) {
  const id=w.art.id;
  const {x,z}=site;
  const s=w.art.site('fountain',site,(s,p)=>{
    const {shell:b,detail:q,lamps:l}=s;
    b.drum(0,.191,0,3.202,3.321,.577,stone,16);
    for(let i=0;i<20;i++)s.at(0,0,0,i*TAU/20,()=>{
      b.block(0,.645,2.79,.922,.709,.44,p.wall);
      b.block(0,1.044,2.79,.996,.165,.594,0xffe7ca);
      q.block(0,.683,3.027,.307,.326,.069,i%2?p.trim:p.accent,[0,0,PI*.25]);
    });
    const marine=id==='ITA'&&w.scenery?.name==='fontana';
    if(marine)w.scenery.place(s.group,'fontana',0,0,0,0,57);
    else{
      b.drum(0,1.618,0,.373,.688,2.878,p.wall,12);
      for(const [h,r] of [[.692,.871],[1.421,.611],[2.181,.54],[2.913,1.23],[4.081,.65]]){
        b.drum(0,h,0,r,r*.733,.378,p.wall,16);
        b.drum(0,h+.179,0,r+.069,r+.061,.082,p.trim,16);
      }
      b.drum(0,3.56,0,.216,.247,1.37,p.wall,12);
      b.oval(0,4.422,0,.303,.364,.313,brass,10);
      if(id==='ITA')for(const side of pair){
        s.at(0,0,0,side*PI/2,()=>{
          q.block(0,1.254,.645,.745,.52,.317,stone);
          q.oval(0,1.634,.759,.395,.411,.351,p.wall,10);
          q.ring(0,1.636,1.064,.188,.064,brass);
        });
      }
    }
    if(id==='ESP'){
      for(let i=0;i<8;i++){
        const a=i*TAU/8;
        let dx,dz;
        // На малих площах зберігаємо шляхи біля дверей і дахів вільними.
        for(const r of [10,8.35,7.36,6.55,5.75]) {
          dx=r*Math.sin(a);dz=r*Math.cos(a);
          if(!Number.isFinite(w.floorAt(x+dx,z+dz,Infinity))&&
            !w.colliders.some(o=>(o.x-x-dx)**2+(o.z-z-dz)**2<(o.r+1.12)**2))break;
        }
        const bottom=w.groundH(x+dx,z+dz)-s.origin.y-.163;
        b.drum(dx,(bottom+6.029)/2,dz,.085,.136,6.029-bottom,p.wood,7);
        l.oval(dx,6.111,dz,.263,.272,.261,p.window);
        w._addCollider(x+dx,z+dz,.175,s.origin.y+5.968,.153);
        const point=t=>[dx*(1-t),5.87+1.528*t-3.1*t*(1-t),dz*(1-t)];
        for(let k=0;k<9;k++){
          const u=point(k/9),v=point((k+1)/9);
          q.beam(u,v,.039,.037,p.wood);
          const cx=(u[0]+v[0])/2,cz=(u[2]+v[2])/2;
          const tip=[cx,(u[1]+v[1])*.5-.573,cz];
          const paint=[0xf42457,0xffb33e,0x239db7,0xfaf0d7][(i+k)%4];
          q.face([u,v,tip],paint);q.face([u,tip,v],paint);
        }
      }
      b.drum(0,5.937,0,.079,.117,3.106,p.wood,8);
      s.signal.oval(0,7.536,0,.33,.32,.334,p.trim);
    }
    s.water=s.part('arcs',[0,0,0],g=>{
      g.drum(0,.853,0,2.71,2.71,.161,0x48cde7,20);
      for(let k=0;k<8;k++){
        const a=k*TAU/8;
        const src=marine?1.39:1.031;
        const pt=t=>[(src+t*(2.374-src))*Math.sin(a),3.074+1.243*t-3.376*t*t,(src+t*(2.374-src))*Math.cos(a)];
        if(marine&&k%2===0){
          const dribble=t=>[(2.4+.171*t)*Math.sin(a),1.879-.97*t*t,(2.4+.171*t)*Math.cos(a)];
          for(let j=0;j<5;j++)g.beam(dribble(j/5),dribble(j/5+.2),.052,.062,0x88f8fd,6);
        }
        for(let j=0;j<7;j++)g.beam(pt(j/7),pt((j+1)/7),.068,.084,0x89eafd,5);
        g.oval(...pt(1),.213,.064,.202,0xd1ffff,6);
      }
      g.drum(0,4.676,0,.051,.157,.778,0x82eafc,6);
    },new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.81,depthWrite:false}),false);
    s.animate=(t,age,on)=>{
      s.water.visible=id!=='ITA'||on;
      s.water.rotation.y=.028*Math.sin(t*1.37);
      s.water.scale.y=1+.016*Math.sin(t*3.12);
    };
  });
  w.fountain={site:s};
  w._addCollider(x,z,3.13,s.origin.y+1.114,2.919);
}
