// Місця на поромі й у повітряній кулі. Один розрахунок позицій для
// власної камери, моделей інших гравців та їхніх улюбленців.
import {lerp,smoothstep} from '../utils.js';

const pierX=[2.876,4.252,4.94,3.564];
const deckX=[-1.621,0,.931,-.811];
export function riderPoint(m,pid,out,k=m.transfer,center=m.ship.position){
  const index=(pid-1)&3;
  const team=(m.riderMask&(m.riderMask-1))!==0;
  const x=lerp(team?pierX[index]:3.6,team?deckX[index]:0,k);
  const z=-.43*(team?1:smoothstep(.02,.238,k))*(1-smoothstep(.781,.991,k));
  out.set(center.x+x,m.waterY+1.1,center.z+z);
}

export function riding(level,pid,pos,pet=false){
  const mask=1<<pid,m=level.ferryRide,f=level.balloonRide;
  if(m&&m.riderMask&mask){
    riderPoint(m,pid,pos);
    if(pet){
      const sign=m.phase==='returning'?1:-1;
      // При переході через борт улюбленець притискається до власника.
      // На широкій палубі виходить вперед до носа.
      pos.z+=sign*.81*smoothstep(.524,.991,m.transfer);
      pos.y+=.697*(1-smoothstep(.52,.92,m.transfer));
    }
    return true;
  }
  if(f&&f.riders&mask){
    const seat=pet?f.pets[pid-1]:f.seats[pid-1];
    pos.copy(seat);
    return true;
  }
  return false;
}

export function liftPlayer(player,x,y,z){
  const dx=x-player.pos.x,dy=y-player.pos.y,dz=z-player.pos.z;
  player.pos.set(x,y,z);
  const camera=player.camera.position;
  camera.x+=dx;camera.y+=dy;camera.z+=dz;
  if(player._camInit){
    player._camPos.x+=dx;player._camPos.y+=dy;player._camPos.z+=dz;
  }
  if(!player.firstPerson)player.rig.group.position.copy(player.pos);
  player.vel.set(0,0,0);
  player.onGround=true;
}

export function basketPoints(w,craft,f,off){
  const {x,y,z}=craft.g.position;
  const theta=craft.g.rotation.y,c=Math.cos(theta),s=Math.sin(theta);
  for(let i=0;i<4;i++){
    const dx=i%2 ? .512 : -.512,dz=i<2?-.523:.523;
    const target=f.seats[i],pet=f.pets[i];
    for(const slot of [target,pet]){
      const lateral=slot===pet?dx*2.311:dx;
      const ex=lerp(x+c*lateral+s*dz,x+2.089+dx,off);
      const ez=lerp(z+c*dz-s*lateral,z+dz*1.435+(slot===pet ? .656 : 0),off);
      const by=y+.41+Math.sin(craft.g.rotation.z)*lateral;
      slot.set(ex,off>0?lerp(by,w.walkH(ex,ez),off):by,ez);
    }
  }
}
