// У цій перевірці використовуємо живі моделі чотирьох учасників,
// три з них мають навмисно відсталі мережеві координати.
// Справжні з’єднання з реле перевіряють coop-districts і coop-ferry.
import {openBrowserTest} from './_browser.mjs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:true,viewport:{width:1280,height:720},serviceWorkers:'block'},
  captureConsole:false,
});
const output=process.env.ZR_DIR||'shots/v810/tests/travel';
const sizes=process.argv.includes('--all')?['standard','small','large','huge']:['standard'];
try{
  await mkdir(output,{recursive:true});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  await page.evaluate(()=>{
    window.g=window.__game;
    g.renderer.setAnimationLoop(null);
    g._ticker?.terminate();
  });
  const result=[];
  for(const size of sizes)for(const id of ['FRA','TUR']){
    const row=await page.evaluate(async({id,size})=>{
      const T=await import('three');
      const {RemotePlayer}=await import('/src/net/remoteplayer.js');
      const {animateFlight,boarding}=await import('/src/story/expeditions.js');
      const {sail,sailingTime}=await import('/src/landscape/ferry.js');
      if(g.level)g.endLevel();
      await g.startLevel(id,{mapSize:size});
      const l=g.level,w=l.world,d=l.missions.delegate,p=l.player;
      const flight=id==='FRA';
      const m=d.get(flight?'balloon':'shiprescue');
      const craft=flight?w.balloon.g:m.ship;
      const origin=craft.position;
      g.test.god();g.test.givePet('dog');
      p.firstPerson=false;p._applyView();
      for(const q of d.missions)if(q.beam)q.beam.group.visible=false;
      const remotes=[2,3,4].map((pid,i)=>{
        const rp=new RemotePlayer(l,pid,{nick:['Лев','Марта','Ніка'][i],pet:i?'cat':'dog',skin:['medic','astro','pirate'][i]});
        rp.apply(origin.x+7,origin.y,origin.z,[3.058,-2.636,2.489][i],0,100,100,0,0,-1);
        rp.nameSpr.visible=rp.barSpr.visible=false;
        return rp;
      });
      const people=[p,...remotes],pets=[l.pet.model,...remotes.map(r=>r.pet)];
      const row={id,size,frames:0,clear:100,petGap:100,drift:0,foot:0,high:0,invalid:0,shots:[]};
      function visit(view,x,y,z,height,fov){
        const cam=new T.PerspectiveCamera(fov,innerWidth/innerHeight,.055,1000);
        const point=origin.clone();
        cam.position.set(x,y,z).add(point);
        cam.lookAt(point.add(new T.Vector3(0,height,0)));
        w.followSun(cam.position.x,cam.position.z);
        g.renderer.shadowMap.needsUpdate=true;
        g.renderer.render(l.scene,cam);
        row.shots.push({view,jpg:g.renderer.domElement.toDataURL('image/jpeg',.957).split(',')[1]});
      }
      const dt=1/30;
      let offset;
      if(flight){
        p.pos.set(m.dest.x+1,m.dest.y??w.balloon.base,m.dest.z-2.612);
        m.delivered=true;
        for(let i=1;i<=4;i++)boarding(l,m,i,()=>true);
      }else{
        m.phase='returning';m.riderMask=30;
        p.pos.set(m.shore.x+3.6,m.waterY+1.1,m.shore.z);
        const packet={phase:m.phase,sailT:0};
        let prev=0,large=0;
        for(let i=0;i<480;i++){
          if(i%5===0)packet.sailT=Math.round(i*1000/480)/1000;
          const time=sailingTime(packet,1/60);
          large=Math.max(large,time-prev);
          if(time<prev||time>packet.sailT)throw Error('рейс не збігається із знімком');
          prev=time;
        }
        row.networkStep=large;
        if(large>.0042)throw Error('ривок гостя '+large);
      }
      p.yaw=Math.PI;p._updateCamera(dt,0);p._updateRigs(dt,0,false,false);
      for(let j=0;j<(flight?511:241);j++){
        if(flight)animateFlight(d,m,dt,g.input,false);
        else sail(l,m,j/240,true,true);
        const time=(j+.5)*dt;
        p._updateRigs(dt,0,false,false);
        for(const r of remotes)r.update(dt);
        l.pet.update(dt);
        w.update(dt,p.pos);
        if(flight?(time>5.4&&time<16.45):(time>1.5&&time<6.45)){
          row.frames++;
          const delta=p.camera.position.clone().sub(p.pos);
          offset??=delta;
          row.drift=Math.max(row.drift,delta.distanceTo(offset));
          const current=people.map(v=>v.rig.group.position);
          for(let i=0;i<4;i++){
            const a=current[i];
            row.high=Math.max(row.high,a.y);
            for(const b of current.slice(i+1))row.clear=Math.min(row.clear,a.distanceTo(b));
            const pet=pets[i].group.position;
            for(const b of current)row.petGap=Math.min(row.petGap,pet.distanceTo(b));
            for(const q of [a,pet]){
              const local=craft.worldToLocal(q.clone());
              row.foot=Math.max(row.foot,Math.abs(local.y-(flight ? .41 : 1.32)));
              if(flight?Math.abs(local.x)>1.515||Math.abs(local.z)>1.121:
                Math.abs(local.x)>2.02||local.z<-.73||local.z>2.65)row.invalid++;
            }
          }
        }
        if(size==='standard'&&j===(flight?320:121)){
          if(flight){visit('flight',13.765,9.82,14.478,6.192,42);visit('basket',3.689,3.151,6.207,1.293,29)}
          else{visit('crossing',-10.517,6.382,10.832,2.284,35);visit('deck',4.541,6.765,6.513,2.21,37)}
        }
        if(size==='standard'&&j===510)visit('landing',8.713,6.4,9.43,3.134,40);
      }
      if(flight){
        if(!m.flight.landed||l.balloonRide||!p.onGround)throw Error('висадка');
        row.onLand=0;
        for(const pt of m.flight.seats){
          const q=w.collide(pt.x,pt.z,.45,pt.y);
          if(Math.hypot(q.x-pt.x,q.z-pt.z)<.005&&Math.abs(pt.y-w.walkH(pt.x,pt.z))<.035&&!w.inWater(pt.x,pt.z))row.onLand++;
        }
      }
      for(const r of remotes)r.dispose();
      return row;
    },{id,size});
    for(const frame of row.shots)await writeFile(output+'/'+id+'-'+frame.view+'.jpg',Buffer.from(frame.jpg,'base64'));
    delete row.shots;
    result.push(row);
    console.log(JSON.stringify(row));
  }
  await writeFile(output+'/figures.json',JSON.stringify(result,null,2)+'\n');
  assert.deepEqual(errors,[]);
  for(const r of result){
    assert.ok(r.clear>.72&&r.petGap>.545&&r.frames>130,'відстань '+JSON.stringify(r));
    assert.ok(r.foot<.043&&r.invalid===0&&r.drift<.064,'опора й камера '+JSON.stringify(r));
    if(r.id==='FRA')assert.ok(r.onLand===4&&r.high>14);
  }
}finally {await closeTest()}
