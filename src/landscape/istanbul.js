// Великі форми видно здалеку, карбування, візерунки та шви — з вулиці.
// Розміри отворів спільні для навігації гравця і геометрії галерей.
import {PI,TAU,pair} from './shapes.js';

const cream=0xf3ddad,sand=0xc99066,brick=0x9c4635;
const slate=0x23415a,copper=0x247f80,mint=0x69bbac,night=0x19354a;
const wine=0xb4353b,ink=0x432536,wood=0x804127,brass=0xf1ad3f;
const flat=[PI/2,0,0],jewel=[0,0,PI/4];
const rugs=[0xc73c39,0x1e658e,0x6a3085,0xc35327];
function medallion(b,x,y,z,r,hue){
  for(const a of [jewel,0])b.block(x,y,z,r,.99*r,.059,hue,a);
  b.block(x,y,z+.035,.71*r,.71*r,.038,cream,jewel);
  b.block(x,y,z+.062,.483*r,.483*r,.026,hue,jewel);
}

function glass(s,x,y,z,r,shade) {
  const b=s.detail;
  s.lamps.oval(x,y,z,r,r*1.315,r,shade,8);
  for(const i of pair){
    b.drum(x,y+i*r,z,r*.753,r*.733,r*.462,slate,8);
    b.drum(x,y+i*.831*r,z,r*.805,r*.836,r*.111,brass,8);
  }
  b.drum(x,y-1.534*r,z,r*.261,.021,.582*r,brass,7);
  for(let i=0;i<4;i++){
    const a=PI*.5*i;
    b.block(x+Math.sin(a)*r,y,z+Math.cos(a)*r,.033,1.674*r,.043,brass,a);
  }
  s.glow(x,y,z,shade);
}

// Ребриста маківка з кільцем вікон навколо барабана.
function dome(s,x,z,r,y){
  const {shell:b,detail:q}=s;
  b.drum(x,y+.31,z,r,r,.642,cream,20);
  b.drum(x,y+.65,z,r*1.04,r,.161,brass,20);
  const levels=[[.727,1],[1.138,.934],[1.804,.683],[2.143,.427],[2.286,.021]];
  const h=r/2.95;
  for(let i=1;i<levels.length;i++){
    const [a,u]=levels[i-1],[v,k]=levels[i];
    b.drum(x,y+h*(v+a)/2,z,k*r,u*r,(v-a)*h+.019,i%2?copper:0x368e8c,20);
  }
  for(let i=0;i<20;i++)s.at(x,0,z,TAU*i/20,()=>{
    b.block(0,y+.326,r*.996,.306,.36,.078,slate);
    s.lamps.block(0,y+.344,r*1.009,.187,.246,.05,0xffb33e);
    for(let j=1;j<levels.length;j++){
      const [a,u]=levels[j-1],[v,k]=levels[j];
      q.beam([0,y+h*a,u*r],[0,y+h*v,k*r],.058,.09,i%5?mint:brass);
    }
  });
  const top=y+2.286*h;
  b.drum(x,top+.482,z,.032,.17,1.226,brass,8);
  b.oval(x,top+.52,z,.194,.244,.194,brass);
  q.ring(x,top+1.228,z,.22,.059,brass,0,13);
}

