// Усі координати кімнати задані відносно фундаменту. Вхід завжди з -Z.
// Точки предметів, колайдери та меблі використовують один план.
import {pair,PI,TAU,windowFrame} from './shapes.js';

const fit=(v,a,b)=>Math.max(a,Math.min(b,v));
export function roomPlan(w,d,variant) {
  const x=w/2,z=d/2;
  const bedLeft=variant!==1;
  const side=bedLeft?-1:1;
  return [
    {kind:'bed',x:side*(x-1.28),z:z-.877,r:1.04,top:1.34,side},
    {kind:'table',x:-side*(x-.986),z:variant===2?.531:.052,r:.784,top:1.46,side:-side},
    {kind:'cupboard',x:x-.686,z:-z+.651,r:.715,top:2.52,side:1},
    {kind:'hearth',x:-x+.769,z:-z+.761,r:.726,top:2.216,side:-1},
  ];
}

// Пошук вільного місця не змінює послідовність ігрової випадковості.
// Спочатку відводимо місце мешканцеві, далі розкладаємо предмети.
export function roomSpots(w,d,plan,surprise) {
  const free=[];
  for(let i=-6;i<=6;i++)for(let j=-5;j<=5;j++){
    const x=i*.358,z=j*.359;
    if(Math.abs(x)>w/2-.86||Math.abs(z)>d/2-.831)continue;
    if(plan.every(p=>(p.x-x)**2+(p.z-z)**2>=(p.r+.492)**2))free.push({x,z});
  }
  function take(x,z,gap=1) {
    let spot,score=Infinity;
    for(const a of free) {
      const d2=(x-a.x)**2+(z-a.z)**2;
      if(d2<score){spot=a;score=d2}
    }
    if(!spot)return {x:0,z:0};
    for(let i=free.length-1;i>=0;i--){
      const a=free[i];
      if((spot.x-a.x)**2+(spot.z-a.z)**2<gap*gap)free.splice(i,1);
    }
    return spot;
  }
  const guest=surprise?take(-plan[1].side*w*.3,-.13,1.22):null;
  return {guest,take:(x,z)=>take(fit(x,-1.6,1.6),fit(z,-1.3,1.3),.808)};
}

const cream=0xffefcf, iron=0x30414d, oak=0x9d542d, brass=0xf5b445, blue=0x28629c;
const axisZ=[PI/2,0,0],axisX=[0,0,PI/2];
const dyes={
  UKR:[0xb93229,0x31798c],POL:[0x2a6080,0xca4039],DEU:[0x346458,0xaa3641],
  FRA:[0x7663a0,0xf5c073],ESP:[0xdb6526,0x157287],PRT:[0x277ab1,0xeab437],
  ITA:[0xc24929,0x2e8552],SWE:[0xb23534,0x205d70],TUR:[0xbb292b,0x257982],
  EGY:[0x158c91,0xf0af32],JPN:[0xaa2930,0x30445b],CHN:[0xaf251e,0xd18d32],
};

function mat(b,w,d,id,a,c) {
  const east=id==='JPN'||id==='CHN';
  if(east){
    for(let i=0;i<4;i++)for(let j=0;j<3;j++){
      const dw=(w-.21)/4,dd=(d-.21)/3;
      b.block((i-1.5)*dw,.507,(j-1)*dd,dw-.035,.013,dd-.018,(i+j)%2?0xd4bf81:0xe9da9c);
      b.block((i-1.998)*dw,.517,(j-1)*dd,.053,.013,dd,0x314d41);
    }
    if(id==='JPN')return;
  }else{
    for(let i=0;i<17;i++)b.block(-w/2+(i+.5)*(w/17),.502,0,w/17-.021,.011,d-.173,
      (i%2===0?0xc38a53:i%3===0?0xad6e3f:0xb87847));
  }
  const len=2.76;
  b.block(0,.529,0,len,.036,1.968,a);
  for(const k of pair){
    b.block(0,.55,k*.865,len-.136,.008,.072,cream);
    b.block(k*1.287,.55,0,.068,.008,1.755,cream);
    for(let i=-5;i<=5;i++){
      b.block(i*.205,.55,k*.707,.113,.012,.113,i%2?c:brass,PI/4);
      b.block(k*1.435,.526,i*.159,.118,.023,.049,cream);
    }
  }
  for(const k of [-1,0,1]){
    b.block(k*.753,.551,0,.518,.011,.518,cream,PI/4);
    b.block(k*.753,.559,0,.373,.011,.373,c,PI/4);
    b.block(k*.753,.569,0,.189,.011,.189,a,PI/4);
  }
}

