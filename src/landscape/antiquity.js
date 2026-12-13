// Via del Sole: проїзна арка над діагональною вулицею і фрагмент портика.
// Оздоба фасаду зникає вдалині, силует і вся опорна геометрія лишаються.
import { PI, TAU, pair } from './shapes.js';

const marble=0xffefcf, stone=0xe6c79e, trim=0xf5dfb7, ash=0xbb9071,
      mortar=0xa77858, brass=0xf5b048, bronze=0x9b5630, wine=0x8e3233;

function capital(b,x,y,z,r){
  b.drum(x,y-.154,z,r*1.12,r*.985,.141,marble,12);
  b.drum(x,y-.033,z,r*1.317,r*1.062,.172,stone,12);
  b.block(x,y+.146,z,r*2.85,.195,r*2.85,trim);
}

// Рельєфні літери читаються з обох підходів до арки.
function inscription(b){
  const paths=[
    [[.185,.25],[-.118,.25],[-.188,.174],[-.188,.049],[.183,-.052],[.183,-.172],[.097,-.25],[-.19,-.25]],
    [[-.169,-.29],[-.169,.245],[.113,.245],[.191,.175],[.191,.071],[.106,.004],[-.169,.004]],
    [[-.184,-.146],[-.184,.154],[-.095,.252],[.094,.252],[.183,.154],[.183,-.146],[.089,-.24],[-.09,-.24],[-.184,-.146]],
    [[-.161,-.28],[-.161,.245],[.107,.245],[.182,.169],[.182,.077],[.121,.004],[-.161,.004]],
  ];
  for(const [i,path] of paths.entries()){
    const x=(i-1.5)*.711;
    const line=([u,v],[p,q])=>b.beam([x+u,7.539+v,1.279],[x+p,7.539+q,1.279],.077,.058,brass);
    for(let j=1;j<path.length;j++)line(path[j-1],path[j]);
    if(i===2)line([.024,-.071],[.241,-.342]);
    if(i===3)line([-.026,0],[.213,-.271]);
  }
}

function laurel(b,x,y,z,r){
  for(const side of pair)for(let i=0;i<6;i++){
    const a=side*(i+.48)*.436;
    b.block(x+Math.sin(a)*r,y-Math.cos(a)*r,z,.52*r,.106*r,.049,brass,[0,0,a]);
    for(const dir of pair){
      const theta=a+side*dir*.593;
      b.oval(x+Math.sin(a)*(r+dir*.145*r),y-Math.cos(a)*(r+dir*.145*r),z+.025,
        .316*r,.104*r,.049,dir>0?0xffd685:brass,5,[0,0,theta]);
    }
  }
}

function shield(b,x,y,z,r){
  b.drum(x,y,z,r,r,.127,bronze,12,[PI/2,0,0]);
  b.drum(x,y,z+.064,r*.906,r*.953,.102,brass,12,[PI/2,0,0]);
  b.drum(x,y,z+.138,r*.805,r*.82,.067,0x236b68,12,[PI/2,0,0]);
  for(let i=0;i<4;i++)b.block(x,y,z+.179,r*.156,r*1.34,.039,0xffd985,[0,0,PI*i*.25]);
  b.oval(x,y,z+.225,r*.283,r*.283,r*.158,brass,7);
}

function portico(w,point){
  const {x,z}=point;
  const posts=[-7.2,-3.6,0,3.6,7.2];
  const y=Math.max(...posts.map(u=>w.groundH(x+u,z)));
  w.art.site('colonnade',point,s=>{
    const a=s.shell,b=s.detail;
    for(const [i,u] of posts.entries()){
      const broken=i===2;
      const h=broken?2.287:i<2?5.393:4.718;
      s.footing(u,0,1.668,1.628,.243,mortar);
      a.block(u,.32,0,1.51,.173,1.512,trim);
      a.drum(u,.51,0,.528,.667,.215,stone);
      a.drum(u,.679,0,.555,.585,.126,marble);
      a.drum(u,(h+.71)/2,0,.396,.497,h-.71,trim);
      // Канелюри звужуються разом із стовбуром.
      for(let j=0;j<12;j++){
        const angle=j*TAU/12;
        b.at(u,0,0,angle,d=>d.block(0,.5*(h+.749),.439,.088,h-.769,.036,
          j%2?marble:stone,[-Math.atan(.101/(h-.71)),0,0]));
      }
      for(let v=1.38;v<h-.516;v+=1.136){
        const r=.514-.101*(v-.71)/(h-.71);
        b.drum(u,v,0,r,r,.041,ash);
      }
      if(broken){
        a.drum(u,h+.025,0,.284,.426,.221,stone,7,[.16,0,.073]);
        b.panel([[u-.328,h],[u-.207,h+.367],[u+.238,h-.058]],-.139,.342,marble);
      }else{
        capital(a,u,h,0,.451);
        for(const k of pair)for(const d of pair)
          b.drum(u+k*.43,h+.025,d*.45,.174,.174,.224,marble,8,[PI/2,0,0]);
      }
      w._addCollider(x+u,z,.702,y+h+.197,.471);
    }
    for(const [u,h] of [[-5.4,5.393],[5.4,4.718]]){
      a.block(u,h+.434,0,4.905,.383,1.067,stone);
      a.block(u,h+.69,0,5.088,.165,1.278,trim);
      a.block(u,h+.918,0,5.327,.304,1.419,marble);
      for(const d of pair)for(let i=-6;i<=6;i++)
        b.block(u+i*.379,h+.395,d*.551,.222,.265,.123,ash);
      // Звисаючі гілки плюща обрамляють проліт, не перекриваючи його.
      for(let j=0;j<6;j++){
        const p=u+(j-2.5)*.22-Math.sign(u)*1.413;
        const length=4+(j*7+Math.round(u*10)+60)%8;
        b.beam([p,h+1,.765],[p+.119,h+1-.148*length,.764],.044,.048,0x515233);
        for(let k=0;k<length;k++){
          b.oval(p+.016*k+(k%2?-.11:.11),h+1.068-k*.152,.783,
            .174,.133,.107,[0x658442,0x799142,0x506841,0x9db548][(k+j)%4],5,[0,0,k%2?.62:-.61]);
        }
      }
    }
  },{y});
}

