// Головна галерея маєтку. Розміри дверей, сходів і кутових залів
// читаємо з плану World, включно з малими та широкими варіантами.
import {pair,PI,TAU,roof} from './shapes.js';

const cream=0xffe8bc,sand=0xda9555,grout=0x9b5434,terracotta=0xc3452d;
const red=0x9a173a,teal=0x157881,indigo=0x264169,gold=0xfebf38,bronze=0x744332;
const white=0xfff1d8,iron=0x29354a,light=0xffd66a,axisZ=[PI/2,0,0],flat=[PI/2,0,0];

function rosette(s,x,y,z,r,color=teal) {
  const b=s.detail;
  b.drum(x,y,z,r,r,.101,indigo,16,axisZ);
  b.ring(x,y,z+.101,r*.88,.093*r,cream,0,16,5);
  for(let i=0;i<8;i++){
    const a=TAU*i/8;
    b.block(x+Math.sin(a)*r*.465,y+Math.cos(a)*r*.465,z+.078,r*.35,r*.35,.111,
      i%2?gold:color,[0,0,PI/4-a]);
  }
  s.lamps.drum(x,y,z+.19,.252*r,.252*r,.097,light,10,axisZ);
}

function lightBox(s,x,y,z,k=1) {
  const b=s.detail;
  b.drum(x,y+.513*k,z,.118*k,.399*k,.309*k,iron,6);
  b.drum(x,y-.488*k,z,.354*k,.081*k,.226*k,bronze,6);
  s.lamps.drum(x,y,z,.332*k,.298*k,.758*k,light,6);
  for(let i=0;i<6;i++)b.block(x+Math.sin(i*PI/3)*.295*k,y,z+Math.cos(i*PI/3)*.295*k,.046*k,.835*k,.045*k,bronze);
  s.glow(x,y,z,0xffbd3d);
}

function col(b,x,z,h,r) {
  b.drum(x,h*.5,z,r*.79,r,h,cream,10);
  for(const [y,m,a,c] of [[.228,1.261,.456,sand],[.518,1.164,.147,cream],[h-.53,1.053,.123,grout],
    [h-.316,1.216,.284,sand],[h-.092,1.35,.233,cream]])b.drum(x,y,z,r*m,r*m,a,c,10);
}

function tower(s,x,z) {
  const b=s.detail,o=s.shell;
  o.block(x,6.176,z,5.052,12.41,4.82,sand);
  for(const side of pair) {
    b.block(x+side*2.236,6.132,z+2.424,.447,12.306,.388,cream);
    b.block(x,11.603,z+side*2.434,5.74,.548,.693,cream);
  }
  for(const y of [3.217,8.357]){
    b.block(x,y,z+2.458,2.079,3.519,.161,indigo);
    s.lamps.block(x,y,z+2.569,1.57,3.19,.129,0xffaf52);
    for(const k of pair)b.block(x+k*.493,y,z+2.691,.133,3.435,.094,bronze);
    b.block(x,y+.769,z+2.714,1.897,.132,.107,bronze);
    b.block(x,y-1.833,z+2.579,2.664,.3,.771,cream);
    b.arch(x,y+1.689,z+2.562,1.047,.287,.51,[cream,sand],9,.74);
  }
  o.block(x,12.629,z,5.702,.375,5.362,grout);
  roof(o,x,12.874,z,6.176,5.887,2.622,.333,terracotta,bronze);
  o.drum(x,16.372,z,.094,.141,2.384,gold,7);
  o.oval(x,17.42,z,.277,.279,.277,gold,7);
}