function gallery(s,direction) {
  s.at(0,0,0,direction===1?0:PI,()=>{
    const {shell:b,detail:q}=s;
    const z=6.5;
    for(const x of [-9.75,-3.25,3.25,9.75]){
      b.block(x,2.426,z,1.709,4.822,1.17,cream);
      b.block(x,.386,z,2.194,.8,1.538,sand);
      b.block(x,.764,z,2.21,.223,1.622,brick);
      b.block(x,2.083,z+.621,.94,2.263,.08,slate);
      b.block(x,2.086,z+.678,.738,2.042,.059,copper);
      for(const sign of pair){
        const edge=x+.824*sign;
        b.drum(edge,2.041,z+.512,.212,.274,2.571,cream,9);
        q.drum(edge,2.956,z+.512,.304,.228,.274,brass,9);
        q.drum(edge,1.054,z+.512,.228,.288,.131,brass,9);
      }
      for(let j=-1;j<=1;j++)medallion(q,x,2.099+j*.643,z+.742,.369,j?mint:brass);
      b.block(x,3.322,z,2.245,.32,1.623,sand);
      b.block(x,4.181,z,2.117,1.629,1.181,cream);
      medallion(q,x,4.118,z+.637,.825,brick);
    }
    for(const x of [-6.5,0,6.5]){
      const r=2.166;
      b.arch(x,3.291,z,r,.376,1.312,[brick,cream],15,.721);
      q.arch(x,3.291,z+.679,r+.312,.123,.208,slate,15,.722);
      q.arch(x,3.291,z+.67,r-.098,.123,.19,brass,15,.721);
      for(const sign of pair){
        // Трикутна пазуха над опорою не перекриває проїзд.
        const u=x+sign*2.35;
        b.panel([[u,3.58],[u,5.074],[x+sign*.927,5.074]],z,1.161,sand);
      }
      q.drum(x,4.59,z,.033,.036,.852,ink,6);
      glass(s,x,3.98,z,.279,x?0xffbe47:0xf98238);
    }
    for(const sign of pair){
      const x=sign*12.254;
      b.block(x,2.725,z,2.887,5.141,1.211,brick);
      b.block(x,2.917,z+.628,2.579,3.938,.168,cream);
      b.block(x,2.977,z+.771,1.992,3.728,.134,copper);
      b.block(x,3.084,z+.874,1.712,3.151,.118,night);
      for(let j=-1;j<=1;j++)medallion(q,x,3.113+.954*j,z+.98,.73,j?mint:brass);
    }
    for(const [y,h,d,c] of [[4.968,.196,1.537,brick],[5.159,.247,1.751,slate],
      [5.347,.13,1.912,brass],[5.559,.267,2.194,brick]]){
      b.block(0,y,z,27.773,h,d,c);
    }
    for(let i=-21;i<=21;i++)q.block(i*.633,5.748,z+.646,.313,.279,.317,cream);
  });
}

function merchant(s,x,i){
  const {shell:b,detail:q}=s;
  const z=-2.2;
  const color=rugs[i];
  b.block(x,.578,z,2.48,.879,1.437,wood);
  b.block(x,.924,z+.742,2.223,.749,.092,color);
  b.block(x,1.094,z,2.615,.16,1.562,color);
  for(const sign of pair){
    b.block(x+sign*1.143,1.72,z-.598,.096,3.15,.095,brick);
    q.block(x+sign*1.027,.738,z+.807,.041,1.007,.043,brass);
    q.block(x+sign*1.238,1.19,z,.069,.056,1.451,cream);
  }
  for(let k=-2;k<=2;k++)medallion(q,x+k*.446,.964,z+.823,.237,k%2?cream:brass);
  for(let k=-3;k<=3;k++){
    const dye=k%2?cream:color;
    b.block(x+k*.371,3.364,z,.372,.099,1.97,dye,[.19,0,0]);
    b.block(x+k*.371,3.063,z+.94,.37,.289,.076,dye);
    q.oval(x+k*.371,2.926,z+.94,.183,.131,.039,dye,6);
  }
  if(i%2){
    for(let j=0;j<3;j++){
      const dx=x+(j-1)*.774;
      q.drum(dx,1.338,z,.344,.289,.344,0xb96831,10);
      q.drum(dx,1.493,z,.101,.324,.315,[0x39a85e,0xe34929,0xffb720][j],10);
      q.ring(dx,1.481,z,.344,.037,brass,flat,9);
    }
  }else{
    for(let k=-2;k<=2;k++){
      const dx=x+k*.427;
      const h=1.439+Math.cos(k+i)*.047;
      q.drum(dx,h,z,.209,.204,1.351,rugs[(k+i+4)%4],9,flat);
      q.drum(dx,h,z+.685,.122,.121,.023,cream,9,flat);
      q.drum(dx,h,z+.711,.066,.059,.03,wood,8,flat);
      for(const sign of pair)q.drum(dx,h,z+.532*sign,.214,.214,.08,brass,9,flat);
    }
  }
}

