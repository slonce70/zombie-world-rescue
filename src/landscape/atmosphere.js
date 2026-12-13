// Карта кольорів будівель. У кожної країни спільні матеріали для в’їзду,
// вулиць, сховку та другорядних деталей маршрутів.
import * as T from 'three';
import { RNG } from '../utils.js';

const styles = {
  // стіна, дах, брус, кант, акцент, вікно, шлях, трава, далекі пагорби, висота
  UKR:[0xffefd1,0x76513b,0x664029,0xffcf31,0x196caf,0xffc763,'#c59c6c',[0x519039,0x8db93a,0xc6d84b],0x62967c,.094],
  POL:[0xffdba9,0x465678,0x4a2d37,0xf5c181,0xbb2743,0xffbc69,'#b1bccb',[0x739bb9,0xb6dfdf,0xe4f6ff],0x657a9d,.169],
  TUR:[0xffe6c6,0x348782,0x57324b,0xffb747,0xd9474d,0xffb85a,'#cca581',[0x526132,0x8da34b,0xc2b762],0x9c7983,.135],
  DEU:[0xffdd9b,0x773745,0x512838,0xffb33e,0xb63032,0xffc762,'#b39a79',[0x99802e,0xbb9233,0xefbc43],0xa56451,.119],
  FRA:[0xffdfa9,0x41456c,0x513344,0xe6a953,0x6265af,0xffb575,'#cfbca0',[0x48664c,0x8882c3,0xc3a3f1],0x686b95,.105],
  ESP:[0xffdfa3,0xc9532f,0x773037,0xffbc2f,0xd01851,0xff9f55,'#e1ac6c',[0x8c803a,0xd2a047,0xe2c763],0xaf6959,.092],
  PRT:[0xfff1d8,0xd24d31,0x113c61,0xf5a644,0x087d9a,0xffcd6f,'#e4d7b6',[0x5da28b,0x9dae68,0xbed76f],0x287a95,.076],
  ITA:[0xf8d49b,0xa64331,0x753a32,0xe7a74f,0x327761,0xffc053,'#d7ad83',[0x667734,0x8caa43,0xc4c858],0x677d66,.127],
  SWE:[0x88473c,0x44597e,0x442d3d,0xf0af4f,0x1895a3,0xffb76b,'#b5c8de',[0x83a6bf,0xa4ceda,0xe2f2ff],0x526996,.218],
  EGY:[0xffce73,0x93532f,0x56332c,0xfcb543,0x0e8194,0x67e6ec,'#ecc480',[0xba6c34,0xed9b43,0xfeda8c],0xc87940,.13],
  JPN:[0xffffde,0x293d5d,0x442b3b,0xe9a33c,0xca2923,0xff9951,'#c7aea1',[0x31734a,0x638d54,0xffaccb],0x8b7caa,.162],
  CHN:[0xe6c79c,0x196357,0x7d2229,0xffb82d,0xcd2e27,0xff9950,'#bfaa89',[0x175e4b,0x45966d,0x8ab252],0x527f81,.193],
};
export function palette(id) {
  const [wall,roof,wood,trim,accent,window,path,grass,mist,peaks]=styles[id];
  return {wall,roof,wood,trim,accent,window,path,grass,mist,peaks};
}

function canvas(w,h,fill) {
  const cv=document.createElement('canvas');
  cv.width=w;cv.height=h;
  const c=cv.getContext('2d');
  if(fill){c.fillStyle=fill;c.fillRect(0,0,w,h)}
  return c;
}

