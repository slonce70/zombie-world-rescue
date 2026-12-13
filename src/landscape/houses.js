import { PI, TAU, pair, gable, windowFrame } from './shapes.js';
import { shelterRoof, warehouseRoof, loft } from './architecture.js';
import {dwellingRoof,dwellingFront} from './dwellings.js';
import { lantern } from './towers.js';

const cream=0xffefd0, brass=0xe6a13d, slate=0x30465a, pine=0x215643;

// Покрівля має ту ж висоту й кут нахилу, що у фізичної площини даху.
// Рельєфні шви й крокви тримаємо в ближньому шарі.
function covering(s,w,d,base,rise,color) {
  const {detail:b,shell:o}=s;
  const {id,style:p}=s.district;
  const east=id==='JPN'||id==='CHN';
  const winter=id==='POL'||id==='SWE';
  if(id==='EGY'){
    o.block(0,base,0,w,.193,d,cream);
    for(const sign of pair){
      o.block(0,base+.287,sign*(d/2-.229),w,.592,.269,p.wall);
      o.block(sign*(w/2-.209),base+.273,0,.313,.576,d,p.wall);
      o.block(0,base+.574,sign*(d/2-.225),w+.082,.068,.343,p.accent);
    }
    for(let i=0;i<6;i++)b.block(-w*.36+i*w*.144,base-.139,d/2,.27,.249,.422,p.wood);
    return;
  }
  const pitch=Math.atan2(rise,d*.5);
  const slope=Math.hypot(d*.5,rise);
  const edge=east?p.accent:p.wood;
  for(const sign of pair){
    const z=sign*d/2;
    b.block(0,base-.078,z,w+.128,.195,.211,edge);
    if(winter)o.block(0,base+rise/2+.065,z/2,w+.127,.163,slope+.09,0xe9f8ff,[sign*pitch,0,0]);
    if(east){
      for(const side of pair) {
        const tip=[w*.59*side,base+.497,z*1.099];
        o.beam([w*.288*side,base-.028,z],[w*.48*side,base+.144,z],.226,.202,p.roof);
        o.beam([w*.48*side,base+.144,z],tip,.236,.218,p.roof);
        o.beam(tip,[w*.49*side,base+rise,.041*sign],.169,.197,p.trim);
        b.oval(...tip,.147,.162,.148,p.trim,6);
      }
    }
    for(const side of pair){
      b.beam([side*w*.496,base-.051,z],[side*w*.496,base+rise+.051,0],.162,.166,edge);
      if(id==='SWE'){
        b.beam([side*w*.486,base+.326,z*.867],[side*w*.486,base+rise+.577,-sign*.831],.189,.216,p.wood);
      }
    }
    const count=Math.floor(w/(id==='UKR'?.287:.6));
    for(let i=0;i<count;i++){
      const x=w*((i+.5)/count-.5);
      if(id==='UKR'){
        b.block(x,base-.062-.036*(i%3),z,.271,.178,.208,i%3?0xd69438:0xb76f29);
      }else if(!winter){
        b.beam([x,base+.032,z],[x,base+rise+.04,0],.067,.073,color,5);
      }
      if(!(i%2))b.block(x,base-.186,z*.938,.161,.191,.396,edge);
    }
  }
  b.drum(0,base+rise+.064,0,.111,.111,w+.348,east?p.trim:color,8,[0,0,PI/2]);
  if(id==='SWE'||id==='DEU'||id==='UKR'||id==='POL'){
    for(const sign of pair){
      s.at(sign*w*.458,base,0,sign*PI/2,({detail:q,lamps:l})=>{
        q.block(0,rise*.46,.029,.142,rise*.89,.13,edge);
        windowFrame(q,l,0,.523,.104,.53,.416,edge,p.window);
      });
    }
  }
}

function shutters(s,x,y,z,w,h,paint) {
  for(const side of pair){
    const cx=x+side*(w*.5+.296);
    s.detail.block(cx,y,z+.088,.394,h+.178,.109,paint);
    for(const dy of pair)s.detail.block(cx,y+dy*h*.321,z+.147,.412,.066,.059,s.district.style.wood);
  }
}

