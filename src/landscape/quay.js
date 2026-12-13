import { PI, pair, gable, windowFrame } from './shapes.js';

const iron=0x203749, wood=0x633831, oak=0x965336, cream=0xf6dfb4, red=0xed482b;
const teal=0x067b8a, brass=0xf2a92d;

export function port(w,half) {
  const hint=w.map.landmarkParams?.pier;
  if(!hint||w.map.art!=='PRT')return;
  const r=w.rivers[0],edge=r.segs[1];
  const z=hint.z-6.517;
  const mid=edge[0]+(z-edge[1])/(edge[3]-edge[1])*(edge[2]-edge[0]);
  const bankX=mid+r.width*half;
  const left=bankX-r.width*.431, right=w.layout.warehouse.x-5.719;
  const top=r.level+1.489;
  w.quay={x:(left+right)*.5,z,left,right,top,w:right-left,d:7.46,ry:0,c:1,s:0,water:r.level};
  w.landings=[{site:{x:left,z},landingX:right,top,bankX}];
}

// Дубові палі, рибальські сіті, будочка кранового і судно біля причалу.
// Горизонтальна площина підтримує пасажира аж до зовнішніх стовпчиків.
export function pier(w) {
  const deck=w.quay, width=deck.w, d=deck.d, top=deck.top;
  w.floors.push(deck);
  w.jetties.push(deck);
  w.art.site('pier',deck,s=>{
    const b=s.shell,q=s.detail,edge=width*.5;
    b.block(0,-.331,0,width,.433,d-.45,wood);
    const n=Math.ceil(width/.496);
    for(let i=0;i<n;i++){
      const x=width*((i+.5)/n-.5);
      b.block(x,-.116,0,width/n-.013,.231,d,[0xbd7447,0xb36a40,0xb6734d,0xc17a4b][i%4]);
      for(const sign of pair)q.block(x,.006,sign*3.041,.041,.013,.047,iron);
    }
    const bays=Math.ceil(width/4.137);
    const beams=width/bays;
    for(const sign of pair){
      const z=sign*(d/2-.175);
      b.block(0,-.265,z,width+.264,.539,.283,oak);
      for(let j=0;j<=bays;j++){
        const x=-edge+j*beams;
        b.drum(x,-1.47,z,.198,.259,4.817,wood,9);
        b.drum(x,.775,z,.223,.223,.291,cream,9);
        q.drum(x,.897,z,.237,.241,.052,teal,9);
        if(!j||j===bays){
          b.drum(x,1.66,z,.113,.132,1.54,teal,8);
          b.drum(x,2.38,z,.367,.399,.146,iron,8);
          s.lamps.drum(x,2.813,z,.241,.32,.747,0xffd77b,7);
          b.drum(x,3.349,z,.081,.451,.306,iron,8);
          s.glow(x,2.833,z,0xffac5b);
          w._addCollider(x+deck.x,z+deck.z,.191,top+3.16,.172);
        }
        if(j>=bays)continue;
        const tie=t=>[x+t*beams,.624-.976*t*(1-t),z];
        for(let i=0;i<5;i++)q.beam(tie(i/5),tie((i+1)/5),.05,.049,cream,5);
        q.beam([x,-1.861,z],[x+beams*.47,-.391,z],.216,.196,oak);
        if(j%2&&! (sign===1&&j===1))q.ring(x,.994,z-sign*.32,.391,.101,red);
      }
    }
    // Кран стоїть із північного боку. Його стріла над водою.
    const bx=-edge+3.253;
    s.at(bx,0,-2.945,.316,()=>{
      b.drum(0,.35,0,.678,.767,.712,iron,9);
      b.drum(0,3.518,0,.274,.368,5.975,oak,10);
      b.beam([0,5.253,0],[-5.563,6.714,0],.356,.391,brass);
      b.beam([0,2.501,0],[-3.861,6.217,0],.291,.264,oak);
      b.beam([0,6.386,0],[-5.557,6.829,0],.051,.051,iron);
      q.drum(-5.323,6.612,0,.391,.391,.223,iron,10,[PI/2,0,0]);
      q.drum(-5.323,5.313,0,.036,.036,2.763,iron,6);
      q.ring(-5.323,3.914,0,.256,.064,brass);
      q.ring(0,1.668,.371,.48,.073,iron);
      b.block(0,4.051,0,.712,.371,.69,teal);
    });
    w._addCollider(deck.x+bx,deck.z-2.945,.661,top+6.318,.46);
    // Відкритий бік сітки видно з настилу.
    const a=width*.189,z=-3.28;
    for(const side of pair)b.block(a+side*2.166,1.331,z,.141,2.911,.172,wood);
    for(const side of pair)for(let k=0;k<18;k++){
      const u=side*(k*.291-2.173);
      const x1=Math.max(-2.154,Math.min(2.154,u));
      const x2=Math.max(-2.154,Math.min(2.154,u-side*1.831));
      q.beam([a+x1,.368+Math.abs(x1-u),z],[a+x2,2.223-Math.abs(x2-u+side*1.831),z],.024,.021,cream);
    }
    for(let i=0;i<9;i++)q.oval(a-2.092+i*.516,2.266,z,.155,.145,.16,i%2?red:cream,6);
  },{y:top});
  // Будка на виступі молу не звужує смугу, якою біжить гравець.
  const hut={x:deck.right-3.398,z:deck.z-5.241};
  w.art.site('port-office',hut,s=>{
    const b=s.shell,q=s.detail;
    b.block(0,-.303,0,5.363,.481,4.055,wood);
    for(const x of pair)for(const z of pair)b.drum(x*2.377,-2.221,z*1.755,.169,.219,4.522,oak,8);
    b.block(0,1.487,0,4.56,3.086,3.46,cream);
    b.block(0,.413,0,4.635,.769,3.49,teal);
    for(let i=-5;i<=5;i++)q.block(i*.385,.44,1.768,.183,.183,.068,cream,[0,0,PI/4]);
    gable(b,0,3.111,0,5.379,4.035,1.109,red,iron,cream);
    for(const side of pair)windowFrame(q,s.lamps,side*1.01,1.874,1.743,1.366,1.196,iron,0xffd16a,true);
    q.ring(0,2.991,1.968,.4,.117,red);
    q.block(0,3.445,0,.116,3.911,.129,wood);
    q.block(-.716,5.029,0,1.441,.777,.061,red);
    q.block(-.281,5.024,.061,.567,.796,.067,teal);
  },{y:top});
  for(let i=-1;i<=1;i++)w._addCollider(hut.x+1.159*i,hut.z,1.716,top+3.161,1.67);
  fishingBoat(w,deck);
}