function texture(ctx) {
  const map=new T.CanvasTexture(ctx.canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return map;
}

export function countryTexture(art,road) {
  const {id,style}=art;
  const rng=new RNG(road?1983:4391);
  const w=256, h=road?1024:256;
  const bg=canvas(w,h,road?style.path:'#fffdf8');
  const stone=road&&['DEU','ESP','PRT','TUR','ITA','FRA','CHN','JPN'].includes(id);
  if(stone){
    const step=id==='PRT'?16:id==='JPN'?64:32;
    const rise=id==='PRT'?16:32;
    for(let j=0;j<h/rise;++j){
      const offset=(j%2)*step/2;
      for(let x=-offset;x<w;x+=step){
        const y=j*rise;
        bg.fillStyle=rng.chance(.43)?'#fff6de25':'#6540341e';
        bg.fillRect(x+1.5,y+1.5,step-2,rise-2);
        // Португальська мозаїка з хвилястою смугою.
        if(id==='PRT'&&Math.abs(128-x-step*.5-29*Math.sin(y*Math.PI/128))<11){
          bg.fillStyle='#194865bf';bg.fillRect(x+1,y+1,step-2,rise-2);
        }
        bg.strokeStyle='#59433463';bg.lineWidth=1.8;
        bg.beginPath();bg.moveTo(x,y+rise-2);bg.lineTo(x,y+2);bg.lineTo(x+2,y);
        bg.lineTo(x+step-2,y);bg.stroke();
        bg.strokeStyle='#fff5cd76';bg.lineWidth=1.1;
        bg.beginPath();bg.moveTo(x+2,y+rise-3);bg.lineTo(x+2,y+2);bg.lineTo(x+step-2,y+2);bg.stroke();
      }
    }
  }
  if(road){
    const border=bg.createLinearGradient(0,0,w,0);
    for(const [k,value] of [[0,'#30223365'],[.11,'#3c2b2838'],[.17,'#91522700'],[.83,'#91522700'],[.89,'#3c2b2838'],[1,'#30223365']]){
      border.addColorStop(k,value);
    }
    bg.fillStyle=border;bg.fillRect(0,0,w,h);
    for(const x of [30,226]){
      bg.fillStyle=stone?'#ffe9bda0':'#f9ffff85';bg.fillRect(x-2,0,4,h);
      if(stone)for(let y=0;y<h;y+=32){
        bg.fillStyle='#39211744';bg.fillRect(x-29,y,x<128?27:29,2);
        bg.fillRect(x,y,29,2);
      }
    }
    if(!stone){
      for(const x of [80,171]){
        bg.strokeStyle=id==='SWE'?'#4773a538':'#96543339';
        bg.lineWidth=14;
        bg.beginPath();
        for(let i=0;i<=64;i++)bg.lineTo(x+3*Math.sin(i*Math.PI/16),i*16);
        bg.stroke();
      }
    }
  }
  for(let i=0;i<(road?1450:490);i++){
    const x=rng.range(0,w), y=rng.range(0,h), r=rng.range(.35,i%7?3:6.4);
    bg.fillStyle=rng.pick(road?['#512d1821','#6238272a','#fff3bd5c']:['#58784323','#59966534','#9664381c']);
    bg.beginPath();bg.moveTo(x-r,y);bg.lineTo(x,y-r*.61);bg.lineTo(x+r*.75,y-r*.37);
    bg.lineTo(x+r,y+r*.49);bg.lineTo(x-r*.35,y+r*.57);bg.fill();
  }
  const map=texture(bg);
  if(road)map.anisotropy=4;
  return map;
}

// Пейзаж за межами ігрової зони. У червоному каналі — ближній контур,
// у зеленому — дальній, у синьому — тонкий шар хмар. Колір надходить зі
// сцени, тому відтінок неба неперервний під час світанку й піщаної бурі.
function mountainMap({id,style}) {
  const w=2048,h=256;
  const ctx=canvas(w,h,'#000');
  const rng=new RNG(id.charCodeAt(1)*3767+id.charCodeAt(0));
  const stone=id==='CHN'||id==='SWE'||id==='JPN';
  const base=(a,i)=>{
    const peaks=style.peaks*(.71+.16*Math.cos(8*a+2*i)+.1*Math.sin(13*a)+.098*Math.sin(27*a+i)+.046*Math.sin(53*a));
    if(id==='CHN')return peaks*(.75+.39*Math.pow(Math.max(0,Math.sin(17*a-i)),.44));
    if(id==='PRT')return peaks*Math.min(1,Math.max(0,1.1+Math.sin(a)*1.6));
    if(id==='JPN'&&!i)return Math.max(peaks*.62,.244-.394*Math.abs(a+.345));
    return peaks;
  };
  ctx.globalCompositeOperation='lighter';
  for(let i=0;i<2;++i){
    ctx.fillStyle=i?'#f90000':'#00ec00';
    ctx.beginPath();ctx.moveTo(0,h);
    for(let x=0;x<=w;x++){
      const a=Math.PI*(2*x/w-1);
      const t=base(a,i)*(i?.578:1);
      const rough=stone?.006:.002;
      const y=h-(t+rough*Math.cos(177*a)+.07)*h/.63;
      ctx.lineTo(x,y);
      if(i && x%2===0 && id!=='EGY' && t>.025){
        ctx.lineTo(x+.5,y-rng.range(.3,id==='ITA'?6:3));
      }
    }
    ctx.lineTo(w,h);ctx.fill();
  }
  for(let i=0;i<46;i++){
    const x=rng.next()*w, y=rng.range(h*.16,h*.77);
    const r=rng.range(10,110);
    for(let j=0;j<5;j++){
      ctx.fillStyle='rgba(0,0,224,'+rng.range(.052,.15)+')';
      ctx.beginPath();ctx.ellipse(x+r*rng.range(-.62,.62),y+r*rng.range(-.045,.04),
        r*rng.range(.28,.65),r*rng.range(.022,.067),-.025,0,2*Math.PI);ctx.fill();
    }
  }
  const tex=new T.CanvasTexture(ctx.canvas);
  tex.wrapS=T.RepeatWrapping;
  return tex;
}

export function paintSky(material,art) {
  const uniforms=material.uniforms;
  uniforms.rangeMap={value:mountainMap(art)};
  uniforms.rangeTint={value:new T.Color(art.style.mist)};
  uniforms.late={value:0};
  uniforms.clock={value:0};
  art.sky=uniforms;
  const aurora=art.id==='SWE';
  material.fragmentShader=`
    uniform vec3 top,horizon,bottom,rangeTint;
    uniform sampler2D rangeMap;
    uniform float late,clock;
    varying vec3 vPos;
    void main(){
      vec3 dir=normalize(vPos);
      float y=dir.y;
      float u=.5+atan(dir.x,-dir.z)*.15915494;
      float h=(y+.07)/.63;
      vec3 mask=texture2D(rangeMap,vec2(u,clamp(h,.002,.998))).rgb;
      vec3 col=mix(horizon,top,pow(clamp(y*1.7,0.,1.),.78));
      col=mix(col,bottom,clamp(-y*3.,0.,1.));
      vec3 light=mix(vec3(1.,.865,.67),vec3(.21,.32,.61),late);
      col=mix(col,light,.68*mask.b);
      ${aurora?`
        float a=u*6.2831853;
        float curtain=.245+.055*sin(a*7.+clock*.091)+.04*cos(a*14.-clock*.063);
        float k=y-curtain;
        float stripes=.65+.23*sin(161.*a+sin(34.*a+clock*.12)*3.)+.12*cos(88.*a-clock*.23);
        float edge=smoothstep(-.026,.018,k)*(1.-smoothstep(.01,.29,k));
        vec3 hue=mix(vec3(.015,.87,.49),vec3(.226,.072,.63),smoothstep(.025,.187,k));
        col+=hue*stripes*edge*(.23+late*.63);
      `:''}
      vec3 hills=mix(rangeTint,vec3(.017,.036,.088),late);
      col=mix(col,mix(hills,horizon,.46),mask.g*.86);
      col=mix(col,mix(hills,horizon,.12),mask.r*.91);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`;
}
