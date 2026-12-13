// Велика стіна. Без стрибків або телепортацій після одного старту внизу.
// Геометрію в кожній точці звіряємо з поверхнею під ногами, окремо —
// прохід через обидва схили й три брами при 30 і 60 оновленнях на секунду.
import {openBrowserTest} from './_browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  viewport:{width:1280,height:720},context:{hasTouch:true,serviceWorkers:'block'},captureConsole:false,
});
const output=process.env.ZR_DIR||'shots/v810/tests/ridge';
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
      await g.startLevel('CHN',{mapSize:size});
      const l=g.level,w=l.world,p=l.player,stick=g.input.touchMove;
      const r=w.ridge,points=r.points;
      const data={size,routes:0,walked:0,checks:0,gaps:0,largest:0,step:0,mismatch:[],errors:[],views:[]};
      const pair=q=>[q.x,q.y,q.z].map(x=>+x.toFixed(2));
      const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
      const wall=[...w.art.sites.values()].filter(s=>/^(wall|ridge|rampart|west-|east-)/.test(s.key));
      const surfaces=wall.map(s=>s.hull);
      for(const s of wall)s.group.updateMatrixWorld(true);
      const dir=new T.Vector3(0,-1,0),ray=new T.Raycaster(new T.Vector3(),dir,0,2.4);
      const check=(i,x,z,y)=>{
        const h=w.floorAt(x,z,y+.444,.654);
        if(h<w.groundH(x,z)+.108&&y<w.groundH(x,z)+.655)return;
        data.checks++;
        ray.ray.origin.set(x,Number.isFinite(h)?h+.695:y+.8,z);
        const q=ray.intersectObjects(surfaces,false)[0]?.point?.y;
        const gap=q==null||!Number.isFinite(h)?999:Math.abs(q-h);
        data.largest=Math.max(data.largest,gap);
        if(gap>.057){
          if(data.gaps++<140)data.mismatch.push([i,x,z,h,q].map(x=>x!=null?+x.toFixed(3):null));
        }
      };
      for(let j=2;j<points.length-1;j++){
        const a=points[j-1],b=points[j],dist=distance(a,b);
        const n=Math.ceil(dist/.278);
        for(let i=0;i<n;i++)for(const lane of [-.589,0,.589]){
          const u=(i+.41)/n;
          check(j,a.x+(b.x-a.x)*u+(b.z-a.z)*lane/dist,a.z+(b.z-a.z)*u-(b.x-a.x)*lane/dist,a.y+(b.y-a.y)*u);
        }
      }
      for(const hz of [30,60])for(const sprint of [false,true])for(const rev of [false,true]){
        const route=rev?[...points].reverse():points;
        const start=route[0];
        g.test.teleport(start.x,start.z);p.onGround=true;p.vel.set(0,0,0);
        const trip={hz,sprint,rev};
        for(let i=1;i<route.length;i++){
          const q=route[i];
          let ok=false;
          for(let t=0;t<hz*9;t++){
            const dz=p.pos.z-q.z+.154*p.vel.z,dx=p.pos.x-q.x+.154*p.vel.x;
            const a=p.yaw-Math.atan2(dx,dz),v=Math.min(1,Math.hypot(dx,dz)*1.933);
            stick.x=Math.sin(a)*v;stick.z=-Math.cos(a)*v;
            g.input.touchSprint=sprint&&distance(p.pos,q)>2.23;
            const last=p.pos.clone();
            p.update(1/hz,g.input,true);g.input.postUpdate();
            data.walked+=distance(last,p.pos);
            data.step=Math.max(data.step,Math.abs(p.pos.y-last.y));
            if(distance(q,p.pos)<.317&&Math.abs(q.y-p.pos.y)<.663){ok=true;break}
          }
          if(!ok){
            const blockers=w.colliders.filter(c=>Math.hypot(c.x-p.pos.x,c.z-p.pos.z)<c.r+.478)
              .map(c=>[c.x,c.z,c.r,c.top].map(v=>+v.toFixed(2)));
            data.errors.push({...trip,i,from:pair(route[i-1]),to:pair(q),stop:pair(p.pos),blockers});
            break;
          }
          if(i===route.length-1)data.routes++;
        }
      }
      data.walked=Math.round(data.walked);
      const snap=(name,s,eye,focus,fov)=>{
        const {x,y,z}=s;
        const camera=new T.PerspectiveCamera(fov,innerWidth/innerHeight,.04,850);
        const origin=new T.Vector3(x,y,z);
        camera.position.fromArray(eye).add(origin);
        camera.lookAt(origin.clone().add(new T.Vector3(...focus)));
        w.followSun(x,z);
        w.update(.016,camera.position);
        g.renderer.shadowMap.needsUpdate=true;
        g.renderer.render(l.scene,camera);
        data.views.push({name,data:g.renderer.domElement.toDataURL('image/jpeg',.942).split(',')[1]});
      };
      if(size==='standard'){
        const [west,mid,east]=r.signals;
        snap('ramp',west,[.653,-3.744,22.214],[-5.546,-2.131,0],49);
        snap('gateway',west,[-12.56,1.569,.044],[0,2.631,.044],54);
        snap('upper',west,[-21.658,6.874,12.453],[4,-.538,-1.344],44);
        snap('steps',west,[26.1,9.36,51.629],[7.948,-1.75,0],40);
        snap('ridge',mid,[32.21,16.854,-21.68],[-2,5.75,-.088],46);
        snap('walk',mid,[-12.468,6.64,2.684],[0,2.73,0],58);
        snap('east',east,[18,3.8,17],[2,1.071,0],39);
        w.setNight(1);
        w.setTowerFixed();
        snap('moonlight',mid,[31.61,12.17,-24.968],[-2,6.134,-.088],45);
      }
      return data;
    },size);
    for(const f of row.views)await writeFile(output+'/CHN-'+f.name+'.jpg',Buffer.from(f.data,'base64'));
    delete row.views;
    result.push(row);
    console.log(size,row.routes,row.walked,row.checks,row.gaps,row.step.toFixed(3),JSON.stringify(row.errors[0]||''),JSON.stringify(row.mismatch[0]||''));
  }
  await writeFile(output+'/wall.json',JSON.stringify(result,null,2)+'\n');
  assert.deepEqual(errors,[]);
  for(const row of result){
    assert.equal(row.routes,8,row.size);
    assert.ok(row.step<.683,row.size);
    assert.equal(row.gaps,0,row.size);
  }
}finally{await closeTest()}
