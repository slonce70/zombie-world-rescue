import * as THREE from 'three';
import {toonMat, bakeGroupMeshes} from '../renderkit.js';
import {setAnim, updateRig} from '../characters.js';
import {lerp, smoothstep} from '../utils.js';
import {Batch,PI,pair} from './shapes.js';
import {liftPlayer,riderPoint} from './cabin.js';

function fallback(ship){
  // Пором Босфору. Гострий ніс дивиться вздовж +Z, як у _setShipPosition.
  // Рубка позаду, середина палуби вільна для гравців і пасажирів.
  const part = (geo, color, x, y, z) => {
    const mesh = new THREE.Mesh(geo, toonMat(color));
    mesh.position.set(x, y, z);
    ship.add(mesh);
    return mesh;
  };
  const box = (w, h, d, color, x, y, z) => part(new THREE.BoxGeometry(w, h, d), color, x, y, z);
  const cream = 0xfff0cf, sea = 0x15516a, red = 0xd74536, brass = 0xf6be55;
  const outline = new THREE.Shape();
  outline.moveTo(-2.45, 4.7);
  outline.lineTo(-2.56, -2.7);
  outline.quadraticCurveTo(-2.4, -4.15, 0, -4.9);
  outline.quadraticCurveTo(2.4, -4.15, 2.56, -2.7);
  outline.lineTo(2.45, 4.7);
  outline.closePath();
  for (const [y, depth, color] of [[0, 0.65, sea], [0.65, 0.25, red], [0.9, 0.24, cream], [1.14, 0.18, 0xba7a44]]) {
    const geo = new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false, curveSegments: 4 });
    part(geo.rotateX(-Math.PI / 2), color, 0, y, 0);
  }
  box(3.6, 2.05, 3, cream, 0, 2.34, -2.58);
  box(3.94, 0.22, 3.4, sea, 0, 3.46, -2.58);
  for (const side of [-1, 1]) {
    for(const dir of pair){
      for(const post of [.846,1.945,3.028])box(.07,.72,.07,cream,side*2.3,1.68,post*dir);
      box(.12,.12,2.23,brass,side*2.3,2.05,dir*1.946);
    }
    const ring = part(new THREE.TorusGeometry(0.43, 0.13, 7, 16), red, side * 2.4, 1.66, 1.6);
    ring.rotation.y = Math.PI / 2;
    for (const dz of [-0.43, 0.43]) box(0.29, 0.22, 0.25, cream, side * 2.4, 1.66, 1.6 + dz);
  }
  part(new THREE.CylinderGeometry(0.37, 0.45, 1.35, 12), brass, 0, 4.17, -3);
  part(new THREE.CylinderGeometry(0.43, 0.43, 0.28, 12), sea, 0, 4.85, -3);
  box(0.09, 2.8, 0.09, sea, 0, 4.89, -1.55);
  box(1.38, 0.83, 0.05, red, 0.71, 5.79, -1.55);
  bakeGroupMeshes(ship, { castShadow: true, receiveShadow: true });
}

export function launchFerry(world){
  const ship=new THREE.Group(), windows=new THREE.Group();
  if(world.scenery?.name==='bosphorus')world.scenery.place(ship,'ferry');
  else fallback(ship);
  const pane=(w,h,d,x,y,z)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),toonMat(0x28657d));
    mesh.position.set(x,y,z);
    windows.add(mesh);
  };
  for (let i = -1; i <= 1; i++) pane(0.91, 0.85, 0.09, i * 1.07, 2.74, -1.05);
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) pane(0.08, 0.83, 0.76, side * 1.8, 2.74, -2.58 + i * 0.94);
  }
  ship.add(world.bakeWindows(windows));
  return ship;
}

export function bowWave(world) {
  if(!world.art)return null;
  const b=new Batch();
  for(const s of pair){
    for(let i=0;i<34;i++){
      const d=i*.356;
      const x=Math.min(2.281,1.336+d*.516)+d*.131+Math.sin(d*3.48)*.17;
      b.oval(s*x,.027,4.172-d,.156+(i%5)*.045,.051+(i%3)*.035,.436,0xe7fbff);
      if(i%3===0)b.oval(s*(x+.47),.062,3.98-d,.093,.076,.206,0xe7fbff);
    }
    for(let j=0;j<12;j++)b.oval(s*(1.021+.433*Math.cos(j)),.017,-4.163-j*.419,.45,.136,.627,0xb7e9ef);
  }
  const foam=b.mesh(world.art.surface,'wake',false);
  foam.visible=false;
  world.scene.add(foam);
  return foam;
}

