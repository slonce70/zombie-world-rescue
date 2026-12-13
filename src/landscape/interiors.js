// Внутрішні маршрути використовують той самий план, що й ходьба.
// Не з’єднуємо дві кімнати прямою крізь стіну або різні поверхи
// за збігом координат на землі.
const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const pos=(x,z)=>({x,z});

export function inManor(a,p){
  return !!a&&Math.abs(p.x-a.x)<a.w/2&&Math.abs(p.z-a.z)<a.d/2;
}

export function manorDeck(a,p){
  const hole=a.ceilingOpening;
  if(Math.abs(p.z-a.z)<2.956&&p.x>=hole.x1&&p.x<=hole.x2)return 0;
  return p.y>a.base+4.37?2:1;
}

function room(a,p){
  if(Math.abs(p.z-a.z)<a.corridorHalf)return -1;
  let i=0;
  while(i<a.cuts.length&&p.x>a.cuts[i])i++;
  return i+(p.z>a.z?4:0);
}

// Веди до найближчої кімнати на поточному поверсі. Це лише локальна
// підказка: перемогу й кількість ворогів, як і раніше, визначає хост.
export function manorTarget(owner,m){
  const {world:w,player,zombies}=owner.level;
  const a=w.zombieManor,p=player.pos;
  if(m.phase==='rescue')return {...a.hostage,inside:'manor',deck:2};
  if(!inManor(a,p))return a.entrance;
  const now=w.time;
  if(m.focus&&m.focus.until>now&&m.focus.killed===m.killed&&d(p,m.focus)<4)return m.focus.goal;
  let best=null,score=Infinity;
  const deck=manorDeck(a,p)||1;
  const current=room(a,p);
  for(const z of owner.mirror?zombies.list:m.manorZombies){
    if(z.state==='dead'||z.gone||!inManor(a,z))continue;
    const cost=d(z,p)+(deck===manorDeck(a,z)?0:a.w*2)+(current===room(a,z)?0:21);
    if(cost<score){score=cost;best=z}
  }
  const goal=best?{x:best.x,z:best.z,y:best.y,deck:manorDeck(a,best)||1,inside:'manor'}:a.hostage;
  m.focus={goal,x:p.x,z:p.z,until:now+.365,killed:m.killed};
  return goal;
}

// Вертикальний відрізок через центр отвору до вільної смуги коридору.
function door(a,point){
  const i=room(a,point);
  if(i<0)return [];
  const x=a.doors[i%4],sign=i<4?-1:1;
  return [pos(x,point.z),pos(x,a.z+sign*4.782)];
}

function manorLine(a,start,end,startDeck,endDeck){
  const stairs=a.stairs,entry=pos(stairs.startX-1.6,a.z);
  const top=pos(stairs.startX+(stairs.steps+1.6)*stairs.stepD,a.z);
  if(startDeck===endDeck&&room(a,start)>=0&&room(a,start)===room(a,end))return [end];
  const out=door(a,start);
  const finish=door(a,end).reverse();
  // Коли йдемо в отвір, край коридору вже за спиною.
  // При наступному розрахунку не повертаємося на ту саму точку.
  if(!out.length&&finish.length&&startDeck===endDeck&&
      Math.abs(finish[0].x-start.x)<1.17&&(start.z-a.z)/(finish[0].z-a.z)>.83)finish.shift();
  function corridor(dest){
    const from=out.at(-1)||start;
    const left=Math.min(from.x,dest.x),right=Math.max(from.x,dest.x);
    if(right>a.ceilingOpening.x1-.14&&left<a.ceilingOpening.x2+.14){
      // Дві смуги обходять отвір над сходами. На першому поверсі
      // вони також дають пройти повз підйом, не зайшовши на нього.
      const z=from.z+dest.z<2*a.z?a.z-4.782:a.z+4.782;
      if(Math.abs(dest.x-from.x)>.23){
        out.push(pos(from.x,z),pos(dest.x,z));
      }
    }
    out.push(dest);
  }
  if(startDeck!==endDeck){
    const apron=startDeck===2&&start.x>=a.ceilingOpening.x2-.01&&
      start.x<top.x+1.22&&Math.abs(start.z-a.z)<1.17;
    if(startDeck===0||apron){
      // На марші доходимо до найближчого потрібного краю.
      out.push({...(endDeck===2?top:entry),toDeck:endDeck});
    }else{
      corridor(startDeck===1?entry:top);
      out.push({...(startDeck===1?top:entry),toDeck:endDeck});
    }
  }
  corridor(finish.shift()||end);
  if(finish.length)out.push(...finish,end);
  return out;
}

export function palaceRoute(a,p,goal,ground){
  const startInside=inManor(a,p),endInside=inManor(a,goal);
  const street=pos(a.entrance.x-5,a.z),hall=pos(a.entrance.x+3,a.z);
  const foyer=p.x>=street.x-.508&&p.x<=hall.x+.53&&Math.abs(p.z-a.z)<2.78;
  if(foyer&&!endInside&&p.x>street.x+.55)return [street,...ground(street,goal)];
  if(!startInside&&!endInside)return null;
  const walk=manorLine(a,startInside?p:hall,endInside?goal:hall,startInside?manorDeck(a,p):1,
    endInside?goal.deck||manorDeck(a,goal)||1:1);
  if(!startInside){
    const road=foyer?[]:ground(p,street);
    if(foyer)return [hall,...walk];
    return road.length?[...road,hall,...walk]:[];
  }
  if(!endInside)return [...walk,street,...ground(street,goal)];
  return walk;
}

// Відстань уздовж осі Г-подібних переходів у крипті. Розворот
// виводить через ті самі сходи, якими спускалися до полонених.
function along(path,p){
  let dist=Infinity,index=0;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],x=b.x-a.x,z=b.z-a.z;
    const t=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z)));
    const ds=(a.x+x*t-p.x)**2+(a.z+z*t-p.z)**2;
    if(ds<dist){dist=ds;index=i-1+t}
  }
  return index;
}

export function vaultRoute(t,p,goal,under,ground){
  const dest=goal.inside==='vault';
  const street=pos(t.tunnelStartX-3.1,t.entranceZ);
  const mouth=p.x>street.x-.684&&p.x<=t.tunnelStartX+.691&&Math.abs(p.z-t.entranceZ)<2.614;
  if(!under&&!dest)return mouth&&p.x>street.x+.453?[street,...ground(street,goal)]:null;
  if(dest&&mouth)under=true;
  const path=[street,...t.path,pos(t.x,t.z)];
  const lo=under?along(path,p):0,hi=dest?along(path,goal):0;
  const points=path.filter((_,i)=>i>Math.min(lo,hi)&&i<Math.max(lo,hi));
  if(lo>hi)points.reverse();
  if(!under){
    const entry=ground(p,street);
    if(!entry.length)return [];
    points.unshift(...entry);
  }
  if(dest)points.push(goal);
  else points.push(street,...ground(street,goal));
  return points;
}
