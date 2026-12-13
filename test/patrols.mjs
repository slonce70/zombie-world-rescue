// Карта вже завантажена, охорона за межами активного радіуса не має
// змінювати координати щокадру. Ніяких підмін spawn, фізики чи LOD.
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
    window.__game._ticker?.terminate();
    return (await import('/src/countries.js')).CAMPAIGN_ORDER;
  });
  const result=[];
  const root=process.env.ZR_DIR||'shots/v810/tests';
  await mkdir(root,{recursive:true});
  for(const size of sizes)for(const id of select.length?select:all){
    const row=await page.evaluate(async({id,size})=>{
      const g=window.__game;
      if(g.level)g.endLevel();
      await g.startLevel(id,{mapSize:size});
      const l=g.level,w=l.world;
      const out={id,size,count:0,stationary:0,guards:0,groups:[],errors:[]};
      const pair=q=>[q.x,q.z].map(x=>+x.toFixed(2));
      const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
      const list=l.zombies.list.filter(q=>!q.sleeping&&((q.groupId>=0&&q.groupId<=5)||
        [100,101,102].includes(q.groupId)||q.golden));
      const checked=[];
      for(const q of list){
        out.count++;
        if(q.guard)out.guards++;
        if(q.groupId>=0&&q.groupId<=5&&q.type!=='robot')out.groups[q.groupId]=pair(q.anchor);
        const fail=reason=>out.errors.push(reason+' @ '+pair(q)+' '+q.type+' #'+q.nid);
        const p=w.collide(q.x,q.z,q.rig.radius,q.y);
        if(distance(p,q)>.005)fail('колізія');
        if(!w.bridgeAt(q.x,q.z)&&w.inWater(q.x,q.z))fail('вода');
        const rally=w.map.storySites?.village;
        if(rally&&distance(q,rally)<rally.r)fail('евакуаційний майданчик');
        if(Math.hypot(q.x,q.z)+q.rig.radius>w.map.bound)fail('межа');
        if(w.floorAt(q.x,q.z,Infinity)>q.y+.92)fail('під дахом');
        if(Math.abs(w.walkH(q.x,q.z)-q.y)>.32)fail('опора');
        if(checked.some(z=>distance(z,q)<q.rig.radius+z.rig.radius))fail('накладання');
        checked.push(q);
      }
      if(out.groups.length!==6||out.guards<21)out.errors.push('відсутні патрулі');
      const far=list.filter(q=>q.guard&&distance(l.player.pos,q)>121);
      const prev=far.map(q=>({x:q.x,z:q.z}));
      out.stationary=far.length;
      for(let i=0;i<16;i++){
        g._step(1/30,true);
        far.forEach((q,j)=>{
          if(distance(prev[j],q)>.05)out.errors.push('стрибок #'+q.nid+' '+pair(prev[j])+' → '+pair(q));
          prev[j].x=q.x;prev[j].z=q.z;
        });
      }
      return out;
    },{id,size});
    result.push(row);
    console.log(id,size,row.count,row.stationary,row.errors.length,row.errors.slice(0,2).join(' | '));
  }
  await writeFile(root+'/patrols.json',JSON.stringify(result,null,2)+'\n');
  const sum=k=>result.reduce((a,q)=>a+q[k],0);
  console.log({maps:result.length,spawns:sum('count'),far:sum('stationary'),errors:result.reduce((a,q)=>a+q.errors.length,0)});
  assert.deepEqual(errors,[]);
  for(const size of sizes){
    const layouts=result.filter(q=>q.size===size).map(q=>JSON.stringify(q.groups));
    assert.equal(new Set(layouts).size,layouts.length,'країни з однаковими позиціями патрулів');
  }
  assert.deepEqual(result.flatMap(r=>r.errors).slice(0,25),[]);
}finally{await closeTest()}