export function romanRuins(w,{x,z,portico:row}){
  const yaw=-Math.atan2(18,16),c=Math.cos(yaw),d=Math.sin(yaw);
  const y=w.groundH(x,z),top=y+8.6;
  if(row)portico(w,row);
  const project=(u,v)=>({x:x+c*u+d*v,z:z-d*u+c*v});
  w.art.site('romanRuins',{x,z},s=>{
    const a=s.shell,b=s.detail;
    for(const side of pair){
      const u=side*3.175;
      s.footing(u,0,2.088,2.755,.283,mortar);
      a.block(u,.399,0,2.016,.246,2.679,stone);
      a.block(u,.576,0,1.967,.136,2.541,marble);
      // Крупний тесаний камінь та глибокі шви в масивних опорах.
      for(let j=0;j<5;j++)a.block(u,.91+j*.56,0,1.876,.573,2.241,j%2?stone:trim);
      a.block(u,3.488,0,2.021,.17,2.478,marble);
      a.block(u,4.97,0,1.878,3.006,2.24,stone);
      for(const dx of pair)for(const dz of pair){
        const q=project(u+dx*.425,dz*.602);
        w._addCollider(q.x,q.z,.628,top-.24,.56);
      }
    }
    // Закриваємо пазухи над аркою точно по дузі. Над дорогою лишається
    // отвір завширшки 4,48 м без плоских поперечок на рівні камери.
    const n=19,r=2.24,spring=3.538;
    for(let i=0;i<n;i++){
      const A=PI*i/n,B=PI*(i+1)/n;
      const xa=r*Math.cos(A),xb=r*Math.cos(B);
      a.panel([[xa,spring+r*Math.sin(A)],[xa,6.488],[xb,6.488],[xb,spring+r*Math.sin(B)]],
        0,2.203,i%3?stone:trim);
    }
    a.arch(0,spring,0,r-.028,.471,2.494,[trim,marble,stone,marble],n);
    a.block(0,6.472,0,8.448,.251,2.622,trim);
    a.block(0,6.709,0,8.755,.219,2.938,marble);
    a.block(0,7.465,0,8.239,1.313,2.312,stone);
    a.block(0,8.143,0,8.527,.166,2.612,trim);
    a.block(0,8.283,0,8.692,.121,2.727,ash);
    a.block(0,8.47,0,8.784,.26,2.878,marble);
    for(const end of pair)s.at(0,0,0,end<0?PI:0,()=>{
      a.block(0,7.493,1.153,4.286,1.145,.117,bronze);
      a.block(0,7.493,1.218,4.094,.98,.061,0x56352e);
      inscription(b);
      b.panel([[-.261,6.408],[-.172,5.596],[.172,5.596],[.261,6.408]],1.317,.147,trim);
      shield(b,0,6.101,1.395,.166);
      for(const k of pair){
        const u=k*3.185;
        laurel(b,u,7.521,1.219,.421);
        shield(b,u,7.572,1.225,.195);
        b.block(u,3.084,1.178,.913,3.756,.203,wine);
        b.panel([[u-.455,1.238],[u, .789],[u+.455,1.238]],1.176,.199,wine);
        for(const j of pair){
          const p=u+j*.628;
          b.block(p,.923,1.175,.512,.612,.58,stone);
          b.drum(p,1.269,1.212,.186,.244,.191,marble,8);
          b.drum(p,3.441,1.214,.157,.194,4.226,trim,10);
          capital(b,p,5.713,1.211,.191);
          b.block(p,6.172,1.159,.544,.392,.492,marble);
          b.block(u+j*.356,3.198,1.283,.048,3.39,.031,brass);
        }
        shield(b,u,4.34,1.296,.369);
        for(let i=0;i<3;i++)b.block(u+(i-1)*.199,2.12,1.28,.116,i===1?.93:.566,.058,brass);
        b.block(u,3.092,1.478,.139,.185,.52,bronze);
        s.lamps.drum(u,3.271,1.718,.122,.083,.383,0xffd570,6);
        for(const j of pair)b.drum(u,3.276+j*.207,1.718,.153,.143,.078,bronze,6);
        s.glow(u,3.323,1.744);
      }
      for(let i=-13;i<=13;i++)
        b.block(i*.307,6.312,1.167,.167,.162,.211,i%2?trim:marble);
    });
  },{yaw,y});
  w.floors.push({x,z,ry:yaw,w:8.784,d:2.878,top});
  w.observation={gallery:{x,z,y:top}};
  w.lootSpots.push({...w.observation.gallery,type:'coins'});
}
