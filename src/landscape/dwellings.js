// Оселі поза сюжетними спорудами. Висоту карниза, форму коника та
// напрямок схилів повертаємо фізиці з тієї самої функції, що малює дах.
import {pair,PI,gable,roof,windowFrame} from './shapes.js';

const cream=0xffefce, blue=0x1e6e9d, snow=0xeffbff;
const cherry=0xb82d39, grey=0x415363;
const axisZ=[PI/2,0,0],axisX=[0,0,PI/2];

// Висота, плоска частка чотирисхилого даху (null — двосхилий),
// гребінь уздовж вулиці або поперек. Метри не масштабуються з картою.
function silhouette(id,k,h) {
  switch(id){
    case 'UKR': return k===1?[1.635,null,false]:[k===2?2.16:1.829,.213,false];
    case 'POL': return [k===2?2.115:2.685,null,k!==2];
    case 'DEU': return [k===1?2.193:2.794,null,k!==1];
    case 'SWE': return [k===0?2.258:2.51,null,k===0];
    case 'FRA': return k===1?[1.925,null,false]:[2.26,.569,false];
    case 'ESP': return k===0?[0,1,false]:[1.382,k===2?.253:null,false];
    case 'PRT': return k===2?[1.477,.199,false]:[1.992,null,k===0];
    case 'ITA': return k===1?[0,1,false]:[1.477,.29,false];
    case 'TUR': return [k===2?2.291:1.467,k===2?.22:.334,false];
    case 'EGY': return [0,1,false];
    case 'JPN': return [k===2?1.813:1.54,k===1?null:.369,false];
    case 'CHN': return [k===1?2.286:1.886,k===2?null:.298,false];
    default:return [h*.55,null,false];
  }
}

function dormer(s,p,x,h,z,w,color) {
  const b=s.detail;
  b.block(x,h+.489,z-.375,w,1.08,.928,p.wall);
  windowFrame(b,s.lamps,x,h+.553,z+.152,w*.514,.636,p.wood,p.window);
  b.at(x,h+1.013,z-.392,PI/2,q=>gable(q,0,0,0,1.624,w+.252,.449,color,p.wood,p.wall));
}

function attic(s,w,base,rise,id,p) {
  const b=s.detail;
  const half=w*.426;
  for(const sign of pair){
    const y=base+.01;
    b.beam([sign*half,y,.013],[0,base+rise-.163,.013],.168,.135,p.wood);
    if(id==='SWE'||id==='POL'){
      b.beam([sign*half,y,.025],[-sign*.53,base+rise+.329,.025],.144,.164,p.wood);
      b.block(sign*.53,base+rise+.329,.093,.149,.143,.177,p.trim,[0,0,PI/4]);
    }
    if(id==='DEU')for(let i=1;i<=3;i++){
      const dx=half*i/4,dy=(rise-.194)*(1-i/4);
      b.block(sign*dx,base+dy*.5,0,.129,dy,.136,p.wood);
    }
    if(id==='PRT')for(let i=1;i<=5;i++){
      const dx=i*half/6;
      b.block(sign*dx,base+.113,.132,.179,.183,.068,i%2?blue:p.trim,[0,0,PI/4]);
    }
  }
  b.block(0,base+.047,.028,w-.448,.163,.233,p.wood);
  if(id==='DEU'||id==='POL'||id==='SWE'){
    b.block(0,base+rise*.735,0,.162,rise*.469,.139,p.wood);
    windowFrame(b,s.lamps,0,base+rise*.396,.097,.87,.79,p.wood,p.window);
  }else{
    b.drum(0,base+rise*.429,.126,.372,.372,.125,p.wood,12,axisZ);
    s.lamps.drum(0,base+rise*.429,.197,.282,.282,.048,p.window,12,axisZ);
    for(let i=0;i<2;i++)b.block(0,base+rise*.429,.23,.053,.641,.083,p.wood,[0,0,i*PI/2]);
  }
}

