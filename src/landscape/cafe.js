// Центральний прохід від вулиці через терасу й кафе до заднього двору.
// Стіни другого поверху, вітрини й барна стійка не накладаються на нього.
import * as T from 'three';
import {PI,pair,roof,windowFrame} from './shapes.js';

const navy=0x20364d,shade=0x152941,roofBlue=0x3e5672,cornice=0x995839;
const wood=0x7d3c25,oak=0xb46a32,cream=0xffefcf,red=0xc03339,gold=0xf5b23a;
const wall=0xf3c894,berry=0xdd3772,leaves=0x369058;
const flat=[PI/2,0,0];

function cafeLetters(b){
  // Золоті літери на карнизі не потребують окремої текстури або шрифту.
  const strokes=[
    [[.74,.81],[.62,1],[.22,1],[.06,.792],[.06,.21],[.25,0],[.6,0],[.74,.18]],
    [[0,0],[.34,1],[.427,1],[.774,0],null,[.127,.329],[.677,.329]],
    [[0,0],[0,1],[.663,1],null,[.032,.529],[.551,.529]],
    [[.683,0],[0,0],[0,1],[.683,1],null,[.03,.533],[.572,.533],null,[.199,1.187],[.428,1.356]],
  ];
  for(const [index,list] of strokes.entries()){
    const at=q=>[index*.982+q[0]*.702-1.719,q[1]*.712+3.983,4.291];
    for(let i=1;i<list.length;i++){
      if(!list[i]||!list[i-1])continue;
      b.beam(at(list[i-1]),at(list[i]),.114,.078,cream);
    }
  }
}

function apartments(s){
  const {shell:b,detail:q,lamps:l}=s;
  b.block(0,5.449,0,11.02,3.555,7.045,wall);
  b.block(0,4.154,0,11.404,.326,7.396,navy);
  b.block(0,7.187,0,11.37,.185,7.35,cornice);
  b.block(0,7.344,0,11.793,.217,7.554,cream);
  b.block(0,7.487,0,11.86,.163,7.774,shade);
  roof(b,0,7.624,0,12.148,8.084,2.139,.649,roofBlue,navy);
  roof(b,0,9.738,0,8.145,5.424,.541,.221,navy,roofBlue);
  for(const d of pair){
    const x=3.884*d;
    b.block(x,9.388,-1.701,.728,2.416,1.001,0xb96849);
    q.block(x,10.608,-1.701,.946,.21,1.219,cream);
    for(const dir of pair)q.drum(x,10.898,-1.701+dir*.271,.161,.183,.42,oak,8);
  }
  for(const a of [0,PI,-PI/2,PI/2])s.at(0,0,0,a,()=>{
    const front=a===0||a===PI;
    const z=front?3.517:5.511;
    for(const x of front?[-4.13,-1.401,1.401,4.13]:[-2.116,0,2.116]){
      b.block(x,5.731,z+.034,1.408,2.282,.146,cream);
      windowFrame(q,l,x,5.781,z+.113,1.152,1.974,navy,0xffd57f);
      q.block(x,6.901,z+.19,1.624,.165,.391,cream);
      q.block(x,4.729,z+.289,1.691,.158,.729,cornice);
      for(const sign of pair){
        const edge=x+.616*sign;
        q.block(edge,5.044,z+.531,.052,.696,.062,navy);
        q.ring(x+sign*.299,5.133,z+.536,.193,.038,navy,0,8,4);
        q.oval(x+sign*.348,4.976,z+.348,.337,.153,.163,leaves,6);
        q.oval(x+sign*.464,5.124,z+.384,.149,.106,.094,berry,6);
      }
      q.block(x,5.379,z+.533,1.421,.061,.092,navy);
      if(!front||Math.abs(x)>3)continue;
      b.block(x,8.493,3.382,1.323,1.45,.827,cream);
      b.drum(x,9.151,3.326,.663,.718,.91,roofBlue,14,flat);
      q.arch(x,9.063,3.813,.655,.141,.227,cornice,11);
      q.arch(x,9.076,3.857,.532,.078,.147,cream,11);
      b.block(x,8.059,3.831,1.482,.142,.256,cream);
      windowFrame(q,l,x,8.639,3.929,.712,1.013,navy,0xffcb67,true);
    }
  });
}