// Усі координати визначає фаза завдання. Пізнє підключення відразу
// відтворює правильний рейс та положення кожного пасажира.
// Черга йде вздовж причалу. На трапі є дві смуги шириною 0.84 м.
// Діти з бабусею повертають до носа лише опинившись за огорожею.
const queueX=i=>4.45+i*1.025;
const lineZ=1.285;
const north=.416;
function seat(rig,x,y,z,walking){
  const pos=rig.group.position,dx=x-pos.x,dz=z-pos.z;
  if(walking && dx*dx+dz*dz>1e-8)rig.group.rotation.y=Math.atan2(-dx,-dz);
  else if(!walking)rig.group.rotation.y=PI;
  pos.set(x,y,z);
  setAnim(rig,walking?'run':'idle');
  rig.anim.speed=walking?1.31:0;
}
function onPier(m,port,out,p){
  const u=smoothstep(0,1,p);
  for(let i=0;i<3;i++){
    const rig=m.people[i];
    const x=lerp(port.site.x+queueX(i),port.landingX,u);
    seat(rig,x,port.top,port.site.z+lerp(lineZ,(i-1)*2,u),u>0&&u<1);
    if(out&&u>=1)setAnim(rig,'cheer');
  }
}
function aboard(m,x,z,k){
  for(let i=0;i<3;i++){
    const dx=queueX(i)-5.73*k;
    const dz=north+(lineZ-north)*smoothstep(2.654,4.432,dx)+1.337*smoothstep(.002,1.27,2.045-dx);
    seat(m.people[i],x+dx,m.waterY+1.1,z+dz,k>0&&k<1);
  }
}

const seatPoint=new THREE.Vector3();
function carry(level,m){
  riderPoint(m,level.net?.myPid?.()||1,seatPoint);
  liftPlayer(level.player,seatPoint.x,seatPoint.y,seatPoint.z);
}

export function dockFerry(level,m){
  if(level.ferryRide===m)level.ferryRide=null;
  const landed=m.phase==='unload'||m.state==='done';
  const atShore=m.phase==='rescue'||m.phase==='return-board';
  const point=atShore?m.shore:m.dock;
  const turn=atShore?smoothstep(0,1,m.rescueProgress):landed?1:0;
  // Під час розвороту судно відходить від настилу в бік глибшої води.
  m.ship.position.set(point.x-3.566*Math.sin(PI*turn),m.waterY-.22,point.z);
  m.ship.rotation.y=PI*(1-turn);
  if(m.foam)m.foam.visible=false;
  onPier(m,level.world.ports[landed?0:1],landed,landed?m.unloadProgress:1-m.rescueProgress);
}

// Трапецієподібний профіль швидкості. Після розгону корабель тримає
// швидкість, до швартування — плавне гальмування без стрибка координат.
const quay=.18;
function across(t){
  const ramp=.149;
  const a=Math.max(0,(Math.min(t,1-t)-quay)/(1-2*quay));
  const eased=(a<ramp?a*a/(2*ramp):a-ramp/2)/(1-ramp);
  return t<=.5?eased:1-eased;
}
export function sail(level,m,t,returning,movePlayer){
  const a=returning?m.shore:m.dock,b=returning?m.dock:m.shore;
  const u=across(t);
  const x=lerp(a.x,b.x,u),z=lerp(a.z,b.z,u);
  const heading=Math.atan2(b.x-a.x,b.z-a.z);
  m.ship.position.set(x,m.waterY-.22,z);
  m.ship.rotation.y=heading;
  const foam=m.foam;
  if(foam){
    foam.visible=u>0&&u<1;
    foam.position.set(x,m.waterY,z);
    foam.rotation.y=heading;
    const wave=4*u*(1-u);
    foam.scale.set(.878+.19*wave+.046*Math.sin(t*97),wave,1+.046*Math.sin(t*82));
  }
  m.transfer=smoothstep(0,quay,Math.min(t,1-t));
  level.ferryRide=t<1?m:null;
  if(movePlayer)carry(level,m);
  if(returning)aboard(m,x,z,m.transfer);
}

// На гості між повідомленнями хоста продовжуємо рівномірний рух
// у межах підтвердженої ділянки. Стрибок фази — одразу у новій точці.
export function sailingTime(m,dt){
  if(m.phase!==m.lastSailing||Math.abs(m.displayT-m.sailT)>.055||m.sailT===1){
    m.lastSailing=m.phase;
    m.displayT=m.sailT;
  }else if(dt>0){
    const gap=Math.max(0,m.sailT-m.displayT);
    m.displayT+=Math.min(gap,dt*(.125+Math.max(0,gap-.016)*3.2));
  }
  return m.displayT;
}

export function animatePassengers(level,m,dt){
  const origin=m.people[1].group.position,player=level.player.pos;
  if(Math.abs(origin.x-player.x)+Math.abs(origin.z-player.z)>117)return;
  for(const rig of m.people)updateRig(rig,dt);
}