// Біля ліжка залишаємо центральний прохід. Підставка діє як один
// колайдер навіть у варіанті з ковдрою, узголів'ям і скринькою.
function bed(b,id,p,a,c) {
  const futon=id==='JPN'||id==='EGY';
  const base=futon?.595:.832;
  if(!futon){
    for(const i of pair)for(const j of pair)b.block(i*.897,.688,j*.431,.12,.39,.119,p.wood);
    b.block(0,.807,0,2.088,.141,1.13,p.wood);
    b.block(-.981,1.014,0,.103,.872,1.133,p.wood);
    b.block(-.944,1.415,0,.177,.081,1.217,oak);
    b.block(-.902,1.253,0,.064,.239,.877,c);
  }
  b.block(0,base+.113,0,1.99,.179,1.036,cream);
  b.oval(-.64,base+.253,0,.296,.113,.418,cream);
  b.block(.33,base+.182,0,1.382,.19,1.096,a);
  for(const i of [-1,0,1]){
    const x=-.063+i*.111;
    b.block(x,base+.276,0,.051,.019,1.101,i?cream:brass);
    for(const k of pair)b.block(x,base+.176,k*.552,.051,.197,.016,i?cream:brass);
  }
  b.block(-.303,base+.286,0,.139,.065,1.127,c);
  if(id==='TUR'||id==='EGY'||id==='CHN'){
    for(let i=-1;i<=1;i++)b.block(.59,base+.29,i*.294,.141,.023,.141,cream,PI/4);
    b.drum(-.776,base+.371,0,.113,.113,.889,c,10,axisZ);
  }
}

function jug(b,x,y,z,r,paint,trim) {
  b.drum(x,y+r*.721,z,r,r*.75,r*1.38,paint,10);
  b.drum(x,y+r*1.663,z,r*.453,r,r*.574,paint,10);
  b.drum(x,y+r*2.186,z,r*.573,r*.43,r*.548,paint,10);
  b.drum(x,y+r*1.019,z,r*1.012,r*.967,r*.24,trim,10);
  b.drum(x,y+r*2.467,z,r*.603,r*.603,r*.177,trim,10);
}

function spread(b,id,a,c,y) {
  if(id==='FRA'||id==='POL'){
    b.oval(-.103,y+.062,0,.388,.041,.309,cream,12);
    for(let i=-1;i<=1;i++)b.oval(-.104,y+.12+(i===0?.104:0),i*.107,.348,.084,.093,i===1?0xffb345:0xd9862f,8,i*.091);
  }else if(id==='ITA'||id==='ESP'){
    b.drum(-.094,y+.035,0,.34,.316,.065,cream);
    b.drum(-.094,y+.094,0,.286,.3,.087,0xd37b2d);
    b.drum(-.094,y+.14,0,.25,.25,.012,0xffcb50);
    for(let i=0;i<6;i++)b.drum(-.094+.152*Math.cos(i*TAU/6),y+.156,.158*Math.sin(i*TAU/6),.046,.044,.017,i%2?0x559052:0xb72822,7);
  }else if(id==='JPN'||id==='CHN'||id==='TUR'){
    b.block(-.093,y+.023,0,.789,.068,.634,iron);
    b.oval(-.165,y+.226,.036,.189,.153,.177,c,10);
    b.drum(-.165,y+.387,.036,.074,.117,.059,brass);
    b.beam([-.282,y+.181,.024],[-.424,y+.313,.018],.111,.079,c,7);
    for(const k of pair)b.drum(.134,y+.137,.179*k,.085,.067,.14,cream,8);
  }else if(id==='EGY'){
    jug(b,-.213,y,0,.18,c,a);
    jug(b,.166,y,.027,.107,a,brass);
  }else{
    jug(b,-.151,y,.027,.144,c,cream);
    for(let i=-1;i<=1;i++){
      const h=y+.646-.082*Math.abs(i);
      b.beam([-.151,y+.348,0],[-.151+i*.163,h,0],.023,.023,0x348343);
      b.oval(-.151+i*.163,h,0,.093,.081,.099,i?0xf9aa17:a,7);
    }
    for(const i of pair)b.oval(.186,y+.091,i*.088,.093,.092,.099,i>0?0xc73619:0x9bb636,7);
  }
  if(id!=='EGY')b.drum(.395,y+.117,-.223,.116,.071,.213,cream,8);
}

