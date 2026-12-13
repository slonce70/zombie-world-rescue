// Усі вісім входів до будівель. Перевіряємо дії гостя на двох окремих
// браузерах через локальне реле, включно з повторним входом посеред події.
import assert from 'node:assert/strict';
import {openCoopTest} from './_browser.mjs';
import {districtRoom} from './_district-net.mjs';

const selected=process.argv.slice(2).filter(id=>/^[A-Z]{3}$/.test(id));
const ids=selected.length?selected:['PRT','CHN','FRA','DEU','ITA','SWE','JPN','ESP'];
const room=await openCoopTest({relayPort:8918,context:{
  viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block',
}});
const {A,B,closeTest,errors}=room;
const {boot,wait,press,create,join,reconnect}=districtRoom(room);

async function visit(point,dx=0){
  const pos=await B.evaluate(({point,dx})=>{
    const door=g.level.world.barnDoorCollider;
    const q=typeof point==='number'?entry().points[point]:
      point==='door'?{x:door.x,z:door.z-2.32}:point;
    go({x:q.x+dx,z:q.z});step();
    g.level.net._sendP();
    return g.level.player.pos.toArray();
  },{point,dx});
  await wait(A,pos=>g.level.net.remotes.get(2)?.pos.distanceTo({x:pos[0],y:pos[1],z:pos[2]})<.12,pos);
}

async function match(){
  const stamp=await A.evaluate(()=>entry().pack());
  await wait(B,a=>JSON.stringify(entry().pack())===JSON.stringify(a),stamp);
  return stamp;
}

async function jump(){
  for(const down of [true,false]){
    const y=await B.evaluate(down=>{
      const l=g.level,p=l.player;
      if(down){p.onGround=true;g.input.justPressed.add('Space');g.input.keys.add('Space')}
      for(let i=0;i<35;i++){
        p.update(.05,g.input,true);step();g.input.keys.delete('Space');
        if(down?p.pos.y>entry().art[0].origin.y+.92:p.onGround)break;
      }
      l.net._sendP();
      return p.pos.y;
    },down);
    await wait(A,y=>Math.abs(g.level.net.remotes.get(2).pos.y-y)<.09,y);
    await A.evaluate(()=>step(8));
  }
}

async function entrance(id){
  // Поруч із дверима старе «відкрити» не повинно обходити місцевий квест.
  await visit('door');
  if(id==='ESP'){await press();return}
  await B.evaluate(()=>g.level.net.sendUse('barn'));
  await visit('door',.4);
  assert.equal(await A.evaluate(()=>!!r().opened),false,id+' прохід без дії');
  switch(id){
    case 'PRT':
      await visit(2);
      await A.evaluate(()=>step(3));
      assert.equal((await match())[1],4);
      await reconnect();await match();
      for(const i of [1,0]){await visit(i);await A.evaluate(()=>step(2))}
      break;
    case 'CHN':
      await A.evaluate(()=>{go(entry().points[0]);step(16)});
      await visit(1);
      await A.evaluate(()=>step(10));
      assert.deepEqual((await match()).slice(4),[0,3],'обидві плити');
      assert.equal(await A.evaluate(()=>entry().stage),0,'без сувоїв');
      await A.evaluate(()=>step(8));
      break;
    case 'FRA':
      await visit(0);
      await jump();
      assert.equal((await match())[1],1);
      await jump();
      break;
    case 'DEU':
      await visit(0);await press();
      await wait(A,()=>entry().holder===2);
      await match();
      await visit(1);await A.evaluate(()=>step(2));
      break;
    case 'ITA':{
      const order=await B.evaluate(()=>entry().order);
      await visit((order+1)%3);await press();
      await visit(order);
      assert.equal(await A.evaluate(()=>!!r().opened),false,'хибна страва');
      await press();await wait(A,()=>entry().done);
      await A.evaluate(()=>step(2));
      break;
    }
    case 'SWE':
      await visit(0);await A.evaluate(()=>step(3));
      assert.equal((await match())[2],2);
      await visit(1);await A.evaluate(()=>step(38));
      break;
    case 'JPN':
      await visit(0);await A.evaluate(()=>step(25));
      assert.ok((await match())[3]>480);
      await visit(0,.61);await A.evaluate(()=>step());
      assert.equal((await match())[3],0,'рух перериває тишу');
      await A.evaluate(()=>step(50));
      break;
  }
}

async function checkMedic(){
  const point=await A.evaluate(()=>{
    const m=d().civilians.find(c=>c.kind==='medic');
    return {x:m.x,z:m.z};
  });
  await visit(point);
  await B.evaluate(()=>{g.level.player.health=35;g.level.net._sendP()});
  await wait(A,()=>g.level.net.remotes.get(2).health===35);
  await B.evaluate(()=>step(60));
  assert.equal(await B.evaluate(()=>g.level.player.health),35,'повторне лікування на дзеркалі');
  const expected=await A.evaluate(()=>{
    const n=g.level.net,send=n.healPlayer;
    let total=0;
    n.healPlayer=function(player,amt){if(player.pid===2)total+=amt;send.call(n,player,amt)};
    try { step(21) } finally { n.healPlayer=send }
    return total;
  });
  assert.ok(expected>0&&expected<=6.2,'одне лікування за секунду, з урахуванням попереднього залишку');
  await wait(B,()=>g.level.player.health>35);
  const delta=await B.evaluate(()=>{step(40);return g.level.player.health-35});
  assert.ok(Math.abs(delta-expected)<.01,'лікування гостя '+delta+'/'+expected);
}

try{
  for(const id of ids){
    console.log(id,'початок');
    await Promise.all([boot(A,id),boot(B,id)]);
    const code=await create(id);
    await A.evaluate(()=>{g.test.god();step()});
    await join(code);
    const wallet=await B.evaluate(()=>g.save.coins);
    await entrance(id);
    await wait(A,()=>r().opened);
    await A.evaluate(()=>step(46));
    await wait(B,()=>{step();return r().opened&&r().state==='done'&&d().civilians.length===3});
    assert.ok(await B.evaluate(()=>g.save.coins)>wallet,'монети за порятунок');
    await reconnect();
    for(const page of [A,B]){
      const done=await page.evaluate(()=>[r().state,d().civilians.length,g.level.world.colliders.includes(g.level.world.barnDoorCollider)]);
      assert.equal(done[0],'done');
      assert.equal(done[1],3,'подвоєно мешканців');
      assert.ok(!done[2],'двері відчинені');
    }
    if(id!=='ESP')await checkMedic();
    await B.evaluate(()=>g.coop.session.leave());
    await A.evaluate(()=>g.coop.session.leave());
    console.log(id,'✓');
  }
  assert.deepEqual(errors,[]);
}catch(e){
  for(const page of [A,B])console.error(await page.evaluate(()=>[
    id,r().state,r().opened,entry()?.pack(),g.level.player.pos?.toArray(),
    g.level.net.remotes.get(2)?.pos?.toArray(),d().civilians.length,d().prompt
  ]).catch(()=>null));
  console.error(errors.slice(0,5));
  throw e;
}finally{await closeTest()}
