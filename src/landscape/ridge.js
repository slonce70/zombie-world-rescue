// Шлях уздовж хребта. Вулиця, світильники, колізії та підказка
// отримують точки з одного списку. Висоти визначаємо після масштабу.
import {PI,TAU,pair,roof,windowFrame} from './shapes.js';

const stone=0x9d8b77,soft=0xc5ac87,edge=0xd4b485,shadow=0x675a55;
const clay=0x974535,red=0xc53526,green=0x315e5c,ink=0x2d3b44,gold=0xfcb13a;
const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=(x,y,z)=>({x,y,z});

const westRun=19.571,eastRun=18.449,porch=1.91,apron=3.47;
// Перед побудовою рельєфу підводимо дороги точно до нижніх сходинок.
// Прольоти масштабуються, довжина маршу і ширина брами — у метрах.
export function ridgePlan(map){
  const {x,z}=map.landmarkParams.greatwall;
  const k=map.bound/205;
  const west={x:x-8.734,z:z+5.88};
  const first={x:x+12.513,z};
  const rows=[];
  let p=first;
  for(let i=0;i<6;i++){
    const dx=10.003*k,dz=(i<3?-2.17:3.96)*k;
    const end={x:p.x+dx,z:p.z+dz};
    const gate=i===2||i===5;
    const next=gate?{x:end.x+(i===2?2.42:2.392),z:end.z+(i===2 ? .956 : .943)}:end;
    rows.push({end,dx,dz,gate,next});
    p=next;
  }
  const east={x:p.x+2.206,z:p.z};
  const roads=[
    [[-67*k,-131*k],[west.x+westRun+porch+apron,west.z]],
    [[33*k,-79*k],[map.sites.tower.x+16.9,map.sites.tower.z+2.7],
      [map.sites.tower.x+16.6,map.sites.tower.z-6.3],
      [east.x+eastRun+porch+apron+3,east.z+9.1],[east.x+eastRun+porch+apron,east.z]],
  ];
  return {west,east,rows,first,roads};
}

function heightNear(w,x,z,r){
  let high=-Infinity,low=Infinity;
  for(let i=-r;i<=r;i+=.75)for(let j=-r;j<=r;j+=.75){
    const y=w.groundH(x+i,z+j);
    low=Math.min(low,y);
    high=Math.max(high,y);
  }
  return {high,low};
}

function slope(a,b,width,n=0){
  const len=length(a,b),c=(b.x-a.x)/len,s=(a.z-b.z)/len;
  return {x:(a.x+b.x)/2,z:(a.z+b.z)/2,c,s,ry:Math.atan2(s,c),w:len,d:width,
    top:a.y,dy:b.y-a.y,steps:n};
}

export function rampLevel(segment,x,z){
  const dx=x-segment.x,dz=z-segment.z;
  const u=Math.max(0,Math.min(1,.5+(segment.c*dx-segment.s*dz)/segment.w));
  // Для ступенів поверхня стала, для решти маршруту діє нахил маршу.
  return segment.top+segment.dy*(segment.steps?
    Math.min(1,(Math.floor(u*segment.steps)+1)/segment.steps):u);
}

function solid(w,r){
  w.floors.push(r);
  const count=Math.ceil(r.w/(r.d*.357));
  for(let i=0;i<=count;i++){
    const t=(i/count-.5)*Math.max(0,r.w-r.d*.71);
    const x=r.x+r.c*t,z=r.z-r.s*t;
    const top=rampLevel(r,x,z);
    if(w.groundH(x,z)>top-.736)continue;
    w._addCollider(x,z,r.d*.518,top-.312,r.d*.5);
    w.colliders.at(-1).ramp=r;
  }
}

