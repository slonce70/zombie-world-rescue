// Одяг мешканців закріплений на тих самих кістках, що й рятувальник.
// Усі предмети одразу потрапляють у сітку персонажа, окремих draw calls немає.
import * as T from 'three';
import {box, cylinder, sphere, cachedGeo, toonMat} from '../renderkit.js';

const cream=0xfff5dc, ink=0x20324b, brass=0xffb834, leather=0x803c24, red=0xcc3023;
// Верх, штани, кант, додатковий колір, зачіска.
const palette={
  POL:[0x224575,0x243450,0xe68816,0xba2b39,0x8e452a],
  DEU:[0x16758b,0x203959,0xff9831,0x983925,0x7d3519],
  FRA:[0xffead1,0x334667,0xb9303d,0x6ab9c5,0x77381c],
  ESP:[0xe53636,0x293449,0xfbc937,0x279e86,0x43273c],
  PRT:[0xf8a912,0x0b4b6c,0x47cdc6,0xc33625,0x512d28],
  ITA:[0xfff4dd,0x194b45,0x009960,0xcf222b,0x633125],
  TUR:[0xd8293a,0x5e2044,0xffb51d,0x2299a1,0x39263c],
  SWE:[0xbe2434,0x202c55,0xeaab29,0x0f7d96,0xc3672d],
  EGY:[0xffd18a,0x86513c,0x078a8e,0x993c25,0x4a2d29],
  JPN:[0x22676a,0x192449,0xfcc164,0xc63c6a,0x252033],
  CHN:[0x1c7193,0x281e33,0xfdbc34,0xbc313c,0x302339],
};

export function workColors(country,kind) {
  const scheme=palette[country];
  if(!scheme)return null;
  const [shirt,pants,,second]=scheme;
  return {shirt:kind==='kid'?second:shirt,pants,shoes:ink};
}

