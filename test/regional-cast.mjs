// Вивантаження регіональних сіток, перевірка спільних ігрових розмірів,
// руху ніг, геометрії в кадрі і візуальний аркуш із живого клієнта.
import {openBrowserTest} from './_browser.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {BASE,page,ctx,closeTest,errors}=await openBrowserTest({context:{serviceWorkers:'block'}});
const root=process.env.ZR_DIR||'shots/v810/art';
try{
  await mkdir(root,{recursive:true});
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await page.route('**/src/main.js',r=>r.fulfill({contentType:'application/javascript',body:''}));
  await page.goto(BASE+'/?test&fresh&lang=uk');
  const data=await page.evaluate(async()=>{
    const T=await import('three');
    const {makeZombie,setAnim,updateRig}=await import('/src/characters.js');
    const {COUNTRIES,CAMPAIGN_ORDER}=await import('/src/countries.js');
    const {REGIONAL_ACTORS,prepareRegionalActor,releaseCountryActor,prepareCast,setRigDetail}=await import('/src/cast.js');
    const {RNG,disposeObject}=await import('/src/utils.js');
    const rng=new RNG(313),view=new T.Vector3(),v=new T.Vector3();
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.05,30);
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
    renderer.setSize(698,698);
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.2;
    const sun=new T.DirectionalLight(0xffefd7,2.52),blue=new T.DirectionalLight(0x87faff,2.97);
    sun.position.set(3.2,5,-4.9);blue.position.set(-2.2,3.8,2.7);
    scene.add(sun,blue,new T.HemisphereLight(0xfff9f2,0x8997b8,1.43));
    const canvas=()=>{const c=document.createElement('canvas');c.width=1640;c.height=1332;return c.getContext('2d')};
    const normal=canvas(),old=canvas(),back=canvas();
    const result=[];
    function draw(c,rig,id,angle){
      const x=410*(result.length%4),y=444*Math.floor(result.length/4);
      const h=id==='ITA'?3.02:rig.height*1.072;
      camera.position.set(0,h*.691,-h*2.176);
      camera.lookAt(0,h*.493,0);
      rig.group.rotation.y=angle;
      setAnim(rig,'idle');rig.anim.phase=1.3;
      updateRig(rig,.01);
      scene.add(rig.group);
      renderer.render(scene,camera);
      const hue=[209,189,29,318,342,178,38,355,197,47,287,8][result.length];
      const grad=c.createRadialGradient(x+189,y+210,4,x+205,y+222,293);
      grad.addColorStop(0,'hsl('+hue+',52%,32%)');grad.addColorStop(1,'#091625');
      c.fillStyle=grad;c.fillRect(x,y,408,442);
      c.fillStyle='#08122799';c.beginPath();c.ellipse(x+205,y+391,84,12,0,0,2*Math.PI);c.fill();
      c.drawImage(renderer.domElement,x,y+12,410,410);
      c.fillStyle='white';c.font='bold 22px system-ui';c.fillText(COUNTRIES[id].name,x+18,y+34);
      scene.remove(rig.group);
    }
    const checks=(pass,msg)=>{if(!pass)throw Error(msg)};
    for(const id of CAMPAIGN_ORDER){
      const type=COUNTRIES[id].extraZombie||'walker';
      const classic=makeZombie(type,rng);
      if(id==='UKR')await prepareCast();
      const template=await prepareRegionalActor(id,type);
      const rig=makeZombie(type,rng,'',template);
      checks(rig.cast===(REGIONAL_ACTORS[id]||'walker')&&!!rig.cast,id+' резерв');
      for(const field of ['radius','height','kind','ztype']){
        checks(rig[field]===classic[field],id+' '+field+' '+rig[field]+' / '+classic[field]);
      }
      const rec={id,cast:rig.cast,lods:[],feet:[]};
      for(const [lod,dist] of [5,14,39].entries()){
        setRigDetail(rig,view.set(0,1,-dist));
        const mesh=rig.skinned,g=mesh.geometry;
        checks(rig.lod===lod&&g===rig.lods[lod],id+' LOD');
        const tri=g.index.count/3;
        rec.lods.push(tri);
        checks(tri<=[8000,4000,1800][lod],id+' '+lod+' '+tri);
        let low=Infinity,high=-Infinity;
        for(let i=0;i<24;i++){
          setAnim(rig,i<3?'idle':i<15?'walk':'run');
          rig.anim.speed=i<15?3.5:6.8;rig.anim.phase=i*.55;
          updateRig(rig,.033);
          rig.group.updateMatrixWorld(true);rig.skeleton.update();
          let min=Infinity;
          for(let j=0;j<g.attributes.position.count;j++){
            mesh.getVertexPosition(j,v);v.applyMatrix4(mesh.matrixWorld);
            min=Math.min(min,v.y);
          }
          low=Math.min(low,min);high=Math.max(high,min);
        }
        rec.feet.push([low,high]);
        if(lod===0){
          draw(normal,rig,id,.423);
          checks(renderer.info.render.calls===1&&renderer.info.render.triangles===tri,id+' рендер');
          draw(old,classic,id,.423);draw(back,rig,id,-2.5);
        }
      }
      setAnim(rig,'die');
      for(let j=0;j<30;j++)updateRig(rig,.033);
      rig.group.updateMatrixWorld(true);rig.skeleton.update();
      checks(rig.skeleton.boneMatrices.every(Number.isFinite),id+' падіння');
      rig.skeleton.dispose();classic.skeleton.dispose();
      releaseCountryActor(template);
      result.push(rec);
    }
    renderer.dispose();disposeObject(scene);
    return {result,photos:[normal,old,back].map(c=>c.canvas.toDataURL('image/jpeg',.952).split(',')[1])};
  });
  assert.deepEqual(errors,[]);
  for(const [i,suffix] of ['','-before','-back'].entries())
    await writeFile(root+'/regional'+suffix+'.jpg',Buffer.from(data.photos[i],'base64'));
  await writeFile(root+'/regional.json',JSON.stringify(data.result,null,2));
  for (const r of data.result){
    console.log(r.id,r.lods,r.feet.map(f=>f.map(t=>t.toFixed(3))));
    for(const [low,high] of r.feet)assert.ok(low>-.068&&high<.076,r.id+' '+low+' '+high);
  }
  assert.equal(data.result.length,12);
}finally{await closeTest()}
