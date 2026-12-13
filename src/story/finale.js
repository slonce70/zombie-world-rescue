// Кульмінації шести історій. За завершення і збереження відповідає
// той самий слот кампанії. Клієнт передає тільки дію, рішення приймає хост.
import { t, interactKey } from '../i18n.js';
import { eventArt, paintEvent } from '../landscape/events.js';
import { clamp } from '../utils.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const within=(p,q,r)=>distance(p.pos,q)<r;

function locations(w) {
  switch(w.art.id){
    case 'ESP': return w.map.parade;
    case 'PRT': {
      const d=w.quay;
      return [.163,.816,.407].map(t=>({x:d.left+t*d.w,z:d.z}));
    }
    case 'ITA': return w.map.spouts;
    case 'SWE': {
      const ice=w.iceZone;
      const path=[[.65,-.31],[.128,-.764],[-.583,-.383],[-.371,.197],[.426,.282],[.213,.781]];
      return path.map(([x,z],i)=>{
        const next=path[Math.min(path.length-1,i+1)],prev=path[Math.max(0,i-1)];
        return {x:ice.x+x*ice.r,z:ice.z+z*ice.r,yaw:Math.atan2(next[0]-prev[0],next[1]-prev[1])};
      });
    }
    case 'JPN':{
      const center=w.layout.warehouse;
      return [{x:center.x+4.687,z:center.z-11.141}];
    }
    case 'CHN':{
      const {x,z}=w.layout.warehouse;
      return [{x:x+7.13,z:z-14.274,yaw:-2.23},{x:x+.013,z:z-19.298,yaw:0},
        {x:x-7.13,z:z-13.769,yaw:1.04}];
    }
    default:return null;
  }
}

export function countryFinale(level,m,run) {
  if(!level.world.art)return null;
  const points=locations(level.world);
  return points?new Finale(level,m,run,points):null;
}

class Finale {
  constructor(level,m,run,points) {
    this.level=level;this.id=level.countryId;
    this.m=m;
    this.points=points;
    this.step=0;
    this.phase=0;
    this.started=false;
    this.rev=0;
    this.mask=run%2?0b011110:0b100111;
    this.progress=0;
    this.total=this.id==='JPN'?3:points.length;
    this.lengths=points.slice(1).map((q,i)=>distance(q,points[i]));
    this.length=this.lengths.reduce((sum,v)=>sum+v,0);
    this.sites=eventArt(this);
    m.icon=({ESP:'🎆',PRT:'⚓',ITA:'⛲',SWE:'❄️',JPN:'🥋',CHN:'🏮'})[this.id];
    m.title=this.title;
    paintEvent(this,true);
  }

  get title() {
    const n=this.step;
    switch(this.id){
      case 'ESP':return t('Проведи святковий віз · {n}%',{n:Math.floor(this.phase*100)});
      case 'PRT':return t('Лови вантажі на причалі · {n}/3',{n});
      case 'ITA':return t('Злети крізь водяні кільця · {n}/3',{n});
      case 'SWE':return t('Льодовий слалом · {n}/6',{n});
      case 'JPN':return t('Перестрибни три хвилі · {n}/3',{n});
      case 'CHN':return t('Поверни вартових до міток · {n}/3',{n});
    }
  }

  get index() {
    if(this.id==='CHN')return Math.max(0,this.points.findIndex((q,i)=>this.facing(i)!==0));
    return Math.min(this.step,this.points.length-1);
  }

  get target() {return this.id==='ESP'?this.cart():this.points[this.index]}

  facing(i) {return this.mask>>(2*i)&3}

  cart(){
    const remaining=this.phase*this.length;
    let along=remaining;
    for(let i=0;i<this.lengths.length;i++){
      const len=this.lengths[i];
      if(along>len&&i<this.lengths.length-1){along-=len;continue}
      const a=this.points[i],b=this.points[i+1];
      const u=clamp(along/len,0,1);
      const dx=b.x-a.x,dz=b.z-a.z;
      return {x:a.x+dx*u,z:a.z+dz*u,yaw:Math.atan2(dx,dz)};
    }
    return this.points.at(-1);
  }

  turn(player,i,revision) {
    if(this.id!=='CHN'||this.level.mirror||this.m.state!=='active'||revision!==this.rev||
       !player||player.health<=0||!Number.isInteger(i)||i<0||i>=3||!this.facing(i)||
       !within(player,this.points[i],3.311))return;
    const shift=2*i;
    this.mask=(this.mask&~(3<<shift))|(((this.facing(i)+1)%4)<<shift);
    this.step=this.points.reduce((count,_,j)=>count+Number(!this.facing(j)),0);
    this.rev++;
    this.level.audio.landmark?.('CHN',this.step);
  }