function parapet(s,w,d,base,id,p,k){
  const o=s.shell,b=s.detail;
  o.block(0,base-.009,0,w,.193,d,cream);
  for(const sign of pair){
    o.block(0,base+.303,sign*(d/2-.22),w,.603,.248,p.wall);
    o.block(sign*(w/2-.206),base+.29,0,.258,.598,d,p.wall);
    o.block(0,base+.621,sign*(d/2-.22),w+.035,.111,.314,p.roof);
    o.block(sign*(w/2-.206),base+.621,0,.314,.111,d,p.roof);
    for(let i=-4;i<=4;i++)b.block(w*i/10,base-.159,sign*(d/2-.115),.161,.182,.523,p.wood);
  }
  if(id==='EGY'){
    // Вітровловлювач різної висоти та ткана тінь над дахом.
    const x=-w*.31,z=d*.294,y=base+1.412+k*.186;
    o.block(x,(base+y)/2,z,1.211,y-base,1.15,0xe3aa64);
    o.block(x,y-.371,z-.588,.947,.498,.063,p.wood);
    for(let j=0;j<4;j++)b.block(x,y-.552+j*.122,z-.651,.977,.049,.103,cream,[.334,0,0]);
    o.block(x,y+.048,z,1.424,.154,1.417,p.accent,[.146,0,0]);
    for(const i of pair)o.block(w*.33,base+.615,i*d*.251,.119,1.371,.144,p.wood);
    for(let i=-3;i<=3;i++)b.block(w*.32,base+1.195,i*d*.089,1.503,.049,d*.091,i%2?p.trim:cream,[0,0,.19]);
  }else{
    for(const i of pair)for(const j of pair)o.block(i*w*.338,base+.859,j*d*.343,.127,1.612,.126,p.wood);
    for(const j of pair)b.block(0,base+1.738,j*d*.343,w*.771,.148,.176,p.wood);
    for(let i=-6;i<=6;i++){
      b.block(w*.057*i,base+1.801,0,.137,.11,d*.786,p.wood);
      if(i<-2||i>2)b.block(w*.057*i,base+1.882,0,.401,.071,d*.741,i%2?p.accent:cream);
    }
    for(const t of pair)for(let i=0;i<6;i++)b.oval(t*(w*.294+i*.138),base+1.742-(i%3)*.125,-d*.348,.316,.231,.265,
      i%2?0x477f35:0x7d9c33,5);
  }
}

function chimney(s,x,h,z,color) {
  const b=s.detail;
  s.shell.block(x,h-.313,z,.612,1.41,.626,color);
  for(const k of pair){
    b.block(x,h+.321,z,.721,.158,.772,cream);
    b.drum(x+.157*k,h+.587,z,.119,.133,.384,color,7);
    b.drum(x+.157*k,h+.775,z,.159,.159,.082,grey,7);
  }
}

export function dwellingRoof(s,w,d,h,base,k,paint) {
  const {id,style:p}=s.district;
  const [rise,cap,turn]=silhouette(id,k,h);
  const east=id==='JPN'||id==='CHN';
  const winter=id==='POL'||id==='SWE';
  const reed=id==='UKR'&&cap!==null;
  const color=reed?0xca8739:winter?snow:k===1&&id!=='FRA'?paint:p.roof;
  const wide=east?1.35:.7;
  const width=(turn?d:w)+wide,depth=(turn?w:d)+wide;
  const b=s.detail,o=s.shell;
  const edge=east?p.trim:reed?0x855228:p.wood;
  const angle=turn?PI/2:0;
  if(!rise)parapet(s,width,depth,base,id,p,k);
  else if(cap!==null){
    const lift=east?.355:0;
    roof(o,0,base,0,width,depth,rise,cap,color,edge,lift);
    for(const i of pair)for(const j of pair){
      if(east) {
        const a=[width*.426*i,base+.148,depth*.426*j];
        const e=[width*.537*i,base+.582,depth*.537*j];
        b.beam(a,e,.151,.173,p.roof);
        b.oval(...e,.129,.135,.132,p.trim,6);
      }
    }
    for(const side of pair){
      const span=reed?26:15;
      for(let j=1;j<span;j++){
        const f=j/span-.5;
        const high=[width*f*cap,base+rise+.016,side*depth*.5*cap];
        const low=[width*f,base+lift*(2*f)**4,side*depth*.5];
        b.beam(low,high,reed?.074:.061,.101,reed?(j%3?0xe3ac4d:0xc07b35):color);
        if(reed)b.block(low[0],base-.129-(j%2)*.061,low[2],.281,.248,.199,j%3?0xe3aa42:0xc78134);
      }
      if(id==='FRA'){
        o.block(0,base+rise+.049,side*depth*cap*.49,width*cap+.225,.101,.161,0x597294);
        s.at(0,0,side*(depth/2-.489),side<0?PI:0,()=>{
          for(const j of pair)dormer(s,p,j*width*.189,base+.365,0,1.129,p.roof);
        });
      }
      if(east){
        o.block(0,base-.198,side*(depth*.5-.435),width-.886,.337,.289,p.wood);
        for(let i=-3;i<=3;i++)b.block(i*width*.114,base-.241,side*(depth*.5-.388),.178,.188,.633,p.accent);
      }
    }
    if(east||reed)o.drum(0,base+rise+.103,0,.112,.112,width*cap+.494,edge,8,axisX);
    if(!east&&id!=='TUR')chimney(s,-width*.273,base+rise+.374,depth*.089,reed?cream:0x9e4735);
  }else{
    s.at(0,0,0,angle,()=>{
      gable(o,0,base,0,width,depth,rise,color,edge,p.wall);
      for(const sign of pair){
        const z=sign*depth*.5;
        if(!winter)for(let j=-6;j<=6;j++){
          const x=j*width/14;
          b.beam([x,base+.089,z],[x,base+rise+.111,0],.066,.084,color,5);
        }
        for(const i of pair){
          b.beam([i*(width*.5-.046),base-.054,z],[i*(width*.5-.046),base+rise+.068,0],.144,.208,edge);
          if(east){
            b.beam([i*width*.324,base,z],[i*width*.546,base+.459,z],.158,.187,p.trim);
            b.oval(i*width*.548,base+.466,z,.123,.119,.126,p.trim,6);
          }
        }
        if(winter)for(let j=-5;j<=5;j++){
          const len=.238+.091*(Math.abs(j+1)%3);
          b.drum(j*width/12,base-len/2,z,.085,.014,len,0xc3ebff,5);
        }
        s.at(sign*(width/2-.357),0,0,sign*PI/2,()=>attic(s,depth,base,rise,id,p));
      }
      if(!east)chimney(s,width*.305,base+rise+.146,depth*.173,winter?0x9c4844:0xad5946);
      if(!turn&&id==='FRA')dormer(s,p,.159,base+.2,-depth/2+.349,1.349,p.roof);
    });
  }
  return {x:s.origin.x,z:s.origin.z,ry:s.origin.yaw+angle,w:width,d:depth,
    top:s.origin.y+base+(cap!==null && rise ? .038 : .098),slope:rise,cap,building:s.key};
}