export function bazaarMarket(w,{x,z}){
  const y=w.groundH(x,z);
  const floor=y+.157;
  w.art.site('grandBazaar',{x,z},s=>{
    const {shell:b,detail:q}=s;
    s.footing(0,0,27.398,14.831,.157,0xbf865c);
    b.block(0,5.411,0,28,.578,15,brick);
    b.block(0,5.742,0,28.27,.086,15.151,brass);
    b.block(0,4.986,0,25.166,.315,11.132,wood);
    for(const d of pair){
      gallery(s,d);
      s.at(13*d,0,0,d*PI/2,()=>{
        b.arch(0,3.283,0,1.96,.471,1.243,[cream,brick],13,.768);
        for(const sign of pair){
          b.block(sign*4.284,2.749,0,4.514,5.173,1.171,cream);
          b.block(sign*4.23,1.724,.615,2.924,2.813,.095,copper);
          medallion(q,sign*4.23,1.829,.684,1.578,brass);
          b.block(sign*2.045,1.727,0,.443,3.429,1.326,brick);
          b.block(sign*2.916,4.759,0,2.76,.819,1.102,sand);
        }
        b.block(0,5.162,0,13.835,.327,1.469,slate);
        b.block(0,5.482,0,14.612,.191,1.922,brass);
      });
      for(const dx of [-9.75,-3.25,3.25,9.75])w._addCollider(x+dx,z+d*6.5,1.306,y+5.687,.979);
      for(const dx of [-12.287,12.287])w._addCollider(x+dx,z+d*6.5,1.485,y+5.676,1.209);
      for(const step of [2.993,4.836])for(const sign of pair)w._addCollider(x+13*d,z+step*sign,1.119,y+5.685,1.076);
    }
    for(let i=0;i<4;i++){
      const dx=-9+i*6;
      merchant(s,dx,i);
      w._addCollider(x+dx,z-2.2,1.263,y+1.861,.937);
      b.block(dx,4.819,0,.211,.251,11.399,sand);
      q.drum(dx,4.32,1.085,.029,.037,1.008,ink,6);
      glass(s,dx,3.72,1.085,.319,[0x58eeef,0xf98238,0xffca36,0x40ceba][i]);
    }
    for(const n of [-1,0,1]){
      const dx=n*8.74;
      dome(s,dx,0,n?2.978:3.587,5.764);
    }
    carpets(s);
    s.proximity=93;
  });
  w.floors.push({x,z,ry:0,w:27.398,d:14.831,top:floor},{x,z,ry:0,w:28.27,d:15.151,top:y+5.785});
  for(const lane of [-1,0,1])w.art.interior(x+8.68*lane,y+3.47,z+1.441);
  for(const [dx,type] of [[-8,'coins'],[2,'coins'],[9,'food']])w.lootSpots.push({x:x+dx,z:z+2.2,y:floor+.055,type});
  w.surpriseSpots.push({x:x+9,z});
}

