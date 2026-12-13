// Порівняння версій на фіксованих вікнах браузера. Прогін з --trace
// окремо рахує вартість груп сіток у першому кадрі. Без зміни коду гри.
import { openBrowserTest } from './_browser.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const mobile = process.argv.includes('--mobile');
const trace = process.argv.includes('--trace');
const night = process.argv.includes('--night');
const all = process.argv.includes('--all');
const ids = process.argv.slice(2).filter(s=>/^[A-Z]{3,4}$/.test(s));
if (!ids.length) ids.push('UKR',...(all?['POL']:[]),'DEU','FRA','ESP','PRT','ITA',...(all?['TUR']:[]),'SWE','EGY','JPN','CHN');
const ms = Number(process.env.ZR_MS) || 3000;
const viewport=mobile?{width:844,height:390}:{width:1440,height:900};
const { BASE, ctx, page, browser, errors, closeTest } = await openBrowserTest({
  viewport, context:{ serviceWorkers:'block', deviceScaleFactor: mobile ? 2 : 1, hasTouch:mobile, isMobile:mobile }, captureConsole:false,
});
const report = {viewport, ms, mobile, night, browser:browser.version(), tests:[]};
try {
  await ctx.route('**/*', r=> new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await ctx.routeWebSocket('**/*',s=>s.close());
  await page.addInitScript(()=> {
    let n=1377;
    Math.random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
  });
  await page.goto(BASE+'/?test&fresh&lang=uk&mute',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__game?.state==='globe',null,{timeout:60000});
  Object.assign(report, await page.evaluate(()=>{
    const g=window.__game, gl=g.renderer.getContext();
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    g.renderer.setAnimationLoop(null);
    return {version:window.__APP_VERSION,gpu:debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
      timer:!!gl.getExtension('EXT_disjoint_timer_query_webgl2')};
  }));
  const folder=process.env.ZR_DIR||'shots/v'+report.version+'/measure';
  await mkdir(folder,{recursive:true});
  for (const id of ids) {
    const row=await page.evaluate(async ({id,ms,trace,night})=>{
      const g=window.__game;
      const r=g.renderer, info=r.info;
      if(g.level)g.endLevel();
      const start=performance.now();
      await g.startLevel(id);
      const built=performance.now()-start;
      if(g.level?.countryId!==id)throw new Error('Відсутній рівень '+id);
      g.test.god();
      const L=g.level,w=L.world;
      if(night){
        // Розташування перед підсвіченою будівлею. У звичайному циклі
        // ніч триває від 140 до 195 с. Зберігаємо рух світу і анімацію світла.
        const q=w.barnDoorCollider;
        g.test.teleport(q.x,q.z-25.189);
        g.test.setAim(Math.PI,.048);
        L.stats.time=150;
        g._updateDayNight();
      }
      const perf = performance;
      const round = x=>Math.round(x*100)/100;
      const timings = {}, marks = {};
      function wrap(obj,method,name) {
        const f=obj[method];
        if(!f)return;
        obj[method]=function(...args){
          const t=perf.now();
          const ret=f.apply(this,args);
          marks[name]=perf.now()-t;
          return ret;
        };
        return ()=> {obj[method]=f};
      }
      const restores=[
        wrap(r,'render','drawCPU'),wrap(g.hud,'update','hud'),wrap(L.zombies,'update','ai'),
        wrap(L.player,'update','player'),wrap(w,'update','world'),wrap(L.missions,'update','missions'),
        wrap(L.effects,'update','fx'),wrap(L.scene,'updateMatrixWorld','matrices'),
      ];
      const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const formation=[];
      const drawn=new Set();
      let actor=null;
      function dist(values) {
        values.sort((a,b)=>a-b);
        const at=q=>round(values[Math.ceil(values.length*q)-1]);
        return [at(0.5),at(.95),at(.99),at(1)];
      }
      const shot=()=>{
        // Групи визначаються за власником, а не назвою матеріалу.
        const owners=new Map();
        const mark=(group,label)=>group?.traverse?.(o=>owners.set(o.id,label));
        const scanned=new Set([L,L.scene,g,document.body]);
        function inspect(o,label,depth=0){
          if(!o||typeof o!=='object'||scanned.has(o))return;
          if(o.isObject3D){mark(o,label);return}
          if(o.isMaterial||o.isBufferGeometry||o.nodeType||ArrayBuffer.isView(o)||depth>3)return;
          scanned.add(o);
          if(o instanceof Map||Array.isArray(o)){
            for(const a of o.values())inspect(a,label,depth+1);
          }else{
            for(const [key,a] of Object.entries(o))if(!['game','level','bus','scene','world','camera','audio','renderer','input','net'].includes(key)){
              inspect(a,depth>=2?label:label+'.'+key,depth+1);
            }
          }
        }
        for(const key of ['effects','rescueCage','vehicles','rescue','megabox','gadgets','pet','player'])inspect(L[key],key);
        inspect(L.missions.delegate||L.missions,'missions');
        inspect(w,'world');
        mark(w.staticGroup,'world.static');
        for(const [key,val] of Object.entries(w)) {
          if(val?.isObject3D&&val!==L.scene&&val!==w.staticGroup)mark(val,'world.'+key);
          if(Array.isArray(val))for(const item of val)mark(item?.g || item?.group || item,'world.'+key);
        }
        for(const [key,site] of w.art?.sites||[])mark(site.group,'art:'+key.split('-')[0]);
        for(const m of (L.missions.delegate||L.missions).missions){
          for(const pt of m.points||m.items||m.crates||[])mark(pt.mesh,'mission:'+m.type);
          mark(m.beam?.group,'beams');
        }
        for(const z of L.zombies.list)mark(z.rig.group,'z:'+z.type);
        for(const [key,val] of Object.entries(L.effects))if(val?.isObject3D&&val!==L.scene)mark(val,'effects.'+key);
        mark(L.player.weaponRoot,'player.fp');mark(L.player.rig.group,'player');
        const groups={}, originals=[];
        L.scene.traverse(o=>{
          if(!o.isMesh&&!o.isSprite&&!o.isPoints&&!o.isLine)return;
          const original=o.onBeforeRender;
          const shadow=o.onBeforeShadow;
          originals.push(()=>{o.onBeforeRender=original;o.onBeforeShadow=shadow});
          const label=owners.get(o.id)||[o.type, o.geometry?.type, o.material?.type].join('/');
          function add(sh){
            const row=groups[label]??={calls:0,tri:0,shCalls:0,shTri:0,visible:0};
            const n=o.geometry?.index?.count||o.geometry?.attributes.position?.count||6;
            const rep=o.isInstancedMesh?o.count:1;
            const cnt= o.isPoints||o.isLine?0:(Math.min(n,o.geometry?.drawRange?.count??n)/3*rep);
            if(sh){row.shCalls++;row.shTri+=cnt;}
            else {row.calls++;row.tri+=cnt;row.visible+=rep;}
          }
          o.onBeforeRender=function(...a){add(false);return original.apply(this,a)};
          o.onBeforeShadow=function(...a){add(true);return shadow.apply(this,a)};
        });
        r.shadowMap.needsUpdate=true;
        r.render(L.scene,L.player.camera);
        originals.forEach(f=>f());
        return Object.fromEntries(Object.entries(groups).sort((a,b)=>b[1].tri-a[1].tri));
      };
      const tick=(last,time)=>{
        if(night)L.stats.time=150;
        for(const [z,x,depth] of formation){z.x=x;z.z=depth;}
        drawn.clear();
        const before=performance.now();
        const shadow=(g._shadowFrame+1)%2===0;
        g._step(Math.min(.05,(time-last)/1000),false);
        if(formation.length && drawn.size!==formation.length)throw Error('Видимих моделей '+drawn.size+' замість '+formation.length+' '+id);
        if(night&&(L.nightK!==1||L.player.lamp.intensity!==42))throw Error('Освітлення '+id);
        const cpu=performance.now()-before;
        const span=time-last;
        return {span,cpu,...marks, calls:info.render.calls, triangles:info.render.triangles, dpr:r.getPixelRatio(), textures:info.memory.textures,
          ...(shadow?{cpuShadow:cpu}:{cpuPlain:cpu})};
      };
      async function sample(){
        let last=await next(), start=last;
        do{const time=await next();tick(last,time);last=time;}while(last-start<Math.min(ms,1400));
        const values={},from=last;
        let missed=0;
        do{
          const time=await next();
          const stats=tick(last,time);
          last=time;
          if(stats.span>22)missed++;
          for(const [key,value] of Object.entries(stats)) (values[key]??=[]).push(value);
        }while(last-from<ms||values.span.length<15);
        const out={frames:values.span.length,duration:round(last-from),missedPct:round(100*missed/values.span.length),
          fps:round(values.span.length*1000/(last-from)),visibleModels:drawn.size,boss:actor};
        for(const [key,value] of Object.entries(values))out[key]=dist(value);
        if(trace)out.groups=shot();
        return out;
      }
      const spawn=await sample();
      const {x,z}=L.player.pos;
      for(let i=0;i<36;i++){
        const sx=x+(i%12-5.5)*1.65,sz=z+(night?1:-1)*(11+Math.floor(i/12)*3);
        const e=L.zombies.spawn(i%5===0?'runner':i%7===0?'tank':'walker',sx,sz,{horde:true});
        e.aggroed=true;
        e.rig.skinned.onAfterRender=()=>drawn.add(i);
        formation.push([e,sx,sz]);
      }
      if(night){
        const boss=L.zombies.spawnBoss();
        actor=boss.rig.cast;
        if(!actor||!boss.rig.skinned)throw Error('Не завантажено локального боса '+id);
        boss.rig.skinned.onAfterRender=()=>drawn.add('boss');
        formation.push([boss,x,z+9]);
      }
      const horde=await sample();
      for(const f of restores)f?.();
      return {id,built:round(built),seed:L.country.seed,spawn,horde};
    },{id,ms,trace,night});
    report.tests.push(row);
    console.log(id, row.built, ...[row.spawn,row.horde].map(t=>[t.calls[0],t.triangles[0],t.span[0],t.span[1],t.missedPct,t.cpu[1],t.drawCPU[1],t.ai[1],t.hud[1],t.dpr[0]]));
    const file=folder+'/'+(mobile?'mobile':'desktop')+(night?'-night':'')+(ids.length===10?'':ids.length===12?'-all':'-'+ids.join('-'))+'.json';
    await writeFile(file,JSON.stringify(report,null,2)+'\n');
  }
  assert.deepEqual(errors,[]);
} finally { await closeTest(); }
