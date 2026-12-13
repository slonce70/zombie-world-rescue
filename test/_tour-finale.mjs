// Ті самі переходи між кімнатами та опорні висоти, що й у district-walk.
import {openBrowserTest} from './_browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{serviceWorkers:'block',viewport:{width:1280,height:720}},captureConsole:false,
});
const output=process.env.ZR_DIR||'shots/v810/art/finale';
const selected=process.argv.slice(2).filter(s=>/^[A-Z]{3}$/.test(s));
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
  const sizes=process.argv.includes('--all')?['standard','small','large','huge']:['standard'];
  for(const size of sizes)for (const id of selected.length?selected:['POL','ESP','DEU','TUR','FRA']){
    const views=await page.evaluate(async({id,size})=>{
      const THREE=await import('three');
      if(g.level)g.endLevel();
      await g.startLevel(id,{mapSize:size});
      const l=g.level,w=l.world;
      const views=[];
      for(const m of l.missions.delegate.missions)if(m.beam)m.beam.group.visible=false;
      const visit=(view,x,y,z,offsets,target,fov=62)=>{
        const cam=new THREE.PerspectiveCamera(fov,innerWidth/innerHeight,.055,l.player.camera.far);
        const point=new THREE.Vector3(x,y,z);
        cam.position.fromArray(offsets).add(point);
        cam.lookAt(new THREE.Vector3(...target).add(point));
        w.followSun(cam.position.x,cam.position.z);
        w.update(.016,cam.position);
        g.renderer.shadowMap.needsUpdate=true;
        g.renderer.render(l.scene,cam);
        views.push({view,m:g.renderer.info.render.calls,jpg:g.renderer.domElement.toDataURL('image/jpeg',.952).split(',')[1]});
      };
      if(id==='POL'){
        const t=w.castleDungeon,b=w.castleGate,q=w.map.landmarkParams.railDepot;
        w.setNight(.09);
        visit('gate',b.x,b.y,b.z,[8,5.3,25],[0,6,0],54);
        visit('train',q.x,w.groundH(q.x,q.z+9),q.z+9,[22,4.28,21],[-2,2.673,0],39);
        w.startRescueTrain();w.update(.915,l.player.pos);
        visit('depot',q.x,w.groundH(q.x,q.z+9),q.z+9,[18.4,4.18,-10.48],[6.521,2.4,0],35);
        w.openCastleDungeon();
        const x=t.tunnelStartX,y=t.surfaceY,z=t.entranceZ;
        visit('crypt',x,y,z,[-11.46,2.1,2.66],[0,2.91,0]);
        visit('descent',x,y,z,[.85,1.31,0],[11.3,-2.337,0],65);
        visit('passage',x,t.y,z,[10,1.642,0],[19,2.496,0]);
        visit('chamber',t.x,t.y,t.z,[-10.226,2.21,0],[4,2.354,.032],65);
      }else if(id==='ESP'){
        const cart=l.missions.delegate.get('clear').finale.sites[0].group.position;
        visit('fiesta',cart.x,cart.y,cart.z,[7.107,3.227,4.761],[0,1.996,0],36);
        const a=w.zombieManor,b=a.building,t=a.stairs;
        const x=a.entrance.x,y=a.base,z=b.z;
        w.setNight(.09);
        visit('palace',x,y,z,[-36,5.2,12],[0,6,0],41);
        visit('gate',x,y,z,[-15.17,2.1,1.15],[0,4.1,0]);
        visit('stairs',x,y,z,[10,2.03,-.346],[26,3.83,.133]);
        visit('gallery',x,y,z,[7,2.07,5.23],[44,2.877,1.11],64);
        visit('upper',x,y,z,[45,6.939,-1.34],[78,7.44,0],65);
        visit('salon',a.hostage.x,a.hostage.y,a.hostage.z,[-8.26,2.79,-12.629],[.122,1.635,.03],63);
        w.setNight(1);
        visit('night',x,y,z,[-36,5.2,12],[0,6,0],41);
      }else if(id==='TUR'){
        const m=l.missions.delegate.get('shiprescue');
        visit('ferry',m.dock.x,m.waterY,m.dock.z,[10.4,5.868,10.22],[0,1.686,0],42);
        visit('shore',m.shore.x,m.waterY,m.shore.z,[-11.31,4.176,8.955],[6.061,1.563,0],45);
        m.phase='returning';m.sailT=.5;
        l.missions.delegate._syncShipVisual(m);
        const mid=(m.dock.z+m.shore.z)/2;
        visit('crossing',m.dock.x,m.waterY,mid,[-9.77,5.873,11.02],[0,2.528,0],39);
        w.setNight(1);
        visit('harbor',m.dock.x,m.waterY,mid,[-9.77,5.873,11.02],[0,2.528,0],39);
      }else if(id==='DEU'){
        const m=l.missions.delegate.get('barracks');
        visit('barracks',m.site.x,m.barracks.y,m.site.z,[6.58,4.727,15.468],[0,3.55,0],43);
        const pt=l.missions.delegate.get('convoy').points[0];
        visit('convoy',pt.x,w.groundH(pt.x,pt.z),pt.z,[9.71,4.16,7.62],[0,1.7,0],39);
      }else if(['CHN','ITA','SWE','PRT','JPN'].includes(id)){
        const f=l.missions.delegate.get('clear').finale;
        if(id==='ITA'){
          const a=w.art.sites.get('romanRuins').origin,c=Math.cos(a.yaw),d=Math.sin(a.yaw);
          const world=([x,y,z])=>[x*c+z*d,y,z*c-x*d];
          const photo=(id,eye,to,fov)=>visit(id,a.x,a.y,a.z,world(eye),world(to),fov);
          photo('arch',[6.186,2.76,14.431],[0,4.167,0],39);
          const k=w.art.sites.get('colonnade').origin;
          visit('columns',k.x,k.y,k.z,[-2.139,2.583,12.223],[-.797,3.11,-.693],44);
          photo('avenue',[.951,1.731,9.97],[.165,3.712,.574],55);
          photo('relief',[-4.82,5.864,6.038],[-2.491,5.793,1.219],41);
          visit('ruins',a.x,a.y,a.z,[-19.587,11.355,21.929],[-6.211,3.347,-.13],39);
          w.setNight(1);
          photo('sunset',[-4.958,2.567,-14.971],[0,3.989,0],39);
          w.setNight(.09);
        }
        const at=(key,site,from,to,fov)=>visit(key,site.origin.x,site.origin.y,site.origin.z,from,to,fov);
        if(id==='JPN'){
          at('drum',f.sites[0],[5.476,3.399,8.57],[0,2.321,0],41);
          at('statue',w.art.sites.get('torii'),[-2.139,2.911,10.33],[-5.169,1.87,2.617],34);
        }else if(id==='PRT'){
          at('trawler',w.art.sites.get('trawler'),[-13.43,7.672,10.46],[0,3.545,0],36);
        }else if(id==='SWE'){
          at('prow',w.art.sites.get('longboat'),[-4.145,4.611,12.815],[0,3.169,7.024],37);
        }else if(id==='ITA'){
          w.art.toggle('fountain',true,true);
          at('fontana',w.fountain.site,[5.745,3.791,6.434],[0,2.205,0],39);
        }else if(id==='CHN'){
          const i=1;
          const a=f.sites[i].group.rotation.y+f.sites[i].guard.rotation.y;
          at('guard',f.sites[i],[7*Math.sin(a+.311),3.453,7*Math.cos(a+.311)],[0,2.281,0],37);
        }
      }else if(id==='EGY'){
        const f=w.map.landmarkParams.sphinx;
        const t=w.map.landmarkParams.pyramids;
        const photo=(id,eye,to,fov)=>visit(id,t.x,w.groundH(t.x,t.z),t.z,eye,to,fov);
        photo('stones',[-29.333,9.844,42.579],[1,4.98,2.77],43);
        const [,west,east]=w.pyramids;
        for(const [name,b] of [['west',west],['mini',east]])visit(name,b.x,b.y,b.z,
          [5.144,3.844,13.376],[0,b.n*.47,.431],41);
        photo('crown',[1.782,19.917,5.576],[0,17.631,0],39);
        photo('sky',[-21.45,26.843,48.45],[1,5.069,-.93],45);
        photo('portal',[-5.48,2.421,30.48],[0,3.133,18.05],38);
        photo('seal',[25.731,2.696,-3.958],[20.41,1.092,2.342],46);
        visit('face',f.x,w.groundH(f.x,f.z),f.z,[-14.885,5.63,3.89],[-2.9,3.55,0],39);
        visit('dunes',f.x,w.groundH(f.x,f.z),f.z,[-11.53,7.995,-13.264],[-.881,2.94,0],39);
        const oasis=w.map.landmarkParams.oasis;
        visit('oasis',oasis.x,w.groundH(oasis.x,oasis.z),oasis.z,[14.756,4.926,13.119],[0,2.139,0],41);
        const [px,pz]=w.streetLights[0];
        w.setNight(.891);
        visit('fanous',px,w.groundH(px,pz),pz,[5.507,3.519,4.257],[0,3.07,0],36);
      }else if(id==='FRA'){
        const f=w.map.landmarkParams.eiffelTower;
        const view=(name,origin,target,angle)=>visit(name,f.x,w.groundH(f.x,f.z),f.z,origin,target,angle);
        view('eiffel',[19.36,9.81,31.7],[0,12.328,0],46);
        view('balcony',[12.68,15.093,12.133],[0,12.29,0],42);
        w.setNight(1);
        view('eiffel-night',[19.36,9.81,31.7],[0,12.328,0],46);
        w.setNight(.09);
        const m=l.missions.delegate.get('bases').nestList[0];
        const cafe=w.art.sites.get('cafe').origin;
        l.missions.delegate._regionalMotion(.016,g.input,false);
        const photo=(name,at,to,fov)=>visit(name,cafe.x,cafe.y,cafe.z,at,to,fov);
        photo('counter',[-2.639,1.92,.166],[.867,1.752,-2.678],58);
        photo('bakery',[-9.545,2.067,-.213],[.532,1.99,0],54);
        photo('street',[-20.599,2.957,-3.426],[1,4.475,0],42);
        photo('coffee',[-8.172,1.811,2.086],[-6.392,1.449,3.243],47);
        w.setNight(1);
        photo('chandelier',[-1.655,1.856,.737],[.336,1.696,-2.963],67);
        photo('midnight',[-15.844,1.77,3.342],[.411,3.705,0],50);
        w.setNight(0);
        visit('bases',m.x,m.y,m.z,[7.146,3.75,7.22],[0,1.78,0],46);
      }
      return views;
    },{id,size});
    for(const v of views)await writeFile(output+'/'+id+'-'+(size==='standard'?'':size+'-')+v.view+'.jpg',Buffer.from(v.jpg,'base64'));
    console.log(id,size,views.map(v=>v.view+' '+v.m).join(', '));
  }
  assert.deepEqual(errors,[]);
}finally {await closeTest()}
