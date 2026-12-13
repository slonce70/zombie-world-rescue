// Покрівля і профіль, на який можна приземлитися, будуються одними розмірами.
// Тонкі віконні рами, черепиця й поруччя вмикаються лише зблизька.
import {PI,TAU,pair,roof,gable,windowFrame} from './shapes.js';
import {lantern} from './towers.js';
import {longhouse,shield} from './north.js';

const cream=0xffecc9,stone=0xdba567, gold=0xffb636, iron=0x203149;
const wine=0x942432,red=0xe03829,oak=0x763729, teal=0x077a7b;
const snow=0xe3f6ff, blue=0x174e94, black=0x30253a;
const side=[0,0,PI/2],flat=[PI/2,0,0];

// Місцевий +Z спрямований на вхід. Якщо дах вальмовий, обидва
// розміри звужуються до плоского гребеня. На фронтонах важлива лише одна вісь.
function deck(s,x,y,z,w,d,rise=0,cap=null,ry=0) {
  const {world}=s.district;
  const {x:ox,y:oy,z:oz,yaw}=s.origin;
  const c=Math.cos(yaw),n=Math.sin(yaw);
  world.floors.push({
    x:ox+c*x+n*z,z:oz+c*z-n*x,ry:yaw+ry,w,d,top:oy+y,slope:rise,cap,building:s.key,
  });
}
function pitched(s,x,y,z,w,d,h,paint,edge,front,across=false){
  const turn=across?PI/2:0;
  s.at(x,y,z,turn,()=>gable(s.shell,0,0,0,w,d,h,paint,edge,front));
  deck(s,x,y+.095,z,w,d,h,null,turn);
}
function hipped(s,x,y,z,w,d,h,cap,paint,edge,lift=0){
  roof(s.shell,x,y,z,w,d,h,cap,paint,edge,lift);
  deck(s,x,y,z,w,d,h,cap);
}

function balcony(s,x,y,z,w,color=iron){
  const q=s.detail,n=Math.ceil(w/.232);
  q.block(x,y,z,w+.32,.165,1.08,cream);
  for(const height of [.253,.796])q.block(x,y+height,z+.459,w+.146,.072,.089,color);
  for(let j=0;j<=n;j++){
    const dx=x+(j/n-.5)*w;
    q.block(dx,y+.459,z+.459,.058,.677,.046,color);
    if(!(j%4))q.oval(dx,y+.856,z+.459,.08,.102,.08,gold,7);
  }
  for(const sign of pair){
    const dx=x+sign*w*.5;
    q.block(dx,y+.796,z,.071,.089,.982,color);
    q.beam([dx,y-.641,z-.427],[dx,y-.078,z+.306],.154,.173,stone);
  }
}

function stack(s,x,z,bottom,h){
  const q=s.detail;
  s.shell.block(x,bottom+h/2,z,.79,h,.789,0x964230);
  for(let j=0;j<4;j++)q.block(x,bottom+h-.214-j*.226,z,.824,.036,.822,0xb87048);
  for(const sign of pair){
    q.drum(x+sign*.199,bottom+h+.316,z,.139,.161,.575,0x964133,9);
    q.drum(x+sign*.199,bottom+h+.632,z,.173,.176,.108,0x622925,9);
  }
  s.shell.block(x,bottom+h,z,.976,.147,.978,cream);
}

// Фахверк майстерні та поперечні ліхтарі на промислових дахах.
function workshop(s,p) {
  const {shell:b,detail:q,lamps:l}=s;
  b.block(0,4.199,0,9.164,1.312,7.144,p.wall);
  for(const d of pair){
    b.block(0,4.821,d*3.569,9.262,.18,.24,p.wood);
    for(let i=-3;i<=3;i++){
      const x=1.293*i;
      b.block(x-.611,4.208,d*3.598,.129,1.121,.184,p.wood);
      q.beam([x-.57,3.669,3.712*d],[x+.539,4.712,3.712*d],.12,.138,p.wood);
      q.beam([x+.539,3.669,3.711*d],[x-.57,4.712,3.711*d],.12,.138,p.wood);
    }
    q.beam([d*4.44,2.966,3.652],[d*4.44,4.741,4.662],.169,.167,p.wood);
  }
  pitched(s,0,4.89,0,8.371,10.252,3.137,p.roof,p.wood,p.wall,true);
  for(const sign of pair){
    q.beam([0,8.066,4.044],[sign*4.959,4.942,4.044],.139,.218,p.trim);
    for(let i=1;i<=3;i++)b.block(sign*i*1.126,6.41-.34*i,3.769,.152,3-.694*i,.236,p.wood);
    b.beam([0,4.961,3.813],[sign*2.39,6.496,3.813],.194,.196,p.wood);
    b.block(sign*4.629,3.449,0,.323,.187,7.409,iron);
  }
  l.drum(0,6.257,3.927,.833,.833,.11,p.window,18,flat);
  b.ring(0,6.257,4,.912,.135,iron,0,18);
  for(let i=0;i<10;i++){
    const a=TAU*i/10;
    q.block(Math.sin(a),6.257+Math.cos(a),4.033,.264,.296,.147,iron,[0,0,-a]);
    q.block(Math.sin(a)*.719,6.257+Math.cos(a)*.719,4.06,.051,.165,.066,p.wood,[0,0,-a]);
  }
  q.beam([0,6.257,4.128],[.477,6.59,4.128],.077,.074,black);
  q.beam([0,6.257,4.129],[-.293,6.679,4.129],.111,.083,black);
  q.oval(0,6.257,4.166,.114,.122,.114,gold);
  stack(s,-3.22,-1.827,5.031,3.456);
  // Підвісна балка лебідки.
  for(let j=0;j<14;j++)q.block(-1.949+j*.30,3.388,4.063,.311,.327,.122,j%2?gold:iron);
}

