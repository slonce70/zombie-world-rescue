import { mkdir, writeFile } from 'node:fs/promises';
import {openBrowserTest} from './_browser.mjs';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  viewport:{width:844,height:390},context:{isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:'block'},
  captureConsole:false,
});
const output='shots/v810/atlas';
try {
  await mkdir(output,{recursive:true});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  const ids=await page.evaluate(async()=>{
    window.__game.renderer.setAnimationLoop(null);
    return (await import('/src/countries.js')).CAMPAIGN_ORDER;
  });
  // Імітуємо тут шість кроків, а лічильник FPS потребує цілого вікна.
  await page.addStyleTag({content:'#fps{display:none!important}'});
  const pics=new Set();
  for(const id of ids){
    await page.evaluate(async id=>{
      const g=window.__game;
      if(g.level)g.endLevel();
      await g.startLevel(id);
      g.test.god();
      for(let i=0;i<6;i++)g._step(.05,false);
      g.hud._bnQueue=[];g.hud.bannerT=0;
    },id);
    assert.ok(!await page.locator('#route-map').isVisible());
    await page.locator('#route-toggle').tap({timeout:5000});
    assert.ok(await page.locator('#route-map').isVisible());
    const shot=await page.evaluate(()=>{
      const c=document.querySelector('#route-map canvas');
      const p=c.parentElement.getBoundingClientRect();
      if(p.x<0||p.y<0||p.right>innerWidth||p.bottom>innerHeight)throw Error('карта обрізана');
      return c.toDataURL('image/png').split(',')[1];
    });
    await writeFile(output+'/'+id+'.png',Buffer.from(shot,'base64'));
    pics.add(shot);
    if(id==='UKR')await page.screenshot({path:output+'/touch.png'});
    const info=await page.evaluate(()=>{
      const g=window.__game,l=g.level,w=l.world;
      const path=g.hud.atlas.guide.path;
      const goal=g.hud._waypointTarget(l);
      return [path.length,path.filter(q=>!!w.bridgeAt(q.x,q.z)).length,goal.x,goal.z];
    });
    assert.ok(info[0]>0,id+' без маршруту до першої цілі');
    if(id==='UKR'||id==='JPN')assert.ok(info[1]>0,'маршрут має вести на міст');
    console.log(id,info);
    await page.locator('#route-map #route-close').tap({timeout:5000});
    assert.ok(!await page.locator('#route-map').isVisible());

  }
  assert.equal(pics.size,12);
  await page.setViewportSize({width:1366,height:768});
  for(const open of [true,false]){
    await page.keyboard.press('Tab');
    await page.evaluate(()=>window.__game._step(.05,false));
    assert.equal(await page.locator('#route-map').isVisible(),open);
  }
  assert.deepEqual(errors,[]);
}finally {await closeTest()}
