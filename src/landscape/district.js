// Окремі шари силуету, ближніх оздоб, вікон і змінних частин.
// Усі дані належать одному World. Спільні матеріали інших рівнів не чіпаємо.
import * as T from 'three';
import { palette } from './atmosphere.js';
import { Batch } from './shapes.js';

function haloMap() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const c=canvas.getContext('2d');
  const g=c.createRadialGradient(32,32,0,32,32,32);
  for(const [k,a] of [[0,1],[.12,.73],[.32,.27],[.6,.076],[1,0]])g.addColorStop(k,'rgba(255,255,255,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,64,64);
  return new T.CanvasTexture(canvas);
}

// Окрема сітка для кожного шару однієї споруди. Не додаємо приховану
// копію силуету і не міняємо координати біля межі видимості.
class Site {
  constructor(district,key,x,y,z,yaw,range) {
    this.district=district;
    this.key=key;
    this.group=new T.Group();
    this.group.name=district.id+'/'+key;
    this.group.position.set(x,y,z);
    this.group.rotation.y=yaw;
    this.origin={x,y,z,yaw};
    this.range=range;
    this.shell=new Batch();
    this.detail=new Batch();
    this.lamps=new Batch();
    this.signal=new Batch();
    this.halos=[];
    this.moving=[];
    this.active=false;
    this.firedAt=-1;
    this.proximity=88;
    this.lightRange=132;
    this.actions=[];
  }

  at(x,y,z,angle,fn) {
    this.shell.at(x,y,z,angle,()=>this.detail.at(x,y,z,angle,()=>{
      this.lamps.at(x,y,z,angle,()=>this.signal.at(x,y,z,angle,()=>fn(this)));
    }));
  }

  glow(x,y,z,color=0xff9a46) {
    const p=new T.Vector3(x,y,z).applyMatrix4(this.shell.basis);
    this.halos.push({p,color});
  }

  // Прив'язка низу плити до схилу. Перевіряємо кроком один метр
  // також посередині основи, з урахуванням повороту відносно карти.
  footing(x,z,w,d,top,color) {
    const origin=this.origin;
    const c=Math.cos(origin.yaw),s=Math.sin(origin.yaw);
    const nx=Math.ceil(w),nz=Math.ceil(d);
    let min=0;
    for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
      const u=x+w*(i/nx-.5),v=z+d*(j/nz-.5);
      const h=this.district.world.groundH(origin.x+c*u+s*v,origin.z-s*u+c*v);
      min=Math.min(min,h-origin.y);
    }
    const base=min-.24;
    this.shell.block(x,(base+top)/2,z,w,top-base,d,color);
    this.district.foundations.push({key:this.key,origin,x,z,w,d,base,top});
    return base;
  }

  part(name,at,build,material=this.district.surface,shadow=true) {
    const b=new Batch();
    build(b);
    const mesh=b.mesh(material,this.key+'/'+name,shadow);
    mesh.position.set(...at);
    this.group.add(mesh);
    this.moving.push(mesh);
    return mesh;
  }

  build() {
    const a=this.district;
    const add=(b,mat,tag,shadow)=>{
      const mesh=b.mesh(mat,this.key+'/'+tag,shadow);
      if(!mesh)return null;
      mesh.matrixAutoUpdate=false;
      this.group.add(mesh);
      return mesh;
    };
    this.hull=add(this.shell,a.surface,'shell',true);
    this.trim=add(this.detail,a.surface,'detail',true);
    this.windows=add(this.lamps,a.warm,'windows',false);
    if(this.signal.i.length){
      this.indicator=add(this.signal,new T.MeshBasicMaterial({vertexColors:true}),'signal',false);
    }
    if(this.halos.length){
      const geo=new T.BufferGeometry();
      const colors=[], positions=[];
      for(const {p,color} of this.halos){
        positions.push(p.x,p.y,p.z);
        colors.push(...new T.Color(color).toArray());
      }
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      this.bloom=new T.Points(geo,a.glowMaterial);
      this.bloom.name=this.key+'/glow';
      this.group.add(this.bloom);
    }
    // Копії вершин JavaScript після завантаження буферів більше не потрібні.
    this.halos=this.shell=this.detail=this.lamps=this.signal=null;
    this.group.updateMatrix();
    this.group.matrixAutoUpdate=false;
    a.world.scene.add(this.group);
    return this;
  }

  setActive(value,now=this.district.world.time) {
    if(this.active===value)return;
    this.active=value;
    this.firedAt=now;
    this.onSwitch?.(value);
  }
}