// Сходи для обох кінців стіни й площадка повороту нагорі.
function stair(w,key,turn,side,run){
  const direction=side>0?-1:1;
  const x=turn.x+direction*(run+porch);
  const base=w.groundH(x,turn.z)+.018;
  const foot=point(x,base,turn.z);
  const end=point(turn.x+direction*porch,turn.y,turn.z);
  const rise=turn.y-base;
  const n=Math.max(Math.ceil(Math.abs(rise)/.329),Math.ceil(run/.59));
  const r=slope(foot,end,3.535,n);
  const step=run/n;
  let low=base;
  for(let j=0;j<=n;j++){
    const px=x-direction*j*step;
    for(const k of [-1.76,0,1.76])low=Math.min(low,w.groundH(px,turn.z+k)-.26);
  }
  w.art.site(key,foot,s=>{
    const {shell:b,detail:q}=s;
    const thick=base-low;
    for(let i=0;i<n;i++){
      const u=(i+.5)*step,h=rise*(i+1)/n;
      b.block(u,(h-thick)/2,0,step+.00018,h+thick,3.535,i%2?stone:0xab9678);
      q.block(i*step+.049,h-.071,0,.094,.127,3.605,edge);
      for(const d of pair){
        const z=1.644*d;
        b.block(u,h+.154,z,step+.009,.311,.279,ink);
        if(i%4===0){
          q.block(u,h+.588,z,.205,.917,.198,clay);
          q.block(u,h+1.064,z,.242,.062,.243,gold);
        }
      }
    }
    const px=run+1.909;
    b.block(px,(rise-thick)/2,0,3.824,rise+thick-.012,3.536,stone);
    b.block(px,rise-.089,0,3.824,.178,3.538,soft);
    for(const d of pair){
      const z=1.644*d;
      b.beam([0,.956,z],[run,rise+.956,z],.142,.141,red);
      b.beam([0,-.116,1.794*d],[run,rise-.116,1.794*d],.228,.234,edge);
      b.beam([0,-.447,1.781*d],[run,rise-.447,1.781*d],.146,.212,shadow);
      // Ряди кладки закінчуються вздовж діагоналі східців.
      for(let j=1;j<Math.ceil((rise+thick)/.636);j++){
        const y=rise-.642*j;
        const begin=Math.max(0,run*(y+.348)/rise);
        const len=run+3.813-begin;
        q.block(begin+len/2,y,1.773*d,len,.044,.058,shadow);
        for(let u=begin+(j%2 ? .801 : .235);u<run+3.778;u+=1.686){
          q.block(u,y-.31,1.774*d,.039,.614,.062,shadow);
        }
      }
      for(let i=1;i<=4;i++){
        const u=(i-.17)*run/4,h=rise*u/run-1.189;
        b.block(u,(h-thick)/2,1.817*d,.641,h+thick,.423,shadow);
        q.block(u,h,1.836*d,.808,.274,.617,soft);
        q.block(u,h-.263,1.838*d,.736,.161,.522,clay);
      }
      b.block(-.019,.648,z,.237,1.313,.236,ink);
      s.lamps.oval(0,1.562,z,.25,.355,.25,0xff963a,9);
      s.glow(0,1.492,z);
      q.drum(0,1.874,z,.116,.226,.139,gold,7);
      if(d<0&&key==='west-stairs'){
        for(let j=0;j<4;j++)b.block(run+3.591,rise+.427,-1.319+j*.875,.349,.856,.597,edge);
      }
    }
  },{yaw:r.ry,y:base});
  solid(w,r);
  const join=slope(point(turn.x-1.911,turn.y,turn.z),point(turn.x+1.911,turn.y,turn.z),3.535);
  solid(w,join);
  return [point(x+direction*apron,w.groundH(x+direction*apron,turn.z),turn.z),foot,end,turn];
}

function parapet(b,q,x,y,z,width,dir,slot){
  b.block(x,y+.244,z,width+.016,.494,.415,stone);
  if(!slot){
    b.block(x,y+.758,z,width*.588,.625,.421,soft);
    b.block(x,y+1.102,z,width*.656,.133,.516,shadow);
    q.block(x,y+.761,z+.226*dir,width*.129,.241,.046,ink);
  }
  q.block(x,y+.432,z+.219*dir,width*.972,.072,.062,edge);
}

