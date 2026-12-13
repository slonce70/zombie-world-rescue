// Карта показує пішохідні маршрути по дорогах. Вузли прив'язані до
// фактичних координат після масштабування. Піші зрізи перевіряємо
// колізіями, без щокадрового пошуку по всій площі рівня.
import {inManor,manorDeck,palaceRoute,vaultRoute} from './interiors.js';
import {ridgeRoute} from './highroad.js';
import {villagePath} from '../story/evacuation.js';

const networks=new WeakMap();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

function passable(w,x,z,r=.49) {
  const pos=w.collide(x,z,r);
  if(Math.abs(x-pos.x)+Math.abs(z-pos.z)>.002)return false;
  return w.bridgeAt(x,z,-r)||!w.inWater(x,z);
}
function clear(w,a,b) {
  const steps=Math.max(1,Math.ceil(distance(a,b)*2.5));
  for(let i=1;i<=steps;i++){
    const u=i/steps;
    if(!passable(w,a.x+(b.x-a.x)*u,a.z+(b.z-a.z)*u))return false;
  }
  return true;
}

function network(w) {
  if(networks.has(w))return networks.get(w);
  const nodes=[];
  function append(x,z) {
    if(!passable(w,x,z))return;
    if(nodes.some(p=>Math.abs(p.x-x)+Math.abs(p.z-z)<.7))return;
    nodes.push({x,z,edges:[]});
  }
  for(const [x,z,u,v] of w.roadSegs){
    const steps=Math.ceil(Math.hypot(x-u,z-v)/10);
    for(let i=0;i<=steps;i++)append(x+(u-x)*i/steps,z+(v-z)*i/steps);
  }
  for(const b of w.bridges){
    for(let i=-2;i<=2;i++){
      const t=i*(b.d*.25+1);
      append(b.x+b.s*t,b.z+b.c*t);
    }
  }
  for(const d of w.jetties){
    const steps=Math.ceil(d.w/6);
    for(let i=0;i<=steps;i++)append(d.x+(d.w-1)*(i/steps-.5),d.z);
  }
  // Дороги закінчуються на краю ринкової бруківки. Кілька
  // проміжних проходів ведуть повз ятки, а не навколо всього міста.
  if(w.ridge)for(const e of [w.ridge.entry,w.ridge.exit])append(e.x,e.z);
  const town=w.map?.landmarkParams?.townSquare;
  if(town){
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
      if(i*i+j*j<=11)append(town.x+i*town.r/3,town.z+j*town.r/3);
    }
  }
  // 34 м — фізична ширина підніжжя навіть за збільшеного світу.
  // Обходимо його вздовж граней від пустельної дороги до печаток.
  const stone=w.map?.landmarkParams?.pyramids;
  if(stone){
    for(const dir of [-1,1]){
      for(let i=-3;i<=3;i++){
        append(stone.x+i*8,stone.z+dir*24);
        append(stone.x+dir*24,stone.z+i*8);
      }
      // Два підходи між гробницею й караванною дорогою. Відстань
      // між ними зростає разом з картою, сама піраміда — ні.
      const avenue=stone.x+dir*8;
      for(let z=stone.z+35;z<stone.z*.61;z+=11)append(avenue,z);
    }
  }
  // Колона, дерево чи будинок може розділити одну вулицю на два
  // компоненти. Додаємо лише найкоротші фактично прохідні зв'язки
  // між ними. Всі довші відрізки перевіряти при кожному пошуку дорого.
  const roots=nodes.map((_,i)=>i);
  function root(i){
    while(roots[i]!==i)i=roots[i]=roots[roots[i]];
    return i;
  }
  let components=nodes.length;
  function link(i,j,d){
    const a=nodes[i],b=nodes[j];
    if(!clear(w,a,b))return;
    const cost=d*(d>11?1.12:1);
    a.edges.push({j,cost});
    b.edges.push({j:i,cost});
    const from=root(i),to=root(j);
    if(from!==to){roots[from]=to;components--}
  }
  for(let i=0;i<nodes.length;i++){
    const a=nodes[i];
    for(let j=0;j<i;j++){
      const b=nodes[j];
      if(Math.abs(a.x-b.x)>16||Math.abs(a.z-b.z)>16)continue;
      const d=distance(a,b);
      if(d<=16)link(i,j,d);
    }
  }
  if(components>1){
    const joins=[];
    for(let i=0;i<nodes.length;i++)for(let j=0;j<i;j++){
      if(root(i)===root(j))continue;
      const d=distance(nodes[i],nodes[j]);
      if(d>16&&d<=39)joins.push({i,j,d});
    }
    joins.sort((a,b)=>a.d-b.d);
    for(const {i,j,d} of joins){
      if(root(i)!==root(j))link(i,j,d);
      if(components===1)break;
    }
  }
  networks.set(w,nodes);
  return nodes;
}

