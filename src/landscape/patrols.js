// Вибираємо рознесені ділянки доріг своєї країни. Даємо пройти навчання,
// не дублюємо загони біля будівель. Без споживання RNG сюжетних подій.
export function patrolRoutes(w){
  const sites=w.map.sites, start=w.map.spawn;
  const avoid=[start,sites.rescue,sites.tower,sites.warehouse,sites.arena,sites.village];
  const rally=w.map.storySites?.village;
  const options=[];
  for(const [x,z,u,v] of w.roadSegs){
    const len=Math.hypot(u-x,v-z);
    const n=Math.max(1,Math.ceil(len/24));
    for(let i=0;i<n;i++){
      const t=(i+.5)/n;
      const a=x+t*(u-x),b=z+t*(v-z);
      if(Math.hypot(a,b)>w.map.bound-12||Math.hypot(a-start.x,b-start.z)<50
        ||w.inWater(a,b)||w.bridgeAt(a,b,3))continue;
      // Місце евакуації займають хвилі сюжету. Випадкова сторожа
      // не стоїть завчасно між врятованими дітьми та їхньою домівкою.
      if(rally&&Math.hypot(a-rally.x,b-rally.z)<rally.r+12)continue;
      options.push({x:a,z:b});
    }
  }
  const groups=[];
  for(let i=0;i<6;i++){
    let best=null,spread=-Infinity;
    for(const p of options){
      let min=Infinity;
      for(const q of avoid)min=Math.min(min,(q.x-p.x)**2+(q.z-p.z)**2);
      if(min>spread){spread=min;best=p}
    }
    if(!best||!spread)return null;
    groups.push([best.x,best.z,3]);
    avoid.push(best);
  }
  return groups;
}

// Пошук лише під час початкової розстановки. Після старту зберігаємо
// одну перевірену точку повернення для кожного охоронця.
export function freePost(w,x,z,radius,others,nid){
  const r=radius+.33, bound=w.map.bound-2;
  const d=Math.hypot(x,z);
  if(d>bound){x*=bound/d;z*=bound/d}
  // Казарма з’явиться лише після створення завдань.
  const {barracks,village}=w.map.storySites||{};
  const free=(u,v)=>{
    if(village&&Math.hypot(u-village.x,v-village.z)<village.r+1)return false;
    if(barracks&&Math.abs(u-barracks.x)<6.1+r&&Math.abs(v-barracks.z)<5.4+r)return false;
    if(u*u+v*v>bound*bound+.0001||w.inWater(u,v)||w.bridgeAt(u,v,1.5))return false;
    const h=w.groundH(u,v);
    if(w.floorAt(u,v,Infinity)>h+.28)return false;
    const p=w.collide(u,v,r,h,false);
    if(Math.abs(p.x-u)+Math.abs(p.z-v)>.001)return false;
    for(const o of others)if((o.x-u)**2+(o.z-v)**2<(o.rig.radius+r)**2)return false;
    for(const [bx,bz] of w.barrelSpots||[])if((bx-u)**2+(bz-v)**2<(r+.66)**2)return false;
    for(const pad of w.jumpPads)if((pad.x-u)**2+(pad.z-v)**2<(r+1.4)**2)return false;
    return true;
  };
  if(free(x,z))return {x,z};
  // Поворот першого променя свій для кожного персонажа, включно з роботами.
  for(let ring=1;ring<=20;ring++){
    const length=ring*1.169;
    const count=Math.min(32,ring*6+4);
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count+nid*2.399963;
      const u=x+Math.sin(a)*length,v=z+Math.cos(a)*length;
      if(free(u,v))return {x:u,z:v};
    }
  }
  return {x,z};
}