function bakery(s,p) {
  const {shell:b,detail:q,lamps:l}=s;
  b.block(0,4.971,0,9.378,2.687,7.294,0xf5c389);
  b.block(0,6.355,0,9.776,.237,7.75,cream);
  b.block(0,6.623,0,9.638,.288,7.625,p.wood);
  for(const x of [-3.18,0,3.18]){
    windowFrame(b,l,x,5.152,3.705,1.28,1.567,p.wood,p.window,true);
    q.arch(x,5.847,3.976,.659,.139,.25,cream,11,.643);
    balcony(s,x,4.223,4.051,1.969);
    for(const dir of pair) {
      q.block(x+dir*.913,5.122,3.721,.402,1.574,.136,0x335778);
      for(let j=0;j<6;j++)q.block(x+dir*.916,4.594+.231*j,3.805,.368,.057,.074,0x6786a0);
    }
  }
  for(const d of pair){
    for(let k=0;k<7;k++)q.block(4.564*d,3.873+k*.371,3.627,k%2?.38:.593,.277,.287,cream);
    s.at(d*4.72,5.153,0,d*PI/2,()=>{for(const z of [-2,0,2])windowFrame(b,l,z,0,0,1.214,1.474,p.wood,p.window,true)});
  }
  hipped(s,0,6.723,0,10.023,8.116,2.256,.714,p.roof,iron);
  for(let k=-1;k<=1;k++){
    const x=k*2.846;
    b.block(x,7.604,3.471,1.388,1.649,1.039,cream);
    windowFrame(q,l,x,7.623,4.032,.918,.972,iron,p.window);
    s.at(x,8.311,3.611,PI/2,()=>gable(q,0,0,0,1.569,1.696,.642,p.roof,cream,stone));
  }
  stack(s,3.341,-1.674,6.863,2.941);
  for(let k=-11;k<=11;k++)q.block(k*.398,6.123,3.773,.143,.229,.241,cream);
  b.block(0,3.681,3.926,9.991,.294,.551,p.accent);
  b.block(0,3.477,3.889,9.792,.128,.488,p.trim);
}

function bandstand(s,p) {
  const {shell:b,detail:q,lamps:l}=s;
  b.block(0,4.063,0,9.12,.931,7.208,cream);
  b.block(0,4.566,0,9.533,.202,7.573,wine);
  pitched(s,0,4.68,0,10.33,8.448,1.485,p.roof,p.wood,cream);
  // Дві арки під різні дзвони, хвилястий край і прапорці на мотузках.
  b.block(0,5.699,3.291,4.348,2.597,1.211,cream);
  for(const d of pair){
    const x=d*.944;
    b.block(x,6.051,3.92,1.385,1.224,.134,black);
    b.arch(x,6.616,3.913,.691,.174,.307,[stone,cream,stone],9);
    q.drum(x,6.097,4.147,.221,.442,.751,gold,12);
    q.drum(x,5.696,4.147,.471,.492,.093,gold,12);
    q.drum(x,6.516,4.147,.062,.062,.419,iron,8);
    l.oval(x,5.596,4.145,.116,.176,.113,0xffcb43);
    b.block(d*1.899,6.149,4.027,.262,1.812,.263,wine);
    b.oval(d*1.793,7.179,3.386,.261,.321,.258,stone);
    for(let i=0;i<6;i++)b.block(d*(.42+.687*i),4.134,3.659,.327,.319,.136,i%2?0x127c74:wine,[0,0,PI/4]);
    for(let i=0;i<8;i++){
      const tx=2.21+i*.339,tip=tx+.339;
      const z=4.389,h=t=>5.813-1.656*(t-2.21)/2.712-.433*Math.sin(PI*(t-2.21)/2.712);
      q.beam([tx*d,h(tx),z],[tip*d,h(tip),z],.039,.044,iron);
      q.panel([[d*tx,h(tx)],[d*tip,h(tip)],[d*(tx+.169),h(tx+.169)-.391]],z,.039,
        [0xe42353,0x027873,0xf8a124,0x1481c1][i%4]);
    }
  }
  b.arch(0,6.851,3.494,1.132,.384,1.243,cream,11,.831);
  b.panel([[-1.402,6.937],[1.401,6.937],[0,7.924]],3.537,.859,cream);
  q.ring(0,7.365,4.123,.352,.059,wine);
  q.oval(0,7.365,4.115,.201,.193,.111,gold);
  b.block(0,5.122,3.931,4.616,.213,.553,wine);
  deck(s,0,7.078,3.29,4.319,1.245);
}

