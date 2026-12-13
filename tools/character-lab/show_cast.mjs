// Виробнича сцена з реальними сітками та анімаціями. З кореня проєкту
// ZR_GPU=1 ZR_PORT=8891 node tools/character-lab/show_cast.mjs [--team | --video]
import { mkdirSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { openBrowserTest } from '../../test/_browser.mjs';

const video = process.argv.includes('--video');
const team = video || process.argv.includes('--team');
const { BASE, page, errors, closeTest } = await openBrowserTest({ context: { serviceWorkers: 'block' } });
mkdirSync('shots/v800', { recursive: true });
let encoder;
try {
  await page.route('**/src/main.js', r => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.goto(`${BASE}/?test&fresh`);
  let encoded;
  if (video) {
    encoder = spawn('ffmpeg', ['-loglevel','error','-y','-f','image2pipe','-framerate','24','-i','-',
      '-vcodec','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',
      'shots/v800/cast-motion.mp4'], { stdio:['pipe','ignore','inherit'] });
    encoded = once(encoder, 'exit');
    await page.exposeFunction('pushFrame', async jpeg => {
      if (!encoder.stdin.write(Buffer.from(jpeg,'base64'))) await once(encoder.stdin, 'drain');
    });
  }
  const png = await page.evaluate(async ({video,team}) => {
    const T = await import('three');
    const { prepareCast } = await import('/src/cast.js');
    const { makeZombie, makeHero, updateRig, setAnim } = await import('/src/characters.js');
    const { RNG } = await import('/src/utils.js');
    await prepareCast();
    const rng = new RNG(723);
    const W = video ? 1280 : 1920, H = W*9/16;
    const renderer = new T.WebGLRenderer({antialias:true, alpha:true});
    renderer.setSize(W,H);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.07;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(27, W/H, .1, 60);
    camera.position.set(0, 1.68, team ? -8.24 : -6.21);
    camera.lookAt(0, team ? 1.41 : 1.08, 0);
    scene.add(new T.HemisphereLight(0xfffbef, 0x8298bf, 1.44));
    for (const [x,y,z,c,i] of [[4,6,-5,0xffe6bf,2.95],[-4,3,3,0x68d8ff,4.35],[2,1.2,3,0xff9930,2.27]]) {
      const sun = new T.DirectionalLight(c,i);
      sun.position.set(x,y,z);
      if (z < 0) {
        sun.castShadow = true;
        sun.shadow.mapSize.set(1024,1024);
        Object.assign(sun.shadow.camera, {left:-4,right:4,bottom:-3,top:4,near:1,far:16});
        sun.shadow.normalBias = .007;
        sun.shadow.bias = -.00012;
      }
      scene.add(sun);
    }
    const floor = new T.Mesh(new T.PlaneGeometry(20,18),new T.ShadowMaterial({opacity:.34}));
    floor.rotation.x = -Math.PI/2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Світловий горизонт та контури материків із того самого GeoJSON, що й глобус.
    const sky = document.createElement('canvas');
    sky.width = W; sky.height = H;
    const ctx = sky.getContext('2d');
    ctx.scale(W/1920, H/1080);
    const grad = ctx.createLinearGradient(0,0,0,1080);
    for (const [p,color] of [[0,'#06152c'],[.47,'#16416f'],[.706,'#537692'],[.78,'#435975'],[1,'#0b1930']]) grad.addColorStop(p,color);
    ctx.fillStyle = grad;
    ctx.fillRect(0,0,1920,1080);
    function glow(x,y,r,ratio,col) {
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(1,ratio);
      const gradient=ctx.createRadialGradient(0,0,0,0,0,r);
      gradient.addColorStop(0,col);
      gradient.addColorStop(1,col.slice(0,7)+'00');
      ctx.fillStyle=gradient;
      ctx.fillRect(-r,-r,2*r,2*r);
      ctx.restore();
    }
    glow(960,510,990,.78,'#559ce996');
    glow(1470,669,780,.64,'#29c9ef9c');
    glow(235,629,650,.74,'#3261ffa6');
    glow(945,683,612,.84,'#ffb65ad2');
    glow(940,690,870,.094,'#ffe2a288');
    glow(965,917,930,.118,'#88bded72');

    const data = await (await fetch('/assets/countries.geo.json')).json();
    function point(lon,lat) {
      const x=(lon-27)*Math.PI/180, y=lat*Math.PI/180, t=.81;
      const d=Math.sin(y)*Math.sin(t)+Math.cos(y)*Math.cos(t)*Math.cos(x);
      return [960+774*Math.cos(y)*Math.sin(x), 862-774*(Math.sin(y)*Math.cos(t)-Math.cos(y)*Math.sin(t)*Math.cos(x)),d];
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0,0,1920,696);
    ctx.clip();
    ctx.strokeStyle='#99deff2b';
    ctx.lineWidth=1.4;
    for (const feature of data.features) {
      const geo=feature.geometry;
      const polygons = geo.type === 'Polygon' ? [geo.coordinates] : geo.coordinates;
      for (const poly of polygons) {
        let start = true;
        ctx.beginPath();
        for (const [lon,lat] of poly[0]) {
          const [x,y,d]=point(lon,lat);
          if(d<0) start=true;
          else if(start) { ctx.moveTo(x,y); start=false; }
          else ctx.lineTo(x,y);
        }
        ctx.stroke();
      }
    }
    for (const [r,color,width] of [[774,'#9bdeff98',3],[789,'#70b3d861',1.5],[852,'#599ce356',1]]) {
      ctx.strokeStyle=color;
      ctx.lineWidth=width;
      ctx.beginPath();
      ctx.arc(960,862,r,0,Math.PI*2);
      ctx.stroke();
    }
    ctx.restore();
    for(let i=0;i<172;i++) {
      const x=rng.range(0,1920),y=rng.range(0,710);
      glow(x,y,rng.range(1,5),1,i%4?'#b4e8ffbc':'#ffce87d1');
    }
    const render = document.createElement('canvas');
    render.width=W; render.height=H;
    const surface=render.getContext('2d');
    const cast=[makeZombie('walker',rng),makeHero('classic'),makeZombie('runner',rng)];
    if(team) cast.push(makeZombie('tank',rng));
    cast.forEach((rig,i)=>{
      if (!rig.cast) throw new Error('Включилась резервна модель');
      rig.group.position.set((team ? [2.41,.94,-.52,-2.16] : [1.64,0,-1.68])[i],0,[.28,-.35,.24,.31][i]);
      setAnim(rig,i===0 || i===3?'walk':'run');
      rig.anim.speed=[2.6,7.3,7.1,2.4][i];
      scene.add(rig.group);
      const projected=rig.group.position.clone();
      camera.updateMatrixWorld();
      projected.project(camera);
      glow((1+projected.x)*960,(1-projected.y)*540,287,.16,'#020a1af7');
    });
    const frames = video ? 120 : 1;
    for(let frame=0; frame<frames; ++frame) {
      const angle=Math.PI*2*frame/frames;
      cast.forEach((rig,i)=>{
        rig.group.rotation.y=[.64,.58,-.78,-.46][i]+angle-.39*Math.sin(angle);
        rig.anim.phase=[.82,-.79,1.12,.47][i]+[5,10,11,4][i]*angle;
        updateRig(rig,0);
      });
      renderer.render(scene,camera);
      surface.drawImage(sky,0,0);
      surface.drawImage(renderer.domElement,0,0);
      if (video) await window.pushFrame(render.toDataURL('image/jpeg',.965).split(',')[1]);
    }
    renderer.dispose();
    return video ? null : render.toDataURL().split(',')[1];
  }, {video,team});
  if(errors.length) throw new Error(errors.join('\n'));
  if (video) {
    encoder.stdin.end();
    const [code] = await encoded;
    if (code) throw Error('ffmpeg '+code);
  } else {
    const image = Buffer.from(png,'base64');
    const name = team ? 'cast-team.png' : 'cast.png';
    writeFileSync('shots/v800/'+name,image);
    writeFileSync('docs/benchmarks/'+name,image);
  }
} finally {
  encoder?.stdin.end();
  await closeTest();
}