function blocks(s,x,top,z,width,base,d){
  const {shell:b,detail:q}=s;
  b.block(x,top-.375,z,width,.411,.208,shadow);
  b.block(x,top-.178,z,width,.212,.31,edge);
  const rows=Math.floor(Math.min(11,top-base)/.646);
  for(let j=1;j<rows;j++){
    const y=top-.675-j*.646;
    q.block(x,y,z,width,.042,.054,shadow);
    for(let k=0;k<4;k++){
      const u=x+((k+(j%2 ? .771 : .288))/4-.5)*width;
      q.block(u,y+.314,z,.037,.644,.064,shadow);
      if((j+2*k)%6===1)q.block(u,y+.327,z+d*.027,.554,.471,.073,0xb6a185);
    }
  }
}

function turret(w,site,id,angle) {
  const {x,y,z}=site;
  const half=id===0?2.978:2.564;
  const base=heightNear(w,x,z,3.734).low-.58;
  const tower=w.art.site(id?'ridge-tower-'+id:'wall',site,(s,p)=>{
    const {shell:b,detail:q}=s;
    const h=y-base;
    b.block(0,-h/2,0,half*2,h-.056,half*2,stone);
    // Підпірні стіни бічних арок заходять у косий зріз сусіднього
    // прольоту. На повороті знизу не проглядає небо.
    for(const dir of pair){
      b.block(dir*(half+.169),-h/2-.397,0,.974,h-.597,half*2-.683,shadow);
      b.block(dir*(half+.186),-.651,0,.976,.312,half*2-.379,stone);
    }
    b.block(0,-.142,0,half*2+.368,.284,half*2+.368,edge);
    for(const d of pair){
      const face=half*d;
      blocks(s,0,0,face,half*2,base-y,d);
      s.at(0,0,0,d>0?0:PI,()=>{
        b.block(0,1.975,half-.177,2*half,3.977,.392,soft);
        b.block(0,.485,half+.051,half*2,.973,.289,shadow);
        for(const sign of pair){
          windowFrame(q,s.lamps,sign*1.032,2.075,half+.096,1.059,1.569,ink,p.window,true);
          q.block(sign*(half-.423),2.182,half+.076,.266,4.219,.267,clay);
          q.block(sign*(half-.423),3.604,half+.169,.46,.184,.539,gold);
        }
        b.block(0,3.943,half,2*half+.373,.379,.556,clay);
        b.block(0,4.195,half,2*half+.717,.214,.637,green);
        // Ліхтарі на фасаді вказують на вже пройдені брами.
        b.block(0,2.334,half+.229,.151,2.844,.131,clay);
        s.signal.oval(0,2.448,half+.429,.381,.531,.414,0xff8c32,9);
        for(const j of pair)q.drum(0,2.451+j*.457,half+.419,.229,.246,.186,gold,9);
      });
      s.at(face-.238*d,0,0,PI*.5*d,()=>{
        b.arch(0,2.219,0,1.588,.298,.492,[creamStone,stone],13,.806);
        for(const sign of pair){
          b.block(sign*(half+1.599)/2,2.02,0,half-1.591,4.039,.435,stone);
          b.block(1.776*sign,1.099,0,.321,2.341,.534,soft);
          b.block(1.756*sign,2.152,0,.429,.229,.614,creamStone);
          q.block(sign*2.087,.533,0,.148,1.364,.647,clay);
          b.panel([[sign*1.672,2.618],[sign*1.672,4.031],[sign*.435,4.031]],0,.402,stone);
        }
        b.block(0,3.934,0,2*half+.126,.449,.518,clay);
      });
    }
    const e=2*half;
    b.block(0,4.118,0,e+.877,.248,e+.877,green);
    for(let i=0;i<4;i++)s.at(0,0,0,i*PI/2,()=>{
      for(let j=-2;j<=2;j++){
        const x=j*1.076;
        q.block(x,3.82,half+.292,.27,.273,.802,red);
        q.block(x,3.924,half+.611,.336,.134,.491,gold);
      }
      q.block(0,3.918,half+.766,e+.992,.064,.109,gold);
    });
    roof(b,0,4.311,0,e+2.335,e+2.335,1.471,.456,p.roof,p.trim,.656);
    if(!id){
      b.block(0,6.016,0,3.086,.735,3.082,clay);
      roof(b,0,6.352,0,5.25,5.25,1.117,.381,green,gold,.394);
    }
    const peak=id?5.719:7.396;
    b.drum(0,peak+.257,0,.603,.818,.489,ink,8);
    s.signal.oval(0,peak+.922,0,.479,.827,.458,0xffc552,9);
    s.signal.ring(0,peak+.039,0,.771,.106,0xff9538,[PI/2,0,0],16);
    s.proximity=93;
    // Символ над головою та чаша біля ніг світяться разом.
    b.drum(0,3.586,0,.049,.043,.944,ink,8);
    s.lamps.oval(0,3.055,0,.377,.374,.377,0xffbb60,8);
    s.glow(0,3.029,0);
    s.signal.ring(0,.042,0,1.073,.056,0xffce36,[PI/2,0,0],25);
  },{yaw:angle,y});
  tower.indicator.material.color.setScalar(.119);
  tower.onSwitch=on=>tower.indicator.material.color.setScalar(on?1.946:.119);
  w.floors.push({x,z,ry:angle,w:2*half+.368,d:2*half+.368,top:y});
  w._addCollider(x,z,half+.025,y-.389,half);
  for(const d of pair)for(let i=-2;i<=2;i++){
    const c=Math.cos(angle),s=Math.sin(angle),a=i*(half-.402)*.5,v=d*(half-.435);
    w._addCollider(x+a*c+v*s,z-a*s+v*c,.475,y+4.325,.407);
  }
  return tower;
}
const creamStone=0xdfbd8f;

