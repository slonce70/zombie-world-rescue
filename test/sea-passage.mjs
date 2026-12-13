// Перехід через Босфор з погляду всіх чотирьох учасників. За один знімок
// стану відтворюємо позиції на причалі й на палубі після пізнього входу.
import {openBrowserTest} from './_browser.mjs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:true,viewport:{width:844,height:390},isMobile:true,serviceWorkers:'block'},
  captureConsole:false,
});
const output=process.env.ZR_DIR||'shots/v810/tests/sea';
try{
  await mkdir(output,{recursive:true});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  const data=await page.evaluate(async()=>{
    const g=window.__game;
    g.renderer.setAnimationLoop(null);
    g._ticker?.terminate();
    const {dockFerry,sail}=await import('/src/landscape/ferry.js');
    const results=[];
    for(const size of ['standard','small','large','huge']){
      if(g.level)g.endLevel();
      await g.startLevel('TUR',{mapSize:size});
      const l=g.level,w=l.world,m=l.missions.delegate.get('shiprescue');
      const p=l.player;
      const span=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
      for(const hz of [30,60])for(const mask of [2,30]){
        m.riderMask=mask;
        const row={size,hz,mask,frames:0,people:100,crew:100,riders:100,rail:100,landing:100,step:0,water:0,air:0};
        const team=mask===30;
        let old,aboard;
        function verify(riders=[]){
          row.frames++;
          const pax=m.people.map(r=>r.group.position);
          const origin=m.ship.position;
          for(let i=0;i<3;i++){
            const a=pax[i];
            for(const b of pax.slice(i+1))row.people=Math.min(row.people,span(a,b));
            for(const b of riders)row.crew=Math.min(row.crew,span(a,b));
          }
          for(let i=0;i<riders.length;i++)for(const b of riders.slice(i+1))row.riders=Math.min(row.riders,span(riders[i],b));
          for(const q of [...riders,...pax]){
            const x=Math.abs(q.x-origin.x),z=Math.abs(q.z-origin.z);
            const pier=w.ports.some(a=>q.x>a.site.x+2.383&&q.x<a.landingX+.6&&Math.abs(q.z-a.site.z)<2.321);
            const deck=x<2.622&&z<2.626;
            if(!pier&&!deck||Math.abs(q.y-m.waterY-1.1)>.021)row.air++;
            if(deck&&x>2.066&&x<2.533)row.rail=Math.min(row.rail,.803-z);
            for(const port of w.ports){
              for(const post of [port.site.x+2.93,port.landingX+.28]){
                row.landing=Math.min(row.landing,Math.hypot(q.x-post,Math.abs(q.z-port.site.z)-2.55));
              }
            }
          }
          const now=pax.map(q=>({x:q.x,z:q.z-(aboard?origin.z:0)}));
          if(old)for(let i=0;i<3;i++)row.step=Math.max(row.step,span(now[i],old[i]));
          old=now;
        }
        m.state='active';m.phase='rescue';
        aboard=false;
        for(let i=0;i<=hz*2;i++){
          m.rescueProgress=i/(hz*2);
          dockFerry(l,m);
          verify();
        }
        const start=m.people.map(r=>r.group.position.clone());
        old=null;aboard=true;m.phase='returning';
        for(let i=0;i<=hz*8;i++){
          const riders=[];
          for(let pid=1;pid<=(team?4:1);pid++){
            sail({world:w,player:p,net:{myPid:()=>pid}},m,i/(hz*8),true,true);
            riders.push(p.pos.clone());
          }
          if(i===0&&m.people.some((r,k)=>span(r.group.position,start[k])>.03))throw Error('ривок на посадці');
          const origin=m.ship.position;
          if(!w.inWater(origin.x,origin.z)||w.groundH(origin.x,origin.z)>m.waterY-.245)row.water++;
          verify(riders);
        }
        const end=m.people.map(r=>r.group.position.clone());
        old=null;aboard=false;m.phase='unload';
        for(let i=0;i<=hz*2;i++){
          m.unloadProgress=i/(hz*2);
          dockFerry(l,m);
          if(i===0&&m.people.some((r,k)=>span(r.group.position,end[k])>.03))throw Error('ривок на виході');
          verify();
        }
        for(const [k,v] of Object.entries(row))if(typeof v==='number')row[k]=+v.toFixed(5);
        results.push(row);
      }
    }
    return results;
  });
  await writeFile(output+'/passage.json',JSON.stringify(data,null,2)+'\n');
  console.table(data);
  assert.deepEqual(errors,[]);
  for(const q of data){
    assert.equal(q.water,0,q.size+' поза руслом');
    assert.equal(q.air,0,q.size+' без опори');
    assert.ok(q.people>.71&&q.crew>.67&&q.riders>.65,'люди накладаються '+JSON.stringify(q));
    assert.ok(q.rail>.28&&q.landing>.43,'перешкоди '+JSON.stringify(q));
    assert.ok(q.step*q.hz<11.85,'стрибок '+JSON.stringify(q));
  }
}finally {await closeTest()}
