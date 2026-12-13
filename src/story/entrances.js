// Умови виходу з укриття змінюються за локацією. Гість надсилає
// натискання, переміщення та висоту бере хост зі звичайних позицій гравців.
import {t,interactKey} from '../i18n.js';
import {clamp} from '../utils.js';
import {buildEntrance,paintEntrance} from '../landscape/entrances.js';

const offsets={
  DEU:[[0,-2.61],[0,-8.13]],
  FRA:[[-2.65,-2.777]],
  PRT:[[-3.63,-2.875],[0,-2.875],[3.63,-2.875]],
  ITA:[[-3.66,-3.123],[0,-3.123],[3.66,-3.123]],
  SWE:[[3.9,-2.842],[0,-2.455]],
  JPN:[[0,-2.548]],
  CHN:[[-2.837,-3.037],[2.837,-3.037]],
};
const range=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const active=p=>p&&p.health>0;
const bit=i=>1<<i;
const pid=p=>p.pid||1;
const ingredient=i=>[t('помідори'),t('сир'),t('базилік')][i];

export function rescueEntrance(level,m,run) {
  const pattern=offsets[level.countryId];
  if(!pattern || !level.world.art)return null;
  const door=level.world.barnDoorCollider;
  return new Entrance(level,m,pattern.map(([dx,dz])=>({x:door.x+dx,z:door.z+dz})),run);
}

class Entrance {
  constructor(level,m,points,run) {
    this.level=level;
    this.id=level.countryId;
    this.m=m;
    this.points=points;
    this.door=level.world.barnDoorCollider;
    this.art=buildEntrance(level,points);
    this.order=(run+2)%3;
    this.air=0;
    this.stage=0;
    this.rev=0;
    this.holder=0;
    this.occupied=0;
    this.progress=0;
    this.heat=0;
    this.bounce=0;
    this.engaged=false;
    this.solo=[level.player];
    paintEntrance(this);
  }

  get current(){
    if(this.id==='PRT')return Math.max(0,this.points.findIndex((_,i)=>!(this.stage&bit(i))));
    if(this.id==='ITA')return 1;
    if(this.id==='CHN')return this.occupied&1?1:0;
    if(this.id==='SWE')return Number(this.heat>0);
    return this.id==='DEU'&&this.stage?1:0;
  }
  get target(){return this.points[this.current]}
  get title(){
    switch(this.id){
      case 'DEU':return this.stage?t('Відтягни трос до стрілок · {n}%',{n:Math.round(100*this.progress)})
        :t('Зачепи трос за лебідку');
      case 'FRA':return t('Стрибни на міхах пекарні · {n}/2',{n:this.stage});
      case 'PRT':return t('Розплутай сіті · торкнися буїв {n}/3',{n:(this.stage&1)+((this.stage>>1)&1)+((this.stage>>2)&1)});
      case 'ITA':return t('Замовлення кухарів · {food}',{food:ingredient(this.order)});
      case 'SWE':return !this.heat?t('Зігрійся біля вогнища'):t('Розтопи кригу біля дверей · {n} с',{n:Math.ceil(this.heat)});
      case 'JPN':return t('Завмри біля чайного дому · {n}/3',{n:Math.floor(this.progress*3)});
      case 'CHN':return this.stage?t('Стань на другу плиту'):t('Поклади сувої або займіть дві плити');
    }
  }

