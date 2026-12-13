// Карта й радар використовують один план реального рівня. Рельєф уже
// обчислено для геометрії землі. Повторно шум або фізику тут не запускаємо.
import { t } from '../i18n.js';
import {roomAt,paintFloor} from './floorplan.js';
import { RouteGuide } from './routes.js';
const plans=new WeakMap();
const size=896, half=size/2, R=410;
const tau=Math.PI*2;
const symbol={cityGate:'⚙',eiffelTower:'♜',balloon:'🎈',greatwall:'◈',windmill:'✳',
  pyramids:'▲',pagoda:'⛩',grandBazaar:'◉',zombieManor:'🏰',castleRuin:'🏰',railDepot:'🚂',
  romanRuins:'∩',torii:'⛩',plazaFountain:'⛲',galataTower:'⚓',leaningTower:'◩',sphinx:'◆',pier:'⚓'};

function sheet(width) {
  const c=document.createElement('canvas');
  c.width=c.height=width;
  return c.getContext('2d');
}

function drawPath(ctx,points,color,width){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';
  ctx.beginPath();
  points.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));
  ctx.stroke();
}
function disc(ctx,x,y,r,color,outline,width=1){
  ctx.beginPath();ctx.arc(x,y,r,0,tau);
  ctx.fillStyle=color;ctx.fill();
  if(outline){ctx.lineWidth=width;ctx.strokeStyle=outline;ctx.stroke()}
}

