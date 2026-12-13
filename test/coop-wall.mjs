// На одному клієнті обрано захист вогню, на іншому — брами.
// Вибір підказки локальний. Проходи й виплата спільні, висоту перевіряє хост.
import {openCoopTest} from './_browser.mjs';
import {districtRoom} from './_district-net.mjs';
import {installRescueDriver} from './_rescue.mjs';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const setup=await openCoopTest({relayPort:8919,context:{viewport:{width:844,height:390},isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:'block'}});
const {A,B,errors,closeTest}=setup;
const {boot,create,join,wait,reconnect}=districtRoom(setup);
const output=process.env.ZR_DIR||'shots/v810/tests/ridge';
try{
  await mkdir(output,{recursive:true});
  for(const p of [A,B]){
    await p.addInitScript(installRescueDriver);
    await boot(p,'CHN');
    await p.addStyleTag({content:'#fps{display:none!important}'});
  }
  const code=await create('CHN');
  await A.evaluate(()=>{
    g.test.god();testRescue(go,down=>key(down));
    if(m().state!=='active')throw Error('не відкрито маяк');
    g.hud.update(.016);
  });
  await join(code);
  await B.evaluate(()=>{
    go(g.level.world.ridge.exit);
    g.hud.bannerT=0;
    g._step(.021,false);
  });
  const button=B.locator('#route-zoom');
  await B.locator('#route-toggle').tap({timeout:5000});
  assert.ok((await button.innerText()).includes('стіні'));
  await button.tap({timeout:5000});
  assert.ok((await button.innerText()).includes('Оборона'));
  assert.ok(await B.evaluate(()=>g.hud._waypointTarget(g.level).onWall));
  assert.ok(!await A.evaluate(()=>g.hud._waypointTarget(g.level).onWall));
  await B.evaluate(()=>{step(3);g.hud.update(.35);g._step(.016,false)});
  await B.screenshot({path:output+'/CHN-map.png'});
  await B.locator('#route-close').tap({timeout:5000});
  const guest=async(i,delta=0)=>{
    const mark=await B.evaluate(({i,delta})=>{
      const q=g.level.world.ridge.signals[i];
      g.level.player.pos.set(q.x,q.y+delta,q.z);
      step();
      const net=g.level.net;
      net._sendP();
      return {id:net.myPid(),pos:g.level.player.pos.toArray()};
    },{i,delta});
    await wait(A,({id,pos})=>{
      const v=g.level.net.remotes.get(id)?.pos;
      return v&&Math.hypot(v.x-pos[0],v.y-pos[1],v.z-pos[2])<.122;
    },mark);
    await A.evaluate(()=>step(6));
  };
  await guest(0);
  assert.equal(await A.evaluate(()=>c().step),0,'останньою брамою почати не можна');
  await guest(2,-4.41);
  assert.equal(await A.evaluate(()=>c().step),0,'прохід унизу не зараховує вежу');
  await guest(2);
  await wait(B,()=>c().step===1&&c().ridge.towers[2].active);
  const mid=await B.evaluate(()=>c().pack());
  await reconnect();
  await wait(B,()=>c().step===1&&c().ridge.towers[2].active);
  assert.deepEqual(await B.evaluate(()=>c().pack()),mid);
  await guest(2);
  assert.equal(await A.evaluate(()=>c().step),1,'повторна брама');
  await A.evaluate(()=>{
    const r=g.level.world.ridge.signals[1];
    g.level.player.pos.set(r.x,r.y,r.z);step(6);
  });
  await wait(B,()=>c().step===2);
  const wallet=await B.evaluate(()=>g.save.coins);
  await guest(0);
  for(const page of [A,B]){
    await wait(page,()=>{step();return m().state==='done'&&g.level.world.towerFixed});
    // Подія завершення може випередити знімок із лічильником.
    // Брами світяться одразу, номер кроку перевіряємо після знімка.
    assert.ok(await page.evaluate(()=>c().ridge.towers.every(t=>t.active)));
    await wait(page,()=>{step();return c().step===3&&c().ridge.towers.every(t=>t.active)&&d().get('clear').state==='active'});
  }
  const [paid,reward]=await B.evaluate(()=>[g.save.coins,m().reward]);
  assert.equal(paid-wallet,reward);
  await reconnect();
  assert.ok(await B.evaluate(()=>m().state==='done'&&c().ridge.towers.every(t=>t.active)));
  assert.deepEqual(errors,[]);
  console.log('✓ Вибір маршруту, прохід двох гравців, послідовність і висота брам, відновлення, спільна нагорода',reward);
}finally{await closeTest()}
