// Стартуємо в центрі кожного батута, потім звичайний контролер гравця,
// прискорення, тяжіння, колізії й приземлення. Висоту в польоті не задаємо.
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
  const root='shots/v810/tests/';
  await mkdir(root,{recursive:true});
  for(const size of sizes)for(const id of select.length?select:all){
    const row=await page.evaluate(async({id,size})=>{
      const g=window.__game;
      if(g.level)g.endLevel();
      await g.startLevel(id,{mapSize:size});
      const l=g.level,w=l.world,p=l.player,dir=g.input.touchMove;
      const out={id,size,roofs:w.roofCaches.length,jumps:[],errors:[]};
      const pair=q=>[q.x,q.z].map(x=>+x.toFixed(2));
      const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
      // Вміст обох гнізд випадковий у кожному забігу. Звіряємо
      // кожний предмет, у тому числі повний розсип з п'яти монет.
      const spots=w.lootSpots.filter(p=>p.rooftop);
      if(spots.length!==2*out.roofs)out.errors.push('кількість нагород');
      out.loot=0;
      for(const q of spots){
        if(Math.abs(w.floorAt(q.x,q.z,Infinity)-q.y)>.001||q.y-w.groundH(q.x,q.z)<1.9)
          out.errors.push('поверхня '+pair(q));
        const coins=q.type==='coins',kind=coins?'coin':q.type;
        const list=l.effects.coins.filter(c=>{
          const pos=c.mesh.position;
          if(c.type!==kind||Math.abs(pos.x-q.x)>.4||Math.abs(pos.z-q.z)>.4)return false;
          const gap=c.baseY-w.floorAt(pos.x,pos.z,Infinity);
          return c.life===9999&&gap>=.299&&gap<=.501;
        });
        if(list.length!==(coins?5:1))out.errors.push('схованка '+pair(q)+' '+q.type+' '+list.length);
        out.loot+=list.length;
      }
      for(const pad of w.jumpPads.filter(p=>p.cache)){
        const q=pad.cache;
        if(!pad.linked)out.errors.push('батут не прив’язаний '+pair(pad));
        for(const fps of [30,60]){
          const dt=1/fps;
          g.test.teleport(pad.x,pad.z);
          p.onGround=true;
          pad.cd=0;
          dir.x=dir.z=0;
          g.input.touchSprint=false;
          function tick(){
            p.update(dt,g.input,true);
            g.input.postUpdate();
          }
          tick();
          if(p.vel.y<pad.power-.01)out.errors.push('немає стрибка '+pair(pad));
          let peak=0,land=false;
          for(let n=0;n<fps*4;n++){
            // Завчасне гальмування компенсує повітряну інерцію.
            const z=p.pos.z-q.z+.19*p.vel.z,x=p.pos.x-q.x+.19*p.vel.x;
            const a=p.yaw-Math.atan2(x,z);
            const v=Math.min(1,Math.hypot(x,z)*1.83);
            dir.x=Math.sin(a)*v;dir.z=-Math.cos(a)*v;
            tick();
            peak=Math.max(peak,p.pos.y-pad.y);
            if(p.onGround&&distance(p.pos,q)<.81&&Math.abs(q.y-p.pos.y)<.56){
              land=true;break;
            }
          }
          const jump={fps,from:pair(pad),to:pair(q),power:pad.power,rise:+(q.y-pad.y).toFixed(2),
            peak:+peak.toFixed(2),landing:pair(p.pos),reached:land};
          if(!land)out.errors.push('не долетів '+[pair(pad),pair(q),pad.power,fps,pair(p.pos),+p.pos.y.toFixed(2),+q.y.toFixed(2)].join('/'));
          out.jumps.push(jump);
        }
      }
      if(out.jumps.length!==2*(out.roofs-(id==='EGY'?1:0)))out.errors.push('кількість стрибків');
      return out;
    },{id,size});
    result.push(row);
    console.log(id,size,row.jumps.length,row.errors.join(' | '));
    await writeFile(root+'roofs'+(select.length?'-'+select.join('-'):'')+'.json',JSON.stringify(result,null,2)+'\n');
  }
  assert.deepEqual(errors,[]);
  assert.equal(result.flatMap(v=>v.errors).length,0,'Тайники на дахах');
}finally{await closeTest()}