function mapPlan(w){
  if(plans.has(w))return plans.get(w);
  const c=sheet(size);
  const k=R/w.map.bound;
  c.fillStyle='#192e42';c.fillRect(0,0,size,size);
  c.save();
  c.translate(half,half);
  c.scale(k,k);
  c.beginPath();c.arc(0,0,w.map.bound,0,tau);c.clip();
  const terrain=w.terrainGeometry;
  const {color,position,normal}=terrain.attributes;
  const side=Math.sqrt(position.count);
  const raster=sheet(side);
  const rgb=raster.createImageData(side,side),bytes=rgb.data;
  for(let i=0;i<position.count;i++){
    const altitude=position.getY(i);
    const shade=.755-.192*normal.getX(i)-.23*normal.getZ(i)+Math.min(.209,altitude*.009);
    const border=i%side&&Math.floor(position.getY(i-1)/2.45)!==Math.floor(altitude/2.45);
    for(let j=0;j<3;j++){
      const channel=Math.sqrt(color.array[3*i+j]);
      bytes[i*4+j]=Math.round((channel*shade*(border?176:212))+[17,24,38][j]);
    }
    bytes[i*4+3]=255;
  }
  raster.putImageData(rgb,0,0);
  const length=terrain.parameters.width;
  c.drawImage(raster.canvas,-length/2,-length/2,length,length);
  const lm=w.map.landmarkParams||{};
  for(const key of ['pond','oasis','frozenLake','plazaFountain']){
    const p=lm[key];
    if(p)disc(c,p.x,p.z,p.r|| (key==='oasis'?9:3),
      key==='frozenLake'?'#86cbdb':'#167dae','#bdedf2',1.65/k);
  }
  for(const line of w.roads){
    drawPath(c,line,'#624529ac',Math.max(5.65,7/k));
    drawPath(c,line,'#efd198',Math.max(3.55,4/k));
  }
  for(const r of w.rivers){
    drawPath(c,r.pts,'#99d6d5',r.width*1.65+2.7/k);
    drawPath(c,r.pts,'#267ea4',r.width*1.64);
    drawPath(c,r.pts,'#399abe',r.width*1.17);
  }
  for(const b of [...w.bridges,...w.jetties]){
    c.save();c.translate(b.x,b.z);c.rotate(-b.ry);
    c.fillStyle='#855033';c.fillRect(-b.w/2,-b.d/2,b.w,b.d);
    c.strokeStyle='#ffdc8a';c.lineWidth=1.5/k;c.strokeRect(-b.w/2,-b.d/2,b.w,b.d);
    for(let z=-b.d/2;z<b.d/2;z+=2.16)c.fillRect(-b.w/2,z,b.w,.17);
    c.restore();
  }
  if(w.ridge){
    const line=w.ridge.points.map(p=>[p.x,p.z]);
    drawPath(c,line,'#313641',5.557);
    drawPath(c,line,'#ceae86',3.832);
    for(const q of w.ridge.signals)disc(c,q.x,q.z,3.8,'#be4d35','#ffde89',1.22);
  }
  if(w.pyramids)for(const {x,z,r,key} of w.pyramids){
    c.fillStyle='#885637';
    c.fillRect(x-r,z-r,r*2,r*2);
    for(let i=0;i<4;i++){
      const radius=r-i*r*.233;
      c.strokeStyle=['#ffe9b8','#d99c67'][i%2];c.lineWidth=r*.227;
      c.strokeRect(x-radius,z-radius,radius*2,radius*2);
    }
    if(key==='tomb')drawPath(c,[[x-5,z+r],[x+5,z+r]],'#166778',4);
  }
  const manor=w.zombieManor;
  if(manor){
    const {x,z,w:width,d:depth,corridorHalf:h,doors,cuts,ceilingOpening:stairs}=manor;
    const left=x-width/2,right=x+width/2,top=z-depth/2,bottom=z+depth/2;
    const room='#512a3d',wall='#ffc291',hall='#945848';
    c.fillStyle=room;c.fillRect(left,top,width,depth);
    c.fillStyle=hall;c.fillRect(left,z-h,width,2*h);
    drawPath(c,[[left,z-3.5],[left,top],[right,top],[right,bottom],[left,bottom],[left,z+3.5]],wall,1.56/k);
    for(const dir of [-1,1]){
      const f=z+dir*h;
      let start=left;
      for(const door of doors){
        drawPath(c,[[start,f],[door-3.5,f]],wall,1.23/k);
        start=door+3.5;
      }
      drawPath(c,[[start,f],[right,f]],wall,1.23/k);
      for(const u of cuts){
        drawPath(c,[[u,f+dir*8.5],[u,z+dir*depth*.5]],wall,1.364/k);
        drawPath(c,[[u,f],[u,f+dir*1.5]],wall,1.364/k);
      }
    }
    for(let i=0;i<8;i++){
      const u=stairs.x1+i*(stairs.x2-stairs.x1)/8;
      drawPath(c,[[u,z-3.1],[u,z+3.1]],'#ffe59c',1.567/k);
    }
  }
  if(w.castleDungeon){
    const d=w.castleDungeon;
    drawPath(c,d.path.map(p=>[p.x,p.z]),'#332642b0',8.4);
    disc(c,d.x,d.z,d.chamberSize*.46,'#39243eac','#cfafba',1.2/k);
  }
  for(const p of [...w.map.houses,w.map.sites.rescue,w.map.sites.warehouse]){
    const hall=p===w.map.sites.warehouse;
    const width=hall?16:7.45,depth=hall?9:6.25;
    c.save();c.translate(p.x,p.z);c.rotate(-p.ry||0);
    c.fillStyle='#3d2226aa';c.fillRect(-width/2-.951,-depth/2-.75,width+2.51,depth+2.92);
    c.fillStyle=p.enterable?'#ffeece':'#cc6340';c.fillRect(-width/2,-depth/2,width,depth);
    c.fillStyle=hall?'#566963':'#a34335';c.fillRect(-width/2,0,width,depth/2);
    c.restore();
  }
  const arena=w.layout.arena;
  const ring=w.finaleGround;
  c.save();
  c.translate(arena.x,arena.z);
  c.rotate(-(ring?.yaw||0));
  const rr=w.forum?.outer||arena.r*.773;
  c.beginPath();
  if(w.art.id==='JPN')c.rect(-rr*.693,-rr*.693,rr*1.386,rr*1.386);
  else c.ellipse(0,0,rr*(ring?.aspect||1),rr,0,0,tau);
  c.fillStyle='#8e34504a';c.fill();
  c.strokeStyle='#ffaea5';c.lineWidth=2.21/k;c.stroke();
  drawPath(c,[[-3.63,rr*.91],[0,rr*.716],[3.63,rr*.91]],'#fff0d6',2.39/k);
  c.restore();
  c.restore();
  disc(c,half,half,R+.5,'transparent','#d2ecdf82',3);
  const base={canvas:c.canvas,k};
  plans.set(w,base);
  return base;
}