  status() {
    this.engaged=true;
    this.rev++;
    this.level.audio.checkpoint();
  }
  refresh(){paintEntrance(this)}
  tap(player,i,rev) {
    if(this.level.mirror||this.m.state!=='active'||this.m.opened||this.done||!active(player)
      ||rev!==this.rev||!Number.isInteger(i)||!this.points[i]||range(player.pos,this.points[i])>1.982)return;
    switch(this.id){
      case 'DEU':
        if(this.stage||i!==0)return;
        this.holder=pid(player);
        this.stage=1;
        break;
      case 'ITA':
        if(i!==this.order){
          const msg=t('Кухарям потрібні інші продукти. Спробуй ще раз!');
          if(this.level.net)this.level.net.toastTo(pid(player),msg);
          else this.level.bus.emit('toast',msg);
          return;
        }
        this.done=true;
        break;
      case 'CHN':
        if(this.stage||this.occupied===3)return;
        this.stage=bit(i);
        this.occupied|=this.stage;
        break;
      default:return;
    }
    this.status();
    this.refresh();
  }
  prompt(owner,input,allow) {
    const l=this.level,p=l.player;
    if(!active(p)||range(p.pos,this.door)>13)return;
    this.engaged=true;
    const i=this.points.findIndex(q=>range(p.pos,q)<1.747);
    let text=null,action=false;
    if(i>=0) {
      const k=interactKey();
      if(this.id==='DEU'&&!this.stage&&i===0)text=t('{k} · Зачепи трос',{k});
      if(this.id==='ITA')text=t('{k} · Подай {food}',{k,food:ingredient(i)});
      if(this.id==='CHN'&&!this.stage&&this.occupied!==3)text=t('{k} · Поклади сувої',{k});
      action=!!text;
      if(action&&allow&&input.pressed('KeyE')){
        if(l.mirror)l.net.sendUse('entry',{i,rev:this.rev});
        else this.tap(p,i,this.rev);
        input.justPressed.delete('KeyE');
      }
    }
    if(!action&&range(p.pos,this.door)<9.7)text=this.title;
    if(text){
      const control=action?'use':this.id==='FRA'&&i===0?'jump':'move';
      owner.prompt={text,control,hold:this.progress>0,progress:this.progress};
    }
  }
  update(owner,dt,input,allow){
    if(this.m.opened||this.m.state!=='active')return;
    this.prompt(owner,input,allow);
    this.bounce=Math.max(0,this.bounce-2.67*dt);
    if(this.level.mirror){this.refresh();return}
    const players=this.level.players||this.solo;
    const points=this.points;
    const available=p=>active(p)&&(pid(p)!==1||allow);
    const occupant=(q,r)=>players.find(pl=>available(pl)&&range(pl.pos,q)<r);
    const carrier=()=>players.find(p=>available(p)&&pid(p)===this.holder);
    if(this.id==='DEU'&&this.stage){
      const p=carrier();
      if(!p){
        this.stage=this.progress=this.holder=0;
        this.rev++;
      }else{
        this.progress=clamp((points[0].z-p.pos.z)/5.07,0,1);
        this.done=this.progress>=1;
      }
    }else if(this.id==='FRA'){
      let above=0;
      for(const p of players){
        if(!available(p)||range(p.pos,points[0])>1.662||this.done)continue;
        const height=p.pos.y-this.art[0].origin.y,b=bit(pid(p));
        if(height>.72)above|=b;
        else if(this.air&b){
          if(height>.349)above|=b;
          else if(this.bounce<.3){
            this.stage++;
            this.status();
            this.bounce=1;
            this.done=this.stage>=2;
          }
        }
      }
      this.air=above;
    }else if(this.id==='PRT'){
      for(let i=0;i<points.length;i++){
        if(this.stage&bit(i)||!occupant(points[i],1.53))continue;
        this.stage|=bit(i);
        this.status();
      }
      this.done=this.stage===7;
    }else if(this.id==='SWE'){
      const warm=occupant(points[0],1.604);
      if(warm&&(!this.heat||this.holder===pid(warm))){
        if(!this.heat)this.status();
        this.holder=pid(warm);
        this.heat=8;
      }else this.heat=Math.max(0,this.heat-dt);
      const p=carrier();
      if(!p)this.heat=0;
      if(this.heat&&range(p.pos,points[1])<1.799)this.progress=Math.min(1,this.progress+dt/1.716);
      this.done=this.progress===1;
    }else if(this.id==='JPN'){
      let p=carrier();
      if(!p||range(p.pos,points[0])>1.889)p=occupant(points[0],1.889);
      if(!p){
        this.holder=this.progress=0;
      }else if(!this.holder||pid(p)!==this.holder||range(p.pos,this.still)>.302){
        this.holder=pid(p);
        this.still={x:p.pos.x,z:p.pos.z};
        this.progress=0;
      }else{
        const before=Math.floor(3*this.progress);
        this.progress=Math.min(1,this.progress+dt/2.317);
        if(before!==Math.floor(3*this.progress))this.status();
        this.done=this.progress===1;
      }
    }else if(this.id==='CHN'){
      this.occupied=this.stage;
      for(let i=0;i<2;i++){
        const player=occupant(points[i],1.516);
        if(player&&player.pos.y<this.art[i].origin.y+.69)this.occupied|=bit(i);
      }
      this.progress=this.occupied===3?Math.min(1,this.progress+dt/.782):0;
      this.done=this.progress===1;
    }
    if(this.done)owner._releaseResidents(this.m);
    this.refresh();
  }
  pack(){
    return [this.rev,this.stage,this.holder,Math.round(this.progress*1000),Math.round(this.heat*10),this.occupied];
  }
  restore(data,full){
    if(!Array.isArray(data)||data.length!==6)return;
    const [rev,stage,holder,step,heat,occupied]=data;
    if(!full&&rev<this.rev)return;
    if(rev>this.rev&&!full){
      this.level.audio.checkpoint();
      if(this.id==='FRA')this.bounce=1;
    }
    this.rev=rev;
    this.stage=stage;
    this.holder=holder;
    this.progress=step/1000;
    this.heat=heat/10;
    this.occupied=occupied;
    this.refresh();
  }
}
