// Париж: стрибаємо з вулиці, йдемо по галереї, перестрибуємо на верх
// і обходимо шпиль. Рим: вузька арка. Єгипет: п’ятий уступ піраміди.
import {openBrowserTest} from './_browser.mjs';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:true,viewport:{width:844,height:390},serviceWorkers:'block'},
  captureConsole:false,
});
const select=process.argv.slice(2).filter(s=>/^[A-Z]{3}$/.test(s));
try{
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute'+(process.argv.includes('--classic')?'&models=classic':''));
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  await page.evaluate(()=>{
    window.__game.renderer.setAnimationLoop(null);
    window.__game._ticker?.terminate();
  });
  const result=[];
  for(const size of ['standard','small','large','huge'])for(const id of select.length?select:['FRA','ITA','EGY']){
    const row=await page.evaluate(async({id,size})=>{
      const g=window.__game;
      if(g.level)g.endLevel();
      await g.startLevel(id,{mapSize:size});
      const l=g.level,w=l.world,p=l.player,dir=g.input.touchMove;
      const out={id,size,jumps:0,walk:0,errors:[]};
      const pair=q=>[q.x,q.y,q.z].map(x=>+x.toFixed(2));
      const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
      const base=w.jumpPads.find(a=>a.goal&&a.pad),obs=w.observation;
      if(id==='EGY'){
        const record=w.pyramids[0];
        if(!base||Math.abs(base.goal.y-record.y-5*record.step)>.01)throw Error('п’ятий уступ');
      }
      if(!base||!obs&&id!=='EGY')throw Error('Немає батута внизу '+id);
      for(const fps of [30,60]){
        g.test.teleport(base.x,base.z);
        p.onGround=true;
        dir.x=dir.z=0;
        g.input.touchSprint=false;
        for(const q of w.jumpPads)q.cd=0;
        function tick(x=0,z=0){
          const a=p.yaw-Math.atan2(x,z);
          const v=Math.min(1,Math.hypot(x,z)*1.83);
          dir.x=Math.sin(a)*v;dir.z=-Math.cos(a)*v;
          p.update(1/fps,g.input,true);
          g.input.postUpdate();
        }
        function reach(q,condition,limit=3){
          for(let n=0;n<fps*limit;n++){
            tick(p.pos.x-q.x+.19*p.vel.x,p.pos.z-q.z+.19*p.vel.z);
            if(condition())return true;
          }
          return false;
        }
        const fail=(why,q)=>out.errors.push(fps+' '+why+' '+pair(p.pos)+' → '+pair(q));
        function approach(q){
          if(!reach(q,()=>p.onGround&&distance(p.pos,q)<.31&&Math.abs(p.pos.y-q.y)<.13))fail('доріжка',q);
          else out.walk++;
        }
        function jump(pad){
          const q=pad.goal;
          if(!reach(q,()=>p.onGround&&distance(p.pos,q)<.67&&Math.abs(p.pos.y-q.y)<.18,4))fail('приземлення',q);
          else out.jumps++;
        }
        tick();
        if(p.vel.y<base.power-.01)fail('старт',base);
        jump(base);
        if(id==='FRA'){
          const {gallery,summit,pad}=obs;
          approach({...gallery,z:pad.z});
          if(!reach(pad,()=>p.vel.y>pad.power-.33))fail('другий старт',pad);
          jump(pad);
          // Не проходимо крізь металевий шпиль у центрі.
          for(const [x,z] of [[1.86,-1.81],[0,-1.88],[-1.85,-1.83],[-1.91,0]])
            approach({x:gallery.x+x,z:pad.z+z,y:summit.y});
        }
      }
      return out;
    },{id,size});
    result.push(row);
    console.log(id,size,row.jumps,row.walk,row.errors.slice(0,3).join(' | '));
  }
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.flatMap(r=>r.errors).slice(0,20),[]);
}finally {await closeTest()}
