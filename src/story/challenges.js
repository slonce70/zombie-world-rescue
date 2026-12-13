// Місцеві сценарії другої цілі. Ідентифікатор етапу та нагорода лишаються
// у DynamicMissions. Тут лише дії у світі. В мережі стан змінює хост.
import * as T from 'three';
import { t, interactKey } from '../i18n.js';
import { clamp } from '../utils.js';
import { PI, TAU, pair } from '../landscape/shapes.js';
import { lantern, bellBody } from '../landscape/towers.js';

const chimes=[0xff6639,0x44cdff,0xffdb46];
const wheelMasks=[3,2,6];
const keys=['ESP','PRT','ITA','SWE','JPN','CHN'];
const origin=(p,dx,dz)=>({x:p.x+dx,z:p.z+dz});
const near=(p,q,r)=>Math.hypot(p.x-q.x,p.z-q.z)<r;
const note=n=>['Ⅰ','Ⅱ','Ⅲ'][n];

// Найкоротша підказка для трьох з’єднаних водогонів. Кожне колесо
// перевертає два сусідні заслони або тільки середній.
function nextValve(mask) {
  for(const plan of [1,2,4,3,5,6,7]){
    let water=mask;
    for(let i=0;i<3;i++)if(plan&(1<<i))water^=wheelMasks[i];
    if(water===7)return Math.log2(plan&-plan);
  }
  return 0;
}

function makeDevice(s,id,i) {
  const b=s.shell, o=s.detail, p=s.district.style;
  if(id==='ESP'){
    for(const j of pair)b.block(j*.865,1.363,0,.137,2.911,.21,p.wood);
    b.block(0,2.706,0,2.089,.237,.366,p.wood);
    s.movable=s.part('chime',[0,2.537,0],g=>bellBody(g,.59+i*.091,0xf5a239));
    s.signal.block(0,2.751,.199,1.839,.152,.113,chimes[i]);
    for(let k=0;k<=i;k++)o.block((k-i*.5)*.331,3.027,0,.211,.395,.235,chimes[i]);
  }
  if(id==='ITA'){
    b.block(0,.66,0,.45,1.418,.52,0x857469);
    b.block(0,1.249,0,1.347,.269,.688,0xa05d39);
    s.movable=s.part('valve',[0,.978,.462],g=>{
      g.ring(0,0,0,.562,.085,0xbc3b27,0,14);
      for(let j=0;j<3;j++)g.block(0,0,0,1.116,.094,.084,0xd99051,[0,0,PI*j/3]);
      g.drum(0,.491,.145,.116,.116,.313,0xffbf34,7,[PI/2,0,0]);
    });
    s.signal.drum(0,2.052,0,.206,.206,1.389,0x5cdfff,12);
    for(const k of pair)o.drum(0,2.061+k*.681,0,.294,.306,.16,p.wood,10);
    for(let j=0;j<=i;j++)o.block((j-i*.5)*.219,1.634,.232,.091,.322,.081,0xffd675);
  }
  if(id==='JPN'){
    b.drum(0,.219,0,.462,.677,.456,0x5d5a62,8);
    b.block(0,1.235,0,.19,2.061,.193,p.wood);
    b.block(0,2.306,0,1.464,.168,.261,p.accent);
    b.drum(0,2.586,0,.062,.987,.464,p.roof,4,PI/4);
    lantern(s,0,1.691,.437,.463,0xffae35,true);
    s.signal.drum(0,.453,0,.471,.492,.087,0xff8151,10);
  }
  if(id==='SWE'||id==='CHN'){
    const cold=id==='SWE',r=cold?3.083:7.8;
    const ring=s.part('circle',[0,.111,0],g=>{
      g.ring(0,0,0,r,.077,cold?0x70ffda:0xffae37,[PI/2,0,0],48);
      for(let k=0;k<16;k++){
        const angle=k*TAU/16;
        g.block(r*Math.sin(angle),.027,r*Math.cos(angle),.111,.048,.566,cold?0x98efff:0xffd075,angle);
      }
    },new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.883,depthWrite:false}),false);
    s.zone=ring;
    if(cold){
      s.signal.drum(0,1.147,0,.311,.025,.541,0x53eedd,5);
      s.signal.drum(0,1.711,0,.025,.311,.613,0x53eedd,5);
      s.group.matrixAutoUpdate=true;
    }
  }
}

