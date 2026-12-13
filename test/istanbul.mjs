// Проходимо крізь усі арки базару та чотири входи до чайного дворика.
// Окремо йдемо по колу на вежі. Квадратна опора в кутках була б помилкою.
import {openBrowserTest} from './_browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  viewport:{width:1280,height:720},context:{hasTouch:true,serviceWorkers:'block'},captureConsole:false,
});
const output=process.env.ZR_DIR||'shots/v810/tests/istanbul';
try{
  await mkdir(output,{recursive:true});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  await page.evaluate(()=>{
    window.g=window.__game;g.renderer.setAnimationLoop(null);g._ticker?.terminate();
  });
  const result=[];
  for(const size of ['standard','small','large','huge']){
    const row=await page.evaluate(async size=>{
      const T=await import('three');
      if(g.level)g.endLevel();
      await g.startLevel('TUR',{mapSize:size});
      const l=g.level,w=l.world,p=l.player,stick=g.input.touchMove;
      const a=w.art.sites.get('grandBazaar'),c=w.art.sites.get('teaGarden'),t=w.art.sites.get('tower');
      const data={size,routes:0,walked:0,deck:0,errors:[],views:[]};
      const pair=q=>[q.x,q.y,q.z].map(x=>+x.toFixed(2));
      const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
      for(const hz of [30,60]){
        const place=(site,x,z,above)=>{
          const a=site.origin;
          if(above){
            p.pos.set(a.x+x,a.y+above,a.z+z);
            p.vel.set(0,0,0);
          }else g.test.teleport(a.x+x,a.z+z);
          p.onGround=true;
          stick.x=stick.z=0;
        };
        const walk=(site,x,z,above=null)=>{
          const origin=site.origin,q={x:origin.x+x,z:origin.z+z,y:origin.y+(above||0)};
          for(let i=0;i<8*hz;i++){
            const dz=p.pos.z-q.z+.198*p.vel.z,dx=p.pos.x-q.x+.198*p.vel.x;
            const a=p.yaw-Math.atan2(dx,dz);
            const v=Math.min(1,Math.hypot(dx,dz)*1.81);
            stick.x=Math.sin(a)*v;stick.z=-Math.cos(a)*v;
            const last=p.pos.clone();
            p.update(1/hz,g.input,true);g.input.postUpdate();
            data.walked+=distance(last,p.pos);
            if(above&&Math.abs(q.y-p.pos.y)>.36)break;
            if(distance(q,p.pos)<.103&&p.onGround){
              data.routes++;return;
            }
          }
          data.errors.push([hz,site.key,pair(p.pos),pair(q)]);
        };
        for(const sign of [-1,1]){
          for(const dx of [-6.5,0,6.5]){
            place(a,dx,sign*8.784);
            walk(a,dx,-sign*8.78);
          }
          place(a,sign*14.64,.1);walk(a,-sign*14.641,.1);
          for(const [x,z] of [[sign,0],[0,sign]]){
            place(c,x*6.919,z*6.919);
            walk(c,x*2.186,z*2.186);
          }
        }
        const {origin:top}=t;
        place(t,-3.69,0,13);
        for(let i=1;i<=16;i++)walk(t,-3.47*Math.cos(Math.PI*i/8),3.47*Math.sin(Math.PI*i/8),13);
        for(let i=0;i<64;i++){
          const u=Math.sin(i*Math.PI/32),v=Math.cos(i*Math.PI/32);
          const height=r=>w.floorAt(top.x+u*r,top.z+v*r,top.y+13);
          if(Math.abs(height(4.44)-top.y-13)>.005||height(4.72)>=top.y+12.9)data.errors.push(['балкон',i]);
          else data.deck++;
        }
      }
      data.walked=Math.round(data.walked);
      if(size==='standard'){
        const m=l.missions.delegate.get('bazaar');
        const snap=(name,s,eye,focus,fov)=>{
          const {x,y,z}=s.origin;
          const camera=new T.PerspectiveCamera(fov,innerWidth/innerHeight,.04,850);
          const origin=new T.Vector3(x,y,z);
          camera.position.fromArray(eye).add(origin);
          camera.lookAt(origin.clone().add(new T.Vector3(...focus)));
          w.followSun(x,z);
          w.update(.016,camera.position);
          g.renderer.shadowMap.needsUpdate=true;
          g.renderer.render(l.scene,camera);
          data.views.push({name,data:g.renderer.domElement.toDataURL('image/jpeg',.955).split(',')[1]});
        };
        for(const mission of l.missions.delegate.missions)if(mission.beam)mission.beam.group.visible=false;
        for(const item of m.items)item.mesh.visible=false;
        m.found=3;m.dest.ring.visible=m.dest.icon.visible=false;
        m.rugs.apply(0x7500ff);
        snap('laying',a,[-11.814,2.565,3.567],[-5.58,1.321,1.34],65);
        m.rugs.finish();
        snap('gallery',a,[-11.7,2.294,4.92],[-3.571,1.754,2.135],65);
        snap('merchant',a,[4.531,1.669,.693],[3.109,2.2,-2.16],56);
        snap('plaza',a,[8.772,6.87,24.884],[0,4.226,0],39);
        snap('tea',c,[-5.8,1.986,-1.295],[-2.192,1.578,-3.49],53);
        snap('balcony',t,[-7.865,17.546,5.864],[0,14.07,0],41);
        w.setNight(1);
        snap('lights',a,[-9.991,2.147,3.536],[-2.74,2.08,1.72],65);
        snap('evening',a,[-5.276,5.672,23.648],[0,4.121,0],41);
      }
      return data;
    },size);
    for(const f of row.views)await writeFile(output+'/TUR-'+f.name+'.jpg',Buffer.from(f.data,'base64'));
    delete row.views;
    result.push(row);
    console.log(size,row.routes,row.walked,row.deck,JSON.stringify(row.errors.slice(0,3)));
  }
  await writeFile(output+'/istanbul.json',JSON.stringify(result,null,2)+'\n');
  assert.deepEqual(errors,[]);
  for(const row of result){
    assert.deepEqual(row.errors,[]);
    assert.equal(row.routes,56);
    assert.equal(row.deck,128);
  }
}finally{await closeTest()}
