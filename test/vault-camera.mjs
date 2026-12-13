// Обидва поверхи польського замку. Рух від воріт до виходу без
// переміщення гравця перевіряє district-walk --complete. Тут обертаємо камеру.
import {openBrowserTest} from './_browser.mjs';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:true,viewport:{width:844,height:390},serviceWorkers:'block'},captureConsole:false,
});
try{
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  const result=await page.evaluate(async()=>{
    const g=window.__game;
    g.renderer.setAnimationLoop(null);
    g._ticker?.terminate();
    const results=[];
    const {Raycaster,Vector3}=await import('three');
    for(const size of ['small','standard','large','huge']){
      if(g.level)g.endLevel();
      await g.startLevel('POL',{mapSize:size});
      const w=g.level.world,p=g.level.player,d=w.castleDungeon;
      w.openCastleDungeon();
      const row={size,poses:0,clip:0,push:0,stuck:0,positions:0,blocked:[]};
      p.firstPerson=false;p._applyView();
      const steps=d.path.concat([{x:d.x,z:d.z}]);
      // Перевіряємо справжні стіни й оздоблення по всій осі, з обох
      // напрямків. Фізичний прохід сам по собі не виявить візуальної стіни.
      const lens=[...steps];
      lens.splice(1,0,{x:d.tunnelStartX+10,z:d.entranceZ});
      w.update(.016,new Vector3(d.x,d.y,d.z));
      g.level.scene.updateMatrixWorld(true);
      const point=q=>new Vector3(q.x,d.floorHeightAt(q.x,q.z)+1.62,q.z);
      for(const path of [lens,[...lens].reverse()]){
        for(let i=1;i<path.length;i++){
          const start=point(path[i-1]),v=point(path[i]).sub(start);
          const length=v.length();
          const beam=new Raycaster(start,v.normalize(),.01,length-.01);
          const objects=[w.staticGroup,d.tunnel,d.interior.group];
          const hit=beam.intersectObjects(objects,true)[0];
          if(hit)row.blocked.push([i,hit.object.name,hit.point.toArray()]);
        }
      }
      for(let j=1;j<steps.length;j++){
        const a=steps[j-1],b=steps[j];
        const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)*2);
        for(let i=1;i<=n;++i){
          const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;
          const y=d.floorHeightAt(x,z),hit=w.collide(x,z,.45,y,true);
          row.positions++;
          if(Math.hypot(hit.x-x,hit.z-z)>.002){
            row.push++;
            (row.bump??=[]).push([x-d.tunnelStartX,z-d.entranceZ,hit.x-x,hit.z-z]);
          }
          g.test.teleport(x,z);
          p.onGround=true;p._camInit=false;
          if(!p.inCastleDungeon)row.stuck++;
          for(const pitch of [-.78,-.17,.54]){
            p.pitch=pitch;
            for(let k=0;k<12;k++){
              p.yaw=k*Math.PI/6;
              for(let i=0;i<5;i++)p._updateCamera(.04,0);
              const a=p.camera.position,f=d.floorHeightAt(a.x,a.z);
              if(f==null||a.y<f+.133||a.y>f+5.457){
                row.clip++;row.first??={x,z,pitch,yaw:k,cam:a.toArray(),f};
              }
              row.poses++;
            }
          }
        }
      }
      results.push(row);
    }
    return results;
  });
  for(const row of result)console.log(JSON.stringify(row));
  for(const row of result)assert.equal(row.clip+row.push+row.stuck+row.blocked.length,0);
  assert.deepEqual(errors,[]);
}finally {await closeTest()}