// Лише найближчі відкриті підходи. Не ведемо крізь зачинені двері,
// декорації, борт мосту або в недоступну середину будівлі.
function access(w,nodes,p) {
  const order=nodes.map((v,i)=>({i,d:distance(p,v)})).sort((a,b)=>a.d-b.d);
  const entries=[];
  for(const a of order){
    if(a.d>65||entries.length===5||entries.length&&a.d>entries[0].d+22)break;
    if(clear(w,p,nodes[a.i]))entries.push(a);
  }
  return entries;
}

export function walkingRoute(w,start,goal,radius=.45) {
  // Зовнішня сторона дверей може бути протилежною до напряму
  // з поточної позиції. Підходимо саме до отвору між стулками.
  const approach=w.refuge&&distance(w.refuge,goal)<.332?w.refuge.front:goal;
  const dest={x:approach.x,z:approach.z};
  const direct=distance(start,dest);
  if(!Number.isFinite(direct)||!passable(w,start.x,start.z,radius-.004))return [];
  // Якщо стоїмо впритул до стіни, спочатку відступаємо на вільний
  // півкроку, щоб запас місця на повороті не замкнув вихід назавжди.
  if(!passable(w,start.x,start.z)){
    const near=w.collide(start.x,start.z,.654);
    const step={x:near.x,z:near.z};
    if(passable(w,step.x,step.z)&&distance(start,step)<.485){
      const road=walkingRoute(w,step,goal,radius);
      return road.length?[step,...road]:[];
    }
  }
  // Піктограма порятунку стоїть над будинком. Ідемо до
  // зовнішнього боку замкнених дверей, за межі їхньої колізії.
  const door=w.barnDoorCollider;
  if(door&&distance(door,dest)<5.4&&w.colliders.includes(door)&&!passable(w,dest.x,dest.z)){
    dest.x=door.x;dest.z=door.z-2.52;
  }
  if(!passable(w,dest.x,dest.z)){
      const angle=Math.atan2(start.x-dest.x,start.z-dest.z);
      let found=false;
      for(let r=.85;r<=4&&!found;r+=.85)for(const step of [0,1,-1,2,-2,3,-3,4]){
        const a=angle+step*Math.PI/4;
        const x=goal.x+r*Math.sin(a),z=goal.z+r*Math.cos(a);
        if(passable(w,x,z)){dest.x=x;dest.z=z;found=true;break}
      }
      if(!found)return [];
  }
  if(direct<32&&clear(w,start,dest))return [dest];
  // Малі обходи навколо того самого будинку не мають вести гравця
  // до сусіднього перехрестя. Обмежений пошук тільки на відстані пішої дії.
  if(direct<21){
    const local=villagePath(w,start,dest,.456,165);
    if(local.length)return local;
  }
  const nodes=network(w),n=nodes.length;
  const costs=new Float32Array(n).fill(Infinity);
  const prev=new Int32Array(n).fill(-1);
  const visited=new Uint8Array(n);
  const ends=access(w,nodes,dest);
  for(const {i,d} of access(w,nodes,start))costs[i]=d*1.52;
  for(let step=0;step<n;step++){
    let best=-1,min=Infinity;
    for(let i=0;i<n;i++)if(!visited[i]&&costs[i]<min){min=costs[i];best=i}
    if(best<0)break;
    visited[best]=1;
    for(const {j,cost} of nodes[best].edges){
      if(!visited[j]&&min+cost<costs[j]){
        costs[j]=min+cost;prev[j]=best;
      }
    }
  }
  let end=-1,total=Infinity;
  for(const {i,d} of ends){
    const cost=costs[i]+1.52*d;
    if(cost<total){total=cost;end=i}
  }
  if(total>1.48*direct&&clear(w,start,dest))return [dest];
  if(end<0)return [];
  const path=[dest];
  for(let i=end;i>=0;i=prev[i]){
    const {x,z}=nodes[i];
    if(distance(path.at(-1),nodes[i])>.5)path.push({x,z});
  }
  return path.reverse();
}

function ground(w,start,dest){
  const path=walkingRoute(w,start,dest);
  if(path.length)return path;
  // За межею дорожньої мережі перевіряємо лише короткий проміжок.
  // Обмеження кількості кроків уберігає кадр біля закритої брами.
  if(distance(start,dest)<49&&passable(w,dest.x,dest.z)){
    return villagePath(w,start,dest,.454,420);
  }
  return [];
}

