// Вітрина з реальних мешканців. Та сама група перевіряє риг, витрати
// на одного персонажа і край підошви в анімованих позах.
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
    const {makeCivilian,setAnim,updateRig}=await import('/src/characters.js');
    const {disposeObject,RNG}=await import('/src/utils.js');
    const rng=new RNG(194);
    const width=532,height=433;
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(26,width/(height-61),.02,120);
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
    renderer.setSize(width*2,(height-61)*2);
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.145;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    scene.add(new T.HemisphereLight(0xfff9f2,0x8997b8,1.56));
    const key=new T.DirectionalLight(0xfff5dd,2.38);
    key.position.set(3.2,6,-3.3);
    key.castShadow=true;
    key.shadow.mapSize.set(1024,1024);
    Object.assign(key.shadow.camera,{left:-3,right:3,top:3,bottom:-3});
    key.shadow.bias=-.0002;
    scene.add(key);
    const fill=new T.DirectionalLight(0x9beeff,2.41);
    fill.position.set(-2.2,3.8,2.7);scene.add(fill);
    const plane=new T.Mesh(new T.PlaneGeometry(16,16),new T.ShadowMaterial({opacity:.34}));
    plane.rotation.x=-Math.PI*.5;plane.receiveShadow=true;scene.add(plane);
    const cv=document.createElement('canvas'),out=cv.getContext('2d');
    cv.width=width*3;cv.height=height*4;
    camera.position.set(0,1.77,-6.331);camera.lookAt(0,1.235,0);
    const entries=[
      ['UKR','Сонячне','e4c358'],['POL','Залізничники','58bdff'],['DEU','Механіки','ffa547'],
      ['FRA','Пекарі','ee96c1'],['ESP','Музиканти','f66f4c'],['PRT','Рибалки','59e0ef'],
      ['ITA','Тратторія','7cdb91'],['TUR','Босфор','f68083'],['SWE','Довгий дім','81b5ff'],
      ['EGY','Експедиція','fcbf65'],['JPN','Садівники','ff96cb'],['CHN','Дім сувоїв','65dcc0'],
    ];
    const report=[],v=new T.Vector3(),round=x=>Math.round(x*10000)/10000;
    for(const [id,title,tint] of entries){
      const left=width*(report.length%3),top=height*Math.floor(report.length/3);
      const grad=out.createRadialGradient(left+width*.5,top+height*.56,5,left+width*.5,top+height*.56,width*.71);
      grad.addColorStop(0,'#'+tint+'7f');grad.addColorStop(1,'#'+tint+'03');
      out.fillStyle='#0c182b';out.fillRect(left,top,width,height);
      out.fillStyle=grad;out.fillRect(left,top,width,height);
      out.fillStyle='#'+tint;out.fillRect(left+20,26,6,26);
      out.font='800 29px Arial';out.fillStyle='#fff9ea';out.fillText(title,left+39,top+49);
      out.font='600 18px Arial';out.fillStyle='#'+tint;out.fillText(id,left+width-65,top+47);
      const roles=id==='ESP'?['musician-trumpet','musician-guitar','musician-drum']:['medic','granny','kid'];
      const row={id,actors:[]},rigs=[];
      for(let j=0;j<roles.length;j++){
        const rig=makeCivilian(roles[j],rng,id),skin=rig.skinned;
        rigs.push(rig);
        const actor={role:roles[j],tri:skin.geometry.index.count/3,bones:rig.skeleton.bones.length,calls:0};
        skin.onAfterRender=()=>actor.calls++;
        scene.add(rig.group);
        rig.group.rotation.y=[.28,-.189,id==='ESP'?-.532:2.763][j];
        rig.group.position.set([1.028,.002,-1.057][j],0,[.084,-.139,.046][j]);
        rig.anim.phase=.76*j;
        let lo=Infinity,hi=-Infinity;
        for(let i=0;i<20;i++){
          setAnim(rig,i<5?'idle':i<10?'walk':i<15?'run':'cheer');
          rig.anim.speed=i<10?3.4:5;
          updateRig(rig,.052);
          rig.group.updateMatrixWorld(true);
          rig.skeleton.update();
          let min=Infinity;
          for(let k=0;k<skin.geometry.attributes.position.count;k++){
            skin.getVertexPosition(k,v);v.applyMatrix4(skin.matrixWorld);
            min=Math.min(min,v.y);
          }
          if(!i)actor.standing=round(min);
          lo=Math.min(lo,min);hi=Math.max(hi,min);
        }
        actor.low=round(lo);actor.high=round(hi);
        setAnim(rig,j===2?'walk':'idle');rig.anim.speed=2;
        updateRig(rig,.18);row.actors.push(actor);
      }
      renderer.render(scene,camera);
      out.drawImage(renderer.domElement,left,top+58,width,height-61);
      for(const rig of rigs){scene.remove(rig.group);disposeObject(rig.group)}
      report.push(row);
    }
    disposeObject(scene);renderer.dispose();
    return {report,png:cv.toDataURL('image/png').split(',')[1]};
  });
  await writeFile(root+'/residents.png',Buffer.from(data.png,'base64'));
  await writeFile(root+'/residents.json',JSON.stringify(data.report,null,2)+'\n');
  for(const row of data.report){
    for(const role of row.actors){
      assert.equal(role.bones,7);
      assert.equal(role.calls,1);
      assert.ok(role.tri<13000 && Math.abs(role.standing)<.05 && role.low>-.066 && role.high<.28,row.id+' '+JSON.stringify(role));
    }
  }
  assert.deepEqual(errors,[]);
  console.log(data.report.length+' міст, 36 жителів, по одній сітці.');
}finally {await closeTest()}