function panels(b,x,width,h,p,c) {
  // Декоративні стійки з'єднуються з рамою, не перетинаючи скло.
  const span=width*.5;
  for(const k of pair){
    const u=x+k*span;
    b.block(u,h/2+.382,.021,.114,h,.169,c);
    const rise=Math.min(.612,h*.2);
    b.beam([u,.502,.087],[x,.502+rise,.087],.106,.108,c);
    b.beam([u,h+.286,.087],[x,h+.286-rise,.087],.113,.116,p.wood);
  }
  b.block(x,h*.353+.016,.041,width,.143,.121,c);
}

function detailDoor(s,p,x,open,id) {
  const b=s.detail;
  const east=id==='CHN'||id==='JPN';
  // Двері відчинені назовні до лівого одвірка. Шлях від сходинки вільний.
  b.at(x-(open?.753:0),1.459,open?.676:.094,open?-1.634:0,q=>{
    const tint=east||id==='POL'?p.accent:id==='PRT'||id==='UKR'?blue:p.wood;
    q.block(0,0,0,1.077,2.073,.115,tint);
    for(let i=-2;i<=2;i++)q.block(i*.203,0,.063,.017,1.953,.038,p.wood);
    for(const k of pair) {
      q.block(0,k*.796,.079,1.126,.165,.078,p.wood);
      q.block(0,k*.796,-.076,1.021,.151,.078,p.wood);
    }
    q.oval(.387,-.063,.133,.079,.081,.087,p.trim,6);
    q.oval(.387,-.063,-.133,.079,.081,.087,p.trim,6);
    if(!open){
      q.block(0,.394,.095,.479,.341,.072,cream);
      q.block(0,.394,.144,.365,.261,.053,grey);
      q.block(0,.394,.19,.045,.243,.058,cream);
    }
  });
  const top=2.997;
  if(['DEU','POL','SWE','UKR'].includes(id)){
    b.at(x,top,.355,PI/2,q=>gable(q,0,0,0,1.08,2.34,.523,id==='UKR'?0xaa6c31:p.roof,p.wood,p.wall));
    b.block(x,top+.128,.896,.093,.373,.097,p.accent);
  }else if(id==='ESP'||id==='ITA'||id==='FRA'){
    for(let j=-3;j<=3;j++) {
      const col=j%2?cream:p.accent;
      b.block(x+j*.321,top,.29,.327,.105,.993,col,[.311,0,0]);
      b.block(x+j*.321,top-.24,.746,.327,.213,.082,col);
      b.drum(x+j*.321,top-.335,.741,.156,.156,.095,col,8,axisZ);
    }
  }else b.block(x,top,.321,2.326,.154,1.053,p.accent,[.146,0,0]);
  for(const k of pair)b.beam([x+k*.881,top-.636,.024],[x+k*.881,top-.109,.61],.104,.136,p.wood);
}

