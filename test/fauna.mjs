// Обидва рівні деталізації в кадрі, різні фази, незалежні кістки і
// висота найнижчої вершини. Вітрина використовує саме WebGL-риги гри.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {openBrowserTest} from './_browser.mjs';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({context:{serviceWorkers:'block'}});
const root='shots/v810/art';
try{
  await mkdir(root,{recursive:true});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await page.route('**/src/main.js',r=>r.fulfill({contentType:'application/javascript',body:''}));
  await page.goto(BASE+'/?test&fresh&lang=uk');
  const data=await page.evaluate(async()=>{
    const T=await import('three');
    const {makeFauna,prepareFauna,releaseFauna,animalMotion}=await import('/src/landscape/fauna.js');
    const {disposeObject}=await import('/src/utils.js');
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(28,1,.02,125);
    const render=new T.WebGLRenderer({antialias:true,alpha:true});
    render.setSize(572,572);
    render.toneMapping=T.ACESFilmicToneMapping;
    render.toneMappingExposure=1.147;
    render.shadowMap.enabled=true;
    render.shadowMap.type=T.PCFSoftShadowMap;
    scene.add(new T.HemisphereLight(0xfff9f2,0x8997b8,1.42));
    const key=new T.DirectionalLight(0xffefda,2.4);
    key.position.set(3.21,6,-5.7);key.castShadow=true;
    Object.assign(key.shadow.camera,{left:-2.3,right:2.3,bottom:-2.3,top:2.5,near:.25,far:16});
    key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.007;
    const edge=new T.DirectionalLight(0xddeaff,3.8);edge.position.set(-4,6,6);
    const fill=new T.DirectionalLight(0x9fe5ff,.89);fill.position.set(-4.3,1.73,-3);
    scene.add(key,edge,fill);
    const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.ShadowMaterial({opacity:.34}));
    floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
    const cv=document.createElement('canvas'),out=cv.getContext('2d');
    cv.width=1600;cv.height=536*3;
    const report=[];
    const near={x:0,z:0},far={x:40,z:0},v=new T.Vector3();
    const round=n=>+n.toFixed(5);
    for(const [kind,title,sz,y,turn,color] of [
      ['chickens','Курка',1.099,.365,-.8,'#ffc460'],
      ['hares','Заєць',1.217,.447,.835,'#c7cdef'],
      ['squirrels','Вивірка',1.161,.357,-.991,'#ffa057'],
      ['dogs','Пес',1.617,.413,.823,'#d7c5ff'],
      ['lynxes','Рись',1.776,.529,-.813,'#ffb95a'],
      ['gulls','Мартин',1.173,.32,1.076,'#55ddee'],
      ['tortoises','Черепаха',1.204,.273,-.791,'#9ceb85'],
      ['cats','Кіт',1.103,.339,-.756,'#7cdec4'],
      ['reindeer','Північний олень',3.879,1.155,.791,'#acccff'],
      ['camels','Верблюд',4.016,1.077,.972,'#f29468'],
      ['foxes','Лисиця',1.914,.51,.846,'#f8a68b'],
      ['pandas','Панда',1.994,.516,-.673,'#4cde85'],
    ]){
      const source=await prepareFauna(kind);
      if(!source)throw Error('Немає GLB '+kind);
      const a=makeFauna(source,0),b=makeFauna(source,2);
      if(a.joints.head.bone===b.joints.head.bone||a.animal.material!==b.animal.material)throw Error('спільні ресурси');
      scene.add(a.group);
      const left=400*(report.length%4);
      out.setTransform(1,0,0,1,0,536*Math.floor(report.length/4));
      const grad=out.createLinearGradient(left,0,left+258,536);
      grad.addColorStop(0,'#1c344b');grad.addColorStop(1,'#0c182b');
      out.fillStyle=grad;out.fillRect(left,0,400,536);
      out.fillStyle=color;out.fillRect(left+20,24,44,5);
      out.font='800 16px Arial';out.fillText(String(report.length+1).padStart(2,'0'),left+343,39);
      out.font='800 31px Arial';out.fillStyle='#fffbec';out.fillText(title,left+19,72);
      const spot=out.createRadialGradient(left+200,267,11,left+200,276,237);
      spot.addColorStop(0,color+'61');spot.addColorStop(1,color+'00');
      out.fillStyle=spot;out.fillRect(left,75,400,412);
      camera.position.set(0,y+.236*sz,-2.16*sz);camera.lookAt(0,y,0);
      a.group.rotation.y=turn;
      const entry={kind,rig:a.animal.skeleton.bones.length,lods:[]};
      for(const eye of [near,far]){
        const idx=Number(eye===far);
        a.age=a.phase=a.speed=0;
        let minimum=Infinity,highest=-Infinity,rest;
        let calls=0;
        a.animal.onAfterRender=()=>calls++;
        for(let i=0;i<39;i++){
          animalMotion(a,1/30,i?1.286:0,eye);
          const geo=a.animal.geometry;
          if(geo!==source.lods[idx])throw Error(kind+' деталь '+idx);
          a.group.updateMatrixWorld(true);
          a.animal.skeleton.update();
          let low=Infinity;
          for(let j=0;j<geo.attributes.position.count;j++){
            a.animal.getVertexPosition(j,v);
            v.applyMatrix4(a.animal.matrixWorld);
            low=Math.min(low,v.y);
          }
          if(!i)rest=round(low);
          minimum=Math.min(minimum,low);
          highest=Math.max(highest,low);
          if(i===9){
            render.render(scene,camera);
            if(!idx)out.drawImage(render.domElement,left,68,400,400);
          }
        }
        entry.lods.push({tri:source.lods[idx].index.count/3,calls,rest,low:round(minimum),high:round(highest)});
      }
      out.fillStyle=color;out.font='700 18px Arial';
      out.fillText(entry.lods[0].tri+'  /  '+entry.lods[1].tri+'  △',left+23,504);
      out.fillStyle='#c1cfe0';out.font='600 15px Arial';out.fillText(entry.rig+' кісток',left+286,504);
      scene.remove(a.group);disposeObject(a.group);disposeObject(b.group);releaseFauna(source);
      report.push(entry);
    }
    disposeObject(scene);render.dispose();
    return {report,png:cv.toDataURL('image/png').split(',')[1]};
  });
  await writeFile(root+'/fauna.png',Buffer.from(data.png,'base64'));
  await writeFile(root+'/fauna.json',JSON.stringify(data.report,null,2)+'\n');
  console.log(JSON.stringify(data.report));
  assert.equal(new Set(data.report.map(v=>v.kind)).size,12);
  for(const entry of data.report){
    assert.ok(entry.rig>=8);
    assert.ok(entry.lods[1].tri<entry.lods[0].tri);
    for(const lod of entry.lods){
      assert.equal(lod.calls,1);
      assert.ok(lod.tri<4600&&Math.abs(lod.rest)<.011&&lod.low>-.004&&lod.high<.221,entry.kind);
    }
  }
  assert.deepEqual(errors,[]);
}finally {await closeTest()}
