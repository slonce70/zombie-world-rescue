// Час від вибору країни до доступного керування та перших кадрів.
import assert from 'node:assert/strict';
import {openBrowserTest} from './_browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
const output=process.env.ZR_DIR||'shots/v810/entry';
const mobile=!process.argv.includes('--desktop');
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?2:1,viewport:mobile?
    {width:844,height:390}:{width:1440,height:900},serviceWorkers:'block'},captureConsole:false,
});
try{
  await mkdir(output,{recursive:true});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute&seed=1377');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  const result=[];
  for(const id of ['UKR','JPN','CHN','UKR']){
    const row=await page.evaluate(async id=>{
      const g=window.__game;
      if(g.level)g.endLevel();
      const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      await next();await next();
      const now=()=>performance.now(),round=x=>Math.round(x*10)/10;
      let priming=0,compile=0;
      const r=g.renderer,render=r.render,build=r.compile;
      const runs=[];
      r.render=function(s,c){
        const t=now();
        const ret=render.call(this,s,c);
        if(s!==g.globe.scene){
          if(g._startingLevel)priming+=now()-t;
          else runs.push(round(now()-t));
        }
        return ret;
      };
      r.compile=function(...args){
        const t=now(),out=build.apply(this,args);compile+=now()-t;return out;
      };
      const start=now();
      await g.startLevel(id);
      const ready=now(),deltas=[];
      let last=ready;
      while(deltas.length<14){
        await next();
        const tick=now();deltas.push(round(tick-last));last=tick;
      }
      r.render=render;r.compile=build;
      if(g.state!=='level'||g.level.countryId!==id||!runs.length)throw Error(id);
      return {id,ready:round(ready-start),first:round(ready-start+deltas[0]),priming:round(priming),compile:round(compile),deltas,runs};
    },id);
    result.push(row);
    console.log(id,row.ready,row.first,row.priming,row.compile,JSON.stringify(row.deltas.slice(0,6)),JSON.stringify(row.runs.slice(0,5)));
  }
  await writeFile(output+'/'+(mobile?'mobile':'desktop')+'.json',JSON.stringify(result,null,2)+'\n');
  assert.deepEqual(errors,[]);
}finally{await closeTest()}