function awning(s){
  const {shell:b,detail:q,lamps:l}=s;
  b.block(0,4.389,4.102,4.813,1.274,.244,navy);
  for(const y of [3.786,5.013])b.block(0,y,4.226,4.961,.067,.092,gold);
  for(const sign of pair){
    b.block(sign*2.389,4.39,4.216,.061,1.227,.079,gold);
    b.block(sign*.897,4.266,3.778,.144,.171,.638,wood);
    l.oval(sign*2.133,4.358,4.239,.091,.087,.043,gold);
  }
  cafeLetters(l);
  for(let i=-9;i<=9;i++){
    const tone=i%2?cream:red;
    const x=i*.611;
    b.block(x,3.563,4.518,.612,.107,2.342,tone,[.294,0,0]);
    b.block(x,3.026,5.637,.614,.395,.101,tone);
    q.oval(x,2.861,5.644,.31,.156,.064,tone);
  }
  for(const sign of pair){
    b.block(sign*5.237,1.797,5.547,.136,3.328,.156,navy);
    b.beam([sign*5.233,2.122,5.542],[sign*4.211,3.063,5.542],.092,.078,gold);
    b.beam([sign*5.233,2.122,5.542],[sign*5.233,3.197,4.492],.092,.078,navy);
    q.drum(sign*5.24,.441,5.541,.156,.227,.442,navy,8);
    l.oval(sign*1.976,3.072,4.184,.175,.213,.178,0xffbe61);
    for(const y of [2.841,3.314])q.drum(sign*1.976,y,4.184,.175,.231,.131,navy,8);
    s.glow(sign*1.976,3.012,4.184);
  }
}

function croissant(b,x,y,z,yaw) {
  b.at(x,y,z,yaw,()=>{
    b.oval(0,0,0,.241,.124,.147,0xd66d2b,8);
    b.oval(0,.019,.016,.143,.142,.159,0xffb644,8);
    for(const d of pair) {
      b.oval(d*.182,-.034,.063,.133,.122,.151,0xec9033,7,d*.582);
      b.oval(d*.262,-.079,.191,.084,.093,.164,0xf6a539,7,-d*.219);
    }
  });
}

function bistro(s,d){
  const {shell:b,detail:q}=s;
  b.drum(0,.347,0,.153,.483,.212,navy,10);
  b.drum(0,.73,0,.094,.1,.821,navy,9);
  b.drum(0,1.167,0,.831,.794,.192,cream,16);
  q.ring(0,1.151,0,.805,.045,gold,flat);
  q.drum(.22,1.282,-.246,.342,.301,.058,0xf4dbb4);
  croissant(q,.231,1.456,-.266,.58*d);
  q.drum(-.287,1.293,-.127,.213,.183,.071,navy,10);
  q.drum(-.287,1.436,-.127,.148,.115,.248,cream,10);
  q.ring(-.434,1.408,-.123,.082,.021,cream,0,9);
  q.drum(-.287,1.558,-.127,.116,.113,.016,wood,10);
  for(const k of pair)s.at(k*1.239,0,.009,-PI*k/2,()=>{
    b.drum(0,.764,0,.428,.431,.114,red,9);
    for(const side of pair) {
      q.beam([side*.244,.223,.304],[side*.211,.722,-.237],.092,.08,navy);
      q.beam([side*.244,.223,-.317],[side*.213,.722,.227],.091,.084,navy);
      q.block(.246*side,1.098,-.311,.073,.782,.083,navy);
    }
    b.block(0,1.409,-.317,.669,.294,.099,oak);
  });
}

