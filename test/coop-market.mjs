// Два клієнти справді грають одночасно. Реєструємо розкладання тільки
// в межах рулону і на рівні бруківки. Стан переноситься через розрив зв'язку.
import {openCoopTest} from './_browser.mjs';
import {districtRoom} from './_district-net.mjs';
import assert from 'node:assert/strict';
const setup=await openCoopTest({relayPort:8919,context:{viewport:{width:844,height:390},hasTouch:true,serviceWorkers:'block'}});
const {A,B,errors,closeTest}=setup;
const {boot,create,join,wait,press,reconnect}=districtRoom(setup);
try{
  for(const page of [A,B]){
    await boot(page,'TUR');
    await page.evaluate(()=>{
      window.d=()=>g.level.missions;
      window.m=()=>d().get('bazaar');
      window.nearRoll=(i,z,dy=0)=>{
        const lane=m().rugs.lanes[i];
        g.level.player.pos.set(lane.x,lane.y+dy,lane.z+z);
      };
    });
  }
  const code=await create('TUR');
  await A.evaluate(()=>g.test.god());
  await join(code);
  const position=async(i,z,height=0)=>{
    const mark=await B.evaluate(({i,z,height})=>{
      if(z===null)go(m().items[i]);else nearRoll(i,z,height);
      step();
      const net=g.level.net;
      net._sendP();
      return {id:net.myPid(),pos:g.level.player.pos.toArray()};
    },{i,z,height});
    await wait(A,({id,pos})=>{
      const v=g.level.net.remotes.get(id)?.pos;
      return v&&Math.hypot(v.x-pos[0],v.y-pos[1],v.z-pos[2])<.122;
    },mark);
  };
  await A.evaluate(()=>{nearRoll(0,0);step(10)});
  assert.equal(await A.evaluate(()=>m().rugs.pack()),0);
  for(const i of [1,0,2]){
    await position(i,null);
    await press();
    await wait(A,i=>m().items[i].taken,i);
    await wait(B,i=>m().items[i].taken,i);
  }
  await A.evaluate(()=>{step(3)});
  await wait(B,()=>{step();return m().rugs.values[0]===m().rugs.pack()&&m().rugs.values[0]>0});
  await position(1,6.744);
  await A.evaluate(()=>step(25));
  assert.equal(await A.evaluate(()=>m().rugs.values[1]),0,'починати треба біля рулона');
  await position(1,0,5.67);
  await A.evaluate(()=>step(12));
  assert.equal(await A.evaluate(()=>m().rugs.values[1]),0,'з даху керувати рулоном неможливо');
  for(const z of [0,1.3,2.7,4.1]){
    await position(1,z);
    await A.evaluate(z=>{nearRoll(0,z);step(3)},z);
  }
  const progress=await A.evaluate(()=>m().rugs.pack());
  await wait(B,n=>m().rugs.pack()===n,progress);
  const mid=await B.evaluate(()=>m().rugs.values);
  assert.ok(mid[0]>128&&mid[1]>128&&mid[0]<255&&mid[1]<255&&!mid[2]);
  await reconnect();
  await wait(B,n=>m().rugs.pack()===n,progress);
  await position(1,5.998);
  await A.evaluate(()=>{nearRoll(0,6);step(4)});
  await wait(B,()=>m().rugs.done===2);
  const coins=await Promise.all([A.evaluate(()=>g.save.coins),B.evaluate(()=>g.save.coins)]);
  for(const z of [0,1.3,2.7,4.1,5.958]){
    await position(2,z);
    await A.evaluate(()=>step(3));
  }
  for(const page of [A,B])await wait(page,()=>m().state==='done'&&m().rugs.done===3);
  const inspect=page=>page.evaluate(()=>{
    step(8);
    return {balance:g.save.coins,paid:m().reward,finished:m().delivered,
      full:m().rugs.lanes.every(v=>v.mat.visible&&v.mat.scale.z===1&&!v.roll.visible&&!v.floorMark.visible)};
  });
  const result=await Promise.all([inspect(A),inspect(B)]);
  for(const [i,r] of result.entries()){
    assert.ok(r.finished&&r.full);
    assert.equal(r.balance-coins[i],r.paid,'нагорода кожному рівно раз');
  }
  await reconnect();
  assert.deepEqual(await inspect(B),result[1]);
  assert.deepEqual(errors,[]);
  console.log('✓ Двоє розгорнули килими в різних арках, двічі відновили з’єднання',mid,result);
}finally{await closeTest()}