export class District {
  constructor(world) {
    this.world=world;
    this.id=world.map.art;
    this.style=palette(this.id);
    this.sites=new Map();
    this.shade=[];
    this.approach=[];
    this.foundations=[];
    this.interiors=[];
    this.surface=new T.MeshLambertMaterial({vertexColors:true});
    this.warm=new T.MeshBasicMaterial({vertexColors:true});
    if(this.id==='POL')this.unlit=new T.MeshBasicMaterial({vertexColors:true});
    this.glowMaterial=new T.PointsMaterial({map:haloMap(),size:2.9,vertexColors:true,
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:0});
    this.now=0;
    this.activation=0;
    this.night(0);
  }

  site(key,{x,z},build,{yaw=0,y=this.world.groundH(x,z),range=380}={}) {
    const site=new Site(this,key,x,y,z,yaw,range);
    build(site,this.style);
    this.sites.set(key,site);
    return site.build();
  }

  // У WebGL кожна освітлена поверхня обчислює внесок УСІХ PointLight
  // сцени. Обслуговуємо найближче приміщення одним світильником і плавно
  // гасимо його ще до перемикання на сусідню кімнату.
  interior(x,y,z) {
    this.interiors.push({x,y,z});
    if(!this.lamp){
      this.lamp=new T.PointLight(0xffd9a0,0,9,1.4);
      this.world.scene.add(this.lamp);
    }
  }

  night(k) {
    this.dark=k;
    this.warm.color.setRGB(.82+k*.64,.77+k*.26,.71+k*.16);
    this.glowMaterial.opacity=.46*k;
    if(this.sky)this.sky.late.value=k;
  }

  toggle(key,value,instant=false) {
    this.sites.get(key)?.setActive(value,this.world.time-(instant?30:0));
  }

  update(dt,p) {
    const w=this.world;
    this.now=w.time;
    if(this.sky)this.sky.clock.value=w.time;
    this.sync?.();
    if(!p)return;
    if(this.lamp){
      let nearest=36;
      for(const q of this.interiors){
        const d2=(p.x-q.x)**2+(p.z-q.z)**2;
        if(d2>=nearest)continue;
        nearest=d2;
        this.lamp.position.set(q.x,q.y,q.z);
      }
      this.lamp.intensity=5*Math.min(1,(36-nearest)/24);
    }
    for(const s of this.sites.values()){
      if(s.disabled){s.group.visible=false;continue}
      const d2=(s.origin.x-p.x)**2+(s.origin.z-p.z)**2;
      const far=Math.min(s.range,w.scene.fog.far+30);
      const visible=d2<far*far;
      s.group.visible=visible;
      if(!visible)continue;
      const detail=s.proximity+(s.trim?.visible?3:-3);
      if(s.trim)s.trim.visible=d2<detail*detail;
      if(s.windows)s.windows.visible=d2<s.lightRange*s.lightRange;
      if(s.bloom)s.bloom.visible=this.dark>.02&&d2<90*90;
      if(s.indicator)s.indicator.material.color.setScalar(s.active?1.64:.32);
      if(s.animate)s.animate(w.time,s.active?w.time-s.firedAt:0,s.active,dt,d2);
    }
  }

  dispose() {
    // Окремий ресурс шейдера, не material.map.
    this.sky?.rangeMap.value.dispose();
    this.contact?.dispose();
    this.sync=null;
  }
}