// Схил між двома плоскими площадками. Зубці розташовані відносно
// верхнього ребра, а не відносно висоти землі в середині прольоту.
function span(w,id,a,b){
  const seg=slope(a,b,4.031);
  const x1=-seg.w/2,x2=seg.w/2;
  const grade=seg.dy/seg.w;
  const h=x=>grade*(x+.5*seg.w);
  let low=Infinity;
  for(let i=0;i<Math.ceil(seg.w)+1;i++){
    const u=x1+i;
    for(const z of [-2,0,2])low=Math.min(low,w.groundH(seg.x+u*seg.c+z*seg.s,seg.z-u*seg.s+z*seg.c)-seg.top-.46);
  }
  w.art.site('rampart-'+id,seg,s=>{
    const {shell:o,detail:q}=s;
    const thickness=.221;
    const ends=(u,d)=>[u,h(u),2.057*d];
    const stripe=(batch,y,z,r,d,c)=>batch.beam([x1,h(x1)+y,z],[x2,h(x2)+y,z],r,d,c);
    const count=Math.max(2,Math.ceil(seg.w/1.94));
    const dx=seg.w/count;
    o.face([ends(x1,1),ends(x2,1),ends(x2,-1),ends(x1,-1)],soft);
    for(const x of [x1,x2]){
      const d=x===x1?1:-1;
      o.face([ends(x,-d),ends(x,d),[x,low,2.057*d],[x,low,-2.057*d]],stone);
    }
    for(const d of pair){
      const z=2*d;
      const side=[ends(x1,d),[x1,low,z],[x2,low,z],ends(x2,d)];
      o.face(d===1?side:side.reverse(),stone);
      stripe(o,-.433,z,thickness,.254,shadow);
      stripe(o,-.194,z,.213,.336,edge);
      stripe(q,-1.099,z,.09,.171,ink);
      for(let j=0;j<count;j++){
        const x=x1+(j+.5)*dx;
        if(j%4===0){
          const v=h(x)-1.08;
          o.block(x,(v+low)*.5,z,.628,v-low,.612,shadow);
          q.block(x,v-.541,z,.79,.331,.78,edge);
        }
        parapet(o,q,x,h(x),1.861*d,dx,d,(j+id)%4===0);
        const mid=h(x)-1.421;
        for(let l=0;l<Math.min(11,Math.floor((mid-low)/.614));l++){
          const y=mid-l*.614;
          q.block(x,y,z,dx+.008,.056,.158,shadow);
          q.block(x+(l%2?-.291:.261)*dx,y+.268,z,.043,.571,.146,shadow);
        }
      }
    }
    for(let i=0;i<count*2;i++){
      const x=x1+(i+.5)*dx*.5;
      q.block(x,h(x)+.006,0,.068,.018,3.719,i%4?stone:shadow);
    }
    s.proximity=88;
  },{yaw:seg.ry,y:seg.top});
  solid(w,seg);
}

