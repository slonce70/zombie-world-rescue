// Три доріжки прив'язані до реальних арок Великого базару.
// Хост бачить, як кожен гравець штовхає край рулону. Довжина килима
// не зменшується, коли відійшов, і не залежить від кількості гравців.
import {t} from '../i18n.js';
import {clamp} from '../utils.js';

const full=255;
export class Rugs {
  constructor(m,market){
    this.m=m;
    this.lanes=market.lanes;
    this.values=[0,0,0];
    m.dest.ring.scale.setScalar(.385);
    m.dest.icon.scale.multiplyScalar(.765);
    m.dest.ring.visible=m.dest.icon.visible=false;
  }
  pack(){
    const a=this.values;
    return a[0]+(a[1]<<8)+(a[2]<<16);
  }
  apply(v){
    if(!Number.isSafeInteger(v)||v<0||v>0xffffff)return;
    for(let i=0;i<3;i++)this.values[i]=Math.max(this.values[i],(v>>(i*8))&255);
    this.paint();
  }
  finish(){
    this.apply(0xffffff);
  }
  paint(){
    let done=0,total=0;
    for(let i=0;i<3;i++){
      const n=this.values[i]/full,q=this.lanes[i];
      q.mat.visible=n>0;
      q.mat.scale.z=Math.max(.004,n);
      q.roll.visible=this.m.found===3&&n<1;
      q.roll.position.z=q.offset+q.length*n;
      q.roll.rotation.x=n*q.length/.216;
      q.floorMark.visible=q.roll.visible;
      if(n===1)done++;
      total+=n;
    }
    this.done=done;
    this.m.deliverProgress=total/3;
  }

  update(owner){
    const {level,mirror}=owner;
    const m=this.m;
    if(m.state!=='active'||m.found!==3||!m.dest.ring)return false;
    const p=level.player.pos;
    const players=level.players;
    let best=Infinity,index=0;
    const before=this.done||0;
    for(const [i,q] of this.lanes.entries()){
      if(this.values[i]>=full)continue;
      if(!mirror){
        this.roll(i,q,level.player);
        if(players)for(const other of players)if(other.pid!==1)this.roll(i,q,other);
      }
      const n=this.values[i];
      if(n===full)continue;
      const d=Math.hypot(p.x-q.x,p.z-q.z-n/full*q.length)-(n>0?2.36:0);
      if(d<best){best=d;index=i}
    }
    this.paint();
    if(!mirror&&before<this.done)level.audio.checkpoint();
    if(this.done===3)return true;
    const lane=this.lanes[index];
    const left=this.values[index]/full;
    const dx=Math.abs(p.x-lane.x),roll=lane.z+lane.length*left;
    const pulling=left>0&&dx<1.713&&Math.abs(p.z-roll)<1.879;
    const q=m.dest;
    q.x=lane.x;q.z=pulling?lane.z+lane.length:roll;q.y=lane.y;
    q.ring.visible=q.icon.visible=true;
    q.ring.position.set(q.x,q.y+.12,q.z);
    q.icon.position.set(q.x,q.y+2.251,q.z);
    m.title=pulling
      ?t('До арки · Килим {n} з 3 · {p}%',{n:this.done+1,p:Math.round(left*100)})
      :t('Підійди до рулону · Килими {n}/3',{n:this.done});
    if(pulling)owner.prompt={text:t('Іди за рулоном до арки'),hold:false,progress:left};
    return false;
  }

  roll(i,q,pl){
    if(!pl||pl.health<=0||Math.abs(pl.pos.y-q.y)>1.21||Math.abs(pl.pos.x-q.x)>1.518)return;
    const z=pl.pos.z-q.z;
    const n=this.values[i];
    if(!n){
      if(z>=-.762&&z<=1.19)this.values[i]=1;
      return;
    }
    // Не зараховуємо вихід з іншого боку або перестрибування
    // незакритої ділянки. Після втрати контакту повернись до краю.
    if(z>n/full*q.length+1.893||z<-.369)return;
    const v=z>=q.length-.97?full:clamp(Math.round((z+.39)*full/q.length),1,full-1);
    this.values[i]=Math.max(v,n);
  }
}
