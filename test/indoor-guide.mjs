// Від входу до людей і назад за поворотами, обчисленими саме HUD.
// Задаємо лише стартову точку й фазу. Далі діє джойстик та фізика гравця.
import {openBrowserTest} from './_browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:true,viewport:{width:844,height:390},isMobile:true,serviceWorkers:'block'},
  captureConsole:false,
});
const output=process.env.ZR_DIR||'shots/v810/tests/guide';
const result=[];
try{
  await mkdir(output,{recursive:true});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  await page.evaluate(()=>{
    window.g=window.__game;
    g.renderer.setAnimationLoop(null);
    g._ticker?.terminate();
  });
  const sizes=['standard','small','large','huge'];
  for(const size of sizes)for (const id of ['ESP','POL']){
    const row=await page.evaluate(async({id,size})=>{
      if(g.level)g.endLevel();
      await g.startLevel(id,{mapSize:size});
      const l=g.level,w=l.world,q=w.layout.arena,p=l.player,story=l.missions,d=story.delegate;
      const hud=g.hud,atlas=hud.atlas,manor=w.zombieManor,t=w.castleDungeon;
      const out={id,size,issues:[],walked:0,turns:[],maxHeight:0,steps:0};
      const pair=q=>(q.y==null?[q.x,q.z]:[q.x,q.y,q.z]).map(x=>Number(x.toFixed(2)));
      const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
      const goals=g.test.storyObjectiveIds();
      for(const act of goals.slice(0,-1))g.test.completeStoryObjective(act);
      const m=d.get(t?'castle':'manor');
      if(t){
        w.destroyCastleGate();
        w.openCastleDungeon();
        g.test.teleport(t.tunnelStartX-3.1,t.entranceZ);
      }else{
        d._activateManorMission(m);
        g.test.teleport(manor.entrance.x-5,manor.entrance.z);
      }
      m.phase='rescue';
      if(m.state!=='active')throw Error('невірний етап');
      function save(){
        atlas.open=true;
        atlas.draw();
        out.frame=atlas.canvas.toDataURL('image/png').split(',')[1];
        out.caption=atlas.panel.querySelector('span').textContent;
        atlas.open=false;
      }
      function follow(end,exit=false){
        let stationary=0,previous,lastTarget;
        const goal=hud._waypointTarget(l);
        if(!goal||dist(goal,end)>1.3)throw Error('неправильна мітка '+JSON.stringify(goal)+' vs '+pair(end));
        if(!exit)save();
        if(exit&&goal.icon!=='👑')throw Error('додаткова місія закрила корону');
        const reach=exit?2.16:1.75;
        for(let i=0;i<6000;i++){
          if(dist(p.pos,end)<reach&&(exit||Math.abs(p.pos.y-end.y)<.42))return;
          const path=atlas.trace(l,goal);
          const target=atlas.guide.turn(p.pos);
          if(!path.length||!target){out.issues.push('порожній шлях '+pair(p.pos));return}
          if(!lastTarget||dist(lastTarget,target)>.4){
            out.turns.push(pair(target));
            lastTarget=target;
          }
          const angle=p.yaw-Math.atan2(p.pos.x-target.x,p.pos.z-target.z);
          g.input.touchMove.x=Math.sin(angle);g.input.touchMove.z=-Math.cos(angle);
          g.input.touchSprint=false;
          const prev=p.pos.clone();
          p.update(1/30,g.input,true);
          g.input.postUpdate();
          w.time+=1/30;
          const drift=dist(p.pos,prev);
          stationary=drift<.005?stationary+1:0;
          out.steps++;out.walked+=drift;
          out.maxHeight=Math.max(out.maxHeight,Math.abs(p.pos.y-prev.y));
          if(i%57===0){
            if(previous&&dist(previous,p.pos)<.58)stationary=100;
            previous=p.pos.clone();
          }
          if(stationary>54||Math.abs(p.pos.y-prev.y)>.96){
            out.issues.push('стоп '+pair(p.pos)+' до '+pair(target)+' шлях '+JSON.stringify(path.map(pair).slice(0,5)));return;
          }
        }
        out.issues.push('перевищено тривалість '+pair(p.pos)+' до '+pair(end));
      }
      follow(t||manor.hostage);
      if(!out.issues.length){
        if(t&&!p.inCastleDungeon)out.issues.push('не в крипті');
        if(!t&&Math.abs(p.pos.y-manor.hostage.y)>.42)out.issues.push('не на верхньому поверсі');
        g.test.completeStoryObjective(goals.at(-1));
        follow(q,true);
        if(p.inCastleDungeon)out.issues.push('не покинуто підземелля');
      }
      out.walked=Math.round(out.walked);
      return out;
    },{id,size});
    if(row.frame&&size==='standard')await writeFile(output+'/'+id+'.png',Buffer.from(row.frame,'base64'));
    delete row.frame;
    result.push(row);
    console.log(id,size,row.caption,row.walked,row.maxHeight.toFixed(3),row.issues.join(' | '));
  }
  await writeFile(output+'/routes.json',JSON.stringify(result,null,2)+'\n');
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.flatMap(r=>r.issues.map(q=>r.id+' '+r.size+' '+q)),[]);
}finally {await closeTest()}
