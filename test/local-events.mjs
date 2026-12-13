import {installRescueDriver} from './_rescue.mjs';
// Від нормативних точок місії до стану після події: конвой, зліт,
// оборона біля піраміди. Без відкриття етапів через _complete.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {openBrowserTest} from './_browser.mjs';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  viewport:{width:844,height:390},context:{isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:'block'},
  captureConsole:false,
});
const sizes=process.argv.includes('--all')?['standard','small','large','huge']:['standard'];
try{
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.addInitScript(installRescueDriver);
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  await page.evaluate(()=>window.__game.renderer.setAnimationLoop(null));
  const results=[];
  for(const size of sizes)for(const id of ['DEU','FRA','EGY']){
    const row=await page.evaluate(async({id,size})=>{
      const g=window.__game;
      if(g.level)g.endLevel();
      await g.startLevel(id,{mapSize:size});
      g.test.god();
      const l=g.level,s=l.missions,d=s.delegate,w=l.world;
      const check=(ok,msg)=>{if(!ok)throw Error(id+' '+size+' '+msg)};
      const p=l.player.pos,input=g.input;
      const move=q=>p.set(q.x,w.walkH(q.x,q.z),q.z);
      function tick(pressed=false){
        if(pressed&&!input.keys.has('KeyE'))input.justPressed.add('KeyE');
        if(pressed)input.keys.add('KeyE');else input.keys.delete('KeyE');
        l.stats.time+=.05;
        s.update(.05,input,true);
        w.update(.05,p);
        input.postUpdate();
      }
      function hold(pt,n=1){move(pt);tick();for(let i=0;i<n;++i)tick(true);tick()}
      const result={id,size};
      if(id!=='EGY'){
        testRescue(move,tick);
        check(d.get('rescue').state==='done','двері');
      }
      if(id==='DEU'){
        const m=d.get('convoy');
        check(m.state==='active'&&m.points.length===3&&m.points.every(q=>q.truck),'вантажівки');
        const prev=m.points.map(p=>p.truck.position.x);
        for(const pt of m.points)hold(pt,27);
        check(m.state==='done'&&m.activated===3&&w.art.sites.get('gate').active,'запуск');
        const left=[];
        for(let i=0;i<820;i++){
          tick();
          for(const [k,q] of m.points.entries()){
            const x=q.x+q.truck.position.x,z=q.z+q.truck.position.z;
            if(q.truck.visible&&Math.abs(z-w.map.landmarkParams.cityGate.z)<1){
              check(Math.abs(x)<.41,'поза брамою');
              if(!left.includes(k))left.push(k);
            }
          }
        }
        check(left.length===3&&m.points.every((q,i)=>q.truck.userData.parked&&q.truck.position.x>prev[i]+6),'заїзд '+left);
        result.order=left;
      }else{
        const m=d.get(id==='FRA'?'balloon':'tomb');
        check(m.state==='active','активна ціль');
        for(const it of m.items){check(!w.inWater(it.x,it.z),'вода');hold(it)}
        check(m.found===m.items.length,'збір');
        hold(m.dest,id==='FRA'?46:88);
        check(m.delivered&&m.state==='done','передача');
        if(id==='FRA'){
          const f=m.flight;
          check(f&&!f.riders&&d.prompt?.text.includes('льоху'),'окрема згода на політ');
          hold(m.dest);
          check(f.riders===2,'посадка');
          let y=-Infinity,delta=0;
          for(let i=0;i<361;i++){
            const start=p.clone();tick();
            y=Math.max(y,p.y);delta=Math.max(delta,p.distanceTo(start));
          }
          check(y>15&&f.landed&&!f.riders,'приземлення');
          check(delta<3&&Math.hypot(p.x-f.finish.x,p.z-f.finish.z)<3.05,'маршрут '+[delta,p.x,p.z]);
          result.altitude=+y.toFixed(2);
        }else{
          const a=d.get('clear');
          check(a.ambush&&a.state==='active','засідка');
          for(let k=0;k<2;k++){
            for(let i=0;i<47;i++)tick();
            const wave=a.ambush.guards.filter(e=>e.state!=='dead'&&!e.gone);
            check(wave.length===5&&wave.every(e=>Math.hypot(e.x-m.dest.x,e.z-m.dest.z)<14),'розміщення хвилі');
            g.test.killZombiesNear(m.dest.x,m.dest.z,19);tick();
          }
          check(d.crateReady&&a.ambush.left===0,'мумії');
          const wc=w.weaponCrate;
          hold({x:wc.x,z:wc.z+1.81});
          for(let i=0;i<24;i++)tick();
          check(a.state==='done'&&s.bossUnlocked,'скарб');
          result.guards=a.ambush.guards.length;
        }
      }
      return result;
    },{id,size});
    results.push(row);console.log(row);
  }
  await mkdir('shots/v810/tests',{recursive:true});
  await writeFile('shots/v810/tests/local-events.json',JSON.stringify(results,null,2)+'\n');
  assert.deepEqual(errors,[]);
}finally{await closeTest()}
