// Вимір у русі. Цикл рендера, бій, годинник і адаптація якості
// працюють у реальному часі. Не робимо знімків під час серії.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {openBrowserTest} from './_browser.mjs';
const {v:version}=JSON.parse(await readFile('version.json','utf8'));
const mobile=!process.argv.includes('--desktop');
const viewport=mobile?{width:844,height:390}:{width:1440,height:900};
const {BASE,page,ctx,closeTest,errors,browser}=await openBrowserTest({
  context:{hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?2:1,viewport,serviceWorkers:'block'},
  captureConsole:false,
});
try{
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.addInitScript(()=>{let n=1377;Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)});
  await page.goto(BASE+'/?test&fresh&lang=uk&mute&seed=1377');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  const data={viewport,browser:browser.version(),samples:[]};
  for(const id of ['UKR','JPN','CHN']){
    const row=await page.evaluate(async({id,mobile})=>{
      const g=window.__game;
      if(g.level)g.endLevel();
      const launch=performance.now();
      await g.startLevel(id);
      const ready=performance.now()-launch;
      const l=g.level,w=l.world,p=l.player,stick=g.input.touchMove;
      g.test.god();
      if(id!=='UKR'){l.stats.time=150;g._updateDayNight()}
      const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const prev=p.pos.clone();
      const clock=await next(),road=w.roads[0];
      // Мітка rAF може належати початку кадру, що будував рівень.
      // Додатково фіксуємо реальне очікування після відкриття керування.
      const firstMs=performance.now()-launch-ready;
      let last=clock,meters=0,index=1,frames=0;
      const cold=[],motion=[],ratio=[],triangles=[],calls=[];
      const frame=g.renderer.info.render.frame;
      while(last-clock<14000){
        const [x,z]=road[index];
        const heading=Math.atan2(p.pos.x-x,p.pos.z-z);
        p.yaw+=Math.atan2(Math.sin(heading-p.yaw),Math.cos(heading-p.yaw))*.14;
        if(mobile){
          stick.x=Math.sin(p.yaw-heading);stick.z=-Math.cos(p.yaw-heading);
          g.input.touchSprint=false;
        }else g.input.keys.add('KeyW');
        const time=await next();
        if(document.hidden||l!==g.level||g.paused)throw Error('Перервано гру '+id);
        const d=prev.distanceTo(p.pos);
        if(d>1.3)throw Error('Стрибок позиції '+d);
        meters+=d;
        prev.copy(p.pos);
        if(Math.hypot(x-p.pos.x,z-p.pos.z)<2.07)index=Math.min(road.length-1,index+1);
        frames++;
        (last-clock<2000?cold:motion).push(time-last);
        ratio.push(g.renderer.getPixelRatio());
        triangles.push(g.renderer.info.render.triangles);
        calls.push(g.renderer.info.render.calls);
        last=time;
      }
      stick.x=stick.z=0;g.input.keys.delete('KeyW');
      const round=x=>+x.toFixed(2);
      const distribution=arr=>{
        arr.sort((a,b)=>a-b);
        const q=n=>arr[Math.ceil(n*arr.length)-1];
        return {fps:round(1000*arr.length/arr.reduce((s,n)=>s+n,0)),frames:arr.length,
          over22:arr.filter(x=>x>22).length,p50:round(q(.5)),p95:round(q(.95)),p99:round(q(.99)),max:round(q(1))};
      };
      return {id,version:window.__APP_VERSION,night:l.nightK,loadMs:round(ready),firstMs:round(firstMs),meters:round(meters),
        renderFrames:g.renderer.info.render.frame-frame,frames,cold:distribution(cold),motion:distribution(motion),
        maxCalls:Math.max(...calls),maxTriangles:Math.max(...triangles),ratio:[Math.min(...ratio),Math.max(...ratio)]};
    },{id,mobile});
    console.log(JSON.stringify(row));
    data.samples.push(row);
  }
  assert.deepEqual(errors,[]);
  await writeFile('docs/benchmarks/v'+version+'-motion-'+(mobile?'mobile':'desktop')+'.json',JSON.stringify(data,null,2)+'\n');
  for(const r of data.samples){
    assert.equal(r.version,version);
    assert.ok(r.meters>45,r.id+' '+r.meters);
    assert.equal(r.frames,r.renderFrames);
  }
}finally{await closeTest()}