function paintedTiles(b,p,w,id) {
  const n=Math.floor(w/.342);
  b.block(0,.795,-.006,w,.668,.086,p.accent);
  for(let i=0;i<n;++i){
    const x=(i+.5)*w/n-w*.5;
    const c=id==='UKR'?cherry:id==='PRT'?blue:p.wood;
    b.block(x,.794,.044,w/n-.018,.399,.034,cream);
    b.block(x,.794,.072,.178,.178,.032,i%2?c:p.accent,[0,0,PI/4]);
    if(i%2)b.block(x,.796,.101,.072,.072,.025,p.trim);
  }
}

function bay(s,x,y,id,p) {
  const b=s.detail;
  for(const k of pair)b.beam([x+k*.831,y-.774,.046],[x+k*.831,y-.189,.637],.135,.121,p.wood);
  b.block(x,y-.144,.336,2.863,.17,.881,p.wood);
  b.block(x,y+.385,.281,2.62,1.038,.776,p.wall);
  for(const j of [-1,0,1]){
    windowFrame(b,s.lamps,x+j*.828,y+.446,.714,.572,.708,p.wood,p.window,id==='TUR');
    for(let k=-1;k<=1;k++)b.block(x+j*.828+k*.136,y+.427,.869,.028,.684,.021,p.wood);
  }
  b.block(x,y+1.106,.371,2.938,.127,1.137,p.roof,[.122,0,0]);
}

function vines(b,p,w,h,id) {
  const green=[0x4c8631,0x6da63c,0x295a34];
  const vine=id==='ITA'||id==='ESP';
  for(let j=0;j<14;j++){
    const a=1-j/13;
    const x=w*(.455-.407*a*a),y=h-.377+(vine?.085:.219)*Math.cos(.66*j)-1.373*(1-a)**5;
    b.oval(x,y,.147,.235+.106*a,.285,.255,green[j%3],6);
    if(j%2)b.oval(x,y-.095,.382,.116,.107,.116,vine&&id==='ITA'?0x86538f:p.accent,6);
  }
}

function lattice(s,p,x,y,id) {
  const b=s.detail;
  const tall=id==='JPN';
  b.block(x,y,.144,1.935,tall?1.921:1.662,.185,p.wood);
  s.lamps.block(x,y,.266,1.654,tall?1.718:1.435,.095,p.window);
  for(let j=-2;j<=2;j++){
    b.block(x+j*.298,y,.33,.051,tall?1.775:1.464,.071,p.wood);
    if(Math.abs(j)<2||tall)b.block(x,y+.339*j,.324,1.709,.055,.063,p.wood);
  }
  if(!tall)for(const side of pair) b.block(x+side*.697,y,.343,.538,.534,.092,p.accent,[0,0,PI/4]);
  b.block(x,y-(tall?.947:.806),.268,2.077,.106,.54,p.wood);
}

