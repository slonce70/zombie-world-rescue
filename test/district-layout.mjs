// Карти перевіряємо в грі, після масштабування, розстановки пропів,
// фізики рельєфу та побудови місій. Звіти зберігаються навіть при помилках.
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {openBrowserTest} from './_browser.mjs';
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
    const row=await page.evaluate(async({id,size})=>{
      const g=window.__game;
      if(g.level)g.endLevel();
      await g.startLevel(id,{mapSize:size});
      if(!g.level?.world)throw Error('Рівень '+id);
      g.test.god();
      const l=g.level,w=l.world,m=w.map,d=l.missions.delegate||l.missions;
      const errors=[],warnings=[];
      const round=n=>Math.round(n*100)/100;
      const fmt=p=>[round(p.x),round(p.z)].join(',');
      const checks={houses:0,entrances:0,wet:0,overlaps:0,bridges:0,footings:0};
      const unique=new Set();
      const fail=msg=>{if(!unique.has(msg)){errors.push(msg);unique.add(msg)}};
      function checkPoint(name,p,limit=.16){
        const hit=w.collide(p.x,p.z,.46);
        const delta=Math.hypot(hit.x-p.x,hit.z-p.z);
        if(delta>limit)fail(name+' push '+round(delta)+' at '+fmt(p));
        if(w.inWater(p.x,p.z)&&!w.bridgeAt(p.x,p.z))fail(name+' water '+fmt(p));
        if(Math.hypot(p.x,p.z)>m.bound-.46)fail(name+' bound '+fmt(p));
      }
      checkPoint('spawn',m.spawn);
      checkPoint('door',{x:m.sites.rescue.x,z:m.sites.rescue.z-6});
      checkPoint('panel',w.repairPoint);
      if(w.weaponCrate)checkPoint('warehouse',{x:w.weaponCrate.x,z:w.weaponCrate.z-2.1});
      checkPoint('arena',m.sites.arena);
      const yaw=w.finaleGround?.yaw??0;
      checkPoint('boss',{x:m.sites.arena.x-6*Math.sin(yaw),z:m.sites.arena.z-6*Math.cos(yaw)});
      for(const h of m.houses||[]){
        if(h.skipAuto)continue;
        checks.houses++;
        const c=Math.cos(h.ry||0),s=Math.sin(h.ry||0);
        const floor=w.floors.find(f=>f.x===h.x&&f.z===h.z);
        const hw=(floor?.w||6)/2,hd=(floor?.d||5)/2;
        let wet=false,road=false;
        for(const u of [-hw,0,hw])for(const v of [-hd,0,hd]){
          const x=h.x+u*c+v*s,z=h.z-u*s+v*c;
          if(w.inWater(x,z))wet=true;
          if(w.roadDist(x,z)<2.35)road=true;
        }
        if(wet){checks.wet++;fail('wet house '+fmt(h))}
        if(road){checks.overlaps++;fail('road house '+fmt(h))}
        if(Math.hypot(h.x,h.z)>m.bound-1)fail('house bound '+fmt(h));
        if(h.enterable){
          const e=w.entrances.find(e=>Math.hypot(e.x-h.x,e.z-h.z)<5&&!e.barn);
          if(!e){fail('no entrance '+fmt(h));continue}
          checks.entrances++;
          for(let offset=-1;offset<=1.5;offset+=.25){
            const entry={x:e.x-e.s*offset,z:e.z-e.c*offset};
            const hit=w.collide(entry.x,entry.z,.43,w.groundH(entry.x,entry.z)+.49);
            if(Math.hypot(hit.x-entry.x,hit.z-entry.z)>.1){
              fail('entrance '+fmt(h)+' '+fmt(entry));break;
            }
          }
        }
      }
      for(const b of w.bridges||[]){
        checks.bridges++;
        let last=null;
        for(let i=-Math.ceil(b.d/2)-5;i<Math.ceil(b.d/2)+5;i+=.3){
          const p={x:b.x+i*b.s,z:b.z+i*b.c};
          const gh=w.groundH(p.x,p.z);
          const z=Math.max(gh,w.floorAt(p.x,p.z,b.top));
          const hit=w.collide(p.x,p.z,.47,z);
          if(Math.hypot(hit.x-p.x,hit.z-p.z)>.08)fail('bridge obstacle '+fmt(b)+' at '+fmt(p)+' '+JSON.stringify(w.colliders.filter(c=>Math.hypot(c.x-p.x,c.z-p.z)<c.r+.5).slice(0,1)));
          if(Math.abs(i)<b.d/2&&Math.abs(z-b.top)>.065)fail('bridge terrain '+fmt(b));
          if(last!==null&&Math.abs(z-last)>.62)fail('bridge step '+fmt(b));
          last=z;
        }
      }
      for(const a of w.art.approach){
        if(w.roadDist(a.x,a.z)<a.r+2.7||w.inWater(a.x,a.z))fail('arrival '+fmt(a));
      }
      checks.arrival=w.art.approach.length;
      if(checks.arrival<2)fail('порожній в’їзд');
      const guide=l.missions.npcState;
      checkPoint('guide',guide,.02);
      if(Math.abs(guide.rig.group.position.y-w.walkH(guide.x,guide.z))>.02)fail('guide feet');
      const optional=w.jumpPads.filter(q=>q.pad);
      if(optional.length!==(m.fun?.jumpPads?.length||0))fail('trampoline count');
      for(const jp of optional){
        const why=[];
        const hit=w.collide(jp.x,jp.z,1.34);
        if(Math.hypot(jp.x-hit.x,jp.z-hit.z)>.033)why.push('obstacle');
        if(w.inWater(jp.x,jp.z))why.push('water');
        if(w.roadDist(jp.x,jp.z)<3)why.push('road');
        if(why.length)fail('trampoline '+fmt(jp)+' '+why.join('/'));
      }
      checks.jumpPads=optional.length;
      for(const d of w.jetties){
        const left=d.x-d.w/2,right=d.x+d.w/2;
        for(let x=left+.2;x<right-.1;x+=.21){
          for(let k=-4;k<=4;k++){
            const z=d.z+k*(d.d/2-.06)/4;
            if(w.groundH(x,z)>d.top+.036||Math.abs(w.walkH(x,z)-d.top)>.012)fail('pier terrain '+fmt(d));
          }
          if(Math.abs(w.floorAt(x,d.z,d.top)-d.top)>.001)fail('pier floor '+fmt(d));
          const hit=w.collide(x,d.z,.45,d.top);
          if(Math.hypot(hit.x-x,hit.z-d.z)>.1)fail('pier obstacle '+fmt({x,z:d.z}));
        }
        if(Math.abs(w.groundH(right+.15,d.z)-d.top)>.52)fail('pier landing '+fmt(d));
      }
      checks.jetties=w.jetties.length;
      const road=w.roadGeometry,index=road.index.array,p=road.attributes.position;
      const a=w.terrainGeometry.attributes.position,{width,widthSegments:n}=w.terrainGeometry.parameters;
      function gap(x,y,z){
        const u=(x/width+.5)*n,v=(z/width+.5)*n;
        const left=Math.max(0,Math.min(n-1,Math.floor(u))),top=Math.max(0,Math.min(n-1,Math.floor(v)));
        const i=top*(n+1)+left,tx=u-left,tz=v-top;
        const h=tx+tz<1?
          a.getY(i)*(1-tx-tz)+a.getY(i+1)*tx+a.getY(i+n+1)*tz:
          a.getY(i+n+2)*(tx+tz-1)+a.getY(i+1)*(1-tz)+a.getY(i+n+1)*(1-tx);
        return y-h;
      }
      for(const d of w.jetties){
        for(let x=d.x-d.w/2;x<=d.x+d.w/2;x+=.19)for(let k=-5;k<=5;k++){
          if(gap(x,d.top,d.z+k*d.d/10)<.015)fail('pier mesh '+fmt(d));
        }
      }
      let min=Infinity,max=-Infinity;
      for(let j=0;j<index.length;j+=3){
        const x=index[j],y=index[j+1],z=index[j+2];
        const diff=gap((p.getX(x)+p.getX(y)+p.getX(z))/3,(p.getY(x)+p.getY(y)+p.getY(z))/3,
          (p.getZ(x)+p.getZ(y)+p.getZ(z))/3);
        min=Math.min(min,diff);max=Math.max(max,diff);
      }
      checks.roadFaces=index.length/3;
      checks.clearance=[round(min*1000),round(max*1000)];
      if(!(min>.02&&max<.064&&index.length>1200))fail('road surface '+checks.clearance);
      for(const f of w.art?.foundations||[]){
        const {origin,x,z,w:width,d:depth,base}=f;
        const c=Math.cos(origin.yaw),s=Math.sin(origin.yaw);
        checks.footings++;
        for(let i=0;i<=Math.ceil(width*2);i++)for(let j=0;j<=Math.ceil(depth*2);j++){
          const a=x+width*(i/Math.ceil(width*2)-.5),b=z+depth*(j/Math.ceil(depth*2)-.5);
          const h=w.groundH(origin.x+c*a+s*b,origin.z-s*a+c*b);
          if(base+origin.y-h>.06)fail('foundation '+f.key);
        }
      }
      for(const mission of d.missions){
        if(mission.entrance)for(const p of mission.entrance.points)checkPoint('shelter',p,.012);
        for(const it of mission.points||mission.items||[])checkPoint(mission.type,it,.25);
        if(mission.finale){
          for(const pt of mission.finale.points)checkPoint('finale',pt,.066);
          if(id==='ESP'){
            const path=mission.finale.points;
            for(let i=1;i<path.length;i++){
              const a=path[i-1],b=path[i],n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)*3);
              for(let j=0;j<=n;j++){
                const x=a.x+(b.x-a.x)*j/n,z=a.z+(b.z-a.z)*j/n;
                const hit=w.collide(x,z,1.31);
                if(Math.hypot(hit.x-x,hit.z-z)>.03){fail('cart '+fmt({x,z}));break}
              }
            }
          }
        }
        if(mission.challenge)for(const pt of mission.challenge.route)checkPoint('device',pt,.13);
        if(mission.dest?.ring)checkPoint(mission.type+' delivery',mission.dest,.28);
      }
      for(const [name,point] of Object.entries(m.storySites||{})){
        if(Array.isArray(point)||!Number.isFinite(point.x))continue;
        if(w.inWater(point.x,point.z)&&!w.bridgeAt(point.x,point.z)&&!['shipDock','rescueShore'].includes(name)){
          fail(name+' water '+fmt(point));
        }
      }
      return {id,size,spawn:m.spawn,missionTypes:d.missions.map(m=>m.type),checks,errors,warnings};
    },{id,size});
    result.push(row);
    console.log(id,size,row.checks.houses,row.errors.join(' | '),row.warnings.length?'doors '+row.warnings.length:'');
    await writeFile(path+'/layout'+(selected.length?'-'+selected.join('-'):'')+'.json',JSON.stringify(result,null,2)+'\n');
  }
  assert.deepEqual(errors,[]);
  if(!selected.length)assert.equal(new Set(result.filter(r=>r.size==='standard').map(r=>[r.spawn.x,r.spawn.z].join(','))).size,12);
  assert.equal(result.flatMap(r=>r.errors).length,0,'Потрібні корекції розміщення');
} finally {await closeTest()}
