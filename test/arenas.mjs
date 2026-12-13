// Вимірюємо прохід від вулиці, зону появи боса та збіг фізики сходів
// з трикутниками трибун. Кожне місце скарбу повинно мати опору.
import {openBrowserTest} from './_browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:true,viewport:{width:844,height:390},serviceWorkers:'block'},
  captureConsole:false,
});
const output=process.env.ZR_DIR||'shots/v810/tests';
const selected=process.argv.slice(2).filter(s=>/^[A-Z]{3}$/.test(s));
try{
  await mkdir(output,{recursive:true});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  const all=await page.evaluate(async()=>{
    window.g=window.__game;
    g.renderer.setAnimationLoop(null);
    g._ticker?.terminate();
    return (await import('/src/countries.js')).CAMPAIGN_ORDER;
  });
  const result=[];
  const sizes=process.argv.includes('--all')?['standard','small','large','huge']:['standard'];
  for(const size of sizes)for (const id of selected.length?selected:all){
    const row=await page.evaluate(async({id,size})=>{
      const THREE=await import('three');
      if(g.level)g.endLevel();
      await g.startLevel(id,{mapSize:size});
      const l=g.level,w=l.world,q=w.layout.arena,y=w.groundH(q.x,q.z);
      const out={id,size,issues:[],core:0,entrance:0,stands:0,walks:0};
      function fail(text){if(out.issues.length<11)out.issues.push(text)}
      const base=w.finaleGround;
      if(!base)return {...out,issues:['арена без профілю']};
      const near=w.roads.flat().map(([x,z])=>({x,z,d:Math.hypot(x-q.x,z-q.z)})).sort((a,b)=>a.d-b.d)[0];
      const check=(x,z,r,key)=>{
        const h=w.walkH(x,z),p=w.collide(x,z,r,h);
        out[key]++;
        if(w.inWater(x,z)&&!w.bridgeAt(x,z))fail('вода '+key);
        if(Math.hypot(x-p.x,z-p.z)>.02)fail(key+' '+[x,z].map(v=>+v.toFixed(2))+' '+w.colliders.filter(c=>
          Math.hypot(c.x-x,c.z-z)<c.r+r).map(c=>[c.x,c.z,c.r].map(a=>+a.toFixed(2))).slice(0,2));
        const high=w.floorAt(x,z,Infinity);
        if(id==='JPN'&&high>h+8.8){
          // Відкритий поміст із підвішеним дахом над камерою.
          if(w.floorAt(x,z,h+8.8,0)>h+.35)fail('перешкода під дахом');
        }else if(high>h+.35)fail('висота '+key);
      };
      for(let d=-1.375;d<1.38;d+=.275)for(let k=0;k<=80;k++){
        const a=Math.atan2(near.x-q.x,near.z-q.z);
        check(q.x+(near.x-q.x)*k/80+d*Math.cos(a),q.z+(near.z-q.z)*k/80-d*Math.sin(a),.507,'entrance');
      }
      for(let x=-8;x<=8;x+=.5)for(let z=-8;z<=8;z+=.5)
        if(x*x+z*z<=64)check(q.x+x,q.z+z,.54,'core');
      const boss=l.zombies.spawnBoss();
      check(boss.x,boss.z,boss.rig.radius,'core');
      if(Math.hypot((boss.x-q.x)+Math.sin(base.yaw)*6,(boss.z-q.z)+Math.cos(base.yaw)*6)>.001||
        Math.abs(Math.cos(boss.rig.group.rotation.y-base.yaw)+1)>.001)fail('бос не дивиться на вхід');
      if(w.barrelSpots.length!==w.map.fun.barrels.length)fail('зміна кількості предметів');
      for(const [x,z] of w.barrelSpots){
        if(w.inWater(x,z)||w.roadDist(x,z)<3||w.floorAt(x,z,Infinity)>w.groundH(x,z)+.13)
          fail('недоступний предмет '+[x,z]);
      }
      const f=w.forum;
      if(f){
        const site=w.art.sites.get(f.italy?'colosseum':'bullring');
        site.group.updateMatrixWorld(true);
        const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,.403);
        const side=f.n/2;
        for(let i=2;i<side-1;i++)for(let row=0;row<f.count;row++)for(const d of [-1,1]){
          const a=i*f.step,dist=f.halfCos*(f.inner+(row+.51)*f.width);
          const x=f.x+d*f.aspect*dist*Math.sin(a),z=f.z+dist*Math.cos(a);
          const top=w.floorAt(x,z,Infinity);
          if(Math.abs(top-(f.y+f.rise*(row+1)))>.002)fail('висота сходинки');
          ray.ray.origin.set(x,top+.248,z);
          const hit=ray.intersectObject(site.hull,false)[0];
          if(!hit||Math.abs(top-hit.point.y)>.007)fail('сходинка '+i+' '+row);
          out.stands++;
        }
        const items=w.lootSpots.filter(p=>Math.hypot(p.x-q.x,p.z-q.z)<q.r);
        if(items.length!==2)fail('нагороди '+items.length);
        const p=l.player,dir=g.input.touchMove;
        for(const target of items)for(const fps of [30,60]){
          g.test.teleport(q.x,q.z);
          p.onGround=true;
          let reached=false;
          for(let i=0;i<fps*14;i++){
            const dz=p.pos.z-target.z+.19*p.vel.z,dx=p.pos.x-target.x+.19*p.vel.x;
            const a=p.yaw-Math.atan2(dx,dz),v=Math.min(1,Math.hypot(dx,dz)*1.83);
            dir.x=Math.sin(a)*v;dir.z=-Math.cos(a)*v;
            p.update(1/fps,g.input,true);
            g.input.postUpdate();
            if(Math.hypot(p.pos.x-target.x,p.pos.z-target.z)<.29&&Math.abs(p.pos.y-target.y)<.13){
              reached=true;out.walks++;break;
            }
          }
          if(!reached)fail('сходи '+fps+' '+[p.pos.x,p.pos.y,p.pos.z].map(x=>+x.toFixed(3))+' до '+
            [target.x,target.y,target.z].map(x=>+x.toFixed(3)));
        }
      }
      return out;
    },{id,size});
    result.push(row);
    console.log(id,size,row.stands,row.walks,row.issues.slice(0,2).join(' | '));
  }
  await writeFile(output+'/arenas.json',JSON.stringify(result,null,2)+'\n');
  for(const key of ['core','entrance','stands','walks'])console.log(key,result.reduce((a,b)=>a+b[key],0));
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.flatMap(r=>r.issues.map(q=>r.id+' '+r.size+' '+q)).slice(0,15),[]);
}finally {await closeTest()}