function shades(s,x,y,z,w,p,awningColor=p.accent) {
  for(let i=-3;i<=3;i++){
    const c=i%2?awningColor:cream;
    s.detail.block(x+i*w/7,y,z+.364,w/7+.012,.084,.832,c,[.24,0,0]);
    s.detail.block(x+i*w/7,y-.18,z+.755,w/7+.01,.161,.087,c);
    s.detail.drum(x+i*w/7,y-.25,z+.755,w/14,w/14,.093,c,8,[PI/2,0,0]);
  }
}

export function planter(s,x,y,z,w,flower) {
  const q=s.detail;
  q.block(x,y,z,w,.263,.335,0xb85a3b);
  q.block(x,y+.117,z,w+.11,.091,.389,0xed9d68);
  for(let i=-2;i<=2;i++){
    const dx=x+i*(w/5);
    q.oval(dx,y+.219,z,.216,.145,.167,i%2?0x39825c:0x79a441,6);
    q.oval(dx+.037,y+.309+.06*(i%2),z+.083,.088,.069,.086,i%2?flower:cream,5);
  }
}

function bays(s,n,w,h,z,variant) {
  const {detail:b,lamps:l}=s;
  const {id,style:p}=s.district;
  const east=id==='JPN'||id==='CHN';
  const y=.43+h*.51;
  for(let i=0;i<n;++i){
    const x=(i-(n-1)/2)*(w/(n+.22));
    if(east){
      b.block(x,y,z,1.56,1.686,.174,p.wood);
      l.block(x,y,z+.092,1.38,1.47,.078,id==='JPN'?0xffd5a4:p.window);
      for(let j=-1;j<=1;j++){
        b.block(x+j*.337,y,z+.151,.042,1.604,.057,p.wood);
        b.block(x,y+j*.367,z+.15,1.391,.052,.054,p.wood);
      }
    }else{
      const arch=['FRA','TUR','ESP','ITA','EGY'].includes(id);
      windowFrame(b,l,x,y,z,1,.97,p.wood,p.window,arch);
      if(['UKR','FRA','PRT','ESP','ITA'].includes(id)){
        shutters(s,x,y,z,1,.97,variant?p.accent:p.roof);
        if(variant||id==='UKR')planter(s,x,y-.788,z+.204,1.27,id==='UKR'?0xf82e37:p.trim);
      }else if(id==='EGY'){
        for(const j of pair)b.block(x+j*.26,y,z+.18,.061,1.091,.074,p.wood);
      }else if(id==='SWE'||id==='POL'){
        b.block(x,y+.656,z+.085,1.451,.14,.327,0xe9f8ff);
      }
    }
  }
}

