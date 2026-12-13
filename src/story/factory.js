// Три пульти біля німецької фабрики. Стан важелів визначає хост.
// Відключення конвеєрів — інший спосіб зупинити виробництво зомбі.
import * as T from 'three';
import {PI, Batch} from '../landscape/shapes.js';
import {t,interactKey} from '../i18n.js';

export function factoryPanels(w,m){
  const b=m.barracks;
  if(!w.art)return;
  m.switches=0;m.shutdown=0;
  m.panels=[[5.531,1.635,PI/2],[-1.654,-4.094,PI],[-5.531,1.635,-PI/2]].map(([x,z,yaw],i)=>{
    const g=new T.Group();
    g.position.set(x,0,z);
    g.rotation.y=yaw;
    b.group.add(g);
    const box=new Batch(),lever=new Batch();
    box.block(0,1.486,.241,1.139,1.846,.479,0x283651);
    box.block(0,1.315,.517,.947,1.038,.163,0xa9bdce);
    box.block(0,1.328,.628,.362,.839,.099,0x273342);
    for(let j=0;j<=i;j++)box.block((j-i*.5)*.212,2.139,.498,.088,.232,.057,0xffcb65);
    box.block(0,2.477,.199,1.394,.129,.938,0xfaa42a);
    lever.block(0,.294,.206,.143,.749,.162,0x456372, [.527,0,0]);
    lever.drum(0,.627,.438,.116,.111,.646,0xe54432,8,[0,0,PI/2]);
    g.add(box.mesh(w.art.surface,'switch/base'));
    const handle=lever.mesh(w.art.surface,'switch/handle');
    handle.position.set(0,1.284,.711);
    g.add(handle);
    const led=new T.Mesh(new T.BoxGeometry(.88,.104,.074),new T.MeshBasicMaterial({color:0x687683}));
    led.position.set(0,1.939,.569);
    g.add(led);
    const px=x+Math.sin(yaw)*2.01,pz=z+Math.cos(yaw)*2.01;
    const ring=new T.Mesh(new T.RingGeometry(1.293,1.456,24),new T.MeshBasicMaterial({color:0x6fffdb,side:T.DoubleSide}));
    ring.rotation.x=-PI/2;
    ring.position.set(0,w.groundH(b.x+px,b.z+pz)-b.y+.136,2.01);
    ring.visible=false;
    g.add(ring);
    return {x:b.x+px,z:b.z+pz,y:w.groundH(b.x+px,b.z+pz),ring,handle,led};
  });
}

export function paintFactory(m){
  if(!m.panels)return;
  for(let i=0;i<m.panels.length;i++){
    const p=m.panels[i];
    p.ring.visible=m.state==='active'&&i===m.switches;
    p.led.material.color.setHex(i<m.switches?0x31ffaf:i===m.switches?0xffc245:0x546376);
    p.handle.rotation.x=1.986*(i===m.switches?m.shutdown:i<m.switches?1:0);
  }
}

export function shutdown(owner,m,dt,input,allow){
  const p=m.panels?.[m.switches];
  if(!p||m.destroyed||m.state!=='active')return;
  const level=owner.level;
  const near=player=>player.health>0&&Math.hypot(player.pos.x-p.x,player.pos.z-p.z)<2.315&&Math.abs(player.pos.y-p.y)<2.452;
  const here=near(level.player);
  if(here)owner.prompt={text:t('Тримай {k} · Вимкни конвеєр {n}/3',{k:interactKey(),n:m.switches+1}),
    hold:true,progress:m.shutdown};
  if(owner.mirror){
    if(here)level.net.holdE=true;
    paintFactory(m);
    return;
  }
  let count=here&&allow&&input?.down('KeyE')?1:0;
  for(const other of level.players||[])if(other.pid!==1&&other!==level.player&&other.holdE&&near(other))count++;
  if(count){
    m.shutdown=Math.min(1,m.shutdown+dt*count/2.5);
    if(m.shutdown>=.999999){
      m.switches++;
      m.shutdown=0;
      level.audio.checkpoint();
      owner.damageBarracks(m.switches===3?850:825,new T.Vector3(p.x,p.y+1.4,p.z));
      if(!m.destroyed)level.bus.emit('toast',t('Конвеєр зупинено · {n}/3',{n:m.switches}));
    }
  }else if(m.shutdown>0)m.shutdown=Math.max(0,m.shutdown-dt*.452);
  paintFactory(m);
}