// Візерунок і бахрома рухаються разом із полотном. Рулон у кінці
// обертається навколо поперечної осі та відкриває орнамент.
function carpets(s){
  const lanes=[];
  for(let i=-1;i<=1;i++){
    const dx=i*6.5,color=[wine,slate,0x21716f][i+1];
    const offset=-.006,length=6.779;
    const mat=s.part('kilim',[dx,.17,offset],b=>{
      b.block(0,.012,length/2,2.994,.025,length,color);
      b.block(0,.03,length/2,2.834,.022,length-.126,brass);
      b.block(0,.044,length/2,2.673,.014,length-.227,color);
      for(const sign of pair){
        b.block(sign*1.117,.054,length/2,.095,.013,length-.265,cream);
        for(let j=0;j<20;j++)b.block(sign*(.036+j*.068),.035,length+.059,.042,.023,.196,cream);
      }
      for(let j=0;j<4;j++){
        const z=1.02+j*1.527;
        b.block(0,.056,z,1.007,.012,1.007,cream,PI/4);
        b.block(0,.067,z,.832,.014,.832,i?night:wine,PI/4);
        b.block(0,.079,z,.568,.012,.568,brass,PI/4);
        b.block(0,.09,z,.301,.012,.301,ink,PI/4);
      }
    },s.district.surface,false);
    const roll=s.part('roll',[dx,.459,offset],b=>{
      const side=[0,0,PI/2];
      b.drum(0,0,0,.248,.248,3.051,color,14,side);
      for(const d of pair){
        for(const x of [.095,1.18,1.46])b.drum(x*d,0,0,.262,.262,.094,brass,14,side);
        b.drum(d*1.534,0,0,.201,.201,.057,cream,12,side);
        b.drum(d*1.578,0,0,.121,.121,.109,wood,12,side);
      }
    });
    const floorMark=s.part('path',[dx,.216,offset],b=>{
      for(const d of pair){
        b.block(1.622*d,0,3.15,.049,.021,6.492,brass);
        for(let step=0;step<3;step++)b.beam([.557*d,0,step*1.951+1.227],[0,0,step*1.951+1.746],.117,.068,cream);
      }
    },s.district.warm,false);
    roll.visible=floorMark.visible=mat.visible=false;
    lanes.push({offset,length,roll,floorMark,mat,x:s.origin.x+dx,y:s.origin.y+.157,z:s.origin.z+offset});
  }
  s.lanes=lanes;
}

