// Портрети та обертання реальних ігрових сіток без залежності від Blender.
// ZR_GPU=1 ZR_PORT=8741 node tools/character-lab/world_cast.mjs [--video]
import { mkdir, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { openBrowserTest } from '../../test/_browser.mjs';
const video = process.argv.includes('--video');
const root = 'shots/v810/art';
await mkdir(root,{recursive:true});
const {BASE,page,ctx,closeTest,errors} = await openBrowserTest({context:{serviceWorkers:'block'}});
let encoder;
try {
  await ctx.route('**/*',r=>new URL(r.request().url()).origin===BASE?r.continue():r.abort());
  await page.route('**/src/main.js',r=>r.fulfill({contentType:'application/javascript',body:''}));
  await page.goto(BASE+'/?test&fresh&lang=uk');
  let ended;
  if (video) {
    encoder=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','30','-i','-',
      '-vcodec','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',
      root+'/cast.mp4'],{stdio:['pipe','ignore','inherit']});
    ended=once(encoder,'exit');
  }
  await page.exposeFunction('saveShot',async (file,data)=>{
    const bytes=Buffer.from(data,'base64');
    if(file)await writeFile(root+'/'+file,bytes);
    else if(!encoder.stdin.write(bytes))await once(encoder.stdin,'drain');
  });
  await page.evaluate(async video=>{
    const T=await import('three');
    const {COUNTRY_ACTORS,prepareCast,prepareCountryActor,releaseCountryActor}=await import('/src/cast.js');
    const {COUNTRIES,CAMPAIGN_ORDER}=await import('/src/countries.js');
    const {makeBoss,setAnim,updateRig}=await import('/src/characters.js');
    const ids=CAMPAIGN_ORDER;
    await prepareCast();
    const colors=['ffcf52','65ccff','e8934b','9e82f1','f85958','3cccdf','ff9c4a','e85b74','79caff','fdcd61','ff89a3','53dfaf'];
    const W=video?1440:1800,H=video?810:675*ids.length/3, cell=W/3;
    const sheet=document.createElement('canvas'),out=sheet.getContext('2d');
    sheet.width=W; sheet.height=H;
    const canvas=document.createElement('canvas'), bg=canvas.getContext('2d');
    canvas.width=cell; canvas.height=video?H:675;
    const h=canvas.height;
    const render=new T.WebGLRenderer({antialias:true,alpha:true});
    render.setSize(cell,h);
    render.toneMapping=T.ACESFilmicToneMapping;
    render.toneMappingExposure=1.13;
    render.shadowMap.enabled=true;
    render.shadowMap.type=T.PCFSoftShadowMap;
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(video?31:28,cell/h,.1,65);
    camera.position.set(0,4.5,video?-17.1:-18.66);
    camera.lookAt(0,2.79,0);
    scene.add(new T.HemisphereLight(0xfff8ea,0x7584b6,1.53));
    const key=new T.DirectionalLight(0xffecd4,2.7);
    key.position.set(4.5,7.6,-6.8);key.castShadow=true;
    Object.assign(key.shadow.camera,{left:-5,right:5,bottom:-5,top:7,near:.5,far:24});
    key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.019;
    const edge=new T.DirectionalLight(0xc8eeff,4.7);edge.position.set(-4,7,5);
    const fill=new T.DirectionalLight(0xacc7ff,.88);fill.position.set(-5,2,-4);
    scene.add(key,edge,fill);
    const floor=new T.Mesh(new T.PlaneGeometry(80,80),new T.ShadowMaterial({opacity:.34}));
    floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
    const actors=[];
    for(const id of ids){
      const actor=await prepareCountryActor(id);
      const rig=makeBoss(COUNTRIES[id].boss.style,actor);
      if(rig.cast!==(id==='UKR'?'king':COUNTRY_ACTORS[id]))throw Error(id);
      setAnim(rig,'walk');rig.anim.speed=2;
      actors.push({rig,actor,id});
    }
    function background(i){
      const col='#'+colors[i];
      bg.fillStyle='#0a1325';bg.fillRect(0,0,cell,h);
      const cx=cell/2,cy=h*.425;
      const gradient=bg.createRadialGradient(cx,cy,20,cx,cy,cell*.72);
      gradient.addColorStop(0,col+'a9');gradient.addColorStop(.58,col+'35');gradient.addColorStop(1,col+'05');
      bg.fillStyle=gradient;bg.fillRect(0,0,cell,h);
      bg.save();
      bg.translate(cx,cy);
      for(const r of [.399,.42]){
        bg.beginPath();bg.arc(0,0,cell*r,0,2*Math.PI);
        bg.strokeStyle=col+'5b';bg.lineWidth=1.2;bg.stroke();
      }
      for(let j=0;j<72;j++){
        bg.rotate(Math.PI/36);
        bg.fillStyle=col+(j%6?'5d':'c5');
        bg.fillRect(cell*.425,0,cell*(j%6?.007:.022),j%6?1:2);
      }
      bg.restore();
      bg.save();bg.translate(cx,h*(video?.785:.803));bg.scale(1,.17);
      const shadow=bg.createRadialGradient(0,0,cell*.025,0,0,cell*.338);
      shadow.addColorStop(0,'#000414e0');shadow.addColorStop(1,'#00041400');
      bg.fillStyle=shadow;bg.fillRect(-cell,-cell,cell*2,cell*2);
      bg.restore();
      bg.textAlign='center';bg.fillStyle=col;bg.font='700 '+Math.round(cell*.031)+'px Arial';
      bg.fillText(COUNTRIES[ids[i]].name.toUpperCase().split('').join(' '),cx,h*.893);
      bg.font='900 '+Math.round(cell*.053)+'px Arial';bg.fillStyle='#fff5e0';
      bg.fillText(COUNTRIES[ids[i]].boss.name.replace('👑 ',''),cx,h*.957,cell*.93);
    }
    for(const side of video?[0]:[0,1]){
      const frames=video?150*ids.length/3:1;
      for(let f=0;f<frames;f++){
        const angle=video?Math.PI*2*(f%150)/150:side*Math.PI;
        const begin=video?Math.floor(f/150)*3:0;
        for(let i=begin;i<begin+(video?3:ids.length);i++){
          const {rig,id}=actors[i];
          background(i);
          edge.color.set('#'+colors[i]).lerp(new T.Color(0xf6faff),.41);
          scene.add(rig.group);
          rig.group.rotation.y=(i%3-1)*-.273+.083 + angle-.54*Math.sin(angle);
          rig.anim.phase=1.01+i*1.6+angle*4;
          updateRig(rig,0);
          render.render(scene,camera);
          bg.drawImage(render.domElement,0,0);
          scene.remove(rig.group);
          out.drawImage(canvas,(i%3)*cell,video?0:Math.floor(i/3)*h);
          if(!video)await window.saveShot(id+(side?'-back':'')+'.png',canvas.toDataURL().split(',')[1]);
        }
        if(video) await window.saveShot('',sheet.toDataURL('image/jpeg',.965).split(',')[1]);
      }
      if(!video)await window.saveShot(side?'cast-reverse.jpg':'cast.jpg',sheet.toDataURL('image/jpeg',.955).split(',')[1]);
    }
    for(const {rig,actor} of actors){rig.skeleton.dispose();releaseCountryActor(actor)}
    render.dispose();
  },video);
  if(errors.length)throw Error(errors.join('\n'));
  if(video){
    encoder.stdin.end();
    const [code]=await ended;
    if(code)throw Error('ffmpeg '+code);
  }
  console.log(root);
} finally {
  if(encoder && encoder.exitCode===null)encoder.kill();
  await closeTest();
}
