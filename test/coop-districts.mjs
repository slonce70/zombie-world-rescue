import {districtRoom} from './_district-net.mjs';
import {installRescueDriver} from './_rescue.mjs';
// Реальні два клієнти з локальним реле. Керуємо лише часом симуляції,
// позиціями й боєм. Пізнє підключення, натискання гостя та знімки
// проходять звичайним мережевим шляхом.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {openCoopTest} from './_browser.mjs';
const selected=process.argv.slice(2).filter(id=>/^[A-Z]{3}$/.test(id));
const ids=selected.length?selected:['ESP','PRT','ITA','SWE','JPN','CHN','DEU','FRA','EGY'];
const {BASE,RELAY,A,B,closeTest,errors}=await openCoopTest({relayPort:8919,context:{
  viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block',
}});
const {wait,boot,press,reconnect,create,join}=districtRoom({A,B,BASE,RELAY});
async function guest(place,hold=false){
  const pt=await B.evaluate(({place,hold})=>{
    step();
    const obj=m(),ch=c();
    const pt=place==='dest'?obj.dest:place==='collect'?obj.items.find(q=>!q.taken):
      place==='truck'?obj.points.find(q=>!q.done):ch.target;
    go(pt);key(hold);g.level.net._sendP();
    return {x:pt.x,z:pt.z,hold};
  },{place,hold});
  await wait(A,pt=>{
    const p=g.level.net.remotes.get(2);
    return p&&Math.hypot(p.pos.x-pt.x,p.pos.z-pt.z)<.25&&(!pt.hold||p.holdE);
  },pt);
}
async function release(){
  await B.evaluate(()=>{key(false);g.level.net._sendP()});
  await wait(A,()=>!g.level.net.remotes.get(2).holdE);
}
const snapshot=page=>page.evaluate(()=>{
  const s=g.level.missions;
  return {country:g.level.countryId,active:s._activeId,types:d().missions.map(o=>o.type),
    stages:s.objectives.map(o=>o.state),type,state:m().state,
    found:m().found,items:m().items?.map(it=>it.taken),
    activated:m().activated,points:m().points?.map(q=>q.done),
    challenge:c()?.pack(),progress:c()?Math.round(m().progress*1000):null};
});
const sync=async()=>{
  const host=await snapshot(A);
  await wait(B,a=>{
    step();
    return m().state===a.state&&g.level.missions._activeId===a.active&&
      (c()?c().rev===a.challenge[0]&&Math.round(m().progress*1000)===a.progress:
        m().items?m().found===a.found:m().activated===a.activated);
  },host);
  const seen=await snapshot(B);
  assert.deepEqual(seen,host);
  return seen;
};
async function cooperate(id){
  const read=page=>page.evaluate(()=>{
    const m=d().get('clear');
    return [m.state,m.finale.pack(),g.level.missions._activeId,g.level.missions.bossUnlocked];
  });
  const syncEvent=async()=>{
    const active=await read(A);
    await wait(B,a=>{
      const m=d().get('clear');
      return m.state===a[0]&&JSON.stringify(m.finale.pack())===JSON.stringify(a[1])&&g.level.missions.bossUnlocked===a[3];
    },active);
    await B.evaluate(()=>step());
    assert.deepEqual(await read(B),active);
  };
  await A.evaluate(()=>go(g.level.world.layout.SPAWN));
  await syncEvent();
  let joined=false;
  for(let i=0;i<42;i++){
    const [state,wire]=await read(A);
    if(state==='done')break;
    const target=await B.evaluate(()=>{
      step();
      const f=d().get('clear').finale,pt=f.target;
      const p=g.level.player;
      go(pt);
      p.pos.y=g.level.world.walkH(pt.x,pt.z);
      p.onGround=true;
      if(id==='ITA'||id==='JPN'){
        if(id==='JPN')g.test.key('Space',true);
        for(let i=0;i<(id==='ITA'?9:5);i++){
          p.update(.05,g.input,true);
          g.input.postUpdate();
          g.test.key('Space',false);
        }
      }
      g.level.net._sendP();
      return p.pos.toArray();
    });
    await wait(A,pt=>{
      const p=g.level.net.remotes.get(2);
      return p&&Math.hypot(p.pos.x-pt[0],p.pos.y-pt[1],p.pos.z-pt[2])<.24;
    },target);
    if(id==='CHN'){
      await press();
      await wait(A,rev=>d().get('clear').finale.rev>rev,wire[0]);
    }
    await A.evaluate(id=>{
      const m=d().get('clear'),f=m.finale;
      const previous=f.step;
      if(id==='PRT'||id==='JPN'){
        for(let i=0;i<220&&f.step===previous;i++)step();
        if(f.step===previous)throw Error('пропущено '+JSON.stringify([id,f.pack(),g.level.net.remotes.get(2)?.pos]));
      }else step(id==='ESP'?21:1);
    },id);
    await syncEvent();
    if(i===1){
      await reconnect();await syncEvent();joined=true;
    }
  }
  const done=await read(A);
  assert.equal(done[0],'done',id+' гість не закінчив етап');
  assert.ok(joined,'повернення посеред завдання');
  await reconnect();
  await syncEvent();
  assert.ok(await B.evaluate(()=>g.level.world.crateOpened),'відновлення світу');
  return done;
}

