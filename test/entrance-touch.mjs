// Мобільний Chrome, реальні кнопки DOM. До місць підходимо скорочено,
// у district-walk той самий сценарій перевіряє весь рух від старту.
import {mkdir,writeFile} from 'node:fs/promises';
import {openBrowserTest} from './_browser.mjs';
import assert from 'node:assert/strict';
const ids=process.argv.slice(2).filter(s=>/^[A-Z]{3}$/.test(s));
if(!ids.length)ids.push('DEU','FRA','ESP','PRT','ITA','SWE','JPN','CHN');
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:true,isMobile:true,viewport:{width:844,height:390},deviceScaleFactor:2,serviceWorkers:'block'},
  captureConsole:false,
});
const output='shots/v810/art/entries';
try{
  await mkdir(output,{recursive:true});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  await page.addStyleTag({content:'#fps{display:none!important}'});
  await page.evaluate(()=>{
    const g=window.g=window.__game;
    localStorage.setItem('zr-touch-coached','1');
    g.renderer.setAnimationLoop(null);
    g._ticker?.terminate();
    window.step=n=>{for(let i=0;i<n;i++)g._step(.05,i!==n-1)};
    window.mark=()=>[m.opened,a?.pack(),m.state,l.missions.currentStoryObjective(),g.paused,!!l.missions.prompt];
  });
  const click=async button=>{
    const ctrl=page.locator('#tb-'+button);
    await page.waitForFunction(id=>document.querySelector(id)?.classList.contains('avail'),'#tb-'+button,{timeout:3800});
    await ctrl.tap({timeout:3800});
  };
  const walk=(index,n=5)=>page.evaluate(({index,n})=>{
    const p=a?a.points[index]:{x:door.x,z:door.z-2.441};
    g.test.teleport(p.x,p.z);
    g.test.setAim(Math.PI,-.088);
    step(n);
    return mark();
  },{index,n});
  const tick=n=>page.evaluate(n=>{step(n);return mark()},n);
  for(const id of ids){
    const params=await page.evaluate(async id=>{
      if(g.level)g.endLevel();
      await g.startLevel(id);
      g.test.god();
      window.l=g.level;window.d=l.missions.delegate;
      window.m=d.get('rescue');window.a=m.entrance;window.door=l.world.barnDoorCollider;
      step(14);
      g.test.teleport(door.x,door.z-9.041);
      g.test.setAim(Math.PI,-.021);
      g.hud._bnQueue=[];g.hud.bannerT=0;
      step(14);
      g.test.killZombiesNear(door.x,door.z,22);
      step(3);
      if(!g.touch||!g.level.player.firstPerson)throw Error('камера чи тач');
      const box=document.querySelector('#prompt').getBoundingClientRect();
      return {order:a?.order,clip:box.x<0||box.right>innerWidth};
    },id);
    assert.ok(!params.clip);
    await page.screenshot({path:output+'/'+id+'-hud.png',animations:'disabled'});
    const poster=await page.evaluate(async()=>{
      const T=await import('three');
      const camera=new T.PerspectiveCamera(42,innerWidth/innerHeight,.1,661);
      const w=l.world,y=w.groundH(door.x,door.z);
      camera.position.set(door.x-4.867,y+4.276,door.z-12.534);
      camera.lookAt(door.x,y+2.42,door.z-.882);
      w.followSun(door.x,door.z);
      w.update(.016,camera.position);
      g.renderer.shadowMap.needsUpdate=true;
      g.renderer.render(l.scene,camera);
      return g.renderer.domElement.toDataURL('image/png').split(',')[1];
    });
    await writeFile(output+'/'+id+'.png',Buffer.from(poster,'base64'));
    if(id==='DEU'||id==='ESP'){
      await walk(0);
      await click('interact');await tick(4);
      if(id==='DEU')await walk(1);
    }else if(id==='FRA'){
      await walk(0);
      for(let j=0;j<2;j++){
        await click('jump');
        const result=await tick(34);
        assert.equal(result[1][1],j+1,'міхи '+JSON.stringify(result));
      }
    }else if(id==='PRT'){
      for(const i of [2,0,1])await walk(i);
    }else if(id==='ITA'){
      for(const i of [(params.order+1)%3,params.order]){
        await walk(i);
        await click('interact');
        const next=await tick(4);
        assert.equal(next[0],i===params.order,'замовлення '+next);
      }
    }else if(id==='SWE'){
      await walk(0);
      await walk(1,38);
    }else if(id==='CHN'){
      await walk(0);await click('interact');
      const r=await tick(3);
      assert.equal(r[1][1],1);
      await walk(1,19);
    }else if(id==='JPN'){
      await walk(0,51);
    }
    const result=await tick(51);
    assert.ok(result[0]&&result[2]==='done',JSON.stringify(result));
    assert.deepEqual(await page.evaluate(()=>[d.civilians.length,l.world.barnDoors.every(q=>q.open===1)]),[3,true]);
    console.log(id,'✓',result[3]);
  }
  assert.deepEqual(errors,[]);
}finally {await closeTest()}
