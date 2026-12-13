import {t} from '../i18n.js';
import {inManor,manorDeck} from './interiors.js';

const TAU=Math.PI*2;
const amber='#ffc570',light='#ffe8b6',teal='#5fffd1';
const ink='#0b1c2b';

// Та сама точка входу для наведення і для наближеного плану. Зовні
// будівель гравець завжди бачить огляд країни.
export function roomAt({world:w,player:p}){
  const pos=p.pos,a=w.zombieManor,d=w.castleDungeon;
  if(a&&(inManor(a,pos)||Math.hypot(pos.x-a.entrance.x,pos.z-a.z)<10))return a;
  if(d?.open&&(p.inCastleDungeon||Math.hypot(pos.x-d.tunnelStartX,pos.z-d.entranceZ)<8))return d;
  return null;
}

function disc(c,x,y,r,color,outline=ink,line=3){
  c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill();
  c.strokeStyle=outline;c.lineWidth=line;c.stroke();
}
function text(c,x,y,label,color,px,align='center'){
  c.font='900 '+px+'px system-ui, sans-serif';
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(label,x,y);
}
function line(c,a,b,width,color){
  c.beginPath();c.moveTo(...a);c.lineTo(...b);
  c.lineWidth=width;c.strokeStyle=color;c.stroke();
}
function label(c,x,y,icon,color,major=false){
  const r=major?32:21;
  disc(c,x,y,r,ink,color,major?5:3);
  text(c,x,y+1,icon,color,major?35:25);
}

function manor(c,m,k,X,Z) {
  const x=m.x,z=m.z,left=x-m.w/2,right=x+m.w/2;
  const h=m.corridorHalf,half=m.d*.5;
  c.fillStyle='#775258';
  c.fillRect(X(left),Z(z-half),m.w*k,m.d*k);
  c.fillStyle='#434053';
  c.fillRect(X(left),Z(z-h),m.w*k,2*h*k);
  const wall=(a,b)=>line(c,a,b,6,'#efca98');
  for(const dir of [-1,1]){
    const f=z+dir*h,y=Z(f);
    const outer=Z(z+dir*half);
    const width=m.w/4;
    for(const [i,door] of m.doors.entries()){
      const x0=left+width*i;
      c.fillStyle=(i+(dir===1?1:0))%2?'#5c3945':'#67444c';
      c.fillRect(X(x0),Math.min(y,outer),k*width,Math.abs(y-outer));
      c.strokeStyle='#e49a712f';c.lineWidth=3;
      c.strokeRect(X(x0)+12,Math.min(y,outer)+12,k*width-24,Math.abs(y-outer)-24);
      const gap=Math.max(3.5*k,9);
      wall([X(x0),y],[X(door)-gap,y]);
      wall([X(door)+gap,y],[X(x0+width),y]);
      for(const d of [-1,1])line(c,[X(door)+gap*d,y-5],[X(door)+gap*d,y+5],5,amber);
    }
    for(const cut of m.cuts){
      wall([X(cut),y],[X(cut),Z(f+dir*1.5)]);
      wall([X(cut),Z(f+dir*8.5)],[X(cut),outer]);
    }
    wall([X(left),outer],[X(right),outer]);
    wall([X(right),outer],[X(right),Z(z)]);
    wall([X(left),outer],[X(left),Z(z+dir*3.5)]);
  }
  const holes=m.ceilingOpening;
  const x1=X(holes.x1),x2=X(holes.x2),height=Math.max(8*k,26);
  c.fillStyle='#b37447';
  c.fillRect(x1,Z(z)-height*.5,x2-x1,height);
  for(let i=0;i<8;i++){
    const u=x1+i*(x2-x1)/8;
    line(c,[u,Z(z)-height*.5],[u,Z(z)+height*.5],2.467,light);
  }

}

function tunnel(c,d,k,X,Z){
  const path=d.path.map(q=>[X(q.x),Z(q.z)]);
  const side=k*d.chamberSize;
  const len=8.4*k;
  const ax=X(d.tunnelStartX),y=Z(d.entranceZ);
  const roomX=X(d.x)-side/2,roomZ=Z(d.z)-side/2;
  c.lineJoin='round';
  for(const [r,tone] of [[16,'#a8c9ea'],[8,'#466989'],[0,'#274362']]){
    c.strokeStyle=tone;c.lineWidth=len+r;
    c.beginPath();c.moveTo(...path[0]);
    for(const p of path.slice(1))c.lineTo(...p);
    c.stroke();
    c.fillStyle=tone;c.fillRect(roomX-r*.5,roomZ-r*.5,side+r,side+r);
  }
  c.strokeStyle='#72a3c8';c.lineWidth=3;c.strokeRect(roomX+13,roomZ+13,side-26,side-26);
  for(const i of [1,-1])for(const j of [1,-1]){
    const x=X(d.x+i*(d.chamberSize*.5-2)),z=Z(d.z+j*(d.chamberSize*.5-2));
    disc(c,x,z,12,'#617c9e','#abc9df');
  }
  c.fillStyle='#8c5c37';c.fillRect(ax,y-len*.5,10*k,len);
  for(let i=0;i<d.stairCount;i++){
    const x=ax+i*10*k/d.stairCount;
    line(c,[x,y-len*.5],[x,y+len*.5],i%2?1.57:3,light);
  }
  text(c,ax+5*k,y-len*.5-31,t('Сходи'),light,28);
}