// Галата. На оглядовій галереї залишається вільний круговий прохід.
// Низький дах покриває тільки центральну світлицю. Західний бік
// балкона відкритий для приземлення з батута.
export function galata(s){
  const w=s.district.world,{shell:b,detail:q}=s;
  const {x,y,z}=s.origin;
  const window=(height,r,wide,high)=>{
    b.block(0,height,r,wide*1.306,high+.179,.188,sand);
    b.block(0,height,r+.089,wide*1.08,high+.08,.119,ink);
    s.lamps.block(0,height+.053,r+.148,wide*.728,high-.12,.06,0xffc15e);
    q.block(0,height,r+.206,.064,high,.077,ink);
    q.block(0,height+.049,r+.197,wide,.077,.068,ink);
    q.block(0,height-high*.5,r+.113,wide*1.516,.183,.367,cream);
    q.arch(0,height+high*.5-.109,r+.105,wide*.474,.126,.31,cream,9);
    q.drum(0,height+high*.5-.137,r+.091,.474*wide,.474*wide,.143,ink,10,flat);
  };
  b.drum(0,5.74,0,3.015,3.448,12.433,0xd7b283,24,PI/24);
  for(const [h,r,thick,c] of [[.186,3.643,.78,brick],[.594,3.55,.223,sand],
    [3.58,3.379,.176,brick],[3.795,3.443,.216,cream],
    [7.346,3.275,.114,brick],[7.475,3.314,.191,cream],
    [9.58,3.245,.232,sand],[9.753,3.399,.161,brick],
    [10.017,3.214,.427,cream],[12.15,3.75,.299,sand],
    [12.452,4.173,.363,brick],[12.774,4.675,.321,slate],
    [12.914,4.618,.172,cream]])b.drum(0,h,0,r,r,thick,c,24,PI/24);
  for(let i=0;i<24;i++)s.at(0,0,0,TAU*i/24,()=>{
    b.block(0,11.081,3.059,.583,1.869,.144,night);
    s.lamps.block(0,11.066,3.143,.38,1.297,.043,0xffce6e);
    q.block(0,11.402,3.178,.543,.104,.062,brick);
    q.block(0,10.429,3.136,.716,.137,.29,cream);
    q.arch(0,11.639,3.16,.258,.108,.216,cream,7);
    b.beam([.369,11.27,3.101],[.48,12.716,4.116],.256,.282,cream);
    q.block(.459,11.882,3.434,.271,.26,.671,sand);
    q.block(.47,12.205,3.817,.289,.294,.597,brass);
    if(i%3===0)window(5.516,3.213,.78,1.611);
    if(i%3===1)window(8.492,3.104,.707,1.244);
    if(i%4===2)window(1.908,3.349,.605,1.101);
    for(let j=0;j<13;j++){
      const y=.851+j*.689;
      const r=3.423-y*.034;
      q.block(j%2 ? .142 : -.141,y,r-.006,.731,.052,.04,0xc39b75);
      if((j+2*i)%5===0)q.block(j%2 ? .174 : -.1,y+.227,r-.027,.439,.158,.066,0xe6c392);
    }
    if(i!==17&&i!==18){
      const offset=TAU/24;
      const arc=(t,h)=>[4.493*Math.sin(t),h,4.493*Math.cos(t)];
      for(const h of [13.301,13.933])b.beam(arc(0,h),arc(offset,h),.091,.102,h<13.5?slate:brass);
      q.beam(arc(0,13.272),arc(offset,13.923),.045,.055,copper);
      q.beam(arc(0,13.923),arc(offset,13.272),.045,.055,copper);
    }
    if(i!==18){
      b.drum(0,13.474,4.493,.062,.093,.953,slate,6);
      q.oval(0,13.977,4.493,.111,.154,.105,brass);
    }
  });
  // Східний портал виходить на вулицю. Маяк нагорі запалюється разом зі щитком.
  s.at(0,0,0,PI/4,()=>{
    b.block(0,1.287,3.329,1.649,2.526,.681,wood);
    b.drum(0,2.404,3.351,.792,.792,.636,wood,14,flat);
    b.arch(0,2.36,3.315,.827,.208,.834,[brick,cream],15);
    for(const dir of pair){
      b.block(dir*.92,1.24,3.307,.223,2.374,.859,cream);
      q.ring(dir*.244,1.574,3.722,.105,.032,brass,0,9);
    }
    for(let j=-2;j<=2;j++)q.block(j*.32,1.47,3.683,.045,2.028,.051,ink);
    q.block(0,.728,3.68,1.49,.14,.083,brass);
  });
  b.drum(0,14.334,0,1.756,1.823,2.735,brick,12);
  for(let i=0;i<12;i++)s.at(0,0,0,i*PI/6+PI/12,()=>{
    b.block(0,14.386,1.733,.894,1.967,.156,slate);
    s.signal.block(0,14.386,1.836,.708,1.778,.073,0xffb637);
    q.block(.427,14.339,1.893,.134,2.493,.148,cream);
    q.block(0,14.384,1.884,.758,.082,.084,brick);
    b.beam([.365,15.246,1.876],[.494,15.835,2.361],.137,.138,wood);
    q.beam([0,17.832,.13],[0,16.106,2.472],.043,.061,mint);
  });
  b.drum(0,15.823,0,2.556,2.273,.426,wood,24);
  b.drum(0,16.101,0,2.684,2.651,.144,brass,24);
  b.drum(0,17.016,0,.097,2.738,1.835,copper,24);
  b.drum(0,18.336,0,.074,.143,1.319,slate,9);
  s.signal.oval(0,19.077,0,.415,.512,.435,0xffc347,12);
  q.ring(0,19.075,0,.51,.041,brass,flat);
  w._addCollider(x,z,3.625,y+12.746,3.143);
  w._addCollider(x,z,1.958,y+18.075,1.785);
  w.floors.push({x,z,ry:0,w:9.236,d:9.236,disk:4.594,top:y+13});
}