function counter(s){
  const {shell:b,detail:q,lamps:l}=s;
  for(const x of [-3.197,3.197]){
    b.block(x,.74,-.599,1.161,1.008,4.042,wood);
    b.block(x,1.302,-.599,1.371,.17,4.185,cream);
    for(let j=0;j<4;j++){
      const z=1.006-j*1.033;
      q.block(x,1.461,z,1.011,.126,.896,navy);
      if(x<0){
        croissant(q,x-.166,1.682,z-.204,j*.19);
        croissant(q,x+.112,1.682,z+.137,j*.47);
      }else{
        q.drum(x,1.647,z,.398,.401,.284,j%2?cream:oak,12);
        q.drum(x,1.836,z,.383,.402,.132,j%2?berry:cream,12);
        for(let i=0;i<5;i++)q.oval(x+.269*Math.sin(i*1.26),1.934,z+.269*Math.cos(i*1.26),.072,.081,.071,red,6);
      }
      q.block(x-Math.sign(x)*.604,.782,z,.091,.754,.734,oak);
      q.block(x-Math.sign(x)*.657,.772,z,.022,.042,.604,gold);
    }
    b.block(Math.sign(x)*5.141,1.924,0,.389,3.43,6.78,wood);
    for(let i=0;i<3;i++){
      const y=1.153+i*.716;
      q.block(Math.sign(x)*4.886,y,0,.603,.092,5.64,oak);
      for(let j=-4;j<=4;j++){
        q.drum(Math.sign(x)*4.781,y+.233,j*.53,.153,.153,.43,[cream,berry,navy][(i+j+6)%3],6);
        q.drum(Math.sign(x)*4.781,y+.487,j*.53,.161,.162,.076,gold,6);
      }
    }
  }
  for(const z of [-2.143,1.041]){
    b.drum(0,3.411,z,.052,.048,.812,navy,7);
    b.drum(0,3.082,z,.236,.53,.27,red,10);
    l.oval(0,2.957,z,.276,.187,.273,0xffe7a0);
    s.glow(0,2.948,z);
  }
}