function netLoft(s,p) {
  const {shell:b,detail:q,lamps:l}=s;
  // Пара вузьких фронтонів з різьбленими вітровими дошками.
  b.block(0,4.001,0,9.025,.828,7.153,p.wall);
  for(const sign of pair) {
    const x=2.426*sign;
    pitched(s,x,4.395,0,8.513,4.927,2.116,sign<0?p.roof:0xdb5e38,p.wood,cream,true);
    for(const dir of pair){
      q.beam([x,6.549,4.29],[x+dir*2.489,4.391,4.29],.164,.162,blue);

      b.block(x+dir*1.817,4.033,3.697,.195,.839,.157,p.accent);
    }
    b.oval(x,6.631,0,.191,.357,.191,p.trim);
    b.block(x,4.416,3.913,4.864,.214,.42,p.accent);
    q.ring(x,5.319,3.923,.549,.107,p.wood);
    l.drum(x,5.319,3.848,.537,.537,.079,p.window,18,flat);
    for(const a of [0,PI/2])q.block(x,5.317,3.956,.081,1.078,.081,p.wood,[0,0,a]);
    for(let j=0;j<7;j++){
      q.block(x+(j-3)*.417,3.997,3.693,.277,.277,.114,j%2?blue:p.accent,[0,0,PI/4]);
      for(const d of pair)q.block(x+(j-3)*.417,3.997+d*.247,3.698,.069,.069,.128,blue);
    }
    for(let j=0;j<13;j++){
      const z=.653*j-3.917;
      for(const side of pair)q.beam([x,6.591,z],[x+side*2.439,4.478,z],.085,.102,0xf38344,6);
    }
  }
  const mastX=2.459;
  b.drum(mastX,7.182,.628,.064,.083,3.873,p.wood,8);
  b.panel([[mastX,8.797],[4.778,8.374],[mastX,7.855]],.632,.074,red);
  b.panel([[mastX,8.807],[mastX+.467,8.701],[mastX+.467,7.971],[mastX,7.855]],.679,.053,0x077764);
}

function cucina(s,p) {
  const {shell:b,detail:q,lamps:l}=s;
  // Тераса-лоджія з перголою ліворуч, камінь і кругла піч праворуч.
  b.block(0,3.76,0,9.484,.297,7.511,cream);
  deck(s,0,3.901,0,9.484,7.511);
  b.block(-1.459,5.057,-.854,5.198,2.428,4.84,0xeb8658);
  hipped(s,-1.453,6.211,-.848,6.11,5.677,1.276,.276,0xbd4629,0x823238);
  for(const d of pair){
    const x=-1.569+d*1.347;
    windowFrame(b,l,x,5.086,1.612,1.194,1.396,p.wood,p.window,true);
    for(const dir of pair)q.block(x+.789*dir,5.091,1.662,.284,1.522,.15,p.accent);
    q.block(-1.366,5.937,d*2.763,5.64,.173,.313,oak);
    b.block(-1.431+2.727*d,4.911,3.676,.15,2.081,.19,oak);
  }
  balcony(s,-1.426,3.968,3.284,5.311,p.wood);
  for(let i=-4;i<=4;i++){
    const x=-1.461+.687*i;
    q.block(x,6.048,2.784,.117,.157,3.509,oak);
    q.oval(x,6.122,3.633,.674,.244,.806,i%2?0x679436:0x326739,7);
    for(let j=0;j<3;j++)q.oval(x-.146*j,5.944-.139*j,4.179,.241,.193,.291,0x34813e,6);
    if(!(i%2))q.oval(x,5.649,4.113,.129,.232,.137,0x803675,8);
  }
  b.drum(2.932,4.581,1.044,1.419,1.54,1.444,0xd66a35,16);
  b.oval(2.933,5.193,1.044,1.486,1.114,1.485,p.roof,16);
  b.block(2.931,4.614,2.421,1.966,1.376,.299,0x96402c);
  b.arch(2.931,4.91,2.606,.783,.251,.396,[cream,stone],13,.919);
  b.block(2.932,4.644,2.596,1.443,.836,.215,black);
  l.oval(2.932,4.516,2.711,.613,.177,.061,0xff7726,9);
  stack(s,2.934,.982,5.893,1.427);
  deck(s,2.93,6.21,1.04,2.331,2.331);
}