export function paintRadar(ctx,world,cx,cy,cos,sin,zoom){
  const {canvas,k}=mapPlan(world);
  const scale=zoom/k;
  ctx.save();
  ctx.fillStyle='#192e42';
  ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
  ctx.transform(cos*scale,sin*scale,-sin*scale,cos*scale,cx,cy);
  ctx.globalAlpha=.92;
  ctx.drawImage(canvas,-half,-half);
  ctx.restore();
}

function marker(c,x,y,icon,color,major=false) {
  const r=major?25:17;
  disc(c,x,y,r+3,'#0d2439c0','#152334',3);
  disc(c,x,y,r,'#172a41',color,major?4:2);
  c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
  c.font='900 '+(major?29:22)+'px Arial, sans-serif';
  c.fillText(icon,x,y+1);
}

export class RouteMap {
  constructor(game,mini) {
    this.game=game;
    this.button=mini.parentElement;
    this.button.setAttribute('aria-label',t('Карта місцевості'));
    this.panel=document.getElementById('route-map');
    this.canvas=this.panel.querySelector('canvas');
    this.panel.querySelector('#route-close').setAttribute('aria-label',t('Закрити карту'));
    this.button.addEventListener('click',()=>this.toggle());
    this.zoom=document.getElementById('route-zoom');
    this.zoom.addEventListener('click',e=>{
      e.stopPropagation();
      this.switchRoute();
    });
    this.panel.addEventListener('click',()=>this.close());
    this.close();
  }

  close() {
    this.guide=new RouteGuide();
    this.open=false;
    this.overview=false;
    this.panel.hidden=true;
    this.button.setAttribute('aria-expanded','false');
  }

  toggle() {
    if(this.open){this.close();return}
    const g=this.game;
    if(g.state!=='level'||!g.level?.world?.art||g.paused||g.shop.isOpen||g.draft.isOpen||
       g.victoryShown||g.deathT>=0||g.level.missions?.sunny?.camera)return;
    this.open=true;
    this.button.setAttribute('aria-expanded','true');
    this.panel.hidden=false;
    this.panel.querySelector('strong').textContent=g.level.country.flag+' '+g.level.country.name;
    this.draw();
  }

  choice(){
    const l=this.game.level;
    if(!l?.world.ridge)return null;
    const c=l.missions.delegate?.get('repair')?.challenge;
    return c?.active&&c.ridge?c:null;
  }

  switchRoute(){
    if(!this.open||this.zoom.hidden)return;
    const challenge=this.choice();
    if(challenge){
      const friend=this.game.level.rescueCage;
      if(friend)friend.tracking=false;
      challenge.viaRidge=!challenge.viaRidge;
      this.guide=new RouteGuide();
    }else{
      const level=this.game.level,friend=level.rescueCage;
      if(!roomAt(level)&&friend?.onMap){
        friend.tracking=!friend.tracking;
        this.guide=new RouteGuide();
      }else this.overview=!this.overview;
    }
    this.draw();
  }

  trace(level,goal) {
    if(!level.world.art||!goal||goal.live||level.storm)return [];
    const p=level.player;
    return this.guide.read(level.world,p.pos,goal,p.inCastleDungeon);
  }

  radar(ctx,level,toMap,goal){
    const path=this.trace(level,goal);
    if(!path.length)return;
    const pos=level.player.pos;
    const points=[toMap(pos.x,pos.z)];
    // Коло мінікарти має радіус 85 м. Не відправляємо дальні
    // сегменти у Canvas, навіть якщо завдання на іншому краю країни.
    for(const q of path){
      points.push(toMap(q.x,q.z));
      if((q.x-pos.x)**2+(q.z-pos.z)**2>103**2)break;
    }
    ctx.save();
    drawPath(ctx,points,'#0e2937d9',5.19);
    drawPath(ctx,points,'#5fffd1',2.847);
    ctx.restore();
  }

