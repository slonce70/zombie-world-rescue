// Фізична прохідність. Для кожної поперечної смуги дороги має існувати
// суха смуга завширшки не менш ніж 1.2 м, досяжна від попереднього кроку.
import {mkdir,writeFile} from 'node:fs/promises';
import {openBrowserTest} from './_browser.mjs';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:true,viewport:{width:844,height:390},serviceWorkers:'block'},
  captureConsole:false,
});
const select=process.argv.slice(2).filter(s=>/^[A-Z]{3}$/.test(s));
const sizes=process.argv.includes('--all')?['standard','small','large','huge']:['standard'];
try{
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  const all=await page.evaluate(async()=>{
    window.__game.renderer.setAnimationLoop(null);
    return (await import('/src/countries.js')).CAMPAIGN_ORDER;
  });
  const result=[];
  const root='shots/v810/tests/';
  await mkdir(root,{recursive:true});
  for(const size of sizes)for(const id of select.length?select:all){
    const row=await page.evaluate(async({id,size})=>{
      const g=window.__game;
      if(g.level)g.endLevel();
      await g.startLevel(id,{mapSize:size});
      const w=g.level.world;
      const out={id,size,lanes:0,metres:0,samples:0,detours:0,issues:[]};
      function check(x,z){
        const hit=w.collide(x,z,.6);
        if(Math.hypot(hit.x-x,hit.z-z)>.002)return false;
        return !!w.bridgeAt(x,z,-.591)||!w.inWater(x,z);
      }
      const offsets=[0,.47,-.47,.94,-.94,1.41,-1.41,1.88,-1.88];
      for(const [i,line] of w.roads.entries()){
        let previous=[0];
        let gap=null;
        out.lanes++;
        for(let j=1;j<line.length;j++){
          const [sx,sz]=line[j-1],[ex,ez]=line[j];
          const dx=ex-sx,dz=ez-sz,len=Math.hypot(dx,dz),n=Math.ceil(len/.44);
          out.metres+=len;
          for(let k=0;k<=n;k++){
            const t=k/n,x=sx+dx*t,z=sz+dz*t;
            if(Math.hypot(x,z)>w.map.bound-.7)continue;
            out.samples++;
            const valid=offsets.filter(d=>check(x-d*dz/len,z+d*dx/len));
            if(!valid.includes(0))out.detours++;
            const free=valid.filter(d=>previous.some(p=>Math.abs(p-d)<.481));
            if(!valid.length||!free.length){
              if(!gap){
                const c=w.colliders.filter(c=>Math.hypot(c.x-x,c.z-z)<c.r+.67);
                const reason=w.inWater(x,z)&&!w.bridgeAt(x,z)?'water':
                  c.length?c[0].r.toFixed(2):'pinch';
                gap={line:i,j,x:+x.toFixed(2),z:+z.toFixed(2),length:0,reason};
                out.issues.push(gap);
              }
              gap.length+=len/n;
              previous=valid.length?valid:offsets;
            }else{
              gap=null;previous=free;
            }
          }
        }
      }
      out.metres=Math.round(out.metres);
      for(const issue of out.issues)issue.length=+issue.length.toFixed(2);
      return out;
    },{id,size});
    result.push(row);
    console.log(id,size,row.detours,row.issues.map(r=>r.line+'/'+r.j+' '+r.x+','+r.z+' '+r.length+'m '+r.reason).join(' | '));
    await writeFile(root+'streets'+(select.length?'-'+select.join('-'):'')+'.json',JSON.stringify(result,null,2)+'\n');
  }
  assert.deepEqual(errors,[]);
  assert.equal(result.flatMap(v=>v.issues).length,0,'Звуження на дорогах');
}finally{await closeTest()}