function teaGarden(s,p){
  const {shell:b,detail:q,lamps:l}=s;
  // Підрізаний очеретяний дах з майже вертикальними торцями.
  hipped(s,0,3.664,0,11.419,9.941,3.941,.219,0xaa672b,0x572f2a,.169);
  b.block(0,7.636,0,3.17,.37,2.447,p.wood);
  gable(b,0,7.841,0,3.671,2.866,.587,0x565263,p.wood,cream);
  deck(s,0,7.974,0,3.671,2.866,.587);
  for(const sign of pair){
    const z=4.971*sign;
    for(let i=0;i<34;i++){
      const u=(i+.5)/17-1;
      q.block(u*5.68,3.567+.174*u**4,z,.324,.224+i%3*.037,.193,
        [0xe9a64a,0xd18c45,0xf1ba57][i%3]);
    }
    for(let k=0;k<8;k++){
      const t=k/8,c=.991-.773*t;
      q.block(0,3.711+t*3.939,z*c,11.419*c,.071,.104,k%2?0xa35e26:0xdf9942);
    }
    for(let j=0;j<7;j++){
      const x=-4.837+j*1.611;
      q.beam([x,3.815,z],[x*.21,7.709,sign*1.101],.052,.064,0x653727,5);
      q.block(x,3.452,z*.882,.134,.132,1.31,p.wood);
    }
    // Короткий норэн над прохідною частиною стулок.
    for(let i=0;i<2;i++){
      const x=(.391+i*.784)*sign;
      q.block(x,2.924,3.983,.747,.707,.041,0x134758);
      l.oval(x,2.91,4.027,.179,.172,.028,cream,8);
      q.block(x,2.636,4.011,.741,.058,.023,p.trim);
    }
    q.block(sign*4.095,3.219,3.743,.397,.22,.52,p.wood);
    q.beam([sign*4.152,2.807,3.603],[sign*4.104,3.452,4.601],.154,.139,p.wood);
  }
  q.drum(0,3.353,3.974,.081,.081,3.846,oak,10,side);
}

function archive(s,p,wide=false){
  const {shell:b,detail:q,lamps:l}=s;
  const w=wide?16:9,h=wide?5.076:3.665,d=wide?9:7;
  hipped(s,0,h,0,w+3.073,d+3.094,1.921,.471,p.roof,p.trim,.776);
  b.block(0,h+2.301,0,w*.565,1.806,d*.55,p.wood);
  hipped(s,0,h+3.119,0,w*.836,d*.864,1.947,.289,p.roof,p.trim,.591);
  b.block(0,h+5.183,0,w*.352,.277,.414,p.trim);
  for(const dir of pair){
    const z=dir*(d*.275+.026);
    for(let i=-1;i<=1;i++)windowFrame(q,l,w*.177*i,h+2.406,z,w*.119,.769,p.wood,0xff9637);
    for(let k=0;k<7;k++){
      const x=(k-3)*w*.143;
      q.block(x,h-.138,dir*(d/2+.534),.338,.213,.97,p.accent);
      q.block(x,h-.318,dir*(d/2+.376),.487,.161,.746,p.trim);
    }
    for(const i of [0,1]){
      const x=(i?w*.421:w/2+1.53)*dir,zz=i?d*.437:d/2+1.52;
      const y=i?h+3.697:h+.733;
      for(const depth of pair) {
        b.beam([x*.823,y-.449,zz*depth],[x,y,zz*depth],.176,.181,p.trim);
        b.beam([x,y,zz*depth],[x+dir*.357,y+.517,zz*depth],.177,.172,p.trim);
        q.oval(x+dir*.37,y+.52,zz*depth,.163,.147,.147,p.trim,6);
      }
    }
    const e=(w/2-.267)*dir;
    b.drum(e,h/2,d*.5+.207,.242,.277,h,p.accent,11);
    for(const y of [.391,h-.476])b.drum(e,y,d*.5+.206,.308,.32,.187,p.trim,11);
    lantern(s,e,h-.768,d/2+.912,.295,red);
  }
}

