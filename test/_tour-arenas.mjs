import {openBrowserTest} from './_browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{serviceWorkers:'block',viewport:{width:1280,height:720}},captureConsole:false,
});
const output=process.env.ZR_DIR||'shots/v810/art/arenas';
const selected=process.argv.slice(2).filter(s=>/^[A-Z]{3}$/.test(s));
try{
  await mkdir(output,{recursive:true});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  const all=await page.evaluate(async()=>{
    window.g=window.__game;
    g.renderer.setAnimationLoop(null);
    g._ticker?.terminate();
    return (await import('/src/countries.js')).CAMPAIGN_ORDER;
  });
  const sizes=process.argv.includes('--all')?['standard','small','large','huge']:['standard'];
  for(const size of sizes)for (const id of selected.length?selected:all){
    const row=await page.evaluate(async({id,size})=>{
      const THREE=await import('three');
      if(g.level)g.endLevel();
      await g.startLevel(id,{mapSize:size});
      const l=g.level,w=l.world,q=w.layout.arena,y=w.groundH(q.x,q.z);
      const views=[];
      for(const m of l.missions.delegate.missions)if(m.beam)m.beam.group.visible=false;
      const street=w.roads.flat().map(([x,z])=>({x:x-q.x,z:z-q.z,d:Math.hypot(x-q.x,z-q.z)})).sort((a,b)=>a.d-b.d);
      const toStreet=street[0];
      const yaw=w.finaleGround?.yaw??Math.atan2(toStreet.x,toStreet.z);
      const point=([x,h,z])=>new THREE.Vector3(q.x+Math.cos(yaw)*x+Math.sin(yaw)*z,
         y+h,q.z+Math.cos(yaw)*z-Math.sin(yaw)*x);
      const visit=(view,offsets,target,fov)=>{
        const cam=new THREE.PerspectiveCamera(fov,innerWidth/innerHeight,.055,l.player.camera.far);
        cam.position.copy(point(offsets));
        cam.lookAt(point(target));
        w.followSun(q.x,q.z);
        w.update(.016,cam.position);
        g.renderer.shadowMap.needsUpdate=true;
        g.renderer.render(l.scene,cam);
        views.push({view,m:g.renderer.info.render.calls,tris:g.renderer.info.render.triangles,
          jpg:g.renderer.domElement.toDataURL('image/jpeg',.952).split(',')[1]});
      };
      const r=q.r;
      visit('arena',[r*.92, r*.947, r*1.77],[0,2.1,0],41);
      visit('entry',[r*.341,5.738,r*1.487],[0,3.8,r*.728],52);
      l.zombies.spawnBoss();
      visit('rival',[3.597,3.37,5.415],[0,2.482,-5.34],48);
      w.setNight(1);
      visit('arena-night',[r*.887,r*.665,r*1.676],[0,2.707,0],42);
      return {views,near:street.filter(o=>o.d<r+13).map(p=>[p.x,p.z].map(Math.round)),yaw};
    },{id,size});
    for(const v of row.views)await writeFile(output+'/'+id+'-'+(size==='standard'?'':size+'-')+v.view+'.jpg',Buffer.from(v.jpg,'base64'));
    console.log(id,size,row.yaw.toFixed(2),JSON.stringify(row.near),row.views.map(v=>v.view+' '+v.m+'/'+Math.round(v.tris/1000)).join(' '));
  }
  assert.deepEqual(errors,[]);
}finally {await closeTest()}
