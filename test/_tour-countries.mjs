// Порівняння двох збірок з тотожних точок. Перший ракурс — камера
// гравця з HUD, решта — орієнтири й виходи з відстані рівно 20 м.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowserTest } from './_browser.mjs';
const mobile = process.argv.includes('--mobile');
const list = process.argv.slice(2).filter(s=>/^[A-Z]{3}$/.test(s));
const arrival=process.argv.includes('--arrival');
const buildings=process.argv.includes('--buildings');
const angles = {
  UKR: [['windmill',5.518,-6,1,-20,42],['pond',2,5,7,20,58],['sunflowerField',1,7,4,20,45]],
  POL: [['railDepot',2.559,15,3,18,37,2,9],['townSquare',6,11,2,20,52],['castleRuin',8,6,6,20,58,0,34]],
  TUR: [['grandBazaar',4,7,3,20,55],['galataTower',9.031,9,2,20,62],['teaGarden',2,-8,6,20,34]],
  DEU: [['cityGate',6,6,2,20,47], ['autobahn',2,9,3,20,43], ['beerGarden',2,-12,7,-16,48]],
  FRA: [['balloon',7,9,2,20,51], ['eiffelTower',12.22,8,2,22,76], ['cafe',4.523,-20,1,-7,42]],
  ESP: [['tower',7,7,-1,20,52], ['plazaFountain',3,-11,4,20,42], ['bullring',4,7,6,20,58]],
  PRT: [['tower',8,8,0,20,55], ['docks',2,-11,6,-18,52],['pier',2,-14,7,17,60,-10,-4], ['plazaFountain',3,-11,4,20,42]],
  ITA: [['tower',6,7,0,20,49], ['plazaFountain',3,-11,4,20,42], ['colosseum',5,4,5,20,62]],
  SWE: [['tower',7,8,0,20,55], ['longboat',3,-15,5,6,54], ['frozenLake',4,0,4,20,53]],
  EGY: [['pyramids',5,5,3,20,59,0,14], ['sphinx',3.31,-16,3,14,32], ['oasis',3,7,4,20,48]],
  JPN: [['tower',6,7,-1,20,45], ['torii',4,6,-1,20,39], ['pagoda',7,11,0,20,53]],
  CHN: [['tower',7,8,0,20,51], ['greatwall',6,10,4,20,50], ['pagoda',7,11,0,20,53]],
};
const viewport=mobile?{width:844,height:390}:{width:1280,height:720};
const { BASE, ctx, page, errors, closeTest } = await openBrowserTest({
  viewport, context:{ serviceWorkers:'block', deviceScaleFactor: mobile ? 2 : 1, hasTouch:mobile, isMobile:mobile },captureConsole:false,
});
try {
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.addInitScript(()=>{let n=1377;Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)});
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  const v=await page.evaluate(()=>{window.__game.renderer.setAnimationLoop(null);return window.__APP_VERSION});
  const root=process.env.ZR_DIR || 'shots/v'+v+'/tour'+(mobile?'-mobile':'');
  await mkdir(root,{recursive:true});
  await page.addStyleTag({content:'#fps {display:none!important} #banner {transition:none!important}'});
  for (const id of list.length?list:Object.keys(angles)){
    const evidence = await page.evaluate(async id=>{
      const g=window.__game;
      if(g.level)g.endLevel();
      await g.startLevel(id);
      g.test.god();
      const l=g.level;
      if(l.countryId!==id)throw Error(id);
      const w=l.world;
      for(let i=0;i<112;i++)g._step(.05,true);
      g._step(.016,false);
      const ms=l.missions.delegate || l.missions;
      const coords=o=>o&&{x:o.x,z:o.z};
      return {id,sites:w.map.sites,story:w.map.storySites,spawn:w.map.spawn,
        arrival:w.art?.approach,start:{calls:g.renderer.info.render.calls,triangles:g.renderer.info.render.triangles},
        missions:ms.missions.map(m=>({type:m.type,site:coords(m.site),
          points:(m.points||m.items||m.challenge?.route)?.map(coords),finish:coords(m.dest||m.repairPoint)}))};
    },id);
    await page.screenshot({path:root+'/'+id+'-start.png',animations:'disabled'});
    const shots=arrival?[]:[...(buildings?[]:angles[id]),['rescue',3.823,-8,3,-20,39],['warehouse',3.7,8,4,-20,48]];
    for (const view of shots){
      const frames=await page.evaluate(async view=>{
        const THREE=await import('three');
        const {renderer, level:l}=window.__game;
        const w=l.world, m=w.map;
        const [key,h,dx,dy,dz,fov,ox=0,oz=0]=view;
        const site=w.art?.sites.get(key)?.origin||(m.landmarkParams?.[key]?.x!=null?m.landmarkParams[key]:m.sites[key]||m.storySites[key]);
        const cx=site.x+ox,cz=site.z+oz;
        const center=new THREE.Vector3(cx,w.groundH(cx,cz)+h,cz);
        const camera=new THREE.PerspectiveCamera(fov,innerWidth/innerHeight,.1,900);
        camera.position.set(dx,dy,dz).setLength(20).add(center);
        camera.lookAt(center);
        w.followSun(cx,cz);
        // Показуємо чисту модель окремо від реального виду з HUD на першому кадрі.
        for(const m of (l.missions.delegate||l.missions).missions)if(m.beam)m.beam.group.visible=false;
        const data=[];
        for(const k of [0,1]){
          w.setNight(k);
          w.update(.016,center);
          renderer.shadowMap.needsUpdate=true;
          renderer.render(l.scene,camera);
          data.push(renderer.domElement.toDataURL('image/png').split(',')[1]);
        }
        return {distance:center.distanceTo(camera.position),center,eye:camera.position,data};
      },view);
      assert.ok(Math.abs(frames.distance-20)<.001);
      assert.notEqual(frames.data[0],frames.data[1]);
      for(const [i,png] of frames.data.entries()){
        const file=root+'/'+id+'-'+view[0]+'-'+(i?'night':'day')+'.png';
        await writeFile(file, Buffer.from(png,'base64'));
      }
      (evidence.views??={})[view[0]]={distance:frames.distance,center:frames.center,eye:frames.eye};
    }
    await writeFile(root+'/'+id+'.json',JSON.stringify(evidence,null,2)+'\n');
    console.log(id,evidence.arrival?.length,evidence.start,evidence.missions.map(x=>x.type).join(', '));
  }
  assert.deepEqual(errors,[]);
} finally { await closeTest(); }