function oriel(s,p) {
  const {shell:b,detail:q,lamps:l}=s;
  // Винесені дерев’яні еркери над різьбленими консолями.
  b.block(0,4.88,0,8.94,2.711,7.169,cream);
  for(const sign of pair) {
    const x=2.832*sign;
    b.block(x,4.987,3.91,3.113,2.671,1.361,0xc84836);
    for(let k=-1;k<=1;k++){
      const u=x+.961*k;
      windowFrame(q,l,u,5.103,4.628,.769,1.493,p.wood,p.window,true);
      q.beam([u,2.918,3.559],[u,3.671,4.497],.113,.163,p.wood);
    }
    b.block(x,3.702,4.087,3.236,.274,1.533,p.wood);
    b.block(x,6.401,3.687,3.607,.192,2.701,p.roof);
    q.block(x,6.251,4.758,3.372,.123,.179,p.trim);
  }
  hipped(s,0,6.49,0,10.66,9.337,1.693,.313,p.roof,p.wood);
  b.drum(0,8.492,0,1.107,1.177,.641,stone,12);
  b.oval(0,8.899,0,1.266,.923,1.247,p.roof,16);
  b.drum(0,9.994,0,.026,.153,.939,p.trim,8);
}

function courtyard(s,p,large=false) {
  const {shell:b,detail:q}=s;
  const h=large?5.13:3.752, w=large?16:9, d=large?9:7;
  b.block(0,h,0,w+.57,.372,d+.512,cream);
  deck(s,0,h+.183,0,w+.57,d+.512);
  for(const sign of pair){
    b.block(0,h+.486,d*sign*.495,w+.253,.836,.338,p.wall);
    b.block(0,h+.88,d*sign*.495,w+.522,.197,.49,p.accent);
    b.block(w*sign*.492,h+.462,0,.38,.727,d,p.wall);
    const x=(w/2-1.071)*sign,z=sign*(large?1.339:1.829);
    const rise=large?3.671:sign>0?2.36:3.14;
    b.block(x,h+rise*.5,z,1.901,rise,2.159,p.wall);
    b.block(x,h+rise-.278,z,2.171,.338,2.369,p.trim);
    b.block(x,h+rise,z,2.416,.312,2.489,p.accent);
    deck(s,x,h+rise+.152,z,2.416,2.489);
    for(let k=-1;k<=1;k++)q.block(x+k*.431,h+rise-.918,z+1.086,.278,.647,.103,iron);
    q.drum(x,h+rise+.154,z,.717,.788,.138,p.trim,14);
    for(let j=0;j<8;j++){
      const tx=sign*(.41+j*(w-1.3)/14);
      q.block(tx,h+.463,d/2+.124,.262,.275,.123,j%2?red:teal,[0,0,PI/4]);
      q.block(tx,h-.353,d/2+.219,.227,.289,.339,oak);
    }
  }
  if(!large){
    b.drum(0,4.472,-.258,2.288,2.57,1.14,stone,16);
    b.oval(0,4.992,-.258,2.34,1.907,2.393,p.accent,18);
    b.drum(0,6.991,-.258,.051,.172,.783,p.trim,8);
  }
}

export function shelterRoof(s,p,extra) {
  const id=s.district.id;
  switch(id){
    case 'DEU':return workshop(s,p);
    case 'FRA':return bakery(s,p);
    case 'ESP':return bandstand(s,p);
    case 'PRT':return netLoft(s,p);
    case 'ITA':return cucina(s,p);
    case 'TUR':return oriel(s,p);
    case 'JPN':return teaGarden(s,p);
    case 'CHN':return archive(s,p);
    case 'EGY':return courtyard(s,p);
    case 'SWE':
      longhouse(s,extra);
      return deck(s,0,3.688,-extra*.5,8.701+extra,10.719,3.489,null,PI/2);
    case 'POL':
      pitched(s,0,3.739,0,8.613,10.669,3.64,snow,p.wood,p.wall,true);
      for(const sign of pair){
        const x=sign*2.027;
        s.shell.beam([x,3.808,3.884],[0,6.996,3.884],.221,.199,p.wood);
        s.detail.block(x*1.583,3.916,3.866,.795,.146,.119,p.wood);
      }
      windowFrame(s.detail,s.lamps,0,5.661,3.992,1.17,1.028,p.wood,p.window,true);
      return stack(s,-2.974,-1.47,5.227,2.698);
    case 'UKR':return deck(s,0,3.619,0,10,8,2.2);
  }
}

