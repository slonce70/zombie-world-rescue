// Додаткова точка порятунку не перекриває обов’язкових предметів,
// не тоне, не зависає на схилі. Дійти від входу можна із закритими дверима.
import {openBrowserTest} from './_browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:true,viewport:{width:844,height:390},isMobile:true,serviceWorkers:'block'},
  captureConsole:false,
});
const output=process.env.ZR_DIR||'shots/v810/tests/friends';
const sizes=process.argv.includes('--all')?['standard','small','large','huge']:['standard'];
const select=process.argv.slice(2).filter(s=>/^[A-Z]{3}$/.test(s));
try{
  await mkdir(output,{recursive:true});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  const all=await page.evaluate(async()=>{
    window.g=window.__game;g.renderer.setAnimationLoop(null);g._ticker?.terminate();
    return (await import('/src/countries.js')).CAMPAIGN_ORDER;
  });
  const result=[];
  for(const size of sizes)for(const id of select.length?select:all){
    const row=await page.evaluate(async({id,size})=>{
      const {walkingRoute}=await import('/src/landscape/routes.js');
      if(g.level)g.endLevel();
      g.save.friends={};
      await g.startLevel(id,{mapSize:size});
      const l=g.level,w=l.world,q=l.rescueCage;
      const data={id,size,errors:[],relief:0,walk:0,guards:0,mission:500};
      if(!q||!q.active)return {...data,errors:['порятунок відсутній']};
      const {cageX:x,cageY:y,cageZ:z}=q;
      const p={x,y,z};
      const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
      const fail=msg=>data.errors.push(msg);
      const test=(label,p,r)=>{
        const h=w.groundH(p.x,p.z);
        if(!Number.isFinite(h)||!Number.isFinite(p.x+p.z)||Math.hypot(p.x,p.z)>w.layout.BOUND-r)fail(label+' край');
        if(w.inWater(p.x,p.z)||w.bridgeAt(p.x,p.z,r))fail(label+' вода');
        const a=w.collide(p.x,p.z,r,h);
        if(d(a,p)>.02)fail(label+' стіна');
        if(w.floorAt(p.x,p.z,Infinity)>h+.6)fail(label+' накриття');
      };
      data.position=[x,y,z].map(u=>+u.toFixed(2));
      const block=q.blocker;
      if(!block||!w.colliders.includes(block)||d(w.collide(x,z,.45,y),p)<1.645)fail('вхід без колізії');
      if(w.floorAt(x,z,Infinity)>y+.39||w.inWater(x,z))fail('друг під накриттям');
      if(w.colliders.some(o=>o!==block&&!o.dungeon&&d(o,x,z)<o.r+1.644))fail('сусідня стіна');
      for(let j=0;j<20;j++){
        const angle=j*Math.PI/10;
        const u=x+Math.sin(angle)*1.486,v=z+Math.cos(angle)*1.486;
        data.relief=Math.max(data.relief,Math.abs(w.groundH(u,v)-y));
        if(w.inWater(u,v))fail('вода на краю');
      }
      if(data.relief>.19)fail('схил');
      if(w.roadDist(x,z)<3.989||w.bridgeAt(x,z,3.8))fail('дорога');
      for(const m of l.missions.delegate?.missions||[]){
        for(const q of [...m.items||[],...m.challenge?.route||[],...m.entrance?.points||[],...m.points||[],
          ...m.nestList||[],m.repairPoint,m.dest,m.boards,m.site]){
          if(q&&Number.isFinite(q.x+q.z))data.mission=Math.min(data.mission,d(p,q));
        }
      }
      if(data.mission<7)fail('завдання');
      if(d(w.layout.arena,p)<w.layout.arena.r+3)fail('арена');
      const path=walkingRoute(w,l.player.pos,p);
      if(!path.length||d(p,path.at(-1).x,path.at(-1).z)>2.49)fail('маршрут');
      for(let i=0;i<path.length;i++)data.walk+=d(i?path[i-1]:l.player.pos,path[i]);
      const guards=[];
      for(const z of q.guards){
        data.guards++;
        test(z.type,z,.474);
        if(d(z,p)<3||d(z,p)>7.51)fail('вартовий далеко');
        if(guards.some(b=>d(b,z)<1.645))fail('зіткнення охорони');
        guards.push(z);
      }
      if(data.guards<3||data.guards>5)fail('склад');
      let calls=0;
      q.group.traverse(o=>{if(o.isMesh)calls++});
      data.calls=calls;
      if(calls!==3)fail('кількість сіток');
      const atlas=g.hud.atlas;
      q.hintShown=true;
      atlas.toggle();atlas.switchRoute();
      const tracked=g.hud._waypointTarget(l);
      if(!q.tracking||tracked?.icon!=='🤝'||!atlas.trace(l,tracked).length)fail('маяк друга');
      atlas.close();
      q._rescue();
      if(g.hud._waypointTarget(l)?.icon==='🤝')fail('залишилась іконка');
      if(w.colliders.includes(block)||d(w.collide(x,z,.45,y),p)>.002)fail('вихід заблоковано');
      let last=q.rig.group.position.clone();
      for(let i=0;i<45;i++){
        q.update(1/30,g.input,true);
        const next=q.rig.group.position;
        if(!Number.isFinite(next.x+next.y+next.z)||last.distanceTo(next)>.228)fail('переміщення при звільненні');
        last.copy(next);
      }
      if(q.gates.some(g=>Math.abs(g.rotation.y)<1.5)||Math.hypot(last.x-x,last.z-z)<2.06)fail('замкнено');
      q.update(.3,g.input,true);
      if(q.active||q.group||q.rig||!g.save.friends[id])fail('збереження');
      return data;
    },{id,size});
    result.push(row);
    console.log(id,size,row.guards,row.relief.toFixed(2),Math.round(row.walk),row.mission.toFixed(1),row.errors.length?row.errors.join(' | '):'✓');
  }
  await writeFile(output+'/friends.json',JSON.stringify(result,null,2)+'\n');
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.filter(r=>r.errors.length).map(r=>[r.id,r.size,r.errors]),[]);
}finally {await closeTest()}