// Різні фасади й бокові стіни з усіх напрямків. Досяжний будинок
// має відкритий, освітлений вхід, поріг збігається з World.entrances.
export function house(wld,x,z,yaw,w,d,h,roofPaint,open,variant) {
  const a=wld.art;
  if(!a)return;
  const id=a.id;
  let floor;
  const east=id==='JPN'||id==='CHN';
  const base=h+(open?.46:.4);
  a.site('house-'+x+'-'+z,{x,z},(s,p)=>{
    const b=s.detail;
    s.proximity=69;
    s.lightRange=83;
    floor=dwellingRoof(s,w,d,h,base,variant,roofPaint);
    const hx=w*.5,hz=d*.5;
    for(const sign of pair){
      for(const side of pair){
        const trim=id==='UKR'?p.accent:((east&&id==='CHN')?p.accent:p.wood);
        b.block(sign*hx,base*.5+.16,side*hz,.203,base-.096,.224,trim);
      }
      s.at(sign*(hx+.104),0,0,sign*PI/2,()=>{
        bays(s,1,d,h,0,variant);
        b.block(0,base-.191,0,d,.152,.117,p.wood);
        if(id==='DEU'||id==='SWE'){
          for(const k of pair){
            b.beam([k*(hz-.231),.429,.043],[k*.887,base-.261,.043],.143,.164,p.wood);
          }
        }
        if(id==='PRT'||id==='UKR')b.block(0,.633,0,d,.556,.08,p.accent);
      });
    }
    s.at(0,0,hz+.11,0,()=>{
      bays(s,2,w,h,0,variant);
      if(id==='FRA'||id==='ESP')shades(s,0,base-.221,0,w*.856,p);
      if(id==='DEU'||id==='SWE'||east){
        b.block(0,.905,0,w,.141,.159,p.wood);
        b.block(0,base-.084,0,w,.224,.233,east?p.accent:p.wood);
        b.block(0,base*.509,0,.172,h,.139,p.wood);
        if(id==='DEU')for(const side of pair){
          b.beam([side*.118,.976,.022],[side*(hx-.264),base-.128,.022],.132,.141,p.wood);
          b.beam([side*.118,base-.128,.036],[side*(hx-.264),.976,.036],.132,.141,p.wood);
        }
        if(id==='SWE')for(let k=0;k<8;k++)b.block(0,.614+.331*k,-.067,w,.026,.186,0x542639);
      }
      if(id==='PRT'||id==='UKR'||id==='EGY'){
        b.block(0,.712,0,w,.457,.089,id==='UKR'?0x267ecc:p.accent);
        for(let i=-7;i<=7;i++)b.block(i*w/16,.702,.061,.163,.163,.046,i%2?p.trim:cream,[0,0,PI/4]);
      }
      if(id==='TUR'||id==='ITA'||id==='POL'){
        b.block(0,1.133,.272,w-.482,.183,.674,p.wood);
        for(let k=-6;k<=6;k++)b.block(k*w/15,1.55,.608,.067,.839,.072,p.wood);
        b.block(0,1.926,.622,w-.532,.1,.132,p.wood);
      }
    });
    s.at(0,0,-hz-.101,PI,()=>{
      const center=open?-.9:0;
      for(const sign of pair)b.block(center+sign*(open?.803:.605),1.467,.011,.158,2.218,.169,p.wood);
      b.block(center,2.625,.063,open?1.912:1.55,.238,.272,p.wood);
      if(open){
        s.lamps.block(center,2.657,.207,.96,.092,.073,p.window);
        s.glow(center,2.748,.235);
        b.block(center,.265,.321,1.684,.284,.636,0xbe9a72);
        b.block(center,.128,.753,1.909,.218,.348,0xa88b69);
      }
      dwellingFront(s,w,h,base,open,variant);
      const offset=1.416;
      if(open&&east)lantern(s,-2.14,2.092,.381,.264,id==='JPN'?0xffcf88:0xff4c28);
      else if(open&&variant!==2&&!['ITA','TUR','ESP','PRT'].includes(id))planter(s,offset,1.114,.226,1.321,p.accent);
    });
  },{yaw,range:275});
  return floor;
}