function railHall(s,p,snowy){
  // Три зубці з ліхтарями, балки й водовідведення вздовж північного фасаду.
  const {shell:b,detail:q,lamps:l}=s;
  for(let k=-1;k<=1;k++){
    const x=k*5.45;
    pitched(s,x,5.17,0,10.43,5.59,snowy?2.54:1.824,snowy?snow:0x49677b,iron,p.wall,true);
    const y=snowy?6.14:5.919;
    windowFrame(b,l,x,y,4.811,2.4,.708,iron,snowy?p.window:0x87d9ef);
    for(const dir of pair) {
      q.block(x+.753*dir,y,4.963,.067,.756,.064,iron);
      b.beam([x,y+(snowy?1.614:1.117),5.176],[x+2.807*dir,5.218,5.176],.177,.184,p.trim);
    }
    for(let i=0;i<8;i++)q.block(x-2.27+i*.651,4.811,4.602,.353,.257,.117,iron);
  }
  if(!snowy)for(const [x,z,height] of [[6.51,-3.47,6.51],[4.671,-3.47,5.24]]){
    b.drum(x,5+height/2,z,.419,.791,height,0x864432,12);
    for(let j=0;j<4;j++)b.drum(x,5+height-j*.48,z,.478+j*.026,.484+j*.026,.263,j%2?cream:red,12);
    for(let j=0;j<10;j++)q.block(x,6.542+j*.369,z+.622,.346,.044,.366,iron);
  }
}

function grainLoft(s,p) {
  const {shell:b,detail:q,lamps:l}=s;
  pitched(s,0,5.113,0,16.851,9.82,1.773,0x85422e,p.wood,cream);
  for(const dir of pair){
    const x=5.147*dir;
    b.drum(x,6.546,-1.366,1.847,1.879,3.737,0xb7bac3,18);
    for(let i=0;i<4;i++)q.drum(x,6.451+i*.62,-1.365,1.914,1.909,.089,iron,18);
    b.drum(x,9.031,-1.365,.402,2.164,1.342,0x256b9d,18);
    q.drum(x,9.652,-1.365,.46,.463,.36,0xf5c63a,14);
    for(let i=0;i<14;i++){
      const a=i*TAU/14;
      q.block(x+1.853*Math.sin(a),7.483,1.853*Math.cos(a)-1.366,.089,1.917,.088,0x657185,a);
    }
    b.block(x,.914,4.54,5.612,1.121,.181,0xa73920);
    for(let j=-5;j<=5;j++)q.block(x+j*.488,.906,4.653,.257,.263,.102,cream,[0,0,PI/4]);
    q.block(0,7.049+dir*.386,-1.533,7.146,.092,.146,p.wood);
  }
  for(let j=-4;j<=4;j++)q.block(j*.831,7.058,-1.517,.115,.761,.11,p.wood,[0,0,j%2?.881:-.881]);
  b.block(0,5.677,3.698,4.492,1.272,1.889,0xa33826);
  windowFrame(b,l,0,5.98,4.713,1.964,1.157,cream,p.window);
  s.at(0,6.515,3.61,PI/2,()=>gable(b,0,0,0,2.79,4.938,1.396,0x7d3120,cream,0xe68c47));
  deck(s,0,6.605,3.61,2.79,4.938,1.396,null,PI/2);
}

function cellar(s,p){
  const {shell:b,detail:q,lamps:l}=s;
  hipped(s,0,5.079,0,17.356,10.328,2.437,.427,0x3d4967,iron);
  // Кам’яна арка заходить на лицьову стіну, не перекриваючи дверей.
  for(const sign of pair){
    q.block(sign*2.664,1.987,4.794,.471,3.861,.589,stone);
    for(let j=0;j<8;j++)q.block(sign*2.689,.389+j*.461,4.853,.579,.396,.628,j%2?cream:0xe5bd85);
    for(let j=0;j<7;j++)b.block(sign*7.765,.442+.676*j,4.498,j%2?.531:.759,.617,.501,stone);
    const u=sign*5.296;
    for(let j=0;j<7;j++){
      const x=u+(j-3)*.797;
      q.oval(x,4.349+.255*Math.sin(1.184*x),4.921,.697,.283,.34,j%2?0x447b36:0x3a623c,7);
      if(!(j%2))q.oval(x+.209,4.1,4.994,.173,.282,.153,0x7e3066);
    }
    q.beam([sign*2.667,3.917,4.804],[sign*7.759,4.721,4.804],.115,.126,oak,7);
    s.at(u,5.399,2.859,0,()=>{
      b.block(0,.633,0,2.332,1.511,2.068,cream);
      windowFrame(q,l,0,.736,1.127,1.568,.888,p.wood,p.window);
      s.at(0,1.36,0,PI/2,()=>gable(b,0,0,0,2.562,2.828,.91,p.roof,p.wood,cream));
    });
  }
  b.arch(0,3.856,4.86,2.429,.451,.695,[0xe9b870,0xffddb5,0xeab980],17,.527);
}

