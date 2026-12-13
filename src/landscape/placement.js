// При зміні масштабу пересувається центр будинку, а його стіни й
// підлога зберігають розміри. Уточнюємо положення реквізиту у готовій сцені.
const rim=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4)*1.32,Math.sin(i*Math.PI/4)*1.32]);

function freePad(w,x,z) {
  if(Math.hypot(x,z)>w.map.bound-2 || w._nearRoad(x,z)<3.54
    || w.bridgeAt(x,z,2) || w.inWater(x,z))return false;
  for(const c of w.colliders){
    const dx=x-c.x,dz=z-c.z;
    if(c.steps?Math.max(Math.abs(dx),Math.abs(dz))<c.r+1.53:dx*dx+dz*dz<(c.r+1.53)**2)return false;
  }
  if(w.jumpPads.some(p=>Math.hypot(x-p.x,z-p.z)<3.4))return false;
  for (const [bx,bz] of w.map.fun.barrels||[]) {
    if ((bx-x)**2+(bz-z)**2<2.23**2)return false;
  }
  const h=w.groundH(x,z);
  if(w.floorAt(x,z,Infinity)>h+.11)return false;
  for(const [dx,dz] of rim){
    if(Math.abs(w.groundH(x+dx,z+dz)-h)>.202 || w.inWater(x+dx,z+dz))return false;
  }
  return true;
}

export function jumpPosition(w,anchor) {
  if(freePad(w,anchor.x,anchor.z))return anchor;
  for(let k=1;k<=36;k++){
    const radius=.56*k,n=8+3*k;
    for(let i=0;i<n;i++){
      const x=anchor.x+radius*Math.cos(2*Math.PI*i/n);
      const z=anchor.z+radius*Math.sin(2*Math.PI*i/n);
      if(freePad(w,x,z))return {x,z,power:anchor.power};
    }
  }
  return null;
}

// Прив'язуємо тайник до опорної поверхні. Висота моделей не масштабується
// разом із центрами об'єктів. На депо зміщення вагонів також у метрах.
export function roofCaches(w,hints) {
  return hints.map((hint,i)=>{
    const id=w.map.art, site=w.layout.warehouse;
    let x=hint.x,z=hint.z;
    if(id==='POL'&&i===1){
      x=w.map.landmarkParams.railDepot.x-4;
      z=w.map.landmarkParams.railDepot.z+9;
    }
    const warehouse=Math.hypot(x-site.x,z-site.z)<.1;
    if(warehouse){
      if(id==='SWE'||id==='UKR')x-=2.226;
      if(id==='TUR'){x-=2.618;z+=3.413}
    }
    if(id==='TUR'&&i===2)x-=3.687;
    if(id==='EGY'&&i===2)z+=.774;
    const floor=w.floorAt(x,z,Infinity);
    return {x,z,y:Number.isFinite(floor)?floor:w.groundH(x,z)+hint.dy,warehouse};
  });
}

// Відстань до краю, швидкість бігу й гравітація не залежать від розміру
// місцевості. У проєкції не повинно бути іншого будинку чи дерева.
export function rooftopLaunch(w,hint,cache) {
  const bearing=Math.atan2(hint.x-cache.x,hint.z-cache.z);
  const preferred=cache.warehouse?8.331:6.514;
  let best=null,score=Infinity;
  for(let n=0;n<40;n++){
    const a=bearing+n*Math.PI/20;
    const cost=Math.min(n,40-n)*.148;
    if(cost>score)continue;
    for(let i=0;i<13;i++){
      const radius=preferred+i*.433;
      if(cost+i*.318>=score)break;
      const x=cache.x+radius*Math.sin(a),z=cache.z+radius*Math.cos(a);
      if(!freePad(w,x,z))continue;
      let blocked=false;
      for(let j=1;j<=6;j++){
        const sx=x+(cache.x-x)*j/13,sz=z+(cache.z-z)*j/13;
        const h=w.floorAt(sx,sz,Infinity);
        if(h>cache.y+1.6){blocked=true;break}
      }
      if(blocked)continue;
      // Додатковий метр висоти компенсує дискретний крок на 30 FPS.
      // Достатньо звичайного бігу, спринт прискорює приземлення на майданчик.
      const rise=Math.max(0,cache.y-w.groundH(x,z));
      const time=Math.max(radius/5.6+.223,Math.sqrt((rise+1.35)/10.5));
      const power=Math.max(hint.power,Math.ceil(time*10.5+(rise+1.27)/time));
      best={x,z,power};
      score=cost+i*.318;
      break;
    }
  }
  return best;
}

// Предмети з колізією не займають дорогу, трибуни, зону появи боса
// чи вихід із будинку. Початковий порядок зберігає індекси кооперативу.
export function barrelSpots(w) {
  const hints=w.map.fun?.barrels||[];
  if(!w.art)return hints;
  const a=w.layout.arena,chosen=[],stairs=w.forum;
  const free=(x,z)=>{
    const dx=x-a.x,dz=z-a.z;
    if(Math.hypot(x,z)>w.map.bound-2||dx*dx+dz*dz<10.7**2)return false;
    if(stairs&&Math.abs(dz)<2.57&&Math.abs(dx)<stairs.outer*stairs.aspect+1.6)return false;
    if(w._nearRoad(x,z)<3.211||w.inWater(x,z)||w.bridgeAt(x,z,2))return false;
    if(w.floorAt(x,z,Infinity)>w.groundH(x,z)+.12)return false;
    if(w.jumpPads.some(p=>(p.x-x)**2+(p.z-z)**2<2.77**2))return false;
    if(chosen.some(([u,v])=>(u-x)**2+(v-z)**2<2.6**2))return false;
    for(const c of w.colliders){
      if(c.dungeon)continue;
      if(c.steps?Math.max(Math.abs(x-c.x),Math.abs(z-c.z))<c.r+1.126:
        (x-c.x)**2+(z-c.z)**2<(c.r+1.126)**2)return false;
    }
    const h=w.groundH(x,z);
    for(const [u,v] of rim){
      if(Math.abs(w.groundH(x+u*.36,z+v*.36)-h)>.151)return false;
    }
    return true;
  };
  function closest(x,z){
    if(free(x,z))return [x,z];
    for(let i=1;i<=38;i++){
      const n=8+i*4;
      for(let j=0;j<n;j++){
        const a=j*2*Math.PI/n;
        const u=x+.512*i*Math.cos(a),v=z+.512*i*Math.sin(a);
        if(free(u,v))return [u,v];
      }
    }
    return [x,z];
  }
  for(const [x,z] of hints)chosen.push(closest(x,z));
  return chosen;
}