function makeShip(s,i) {
  const {shell:b,detail:q}=s;
  const color=i?0xf24535:0x146e9e;
  for(const side of pair) {
    b.block(0,.698,side*.894,4.087,1.122,.224,color,[side*.28,0,0]);
    b.block(0,1.286,side*1.07,4.191,.139,.264,0xffe6ba);
    b.beam([2.042,1.206,side*1.058],[3.164,1.391,0],.207,.293,0xffefcf,7);
    b.beam([2.029,.541,side*.87],[3.164,.658,0],.845,.232,color);
    q.ring(-1.122,1.04,side*1.157,.316,.095,0xff7229);
  }
  b.block(0,.423,0,4.238,.689,1.617,0x563339);
  b.block(-1.954,.857,0,.289,.942,1.813,color);
  b.drum(0,3.062,0,.063,.133,5.786,0x57352c,8);
  b.panel([[.146,1.671],[2.465,1.989],[.132,5.617]],0,.078,0xfff1cc);
  b.panel([[-1.85,1.761],[-.139,1.826],[-.126,4.575]],0,.084,color);
  s.signal.block(-.537,5.618,0,1.091,.555,.108,0x58ffbc);
  s.animate=t=>{s.group.rotation.z=.049*Math.sin(1.261*t+i);s.group.position.y=s.origin.y+.069*Math.sin(t*1.321+i)};
  s.group.matrixAutoUpdate=true;
}

// Порт розташовано на східному березі. Обидві цілі лежать на осі
// справжнього русла, навіть якщо гравець змінює розмір світу.
function ships(w) {
  const rv=w.rivers[0], segment=rv.segs[1];
  return [.124,.795].map((t,i)=>{
    const x=segment[0]+(segment[2]-segment[0])*t,z=segment[1]+(segment[3]-segment[1])*t;
    const site=w.art.site('ship-'+i,{x,z},s=>makeShip(s,i),{y:rv.level,yaw:i?-.23:.45});
    const dx=x-w.layout.tower.x,dz=z-w.layout.tower.z;
    return {x,z,site,bearing:Math.atan2(dx,dz),distance:Math.hypot(dx,dz)};
  });
}

export function countryChallenge(level,mission,run) {
  if(!keys.includes(level.countryId)||!level.world.art||level.operation||level.expedition
    ||level.playground||level.game._forceMissionSet)return null;
  return new Challenge(level,mission,run);
}

class Challenge {
  constructor(level,mission,run) {
    this.level=level;
    this.id=level.countryId;
    this.m=mission;
    this.tower=level.world.art.sites.get('tower');
    this.step=0;
    this.rev=0;
    this.mask=0;
    this.dial=0;
    this.holder=0;
    this.lastHit=-1;
    this.flashAt=-99;
    this.waves=0;
    this.charge=0;
    this.route=[];
    this.active=false;
    const w=level.world, c=w.layout.tower;
    switch(this.id){
      case 'ESP':
        this.order=(run%2?[2,1,0,1]:[0,2,1,2]);
        this.route=[-4.9,0,4.9].map(x=>origin(c,x,7.63));
        this.m.icon='🔔';
        break;
      case 'PRT':
        this.ships=ships(w);
        this.route=[mission.repairPoint];
        this.m.icon='🔆';
        break;
      case 'ITA':
        this.route=[-7.25,0,7.25].map(x=>origin(c,x,5.81));
        this.m.icon='💧';
        break;
      case 'SWE':
        this.route=[origin(c,0,7.25)];
        this.m.icon='🌌';
        break;
      case 'JPN':
        this.route=w.map.lanternRoute.map(v=>({...v})).concat([mission.repairPoint]);
        this.m.icon='🏮';
        break;
      case 'CHN':
        this.ridge=w.ridge;
        this.route=[origin(c,0,9.221)];
        this.m.icon='🔥';
        break;
    }
    this.devices=this.id==='PRT'?[]:this.route.map((pt,i)=>{
      const s=w.art.site('device-'+i,pt,s=>makeDevice(s,this.id,i),{range:160});
      return s;
    });
    this.rotation=0;
    this.refresh();
  }