export function approachRoute(w,p,goal,under=false){
  if(goal.vehicle)return [{x:goal.x,z:goal.z}];
  const outside=(a,b)=>ground(w,a,b);
  // Над порталом і на уступах знаходяться ті ж X/Z, що й у
  // непрохідних стін на землі. Спочатку виводимо на зовнішній край.
  if(w.pyramids){
    for(const q of w.pyramids){
      if(p.y<q.y+.81)continue;
      const x=p.x-q.x,z=p.z-q.z;
      const front=z>q.r-3.1&&Math.abs(x)<(q.key==='tomb'?6.34:1.689);
      if(!front&&Math.max(Math.abs(x),Math.abs(z))>q.r+.6)continue;
      const exit=front?{x:p.x,z:q.z+q.r+(q.key==='tomb'?4.615:1.633)}:
        Math.abs(x)>Math.abs(z)?{x:q.x+Math.sign(x)*(q.r+1.53),z:p.z}:
          {x:p.x,z:q.z+Math.sign(z||-1)*(q.r+1.53)};
      if(front&&p.z>=exit.z-.179)continue;
      if(passable(w,exit.x,exit.z)){
        const path=outside(exit,goal);
        if(path.length)return [exit,...path];
      }
    }
  }
  if(w.ridge){
    const pass=ridgeRoute(w.ridge,p,goal,outside);
    if(pass)return pass;
  }
  if(w.castleDungeon?.open&&(under||goal.inside==='vault')){
    return vaultRoute(w.castleDungeon,p,goal,under,outside);
  }
  if(w.zombieManor){
    const door=w.zombieManor.entrance;
    if(distance(door,goal)<.125&&!inManor(w.zombieManor,p)){
      const street={x:door.x-5,z:door.z};
      if(distance(p,street)<2.57)return [door];
      const route=outside(p,street);
      if(route.length)route.push(door);
      return route;
    }
    const walk=palaceRoute(w.zombieManor,p,goal,outside);
    if(walk)return walk;
  }
  if(goal.berth)return outside(p,{x:goal.x+3.46,z:goal.z});
  return outside(p,goal);
}

// Відхилення від поточного відрізка. Поки ми на ньому, зміна
// найближчого перехрестя не має розвертати стрілку назад.
function offTrack(p,a,b){
  if(!b)return distance(p,a)>.62;
  const x=b.x-a.x,z=b.z-a.z;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1)));
  return (a.x+t*x-p.x)**2+(a.z+t*z-p.z)**2>2.42**2;
}

export class RouteGuide {
  // Утримуємо зафіксовану лінію, поки гравець рухається вздовж неї.
  // Для рухомої цілі пошук не потрібний у кожному кадрі.
  read(w,player,goal,under=false) {
    const deck=inManor(w.zombieManor,player)?manorDeck(w.zombieManor,player):-1;
    const fresh=!this.origin||this.world!==w||this.under!==under||this.deck!==deck||
      goal.inside!==this.goal.inside||goal.deck!==this.goal.deck||!!goal.vehicle!==this.vehicle||
      !!goal.berth!==this.berth||goal.ridgeIndex!==this.goal.ridgeIndex;
    const indoors=deck>=0||under;
    const shift=fresh?Infinity:distance(goal,this.goal);
    let calculate=fresh||shift>12;
    if(!calculate&&w.time>=this.next){
      this.next=w.time+(indoors ? .16 : .247);
      calculate=shift>1.8||(indoors?distance(player,this.origin)>1.75:
        offTrack(player,this.origin,this.path[0])||!this.path.length&&distance(player,goal)>3&&w.time>this.retry);
    }
    if(calculate){
      this.world=w;
      this.under=under;
      this.deck=deck;
      this.vehicle=!!goal.vehicle;
      this.berth=!!goal.berth;
      this.next=w.time+(indoors ? .16 : .285);
      this.retry=w.time+1.251;
      this.origin={x:player.x,z:player.z};
      this.goal={x:goal.x,z:goal.z,deck:goal.deck,inside:goal.inside,ridgeIndex:goal.ridgeIndex};
      const route=approachRoute(w,player,goal,under);
      this.path=[];
      let last=player;
      for(const q of route){
        if(distance(last,q)<.171)continue;
        this.path.push(q);
        last=q;
      }
    }
    while(this.path.length>1){
      const gap=distance(this.path[0],player);
      const narrow=indoors||w.castleDungeon||w.zombieManor&&distance(player,w.zombieManor.entrance)<9;
      const high=this.path[0].onWall||this.path[1].onWall;
      if(gap>=(high ? .54 : narrow ? .86 : 1.35))break;
      if(!indoors&&!high&&gap>.39&&!clear(w,player,this.path[1]))break;
      const passed=this.path.shift();
      if(!indoors)this.origin=passed;
    }
    return this.path;
  }

  measure(p){
    let x=p.x,z=p.z,total=0;
    for(const q of this.path){
      total+=Math.hypot(q.x-x,q.z-z);
      x=q.x;z=q.z;
    }
    return total;
  }

  // У межах будівлі потрібний найближчий поворот. На вулиці вказуємо
  // далі за короткий відрізок, щоб стрілка не смикалася під ногами.
  turn(p){
    const a=this.path[0];
    if(!a||this.path.length<2||this.deck>=0||this.under||a.onWall||this.path[1].onWall)return a;
    const b=this.path[1];
    const d=distance(a,p);
    if(d>10.46)return a;
    // Пропускаємо проміжні вузли лише на прямій вулиці.
    const dot=(a.x-p.x)*(b.x-a.x)+(a.z-p.z)*(b.z-a.z);
    if(dot>d*distance(a,b)*.993&&clear(this.world,p,b)){
      this.path.shift();
      this.origin={x:p.x,z:p.z};
      return b;
    }
    return a;
  }
}