function bazaar(s,p) {
  const {shell:b,detail:q,lamps:l}=s;
  b.block(0,5.262,0,16.778,.501,9.612,p.wood);
  deck(s,0,5.515,0,16.778,9.612);
  for(let i=-1;i<=1;i++) {
    const x=i*5.276,r=i?2.31:2.842,top=i?5.951:6.754;
    b.drum(x,top-.713,0,r,r+.088,1.45,0xfad19d,14);
    b.oval(x,top,0,r+.12,r,r+.12,p.roof,16);
    b.drum(x,top+r+.229,0,.031,.18,.82,gold,9);
    deck(s,x,top+.8*r,0,r*1.467,r*1.467);
    for(let k=0;k<12;k++){
      const a=k*TAU/12;
      q.beam([x+r*Math.sin(a),top,r*Math.cos(a)],[x+r*.72*Math.sin(a),top+.794*r,r*.72*Math.cos(a)],.143,.151,teal);
      q.beam([x+r*.72*Math.sin(a),top+.794*r,r*.72*Math.cos(a)],[x,top+r+.052,0],.123,.133,teal);
    }
    if(!i)for(let k=-2;k<=2;k++)windowFrame(q,l,x+k*.846,5.926,2.824,.499,.679,iron,p.window,true);
  }
  for(let i=-11;i<=11;i++)q.block(i*.699,4.909,4.731,.362,.358,.14,i%2?p.trim:teal,[0,0,PI/4]);
}

function loggia(s,p,spanish){
  const {shell:b,lamps:l,detail:q}=s;
  const e=spanish?0xb83125:0xe4c583;
  pitched(s,0,5.164,0,17.089,10.762,1.98,p.roof,p.wood,stone);
  if(!spanish) {
    // Фронтон акведука й портик.
    b.panel([[-7.844,5.163],[7.844,5.163],[0,7.687]],5.051,.419,cream);
    b.panel([[-6.426,5.479],[6.426,5.479],[0,7.382]],5.298,.128,0xbd5033);
    b.block(0,5.164,5.333,16.832,.429,.923,cream);
    for(const sign of pair){
      b.beam([0,7.844,5.347],[sign*8.331,5.179,5.347],.234,.514,e);
      for(let j=0;j<7;j++)q.block(sign*(.439+1.163*j),5.449,5.721,.379,.261,.337,e);
    }
  }else{
    // Навіс над возами й святкові прапорці від майстерні феєрверків.
    for(let i=-8;i<=8;i++){
      const x=i*.861,h=5.336-.854*Math.cos(x*.204);
      q.beam([x-.45,h+.069,5.279],[x+.451,h-.071,5.279],.047,.062,oak);
      q.panel([[x-.363,h+.02],[x+.363,h-.063],[x,h-.914]],5.329,.071,
        [0x03787c,0x2d59a4,0xe73947,0xffb03e][(i+8)%4]);
      l.oval(x,h+.014,5.401,.092,.089,.092,p.window,7);
    }
    for(const sign of pair){
      const x=sign*6.445;
      b.block(x,6.353,.977,2.144,2.197,2.963,cream);
      roof(b,x,7.442,.977,2.718,3.649,.84,.184,p.roof,p.wood);
      q.arch(x,6.627,2.49,.436,.148,.161,wine,9);
      l.block(x,6.629,2.449,.756,.881,.142,p.window);
    }
  }
  for(const x of [-7.664,-2.889,2.889,7.664]){
    b.drum(x,2.425,4.986,.272,.331,4.757,cream,11);
    for(const h of [.427,4.713]){
      b.drum(x,h,4.986,.431,.44,.28,e,9);
      b.block(x,h+.109,4.986,.977,.229,.96,cream);
    }
    if(!spanish)for(let j=-2;j<=2;j++)q.block(x+.263*Math.sin(.631*j),2.758,4.986+.263*Math.cos(.631*j),.076,3.47,.077,e);
  }
}

function boatShed(s,p) {
  const {shell:b,detail:q}=s;
  for(const sign of pair) {
    const x=sign*4.697;
    pitched(s,x,5.08,0,10.204,7.535,2.227,0xb4412b,p.wood,cream,true);
    q.ring(x,5.902,4.783,.505,.188,red);
    for(let i=0;i<4;i++){
      const a=i*PI/2;
      q.block(x+.525*Math.sin(a),5.902+.525*Math.cos(a),4.829,.242,.333,.363,cream,[0,0,-a]);
    }
    b.block(sign*5.214,.732,4.526,5.368,.986,.127,p.accent);
    for(let k=-5;k<=5;k++)q.block(sign*5.214+k*.447,.712,4.613,.249,.263,.093,cream,[0,0,PI/4]);
  }
  b.block(0,5.276,0,4,.63,9.561,p.wood);
  deck(s,0,5.609,0,4,9.561);
  b.drum(.031,6.853,4.367,.124,.147,4.714,oak,10);
  b.beam([.012,8.35,4.357],[.013,8.35,6.713],.184,.259,p.wood);
  b.beam([0,8.893,4.348],[0,8.349,6.664],.058,.061,iron,7);
  q.drum(0,7.646,6.559,.038,.038,1.399,iron,7);
  q.ring(0,6.636,6.559,.344,.072,p.trim);
  q.panel([[0,9.124],[2.671,8.559],[0,7.915]],4.369,.05,teal);
}

