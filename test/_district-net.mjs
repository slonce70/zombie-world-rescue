// Спільний драйвер двох вкладок у тестах пригод. WebSocket і обробка подій штатні.
import assert from 'node:assert/strict';
export function districtRoom({A,B,BASE,RELAY}){
  const wait=(page,fn,arg)=>page.waitForFunction(fn,arg,{timeout:35000,polling:60});
  const boot=async(page,id)=>{
    await page.goto(BASE+'/?test&fresh&lang=uk&mute&relay='+RELAY);
    await wait(page,()=>window.__game?.state==='globe');
    await page.evaluate(id=>{
      const g=window.g=window.__game;
      g.renderer.setAnimationLoop(null);
      g._ticker?.terminate();
      window.id=id;
      window.type=({DEU:'convoy',FRA:'balloon',EGY:'tomb'})[id]||'repair';
      window.d=()=>g.level.missions.delegate;
      window.m=()=>d().get(type);
      window.c=()=>m().challenge;
      window.r=()=>d().get('rescue');
      window.entry=()=>r().entrance;
      window.go=pt=>g.test.teleport(pt.x,pt.z);
      window.step=(n=1)=>{
        const l=g.level;
        for(let i=0;i<n;++i){
          if(!l.mirror)l.stats.time+=.05;
          l.missions.update(.05,g.input,true);
          l.world.update(.05,l.player.pos);
          g.input.postUpdate();
        }
      };
      window.key=(down,n=1)=>{g.test.key('KeyE',down);step(n)};
      window.eventAt=(p,n=1)=>{go(p);step();key(true,n);key(false)};
      setInterval(()=>g.level?.net?.update(.08),80);
    },id);
  };
  async function press(){
    await B.evaluate(()=>{key(true);key(false);g.level.net._sendP()});
  }
  async function reconnect(){
    const coins=await B.evaluate(()=>{
      const n=g.level.net;
      window.received=false;
      const apply=n._applyState;
      n._applyState=function(st){
        apply.call(n,st);window.received=true;
        n._applyState=apply;
      };
      n.session.transport.ws.close();
      return g.save.coins;
    });
    await wait(B,()=>window.received&&g.level.net._ready&&!g.level.net.lost);
    await B.evaluate(()=>step());
    assert.equal(await B.evaluate(()=>g.save.coins),coins,'дубль після реконекту');
  }
  async function create(id){
      const code=await A.evaluate(async id=>{
        const room=await g.test.coopCreate('Марта');
        g.test.coopSetCountry(id);
        g.test.coopStartLevel();
        return room;
      },id);
      await wait(A,id=>g.state==='level'&&g.level.countryId===id,id);
      return code;
  }
  async function join(code){
      await B.evaluate(code=>g.test.coopJoin(code,'Ілля'),code);
      await wait(B,()=>g.state==='level'&&g.level.net._ready&&g.level.net.remotes.size);
      await B.evaluate(()=>{g.test.god();step()});
  }
  return {wait,boot,press,reconnect,create,join};
}