function fishingBoat(w,deck) {
  const x=deck.left+2.747,z=deck.z+6.992;
  w.art.site('trawler',{x,z},s=>{
    if(w.scenery?.name==='atlantic'){
      w.scenery.place(s.group,'trawler',0,0,0,0,77);
    }else{
      const b=s.shell,q=s.detail;
      // Шпангоути зменшуються до носа, руно борту піднято над хвилею.
      const hull=[[-5.48,.06,1.932],[-4.341,1.422,1.594],[-2.192,1.946,1.439],
        [1.459,1.921,1.371],[3.411,1.594,1.417],[4.082,1.294,1.483]];
      for(let i=1;i<hull.length;i++){
        const lo=hull[i-1],hi=hull[i];
        for(const sign of pair){
          const at=(p,h)=>[p[0],h*p[2],p[1]*(.675+h*.334)*sign];
          const strips=[[-.217,.312,red],[.312,.836,teal],[.836,1,cream]];
          for(const [a,d,paint] of strips){
            const pts=[at(lo,a),at(hi,a),at(hi,d),at(lo,d)];
            b.face(pts,paint);b.face(pts.reverse(),paint);
          }
          b.beam(at(lo,1),at(hi,1),.177,.194,wood);
        }
        b.face([[lo[0],lo[2]-.131,lo[1]],[hi[0],hi[2]-.131,hi[1]],
          [hi[0],hi[2]-.131,-hi[1]],[lo[0],lo[2]-.131,-lo[1]]],oak);
      }
      b.block(4.036,.689,0,.19,1.47,2.553,teal);
      b.block(1.41,2.205,0,2.814,2.142,2.74,cream);
      b.block(1.419,3.717,0,2.536,1.19,2.596,teal);
      b.block(1.413,4.354,0,3.232,.196,3.254,cream);
      for(const sign of pair){
        for(const j of pair)q.block(1.426+j*.588,3.748,sign*1.308,.968,.691,.104,0x263e5a);
        q.ring(1.462,2.599,sign*1.422,.438,.113,red);
        b.block(.091,3.752,sign*.616,.082,.691,.921,0x245069);
        for(const t of [-1.766,.317,2.633]){
          q.oval(t,1.064,sign*1.933,.261,.581,.341,t>0?red:cream,8);
          q.beam([t,1.132,sign*1.933],[t,1.958,sign*1.598],.047,.048,cream);
        }
      }
      b.drum(-1.833,4.839,0,.059,.127,7.625,wood,7);
      b.beam([-1.833,7.416,0],[-1.833,7.416,3.176],.106,.108,wood);
      b.panel([[-1.804,7.774],[-.094,7.934],[-1.804,8.52]],0,.056,red);
      q.beam([-5.197,1.961,0],[-1.829,7.622,0],.039,.042,cream);
      b.drum(1.612,4.956,0,.206,.196,1.236,red,9);
      s.lamps.drum(-1.833,8.683,0,.118,.141,.182,0xffffba,8);
    }
    s.glow(-1.833,8.662,0);
    s.group.matrixAutoUpdate=true;
    s.animate=t=>{
      s.group.position.y=deck.water+.097*Math.sin(1.221*t);
      s.group.rotation.x=.066*Math.cos(.926*t);
      s.group.rotation.z=.038*Math.sin(1.134*t);
    };
  },{y:deck.water,yaw:-.077});
}