// Вулична чайхана з вільними доріжками між столами.
function parasol(s,color){
  const {shell:b,detail:q}=s;
  b.drum(0,1.889,0,.065,.09,3.376,wood,7);
  const point=(i,r,h)=>[Math.cos(i*TAU/12)*r,h,Math.sin(i*TAU/12)*r];
  for(let i=0;i<12;i++){
    const c=i%2?cream:color;
    const a=point(i,2.214,2.777),e=point(i+1,2.214,2.777);
    const top=point(i,1,3.393),v=point(i+1,1,3.393);
    // Дві сторони полотна видимі з рівня землі й з польоту.
    for(const side of [[a,top,v,e],[top,[0,3.791,0],v]]){
      b.face(side,c);
      b.face([...side].reverse(),c,.683);
    }
    const aa=point(i,2.212,2.564),ee=point(i+1,2.212,2.564);
    b.face([a,e,ee,aa],c);
    b.face([aa,ee,e,a],c,.817);
    q.beam(aa,ee,.048,.045,brass);
    q.beam([0,2.351,0],a,.049,.045,wood);
    q.oval(aa[0],aa[1],aa[2],.067,.106,.067,brass,6);
  }
  b.drum(0,3.846,0,.06,.192,.368,brass,8);
  q.ring(0,3.986,0,.131,.035,brass,0,9);
}

function table(s,color){
  const {shell:b,detail:q}=s;
  parasol(s,color);
  b.drum(0,.972,0,1.024,.924,.168,wood,12);
  b.drum(0,1.058,0,.897,.897,.041,cream,12);
  b.drum(0,1.094,0,.779,.779,.041,color,12);
  b.drum(0,.613,0,.166,.25,.704,slate,8);
  b.drum(0,.245,0,.298,.492,.129,brass,10);
  q.ring(0,.981,0,.993,.048,brass,flat,12);
  for(const d of pair){
    const x=.44*d;
    q.drum(x,1.129,.226,.229,.196,.067,cream,11);
    q.drum(x,1.235,.226,.083,.117,.161,wine,8);
    q.drum(x,1.364,.226,.118,.074,.137,0xe47533,8);
    q.ring(x,1.421,.226,.117,.017,brass,flat,9);
    q.drum(x,1.421,.226,.105,.104,.01,0x79301d,9);
    q.drum(x,1.117,-.291,.107,.116,.097,brass,8);
    const z=d*1.567;
    b.drum(0,.431,z,.296,.359,.47,wood,8);
    b.drum(0,.671,z,.392,.381,.097,brass,8);
    b.drum(0,.766,z,.348,.383,.146,color,8);
  }
  q.oval(-.304,1.344,-.286,.243,.254,.251,brass);
  q.drum(-.304,1.55,-.286,.094,.211,.098,slate,7);
  q.ring(-.574,1.363,-.286,.151,.034,wood,0,8);
  q.beam([-.136,1.318,-.286],[.089,1.527,-.286],.139,.079,brass,6);
}