function table(b,id,p,a,c) {
  const low=id==='JPN'||id==='TUR'||id==='CHN';
  const height=low?.932:1.298;
  for(const i of pair)for(const j of pair){
    const x=i*.549,z=j*.325;
    b.block(x,(.5+height)/2,z,.088,height-.5,.094,p.wood);
    b.block(x,height-.11,z,.13,.099,.131,oak);
  }
  b.block(0,height-.057,0,1.424,.115,.905,oak);
  b.block(0,height+.01,0,.547,.018,.919,c);
  for(const k of pair){
    b.block(0,height-.12,k*.458,.55,.278,.021,c);
    b.block(0,height-.199,k*.471,.55,.045,.02,cream);
  }
  spread(b,id,a,c,height+.014);
}

function storage(b,p,a) {
  b.block(0,1.443,0,1.106,1.808,.647,p.wood);
  b.block(0,2.362,0,1.22,.13,.731,oak);
  b.block(0,.602,0,1.18,.142,.716,oak);
  for(const k of pair){
    b.block(k*.256,1.486,.324,.471,1.601,.091,oak);
    b.block(k*.256,1.676,.368,.364,1.047,.048,a);
    b.oval(k*.132,1.368,.412,.048,.046,.039,brass,6);
  }
}

function hearth(s,id,p,c) {
  const b=s.detail;
  if(id==='EGY'||id==='TUR'||id==='JPN'||id==='PRT'){
    b.block(0,.634,.039,1.03,.236,.974,p.wood);
    jug(b,-.129,.739,-.079,.324,0xb95b32,c);
    jug(b,.258,.739,.212,.176,c,cream);
    for(let i=-2;i<=2;i++){
      b.beam([-.129,1.513,-.079],[-.134+i*.179,2.051-.046*i*i,-.091],.066,.124,i%2===0?0x559143:0x97b943);
    }
  }else{
    const tile=id==='UKR'||id==='ITA'||id==='FRA';
    b.block(0,1.171,0,.904,1.312,.898,tile?cream:iron);
    b.block(0,1.793,0,1.042,.118,1.064,oak);
    b.drum(0,2.109,-.147,.162,.196,.54,tile?cream:iron,8);
    b.block(0,1.101,.461,.688,.74,.071,p.wood);
    s.lamps.block(0,1.137,.507,.488,.357,.045,0xff8d24);
    for(let k=-2;k<=2;k++)b.block(k*.104,1.136,.536,.029,.414,.046,iron);
    for(let k=-2;k<=2;k++)b.block(k*.142,1.594,.464,.092,.092,.03,brass,[0,0,PI/4]);
  }
}

// Невеликий рельєф у рамі. Східні кімнати мають натомість підвісні сувої.
function picture(b,id,p,x,y,z,c) {
  const scroll=id==='JPN'||id==='CHN';
  const w=scroll?.789:1.672,h=scroll?1.378:1.016;
  b.block(x,y,z,w+.128,h+.139,.057,p.wood);
  b.block(x,y,z+.046,w,h,.051,scroll?cream:0x87c9e6);
  b.drum(x+w*.206,y+.226*h,z+.085,.133,.137,.025,scroll?0xe43729:0xffe379,12,axisZ);
  if(scroll){
    for(const k of pair)b.drum(x,y+.524*h*k,z+.051,.047,.047,w+.396,p.trim,8,axisX);
    for(let i=0;i<4;i++)b.block(x-w*.326,y+(i*.112+.072)*h,z+.083,.059,.089,.023,iron);
  }
  b.panel([[x-w*.5,y-h*.357],[x-w*.06,y+h*.203],[x+w*.37,y-h*.357]],z+.096,.019,c);
  b.panel([[x-w*.137,y-h*.376],[x+w*.181,y+h*.072],[x+w*.50,y-h*.376]],z+.117,.018,p.roof);
  b.block(x,y-h*.392,z+.136,w,h*.2,.018,blue);
  b.block(x+w*.21,y-h*.413,z+.147,.223,.026,.014,cream);
}