export function patisserie(w,{x,z}){
  const y=w.groundH(x,z),yaw=-PI/2;
  const site=w.art.site('cafe',{x,z},s=>{
    const {shell:b,detail:q}=s;
    s.footing(0,2.411,11.387,12.41,.201,oak);
    b.block(0,.176,2.409,11.311,.092,12.319,cream);
    for(let i=-6;i<=6;i++)for(let j=-7;j<=7;j++){
      if((j+i)%2===0)q.block(i*.79,.219,2.239+j*.79,.769,.027,.769,j<2?0xb7af9b:0xde9969);
    }
    for(const d of pair){
      b.block(d*5.36,2.058,0,.32,3.719,6.918,wall);
      b.block(d*3.423,2.058,-3.288,4.192,3.719,.388,cream);
      b.block(d*3.411,.581,3.28,4.177,.725,.386,navy);
      b.block(d*3.47,3.642,3.28,4.234,.756,.385,navy);
      b.block(d*3.41,1.022,3.339,4.22,.19,.503,oak);
      for(const post of [1.451,5.324]){
        b.block(d*post,2.016,3.338,.314,3.796,.462,navy);
        q.block(d*post,2.017,3.581,.141,3.532,.076,red);
        for(const y of [.391,.957,2.817,3.624])q.block(d*post,y,3.344,.413,.136,.56,gold);
      }
      for(const e of pair){
        const dz=3.271*e;
        q.block(d*3.438,2.082,dz,.146,2.425,.293,navy);
        q.block(d*3.438,2.677,dz,3.673,.129,.288,navy);
        if(e<0)windowFrame(q,s.lamps,d*3.437,2.123,-3.017,2.543,1.668,wood,0xffd989);
      }
      for(let j=0;j<5;j++)q.block(d*(1.968+.694*j),.633,3.485,.531,.382,.029,red);
      if(d<0)for(let j=0;j<4;j++){
        const w=-2.164-j*.787;
        q.oval(w,.932,3.813,.442,.165,.173,leaves,7);
        q.oval(w-.12,1.069,3.824,.149,.158,.085,j%2?berry:red,7);
      }
      if(d<0)b.block(-3.367,.764,3.648,3.326,.242,.566,wood);
      b.block(d*1.325,2.011,-3.287,.231,3.724,.593,navy);
      b.block(d*4.639,3.059,-3.217,1.366,1.404,.46,navy);
      q.block(d*4.57,2.951,-3.49,1.051,.912,.056,cream);
      b.block(d*4.143,.56,-3.36,2.331,.479,.568,wood);
      q.block(d*4.143,.829,-3.36,2.394,.077,.583,oak);
      for(let i=-2;i<=2;i++){
        q.oval(d*4.143+i*.392,.988,-3.438,.294,.243,.252,leaves,6);
        q.oval(d*4.143+i*.402,1.144,-3.604,.139,.111,.134,i%2?berry:red,6);
      }
      s.at(d*3.337,0,6.217,0,()=>bistro(s,d));
    }
    b.block(0,3.456,3.29,3.037,.793,.442,navy);
    b.block(0,3.478,-3.31,2.497,.839,.442,wood);
    for(let j=0;j<8;j++)b.block(-4.825+1.398*j,3.641,0,.141,.184,6.372,wood);
    counter(s);
    apartments(s);
    awning(s);
    s.proximity=82;
  },{yaw});
  const top=y+7.58;
  for(const d of pair){
    w._addWallColliders(x,z,yaw,d*5.36,-3.31,d*5.36,3.31,top);
    const rear=d<0;
    w._addWallColliders(x,z,yaw,-5.36,d*3.31,5.36,d*3.31,top,5.36,rear?2.937:3.202);
    for(let i=-2;i<=2;i++)w._addCollider(x+.599-i*.774,z+3.197*d,.705,y+1.907,.574);
    w._addCollider(x-6.217,z+3.337*d,.841,y+1.641,.659);
    for(const chair of pair)w._addCollider(x-6.217,z+3.337*d+chair*1.239,.414,y+1.518,.381);
    w._addCollider(x-5.548,z+5.237*d,.168,y+3.37,.144);
    w.lootSpots.push({x:x-6.578,z:z+d*3.597,y:y+1.336,type:'food',localDish:true});
  }
  w.entrances.push({x:x-3.31,z,c:0,s:1,depth:6.62,half:5.36,offset:0,top});
  w.floors.push({x:x-2.411,z,ry:yaw,w:11.386,d:12.41,top:y+.234},
    {x,z,ry:yaw,w:12.148,d:8.084,top:y+7.624,slope:2.139,cap:.649});
  w.art.interior(x,y+3.103,z);
  // Зберігаємо окремі інтерактивні частини старого кафе. Між відчиненими
  // стулками можна пройти до того, як хтось торкнеться вітрини.
  const mat=w.art.surface;
  const exposed=(type,px,py,pz,width,height,depth,color,rot=0)=>{
    const geo=new T.BoxGeometry(width,height,depth);
    const c=new T.Color(color);
    const colors=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)c.toArray(colors,i);
    geo.setAttribute('color',new T.BufferAttribute(colors,3));
    const mesh=new T.Mesh(geo,type==='glass'?w.art.warm:mat);
    mesh.position.set(px,py,pz);mesh.rotation.y=rot;
    site.group.add(mesh);
    w._addDestructible(mesh,type);
  };
  exposed('glass',-3.374,2.171,3.236,3.572,2.111,.079,0x6799ba);
  exposed('door',1.31,1.604,2.665,.129,2.729,1.338,oak,.102);
  site.group.updateMatrixWorld(true);
}
