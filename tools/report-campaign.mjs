// Компактний звіт без покадрових списків сіток. Перший аргумент —
// каталог поточного прогону, другий — знімок контрольної версії.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const [run='shots/v810/measure',control='docs/benchmarks/v800-reference']=process.argv.slice(2);
const load=path=>JSON.parse(readFileSync(path,'utf8'));
const sum=arr=>arr.reduce((s,n)=>s+n,0);
const round=n=>+n.toFixed(3);
function median(values){
  const v=values.slice().sort((x,y)=>x-y),mid=v.length>>1;
  return v.length%2?v[mid]:(v[mid-1]+v[mid])/2;
}
function sample(t){
  return {frames:t.frames,duration:t.duration,fps:t.fps,intervalP95:t.span[1],intervalP99:t.span[2],
    max:t.span[3],cpuP95:t.cpu[1],missed:Math.round(t.missedPct*t.frames/100),
    calls:t.calls[0],triangles:t.triangles[0],scale:t.dpr[0],actors:t.visibleModels};
}
function summarize(tests){
  const frames=sum(tests.map(t=>t.frames)),duration=sum(tests.map(t=>t.duration));
  return {frames,weightedFps:round(frames*1000/duration),minFps:Math.min(...tests.map(t=>t.fps)),
    worstP95:Math.max(...tests.map(t=>t.intervalP95)),worstP99:Math.max(...tests.map(t=>t.intervalP99)),
    over22ms:sum(tests.map(t=>t.missed)),medianCalls:median(tests.map(t=>t.calls)),
    medianTriangles:median(tests.map(t=>t.triangles)),peakCalls:Math.max(...tests.map(t=>t.calls)),
    maxCpuP95:Math.max(...tests.map(t=>t.cpuP95))};
}
function compact(report){
  assert.equal(new Set(report.tests.map(t=>t.id)).size,12);
  const {version,viewport,ms,mobile,night,browser,gpu}=report;
  const scenes=report.tests.map(t=>{
    assert.equal(t.horde.visibleModels,night?37:36,t.id);
    if(night)assert.ok(t.horde.boss,t.id+' boss');
    return {id:t.id,levelBuildMs:t.built,start:sample(t.spawn),group:sample(t.horde)};
  });
  return {version,viewport,ms,mobile,night,browser,gpu,start:summarize(scenes.map(t=>t.start)),
    group:summarize(scenes.map(t=>t.group)),scenes};
}
const results=[];
for(const screen of ['mobile','desktop']){
  const name=screen+'-all.json';
  const base=compact(load(join(control,name)));
  const day=compact(load(join(run,name)));
  const night=compact(load(join(run,screen+'-night-all.json')));
  for(const sample of [day,night]){
    for(const field of ['browser','gpu','viewport','ms','mobile'])assert.deepEqual(base[field],sample[field]);
    assert.deepEqual(base.scenes.map(s=>s.id),sample.scenes.map(s=>s.id));
  }
  assert.ok(base.version<day.version && day.version===night.version && !day.night && night.night);
  results.push(base,day,night);
}
const output={notes:[
  'Each run samples a fixed camera after warmup, then holds 36 visible enemies in formation. Night adds a country boss.',
  'Day is the entrance. Night is the view toward the first shelter. Counted frame intervals exceed 22 ms.',
  'Weighted FPS = total frames divided by total duration. Worst p95 = maximum per-country p95.',
  'Calls and triangles are medians of the 12 country medians in the main pass. No physical phone.',
],results};
writeFileSync('docs/benchmarks/v810-campaign.json',JSON.stringify(output,null,2)+'\n');
console.table(results.flatMap(r=>['start','group'].map(key=>({version:r.version,mobile:r.mobile,night:r.night,key,...r[key]}))));

// Не змішуємо неповний прогін заново запущеного тесту з попередніми
// результатами. Кожне джерело повинно мати ті самі 48 пар карта × розмір.
const cases=name=>load('shots/v810/tests/'+name+'.json');
const byKey=r=>r.id+'-'+r.size;
const index=(name,n=48)=>{
  const rows=cases(name);
  assert.equal(rows.length,n,name);
  const lookup=new Map(rows.map(r=>[byKey(r),r]));
  assert.equal(lookup.size,n,name);
  for(const item of rows){
    assert.ok(!item.error&&!item.errors?.length&&!item.issues?.length,byKey(item));
  }
  return lookup;
};
const layout=index('layout'),streets=index('streets'),friends=index('friends/friends');
const routes=index('campaign-walk-switches-guide'),walls=index('campaign-walk-CHN-guide-wall',4);
function walk(item){
  assert.ok(item.won&&item.boss.hp>0,byKey(item));
  const blank=sum(item.guidance.map(x=>x.blank));
  assert.equal(blank,0,byKey(item));
  return {meters:item.walked,guidedLegs:item.guidance.length,blank,steps:item.steps,won:item.won};
}
const matrix=[];
for(const {id} of results[1].scenes)for(const size of ['small','standard','large','huge']){
  const key=byKey({id,size});
  const l=layout.get(key),road=streets.get(key),friend=friends.get(key);
  const {houses,bridges,entrances,footings,wet,overlaps}=l.checks;
  assert.ok(!wet&&!overlaps,key);
  matrix.push({id,size,houses,entrances,bridges,footings,roadSamples:road.samples,
    roadMeters:Math.round(road.metres),guards:friend.guards,closestMission:friend.mission,
    campaign:walk(routes.get(key)),...(id==='CHN'?{ridge:walk(walls.get(key))}:{})});
}
const total=k=>sum(matrix.map(row=>row[k]));
const totals=Object.fromEntries(['houses','entrances','bridges','footings','roadSamples','roadMeters','guards'].map(k=>[k,total(k)]));
const walks=matrix.flatMap(r=>r.ridge?[r.campaign,r.ridge]:[r.campaign]);
const totalsWithRoutes={...totals,walks:walks.length,meters:sum(walks.map(r=>r.meters)),
  guidedLegs:sum(walks.map(r=>r.guidedLegs)),closestMission:Math.min(...matrix.map(r=>r.closestMission))};
console.log(totalsWithRoutes);
writeFileSync('docs/benchmarks/v810-routes.json',JSON.stringify({totals:totalsWithRoutes,matrix},null,2)+'\n');