function landing(w,key,center,lower,width){
  const {x,y,z}=center;
  const d=lower.z-z;
  const link=slope(point(x-width/2,y,z+d/2),point(x+width/2,y,z+d/2),d+.32);
  solid(w,link);
  w.art.site(key,center,s=>{
    const {shell:b}=s;
    s.footing(0,d/2,width,d+.36,-.094,stone);
    b.block(0,-.071,d/2,width+.041,.132,d+.361,soft);
    for(const k of pair){
      for(let j=0;j<4;j++)b.block(k*(width/2-.157),.41,d*(j+.5)/4,.324,j%2?1.073:.682,d*.243,stone);
    }
  },{y});
}

export function wallRidge(w,site,base){
  const {x,z}=site,top=base+7;
  const plan=w.wallPlan;
  const front=point(plan.west.x,top,z);
  const turn=point(front.x,top,plan.west.z);
  const entry=stair(w,'west-stairs',turn,-1,westRun);
  landing(w,'west-turn',front,turn,3.729);
  const first=point(x+9.5,top,z);
  const signals=[first];
  const towers=[turret(w,first,0,0)];
  const points=[...entry,front,first];
  const before=point(x-11,top,z),after=point(x+6.531,top,z);
  solid(w,slope(before,after,4));
  // Фундамент центральної частини входить до спільної сітки ландшафту.
  w.art.site('wall-walk',site,s=>{
    const {shell:b,detail:q}=s;
    b.block(-2.234,.053,0,17.533,.098,4.134,soft);
    for(const d of pair){
      blocks(s,-2.236,.014,2*d,17.529,-9.6,d);
      for(let j=0;j<10;j++){
        const x=-10.129+j*1.754;
        if(d>0&&j<3)continue;
        parapet(b,q,x,.064,1.773*d,1.749,d,false);
        if(j%3===1){
          b.block(x,-5.063,d*2,.711,8.558,.683,shadow);
          b.block(x,-1.305,d*2,.912,.429,.793,edge);
        }
      }
    }
    for(let j=0;j<18;j++)q.block(-10.51+.975*j,.108,0,.058,.015,3.544,stone);
  },{y:top-.103});
  let p=point(plan.first.x,top,plan.first.z);
  points.push(p);
  for(const [i,row] of plan.rows.entries()){
    const {dx,dz,gate}=row;
    const u=point(row.end.x,p.y,row.end.z);
    const len=length(p,u);
    const grade=heightNear(w,u.x,u.z,3.37).high+5.435;
    const angle=-Math.atan2(dz,dx);
    const lead=gate?2.54:0;
    u.y=Math.max(p.y-(len-lead)*.382,Math.min(p.y+(len-lead)*.382,grade));
    const end=gate?point(u.x-lead*dx/len,u.y,u.z-lead*dz/len):u;
    span(w,i,p,end);
    points.push(end);
    if(gate){
      const facing=i===2?-.0787:angle;
      signals.push(u);
      points.push(u);
      towers.push(turret(w,u,signals.length-1,facing));
      const next=point(row.next.x,u.y,row.next.z);
      points.push(next);
      p=next;
    }else p=u;
  }
  const last=point(plan.east.x,p.y,plan.east.z);
  points.push(last);
  // Трикутник між останньою косою брамою і прямим маршем
  // закриваємо містком. Опора продовжується до обох країв плит.
  const link=slope(point(p.x-.886,p.y,p.z),point(p.x+.784,p.y,p.z),3.533);
  w.floors.push(link);
  w.art.site('east-sill',link,s=>{
    s.shell.block(0,-.091,0,link.w,.213,link.d,edge);
  },{y:p.y-.009});
  const exit=stair(w,'east-stairs',last,-1,eastRun);
  points.push(exit[2],exit[1],exit[0]);
  const lengths=[0];
  for(let i=0;i<points.length;i++){
    const q=points[i];
    q.onWall=true;
    if(i>0)lengths.push(lengths[i-1]+length(points[i-1],q));
  }
  for(const q of signals)q.ridgeIndex=points.indexOf(q);
  w.ridge={points,towers,signals,lengths,entry:points[0],exit:points.at(-1),west:front,east:last};
}
