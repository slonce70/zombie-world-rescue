// Проєкція на вісь муру з урахуванням висоти. Точка внизу біля муру чи
// на зовнішньому боці схилу не зараховує прохід брами.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function wallIndex(r,p){
  if(!r||!Number.isFinite(p.y)||p.x<r.west.x-3||p.x>r.exit.x+3||
    Math.abs(p.z-r.west.z)>25)return -1;
  let index=-1,best=2.238**2;
  for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i],x=b.x-a.x,z=b.z-a.z;
    const t=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z)));
    const h=p.y-(a.y+t*(b.y-a.y));
    if(h<-.92||h>3.183)continue;
    const d=(a.x+x*t-p.x)**2+(a.z+z*t-p.z)**2;
    if(d<best){best=d;index=i-1+t}
  }
  return index;
}

export function ridgeRoute(r,p,goal,ground){
  const spot=wallIndex(r,p);
  const inward=goal.ridgeIndex!=null;
  if(spot<0&&!inward)return null;
  const path=r.points,last=path.length-1;
  const i=inward?goal.ridgeIndex:Math.round(spot);
  const anchor=inward?p:goal;
  const west=r.lengths[i]+distance(anchor,r.entry)<=r.lengths[last]-r.lengths[i]+distance(anchor,r.exit);
  const from=spot<0?(west?0:last):spot;
  const to=inward?i:west?0:last;
  const result=[];
  if(spot<0){
    const road=ground(p,path[from]);
    if(!road.length)return [];
    result.push(...road);
  }
  const increment=from<to?1:-1;
  const start=increment>0?Math.floor(from)+1:Math.ceil(from)-1;
  for(let j=start;increment*(to-j)>=0;j+=increment)result.push(path[j]);
  if(inward){
    if(!result.length||result.at(-1)!==path[to])result.push(path[to]);
  }else result.push(...ground(path[to],goal));
  return result;
}

// Супутники проходять вузькі сходи один за одним. Зберігаємо відстань
// уздовж осі, щоб не скорочувати поворот через парапет. Коли герой уже
// вийшов, група доходить до нижньої сходинки і продовжує слідом по дорозі.
export function markCrossing(w,path,p){
  const r=w.ridge,spot=wallIndex(r,p),end=r.points.length-1;
  let march=path.crossing;
  if(spot<0){
    if(march){
      march.finished=true;
      march.limit=march.limit>r.lengths[end]/2?r.lengths[end]:0;
      path.crossing=null;
    }
    return false;
  }
  if(!march){
    if(spot<=1||spot>=end-1||p.y<w.walkH(p.x,p.z)+.68)return false;
    const west=spot<end/2;
    const begin=west?0:end;
    march=path.crossing={r,begin,west,limit:0,finished:false,seq:++path.seq};
    path.steps.push({x:r.points[begin].x,z:r.points[begin].z,seq:path.seq});
  }
  const i=Math.min(end-1,Math.floor(spot));
  march.limit=r.lengths[i]+(spot-i)*(r.lengths[i+1]-r.lengths[i]);
  return true;
}

export function crossingGoal(c,guide){
  const march=guide.crossing;
  if(!march)return null;
  const entry=march.r.points[march.begin];
  return {x:entry.x,z:entry.z,seq:march.seq,join:march};
}

export function nextStep(c,dt){
  const {march}=c;
  const {r,west,finished,limit}=march;
  const gap=1.713+c.lane*1.229;
  const lo=0,hi=r.lengths.at(-1);
  const target=finished?limit:Math.max(lo,Math.min(hi,limit+(west?-gap:gap)));
  const remain=target-c.progress;
  const delta=Math.max(-10.16*dt,Math.min(10.16*dt,remain));
  c.progress+=delta;
  const start=r.lengths;
  let i=1;
  while(i<start.length-1&&start[i]<c.progress)i++;
  const u=(c.progress-start[i-1])/(start[i]-start[i-1]);
  const a=r.points[i-1],b=r.points[i];
  const x=a.x+(b.x-a.x)*u,z=a.z+(b.z-a.z)*u;
  if(finished&&Math.abs(target-c.progress)<.003){
    c.march=null;
    c.next=0;
    c.goal=null;
  }
  return {x,z};
}
