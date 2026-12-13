import {installRescueDriver} from './_rescue.mjs';
// Шість ігрових сценаріїв зі справжніми правилами сюжетного рівня.
// Переміщення між точками прискорено. Дії — через Input, час — через
// StoryMissions.update. Не присвоюємо значень прогресу або завершення.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {openBrowserTest} from './_browser.mjs';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  viewport:{width:844,height:390},context:{isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:'block'},
  captureConsole:false,
});
const list=process.argv.slice(2).filter(s=>/^[A-Z]{3}$/.test(s));
if(!list.length)list.push('ESP','PRT','ITA','SWE','JPN','CHN');
const sizes=process.argv.includes('--all')?['standard','small','large','huge']:['standard'];
try{
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.addInitScript(installRescueDriver);
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  await page.evaluate(()=>window.__game.renderer.setAnimationLoop(null));
  const results=[];
  for(const size of sizes)for(const id of list){
    const row=await page.evaluate(async({id,size})=>{
      const g=window.__game;
      if(g.level)g.endLevel();
      await g.startLevel(id,{mapSize:size});
      const {villagePath}=await import('/src/story/evacuation.js');
      g.test.god();
      const l=g.level,s=l.missions,d=s.delegate,m=d.get('repair'),c=m.challenge,w=l.world;
      const check=(ok,msg)=>{if(!ok)throw Error(id+' '+size+' '+msg)};
      check(c&&m.state==='locked','закритий етап');
      const p=l.player.pos,input=g.input;
      let frames=0;
      const move=q=>p.set(q.x,w.walkH(q.x,q.z),q.z);
      function tick(pressed=false){
        frames++;
        if(pressed&&!input.keys.has('KeyE'))input.justPressed.add('KeyE');
        if(pressed)input.keys.add('KeyE');else input.keys.delete('KeyE');
        s.update(.05,input,true);
        w.update(.05,p);
        input.postUpdate();
      }
      function tap(){tick(true);tick(false)}
      const target=()=>c.target;
      const stepWidth=()=>Math.hypot(s.getMarkers()[0].x-target().x,s.getMarkers()[0].z-target().z);
      move(target());tap();
      check(!m.progress&&!c.rev,'дія до отримання завдання');
      testRescue(move,tick);
      check(m.state==='active'&&d.get('rescue').state==='done'&&w.barnDoors.every(q=>q.open===1),'не запустився наступний етап');
      check(stepWidth()<.01,'маркер не збігається з дією');
      const wallet=g.save.coins;
      const path=(a,b)=>villagePath(w,a,b,.6);
      let spine=0;
      let at={x:p.x,z:p.z};
      for(const pt of c.route){
        const hit=w.collide(pt.x,pt.z,.46);
        check(Math.hypot(hit.x-pt.x,hit.z-pt.z)<.14,'перешкода '+JSON.stringify([pt,w.colliders.filter(a=>Math.hypot(a.x-pt.x,a.z-pt.z)<a.r+.77)]));
        check(!w.inWater(pt.x,pt.z),'у воді '+JSON.stringify(pt));
        const trail=path(at,pt);
        check(trail.length,'немає сухого шляху '+JSON.stringify({at,pt}));
        spine+=trail.length;
        at=pt;
      }
      // Без дистанції, із застарілим станом і поза діапазоном нічого не змінюється.
      c.tap(2,{x:-500,z:500},c.index,c.rev);
      c.tap(2,target(),c.index,c.rev+1);
      c.tap(2,target(),-1,c.rev);
      check(!c.rev&&!m.progress,'непідтверджена дія');
      if(id==='ESP'||id==='ITA'){
        if(id==='ESP'){
          move(c.route[(c.index+1)%3]);tap();check(c.step===0,'чужий дзвін');
        }else{
          move(c.route[1]);tap();tap();check(c.mask===0,'повторний поворот не забрав воду');
        }
        for(let i=0;i<5&&m.state==='active';i++){
          move(target());check(stepWidth()<.01,'хибна підказка');tap();
        }
      }else if(id==='PRT'){
        move(target());tap();check(c.step===0,'короткий дотик запалив маяк');
        for(let k=0;k<2;k++){
          for(let i=0;i<240&&!c.aligned;i++)tick(true);
          check(c.aligned,'промінь не дійшов до вітрил');
          tick(false);check(c.step===k+1,'не підтвердило вітрильник');
        }
      }else if(id==='JPN'){
        move(target());tap();check(c.step===1&&c.holder===1,'не отримали вогонь');
        const rv=w.rivers[0],q=rv.pts[1];
        move({x:q[0],z:q[1]});tick();
        check(!c.holder&&c.index===0,'мокрий факел');
        move(target());tap();
        for(let i=0;i<10&&m.state==='active';i++){move(target());tick()}
        check(c.step===c.route.length,'не запалені всі ліхтарі');
      }else if(id==='SWE'){
        move(target());
        for(let i=0;i<75;i++)tick();
        check(m.progress>0&&m.progress<.22,'зона не рухається');
        for(let i=0;i<244&&m.state==='active';i++){move(target());tick()}
      }else if(id==='CHN'){
        const guard=l.zombies.spawn('walker',target().x,target().z+1);
        move(target());tick();
        check(!m.progress&&c.blocked,'контроль кола');
        check(guard.hp>0,'зомбі вже загинув');
        g.test.killZombiesNear(p.x,p.z,13);
        for(let i=0;i<247&&m.state==='active';i++)tick();
      }
      check(w.towerFixed&&c.tower.active&&m.state==='done'&&d.get('clear').state==='active','завершення '+JSON.stringify([m.state,c.pack(),m.progress]));
      const coins=g.save.coins;
      check(coins>wallet,'немає нагороди');
      const pack=d.netFullState();
      check(pack.s[m.slotIndex][0]===1&&pack.s[m.slotIndex][2][0]===c.rev,'немає повного знімка');
      tap();
      check(g.save.coins===coins,'повторна виплата');
      return {id,size,frames,spine,revision:c.rev,phase:c.step,mask:c.mask,reward:m.reward,goal:s._activeId};
    },{id,size});
    console.log(id,size,row.goal,row.spine,row.frames);
    results.push(row);
  }
  await mkdir('shots/v810/tests',{recursive:true});
  await writeFile('shots/v810/tests/challenges.json',JSON.stringify(results,null,2)+'\n');
  assert.deepEqual(errors,[]);
}finally{await closeTest()}