// Геральдичні знаки без написів. Читаються при зміні мови.
export function emblem(s,x,y,z,r,kind=s.district.id) {
  const b=s.detail,p=s.district.style;
  b.drum(x,y,z,r,r,.126,p.wood,20,[PI/2,0,0]);
  b.ring(x,y,z+.077,r*.916,r*.067,p.trim,0,20);
  s.at(x,y,z+.096,0,()=>{
    if(kind==='DEU'){
      b.ring(0,0,0,r*.434,r*.152,p.trim);
      for(let i=0;i<8;i++){
        const a=i*TAU/8;
        b.block(.58*r*Math.sin(a),.58*r*Math.cos(a),0,r*.209,.29*r,.127,p.trim,[0,0,-a]);
      }
    }else if(kind==='PRT'||kind==='TUR'){
      b.block(0,0,0,r*.132,r*1.073,.115,cream);
      b.block(0,r*.241,0,r*.783,r*.113,.117,cream);
      b.ring(0,.577*r,0,r*.128,r*.058,p.trim);
      for(const j of pair)b.beam([0,-.52*r,0],[j*r*.539,-.24*r,0],.165,.154,p.trim);
    }else if(kind==='FRA'||kind==='ITA'){
      for(const j of [-1,0,1])b.oval(j*.294*r,(j===0?.178:.042)*r,0,r*.299,r*.18,.099,cream,8);
      b.block(0,-.194*r,0,r*.706,r*.406,.148,cream);
      b.block(0,-.337*r,.063,r*.814,.128*r,.11,p.accent);
    }else if(kind==='ESP'){
      for(const j of pair){
        b.oval(j*.279*r,-.23*r,0,.231*r,.156*r,.096,p.trim,8);
        b.block(j*.279*r+.158*r,.074*r,0,.094*r,.719*r,.102,cream);
      }
      b.block(.158*r,.385*r,0,.633*r,.154*r,.113,cream,[0,0,.133]);
    }else if(kind==='EGY'){
      b.oval(0,0,0,r*.674,r*.321,.123,p.trim,10);
      b.drum(0,0,.117,r*.265,r*.265,.122,p.accent,11,[PI/2,0,0]);
      b.drum(0,0,.188,r*.126,r*.126,.084,p.wood,11,[PI/2,0,0]);
    }else if(kind==='CHN'){
      b.block(0,0,0,r*.975,r*.649,.108,cream);
      for(const j of pair)b.drum(j*.439*r,0,.062,.103*r,.104*r,.894*r,p.trim,8);
      b.block(0,0,.087,.294*r,.294*r,.073,p.accent,[0,0,PI/4]);
    }else{
      const petals=kind==='JPN'?5:kind==='SWE'?6:8;
      for(let i=0;i<petals;i++){
        const a=i*TAU/petals;
        b.oval(Math.sin(a)*r*.425,Math.cos(a)*r*.425,0,r*.132,r*.272,.097,
          kind==='JPN'?0xffaab4:kind==='SWE'?0xbffffd:p.trim,6,[0,0,-a]);
      }
      b.oval(0,0,.082,r*.229,r*.229,.128,p.accent,7);
    }
  });
}

function provisions(s,x,z,kind) {
  const b=s.detail,p=s.district.style;
  if(kind==='FRA'||kind==='ITA'||kind==='TUR'){
    b.block(x,.674,z,2.13,.91,.712,0x96603b);
    b.block(x,1.158,z,2.234,.137,.839,p.trim);
    for(let i=-2;i<=2;i++){
      const u=x+i*.345;
      if(kind==='FRA'){
        b.oval(u,1.328,z,.152,.362,.137,0xe68c37,8,[0,0,i*.049]);
        for(let j=0;j<3;j++)b.block(u,1.256+j*.114,z+.131,.14,.035,.041,cream,[0,0,.33]);
      }else if(kind==='ITA'){
        b.drum(u,1.237,z,.159,.178,.044,cream,12);
        b.oval(u,1.309,z,.137,.093,.132,i%2?0xe33631:0x84b135,7);
      }else{
        b.drum(u,1.388,z,.159,.119,.351,0xab724f,9);
        b.drum(u,1.662,z,.013,.158,.218,[0xefa42c,0xa53833,0x6dad54][i+2<3?i+2:i-1],8);
      }
    }
  }else if(kind==='PRT'){
    b.ring(x,1.7,z+.11,.57,.129,0xfb6235,0,20,7);
    for(let i=0;i<4;i++){
      const a=i*PI/2;
      b.block(x+Math.sin(a)*.568,1.7+.568*Math.cos(a),z+.118,.221,.247,.231,cream,[0,0,-a]);
    }
    for(let k=-3;k<=3;k++)for(const sign of pair)
      b.beam([x+k*.184,.44,z],[x+k*.184+sign*.638,2.53,z],.024,.027,0xc58b50);
  }else if(kind==='DEU'){
    for(let i=0;i<2;++i){
      const u=x+i*.238;
      b.ring(u,.87+i*.232,z+i*.21,.48,.156,0x293044,0,16,6);
      b.ring(u,.87+i*.232,z+i*.21,.297,.057,0x97a4ad);
    }
    b.block(x-.74,1.489,z,.216,1.97,.172,p.trim);
    b.block(x-.74,1.488,z+.091,.166,1.531,.067,slate);
  }else if(kind==='CHN'){
    b.block(x,1.39,z,1.818,2.114,.549,p.wood);
    for(let i=0;i<3;i++){
      b.block(x,.623+i*.572,z+.256,1.899,.097,.361,p.trim);
      for(let j=-2;j<=2;j++) {
        b.drum(x+j*.311,.926+i*.569,z+.273,.107,.116,.494,cream,8);
        b.drum(x+j*.311,.903+i*.568,z+.273,.118,.121,.092,p.accent,8);
      }
    }
  }else if(kind==='SWE'){
    b.drum(x,1.573,z,.738,.736,.178,p.accent,14,[PI/2,0,0]);
    b.ring(x,1.573,z+.126,.713,.081,p.trim);
    b.oval(x,1.573,z+.087,.233,.223,.142,slate,9);
    for(const sign of pair)b.beam([x+sign*.505,1.101,z+.111],[x-sign*.499,2.039,z+.111],.086,.092,cream);
  }else if(kind==='ESP'){
    b.oval(x,1.063,z,.491,.53,.222,0xc26034,12);
    b.oval(x,1.577,z,.358,.351,.193,0xca752f,10);
    b.block(x+.097,1.955,z,.165,1.15,.137,p.wood,[0,0,-.171]);
    b.oval(x,1.273,z+.214,.191,.176,.057,p.wood,10);
    b.block(x,1.148,z+.268,.369,.052,.045,cream);
  }else{
    b.drum(x,.869,z,.424,.293,1.198,0xae5032,10);
    b.drum(x,1.459,z,.499,.486,.119,p.trim,10);
    for(let i=-1;i<=1;i++)b.oval(x+.191*i,1.813,z,.167,.561,.131,pine,6,[0,0,i*-.477]);
  }
}

