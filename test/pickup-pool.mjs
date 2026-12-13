import {openBrowserTest} from './_browser.mjs';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:true,viewport:{width:844,height:390},serviceWorkers:'block'},
  captureConsole:false,
});
try{
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe');
  const results=await page.evaluate(async()=>{
    const g=window.__game;
    g.renderer.setAnimationLoop(null);
    const {CAMPAIGN_ORDER}=await import('/src/countries.js');
    const {Matrix4}=await import('three');
    const {pickupValues}=await import('/src/landscape/pickups.js');
    const v=new Matrix4();
    const results=[];
    const assert=(cond,message)=>{if(!cond)throw Error(message)};
    for(const id of CAMPAIGN_ORDER){
      if(g.level)g.endLevel();
      await g.startLevel(id);
      g.test.god();
      const l=g.level,e=l.effects,w=l.world,p=l.player.pos;
      const display=e.pickupDisplay;
      e.clearNetItems();
      const x=p.x,z=p.z-13;
      const kind=w.map.fun.animals;
      const animals=e.animals||[];
      assert(kind&&animals.length===6&&animals.every(a=>a.rig?.source.kind===kind),'риги '+id);
      for(const type of Object.keys(pickupValues))for(let i=0;i<17;i++)e.spawnPickup(x+i*.36,z,type);
      const base=80000;
      for(let i=0;i<170;i++)e.spawnNetItem(base+i,'coin',x-i*.031,z,null,5,45);
      e.spawnNetItem(base,'coin',x+2,z,null,12,52);
      const count=170+17*Object.keys(pickupValues).length;
      assert(e.coins.length===count,'дубль id');
      e.update(1/60);
      let active=0,stale=0;
      for(const [key,row] of display.rows){
        const power=key==='powers';
        const items=e.coins.filter(c=>power?display.colors[c.type]:c.type===key);
        for(const mesh of row.meshes){
          assert(mesh.count===items.length,'розмір '+key);
          for(let j=0;j<mesh.count;j++){
            mesh.getMatrixAt(j,v);
            const pt=items[j].mesh.position;
            if(Math.hypot(pt.x-v.elements[12],pt.y-v.elements[13],pt.z-v.elements[14])>.0001)stale++;
          }
          if(mesh.count)active++;
        }
      }
      assert(!stale&&active===7,'матриці або виклики '+[stale,active]);
      const food=display.rows.get('food').meshes[0];
      const shape=food.geometry.attributes.position.array.slice(0,39).join('/');
      const taken=e.coins.find(c=>c.nid===base);
      const wallet=g.save.coins;
      e.collectCoinNow(taken);
      e.collectCoinNow(taken);
      assert(g.save.coins===wallet+12,'подвійна нагорода');
      assert(e.removeItemByNid(base+1)&&!e.removeItemByNid(base+1),'видалення id');
      e.update(.046);
      assert(display.rows.get('coin').meshes[0].count===168,'монета лишилася у кадрі');
      for(const c of e.coins)c.life=.01;
      e.update(.035);
      assert(!e.coins.length&&display.group.children.every(o=>!o.count&&!o.visible),'закінчення часу');
      for(let i=0;i<100;i++){
        e.update(.05);
        for(const a of animals){
          assert(!w.inWater(a.x,a.z)||w.bridgeAt(a.x,a.z),'тварина у воді '+id);
          assert(a.rig.source.soles.every(x=>x.length===(['chickens','gulls'].includes(a.kind)?2:4)),'опори '+id);
          assert(Math.abs(a.g.position.y-w.walkH(a.x,a.z))<.001,'поверхня '+id);
        }
      }
      results.push({id,count,active,animals:animals.length,kind,shape});
    }
    return results;
  });
  assert.equal(new Set(results.map(r=>r.shape)).size,12);
  assert.equal(new Set(results.map(r=>r.kind)).size,12);
  for(const {shape,...r} of results)console.log(r);
  assert.deepEqual(errors,[]);
}finally {await closeTest()}
