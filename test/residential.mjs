// Карти перевіряємо в грі, після масштабування, розстановки пропів,
// фізики рельєфу та побудови місій. Звіти зберігаються навіть при помилках.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {openBrowserTest} from './_browser.mjs';
const quality=process.argv.includes('--fast')?'fast':'high';
const selected=process.argv.slice(2).filter(s=>/^[A-Z]{3}$/.test(s));
const sizes=process.argv.includes('--all')?['standard','small','large','huge']:['standard'];
const {BASE,ctx,page,closeTest,errors}=await openBrowserTest({
  viewport:{width:844,height:390},context:{isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:'block'},
  captureConsole:false,
});
try{
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  const ids=await page.evaluate(async()=>{
    window.__game.renderer.setAnimationLoop(null);
    return (await import('/src/countries.js')).CAMPAIGN_ORDER;
  });
  const result=[];
  const path='shots/v810/tests';
  await mkdir(path,{recursive:true});
  for(const size of sizes)for(const id of selected.length?selected:ids){
    const row=await page.evaluate(async({id,size,quality})=>{
      const g=window.__game;
      if(g.level)g.endLevel();
      g.save.quality=quality;
      await g.startLevel(id,{mapSize:size});
      if(!g.level?.world)throw Error('Рівень '+id);
      g.test.god();
      const l=g.level,w=l.world,m=w.map,d=l.missions.delegate||l.missions;
      // Барицентрична висота двох трикутників рельєфу під підлогою.
      const geo=w.terrainGeometry,{width:n,widthSegments:k}=geo.parameters;
      const at=(i,j)=>geo.attributes.position.getY(i+j*(k+1));
      const ground=(x,z)=>{
        const u=(x/n+.5)*k,v=(z/n+.5)*k,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
        return a+b<=1?at(i,j)*(1-a-b)+at(i+1,j)*a+at(i,j+1)*b:
          at(i+1,j+1)*(a+b-1)+at(i+1,j)*(1-b)+at(i,j+1)*(1-a);
      };
      const checks={roofs:0,samples:0,rooms:0,loot:0,surprises:0};
      const fail={};
      const example={};
      for(const h of m.houses||[]){
        if(h.skipAuto)continue;
        const c=Math.cos(h.ry||0),s=Math.sin(h.ry||0);
        const floors=w.floors.filter(f=>f.x===h.x&&f.z===h.z);
        const roof=floors.at(-1),floor=floors[0];
          const error=(label,p)=>{
          fail[label]=(fail[label]||0)+1;
          example[label]??=[h.x,h.z,...p?[p.x,p.z].map(n=>Number(n.toFixed(2))):[]];
        };
        if(!roof||roof.top<=w.groundH(h.x,h.z)+2){error('roof');continue}
        checks.roofs++;
        const cr=Math.cos(roof.ry),sr=Math.sin(roof.ry);
        for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
          const u=i*roof.w/10,v=j*roof.d/10;
          const p={x:h.x+u*cr+v*sr,z:h.z-u*sr+v*cr};
          const y=w.floorAt(p.x,p.z,Infinity);
          if(!Number.isFinite(y)||y<roof.top-.001)error('missing slope',p);
          const hit=w.collide(p.x,p.z,.45,y);
          checks.samples++;
          if(Math.hypot(hit.x-p.x,hit.z-p.z)>.02){
            if(!example.contact)example.contact={y,at:w.colliders.filter(c=>(p.x-c.x)**2+(p.z-c.z)**2<(c.r+.45)**2&&!(y>c.top+.1)).slice(0,4)};
            error('roof push',p);
          }
        }
        if(!h.enterable)continue;
        checks.rooms++;
        for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
          const u=i*(floor.w-.71)/10,v=j*(floor.d-.71)/10;
          const p={x:h.x+u*c+v*s,z:h.z-u*s+v*c};
          if(ground(p.x,p.z)>floor.top-.021)error('visible terrain',p);
          if(w.groundH(p.x,p.z)>floor.top-.021)error('physical terrain',p);
        }
        const inside=p=>{
          const x=p.x-h.x,z=p.z-h.z;
          return Math.abs(x*c-z*s)<floor.w/2-.2&&Math.abs(z*c+x*s)<floor.d/2-.2;
        };
        const items=w.lootSpots.filter(p=>Math.abs(p.y-floor.top)<.05&&inside(p));
        if(items.length!==(h.surprise?3:2))error('room drops');
        const actors=w.surpriseSpots.filter(inside);
        if(actors.length!==Number(!!h.surprise))error('actors');
        checks.loot+=items.length;checks.surprises+=actors.length;
        const all=[...actors,...items];
        for(let i=0;i<all.length;++i){
          const p=all[i];
          const hit=w.collide(p.x,p.z,i<actors.length?.46:.32,floor.top);
          if(Math.hypot(hit.x-p.x,hit.z-p.z)>.02)error(i<actors.length?'spawn in furniture':'loot in furniture',p);
          for(let j=0;j<i;j++){
            if(Math.hypot(all[j].x-p.x,all[j].z-p.z)<.724)error('overlap',p);
          }
          if(w.groundH(p.x,p.z)>floor.top+.03)error('buried',p);
        }
      }
      return {id,size,checks,fail,example};
    },{id,size,quality});
    result.push(row);
    console.log(id,size,JSON.stringify(row.fail));
  }
  await writeFile(path+'/homes-'+quality+(selected.length?'-'+selected.join('-'):'')+'.json',JSON.stringify(result,null,2)+'\n');
  assert.deepEqual(errors,[]);
  const total={};
  for(const row of result)for(const [k,n] of Object.entries(row.checks))total[k]=(total[k]||0)+n;
  console.log(total);
  const failed=result.filter(r=>Object.keys(r.fail).length);
  assert.equal(failed.length,0,'Потрібні корекції '+failed.map(r=>r.id+'/'+r.size));
} finally {await closeTest()}