export function shelter(wld,extra=0) {
  const art=wld.art,id=art.id;
  const logs=id==='SWE', east=id==='JPN'||id==='CHN';
  art.site('rescue',wld.layout.rescue,(s,p)=>{
    const {shell:o,detail:b,lamps:l}=s;
    const dark=logs?0x452837:p.wood;
    s.footing(0,-extra*.5,9.23,7.23+extra,.235,dark);
    if(id==='UKR'){
      // Зберігаємо двостулкові двері й фронт Сонячного.
      for(const sign of pair)l.block(sign*3.1,1.88,3.713,1.063,1.086,.025,p.window);
      covering(s,10,8,3.6,2.2,0x9c4a32);
      loft(s);
    }else{
      for(const sign of pair){
        const x=sign*3.078;
        o.block(sign*4.407,1.967,3.521,.313,3.569,.286,dark);
        o.block(sign*1.638,1.88,3.59,.23,3.524,.313,dark);
        windowFrame(b,l,x,1.931,3.582,1.39,1.309,dark,p.window,['PRT','ITA','TUR','FRA'].includes(id));
        if(id==='PRT'){
          o.block(x,.679,3.614,2.52,.724,.168,p.accent);
          for(let j=-3;j<=3;j++)b.block(x+.323*j,.703,3.739,.207,.207,.051,cream,[0,0,PI/4]);
        }else if(['FRA','ITA','ESP'].includes(id)){
          shades(s,x,3.147,3.634,2.449,p);
          planter(s,x,1.021,3.721,1.624,id==='FRA'?0xb475da:0xfe4944);
        }else if(east){
          lantern(s,sign*2.013,2.723,4.132,.311,id==='JPN'?0xffdf8f:0xfe5342);
          for(let j=-2;j<3;j++)b.block(x+.247*j,1.93,3.724,.04,1.411,.061,dark);
        }else if(logs){
          for(let j=0;j<9;j++)b.drum(x,.655+.329*j,3.525,.155,.155,2.66,
            j%2?0x863c32:0xa64e3d,7,[0,0,PI/2]);
          b.block(sign*4.411,2.341,3.784,.187,1.475,.269,p.accent);
          lantern(s,sign*4.441,3.214,4.034,.254,p.window);
        }else{
          shutters(s,x,1.941,3.582,1.39,1.3,p.accent);
        }
        if(!logs)s.at(sign*4.54,0,0,sign*PI/2,()=>bays(s,2,6.1,3.6,0,1));
      }
      o.block(0,3.634,3.615,9.443,.246,.566,dark);
      if(id==='POL'||id==='SWE'){
        gable(o,0,3.012,4.13,3.871,2.292,1.35,logs?0xd6e8ed:p.roof,dark,p.wall);
      }
    }
    shelterRoof(s,p,extra);
    const y={SWE:4.228,FRA:3.581,ESP:4.389,ITA:3.664,JPN:5.024,TUR:4.718,PRT:4.684}[id]||4.041;
    const z={JPN:4.633,TUR:3.921,PRT:4.525,CHN:5.264,POL:5.361,SWE:5.361}[id]||4.322;
    if(id!=='UKR'){
      // Знак на короткому кронштейні завжди перед звисом покрівлі.
      o.beam([0,y,3.34],[0,y,z],.146,.146,dark);
      emblem(s,0,y,z,id==='FRA'?.611:.795);
    }
    // Відкритий центр проходу від дверей до шляхів евакуації.
    for(const k of pair){
      provisions(s,k*2.949,-2.671,id);
      o.block(k*2.46,3.217,0,.206,.244,6.881,p.wood);
      l.drum(k*2.46,3.076,0,.241,.193,.224,p.window,8);
      o.block(k*2.349,.32,-1.37,2.29,.047,2.273,p.accent);
    }
    s.signal.block(0,2.976,3.684,2.55,.105,.069,0x57ffb3);
    s.glow(0,3.166,3.929);
  },{yaw:PI});
}

