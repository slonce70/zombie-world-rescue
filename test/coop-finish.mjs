// Обидва браузери підключені через WebSocket. Попередні етапи окремо
// перевіряють coop-entrances і coop-districts. Тут вони прискорені,
// останні дії надсилає гість через штатний ввід та інтерфейс кімнати.
import {districtRoom} from './_district-net.mjs';
import {openCoopTest} from './_browser.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const ids=process.argv.slice(2).filter(s=>/^[A-Z]{3}$/.test(s));
if(!ids.length)ids.push('FRA','ESP','DEU','EGY');
const {BASE,RELAY,A,B,closeTest,errors}=await openCoopTest({relayPort:8921,
  context:{hasTouch:true,isMobile:true,viewport:{width:844,height:390},serviceWorkers:'block'}});
const {wait,boot,press,reconnect,create,join}=districtRoom({A,B,BASE,RELAY});
const results=[];
const position=async(pt,hold=false)=>{
  const marker=await B.evaluate(({pt,hold})=>{
    if(Number.isFinite(pt.y))g.level.player.pos.set(pt.x,pt.y,pt.z);
    else go(pt);
    key(hold);
    const n=g.level.net;
    n._sendP();
    return {pid:n.myPid(),p:g.level.player.pos.toArray(),hold};
  },{pt,hold});
  await wait(A,({pid,p,hold})=>{
    const q=g.level.net.remotes.get(pid);
    return q&&Math.hypot(q.pos.x-p[0],q.pos.y-p[1],q.pos.z-p[2])<.17&&!!q.holdE===hold;
  },marker);
};
async function active(name){
  await wait(B,name=>{step();return d().get(name)?.state==='active'},name);
}
async function advance(ticks){
  await A.evaluate(n=>step(n),ticks);
}

async function crate(){
  await active('clear');
  const wc=await B.evaluate(()=>{const {x,z}=g.level.world.weaponCrate;return {x,z:z+1.972}});
  await position(wc);
  if(await A.evaluate(()=>id==='EGY')){
    for(let i=0;i<2;i++){
      await advance(46);
      const seen=await A.evaluate(()=>{
        const f=d().get('clear').ambush;
        for(const z of f.guards)if(z.state!=='dead')z.damage(100000,null,false);
        return f.spawned;
      });
      assert.equal(seen,5*(i+1),'порція охорони оази');
    }
  }else await A.evaluate(()=>{
    const z=g.level.zombies,box=g.level.world.weaponCrate,zone='warehouse';
    // У частини охорони захист приймає перший удар.
    for(let i=0;i<4&&z.countAliveInZone(zone);i++){
      g.test.killZombiesNear(box.x,box.z,140);step(2);
    }
    const living=z.list.filter(q=>q.zone===zone&&q.state!=='dead');
    if(living.length)throw Error('залишилися біля складу '+living.map(q=>[q.type,q.x,q.z,q.hp]));
  });
  await advance(7);
  assert.ok(await A.evaluate(()=>d().crateReady),'після зачистки видно скарб');
  await wait(B,()=>{step();return d().crateReady});
  await press();
  await wait(A,()=>d().get('clear').crateOpenedT>=0);
  await advance(26);
  await wait(B,()=>{step();return d().get('clear').state==='done'&&g.level.world.crateOpened});
}
async function france(){
  await crate();await active('bases');
  const bases=page=>page.evaluate(()=>d().get('bases').nestList.map(({x,z,y,press})=>({x,z,y,press})));
  const pts=await bases(A);
  assert.deepEqual(await bases(B),pts,'положення всіх пресів на хості та у гостя');
  assert.equal(pts.length,3);assert.ok(pts.every(p=>p.press));
  for(let i=0;i<3;i++){
    await position(pts[i],true);
    await advance(26);
    await wait(B,i=>{step();const n=d().get('bases').nestList[i];return n.progress>.25&&n.progress<.51},i);
    await advance(58);
    await position(pts[i]);
    await wait(B,i=>{step();const n=d().get('bases');return n.cleared===i+1&&!n.nestList[i].mesh.parent},i);
    if(i===0){
      await reconnect();
      assert.deepEqual(await B.evaluate(()=>d().get('bases').nestList.map(n=>n.cleared)),[true,false,false]);
    }
  }
}