function lodge(s,p) {
  const {shell:b,detail:q}=s;
  pitched(s,0,5.041,0,17.386,10.387,2.64,snow,0x542a24,p.wall);
  for(const sign of pair){
    const x=sign*5.336;
    s.at(x,5.123,3.376,PI/2,()=>gable(b,0,0,0,4.584,5.349,2.451,snow,p.wood,p.wall));
    deck(s,x,5.218,3.376,4.584,5.349,2.451,null,PI/2);
    for(const dir of pair) {
      b.beam([x+dir*2.612,5.044,5.612],[x-dir*.643,8.338,5.612],.237,.289,p.wood);
      q.block(x+dir*1.164,5.496,5.301,.136,1.108,.116,0x592f28);
      q.beam([x+dir*2.356,3.87,4.466],[x+dir*2.356,5.18,5.47],.22,.224,p.wood);
    }
    for(let k=0;k<8;k++)q.drum(x+(k-3.5)*.597,4.91,5.71,.117,.012,.327+.404*Math.sin(k*1.23)**2,0xbcf4ff,6,[0,0,k*.018]);
    shield(q,x,5.922,5.539,.671,sign>0?red:teal);
  }
  b.drum(0,5.813,0,.864,1.219,3.41,stone,10);
  b.drum(0,7.833,0,1.119,1.134,.631,0x6a483d,10);
  b.drum(0,8.433,0,.181,1.422,.73,snow,10);
}

export function warehouseRoof(s,p) {
  switch(s.district.id){
    case 'UKR':return grainLoft(s,p);
    case 'POL':return railHall(s,p,true);
    case 'DEU':return railHall(s,p,false);
    case 'FRA':return cellar(s,p);
    case 'ESP':return loggia(s,p,true);
    case 'ITA':return loggia(s,p,false);
    case 'TUR':return bazaar(s,p);
    case 'PRT':return boatShed(s,p);
    case 'SWE':return lodge(s,p);
    case 'EGY':return courtyard(s,p,true);
    case 'CHN':return archive(s,p,true);
    case 'JPN':{
      hipped(s,0,5.169,0,18.251,11.418,2.926,.171,0x2a4663,0xeab048,.809);
      for(const sign of pair){
        const x=sign*5.466;
        s.shell.block(x,4.872,4.916,6.167,.271,.917,p.wood);
        for(let i=-3;i<=3;i++)s.detail.block(x+i*.863,4.417,5.049,.683,.823,.083,0x164264);
        for(let i=-2;i<=2;i++)s.detail.oval(x+i*.869,4.459,5.109,.141,.141,.044,cream,8);
      }
      roof(s.shell,0,4.373,5.67,6.341,3.384,1.667,.172,p.roof,p.trim,.499);
      deck(s,0,4.383,5.67,6.341,3.384,1.667,.172);
      break;
    }
  }
}

export function loft(s) {
  const {shell:b,detail:q,lamps:l}=s;
  for(const dir of pair){
    for(let i=0;i<12;i++){
      const x=dir*(.391+i*.384);
      q.beam([x,3.694,3.987],[x,5.894,0],.065,.104,i%2?0xa64a2c:0xc46b38,6);
      q.block(x,3.604,3.969,.316,.145,.228,0xde8e38);
    }
    b.beam([dir*1.783,3.601,4.253],[0,5.537,4.253],.186,.175,cream);
    q.beam([dir*1.642,3.543,4.184],[dir*1.642,5.73,0],.113,.124,oak);
  }
  b.panel([[-1.647,3.576],[1.647,3.576],[0,5.441]],4.054,.348,0xa43024);
  b.block(0,3.616,4.171,3.366,.197,.183,cream);
  l.drum(0,4.342,4.307,.347,.347,.123,gold,14,flat);
  for(let i=0;i<10;i++){
    const a=TAU*i/10;
    q.oval(.438*Math.sin(a),4.342+.438*Math.cos(a),4.354,.105,.17,.052,0xf6a51a,7,[0,0,-a]);
  }
  b.drum(0,4.346,4.399,.241,.241,.074,0x6e3019,13,flat);
  b.block(0,5.86,0,10.188,.146,.223,oak);
  b.block(0,6.119,-.42,1.982,.141,1.739,0x6b3228);
  for(const dx of pair)for(const dz of pair){
    b.block(dx*.738,6.717,-.42+.574*dz,.114,1.153,.125,cream);
  }
  b.drum(.011,6.637,-.42,.253,.472,.727,gold,13);
  roof(b,0,7.341,-.42,2.584,2.166,1.117,.089,0xaa4329,cream);
  deck(s,0,7.341,-.42,2.584,2.166,1.117,.089);
}
