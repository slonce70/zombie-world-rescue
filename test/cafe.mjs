// Проходимо наскрізь з вулиці в провулок за прилавками. Кафе
// справді працює всередині, балон забирається з підлоги й лише в сюжеті.
import {openBrowserTest} from './_browser.mjs';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:true,viewport:{width:844,height:390},isMobile:true,serviceWorkers:'block'},
  captureConsole:false,
});
try{
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  await page.evaluate(()=>{
    window.g=window.__game;g.renderer.setAnimationLoop(null);g._ticker?.terminate();
  });
  const result=[];
  for(const size of ['standard','small','large','huge']){
    const row=await page.evaluate(async size=>{
      if(g.level)g.endLevel();
      await g.startLevel('FRA',{mapSize:size});
      const l=g.level,w=l.world,p=l.player,stick=g.input.touchMove,d=l.missions.delegate;
      const cafe=w.art.sites.get('cafe'),{x,y,z}=cafe.origin;
      const m=d.get('balloon'),item=m.items[1];
      const data={size,routes:0,walked:0,errors:[]};
      l.missions.update(.016,g.input,true);
      if(m.state!=='locked'||item.mesh.visible||m.dest.ring.visible)data.errors.push('закритий етап');
      if(Math.hypot(item.x-x,item.z-z)>.002||Math.abs(item.y-y-.234)>.005)data.errors.push('розташування балона');
      if(l.effects.coins.filter(c=>c.type==='food'&&Math.abs(c.mesh.position.x-x+6.578)<.074).length!==2)data.errors.push('круасани');
      const set=(px,pz)=>{g.test.teleport(px,pz);p.onGround=true;p.vel.set(0,0,0)};
      g.test.completeStoryObjective(g.test.storyObjectiveIds()[0]);
      set(x-10.4,z);
      l.missions.update(.016,g.input,true);
      if(m.state!=='active'||!item.mesh.visible||!item.icon.visible||m.dest.ring.visible)data.errors.push('активний етап');
      for(const hz of [30,60]){
        for(const sign of [-1,1]){
          const start=x+(sign===1?-10.6:5.5),end=x+(sign===1?5.5:-10.6);
          set(start,z);
          p.yaw=-sign*Math.PI*.5;
          let reached=false;
          for(let i=0;i<5*hz;i++){
            const px=p.pos.x,heading=p.yaw;
            stick.x=0;stick.z=-1;
            p.update(1/hz,g.input,true);
            if(Math.abs(p.yaw-heading)>1e-6)throw Error('відхилення при русі прямо');
            if(Math.abs(p.pos.x-x)<.12&&!item.taken){
              g.input.justPressed.add('KeyE');g.input.keys.add('KeyE');
              l.missions.update(1/hz,g.input,true);
              g.input.keys.delete('KeyE');
              if(!item.taken||item.icon.visible||m.found!==1)data.errors.push('підбір');
            }
            data.walked+=Math.abs(p.pos.x-px);
            g.input.postUpdate();
            if((p.pos.x-end)*sign>=0){data.routes++;reached=true;break}
          }
          if(!reached){
            const blockers=w.colliders.filter(c=>Math.hypot(c.x-p.pos.x,c.z-p.pos.z)<c.r+.485)
              .map(c=>[c.x,c.z,c.r,c.top]);
            data.errors.push(JSON.stringify({sign,hz,start,end,x,z,stop:p.pos.toArray(),yaw:p.yaw,blockers}));
          }
        }
      }
      const parts=w.destructibles.filter(a=>a.mesh.parent===cafe.group);
      if(parts.map(a=>a.type).join(',')!=='glass,door')data.errors.push('інтерактивні елементи');
      for(const a of parts)if(!w.removeDestructible(a)||w.removeDestructible(a))data.errors.push('повтор');
      return data;
    },size);
    result.push(row);
    console.log(size,row.routes,Math.round(row.walked),row.errors.join(' | '));
  }
  assert.deepEqual(errors,[]);
  for(const row of result){
    assert.equal(row.routes,4,row.size);
    assert.deepEqual(row.errors,[],row.size);
  }
}finally{await closeTest()}