  cue(owner,input,allow) {
    const l=this.level,p=l.player,q=this.target;
    const close=within(p,q,10);
    let text='',hold=false,progress=0;
    switch(this.id){
      case 'ESP':
        if(close)text=within(p,q,6)?t('Супроводжуй віз до площі'):t('Повернись у коло навколо воза');
        break;
      case 'PRT':
        if(this.started&&within(p,q,l.world.quay.w+4)){
          progress=Math.min(1,this.phase);hold=true;
          text=within(p,q,2.426)?t('Залишайся в колі до приземлення'):t('Біжи до позначки на причалі');
        }
        break;
      case 'ITA':
        if(close)text=t('Наступи на струмінь і тримайся в центрі');
        break;
      case 'SWE':
        if(close)text=t('Пройди крізь підсвічені ворота');
        break;
      case 'JPN':
        if(close){
          hold=true;
          progress=clamp(this.phase/.788,0,1);
          text=!within(p,q,3.124)?t('Стань у зелене коло перед барабаном'):
            this.phase>.655&&this.phase<1.064?t('Стрибай зараз!'):t('Стрибай, коли хвиля наблизиться до кола');
        }
        break;
      case 'CHN': {
        const i=this.points.findIndex((point,index)=>this.facing(index)&&within(p,point,3.251));
        if(i<0)break;
        text=t('{k} · Сумісти золоту стрілку з бірюзовою',{k:interactKey()});
        if(allow&&p.health>0&&input.pressed('KeyE')){
          if(l.mirror)l.net.sendUse('guardian',{i,rev:this.rev});
          else this.turn(p,i,this.rev);
          input.justPressed.delete('KeyE');
        }
      }
    }
    if(text){
      const jump=this.id==='JPN'&&this.phase>.655&&this.phase<1.064&&within(p,q,3.124);
      owner.prompt={text,hold,progress,control:jump?'jump':this.id==='CHN'?'use':'move'};
    }
  }

  update(owner,dt,input,allow){
    const l=this.level,w=l.world;
    this.cue(owner,input,allow);
    if(l.mirror){
      paintEvent(this,false,dt);
      return false;
    }
    const players=l.players||[l.player],target=this.target;
    const near=(r,condition)=>players.some(p=>p.health>0&&(p!==l.player&&p.pid!==1||allow)
      &&within(p,target,r)&&(!condition||condition(p)));
    const previous=this.step;
    if(this.id==='ESP'){
      if(near(6.018)){
        this.phase=Math.min(1,this.phase+dt*4.642/this.length);
        if(this.phase>=1)this.step=this.total;
      }
    }else if(this.id==='PRT'){
      if(near(6.4))this.started=true;
      if(this.started){
        const fall=2.411+w.quay.w*.072;
        this.phase+=dt/fall;
        if(this.phase>=.944&&near(2.426,p=>Math.abs(p.pos.y-w.quay.top)<2.441)){
          this.step++;this.phase=0;
        }else if(this.phase>=1.28)this.phase=0;
      }
    }else if(this.id==='ITA'){
      const y=this.sites[this.index].origin.y;
      if(near(2.182,p=>p.pos.y-y>3.873&&p.pos.y-y<7.523))this.step++;
    }else if(this.id==='SWE'){
      if(near(2.684))this.step++;
    }else if(this.id==='JPN'){
      if(near(3.124))this.started=true;
      if(this.started){
        const before=this.phase;
        this.phase+=dt/2.39;
        if(before<.666&&this.phase>=.666)l.audio.landmark?.('JPN',this.step);
        if(this.phase>=.786&&this.phase<1.122&&near(3.124,p=>p.pos.y-w.walkH(p.pos.x,p.pos.z)>.53)){
          this.step++;this.phase=0;
        }else if(this.phase>=1.224)this.phase=0;
      }
    }
    if(previous!==this.step){
      this.rev++;
      l.audio.checkpoint();
    }
    const progress=this.id==='ESP'?this.phase:this.step/this.total;
    if(this.progress===0&&progress>0){
      owner.pendingWaves.push({t:2.7,n:4,onlyWalkers:true,site:{...target,r:9}});
    }
    this.progress=progress;
    paintEvent(this,false,dt);
    return this.step>=this.total;
  }

  pack(){return [this.rev,this.step,Math.round(this.phase*10000),this.mask,Number(this.started)]}

  apply(row,full) {
    if(!Array.isArray(row)||row.length!==5||!row.every(Number.isFinite)||(!full&&row[0]<this.rev))return;
    const [rev,step,t,mask,started]=row;
    if(!full&&step>this.step)this.level.audio.checkpoint();
    this.rev=rev;
    this.step=clamp(step|0,0,this.total);
    this.phase=clamp(t/10000,0,1.3);
    this.mask=(mask|0)&63;
    this.started=!!started;
    paintEvent(this,full);
  }

  refresh(instant=false){paintEvent(this,instant)}
}