function exterior(s) {
  const b=s.detail,o=s.shell;
  o.block(0,8.511,1.207,20.979,1.112,6.947,cream);
  o.block(0,9.163,1.115,21.413,.326,7.619,terracotta);
  o.block(0,9.847,.621,20.823,1.148,6.845,sand);
  o.block(0,10.691,.611,21.676,.653,7.459,cream);
  roof(o,0,10.987,.71,22.72,7.814,2.379,.287,terracotta,bronze);
  b.arch(0,4.584,3.827,3.943,.671,.872,[sand,cream,terracotta,cream],19,.808);
  for(const k of pair){
    tower(s,k*12.489,.722);
    col(b,k*4.179,3.846,4.741,.665);
    b.block(k*7.299,3.973,2.67,4.815,8.086,3.881,cream);
    b.block(k*7.192,2.668,4.693,4.694,1.301,.167,teal);
    for(let i=-3;i<=3;i++)b.block(k*7.103+.618*i,2.668,4.814,.397,.397,.104,i%2?cream:gold,[0,0,PI/4]);
    b.block(k*7.192,1.1,4.604,4.735,2.173,.539,grout);
    col(b,k*9.472,4.801,7.966,.433);
    b.block(k*7.03,7.026,4.79,2.919,.177,.263,bronze);
    b.block(k*7.03,5.577,4.734,2.555,2.881,.133,red);
    b.panel([[k*7.03-1.271,4.214],[k*7.03,3.247],[k*7.03+1.271,4.214]],4.742,.135,red);
    rosette(s,k*7.03,5.54,4.86,.923);
    b.block(k*4.174,3.189,4.637,.171,.245,1.268,iron);
    lightBox(s,k*4.174,3.494,5.112,1.442);
    for(let j=0;j<4;j++)b.block(k*(3.836+j*1.704),9.874,4.121,1.133,.618,.313,terracotta);
  }
  rosette(s,0,9.718,4.802,1.665,red);
  for(let j=0;j<16;j++)b.block((j-7.5)*1.164,7.983,4.816,.61,.535,.644,grout);
}

function wing(s,width,entrance) {
  const o=s.shell,b=s.detail;
  o.block(0,10.792,0,width+1,.794,.621,terracotta);
  o.block(0,9.48,.303,width,.511,.718,cream);
  o.block(0,5.171,.341,width,.322,.538,sand);
  if(entrance)for(const k of pair)o.block(k*(width+8)*.25,.433,.284,width/2-4,1.133,.569,grout);
  else o.block(0,.433,.284,width,1.133,.569,grout);
  const count=Math.floor(width/9.81);
  for(let j=0;j<count;j++){
    const x=width*((j+.5)/count-.5);
    if(entrance&&Math.abs(x)<16)continue;
    for(const y of [2.615,7.182]){
      b.block(x,y,.467,2.699,2.141,.212,bronze);
      s.lamps.block(x,y,.605,2.216,1.873,.056,0xe9a745);
      b.block(x,y,.685,.156,2.066,.165,bronze);
      b.arch(x,y+1.089,.506,1.227,.374,.337,[cream,sand],8,.488);
      b.block(x,y-1.15,.496,3.125,.248,.835,cream);
    }
    b.block(x,6.852,.988,2.942,.126,.112,iron);
    for(let k=-2;k<=2;k++)b.block(x+.604*k,6.468,.981,.085,.785,.088,iron);
    b.block(x+width/count*.5,4.986,.347,.812,9.621,.524,sand);
  }
}

function stairs(s,a) {
  const b=s.detail,t=a.stairs;
  for(let i=0;i<t.steps;i++){
    const x=i*t.stepD,y=(i+1)*5/t.steps;
    b.block(x,y+.019,0,t.stepD+.03,.037,3.664,red);
    b.block(x-t.stepD*.49,y-.143,0,.063,.323,3.663,0x78162f);
    b.block(x-.626,y+.046,0,.147,.025,3.735,gold);
    for(const k of pair){
      b.block(x,y+.05,1.679*k,t.stepD+.026,.018,.116,cream);
      b.block(x-.726,y-.159,1.679*k,.046,.319,.117,cream);
      b.block(x,y+.534,k*2.612,.129,1.124,.142,bronze);
      b.drum(x,y+.514,k*2.612,.161,.132,.409,cream,6);
      if(i===0||i===t.steps-1){
        b.block(x,y+.704,k*2.612,.433,1.488,.437,teal);
        lightBox(s,x,y+1.878,k*2.612,.866);
      }
    }
  }
  for(const k of pair){
    const len=(t.steps-1)*t.stepD,z=k*2.612;
    b.beam([0,1.441,z],[len,6.127,z],.22,.205,gold);
    b.beam([0,.374,z],[len,5.067,z],.219,.248,sand);
    b.block(len*.5,5.244,k*3.611,len+2.35,.217,.43,bronze);
    b.block(len*.5,6.353,k*3.611,len+2.35,.147,.281,gold);
    for(let i=0;i<=t.steps;i++)b.block(-.73+i*t.stepD,5.793,k*3.611,.111,1.067,.111,bronze);
  }
  // Декор високого отвору не зачіпає героя на сходах.
  b.block(10.3,9.816,0,24.641,.238,5.845,grout);
  for(const k of pair)b.block(10.3,9.652,k*2.919,24.741,.226,.221,gold);
  for(const x of [1,8.5,16]){
    b.drum(x,9.31,0,.078,.078,1.223,bronze,7);
    b.ring(x,8.632,0,.926,.087,gold,flat);
    for(let i=0;i<6;i++)s.lamps.drum(x+.912*Math.sin(i*PI/3),8.567,.913*Math.cos(i*PI/3),.084,.156,.316,light,7);
    lightBox(s,x,8.126,0,1.263);
  }
}