// Силует входу, плетіння, плитка та орнаменти змінюються за місцем.
// Центральний прохід має ту саму ширину, що й проріз у стіні.
export function dwellingFront(s,w,h,base,open,variant) {
  const b=s.detail,p=s.district.style,id=s.district.id;
  const x=open?-.9:0;
  detailDoor(s,p,x,open,id);
  const eastern=id==='JPN'||id==='CHN';
  const offset=open?1.416:1.689;
  const y=1.894+(h-3)*.199;
  for(const k of open?[1]:pair){
    const u=k*offset;
    if(eastern)lattice(s,p,u,y,id);
    else{
      const arch=['PRT','ITA','EGY','ESP','TUR'].includes(id);
      windowFrame(b,s.lamps,u,y,.077,1.017,1.123,p.wood,p.window,arch);
      const boards=id==='UKR'||id==='FRA'||id==='POL'||id==='DEU';
      if(boards)for(const side of pair) {
        const col=id==='POL'?cherry:id==='UKR'?blue:variant===1?p.wood:p.accent;
        b.block(u+side*.786,y,.115,.319,1.359,.16,col);
        for(let i=-2;i<=2;i++)b.block(u+side*.786,y+i*.226,.209,.312,.063,.071,p.wood);
      }
      if(id==='TUR'||id==='PRT'||id==='ITA'||id==='ESP') {
        b.block(u,y-.618,.32,1.401,.136,.647,p.wood);
        for(let i=-3;i<=3;i++)b.block(u+i*.199,y-.336,.642,.041,.568,.047,grey);
        b.block(u,y-.091,.636,1.41,.06,.098,p.wood);
        for(const side of pair)b.block(u+side*.685,y-.091,.334,.059,.074,.695,p.wood);
      }
    }
  }
  if(id==='UKR'||id==='PRT'||id==='EGY'){
    for(const k of pair){
      const width=k<0?w*.5+x-.853:w*.5-x-.853;
      if(width>.352)b.at(k*(w-width)*.5,0,0,0,()=>paintedTiles(b,p,width,id));
    }
    if(id==='UKR'){
      for(const k of pair)b.block(x+k*.866,1.562,.118,.098,2.261,.062,blue);
      b.block(0,base-.162,.003,w,.113,.156,cream);
      for(let i=-5;i<=5;i++)b.block(i*w*.088,base-.21,.137,.199,.135,.071,i%2?blue:cream,[0,0,PI/4]);
    }
    if(id==='PRT') {
      b.block(0,base-.216,.137,w,.184,.259,p.wood);
      for(let j=0;j<20;j++)b.drum((j-9.5)*w/20,base-.093,.246,.112,.112,.49,0xe5753e,6,axisZ);
    }
    if(id==='EGY'){
      for(const j of pair){
        const x1=j*(w/2-.155);
        b.block(x1,1.758,.174,.412,2.669,.35,0xd39856);
        b.block(x1,2.873,.164,.522,.223,.43,p.accent);
        b.block(x1,.895,.164,.544,.744,.423,p.wood);
      }
      for(let i=-2;i<=2;++i)b.block(x+i*.269,2.563,.23,.162,.13,.166,p.trim,[0,0,PI/4]);
    }
  }
  if(id==='DEU'||id==='POL'||id==='SWE'){
    b.block(0,base-.116,.046,w,.189,.166,p.wood);
    for(const k of pair){
      const q=offset*k;
      if(open&&k<0)continue;
      panels(b,q,Math.min(w-2*offset-.132,1.973),h,p,id==='SWE'?cream:p.wood);
    }
    if(id==='SWE'||id==='POL'){
      for(const k of pair) {
        const length=k<0?w*.5+x-.805:w*.5-x-.805;
        if(length<.21)continue;
        const center=k*(w-length)*.5;
        for(let i=0;i<8;i++)b.block(center,.657+i*.351,.01,length,.08,.096,p.wood);
      }
      for(const k of pair)b.block((w*.5-.062)*k,h*.5+.424,.074,.194,h,.148,id==='SWE'?cream:cherry);
      if(id==='POL'&&h>3.5)b.block(0,h-.349,.073,w,.284,.347,p.accent);
    }
    if(id==='DEU'&&h>3.59){
      for(let j=0;j<6;j++){
        const u=(j-2.5)*w/6;
        b.block(u,base-.657,.046,w/6-.044,.713,.081,p.wall);
        b.block(u,base-.657,.095,.102,1.184,.114,p.wood,[0,0,j%2?.799:-.799]);
      }
      b.block(0,base-1.144,.079,w,.132,.162,p.wood);
    }
  }
  if(eastern) {
    b.block(0,base-.111,.063,w,.244,.268,p.wood);
    for(const k of pair)b.block(x+k*.911,1.673,.129,.135,2.512,.236,p.accent);
    b.block(x,2.768,.329,1.692,.319,.144,p.wood);
    for(let i=-1;i<=1;i++)b.block(x+.359*i,2.767,.412,.153,.158,.073,p.trim,[0,0,PI/4]);
    if(id==='JPN')for(let i=-1;i<=1;i++){
      b.block(x+i*.439,2.268,.252,.407,.533,.062,0x353566);
      b.drum(x+i*.439,2.25,.289,.106,.106,.039,cream,8,axisZ);
    }
  }
  if(id==='ESP'||id==='ITA'||id==='FRA')vines(b,p,w,base,id);
  if(id==='TUR'&&h>3.65)bay(s,x,3.349,id,p);
  if(id==='TUR'&&h<3.65){
    b.arch(x,2.167,.14,.922,.178,.207,p.accent,11,.833);
    b.block(x,2.902,.29,.233,.264,.198,p.trim,[0,0,PI/4]);
  }
}
