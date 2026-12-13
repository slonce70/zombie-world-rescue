import {openBrowserTest} from './_browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const mobile=process.argv.includes('--mobile');
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?2:1,viewport:mobile?
    {width:844,height:390}:{width:1440,height:900},serviceWorkers:'block'},captureConsole:false,
});
const output=process.env.ZR_DIR||'shots/v810/measure';
try{
  await mkdir(output,{recursive:true});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  const report=await page.evaluate(async ms=>{
    const g=window.__game,r=g.renderer;
    r.setAnimationLoop(null);
    g._ticker?.terminate();
    await g.startLevel('ESP');
    const l=g.level,w=l.world,s=l.missions,d=s.delegate,m=d.get('manor'),a=w.zombieManor,b=a.building,t=a.stairs;
    const reports=[];
    const {setRigDetail}=await import('/src/cast.js');
    function image(){
      r.render(l.scene,l.player.camera);
      const gl=r.getContext();
      const a=new Uint8Array(4*gl.drawingBufferWidth*gl.drawingBufferHeight);
      gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,a);
      return a;
    }
    function checkVisibility(){
      const hidden=m.manorZombies.filter(z=>z.occludedByHall);
      const optimized=image();
      for(const z of hidden) {
        z.rig.group.visible=true;
        if(z.rig.lods)setRigDetail(z.rig,l.player.camera.position);
      }
      const reference=image();
      let pixels=0;
      for(let i=0;i<reference.length;i+=4){
        const err=Math.abs(reference[i]-optimized[i])+Math.abs(reference[i+1]-optimized[i+1])+Math.abs(reference[i+2]-optimized[i+2]);
        if(err>3)pixels++;
      }
      for(const z of hidden)z.rig.group.visible=false;
      return {pixels,hidden:hidden.length};
    }
    g.test.god();
    const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const stat=v=>{
      v.sort((a,b)=>a-b);
      return [.5,.95,.99,1].map(q=>+v[Math.ceil(q*v.length)-1].toFixed(2));
    };
    for(let i=0;i<8;i++){g._step(.016,false);await next()}
    for(const id of ['esp-band','esp-bells','esp-fireworks'])s._completeObjective(id);
    const start=performance.now();
    g._step(.016,false);
    const activate=performance.now()-start;
    if(m.manorZombies.length!==120)throw Error('мешканці '+m.manorZombies.length);
    const p=l.player;
    const draw=new Set();
    for(const [i,z] of m.manorZombies.entries()){
      z.rig.group.traverse(o=>{if(o.isMesh)o.onAfterRender=()=>draw.add(i)});
    }
    const front=a.entrance.x,base=a.hostage.y-5.15;
    for(const [name,x,y,z,yaw] of [
      ['outside',front-18,base,b.z,-Math.PI/2],
      ['stairs',t.startX-9,base+.35,t.z,-Math.PI/2],
      ['upper',t.startX+28,base+5.15,t.z,-Math.PI/2],
      ['room',a.hostage.x,base+5.15,a.hostage.z-8,Math.PI],
    ]){
      p.pos.set(x,y,z);p.vel.set(0,0,0);p.onGround=true;
      g.test.setAim(yaw,0);
      g.hud.clearBanners();
      const elapsed=[],cost=[],calls=[],tris=[],models=[],ratio=[];
      let last=await next(),first=last;
      while(last-first<600){const v=await next();g._step(Math.min(.05,(v-last)/1000),false);last=v}
      first=last;
      do{
        const at=await next();
        elapsed.push(at-last);
        const t=performance.now();
        draw.clear();
        g._step(Math.min(.05,(at-last)/1000),false);
        cost.push(performance.now()-t);
        models.push(draw.size);
        ratio.push(r.getPixelRatio());
        calls.push(r.info.render.calls);
        tris.push(r.info.render.triangles);
        last=at;
      }while(last-first<ms||cost.length<18);
      reports.push({name,...checkVisibility(),frames:cost.length,fps:+(cost.length*1000/(last-first)).toFixed(2),
        elapsed:stat(elapsed),cpu:stat(cost),calls:stat(calls),triangles:stat(tris),drawn:stat(models),dpr:stat(ratio)});
    }
    return {version:window.__APP_VERSION,activate,alive:m.manorZombies.filter(z=>z.state!=='dead'&&!z.gone).length,reports};
  },+(process.env.ZR_MS||3000));
  for(const s of report.reports)console.log(s.name,s.fps,'fps',s.elapsed[1],s.cpu[1],s.calls[0],s.triangles[0],s.drawn[0],s.hidden,'hidden',s.pixels,'changed pixels');
  console.log('alive',report.alive,'first',report.activate);
  assert.equal(report.alive,120);
  for(const row of report.reports)assert.equal(row.pixels,0,'Зміна видимих пікселів '+row.name);
  if(report.version>=810)assert.ok(report.reports[0].hidden>40,'стіни не спрацювали');
  assert.deepEqual(errors,[]);
  await writeFile(output+'/palace-'+(mobile?'mobile':'desktop')+'.json',JSON.stringify(report,null,2)+'\n');
}finally{await closeTest()}
