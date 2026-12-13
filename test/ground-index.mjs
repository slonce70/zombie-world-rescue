// Індекс стосується лише вузького узбіччя. Контрольна група обходить
// всі дороги на тому самому рівні з незмінними шумами, берегами та мостами.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {openBrowserTest} from './_browser.mjs';
const selected=process.argv.slice(2).filter(s=>/^[A-Z]{3}$/.test(s));
const sizes=process.argv.includes('--all')?['standard','small','large','huge']:['standard'];
const {BASE,ctx,page,closeTest,errors}=await openBrowserTest({
  context:{serviceWorkers:'block'},captureConsole:false,
});
try{
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  const ids=await page.evaluate(async()=>{
    window.__game.renderer.setAnimationLoop(null);
    window.__game._ticker?.terminate();
    return (await import('/src/countries.js')).CAMPAIGN_ORDER;
  });
  const result=[];
  await mkdir('shots/v810/measure',{recursive:true});
  for(const size of sizes)for(const id of selected.length?selected:ids){
    const row=await page.evaluate(async({id,size})=>{
      const g=window.__game;
      if(g.level)g.endLevel();
      await g.startLevel(id,{mapSize:size});
      const w=g.level.world,ref=Object.create(w),data=[];
      ref._nearRoad=function(x,z){return w.roadDist(x,z)};
      // Границі клітин включно з від'ємними координатами, центр та краї кожної дороги.
      const bound=w.map.bound;
      for(let x=Math.floor(-bound/16)*16;x<=bound;x+=16){
        for(let z=Math.floor(-bound/16)*16;z<=bound;z+=16){
          data.push(x,z,x-.00001,z+.00001,x+.00001,z-.00001);
        }
      }
      for(const [x,z,u,v] of w.roadSegs){
        const len=Math.hypot(u-x,v-z)||1;
        for(let i=0;i<8;i++)for(const r of [-10,-9,-6,-2.4,0,2.4,6,9,10]){
          data.push(x+i*(u-x)/7+r*(v-z)/len,z+i*(v-z)/7-r*(u-x)/len);
        }
      }
      const pts=new Float64Array(data),output=[new Float64Array(pts.length/2),new Float64Array(pts.length/2)];
      let diff=0,dist=0;
      const run=slow=>{
        const target=slow?ref:w,out=output[slow];
        const start=performance.now();
        for(let i=0;i<pts.length;i+=2)out[i/2]=target.groundH(pts[i],pts[i+1]);
        return performance.now()-start;
      };
      run(0);run(1);
      const samples=[[],[]];
      for(const n of [1,0,0,1,1,0])samples[n].push(run(n));
      for(let i=0;i<pts.length;i+=2){
        const x=pts[i],z=pts[i+1];
        diff=Math.max(diff,Math.abs(output[0][i/2]-output[1][i/2]));
        dist=Math.max(dist,Math.abs(w._nearRoad(x,z)-Math.min(10,w.roadDist(x,z))));
      }
      const [grid,full]=samples.map(v=>+v.sort((a,b)=>a-b)[1].toFixed(3));
      return {id,size,pts:pts.length/2,diff,dist,grid,full};
    },{id,size});
    result.push(row);
    assert.equal(row.diff,0,JSON.stringify(row));
    assert.equal(row.dist,0,JSON.stringify(row));
    console.log(id,size,row.pts,row.grid,row.full);
  }
  const total=k=>result.reduce((s,p)=>s+p[k],0);
  console.log(total('pts'),'точок, повний обхід / індекс',+(total('full')/total('grid')).toFixed(2));
  await writeFile('shots/v810/measure/ground-index.json',JSON.stringify(result,null,2)+'\n');
  assert.deepEqual(errors,[]);
}finally {await closeTest()}
