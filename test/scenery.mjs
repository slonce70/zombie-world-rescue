// Перевіряємо фактично розставлені сітки, у тому числі частини на
// рухомих батьках та геометрії, які жодного разу не малювалися на GPU.
import assert from 'node:assert/strict';
import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';
import {openBrowserTest} from './_browser.mjs';
const expected={
  UKR:['mill','mill','sails'],POL:['railway','coach','coach','engine'],
  DEU:['convoy','truck','truck','truck','axle','axle','axle','plant'],
  FRA:['paris','eiffel'],ESP:['fiesta','cart','cartwheels'],
  PRT:['atlantic','trawler'],ITA:['fontana','fontana'],TUR:['bosphorus','ferry'],
  SWE:['skald','dragon','dragon'],EGY:['guardian','sphinx'],JPN:['matsuri','fox','fox','taiko'],
  CHN:['terracotta','sentinel','sentinel','sentinel'],
};
const bodies=Object.values(expected).map(q=>q[0]+'.glb');
const data=new URL('../assets/scenery/',import.meta.url);
assert.deepEqual((await readdir(data)).filter(n=>n.endsWith('.glb')).sort(),bodies.sort());
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({
  context:{hasTouch:true,viewport:{width:844,height:390},serviceWorkers:'block'},
  captureConsole:false,
});
const output=process.env.ZR_DIR||'shots/v810/tests';
const queries=[],report=[];
try{
  await mkdir(output,{recursive:true});
  await ctx.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(url.pathname.startsWith('/assets/scenery/'))queries.push(url.pathname.split('/').pop());
    return url.origin===BASE?r.continue():r.abort();
  });
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.goto(BASE+'/?test&fresh&lang=uk&mute');
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  const all=await page.evaluate(async()=>{
    window.g=window.__game;
    g.renderer.setAnimationLoop(null);
    g._ticker?.terminate();
    return (await import('/src/countries.js')).CAMPAIGN_ORDER;
  });
  assert.deepEqual([...all].sort(),Object.keys(expected).sort());
  assert.deepEqual(queries,[]);
  for(const id of all){
    const [set,...parts]=expected[id];
    const blob=await readFile(new URL(set+'.glb',data));
    assert.equal(blob.readUInt32LE(8),blob.length);
    assert.ok(blob.length<=800*1024,id+' більше 800 КіБ');
    const json=JSON.parse(blob.subarray(20,20+blob.readUInt32LE(12)).toString());
    assert.ok(json.extensionsRequired.includes('KHR_mesh_quantization'));
    const names=json.nodes.map(o=>o.name);
    assert.deepEqual(names.sort(),[...new Set(parts)].flatMap(n=>[n+'_0',n+'_1']).sort());
    assert.equal(json.materials.length,1);
    assert.ok(!json.images?.length);
    const row=await page.evaluate(async({id,set,parts})=>{
      const T=await import('three');
      const check=(ok,msg)=>{if(!ok)throw Error(id+' '+msg)};
      await g.startLevel(id);
      const {world:w,scenery:k,scene}=g.level;
      check(w.scenery===k&&k?.name===set,'активний набір');
      const objects=k.items.map(row=>row.mesh);
      check(objects.map(o=>o.name.split('/')[1]).sort().join()===parts.sort().join(),'розміщення '+objects.map(o=>o.name));
      const tracked=new Map();
      function track(o){
        if(tracked.has(o))return;
        tracked.set(o,0);
        o.addEventListener('dispose',()=>tracked.set(o,tracked.get(o)+1));
      }
      const result={id,set,objects:objects.length,instances:0,triangles:{},switches:0,drawn:0};
      const drawn=new Set(),eye=new T.Vector3(),v=new T.Vector3();
      const colors=objects[0].material;
      track(colors);
      w.setNight(1);
      const glow=colors.emissiveIntensity;
      w.setNight(0);
      check(glow>colors.emissiveIntensity,'відгук на ніч');
      for(const [name,lods] of k.library){
        check(lods.length===2,'обидва рівні '+name);
        const counts=[];
        for(const geo of lods){
          track(geo);
          const {position:p,normal:n,color:c}=geo.attributes;
          check(n.normalized&&n.array instanceof Int8Array&&c.normalized&&c.array instanceof Uint8Array&&
            p.array instanceof Int16Array&&c.itemSize===4,'формат '+name);
          const index=geo.index;
          check(index.count%3===0&&index.count>=36,'індекси '+name);
          counts.push(index.count/3);
          for(let j=0;j<index.count;j++)check(index.getX(j)<p.count,'межі індексів');
          for(let j=0;j<p.count;j++){
            v.fromBufferAttribute(n,j);
            check(Math.abs(v.length()-1)<.008,'нормаль '+name);
            check(c.getW(j)===0||c.getW(j)===1,'маска '+name);
          }
          geo.computeBoundingBox();
          const scale=objects[0].scale.x;
          check(scale>0&&scale<=.001&&Number.isFinite(geo.boundingSphere.radius)&&
            geo.boundingSphere.radius*scale<20,'розмір '+name);
        }
        check(counts[0]<=17000&&counts[1]<=counts[0]*.63,'трикутники '+name+' '+counts);
        result.triangles[name]=counts;
      }
      for(const row of k.items){
        const {mesh,lods,range}=row, name=mesh.name;
        check(mesh.material===colors,'спільна фарба');
        if(mesh.isInstancedMesh){
          check(mesh.count===(id==='DEU'?3:2),'кількість осей');
          track(mesh);
        }
        result.instances+=mesh.count||1;
        mesh.onAfterRender=()=>drawn.add(mesh);
        mesh.getWorldPosition(eye);
        const start=eye.x;
        for(const [d,lod] of [[0,0],[range+2,0],[range+5,1],[range-2,1],[range-5,0]]){
          eye.x=start+d;
          k.update(eye);
          check(mesh.geometry===lods[lod]&&mesh.castShadow===!lod,'перемикання '+name);
          result.switches++;
        }
        eye.x=start;
        w.update(.016,eye);
        if(drawn.has(mesh))continue;
        // Кадр з достатнім запасом для високої вежі та обох кораблів.
        const camera=new T.PerspectiveCamera(61,1.77,.05,490);
        camera.position.copy(eye).add(new T.Vector3(7,7,18));
        camera.lookAt(eye);
        g.renderer.render(scene,camera);
      }
      result.drawn=drawn.size;
      check(objects.every(m=>drawn.has(m)),'не відрендерено '+objects.filter(m=>!drawn.has(m)).map(m=>m.name));
      // Вивантажуємо на дальньому LOD. Ресурси обох варіантів мусять зникнути.
      k.update(eye.set(-3000,0,-3000));
      g.endLevel();
      result.released=tracked.size;
      check([...tracked.values()].every(n=>n===1),'звільнення '+[...tracked.values()]);
      check(!k.items.length&&!k.library.size,'залишилися сітки');
      return result;
    },{id,set,parts});
    assert.deepEqual(queries.splice(0),[set+'.glb']);
    row.bytes=blob.length;
    report.push(row);
    console.log(id,row.objects,row.triangles,row.bytes);
  }
  assert.deepEqual(errors,[]);
  await writeFile(output+'/scenery.json',JSON.stringify(report,null,2)+'\n');
  console.log(Object.fromEntries(['bytes','drawn','instances','released','switches'].map(k=>[k,report.reduce((a,b)=>a+b[k],0)])));
}finally{await closeTest()}