  get index() {
    if(this.id==='ESP')return this.order[this.step]??0;
    if(this.id==='ITA')return nextValve(this.mask);
    if(this.id==='JPN')return Math.min(this.route.length-1,Math.max(0,this.step-(this.holder?0:1)));
    return 0;
  }

  get target() {return this.route[this.index]}

  // Гравець обирає, куди його веде карта. Інші учасники можуть
  // паралельно тримати вогонь унизу або пройти з ним через брами.
  get highGate(){return this.ridge?.signals[2-this.step]}
  get guidance(){return this.viaRidge&&this.highGate||this.target}
  get alternate(){return this.viaRidge?this.target:this.highGate}

  get title() {
    switch(this.id){
      case 'ESP': return t('Мелодія дзвонів · {n}/4 · {bell}',{n:this.step,bell:note(this.index)});
      case 'PRT': return t('Наведи світло на вітрильники · {n}/2',{n:this.step});
      case 'ITA': return t('Наповни три водогони · {n}/3',{n:[1,2,4].filter(k=>k&this.mask).length});
      case 'SWE': return t('Іди за сяйвом · {n}%',{n:Math.floor(this.m.progress*100)});
      case 'JPN': return t('Пронеси вогонь · {n}/{total}',{n:this.step,total:this.route.length});
      case 'CHN': return this.viaRidge?
        t('Пройди крізь брами · {n}/3',{n:this.step}):
        t('Захисти вогонь · {n}% або обери стіну на карті',{n:Math.floor(this.m.progress*100)});
    }
  }

  get bearing() {return -2.29+1.861*(.5-.5*Math.cos(this.dial))}
  get aligned() {
    const ship=this.ships?.[this.step];
    return !!ship&&Math.abs(this.bearing-ship.bearing)<.159;
  }

  refresh() {
    const w=this.level.world;
    this.active=this.m.state==='active';
    this.tower.tracking=this.active&&(this.id==='CHN'||this.id==='PRT');
    this.tower.stage=this.m.progress;
    if(this.ridge){
      for(const [i,tower] of this.ridge.towers.entries()){
        const passed=this.m.state==='done'||2-i<this.step;
        tower.setActive(passed);
        if(!passed)tower.indicator.material.color.setScalar(this.active&&2-i===this.step?1.417:.119);
      }
    }
    if(this.id==='SWE'){
      const point=this.route[0];
      point.x=w.layout.tower.x+Math.sin(this.dial)*7.25;
      point.z=w.layout.tower.z+Math.cos(this.dial)*7.25;
      this.devices[0].group.position.set(point.x,w.groundH(point.x,point.z),point.z);
    }
    if(this.id==='PRT'){
      this.tower.angle=this.bearing;
      const ship=this.ships[Math.min(this.step,1)];
      this.tower.pitch=Math.atan2(this.tower.origin.y+13.96-ship.site.origin.y-2.37,ship.distance);
      this.tower.sweep.material.color.setHex(this.aligned?0x9fffc5:0xfff2d3);
      for(let i=0;i<2;i++)this.ships[i].site.setActive(i<this.step);
    }
    for(let i=0;i<this.devices.length;i++){
      const s=this.devices[i];
      const used=this.m.state==='done'||(this.id==='ITA'?!!(this.mask&(1<<i)):this.id==='JPN'?i<this.step:false);
      const bright=used||this.active&&i===this.index&&this.id!=='ITA';
      s.setActive(bright);
      if(s.zone)s.zone.visible=this.active;
      if(s.indicator){
        s.indicator.visible=!s.zone||this.active;
        if(!bright&&this.id==='JPN')s.indicator.material.color.setScalar(.119);
      }
      if(s.movable){
        const age=w.time-this.flashAt;
        if(this.id==='ESP')s.movable.rotation.z=this.lastHit===i?.79*Math.sin(age*10.4)*Math.exp(-age*1.78):0;
        else s.movable.rotation.z=lerpRotation(s.movable.rotation.z,used?PI:.19);
      }
    }
  }