function door(s,width,tint,index) {
  const b=s.detail;
  for(const k of pair){
    col(b,k*(width*.5-.164),.227,3.164,.294);
    b.block(k*(width*.5-.164),.668,.357,.661,.52,.618,tint);
  }
  b.arch(0,3.164,.228,width*.5-.387,.447,.441,[cream,tint,cream,sand],15,.414);
  b.block(0,4.421,.516,1.67,.524,.179,tint);
  for(let j=0;j<=index;j++)s.lamps.block((j-index*.5)*.303,4.408,.63,.156,.156,.071,light,[0,0,PI/4]);
}

function hall(s,a) {
  const b=s.detail,w=a.w,colors=[teal,grout,indigo,red];
  // Центр залу в x=0. Вирізи килимової доріжки точно за прорізом другого поверху.
  const gap=a.ceilingOpening;
  const start=-w*.5,end=w*.5,lo=gap.x1-a.x,hi=gap.x2-a.x;
  const carpet=(x1,x2,y,c)=>{
    const x=(x1+x2)*.5;
    b.block(x,y,0,x2-x1,.028,3.661,c);
    for(const k of pair)b.block(x,y+.025,1.637*k,x2-x1,.026,.13,gold);
  };
  carpet(start,lo+.667,.396,red);
  carpet(hi,end,.396,red);
  carpet(start,lo,5.181,teal);
  carpet(hi,end,5.181,teal);
  for(const k of pair) {
    for(const y of [.35,5.15]){
      for(let j=0;j<4;j++){
        const dx=a.doors[j]-a.x;
        const tint=colors[k>0?j:3-j];
        s.at(dx,y,k*(a.corridorHalf-.284),k>0?PI:0,()=>door(s,7,tint,j));
      }
      for(let n=0;n<5;n++){
        const x=w*(n*.25-.5),length=w*.125-3.63;
        for(const sign of pair){
          if(n===0&&sign<0||n===4&&sign>0)continue;
          const cx=x+.5*sign*length,cz=(a.corridorHalf-.291)*k;
          b.block(cx,y+.589,cz,length,1.151,.147,teal);
          b.block(cx,y+1.214,cz,length,.086,.221,cream);
          b.block(cx,y+4.117,cz,length,.306,.431,sand);
          for(let j=1;j<length/.756;j++){
            b.block(x+sign*j*.756,y+.619,cz-.087*k,.421,.421,.102,j%2?white:indigo,[0,0,PI/4]);
          }
          if(length>13)s.at(cx,y,cz,k>0?PI:0,()=>rosette(s,0,2.677,.145,.948));
        }
      }
    }
  }
  const span=w*.5;
  for(let i=-6;i<=6;i++){
    const x=i*span/6;
    if(Math.abs(x)>span-.55)continue;
    for(const y of [.361,5.16]){
      s.at(x,y,0,PI/2,()=>{
        for(const k of pair){
          col(b,k*6.352,0,3.229,.438);
          lightBox(s,k*5.828,2.886,.216,.724);
        }
        if(y>.4||x<lo-1.11||x>hi+1.11) {
          b.arch(0,3.029,0,5.944,.574,.597,[sand,cream,terracotta,cream],19,.192);
          b.block(0,4.326,0,13.269,.224,.839,bronze);
          b.block(0,4.251,0,13.317,.076,.885,gold);
        }
      });
    }
  }
  for(const k of pair)s.at(k*(span-1.041),5.15,0,-k*PI/2,()=>{
    b.block(0,2.353,0,11.021,4.508,.112,red);
    rosette(s,0,2.331,.132,1.925);
  });
}