export function workwear(rig,country) {
  const {head,torso,armL,armR,legL,legR}=rig.parts;
  const [,pants,trim,second,hair]=palette[country];
  const medic=rig.civKind==='medic', child=rig.civKind==='kid', elder=rig.civKind==='granny';
  const cap=child?trim:second,lock=elder?0xbcb6ad:hair;
  const wool=country==='SWE'||country==='POL';
  const r=rig.spec.headR;
  function put(g,m,x,y,z) {
    m.position.set(x,y,z);
    g.add(m);
    return m;
  }
  function round(g,color,x,y,z,w,h,d){
    const m=put(g,sphere(1,toonMat(color),10,7),x,y,z);
    m.scale.set(w,h,d);
    return m;
  }
  function flat(g,color,x,y,z,w,h,d){return put(g,box(w,h,d,toonMat(color)),x,y,z)}
  function drum(g,color,x,y,z,t,b,h,n=12){
    return put(g,cylinder(t,b,h,toonMat(color),n),x,y,z);
  }
  function band(g,color,y,radius,h){return drum(g,color,0,y,0,radius,radius+.005,h,14)}
  function ring(g,color,x,y,z,radius,thick){
    return put(g,new T.Mesh(cachedGeo('wear-'+radius+'-'+thick,
      ()=>new T.TorusGeometry(radius,thick,5,16)),toonMat(color)),x,y,z);
  }
  function button(x,y,z,color=brass){round(torso,color,x,y,z,.027,.027,.016)}
  function brim(crown,edge){
    round(head,crown,0,.365,0,r+.018,.136,r+.018);
    band(head,edge,.319,r+.026,.066);
    round(head,crown,0,.313,-r*.841,.245,.023,.169);
    round(head,edge,0,.498,0,.052,.025,.052);
  }
  function scarf(color) {
    round(torso,color,0,.627,.014,.28,.112,.227);
    flat(torso,color,.143,.44,-.215,.107,.342,.032).rotation.z=.161;
    flat(torso,cream,.165,.298,-.231,.113,.039,.037).rotation.z=.161;
  }

  // Кістка з кистю і манжетою, підошва й комір мають читатися й у русі.
  for(const sign of [-1,1]){
    const arm=sign<0?armL:armR,leg=sign<0?legL:legR;
    arm.position.x=sign*.317;
    round(arm,rig.spec.shirt,0,-.059,0,.146,.163,.143);
    drum(arm,trim,0,-.494,0,.105,.099,.063);
    round(arm,rig.spec.skin,-sign*.068,-.59,-.068,.042,.068,.04);
    drum(leg,wool?leather:pants,0,-.696,0,.119,.108,.209);
    drum(leg,trim,0,-.612,0,.119,.121,.049);
    round(leg,ink,0,-.824,-.062,.121,.092,.171);
    flat(leg,cream,0,-.89,-.053,.218,.048,.347);
    round(head,rig.spec.skin,sign*r,.134,0,.058,.068,.048);
    round(head,lock,sign*(r-.047),.238,-.078,.062,.105,.067);
    round(head,lock,sign*.109,.33,-r*.56,.157,.082,.084);
    if(elder)ring(head,ink,sign*.103,.194,-r-.027,.082,.012);
  }
  if(elder){
    flat(head,ink,0,.196,-r-.028,.059,.02,.018);
    round(head,lock,0,.169,r,.146,.144,.123);
  }
  round(head,lock,0,.174,.095,r+.006,r*.88,r*.784);
  round(torso,pants,0,-.029,0,.268,.173,.212);
  for(const leg of [legL,legR]){
    round(leg,pants,0,-.173,0,.125,.246,.136);
    drum(leg,pants,0,-.404,0,.123,.114,.248);
  }
  band(torso,pants,.088,.255,.202).scale.z=.859;
  band(torso,leather,.118,.275,.081).scale.z=.871;
  flat(torso,brass,0,.118,-.237,.106,.071,.032);
  if(medic){
    // Лікування працює й у мандрівках. Аптечка має бути помітна з обох боків.
    round(torso,ink,0,.353,.27,.25,.25,.139);
    flat(torso,red,0,.356,.362,.383,.318,.074);
    for(const [w,h] of [[.205,.068],[.068,.205]]){
      flat(torso,cream,0,.354,.402,w,h,.018);
      flat(armL,cream,-.108,-.265,0,.018,h*.722,w*.722);
    }
    flat(armL,red,-.09,-.265,0,.028,.186,.168);
  }

  if(country==='DEU') {
    // Комбінезони, захисні окуляри, олівці в кишені.
    brim(pants,trim);
    for(const sign of [-1,1]){
      flat(torso,pants,sign*.154,.519,-.184,.086,.289,.067).rotation.z=sign*-.119;
      flat(torso,brass,sign*.15,.455,-.224,.085,.044,.024);
      round(head,ink,sign*.108,.403,-r+.008,.12,.086,.082);
      round(head,0x70c7d9,sign*.108,.404,-r-.025,.092,.065,.069);
      flat(head,cream,sign*.094,.418,-r-.094,.051,.011,.008).rotation.z=-.49;
    }
    flat(torso,pants,0,.292,-.201,.381,.33,.079);
    flat(torso,trim,0,.297,-.244,.284,.026,.014);
    flat(torso,trim,.085,.365,-.249,.03,.155,.018).rotation.z=-.152;
    flat(torso,ink,0,.225,-.248,.269,.124,.026);
  }else if(country==='FRA'||country==='ITA'){
    // Пекарі з високими ковпаками, у тратторії — берети й смугасті фартухи.
    if(country==='FRA'){
      band(head,cream,.42,r+.004,.214);
      band(head,red,.335,r+.016,.041);
      for(let j=0;j<7;j++){
        const a=j*2*Math.PI/7;
        round(head,cream,Math.cos(a)*r*.788,.527,Math.sin(a)*r*.788,.148,.154,.148);
      }
      round(head,cream,0,.59,0,.212,.126,.212);
      if(!medic)for(let k=0;k<2;k++){
        const x=k?.104:-.114,y=k?.418:.349;
        round(torso,0xd58432,x,y,.285,.113,.417,.108).rotation.z=-.111;
        for(let i=0;i<4;i++)flat(torso,0xffc064,x+.008+i*.011,y-.153+i*.105,.386,.134,.029,.028).rotation.z=.295;
        flat(torso,leather,0,.237,.297,.495,.398,.224);
      }
    }else{
      round(head,cap,.023,.406,.01,r+.081,.133,r+.063).rotation.z=-.151;
      band(head,pants,.325,r+.016,.065);
      round(head,brass,0,.536,0,.044,.027,.048);
    }
    scarf(country==='ITA'?red:trim);
    for(const dir of [-1,1]){
      flat(torso,trim,dir*.157,.398,-.195,.044,.376,.052).rotation.z=-dir*.11;
      button(dir*.142,.393,-.229);
    }
    flat(torso,cream,0,.127,-.225,.374,.469,.074);
    if(country==='ITA')for(let j=-2;j<=2;j++)flat(torso,trim,.069*j,.127,-.266,.019,.461,.014);
    flat(torso,trim,0,.193,-.267,.462,.056,.042);
  }else if(country==='PRT'){
    // Непромокальний плащ із каптуром та згорнутий рятувальний круг.
    round(torso,brass,0,.549,.127,.322,.24,.221);
    drum(head,brass,0,.392,0,r-.052,r+.028,.194,14);
    drum(head,0xf6a90a,0,.304,0,r+.013,r+.116,.06,14).rotation.x=.099;
    band(head,pants,.34,r+.029,.034);
    band(torso,brass,.135,.297,.366).scale.z=.83;
    band(torso,cream,.041,.308,.085).scale.z=.83;
    for(let i=0;i<4;i++)button(0,.15+i*.104,-.245,pants);
    if(!medic){
      ring(torso,0xff461d,0,.313,.353,.236,.065);
      for(let dir of [-1,1]){
        flat(torso,cream,dir*.241,.313,.353,.125,.095,.135);
        flat(torso,cream,0,.313+dir*.241,.353,.095,.125,.135);
      }
    }
  }else if(wool){
    if(country==='SWE'){
      round(head,cap,0,.331,0,r+.028,.22,r+.027);
      band(head,cream,.331,r+.044,.071);
      band(head,trim,.384,r+.031,.047);
      round(head,cream,0,.583,0,.095,.089,.092);
      for(let dir of [-1,1])round(head,cream,dir*r,.182,0,.086,.117,.127);
      scarf(cap);
      for(let i=-2;i<=2;i++)flat(torso,cream,.082*i,.338,-.239+i*i*.012,.057,.058,.019).rotation.z=Math.PI/4;
      for(let i of [.257,.427])band(torso,cap,i,.266,.045).scale.z=.919;
    }else{
      brim(pants,red);
      drum(head,pants,0,.409,0,r+.04,r+.012,.117,14);
      round(head,brass,0,.385,-r-.022,.061,.053,.023);
      scarf(red);
      for(let i=0;i<3;i++)button(-.065,.207+.124*i,-.232);
    }
  }else if(country==='JPN'||country==='CHN'){
    for(let dir of [-1,1]){
      flat(torso,trim,dir*.064,.456,-.222,.063,.428,.035).rotation.z=dir*.576;
      drum(dir<0?armL:armR,rig.spec.shirt,0,-.309,0,.115,.143,.353);
      drum(dir<0?armL:armR,trim,0,-.457,0,.145,.145,.051);
    }
    band(torso,cap,.179,.274,.14).scale.z=.902;
    band(torso,brass,.19,.28,.036).scale.z=.913;
    if(country==='JPN'){
      // Рисовий капелюх, пелюстки сливи на поясі, кошик молодих пагонів.
      drum(head,0xe5a44c,0,.478,0,.051,r+.194,.327,18);
      band(head,0x96602d,.329,r+.186,.033);
      for(let k=0;k<5;k++)round(torso,0xff81a4,.107+.048*Math.cos(k*1.257),.168+.048*Math.sin(k*1.257),-.25,.04,.04,.025);
      button(.107,.168,-.277);
      if(!medic){
        for(let i=-2;i<=2;i++)round(torso,i%2?0x75bd2e:0x148242,i*.091,.548,.298,.06,.231,.063).rotation.z=-i*.271;
        for(let k=0;k<6;k++)drum(torso,k%2?0xbd6e28:0xd38f37,0,.119+k*.058,.301,.214+k*.006,.209+k*.006,.064).scale.z=.762;
      }
    }else{
      round(head,lock,0,.449,.037,.141,.182,.148);
      band(head,ink,.331,r+.016,.061);
      flat(head,brass,0,.325,-r-.027,.074,.073,.02).rotation.z=.785;
      drum(head,brass,0,.49,.032,.019,.019,.419).rotation.z=1.28;
      round(head,red,.2,.434,.032,.045,.045,.045);
      if(!medic)for(let k=-1;k<=1;k++){
        drum(torso,cream,.134*k,.352,.243,.071,.071,.648);
        for(let y of [.037,.335,.671])drum(torso,y===.335?red:leather,.134*k,y,.243,.078,.078,.081);
      }
    }
  }else if(rig.instrument){
    // Концертний костюм із кантом, кокардою, еполетами та перев'яззю.
    const hat=0x1e1c31;
    drum(head,hat,0,.393,0,.239,.284,.221,16);
    band(head,hat,.337,.363,.045);
    band(head,rig.spec.shirt,.388,.279,.063);
    band(head,brass,.352,.289,.016);
    round(head,brass,0,.392,-.271,.048,.048,.025);
    for(const dir of [-1,1]){
      const arm=dir<0?armL:armR;
      round(arm,brass,0,.043,0,.136,.047,.124);
      for(let j=0;j<3;j++)button(dir*.095,.467-j*.088,-.229);
      round(torso,hat,dir*.061,.612,-.183,.071,.061,.034);
      flat(arm,cream,dir*.107,-.261,0,.013,.396,.023);
    }
    flat(torso,hat,0,.238,-.25,.049,.432,.019).rotation.z=.62;
    band(torso,hat,.082,.277,.108).scale.z=.891;
    const g=put(torso,new T.Group(),0,.261,-.378);
    if(rig.instrument==='guitar'){
      // Резонатор, розетка, струни і кілки.
      g.rotation.z=-.636;
      const maple=0xde8835;
      for(const [dy,w] of [[-.102,.247],[.133,.176]]){
        round(g,leather,0,dy,.021,w+.014,w*.928,.112);
        round(g,maple,0,dy,-.054,w,w*.912,.081);
      }
      round(g,ink,0,.057,-.111,.079,.081,.017);
      ring(g,cream,0,.057,-.128,.081,.009);
      flat(g,leather,0,.453,-.073,.085,.594,.063);
      flat(g,leather,0,.794,-.075,.127,.175,.064);
      flat(g,leather,0,-.157,-.134,.197,.043,.027);
      for(let j=0;j<8;j++)flat(g,brass,0,.192+.065*j,-.11,.092,.008,.01);
      for(let j=0;j<4;j++)flat(g,cream,(j-1.5)*.021,.312,-.144,.005,.938,.004);
      for(let j=0;j<3;j++)for(const dir of [-1,1])
        round(g,cream,dir*.083,.743+j*.059,-.074,.023,.018,.023);
    }else if(rig.instrument==='trumpet'){
      const gold=0xffb514;
      g.rotation.z=.224;
      g.rotation.y=-.605;
      const tube=(x,y,r,s,h,c=gold)=>{drum(g,c,x,y,0,r,s,h,12).rotation.z=-Math.PI*.5};
      tube(-.068,.048,.031,.03,.663);
      tube(-.359,.048,.018,.052,.109);
      tube(.328,.048,.136,.039,.248);
      tube(.449,.048,.175,.135,.041);
      tube(.471,.048,.152,.152,.013,leather);
      ring(g,gold,.479,.048,0,.163,.016).rotation.y=Math.PI*.5;
      for(const dir of [-1,1]){
        ring(g,gold,dir*.153,-.031,0,.079,.026);
        tube(0,dir<0?-.11:-.055,.024,.024,.306);
      }
      for(let j=-1;j<=1;j++){
        drum(g,cream,j*.088,.007,0,.028,.028,.213);
        drum(g,brass,j*.088,.116,0,.031,.031,.026);
      }
    }else{
      g.position.set(0,.222,-.494);
      g.rotation.x=.262;
      drum(g,red,0,0,0,.266,.266,.332,16);
      for(let j=0;j<12;j++){
        const a=Math.PI*j/6;
        drum(g,cream,.265*Math.cos(a),0,.265*Math.sin(a),.013,.013,.311,6);
      }
      for(const dir of [-1,1]){
        drum(g,brass,0,dir*.156,0,.284,.284,.049,16);
        drum(g,cream,0,dir*.183,0,.257,.257,.021,16);
        drum(g,0xdc8d43,.023*dir,.277,.026*dir,.014,.021,.542).rotation.z=.116+dir*1.104;
        round(g,brass,-.241*dir,.371,.025*dir,.038,.038,.038);
      }
    }
  }else if(country==='EGY'){
    // Капелюх дослідника, пов’язка та польовий бінокль.
    round(head,0xd78f3b,0,.344,0,r+.047,.206,r+.058);
    band(head,0xf0b855,.333,r+.112,.051);
    band(head,leather,.387,r+.051,.076);
    scarf(trim);
    for(const dir of [-1,1]){
      drum(torso,ink,dir*.082,.293,-.274,.069,.083,.194).rotation.x=.89;
      drum(torso,0x59d5e0,dir*.082,.222,-.361,.065,.065,.037).rotation.x=.89;
    }
  }else{
    // Місцеві букети й барвиста тасьма, колір збігається з вивіскою.
    scarf(trim);
    band(head,cap,.339,r+.018,.081);
    round(head,cap,0,.398,.041,r+.052,.122,r+.041);
    for(let j=0;j<5;j++)round(head,red,.247+.054*Math.cos(j*1.257),.365+.054*Math.sin(j*1.257),-.153,.054,.053,.054);
    round(head,brass,.25,.365,-.194,.047,.048,.045);
    for(let i=0;i<3;i++)button(-.038,.171+.121*i,-.233);
  }
  rig.spec.wardrobe=country;
}