  signal(i) {
    this.rev++;
    this.lastHit=i;
    this.flashAt=this.level.world.time;
    this.level.audio.landmark?.(this.id,i);
    this.refresh();
  }

  // Клієнт передає лише номер важеля та останній побачений стан.
  // Друга одночасна дія не скасовує першу в тому ж кадрі.
  tap(pid,pos,i,rev) {
    if(this.level.mirror||this.m.state!=='active'||this.m.progress>=1||rev!==this.rev
      ||!Number.isInteger(i)||i<0||i>=this.route.length||!near(pos,this.route[i],2.96))return;
    if(this.id==='ESP'){
      if(this.index!==i){
        this.level.bus.emit('toast',t('Наступний дзвін · {bell}',{bell:note(this.index)}));
        return;
      }
      this.m.progress=++this.step/this.order.length;
    }else if(this.id==='ITA'){
      this.mask^=wheelMasks[i];
      this.m.progress=[1,2,4].filter(k=>k&this.mask).length/3;
    }else if(this.id==='JPN'&&!this.holder&&i===this.index){
      this.holder=pid;
      if(!this.step)this.step++;
      this.m.progress=this.step/this.route.length;
    }else return;
    this.signal(i);
  }

  // Один і той самий виклик формує підказку для обох ролей. Введення
  // гравця не перехоплюємо під час паузи, магазину або загибелі.
  control(owner,input,allow) {
    const l=this.level, pos=l.player.pos;
    const k=interactKey();
    let text='',hold=false,progress=this.m.progress;
    const n=this.route.findIndex(q=>near(pos,q,2.91));
    if(n>=0){
      if(this.id==='ESP')text=t('{k} · Дзвін {bell}   Наступний {next}',{k,bell:note(n),next:note(this.index)});
      if(this.id==='ITA')text=t('{k} · Поверни вентиль {wheel} · {state}',{k,wheel:note(n),state:[1,2,4].map(bit=>this.mask&bit?'●':'○').join(' ')});
      if(this.id==='JPN'&&!this.holder&&n===this.index)text=t('{k} · Візьми вогонь',{k});
      if(this.id==='PRT'){
        if(l.mirror&&l.net)l.net.holdE=true;
        hold=true;
        text=this.aligned?t('Відпусти {k} · Промінь у цілі',{k}):t('Тримай {k} · Відпусти на зеленому',{k});
        progress=clamp(1-Math.abs(this.bearing-(this.ships[this.step]?.bearing??0))/1.08,0,1);
      }
      if(text&&!hold&&allow&&input.pressed('KeyE')&&l.player.health>0){
        if(l.mirror)l.net.sendUse('localTask',{i:n,rev:this.rev});
        else this.tap(1,pos,n,this.rev);
        input.justPressed.delete('KeyE');
      }
    }
    if(this.id==='SWE'&&near(pos,this.target,10))text=t('Залишайся в рухомому колі');
    if(this.id==='CHN'&&near(pos,this.target,13))text=this.blocked?t('Зачисть коло біля вогню'):t('Тримай оборону всередині кола');
    if(this.highGate&&near(pos,this.highGate,7.37)&&Math.abs(this.highGate.y-pos.y)<2.06){
      text=t('Пройди крізь світле коло');
      progress=this.step/3;
    }
    if(text){
      owner.prompt={text,hold,progress,control:this.id==='SWE'||this.id==='CHN'?'move':'use'};
      if(this.id==='PRT'&&this.ships[this.step]){
        const project=angle=>clamp((angle+2.29)/1.861,0,1);
        owner.prompt.aim={target:project(this.ships[this.step].bearing),
          bearing:project(this.bearing),aligned:this.aligned};
      }
    }
  }