function salon(s,a) {
  const b=s.detail,rz=a.d*.5-(a.hostage.z-a.z);
  // Садова вітальня за останньою аркою на другому поверсі.
  const back=rz-.363;
  for(let i=-1;i<=1;i++)s.at(i*7.986,0,back,PI,()=>{
    b.block(0,2.447,.136,7.618,4.817,.126,sand);
    b.arch(0,2.265,.263,2.468,.383,.489,[cream,teal],13,.743);
    b.block(0,1.906,.279,4.497,3.588,.148,indigo);
    rosette(s,0,2.299,.448,1.525,terracotta);
    for(const k of pair){
      col(b,k*2.568,.231,2.358,.295);
      lightBox(s,k*3.13,2.323,.655,.671);
    }
  });
  const r=6.9;
  for(let i=0;i<16;i++)b.at(0,.042,0,i*TAU/16,q=>{
    q.block(0,0,r,1.736,.035,1.733,i%2?teal:red,PI/4);
    q.block(0,.02,r,1.091,.028,1.087,cream,PI/4);
    q.block(0,.049,r,.616,.026,.612,indigo,PI/4);
  });
  b.ring(0,.053,0,r+1.516,.044,terracotta,flat,44,4);
  for(const k of pair) {
    b.block(k*4.651,2.318,3.617,.574,4.556,4.665,sand);
    b.block(k*4.657,.396,3.69,.795,.771,4.76,teal);
    col(b,k*4.658,1.498,4.432,.507);
    lightBox(s,k*4.666,3.025,.941,.931);
  }
  b.block(0,4.319,3.33,10.412,.348,4.726,red);
  b.block(0,1.598,5.468,9.799,3.239,.443,grout);
  b.block(0,3.128,5.469,9.825,.551,.719,cream);
  b.block(0,3.932,1.158,9.011,.499,.418,teal);
  s.at(0,0,.839,PI,()=>rosette(s,0,3.74,0,.831,gold));
  const gate=s.part('grille',[0,0,1.596],q=>{
    for(let i=-7;i<=7;i++){
      q.block(i*.574,1.749,0,.104,3.462,.104,iron);
      q.block(i*.574,1.616,0,.227,.268,.192,gold,[0,0,PI/4]);
    }
    for(const y of [.243,2.761,3.418])q.block(0,y,0,8.48,.126,.177,bronze);
    q.block(0,1.619,-.104,.591,.609,.17,gold);
    q.drum(0,1.619,-.198,.123,.123,.115,iron,10,axisZ);
  });
  s.animate=(_time,age,on)=>{
    const u=on?Math.min(1,age*1.521):0;
    gate.position.y=u*u*(3-2*u)*3.76;
    gate.visible=u<1;
  };
  s.proximity=55;
}

export function palace(w,a){
  a.entryPorts=[a.z];
  a.roomPorts=[a.z-a.corridorHalf-5,a.z+a.corridorHalf+5];
  const key=w.art;
  const x=a.entrance.x,z=a.z;
  const range=Math.min(376,w.scene.fog.far+a.w*.407);
  key.site('portico',{x,z},exterior,{y:a.base,yaw:-PI/2,range});
  for(let i=0;i<4;i++){
    const angle=(i-1)*PI/2;
    const edge=(i%2?a.d:a.w)*.5;
    const origin={x:a.x+Math.sin(angle)*edge,z:a.z+Math.cos(angle)*edge};
    key.site('facade-'+i,origin,s=>{
      wing(s,i%2?a.w:a.d,i===0);
      s.proximity=a.w*.5+49;
      s.lightRange=s.proximity;
    },{y:a.base,yaw:angle,range});
  }
  key.site('hall',a,s=>{
    hall(s,a);
    s.proximity=a.w*.5+18;
    s.lightRange=s.proximity;
  },{y:a.base,range:a.w*.5+40});
  key.site('staircase',{x:a.stairs.startX,z},s=>stairs(s,a),{y:a.base,range:79});
  key.site('salon',a.hostage,s=>salon(s,a),{y:a.hostage.y,yaw:0,range:85});
}