export function teaCourt(w,{x,z}){
  const y=w.groundH(x,z);
  w.art.site('teaGarden',{x,z},s=>{
    const {shell:b,detail:q}=s;
    s.footing(0,0,12.113,12.113,.161,brick);
    b.block(0,.16,0,12.015,.082,12.017,cream);
    for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
      const c=(i+j)%2===0?0xc78d60:0xd9aa79;
      q.block(i*1.068,.217,j*1.068,1.049,.046,1.049,c);
    }
    for(const a of pair)for(const d of pair){
      const dx=a*3.097,dz=d*3.093;
      s.at(dx,0,dz,a*d*.432,()=>table(s,a===d?wine:copper));
      w._addCollider(x+dx,z+dz,1.027,y+1.383,.888);
      for(const sign of pair){
        const qx=dx+sign*1.567*Math.sin(a*d*.432),qz=dz+sign*1.567*Math.cos(.432);
        w._addCollider(x+qx,z+qz,.352,y+.873,.272);
      }
      const ex=5.604*a,ez=5.604*d;
      b.block(ex,1.907,ez,.168,3.524,.182,wood);
      b.block(ex,.545,ez,.431,.811,.44,slate);
      b.drum(ex,3.701,ez,.085,.224,.267,brass,7);
      glass(s,ex,3.985,ez,.227,0xff9634);
      w._addCollider(x+ex,z+ez,.206,y+4.185,.146);
      for(let j=0;j<4;j++){
        const py=.904+j*.226;
        q.oval(ex+.146*Math.cos(j*2.7),py,ez+.154*Math.sin(j*2.7),.444,.318,.417,j===2?0xce376a:0x397d44);
      }
    }
    for(let i=0;i<4;i++)s.at(0,0,0,i*PI/2,()=>{
      const pt=j=>[11.208*(j/12-.5),3.532-2.744*(j/12)*(1-j/12),5.606];
      for(let j=0;j<12;j++){
        q.beam(pt(j),pt(j+1),.049,.041,ink);
        const [x,y,z]=pt(j+.5);
        const dye=j%3===0?wine:j%3===1?cream:copper;
        const verts=[[x-.307,y,z],[x+.307,y,z],[x,y-.432,z]];
        q.face(verts,dye);q.face(verts.reverse(),dye);
      }
      for(const d of pair){
        const x=d*3.664;
        b.block(x,.526,5.744,3.678,.659,.562,wood);
        b.block(x,.89,5.744,3.717,.106,.603,copper);
        for(let j=-3;j<=3;j++){
          q.oval(x+j*.436,1.125,5.744,.386,.327,.352,j%2?0x28633c:0x4c8646);
          q.oval(x+j*.436,1.323,5.964,.208,.133,.132,j%2?0xfc4778:0xff9f31);
        }
        for(const k of [-1.273,-.422,.422,1.273]){
          const u=x+k,ang=i*PI/2,c=Math.cos(ang),a=Math.sin(ang);
          w._addCollider(s.origin.x+c*u+a*5.744,s.origin.z-a*u+c*5.744,.523,s.origin.y+1.294,.317);
        }
      }
    });
    // Чайник з дугоподібним носиком і різьбленою підставкою в центрі.
    b.drum(0,.352,0,1.114,1.201,.261,slate,16);
    b.drum(0,.551,0,.657,1.044,.251,copper,16);
    b.drum(0,.774,0,.502,.624,.301,wood,12);
    b.oval(0,1.663,0,.921,.886,.908,brass,14);
    for(const h of [1.357,1.453,1.901,1.997])q.ring(0,h,0,.86,.053,wine,flat);
    b.drum(0,2.376,0,.678,.571,.214,copper);
    b.drum(0,2.635,0,.13,.674,.363,brass);
    b.oval(0,2.862,0,.147,.179,.147,brick);
    b.ring(-1,1.85,0,.438,.08,wood);
    b.beam([.667,1.433,0],[1.113,1.769,0],.428,.235,brass,10);
    b.beam([1.061,1.712,0],[1.401,2.331,0],.253,.187,brass,10);
    q.drum(1.412,2.337,0,.149,.113,.17,copper,9,[0,0,-.459]);
    s.proximity=62;
  });
  w._addCollider(x,z,1.231,y+2.831,.853);
  w.floors.push({x,z,ry:0,w:12.113,d:12.113,top:y+.234});
  for(const side of pair)w.lootSpots.push({x:x+side*3.097,z:z+side*2.42,y:y+1.17,type:'food',localDish:true});
}