  draw() {
    const l=this.game.level;
    if(!this.open||!l)return;
    const w=l.world,p=l.player;
    const c=this.canvas.getContext('2d');
    const {canvas,k}=mapPlan(w);
    const px=x=>half+x*k;
    c.drawImage(canvas,0,0);
    c.save();
    c.strokeStyle='#d3e6ee3a';
    c.lineWidth=1.5;
    for(let i=1;i<8;i++){
      const u=i*size/8;
      c.beginPath();c.moveTo(u,0);c.lineTo(u,size);c.moveTo(0,u);c.lineTo(size,u);c.stroke();
    }
    const marks=l.missions.getMarkers?.()||[];
    const friend=l.rescueCage?.onMap?l.rescueCage:null;
    if(friend)marks.push(friend.marker);
    const goal=this.game.hud._waypointTarget(l)||marks[0];
    const caption=this.panel.querySelector('span');
    const route=this.trace(l,goal);
    const meters=route.length?this.guide.measure(p.pos):goal?Math.hypot(goal.x-p.pos.x,goal.z-p.pos.z):0;
    const depth=goal?.deck?t('Поверх {n}',{n:goal.deck})+' · ':goal?.inside==='vault'?t('Крипта')+' · ':'';
    const text=goal?goal.icon+' '+depth+Math.round(meters)+t('м'):'';
    if(caption.textContent!==text)caption.textContent=text;
    const room=roomAt(l),challenge=this.choice();
    this.zoom.hidden=!(room||challenge||friend);
    if(room||challenge||friend){
      const key=this.game.input.touchMode?'':'[J] ';
      const label=key+(challenge?
        challenge.viaRidge?t('🔥 Оборона'):t('🏮 Шлях по стіні'):
        room?this.overview?t('План приміщення'):t('Карта країни'):
        friend.tracking?t('🎯 До цілі'):t('🤝 До друга'));
      if(this.zoom.textContent!==label)this.zoom.textContent=label;
      if(room&&!this.overview){
        c.restore();
        paintFloor(c,l,room,goal,route);
        return;
      }
    }
    if(goal){
      if(route.length){
        const points=[p.pos,...route].map(q=>[px(q.x),px(q.z)]);
        drawPath(c,points,'#093a3dde',10);
        drawPath(c,points,'#58f5c2',6.6);
        c.setLineDash([10,14]);
        drawPath(c,points,'#fcfff0',3.3);
        c.setLineDash([]);
      }
    }
    for(const [key,q] of Object.entries(w.map.landmarkParams||{})){
      if(!symbol[key]||!Number.isFinite(q.x))continue;
      if(goal&&Math.hypot(q.x-goal.x,q.z-goal.z)*k<38)continue;
      marker(c,px(q.x),px(q.z),symbol[key],'#ffe8b6');
    }
    for(const [key,icon] of [['arena','👑'],['rescue','✚'],['warehouse','▦'],['tower','◆']]){
      const q=w.layout[key];
      if(goal&&Math.hypot(q.x-goal.x,q.z-goal.z)*k<38)continue;
      marker(c,px(q.x),px(q.z),icon,key==='arena'?'#ff8e9a':'#cfefff');
    }
    for(const sign of [-1,1]){
      const x=half+sign*267;
      c.fillStyle='#e2ede799';
      c.fillRect(x-13,half-1,26,2);
    }
    for(const m of marks){
      if(goal&&(Math.hypot(m.x-goal.x,m.z-goal.z)*k<18||goal.live))continue;
      marker(c,px(m.x),px(m.z),m.icon||'●',m.color||'#fff5cd');
    }
    if(goal)marker(c,px(goal.x),px(goal.z),goal.icon||'◆','#84ffbc',true);
    for(const pl of l.net?.remotes?.values()||[])if(pl.pos)
      disc(c,px(pl.pos.x),px(pl.pos.z),10,'#88f6ef','#1c3243',3);
    const x=px(p.pos.x),z=px(p.pos.z);
    c.save();c.translate(x,z);c.rotate(-p.yaw);
    c.fillStyle='#fff9d1';c.strokeStyle='#17293a';c.lineWidth=5;
    c.beginPath();c.moveTo(0,-25);c.lineTo(15,18);c.lineTo(0,11);c.lineTo(-15,18);
    c.closePath();c.fill();c.stroke();c.restore();
    c.textAlign='center';c.fillStyle='#ffdf8a';c.font='900 25px Arial';c.fillText('N',half,22);
    c.fillStyle='#f7f0cc';c.fillRect(40,size-44,k*50,4);
    c.textAlign='left';c.font='800 19px Arial';c.fillText('50 '+t('м'),40,size-65);
    c.restore();
  }
}
