// Перемога і перезавантаження в одній події. Різні запуски на одному локальному профілі.
import assert from 'node:assert/strict';
import {openBrowserTest} from './_browser.mjs';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:true,viewport:{width:844,height:390},serviceWorkers:'block'},
  captureConsole:false,
});
try {
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  const ready=()=>page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  await ready();
  const order=await page.evaluate(async()=>{
    history.replaceState(null,'','/?test&lang=uk&mute');
    return (await import('/src/countries.js')).CAMPAIGN_ORDER;
  });
  const won=[];
  const win=async(id,reload)=>page.evaluate(async({id,reload})=>{
    const g=window.__game;
    await g.startLevel(id);
    g.test.god();
    const l=g.level;
    const a=l.world.layout.arena;
    g.test.teleport(a.x,a.z);
    l.zombies.spawnBoss();
    g.test.damageBoss(999999);
    if(!l.bossDefeated)throw Error('бос не переможений '+id);
    if(reload)location.reload();
    else g.endLevel();
  },{id,reload});
  for(const id of order) {
    await win(id,true);
    await ready();
    won.push(id);
    const save=await page.evaluate(()=>window.__game.save);
    assert.deepEqual(order.filter(c=>save.liberated[c]),won,'загублена перемога '+id);
    for(const c of won){
      assert.equal(save.missionRuns[c],1,'повторна нагорода '+c);
      assert.ok(save.stars[c]>=1 && save.records[c]?.kills>0,'зірка і рекорд '+c);
    }
    console.log(id,save.stars[id],save.records[id].kills,'✓');
  }
  // Негайно обрати іншу країну під час салюту. Попередня не може нагородити нову.
  await win(order[0],false);
  await page.evaluate(id=>window.__game.startLevel(id),order[1]);
  await page.waitForTimeout(2750);
  const next=await page.evaluate(()=>{
    const g=window.__game;
    return [g.level.countryId,g.victoryShown,g.save.missionRuns.UKR,g.save.missionRuns.POL];
  });
  assert.deepEqual(next,['POL',false,2,1]);
  assert.deepEqual(errors,[]);
  console.log('12 перезавантажень і швидкий перехід між країнами ✓');
} finally { await closeTest(); }