export function paintFloor(c,level,room,goal,route) {
  const {world:w,player:p}=level;
  const palace=room===w.zombieManor;
  const deck=palace?manorDeck(room,p.pos):0;
  const k=palace?710/Math.max(room.w,room.d):715/(40+room.chamberSize);
  const X=x=>palace?465+(x-room.x)*k:106+(x-room.tunnelStartX)*k;
  const Z=z=>palace?441+(z-room.z)*k:367+(z-room.entranceZ)*k;
  const inside=q=>palace?inManor(room,q):room.floorHeightAt(q.x,q.z)!=null;
  c.save();
  c.fillStyle='#11283a';c.fillRect(0,0,896,896);
  for(let i=0;i<20;i++){
    const t=i*46;
    line(c,[t,0],[t,896],1.23,'#ffffff0d');
    line(c,[0,t],[896,t],1.23,'#ffffff0d');
  }
  if(palace)manor(c,room,k,X,Z);
  else tunnel(c,room,k,X,Z);
  const view=level.missions.delegate||level.missions;
  const mission=view.get?.(palace?'manor':'castle');
  for(const chest of mission?.chests||[]){
    if(chest.opened||chest.floor+1!==(deck||1))continue;
    label(c,X(chest.x),Z(chest.z),'◆',amber);
  }
  for(const z of level.zombies.list){
    if(z.gone||z.state==='dead'||!inside(z))continue;
    if(palace?manorDeck(room,z)!==(deck||1):z.y>room.surfaceY-1)continue;
    disc(c,X(z.x),Z(z.z),7.4,'#ff836e','#411e27',2.24);
  }
  const activeOut=goal&&!inside(goal);
  const exit=palace?room.entrance:room.path[0];
  // За сходами маршрут продовжиться на іншому поверсі. Не показуємо
  // заручника чи вихід там, де в дійсності закрита кімната.
  const next=palace&&route.find(q=>q.toDeck);
  const pin=next?null:activeOut?exit:goal;
  if(route.length){
    c.beginPath();c.moveTo(X(p.pos.x),Z(p.pos.z));
    for(const q of route){
      if(activeOut&&!inside(q)){c.lineTo(X(exit.x),Z(exit.z));break}
      c.lineTo(X(q.x),Z(q.z));
      if(q===next)break;
    }
    c.lineJoin='round';c.lineCap='round';
    c.strokeStyle=ink;c.lineWidth=15;c.stroke();
    c.strokeStyle=teal;c.lineWidth=8;c.stroke();
    c.strokeStyle='#fcffcf';c.lineWidth=3.63;c.setLineDash([14,18]);c.stroke();c.setLineDash([]);
  }
  if(pin)label(c,X(pin.x),Z(pin.z),activeOut?'↤':goal.icon||'◆',teal,true);
  if(palace){
    const stairs=room.ceilingOpening;
    const center=X((stairs.x1+stairs.x2)/2),y=Z(room.z);
    const color=next?teal:light;
    const title=next?(next.toDeck===2?'↗ ':'↙ ')+t('Поверх {n}',{n:next.toDeck}):t('Сходи');
    c.font='900 29px system-ui, sans-serif';
    const width=c.measureText(title).width+29;
    const x=Math.max(width*.5+14,center);
    line(c,[center,y-16],[center,y-52],6,ink);
    line(c,[center,y-16],[center,y-52],3,color);
    c.beginPath();c.roundRect(x-width/2,y-95,width,48,13);
    c.fillStyle=ink;c.fill();c.strokeStyle=color;c.lineWidth=3;c.stroke();
    text(c,x,y-70,title,color,29);
  }
  for(const pl of level.net?.remotes?.values()||[])if(pl.pos&&inside(pl.pos)&&
    (palace?manorDeck(room,pl.pos)===(deck||1):pl.pos.y<room.surfaceY-.72))
    disc(c,X(pl.pos.x),Z(pl.pos.z),13,teal);
  c.save();c.translate(X(p.pos.x),Z(p.pos.z));c.rotate(-p.yaw);
  c.beginPath();c.moveTo(0,-29);c.lineTo(22,21);c.lineTo(0,13);c.lineTo(-22,21);
  c.closePath();c.fillStyle='#ffefb6';c.strokeStyle=ink;c.lineWidth=5;c.fill();c.stroke();c.restore();
  text(c,75,45,'↑ N',amber,29);
  text(c,855,46,palace?(deck?t('Поверх {n}',{n:deck}):t('Сходи')):t('Крипта'),light,30,'right');
  if(!palace){
    text(c,448,148,t('Підземелля замку'),snow,47);
    text(c,448,728,activeOut?t('До виходу'):t('До зали полонених'),teal,32);
  }
  const unit=palace?25:10;
  line(c,[56,861],[56+k*unit,861],6,'#ffd989');
  text(c,56,831,unit+' '+t('м'),light,25,'left');
  c.restore();
}
const snow='#e1ecff';