// Консервативна перевірка видимості через прорізи. Знаходимо весь
// інтервал тіньової проєкції персонажа на площину стіни. Якщо навіть
// один край може зачепити двері, малюємо персонажа повністю.
function wallBetween(plane,from,to,u,v,r,low,high,doors) {
  const offset=plane-from;
  if(Math.abs(offset)<.14||offset*(plane-to)>=0||Math.abs(plane-to)<=r)return false;
  const ta=offset/(to-from-r),tb=offset/(to-from+r);
  const a=u+ta*(v-u),b=u+tb*(v-u);
  const left=Math.min(a,b)-r-.184,right=Math.max(a,b)+r+.184;
  if(left<=low||right>=high)return false;
  if(doors)for(const d of doors)if(left<d+3.653&&right>d-3.653)return false;
  return true;
}

export function hiddenInPalace(a,eye,q,r,h) {
  const z0=a.z-a.d*.5,z1=a.z+a.d*.5,x0=a.entrance.x,x1=x0+a.w;
  if(q.x<x0||q.x>x1||q.z<z0||q.z>z1||eye.y<=a.base||eye.y>=a.base+10||
    q.y<a.base-.44||q.y+h>=a.base+9.92)return false;
  // Зовнішня стіна і поздовжні перегородки. У кожної кімнати є двері
  // з коридору та з сусідньої кімнати. Проходи враховано з обох боків.
  if(wallBetween(x0,eye.x,q.x,eye.z,q.z,r,z0,z1,a.entryPorts)||
     wallBetween(x1,eye.x,q.x,eye.z,q.z,r,z0,z1,null)||
     wallBetween(z0,eye.z,q.z,eye.x,q.x,r,x0,x1,null)||
     wallBetween(z1,eye.z,q.z,eye.x,q.x,r,x0,x1,null)||
     wallBetween(a.z-7,eye.z,q.z,eye.x,q.x,r,x0,x1,a.doors)||
     wallBetween(a.z+7,eye.z,q.z,eye.x,q.x,r,x0,x1,a.doors))return true;
  for(const x of a.cuts){
    if(wallBetween(x,eye.x,q.x,eye.z,q.z,r,z0,a.z-7,a.roomPorts)||
       wallBetween(x,eye.x,q.x,eye.z,q.z,r,a.z+7,z1,a.roomPorts))return true;
  }
  // На різних поверхах перевіряємо справжній отвір над сходами.
  const ceiling=a.base+5;
  if(eye.x<=x0+1||eye.x>=x1-1||eye.z<=z0+1||eye.z>=z1-1||
    q.x<=x0+r||q.x>=x1-r||q.z<=z0+r||q.z>=z1-r)return false;
  if(!(eye.y>ceiling+.24&&q.y+h<ceiling-.2||eye.y<ceiling-.24&&q.y-.36>ceiling))return false;
  const ta=(ceiling-eye.y)/(q.y-.36-eye.y),tb=(ceiling-eye.y)/(q.y+h-eye.y);
  const xa=eye.x+ta*(q.x-eye.x),xb=eye.x+tb*(q.x-eye.x);
  const za=eye.z+ta*(q.z-eye.z),zb=eye.z+tb*(q.z-eye.z);
  const hole=a.ceilingOpening;
  return Math.max(xa,xb)+r<hole.x1||Math.min(xa,xb)-r>hole.x2||
    Math.max(za,zb)+r<hole.z1||Math.min(za,zb)-r>hole.z2;
}

export function palaceVisibility(a,list,eye,mirror) {
  if(!a.entryPorts)return;
  for(const z of list) {
    if(!z.manorZombie&&!(mirror&&['walker','runner','tank'].includes(z.type)))continue;
    const rig=z.rig,group=rig.group;
    if(!group.visible&&!z.occludedByHall)continue;
    const hidden=hiddenInPalace(a,eye,group.position,Math.max(1.33,rig.radius+1.04),rig.height+.52);
    if(hidden!==z.occludedByHall){
      z.occludedByHall=hidden;
      group.visible=!hidden;
    }
  }
}