const results=[];
try{
  await mkdir('shots/v810/tests',{recursive:true});
  for(const page of [A,B])await page.addInitScript(installRescueDriver);
  for(const id of ids){
    await Promise.all([boot(A,id),boot(B,id)]);
    console.log(id,'початок');
    const code=await create(id);
    await A.evaluate(()=>{
      g.test.god();
      if(id!=='EGY')testRescue(go,down=>key(down));
      if(m().state!=='active')throw Error('Не відкрилася регіональна ціль '+type);
      if(type==='repair'){
        if(!c())throw Error('Немає місцевого сценарію');
        if(['ESP','ITA','JPN'].includes(id))eventAt(c().target);
        if(id==='PRT'){
          go(c().target);
          for(let i=0;i<320&&!c().aligned;++i)key(true);
          key(false);
        }
        if(id==='SWE'||id==='CHN'){
          go(c().target);
          for(let i=0;i<21;++i){g.test.killZombiesNear(c().target.x,c().target.z,32);step()}
        }
        if(!m().progress)throw Error('Брак проміжного стану '+type);
      }else if(type==='convoy')eventAt(m().points[0],26);
      else eventAt(m().items[0]);
    });
    await join(code);
    const before=await sync();
    console.log(id,'гість',before.active,before.progress??before.found??before.activated);
    const wallet=await B.evaluate(()=>g.save.coins);
    if(id==='ESP'||id==='ITA'||id==='JPN'){
      if(id==='JPN'){
        await A.evaluate(()=>{
          const r=g.level.world.rivers[0],a=r.pts[1];
          go({x:a[0],z:a[1]});step();
          if(c().holder)throw Error('Полум’я не згасло');
        });
        await sync();
      }
      for(let i=0;i<12&&await A.evaluate(()=>m().state==='active');i++){
        const [rev,needTap]=await A.evaluate(()=>[c().rev,id!=='JPN'||!c().holder]);
        await guest('task');
        if(needTap)await press();
        else await A.evaluate(()=>step());
        await wait(A,rev=>c().rev>rev,rev);
        await A.evaluate(()=>step());
        await sync();
      }
    }else if(id==='PRT'){
      await guest('task',true);
      await A.evaluate(()=>{for(let i=0;i<350&&!c().aligned;i++)step();if(!c().aligned)throw Error('Промінь')});
      await release();
      await A.evaluate(()=>step());
    }else if(id==='SWE'||id==='CHN'){
      await A.evaluate(()=>go(g.level.world.layout.SPAWN));
      for(let n=0;n<26&&await A.evaluate(()=>m().state==='active');n++){
        await guest('task');
        await A.evaluate(()=>{
          for(let k=0;k<14;k++){g.test.killZombiesNear(c().target.x,c().target.z,39);step()}
        });
        await sync();
      }
    }else if(id==='DEU'){
      for(let n=2;n<=3;n++){
        await guest('truck',true);
        await A.evaluate(()=>step(28));
        await release();
        await wait(B,n=>m().activated===n,n);
      }
    }else{
      const count=id==='EGY'?2:3;
      for(let i=2;i<=count;i++){
        await guest('collect');
        await press();
        await wait(A,i=>m().found===i,i);
        await wait(B,i=>m().items.filter(q=>q.taken).length===i,i);
      }
      await guest('dest',true);
      await A.evaluate(()=>step(id==='FRA'?46:87));
      await release();
    }
    await A.evaluate(()=>step(2));
    const after=await sync();
    assert.equal(after.state,'done');
    assert.notEqual(after.active,before.active);
    const balance=await B.evaluate(()=>g.save.coins);
    assert.ok(balance>wallet,'нагорода гостя');
    if(id==='FRA'){
      assert.ok(await B.evaluate(()=>{step();return d().prompt?.text.includes('льоху')}),'підказка посадки');
      await press();
      await wait(A,()=>!!(m().flight.riders&4));
      await A.evaluate(()=>step(181));
      await wait(B,()=>m().flight.time>9);
      await B.evaluate(()=>step(21));
      assert.ok(await B.evaluate(()=>g.level.player.pos.y>12),'пасажир у повітрі');
      await A.evaluate(()=>step(190));
      await wait(B,()=>m().flight.time>=17);
      await B.evaluate(()=>step());
      assert.ok(await B.evaluate(()=>{
        const p=g.level.player.pos,f=m().flight;
        return f.landed&&Math.hypot(p.x-f.finish.x,p.z-f.finish.z)<3.15;
      }),'гість на місці');
    }
    if(id==='DEU'){
      await A.evaluate(()=>step(765));
      await wait(B,()=>{step();return m().points.every(q=>q.truck.userData.parked)});
      assert.ok(await B.evaluate(()=>g.level.world.art.sites.get('gate').active),'брама');
    }
    if(id==='EGY'){
      assert.ok(await B.evaluate(()=>g.level.world.art.sites.get('tomb').active),'гробниця');
    }
    assert.equal(await B.evaluate(()=>g.save.coins),balance,'повторна виплата');
    const finale=await A.evaluate(()=>!!d().get('clear')?.finale)?await cooperate(id):null;
    if(finale)assert.ok(await B.evaluate(()=>g.save.coins)>balance,'нагорода за фінал');
    results.push({id,before,after,coins:balance-wallet,finale});
    await writeFile('shots/v810/tests/coop'+(selected.length?'-'+selected.join('-'):'')+'.json',JSON.stringify(results,null,2)+'\n');
    console.log(id,'✓',after.active,balance-wallet);
    await B.evaluate(()=>g.coop.session.leave());
    await A.evaluate(()=>g.coop.session.leave());
  }
  assert.deepEqual(errors,[]);
}catch(e){
  console.error(e.stack);
  for(const page of [A,B]){
    console.error(await snapshot(page).catch(()=>null));
    console.error(await page.evaluate(()=>({f:m()?.flight,pos:g.level.player.pos.toArray(),
      deliver:m()?.delivered,prompt:d().prompt})).catch(()=>null));
  }
  console.error(errors.slice(0,4));throw e;
}finally{await closeTest()}
