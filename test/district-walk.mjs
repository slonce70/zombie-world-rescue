// Від входу до регіональних подій без телепортів, видачі інвентаря
// або пропуску завдань. Відтворюємо джойстик і клавішу взаємодії.
// Захист та прибирання противників із testapi ізолюють навігацію від бою.
import {mkdir,writeFile} from 'node:fs/promises';
import {openBrowserTest} from './_browser.mjs';
import assert from 'node:assert/strict';
const {BASE,ctx,page,errors,closeTest}=await openBrowserTest({
  viewport:{width:844,height:390},
  context:{hasTouch:true,isMobile:true,deviceScaleFactor:2,serviceWorkers:'block',reducedMotion:'reduce'},
  captureConsole:false,
});
const select=process.argv.slice(2).filter(s=>/^[A-Z]{3}$/.test(s));
const complete=process.argv.includes('--complete');
const wall=process.argv.includes('--wall');
const guided=wall||process.argv.includes('--guided');
const cutPower=process.argv.includes('--shutdown');
const allSizes=['standard','small','large','huge'];
const requested=allSizes.filter(size=>process.argv.includes('--'+size));
const sizes=process.argv.includes('--all')?allSizes:requested.length?requested:['standard'];
try{
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute&seed=1377');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  const all=await page.evaluate(async()=>{
    const g=window.__game;
    g.renderer.setAnimationLoop(null);
    g._ticker?.terminate();
    return (await import('/src/countries.js')).CAMPAIGN_ORDER;
  });
  const result=[];
  const root='shots/v810/tests/';
  await mkdir(root,{recursive:true});
  for(const size of sizes)for(const id of select.length?select:all){
    const row=await page.evaluate(async({id,size,complete,cutPower,guided,wall})=>{
      const {walkingRoute,RouteGuide}=await import('/src/landscape/routes.js');
      const {villagePath}=await import('/src/story/evacuation.js');
      const {RNG}=await import('/src/utils.js');
      const g=window.__game;
      if(g.level)g.endLevel();
      Math.random=new RNG(1377).f;
      g.input.resetTransient();
      await g.startLevel(id,{mapSize:size});
      g.test.god();
      const l=g.level,w=l.world,p=l.player,pos=p.pos,input=g.input,s=l.missions,d=s.delegate;
      const stats={id,size,frames:0,walked:0,bridges:[],steps:[],streets:0,paths:0,longest:0};
      const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
      const xy=p=>[+p.x.toFixed(2),+p.z.toFixed(2)];
      const lastCiv=[],lastExit=new Map();
      const check=(v,msg)=>{if(!v)throw Error(msg+' '+xy(pos)+' '+s._activeId+' '+(d.prompt?.text||''))};
      function tick(to=null,hold=false){
        const previous={x:pos.x,z:pos.z};
        if(to){
          const dir=Math.atan2(pos.x-to.x,pos.z-to.z);
          input.touchMove.x=Math.sin(p.yaw-dir);
          input.touchMove.z=-Math.cos(p.yaw-dir);
          input.touchSprint=dist(pos,to)>2.7;
        }else{
          input.touchMove.x=input.touchMove.z=0;
          input.touchSprint=false;
        }
        if(hold&&!input.keys.has('KeyE'))input.justPressed.add('KeyE');
        if(hold)input.keys.add('KeyE');else input.keys.delete('KeyE');
        if(++stats.frames%23===0&&!l.zombies.boss)g.test.killZombiesNear(pos.x,pos.z,15);
        const sail=d.get('shiprescue')?.phase;
        const aboard=sail==='sailing'||sail==='returning';
        g._step(.05,true);
        if(complete)for(const c of d.civilians){
          if(!c.evacuating)continue;
          const q=c.rig.group.position,previous=lastExit.get(c);
          const exit=stats.departure??={meters:0,longest:0,heightStep:0,walkers:0};
          if(!previous)exit.walkers++;
          else{
            exit.longest=Math.max(exit.longest,dist(previous,q));
            exit.heightStep=Math.max(exit.heightStep,Math.abs(previous.y-q.y));
            exit.meters+=dist(previous,q);
          }
          lastExit.set(c,{x:q.x,z:q.z,y:q.y});
          const below=w.castleDungeon?.floorHeightAt(q.x,q.z)!=null;
          const hit=w.collide(q.x,q.z,.298,q.y,below);
          check(dist(hit,q)<.035,'мур на шляху людей '+xy(q)+' '+q.y);
          const floor=below?w.castleDungeon.floorHeightAt(q.x,q.z):Math.max(w.walkH(q.x,q.z),w.floorAt(q.x,q.z,q.y,.09));
          check(Math.abs(floor-q.y)<.107,'опора групи '+q.y+' '+floor);
        }
        if(d.party) {
          const crew=stats.crew??={longestStep:0,walked:0,wet:0,insideWalls:0,maxGap:0};
          d.civilians.forEach((c,i)=>{
            const prev=lastCiv[i];
            lastCiv[i]={x:c.x,z:c.z};
            if(!c.exit||!prev)return;
            const delta=dist(prev,c);
            crew.longestStep=Math.max(crew.longestStep,delta);
            crew.walked+=delta;
            if(w.inWater(c.x,c.z)&&!w.bridgeAt(c.x,c.z))crew.wet++;
            const feet=c.march?c.y:-Infinity;
            if(dist(w.collide(c.x,c.z,.39,feet),c)>.015)crew.insideWalls++;
            if(c.march){
              const pass=crew.wall??={frames:0,lanes:[0,0,0],climb:0};
              pass.frames++;pass.lanes[i]++;
              pass.climb=Math.max(pass.climb,c.y-w.groundH(c.x,c.z));
              const floor=Math.max(w.walkH(c.x,c.z),w.floorAt(c.x,c.z,c.y,.073));
              check(Math.abs(c.y-floor)<.099,'вчений без опори '+[c.x,c.z,c.y,floor]);
            }
            crew.maxGap=Math.max(crew.maxGap,dist(c,pos));
          });
        }
        const b=w.bridgeAt(pos.x,pos.z);
        if(b&&!stats.bridges.includes(w.bridges.indexOf(b)))stats.bridges.push(w.bridges.indexOf(b));
        if(g._chestState)for(let i=0;i<3&&g._chestState;i++)document.querySelector('#chest-ceremony').click();
        if(s.sunny?.camera)window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}));
        if(s._activeId&&stats.steps.at(-1)!==s._activeId)stats.steps.push(s._activeId);
        if(!d.get('balloon')?.flight?.riders&&!aboard){
          const step=dist(pos,previous);
          stats.longest=Math.max(step,stats.longest);
          check(step<1.38,'стрибок '+step);
          stats.walked+=step;
          check(!w.inWater(pos.x,pos.z)||b||pos.y>w.rivers[0].level+.4,'мокрий шлях');
        }
        check(g.state==='level'&&p.health>0,'вихід');
      }
      const idle=(frames=5,hold=false)=>{for(let i=0;i<frames;i++)tick(null,hold)};
      const action=(n=1)=>{tick();idle(n,true);idle(3)};
      // Перераховуємо кожен поворот так само, як у HUD, поки працює
      // фізика й крокують супутники. Якщо гравець сам обрав іншу
      // доступну ціль (іншу сітку, другий вентиль), ведемо до неї.
      function followGuide(dest,stop){
        const routes=stats.guidance??=[];
        const direct=dist(pos,dest);
        const marker=g.hud._waypointTarget(l);
        const primary=marker&&!marker.live&&dist(dest,marker)<5.3;
        const guide=primary?g.hud.atlas.guide:new RouteGuide();
        const goal=primary?marker:dest;
        const info={objective:s._activeId||'boss',from:xy(pos),to:xy(dest),marker:marker&&xy(marker),primary:!!primary,
          direct:+direct.toFixed(2),turns:0,walked:0,blank:0};
        routes.push(info);
        const prev=stats.walked;
        let prior,still=0;
        for(let i=0;i<7000&&dist(pos,dest)>stop;i++){
          const path=guide.read(w,pos,goal,p.inCastleDungeon);
          const next=guide.turn(pos);
          const near=dist(pos,dest)<4.25;
          if(!path.length&&!near)info.blank++;
          const turn=near?dest:next||goal;
          if(!prior||dist(turn,prior)>.15){
            info.turns++;
            const last=info.recent??=[];
            if(last.length>=7)last.shift();
            last.push([...xy(pos),...xy(turn)]);
            prior=turn;
          }
          const q={x:pos.x,z:pos.z};
          tick(turn);
          info.walked=+(stats.walked-prev).toFixed(2);
          still=dist(pos,q)<.005?still+1:0;
          check(still<43&&i<6999&&info.walked<direct*4+75,
            'зупинка біля '+xy(pos)+' до '+xy(dest)+' поворот '+xy(turn)+' пройдено '+info.walked+' без шляху '+info.blank);
        }
        check(info.blank===0||direct<4.25,'зникає лінія '+info.blank+' до '+xy(dest));
        delete info.recent;
        idle(5);
      }
      function walk(pt,stop=1){
        const dest={x:pt.x,z:pt.z};
        if(guided)return followGuide(dest,stop);
        let path=walkingRoute(w,pos,dest);
        if(!path.length){
          stats.paths++;
          path=villagePath(w,pos,dest,.57);
        }else stats.streets++;
        check(path.length,'маршруту немає до '+xy(dest));
        for(const q of path){
          let last=Infinity,stuck=0;
          const threshold=path.at(-1)===q?stop:.44;
          while(dist(pos,q)>threshold){
            const r=dist(pos,q);
            if(r>last-.005){
              if(++stuck>54)throw Error('рух зупинився '+xy(pos)+' до '+xy(q)+' на '+s._activeId+' '+[g.paused,g.draft.isOpen,g._chestState?.kind,p.riding?.type,p.pos.y]);
            }else stuck=0;
            last=r;
            tick(q);
          }
        }
        idle(5);
      }
      try{
        idle();
        if(id==='POL'){
          const m=d.get('bonfire');
          for(const pt of m.points){walk(pt,1.51);action(56);check(pt.done&&pt.lamp.visible,'полум’я')}
          const train=d.get('repair');
          walk(train.repairPoint,1.7);action(267);
          check(train.state==='done'&&d.get('castle').state==='active','депо');
        }else if(id==='EGY'||id==='TUR'){
          const m=d.get(id==='EGY'?'tomb':'bazaar');
          for(const it of m.items){walk(it);action();check(it.taken,'збір')}
          if(id==='TUR'){
            idle(5);
            check(m.rugs&&m.rugs.done===0,'килимів ще немає');
            const before=stats.walked;
            for(let i=0;i<3;i++){
              const q=m.rugs.lanes.find(q=>Math.abs(q.x-m.dest.x)<.036);
              check(q,'невідома арка');
              walk(q,.521);
              idle(53,true);
              check(m.rugs.done===i&&!m.delivered,'рулон сам розгорнувся');
              walk({x:q.x,z:q.z+q.length},.426);
              check(m.rugs.done===i+1&&!q.roll.visible&&q.mat.visible,'немає полотна');
            }
            stats.carpetRun=Math.round(stats.walked-before);
          }else{walk(m.dest);action(87)}
          check(m.delivered&&m.state==='done','доставка');
          if(id==='TUR'){
            const q=d.get('repair');
            walk(q.repairPoint);action(264);
            check(q.state==='done','ремонт');
          }else{
            idle(164);
            check(d.crateReady,'гробниця');
          }
        }else{
          const door=w.barnDoorCollider,r=d.get('rescue'),a=r.entrance;
          if(!a){
            check(id==='UKR'||id==='ESP','відсутнє місцеве завдання');
            walk({x:door.x,z:door.z-2.48},.59);
            action();
          }else{
            const start=stats.walked;
            d.useBarn(1,()=>true);
            check(!r.opened,'старі двері пропустили завдання');
            if(id==='DEU'){
              walk(a.points[0],.49);action();
              check(a.holder===1&&!r.opened,'лебідка');
              walk(a.points[1],.22);
            }else if(id==='FRA'){
              walk(a.target,.51);action();
              check(a.stage===0,'піч спрацювала без стрибка');
              for(let i=1;i<=2;i++){
                input.justPressed.add('Space');input.keys.add('Space');
                tick();input.keys.delete('Space');idle(31);
                check(a.stage===i,'стрибок '+JSON.stringify(a.pack()));
              }
            }else if(id==='PRT'){
              for(const i of [1,2,0])if(!(a.stage&(1<<i)))walk(a.points[i],.78);
              check(a.stage===7,'сіті');
            }else if(id==='ITA'){
              walk(a.points[(a.order+1)%3],.65);action();
              check(!r.opened,'неправильна страва');
              walk(a.points[a.order],.63);action();
            }else if(id==='SWE'){
              walk(a.target,.42);
              check(a.heat>0,'вогонь');
              walk(a.points[1],.49);idle(37);
            }else if(id==='JPN'){
              walk(a.target,.31);idle(53);
            }else if(id==='CHN'){
              walk(a.points[0],.45);action();
              check(a.stage===1&&!r.opened,'сувої');
              walk(a.points[1],.46);idle(18);
            }
            check(r.opened,'вихід із прихистку '+a.pack());
            check(a.art.every(s=>s.disabled&&!s.group.visible),'декорація лишилась у дверях');
            stats.entrance={state:a.pack(),meters:Math.round(stats.walked-start)};
          }
          idle(47);
          check(d.get('rescue').state==='done','відчинення дверей');
          if(d.party)check(d.civilians.length===3&&d.civilians.every(c=>c.state==='follow'),'люди застрягли у дверях');
          if(id==='DEU'){
            const m=d.get('convoy');
            for(const q of m.points){walk(q);action(29);check(q.done,'вантажівка')}
            walk(d.get('defense').site,2.1);
            check(d.get('defense').started,'брама');
          }else if(id==='FRA'){
            const m=d.get('balloon');
            for(const q of m.items){walk(q);action();check(q.taken,'балон')}
            walk(m.dest);action(46);action();
            check(m.flight.riders,'посадка');idle(370);
            check(m.flight.landed&&dist(pos,m.flight.finish)<3.15,'приземлення');
          }else{
            const m=d.get('repair'),c=m.challenge;
            if(id==='UKR'){
              walk(m.repairPoint);action(274);
            }else if(id==='JPN'){
              walk(c.target);action();check(c.holder===1,'вогонь');
              for(let i=0;i<c.route.length&&m.state==='active';i++){
                const next=c.target;
                walk(next);check(c.holder||m.state==='done','вогонь погас');
              }
            }else if(id==='ITA'||id==='ESP'){
              for(let i=0;i<5&&m.state==='active';i++){walk(c.target);action()}
            }else if(id==='PRT'){
              walk(c.target);
              for(let i=0;i<2;i++){
                for(let j=0;j<320&&!c.aligned;j++)tick(null,true);
                tick();
                check(c.step===i+1,'наведення');
              }
            }else if(id==='SWE'){
              walk(c.target);
              for(let i=0;i<360&&m.state==='active';i++)tick(dist(pos,c.target)>1.3?c.target:null);
            }else if(id==='CHN'){
              if(wall){
                const atlas=g.hud.atlas;
                atlas.toggle();
                check(atlas.open&&!atlas.zoom.hidden&&atlas.choice()===c,'вибір маршруту');
                atlas.switchRoute();
                check(c.viaRidge&&g.hud._waypointTarget(l).onWall,'вибір стіни');
                atlas.close();
                const start=stats.walked;
                for(let i=0;i<3;i++){
                  const goal=w.ridge.signals[2-i];
                  const pin=g.hud._waypointTarget(l);
                  check(pin?.ridgeIndex===goal.ridgeIndex,'вежа '+i);
                  walk(goal,.667);
                  check(c.step===i+1&&Math.abs(goal.y-pos.y)<.59&&w.ridge.towers[2-i].active,
                    'пропущена брама '+i+' '+c.step+' '+pos.y);
                }
                stats.wall=Math.round(stats.walked-start);
              }else{
                walk(c.target,2);
                idle(398);
              }
            }
            check(m.state==='done','дія '+m.progress);
          }
        }
        const clear=d.get('clear');
        if(clear?.state==='active'&&clear.finale){
          const f=clear.finale;
          const previous=stats.walked;
          const wallet=g.save.coins;
          const failed=()=>JSON.stringify([id,f.pack(),xy(pos),xy(f.target),pos.y]);
          check(!d.crateReady,'завчасно відкрита нагорода');
          if(id==='ESP'){
            walk(f.target,3.54);
            const first=f.phase;
            for(let j=0;j<68&&clear.state==='active';j++)tick();
            check(f.phase<.21&&f.phase>=first,'віз утік');
            for(let i=0;i<1480&&clear.state==='active';i++)tick(dist(pos,f.target)>2.43?f.target:null);
          }else if(id==='PRT'){
            for(let i=0;i<5&&clear.state==='active';i++){
              const before=f.step;
              walk(f.target,1.08);
              for(let j=0;j<225&&before===f.step;j++)tick();
              check(f.step>before,'вантаж '+failed());
            }
          }else if(id==='ITA'){
            for(let i=0;i<3;i++){
              const q=f.target;
              walk(q,.644);
              for(let j=0;j<75&&f.step<=i;j++)tick(dist(pos,q)>.561?q:null);
              check(f.step>i,'струмінь '+failed());
              idle(42);
            }
          }else if(id==='SWE'){
            for(let i=0;i<6&&clear.state==='active';i++){
              const before=f.step;
              walk(f.target,2.1);
              check(f.step>before,'ворота '+failed());
            }
            check(f.step===6,'лід '+failed());
          }else if(id==='JPN'){
            walk(f.target,1.037);
            idle(75);check(f.step===0,'хвиля зарахована без стрибка');
            for(let j=0;j<325&&clear.state==='active';j++){
              if(f.phase>.668&&f.phase<.78&&p.onGround){
                input.justPressed.add('Space');input.keys.add('Space');
              }else input.keys.delete('Space');
              tick();
            }
            input.keys.delete('Space');
          }else if(id==='CHN'){
            for(let j=0;j<9&&clear.state==='active';j++){
              const before=f.rev;
              if(dist(pos,f.target)>2)walk(f.target,1.71);
              action();
              check(f.rev>before,'статуя '+failed());
            }
          }
          check(clear.state==='done'&&f.step===f.total&&d.crateReady&&w.crateOpened,'завершення '+failed());
          check(g.save.coins>wallet,'немає нагороди');
          action();idle(9);
          stats.finale={steps:f.step,meters:Math.round(stats.walked-previous),next:s._activeId||'boss'};
          check(s.bossUnlocked||s._activeId==='esp-manor','вихід до боса');
        }else if(clear?.state==='active'){
          const wc=w.weaponCrate;
          walk({x:wc.x,z:wc.z+(id==='EGY'?1.91:-2.12)},.69);
          for(let i=0;i<4&&!d.crateReady;i++){g.test.killZombiesNear(pos.x,pos.z,95);idle(4)}
          check(d.crateReady,'охорона '+JSON.stringify(l.zombies.list.filter(z=>z.zone==='warehouse'&&z.state!=='dead').map(z=>[z.type,...xy(z),z.hp])));
          action();idle(34);
          check(clear.state==='done','відкриття ящика');
        }
        check(stats.walked>55,'відстань');
        if(stats.crew){
          const crew=stats.crew;
          idle(120);
          crew.endGap=+Math.max(...d.civilians.map(c=>dist(c,pos))).toFixed(2);
          crew.routes=d.civilians.map(c=>[...xy(c),c.state]);
          crew.maxGap=+crew.maxGap.toFixed(2);
          crew.longestStep=+crew.longestStep.toFixed(4);
          crew.walked=Math.round(crew.walked);
          check(crew.walked>50&&crew.longestStep<.52&&!crew.wet&&!crew.insideWalls,'рух групи '+JSON.stringify(crew));
          if(crew.endGap>=11){
            crew.reason=d.civilians.map(c=>{
              const path=d.party.leaders.get(c.leader);
              return {from:xy(c),target:c.goal&&xy(c.goal),passed:c.passed,leader:c.leader,latest:path?.seq,
                trail:path?.steps.slice(-1).map(xy),detour:c.detour?.slice(0,4).map(xy),end:c.detour?.length&&xy(c.detour.at(-1)),
                approach:walkingRoute(w,c,pos,.392).slice(0,3).map(xy)};
            });
          }
          check(crew.endGap<11,'група відстала '+JSON.stringify(crew));
          if(wall&&id==='CHN')check(crew.wall?.lanes.every(n=>n>135)&&crew.wall.climb>=4,'група не пройшла стіну');
        }
        if(complete){
          // Від останньої місцевої події до арени. У довгих боях діє
          // той самий тестовий помічник. Жодного прямого закриття цілей.
          function stride(q,stop=.375) {
            for(let i=0;i<1200&&dist(pos,q)>stop;i++){
              tick(q);
              if(i===1199)check(false,'хід до '+xy(q)+' висота '+pos.y+' у підземеллі '+p.inCastleDungeon);
            }
            idle(5);
          }
          function groupClear(all) {
            for(let i=0;i<4;i++)for(const z of all)if(z.state!=='dead'&&!z.gone)z.damage(99999,null,false);
            idle(3);
          }
          if(id==='UKR'||id==='DEU'){
            const def=d.get('defense');
            if(dist(pos,def.zone)>def.zone.r*.72)walk(def.zone);
            for(let i=0;i<1300&&def.state!=='done';i++)tick(dist(pos,def.zone)>def.zone.r*.71?def.zone:null);
            check(def.state==='done','зона '+def.timer);
            if(id==='DEU'){
              const m=d.get('barracks');
              walk({x:m.site.x,z:m.site.z+10});
              if(cutPower){
                for(let i=0;i<3;i++){
                  const t=m.panels[i];
                  walk(t,1.151);action(53);
                  check(m.switches===i+1,'конвеєр '+[i,m.switches,m.shutdown,t.x,t.z,...xy(pos)]);
                }
                check(m.hp===0&&m.destroyed,'відключення фабрики');
              }else for(let i=0;i<70&&!m.destroyed;i++)d.damageBarracks(250);
              idle(5);check(m.state==='done'&&m.barracks.removed,'казарма');
            }else{
              const m=d.get('rebuild');
              for(const pt of m.tools){walk(pt);action();check(pt.taken,'інструмент')}
              for(const pt of m.points){
                walk(pt,2.52);
                const tool=pt.kind==='wood'?'axe':'pickaxe';
                for(let j=0;j<125&&!pt.done;j++){
                  input.dx=(p.yaw-Math.atan2(pos.x-pt.x,pos.z-pt.z))/.0023;
                  input.dy=p.pitch/.0023;
                  if(p.cur!==tool&&!input.down('KeyX')){
                    input.justPressed.add('KeyX');input.keys.add('KeyX');
                  }else input.keys.delete('KeyX');
                  input.mouseDown=input.justClicked=p.cur===tool&&j%2===0;
                  tick();
                }
                input.keys.delete('KeyX');input.mouseDown=input.justClicked=false;
                check(pt.done,'збір '+tool+' '+pt.hp+' '+p.cur);idle(3);
              }
              walk(m.dest);
              for(let j=0;j<870&&m.state!=='done';j++)tick(dist(pos,m.dest)>3?m.dest:null,true);
              idle(5);
              check(m.state==='done'&&m.buildProgress>=1,'відбудова '+m.phase+' '+m.buildProgress);
            }
          }else if(id==='FRA'){
            const m=d.get('bases');
            for(const a of m.nestList){walk(a,1.35);action(87);check(a.cleared,'база')}
            check(m.state==='done','усі бази');
          }else if(id==='POL'){
            const m=d.get('castle'),t=w.castleDungeon;
            walk(m.explosive);action();check(m.phase==='carry','скринька замку');
            walk(m.plantPoint);action(49);
            check(m.phase==='fight'&&w.castleGate.destroyed,'відкриття брами '+m.phase);
            groupClear([...m.guards,...m.archers]);
            check(t.open,'вхід до підземелля');
            walk({x:t.tunnelStartX-3.1,z:t.entranceZ},.47);
            for(const q of [...t.path,{x:t.x,z:t.z}])stride(q,.57);
            check(p.inCastleDungeon&&Math.abs(pos.y-t.y)<.51,'рівень підземелля');
            groupClear([...m.dungeonWizards,...m.dungeonStones]);
            action(43);
            check(m.state==='done','порятунок '+m.phase);
            for(const q of [...t.path].reverse())stride(q,.622);
            stride({x:t.tunnelStartX-3.2,z:t.entranceZ});
            check(!p.inCastleDungeon,'вихід з підземелля');
          }else if(id==='TUR'){
            const m=d.get('shiprescue');
            walk(m.boards);action();check(m.phase==='carry','дошки');
            const pier=w.ports[0];
            walk({x:pier.landingX+.5,z:pier.site.z});
            stride({x:pier.site.x+3.46,z:pier.site.z},.23);
            for(let j=0;j<823&&m.phase==='repair';j++)tick(null,true);
            idle(4);check(m.phase==='board','ремонт '+m.phase+' '+m.repairProgress);
            action();idle(165);check(m.phase==='rescue','прибуття '+m.phase);
            action(43);check(m.phase==='return-board','берег');
            action();idle(166);check(m.phase==='unload','причал');
            action(43);check(m.state==='done','висадка');
            stride({x:pier.landingX+2.2,z:pier.site.z});
          }else if(id==='ESP'){
            const m=d.get('manor'),a=w.zombieManor,t=a.stairs;
            walk({x:a.entrance.x-5,z:a.entrance.z});
            for(const q of m.chests)check(q.x>a.entrance.x&&q.x<a.x+a.w*.5&&
              Math.abs(w.floorAt(q.x,q.z,q.y)-q.y)<.02&&dist(w.collide(q.x,q.z,.45,q.y),q)<.01,'скриня за стіною '+xy(q));
            groupClear(m.manorZombies);
            check(m.phase==='rescue','маєток '+m.phase+' '+m.killed);
            const first={x:t.startX-1.6,z:t.z},last={x:t.startX+(t.steps+2)*t.stepD,z:t.z};
            stride(first);stride(last);
            check(Math.abs(pos.y-a.hostage.y)<.58,'другий поверх '+pos.y+' '+a.hostage.y);
            const door={x:a.doors.at(-1),z:t.z};
            stride(door);
            stride({x:door.x,z:a.hostage.z});
            stride(a.hostage);
            action(65);check(m.state==='done','полонені');
            stride({x:door.x,z:a.hostage.z});
            stride(door);stride(last);stride(first);
            stride({x:a.entrance.x-5,z:a.entrance.z});
          }
          if(id==='ESP'||id==='POL'){
            const folks=d.civilians.filter(c=>c.evacuating);
            for(let i=0;i<1900&&folks.some(c=>c.state!=='safe');i++)tick();
            const r=stats.departure;
            check(r?.walkers===(id==='ESP'?5:3)&&folks.every(c=>c.state==='safe')&&r.longest<.325&&r.heightStep<=.57,
              'евакуація '+JSON.stringify(r));
          }
          check(s.objectives.every(o=>o.state==='done')&&s.bossUnlocked,'сюжет не завершений '+s.objectives.map(o=>o.state));
          const arena=w.layout.arena;
          walk(arena,arena.r*.57);
          idle(8);
          check(s.bossStarted&&l.zombies.boss&&l.zombies.boss.hp>0,'старт боса');
          stats.boss={id:l.countryId,hp:l.zombies.boss.maxHp};
          const runs=g.save.missionRuns[id]||0;
          g.test.damageBoss(999999);
          check(l.bossDefeated,'перемога');
          g.endLevel();
          check(g.save.liberated[id]&&g.save.missionRuns[id]===runs+1,'збереження');
          stats.won=true;
        }
      }catch(e){stats.error=e.message}
      return {...stats,walked:Math.round(stats.walked),time:+l.stats.time.toFixed(2),longest:+stats.longest.toFixed(3)};
    },{id,size,complete,cutPower,guided,wall});
    result.push(row);
    console.log(id,size,row.walked,row.streets,row.paths,row.steps.join(' → '),row.finale?.steps||'',row.error||'✓');
    // Коротка перевірка однієї карти не перезаписує звіт усіх розмірів.
    const filename=[complete?'campaign-walk':'walk',...select,cutPower&&'switches',
      guided&&'guide',wall&&'wall',...(sizes.length===allSizes.length?[]:sizes)].filter(Boolean).join('-');
    await writeFile(root+filename+'.json',JSON.stringify(result,null,2)+'\n');
  }
  assert.deepEqual(errors,[]);
  if(complete)assert.deepEqual(result.filter(r=>!r.won).map(r=>[r.id,r.size,r.error]),[]);
  assert.deepEqual(result.filter(r=>r.error).map(r=>[r.id,r.size,r.error]),[]);
}finally{await closeTest()}
