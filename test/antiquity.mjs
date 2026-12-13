// Перевіряємо геометрію на різних розмірах без переміщення посеред
// проходу. На піраміді перевіряємо також рух уздовж усіх уступів.
import {openBrowserTest} from './_browser.mjs';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:true,viewport:{width:844,height:390},isMobile:true,serviceWorkers:'block'},
  captureConsole:false,
});
const select=process.argv.slice(2).filter(s=>/^[A-Z]{3}$/.test(s));
try{
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  await page.evaluate(()=>{
    window.g=window.__game;g.renderer.setAnimationLoop(null);g._ticker?.terminate();
  });
  const result=[];
  for(const size of ['standard','small','large','huge'])for(const id of select.length?select:['POL','ITA','EGY']){
    const row=await page.evaluate(async({size,id})=>{
      const T=await import('three');
      if(g.level)g.endLevel();
      await g.startLevel(id,{mapSize:size});
      const l=g.level,w=l.world,p=l.player,stick=g.input.touchMove,d=l.missions.delegate;
      const out={size,id,walks:0,tests:0,samples:0,errors:[]};
      const fail=reason=>{if(!out.errors.includes(reason))out.errors.push(reason)};
      const points=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
      const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
      function surface(mesh,x,y,z){
        ray.set(new T.Vector3(x,y+3,z),down);
        const hit=ray.intersectObject(mesh,true);
        const ok=hit.some(face=>Math.abs(face.point.y-y)<.005);
        if(!ok||Math.abs(w.floorAt(x,z,Infinity)-y)>.006)fail('опора '+[x,y,z].map(v=>v.toFixed(2)));
        out.samples++;
      }
      function start(x,z,y){
        g.test.teleport(x,z);
        if(y!=null)p.pos.y=y;
        p.onGround=true;p.vel.set(0,0,0);
      }
      function run(a,b,r,desc){
        for(const hz of [30,60])for(const sprint of [true,false]){
          out.tests++;
          g.input.touchSprint=sprint;
          start(a.x,a.z);
          p.yaw=Math.atan2(a.x-b.x,a.z-b.z);
          const initial=p.yaw;
          for(let i=0;i<5*hz;i++){
            stick.x=0;stick.z=-1;
            p.update(1/hz,g.input,true);
            if(Math.abs(p.yaw-initial)>.001)fail('камера '+desc);
            g.input.postUpdate();
            if(points(p.pos,b)<r)break;
          }
          if(points(p.pos,b)>=r)fail(desc+' '+hz+' '+sprint+' '+p.pos.toArray().map(v=>v.toFixed(2)));
          else out.walks++;
        }
      }
      if(id==='POL'){
        const q=d.get('castle').explosive,a=w.trainStartPoint;
        run(a,q,.834,'депо');run(q,a,.834,'перон');
      }
      if(id==='ITA'){
        const arch=w.art.sites.get('romanRuins'),col=w.art.sites.get('colonnade');
        arch.group.updateMatrixWorld(true);
        const {x,z,y,yaw}=arch.origin,c=Math.cos(yaw),s=Math.sin(yaw);
        const project=(u,v)=>({x:x+c*u+s*v,z:z-s*u+c*v});
        const point=w.observation.gallery;
        for(const site of [arch,col]){
          const tris=site.hull.geometry.index.count/3+site.trim.geometry.index.count/3;
          if(tris>12500||site.group.children.length>5)fail('геометрія '+site.key+' '+tris);
        }
        for(const k of [-1,1]){
          for(const u of [-1.226,0,1.226])run(project(u,k*6.92),project(u,-k*6.92),.497,'арка '+k+' '+u);
          const q=project(k*3.1,0),push=w.collide(q.x,q.z,.454,y);
          if(points(push,q)<.277)fail('опора без зіткнення');
        }
        for(let i=-16;i<=16;i++)for(let j=-5;j<=5;j++){
          const q=project(i*.258,j*.26);
          surface(arch.hull,q.x,point.y,q.z);
          if(points(w.collide(q.x,q.z,.454,point.y),q)>.004)fail('перешкода на карнизі');
        }
        if(w.roadDist(x,z)>.003)fail('центр дороги');
      }
      if(id==='EGY'){
        const {x,z}=w.map.landmarkParams.pyramids,y=w.groundH(x,z);
        const {approachRoute}=await import('/src/landscape/routes.js');
        const chest=w.weaponCrate;
        // Якщо стояти над входом, пошук від цих X/Z на землі
        // починався всередині дверей та переривав лінію на карті.
        for(const offset of [-.84,0,.84]){
          const route=approachRoute(w,{x:x+offset,y:y+6.057,z:z+17.71},chest);
          if(!route.length||route[0].z<z+20.5||points(route.at(-1),chest)>3)
            fail('спуск з даху входу '+offset);
        }
        const floors=w.floors.filter(f=>f.x===x&&f.z===z).sort((a,b)=>a.top-b.top);
        if(floors.length!==13)fail('кількість уступів');
        const sphinx=w.map.landmarkParams.sphinx;
        if(w.pyramids.length!==3)fail('розмір ансамблю');
        for(const q of w.pyramids){
          const site=w.art.sites.get(q.key);
          site.group.updateMatrixWorld(true);
          const top=q.y+q.n*q.step;
          if(q.key!=='tomb'&&points(q,sphinx)<q.r+9.146)fail('близько до сфінкса');
          const mesh=site.hull;
          for(let t=0;t<q.n;t++){
            const r=q.r-q.shrink*(t+.5);
            for(let i=-3;i<=3;i++){
              const v=i*r*.262;
              for(const [u,a] of [[r,v],[-r,v],[v,-r]]){
                surface(mesh,q.x+u,q.y+(t+1)*q.step,q.z+a);
              }
            }
          }
          if(q.key==='tomb')continue;
          const supplies=l.effects.coins.filter(a=>points(q,a.mesh.position)<.05&&a.type==='food');
          if(supplies.length!==1||Math.abs(supplies[0].baseY-top)>.555)fail('припаси '+q.key);
          for(const k of [-1,1])for(const hz of [30,60]){
            out.tests++;
            start(q.x+k*(q.r+1.86),q.z);
            p.yaw=k*Math.PI/2;
            g.input.touchSprint=false;
            let arrived=false;
            for(let frame=0;frame<11*hz;frame++){
              const dx=k*(p.pos.x-q.x+p.vel.x*.19);
              stick.x=0;stick.z=-Math.max(-1,Math.min(1,dx*1.63));
              if(p.onGround&&p.pos.y<top-.224)g.input.justPressed.add('Space');
              p.update(1/hz,g.input,true);
              g.input.postUpdate();
              if(p.onGround&&Math.abs(p.pos.y-top)<.04&&points(q,p.pos)<.5){arrived=true;break}
            }
            if(arrived)out.walks++;
            else fail('вершина '+[q.key,k,hz,p.pos.toArray().map(x=>x.toFixed(2))]);
          }
        }
        // Ноги повинні зупинитись перед наступним шаром, а не всередині.
        for(let i=0;i<13;i++){
          const f=floors[i];
          for(let j=0;j<3;j++){
            const angle=-(j+1)*Math.PI/2,dx=Math.sin(angle),dz=Math.cos(angle);
            for(let k=-4;k<=4;k++){
              const u=f.w*.5*.192*k;
              const q={x:x+dx*(f.w/2+.088)+dz*u,z:z+dz*(f.w/2+.088)-dx*u};
              const a=w.collide(q.x,q.z,.45,f.top-1.25);
              const safe=Math.max(Math.abs(a.x-x),Math.abs(a.z-z))-f.w/2;
              if(safe<.443||safe>.532)fail('стіна '+(i+1)+' без стрибка '+safe.toFixed(2));
              out.samples++;
            }
          }
        }
        for(const hz of [30,60])for(const sprint of [true,false])for(const k of [-1,1]){
          out.tests++;
          start(x+k*20.8,z);
          p.yaw=k*Math.PI/2;
          g.input.touchSprint=sprint;
          let top=0,steps=0;
          for(let frame=0;frame<16*hz;frame++){
            stick.x=0;stick.z=-1;
            if(p.onGround){
              g.input.justPressed.add('Space');steps++;
            }
            p.update(1/hz,g.input,true);
            if(p.onGround)top=Math.max(top,p.pos.y-y);
            g.input.postUpdate();
            if(p.onGround&&top>16.21)break;
          }
          if(top<16.21||steps>15)fail('підйом '+[hz,sprint,k,top.toFixed(2),steps]);
          else out.walks++;
        }
      }
      return out;
    },{size,id});
    result.push(row);
    console.log(id,size,row.walks+'/'+row.tests,row.samples,row.errors.length,row.errors.slice(0,4).join(' | '));
  }
  assert.deepEqual(errors,[]);
  for(const row of result)assert.deepEqual(row.errors.slice(0,10),[],row.id+' '+row.size);
}finally{await closeTest()}
