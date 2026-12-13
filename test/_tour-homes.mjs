// Вітрина будинків на справжній мапі. Не ставимо реквізит у тесті.
import {openBrowserTest} from './_browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{serviceWorkers:'block',viewport:{width:1152,height:720}},captureConsole:false,
});
const output=process.env.ZR_DIR||'shots/v810/art/homes';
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
  for (const id of selected.length?selected:all){
    const views=await page.evaluate(async id=>{
      const THREE=await import('three');
      if(g.level)g.endLevel();
      await g.startLevel(id);
      const l=g.level,w=l.world;
      const views=[];
      for(const m of l.missions.delegate.missions)if(m.beam)m.beam.group.visible=false;
      const homes=w.map.houses.filter(o=>!o.skipAuto);
      const visit=(home,name,dx,y,dz,ty,fov)=>{
        const cam=new THREE.PerspectiveCamera(fov,innerWidth/innerHeight,.06,1100);
        const {x,z,ry}=home;
        const c=Math.cos(ry),s=Math.sin(ry),h=w.groundH(x,z);
        cam.position.set(x+dx*c+dz*s,h+y,z+dz*c-dx*s);
        cam.lookAt(x,h+ty,z);
        w.followSun(x,z);w.update(.016,cam.position);
        g.renderer.shadowMap.needsUpdate=true;
        g.renderer.render(l.scene,cam);
        views.push({name,x,z,jpg:g.renderer.domElement.toDataURL('image/jpeg',.952).split(',')[1]});
      };
      const a=homes.find(o=>o.enterable&&!o.surprise);
      const b=homes.find(o=>!o.enterable);
      const c=homes.find(o=>o.enterable&&o.surprise);
      visit(a,'front',id==='SWE'?6.277:-6.377,5.162,-10.48,3.126,40);
      visit(b,'street',6.748,5.885,11.44,3.116,38);
      visit(c,'second',4.21,6.43,-11.356,2.67,36);
      const f=w.floors.find(q=>q.x===a.x&&q.z===a.z);
      visit(a,'inside',.898,2.19,-f.d*.5+.517,1.66,84);
      return views;
    },id);
    for(const v of views)await writeFile(output+'/'+id+'-'+v.name+'.jpg',Buffer.from(v.jpg,'base64'));
    console.log(id,views.map(v=>[v.name,v.x,v.z]));
  }
  assert.deepEqual(errors,[]);
}finally {await closeTest()}