// Відкритий склад. Прохід, площина підлоги й обидва боки порталу
// використовують одну ширину. Люди та вороги можуть зайти всередину.
export function store(wld) {
  const art=wld.art, id=art.id;
  const {x,z}=wld.layout.warehouse, y=wld.groundH(x,z), door=4.8;
  const east=id==='JPN'||id==='CHN';
  const walls=art.site('warehouse',{x,z},(s,p)=>{
    const {shell:o,detail:b,lamps:l}=s;
    s.footing(0,0,16.321,9.31,.149,0x786357);
    o.block(0,2.51,-4.399,16,5.022,.216,p.wall);
    for(const sign of pair){
      o.block(sign*7.9,2.518,0,.218,5.037,9,p.wall);
      o.block(sign*(4+door/4),2.522,4.371,8-door/2,5.031,.247,p.wall);
      for(const pos of [door/2,7.861])o.block(sign*pos,2.55,4.554,.256,5.179,.367,p.wood);
      windowFrame(b,l,sign*5.14,2.551,4.493,2.34,1.641,p.wood,p.window,id==='FRA'||id==='ITA'||id==='TUR');
      if(['DEU','SWE','POL'].includes(id)){
        for(const j of pair)b.beam([sign*2.62,1.077,4.539],[sign*7.833,2.835+1.692*j,4.539],.142,.177,p.wood);
      }
      if(east){
        for(let j=-3;j<=3;j++)b.block(sign*5.14+j*.272,2.556,4.721,.052,1.763,.084,p.wood);
        lantern(s,sign*2.76,3.556,4.963,.361,0xff682a);
      }
      if(['PRT','TUR','ESP'].includes(id))shades(s,sign*5.155,3.921,4.586,4.224,p);
      s.at(7.997*sign,0,0,sign*PI/2,()=>bays(s,3,7.601,5,0,0));
      for(const j of [-3.022,-.021,2.861]){
        o.block(sign*3.517,4.763,j,8.933,.247,.257,p.wood);
        l.block(sign*3.517,4.593,j,1.832,.139,.211,p.window);
      }
      if(id==='JPN'){
        for(let i=0;i<5;i++)b.block(sign*3.631,.167,i*1.444-2.85,6.89,.044,1.392,i%2?0xabb377:0xd9c38b);
        lantern(s,sign*6.82,3.561,-3.858,.441,p.window);
      }else if(id==='FRA'){
        for(let k=0;k<4;k++){
          const dx=sign*(2.271+k*1.39);
          b.drum(dx,.99,-3.157,.661,.673,1.914,0x8d432d,11,[PI/2,0,0]);
          for(const j of pair)b.ring(dx,.99,-3.137+j*.743,.668,.067,slate);
          b.oval(dx,.985,-2.191,.094,.084,.085,brass);
        }
      }else provisions(s,sign*4.533,-3.411,id);
    }
    o.block(0,4.383,4.37,door,1.262,.253,p.wall);
    o.block(0,3.787,4.539,door+.34,.247,.327,p.wood);
    o.block(0,5.017,0,16.43,.178,9.56,p.wood);
    warehouseRoof(s,p);
    if(id==='POL'){
      // Зворотний бік виходить на перон. Годинник і світні фрамуги
      // підказують, де саме шукати станцію навіть через вагони.
      s.at(0,0,-4.536,PI,()=>{
        for(const x of [-7.43,-4.8,-2.156,2.156,4.8,7.43]){
          o.block(x,2.507,0,.208,5.04,.214,p.wood);
          b.beam([x,3.813,.146],[x,4.713,.828],.106,.108,slate);
        }
        for(const x of [-6.141,-3.489,3.489,6.141]){
          windowFrame(b,l,x,3.407,.035,1.779,2.058,p.wood,p.window,true);
          b.block(x,2.243,.16,2.039,.109,.412,0xe7f5ff);
        }
        o.block(0,4.806,.386,16.3,.157,1.169,p.wood);
        o.block(0,4.928,.4,16.4,.136,1.193,0xe7f5ff);
        o.block(0,2.097,0,3.589,4.169,.099,0x0c5d56);
        for(const x of pair){
          for(let j=0;j<4;j++)b.block(x*(j*.384+.323),1.713,.074,.061,2.843,.052,0x164637);
          b.block(x*.862,1.555,.102,1.644,.121,.133,brass);
        }
        b.drum(0,4.513,1.006,.937,.937,.219,slate,24,[PI/2,0,0]);
        l.drum(0,4.513,1.145,.796,.796,.116,0xffe6a3,24,[PI/2,0,0]);
        for(let i=0;i<12;i++){
          const a=i*PI/6;
          b.block(.668*Math.sin(a),4.513+.668*Math.cos(a),1.222,.063,.151,.044,slate,[0,0,-a]);
        }
        for(const q of [[.364,4.897,1.252],[-.317,4.736,1.252]])b.beam([0,4.513,1.252],q,.085,.081,slate);
      });
    }
    for(const sign of pair){
      b.block(sign*1.128,2.704,-4.225,1.428,2.455,.197,p.accent);
      b.block(sign*1.117,3.917,-4.155,1.687,.13,.177,p.trim);
    }
    if(id==='JPN')b.drum(0,2.685,-4.123,.677,.68,.138,p.accent,18,[PI/2,0,0]);
    const mount={FRA:5.384,ITA:5.946,JPN:7.417,CHN:6.121,ESP:5.592}[id]||5.377;
    o.beam([0,4.603,4.472],[0,4.603,mount],.175,.183,p.wood);
    emblem(s,0,4.603,mount,.719);
    s.signal.block(0,3.766,4.724,door,.081,.087,0x52ffbf);
    o.block(0,.176,0,door,.097,8.8,id==='JPN'?0xcebe8d:0x8f6e54);
  },{yaw:PI});
  wld.warehouseHall=walls.group;
  wld._addWallColliders(x,z,0,-8,-4.5,8,-4.5,y+5,8,door+.48);
  wld._addWallColliders(x,z,0,-8,4.5,8,4.5,y+5);
  for(const sign of pair)wld._addWallColliders(x,z,0,sign*8,-4.5,sign*8,4.5,y+5);
  wld.entrances.push({x,z:z-4.5,c:1,s:0,depth:9,half:8,offset:0,top:y+5,warehouse:true});
  wld.floors.push({x,z,ry:0,w:16.31,d:9.31,top:y+.206});
}