function shelves(b,id,p,a,c) {
  for(let i=0;i<2;++i){
    const y=1.656+i*.545;
    b.block(0,y,.163,1.442,.077,.349,oak);
    if((i===1&&id!=='CHN')||id==='EGY'){
      for(let j=-1;j<=1;j++)jug(b,j*.385,y+.039,.144,.139,j?c:cream,a);
    }else{
      for(let j=0;j<9;j++){
        const color=[a,c,cream,p.roof,p.trim][j%5];
        b.block(-.565+j*.136,y+.223,.119,.127,j%3===1?.423:.363,.219,color);
        b.block(-.565+j*.136,y+.132,.239,.117,.032,.02,brass);
      }
    }
  }
}

export function furnish(world,x,z,ry,w,d,h,plan,variant) {
  const id=world.art.id;
  const [a,c]=variant===1?[...dyes[id]].reverse():dyes[id];
  const east=['CHN','JPN'].includes(id);
  const ceiling=h+.317;
  world.art.site('room-'+x+'-'+z,{x,z},(s,p)=>{
    const b=s.detail,l=s.lamps;
    mat(b,w,d,id,a,c);
    for(const k of pair){
      if(k>0)b.block(0,.619,k*(d/2-.121),w-.2,.186,.081,p.wood);
      b.block(k*(w/2-.122),.62,0,.084,.184,d-.2,p.wood);
      b.block(0,ceiling-.058,k*d*.267,w-.131,.167,.195,p.wood);
      b.block(k*(w/2-.185),ceiling-.081,0,.19,.207,d,p.wood);
      b.block(k*(w/2-.19),.415+h/2,d/2-.176,.196,h,.198,p.wood);
      s.at(k*(w/2-.142),0,0,-k*PI/2,()=>{
        windowFrame(b,l,0,.43+h*.543,0,1.064,1.117,p.wood,p.window);
        for(const side of pair) {
          if(east)for(let i=1;i<=2;i++)b.block(side*.185*i,.41+h*.543,.106,.032,1.128,.033,p.wood);
          else{
            b.block(side*.718,.394+h*.543,.149,.272,1.445,.164,a);
            b.block(side*.718,.147+h*.543,.166,.291,.102,.164,brass);
          }
        }
        if(!east)b.block(0,1.148+h*.543,.132,1.934,.062,.125,oak);
      });
    }
    b.block(0,ceiling-.084,0,w-.093,.208,.204,p.wood);
    b.drum(0,ceiling-.217,0,.046,.046,.313,iron,8);
    if(east){
      l.oval(0,ceiling-.424,0,.244,.326,.244,p.window,8);
      for(const k of pair)b.drum(0,ceiling-.424+k*.276,0,.172,.177,.083,p.wood,8);
    }else{
      b.drum(0,ceiling-.397,0,.139,.372,.226,variant?brass:c);
      l.drum(0,ceiling-.523,0,.302,.277,.046,p.window,12);
    }
    const sign=plan[0].side;
    s.at(0,0,d/2-.162,PI,()=>{
      picture(b,id,p,-sign*(east?1.776:1.283),.476+h*.555,0,c);
      b.at(sign*1.576,0,0,0,()=>shelves(b,id,p,a,c));
      if(east)picture(b,id,p,-sign*.584,.476+h*.555,0,a);
    });
    for(const part of plan) {
      const turn=part.kind==='bed'&&part.side>0?PI:part.kind==='table'?PI/2:0;
      s.at(part.x,0,part.z,turn,()=>{
        if(part.kind==='bed')bed(b,id,p,a,c);
        if(part.kind==='table')table(b,id,p,a,c);
        if(part.kind==='cupboard')storage(b,p,c);
        if(part.kind==='hearth')hearth(s,id,p,c);
      });
    }
  },{yaw:ry,range:21});
}