// Два павільйони Босфору. Відкритий бік біля судна, за габаритом
// пасажирів, зберігає смугу для посадки на всіх розмірах карти.
export function ferryTerminal(w,deck,returnTrip) {
  const edge=deck.w/2, jade=returnTrip?0xa92934:0x087573;
  const snow=0xfff0d7;
  w.art.site(returnTrip?'rescueShore':'shipDock',deck,s=>{
    const {shell:o,detail:b,lamps:l}=s;
    const bays=Math.ceil(deck.w/4.14);
    for(const dir of pair){
      const z=dir*2.554;
      o.block(0,-.268,z,deck.w+.16,.39,.175,wood);
      b.block(0,-.044,z,deck.w,.079,.089,brass);
      for(let j=0;j<bays;j++){
        const a=-edge+.28+j*(deck.w-.6)/bays,d=(deck.w-.6)/bays;
        if(j>0)o.drum(a,-.937,z,.162,.209,3.669,oak,8);
        o.drum(a,.742,z,.183,.182,.721,jade,8);
        o.drum(a,1.121,z,.213,.228,.128,brass,8);
        if(!j){
          l.drum(a,1.413,z,.139,.171,.484,0xffdb94,8);
          o.drum(a,1.744,z,.046,.258,.206,iron,8);
          s.glow(a,1.405,z);
        }
        const rope=t=>[a+d*t,.779-.951*t*(1-t),z];
        for(let i=0;i<5;i++)b.beam(rope(i*.2),rope(i*.2+.2),.052,.052,cream,6);
        b.beam([a,-1.69,z],[a+d*.46,-.266,z],.163,.169,oak);
        if(!j){
          const x=a+d*.514;
          b.ring(x,.348,z+dir*.148,.347,.101,red);
          for(const j of pair)b.block(x+j*.341,.343,z+dir*.148,.201,.133,.202,snow);
        }
      }
    }
    const gate=edge-.217;
    s.at(gate,0,0,-PI/2,()=>{
      for(const dir of pair){
        const x=dir*2.851;
        o.block(x,1.446,0,.409,5.631,.414,jade);
        o.block(x,.273,0,.658,.862,.642,wood);
        for(const y of [.762,2.724,3.002,4.016])b.block(x,y,0,.504,.124,.498,brass);
        b.beam([x,2.587,0],[x-.954*dir,3.974,0],.202,.202,wood);
        for(const dz of pair){
          const k=dir*2.134;
          b.drum(k,3.511,dz*.379,.046,.058,1.135,brass,7);
          l.oval(k,2.956,dz*.377,.157,.312,.157,0xffc462);
          b.drum(k,3.19,dz*.377,.109,.183,.136,iron,8);
          b.drum(k,2.709,dz*.377,.175,.057,.118,iron,8);
        }
      }
      o.arch(0,2.837,0,2.691,.338,.329,[cream,0xe5a951],19,.435);
      o.block(0,4.186,0,6.291,.264,.461,jade);
      b.block(0,4.356,0,6.42,.09,.624,brass);
      o.block(0,4.416,0,6.77,.102,2.952,wood);
      for(const dir of pair){
        o.block(0,4.701,dir*.762,6.848,.169,1.629,jade,[dir*.351,0,0]);
        for(let i=-6;i<=6;i++){
          b.beam([i*.51,5.086,0],[i*.51,4.544,dir*1.521],.047,.048,brass);
        }
      }
      o.block(0,5.071,0,6.95,.162,.163,iron);
      b.drum(0,5.31,0,.044,.086,.36,brass,7);
      b.ring(0,5.729,0,.304,.085,brass);
      b.oval(0,5.738,0,.098,.098,.098,brass);
    });
  },{y:deck.top,range:96});
}