  update(owner,dt,input,allow) {
    const l=this.level;
    this.refresh();
    this.control(owner,input,allow);
    if(l.mirror)return;
    const local=l.player;
    const players=l.players||[local];
    const alive=p=>p&&p.health>0&&(p!==local&&p.pid!==1||allow);
    const pid=p=>p.pid||1;
    const dist=(q,r)=>players.find(p=>alive(p)&&near(p.pos,q,r));
    if(this.id==='PRT'&&this.step<2){
      const sailor=players.find(p=>alive(p)&&near(p.pos,this.target,2.96)
        &&(pid(p)===1?input.down('KeyE'):p.holdE)&&(!this.holder||pid(p)===this.holder));
      if(sailor){
        this.holder=pid(sailor);
        this.dial=(this.dial+dt*(this.aligned?.275:.943))%TAU;
      }else if(this.holder){
        const last=players.find(p=>pid(p)===this.holder);
        this.holder=0;
        if(alive(last)&&near(last.pos,this.target,2.96)&&this.aligned){
          this.step++;
          this.m.progress=this.step/2;
          this.signal(this.step-1);
        }
      }
    }else if(this.id==='JPN'&&this.holder){
      const carrier=players.find(p=>pid(p)===this.holder);
      const outside=carrier&&l.world.inWater(carrier.pos.x,carrier.pos.z)&&!l.world.bridgeAt(carrier.pos.x,carrier.pos.z)
        &&carrier.pos.y<l.world.rivers[0].level+.15;
      if(!carrier||carrier.health<=0||outside){
        this.holder=0;this.rev++;
        l.bus.emit('toast',t('Вогонь згас · Повернись до останнього ліхтаря'));
      }else if(near(carrier.pos,this.target,3.24)){
        this.m.progress=++this.step/this.route.length;
        this.signal(this.step-1);
      }
    }else if(this.id==='SWE'){
      if(dist(this.target,3.128)){
        this.charge=Math.min(11,this.charge+dt);
        this.m.progress=this.charge/11;
        this.dial=this.m.progress*TAU*.837;
      }
    }else if(this.id==='CHN'){
      const q=this.highGate;
      if(q){
        const who=players.find(p=>alive(p)&&near(p.pos,q,1.634)&&Math.abs(q.y-p.pos.y)<.934);
        if(who){
          if(pid(who)===1)this.viaRidge=true;
          this.step++;
          this.charge=Math.max(this.charge,this.step*4);
          this.m.progress=this.charge/12;
          this.signal(3-this.step);
          if(this.step<3)l.bus.emit('toast',t('🏮 Вежі на стіні · {n}/3',{n:this.step}));
        }
      }
      this.blocked=l.zombies.list.some(z=>!z.gone&&z.state!=='dead'&&near(z,this.target,7.76));
      if(dist(this.target,7.894)&&!this.blocked){
        this.charge=Math.min(12,this.charge+dt);
        this.m.progress=this.charge/12;
      }
    }
    for(const [index,threshold] of [1/6,.53].entries()){
      if(this.m.progress<threshold||this.waves&(1<<index))continue;
      this.waves|=1<<index;
      owner.pendingWaves.push({t:index?2.16:1.75,n:index?5:4,onlyWalkers:!index,site:{...this.target}});
      l.audio.horde();
      l.bus.emit('toast',t('👂 Чуєш гарчання? Приготуйся! ⚠️'));
    }
    if(this.m.progress>=1){
      l.world.setTowerFixed();
      l.netEv('tower');
      owner._complete(this.m.id);
      this.holder=0;
      owner.prompt=null;
    }
    this.refresh();
  }

  pack() {
    return [this.rev,this.step,this.mask,Math.round(this.dial*10000),this.holder,this.lastHit,this.blocked?1:0];
  }

  apply(data,full) {
    if(!Array.isArray(data)||data.length!==7||!data.every(Number.isFinite))return;
    const [rev,step,mask,dial,holder,hit,blocked]=data;
    if(!full&&rev<this.rev)return;
    if(!full&&rev>this.rev&&hit>=0){
      this.flashAt=this.level.world.time;
      this.level.audio.landmark?.(this.id,hit);
    }
    this.rev=rev;
    this.step=clamp(step|0,0,this.id==='PRT'?2:this.id==='ESP'?4:this.id==='CHN'?3:this.route.length);
    this.mask=mask&7;
    this.dial=clamp(dial/10000,0,TAU);
    this.holder=holder|0;
    this.lastHit=hit|0;
    this.blocked=!!blocked;
    this.refresh();
  }
}

function lerpRotation(angle,to) {return angle+(to-angle)*.18}