async function spain(){
  await active('manor');
  const read=page=>page.evaluate(()=>d().get('manor').chests.map(({x,y,z,opened,reward})=>({x,y,z,opened,reward})));
  const pts=await read(A);
  assert.equal(pts.length,5,'п’ять скринь');
  assert.deepEqual(await read(B),pts);
  const i=pts.findIndex(c=>c.reward==='coins');
  assert.ok(i>=0,'грошова нагорода першого відвідання');
  const before=await Promise.all([A,B].map(p=>p.evaluate(()=>g.save.coins)));
  // Запит з протилежного поверху не зараховуємо.
  await position({...pts[i],y:pts[i].y+4.8});
  await B.evaluate(i=>g.level.net.sendUse('manorChest',{i}),i);
  await position(pts[i]);
  assert.ok(!(await read(A))[i].opened,'різні поверхи');
  await press();
  await wait(A,i=>d().get('manor').chests[i].opened,i);
  await wait(B,i=>{step();return d().get('manor').chests[i]?.paid},i);
  assert.equal(await A.evaluate(()=>g.save.coins),before[0],'нагорода лише тому, хто знайшов');
  assert.equal(await B.evaluate(()=>g.save.coins),before[1]+100,'виплата гостю');
  await B.evaluate(i=>g.level.net.sendUse('manorChest',{i}),i);
  await reconnect();
  assert.equal(await B.evaluate(()=>g.save.coins),before[1]+100);
  for(const [j,c] of pts.entries()){
    if(j===i)continue;
    await position(c);await press();
    await wait(A,j=>d().get('manor').chests[j].opened,j);
  }
  await wait(B,()=>{step();return d().get('manor').chests.every(c=>c.opened&&c.paid)});
  const people=await A.evaluate(()=>{
    const m=d().get('manor');
    if(m.manorZombies.length!==120)throw Error('гарнізон');
    for(const z of m.manorZombies)if(z.state!=='dead')z.damage(100000,null,false);
    step(3);
    return {...g.level.world.zombieManor.hostage};
  });
  await wait(B,()=>{step();return d().get('manor').phase==='rescue'});
  await position(people,true);
  await advance(33);
  await wait(B,()=>d().get('manor').rescueProgress>=.48);
  await advance(32);
  await position(people);
  await wait(B,()=>{step();return d().get('manor').state==='done'&&d().civilians.length>=5});
  await reconnect();
  assert.ok((await read(B)).every(q=>q.opened));
  assert.equal(await B.evaluate(()=>d().civilians.length),await A.evaluate(()=>d().civilians.length));
}

async function germany(){
  await active('defense');
  const zone=await B.evaluate(()=>{const {x,z}=d().get('defense').zone;return {x,z}});
  await position(zone);
  await advance(920);
  await active('barracks');
  const pts=await B.evaluate(()=>d().get('barracks').panels.map(({x,z,y})=>({x,z,y})));
  assert.equal(pts.length,3);
  await position(pts[0]);
  assert.equal(await B.evaluate(()=>{d().damageBarracks(15);return d().get('barracks').hp}),2500,'гість чекає підтвердження');
  await wait(A,()=>d().get('barracks').hp===2485);
  await wait(B,()=>d().get('barracks').hp===2485);
  for(const [i,p] of pts.entries()){
    await position(p,true);
    await advance(25);
    await wait(B,()=>{step();return Math.abs(d().get('barracks').shutdown-.5)<.02});
    await advance(27);
    await position(p);
    if(i===0)await reconnect();
    await wait(B,i=>{step();return d().get('barracks').switches===i+1},i);
  }
  for(const page of [A,B])assert.deepEqual(await page.evaluate(()=>{
    const m=d().get('barracks');return [m.state,m.hp,m.barracks.removed,!!m.barracks.group.parent];
  }),['done',0,true,false]);
}

try{
  const path='shots/v810/tests';
  await mkdir(path,{recursive:true});
  for(const id of ids){
    console.log(id,'початок');
    await Promise.all([boot(A,id),boot(B,id)]);
    const code=await create(id);
    await A.evaluate(()=>{
      g.test.god();
      const last={ESP:1,FRA:2,DEU:2,EGY:1}[id];
      const goals=g.test.storyObjectiveIds();
      for(const q of goals.slice(0,-last))g.test.completeStoryObjective(q);
      step(3);
    });
    await join(code);
    await ({ESP:spain,DEU:germany,FRA:france,EGY:crate})[id]();
    console.log(id,'завдання виконано');
    const before=await Promise.all([A,B].map(p=>p.evaluate(()=>g.save.missionRuns[id]||0)));
    await A.evaluate(()=>{
      for(let j=0;j<20&&!d().bossUnlocked;j++){g.test.finishHorde();step(21)}
      const arena=g.level.world.layout.arena;
      go(arena);step(8);
      if(!g.level.zombies.boss)throw Error('немає боса');
    });
    await wait(B,()=>{step();return !!g.level.zombies.boss&&g.level.missions.objectives.every(o=>o.state==='done')});
    await A.evaluate(()=>g.test.damageBoss(999999));
    await Promise.all([A,B].map(p=>wait(p,()=>g.victoryShown)));
    const after=await Promise.all([A,B].map(p=>p.evaluate(()=>g.save.missionRuns[id])));
    assert.deepEqual(after,before.map(n=>n+1),'збереження обох перемог');
    results.push({id,before,after});
    await writeFile(path+'/finish-'+ids.join('-')+'.json',JSON.stringify(results,null,2)+'\n');
    console.log(id,'✓',after);
    for(const page of [B,A])await page.evaluate(()=>g.coop.session.leave());
  }
  assert.deepEqual(errors,[]);
}catch(e){
  for(const page of [A,B])console.error(await page.evaluate(()=>{
    const l=g.level;
    if(!l)return g.state;
    const m=d();
    return {state:g.state,goals:l.missions.objectives.map(o=>[o.id,o.state]),
      position:l.player.pos.toArray(),active:l.missions._activeId,net:m.netState().s,
      prompt:m.prompt,remote:[...l.net.remotes].map(([pid,p])=>[pid,p.pos.toArray(),p.holdE]),
      boss:!!l.zombies.boss,shown:g.victoryShown,runs:g.save.missionRuns[id]};
  }).catch(()=>null));
  throw e;
}finally{await closeTest()}
