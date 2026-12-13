// Фінальна сцена кожної країни. Усі декорації мають локальний +Z
// до гравця. Розвертаємо сцену до кінця дороги ще до побудови рельєфу.
import {PI,TAU,pair,roof,gable,windowFrame} from './shapes.js';
import {lantern} from './towers.js';
import {shield} from './north.js';
import {t} from '../i18n.js';

const iron=0x323447, slate=0x606580, dark=0x392239,oak=0x794329,wood=0xb8723c;
const gold=0xf8b12b, cream=0xffe6aa, white=0xfff4da, ruby=0xe03132, wine=0x91253b;
const snow=0xe3f6ff,glacier=0x80daf9, cobalt=0x185397, teal=0x0a8e94, green=0x288057;
const front=[PI/2,0,0],side=[0,0,PI/2];

function medallion(b,r,paint,edge,n=16){
  b.drum(0,.026,0,r,r,.092,paint,n);
  b.ring(0,.053,0,r*.947,.089,edge,front,n,5);
  b.ring(0,.061,0,r*.785,.068,edge,front,n,5);
}

function fan(s,x,y,z,r){
  const b=s.detail;
  for(let i=0;i<14;i++){
    const a=TAU*i/14;
    b.oval(x+Math.sin(a)*r*.676,y+Math.cos(a)*r*.676,z,r*.178,r*.384,.139,i%2?gold:0xffe23c,6,[0,0,-a]);
  }
  b.drum(x,y,z+.055,r*.469,r*.47,.304,oak,12,front);
  s.lamps.drum(x,y,z+.222,r*.184,r*.185,.068,0xffcf56,12,front);
}

function sunny({s,b,q,pillar,r}){
  // Січ. Дерев’яні башти, гострий частокіл і стяги короля.
  for(const d of pair){
    for(const a of [.629,2.4])pillar(d*a,2.237,8.69,()=>{
      b.block(0,2.091,0,3.55,4.914,3.55,wood);
      for(const side of pair)for(const z of pair)q.drum(1.686*side,2.479,1.685*z,.184,.22,5.422,oak,8);
      b.block(0,4.545,0,4.44,.335,4.44,oak);
      b.block(0,5.233,0,3.897,1.192,3.897,cream);
      for(let j=0;j<4;j++)s.at(0,0,0,j*PI/2,()=>{
        windowFrame(q,s.lamps,0,5.21,1.973,1.031,.578,oak,0xffd752);
        for(let i=0;i<7;i++)q.block(i*.568-1.699,4.218,1.802,.174,.531,.523,oak);
      });
      roof(b,0,5.994,0,4.852,4.852,2.971,.078,0x96442b,oak);
      q.drum(0,9.43,0,.065,.09,1.85,dark,7);
      q.block(.812,9.981,0,1.572,.468,.094,cobalt);
      q.block(.812,9.521,0,1.572,.468,.094,gold);
      b.block(0,2.441,1.826,1.731,3.631,.114,0x75254b);
      q.block(0,1.041,1.926,1.734,.18,.116,gold);
      fan(s,0,2.825,2.131,.813);
    });
    for(const start of [1.046,1.685,2.962]){
      const n=start===2.962?3:5;
      for(let i=0;i<n;i++)pillar(d*(start+(i-(n-1)*.5)*.045),.512,3.973,()=>{
        const h=2.399+(.72*(i%2));
        b.drum(0,h*.5-.193,0,.456,.577,h+.394,i%2?wood:oak,8);
        b.drum(0,h+.269,0,.036,.461,.688,cream,8);
        q.drum(0,h-.454,0,.494,.515,.165,iron,8);
      });
    }
  }
  // Пелюстки слугують помітною міткою центру.
  b.drum(0,.003,0,r*.116,r*.116,.138,oak,14);
  for(let i=0;i<16;i++)b.at(0,0,0,TAU*i/16,a=>a.oval(0,.06,r*.174,r*.035,.051,r*.068,i%2?gold:0xffd437,6));
}

function frost({s,b,q,l,pillar,r}){
  // Снігова корона. Два крила з крижин замість суцільного муру.
  medallion(b,r*.418,0x99dbf3,snow,12);
  for(let i=0;i<6;i++)b.at(0,0,0,i*PI/3,a=>{
    a.block(0,.091,r*.16,.263,.056,r*.314,snow);
    for(const d of pair)a.block(d*.748,.106,r*.191,.214,.057,2.168,snow,d*.846);
  });
  for(const d of pair){
    for(const [i,t] of [.651,1.211,1.817,2.315,2.671].entries()){
      const height=[4.7,3.4,5.7,7.8,9.1][i];
      pillar(d*t,1.961,height,()=>{
        for(let j=-1;j<=1;j++){
          const h=height*(j===0?1:j<0?.622:.74);
          const paint=[0x98caef,0x63cade,snow][j+1];
          b.drum(j, h*.33-.219,0,.684,1.047,h*.793,paint,6,[0,0,-j*.224]);
          b.drum(j*(1+h*.081),h*.814,0,.023,.752,h*.427,j===0?glacier:snow,6,[0,0,-j*.224]);
          if(!j)l.drum(0,h*.752,0,.676,.718,.152,0x83f3ff,6);
        }
        b.oval(0,.179,0,2.267,.482,1.921,snow);
      });
    }
  }
  pillar(PI,2.893,11.86,()=>{
    b.drum(0,3.196,0,2.463,2.985,7.125,0x86a2cb,8);
    b.drum(0,6.879,0,2.717,2.716,.512,snow,8);
    b.drum(0,7.904,0,2.361,2.351,2.256,cobalt,8);
    for(let i=0;i<8;i++)s.at(0,0,0,TAU*i/8,()=>{
      windowFrame(q,l,0,7.879,2.173,.785,1.169,iron,0xffce6d,true);
      q.drum(0,6.103,2.393,.156,.085,1.319,glacier,6);
    });
    b.drum(0,10.504,0,.163,3.163,3.826,snow,8);
    b.drum(0,12.668,0,.139,.188,1.061,gold,7);
    b.drum(0,4.173,2.566,1.358,1.366,.352,cobalt,12,front);
    q.ring(0,4.173,2.741,1.346,.121,gold);
    for(let i=0;i<6;i++)q.at(0,4.173,2.814,[0,0,i*PI/3],p=>{
      p.block(0,.542,0,.138,1.119,.116,snow);
      for(const d of pair)p.block(d*.149,.805,.045,.099,.498,.087,glacier,[0,0,-d*.728]);
    });
  });
}

function works({s,b,q,l,pillar,r}){
  // Виробничий двір. Рейкові ферми, зубчасті колеса й оглядові вікна.
  b.block(0,.012,0,r*.844,.107,r*.612,slate);
  for(const d of pair){
    b.block(d*r*.385,.081,0,.176,.039,r*.583,gold);
    for(let i=-5;i<=5;i++)q.block(i*r*.061,.095,d*r*.272,.441,.067,1.276,gold,.522);
    for(const a of [.817,1.534,2.649])pillar(d*a,1.945,a>2?12:6.4,()=>{
      b.block(0,1.497,0,3.001,3.349,2.994,0x9f4f3d);
      b.block(0,3.05,0,3.351,.357,3.353,iron);
      for(let i=0;i<4;i++)s.at(0,0,0,i*PI/2,()=>{
        windowFrame(q,l,0,1.632,1.512,1.627,1.411,iron,0xff9348);
        q.block(-1.345,1.412,1.442,.263,3.313,.291,0xf1ae6d);
      });
      if(a>2){
        b.drum(0,7.177,0,.799,1.159,8.235,0xb8522b,12);
        for(let i=0;i<4;i++)b.drum(0,5.539+i*1.516,0,1.082-i*.066,1.111-i*.066,.516,cream,12);
        b.drum(0,11.116,0,1.031,1.1,.438,iron,12);
        l.drum(0,11.551,0,.915,.919,.211,0xff503b,9);
      }else{
        b.drum(0,4.467,0,1.072,1.076,2.401,0x236682,12);
        b.oval(0,5.708,0,1.106,.788,1.106,iron);
        for(const y of [3.578,5.66])b.drum(0,y,0,1.141,1.15,.139,gold,12);
        b.ring(0,3.74,1.185,1.062,.193,iron);
        for(let i=0;i<10;i++)q.at(0,3.74,1.188,[0,0,i*TAU/10],o=>{
          o.block(0,1.173,0,.289,.416,.321,gold);
          if(!(i%2))o.block(0,.465,0,.091,.949,.136,iron);
        });
      }
    });
  }
  const span=r*.715;
  const z=-r*.697;
  for(const d of pair){
    b.block(0,8.713+d*.64,z,span+.362,.244,1.187,iron);
    b.block(0,8.71+d*.654,z+.634,span+.441,.114,.09,gold);
  }
  for(let i=0;i<13;i++)b.beam([-span/2+span*i/13,8.711+(i%2?.588:-.588),z],
    [-span/2+span*(i+1)/13,8.711+(i%2?-.588:.588),z],.196,.244,iron);
  b.block(0,8.634,z+.726,2.809,1.4,.375,iron);
  l.block(0,8.637,z+.944,2.211,.624,.131,0xff9a25);
}

function gardens({s,b,q,l,pillar,r}){
  // Перголи лавандового саду і павільйон з вигнутим дахом.
  for(const d of pair){
    for(let k=0;k<4;k++){
      const a=.748+k*.489;
      pillar(d*a,1.757,4.263,()=>{
        b.drum(0,.204,0,1.821,1.578,.688,cream,10);
        b.drum(0,.639,0,1.91,1.91,.222,white,10);
        b.oval(0,1.36,0,1.818,.923,1.522,green,9);
        for(let i=0;i<13;i++){
          const u=Math.sin(i*2.39),v=Math.cos(i*2.39);
          q.oval(u*1.422,1.856+.181*(i%3),v*1.311,.41,.534,.369,i%3?0xaa7adf:0x835dbb,6);
        }
        if(k%2===0){
          q.drum(0,2.626,0,.083,.176,4.566,iron,8);
          l.oval(0,4.847,0,.388,.63,.388,0xffdf8b);
          b.drum(0,5.446,0,.066,.544,.466,iron,8);
        }
      });
    }
  }
  pillar(PI,5.026,9.79,()=>{
    b.drum(0,.616,0,5.536,5.537,1.558,cream,10);
    b.drum(0,1.492,0,5.687,5.687,.347,white,10);
    for(let i=0;i<10;i++)s.at(0,0,0,TAU*i/10,()=>{
      b.drum(0,3.932,5.008,.176,.233,4.752,iron,9);
      q.drum(0,2.014,5.003,.411,.421,.711,gold,9);
      q.drum(0,5.949,5.017,.416,.313,.552,gold,9);
      b.arch(1.48,4.641,4.588,1.422,.183,.249,green,9,.959);
      q.oval(1.446,5.954,4.781,.491,.498,.456,i%2?0xee6a85:0xe37cde,7);
    });
    b.drum(0,6.296,0,5.904,5.893,.424,iron,10);
    b.drum(0,7.464,0,2.347,6.218,2.181,0x32527f,10);
    b.drum(0,9.087,0,.181,2.458,1.597,iron,10);
    l.oval(0,4.536,0,.721,1.149,.721,0xffce64);
    q.drum(0,5.725,0,.072,.062,.987,iron,8);
    b.oval(0,9.946,0,.293,.51,.293,gold);
  });
  for(let i=0;i<8;i++)b.at(0,0,0,i*PI/4,p=>{
    p.oval(0,.051,r*.172,.842,.06,r*.108,i%2?cream:0xc491f3,8);
  });
}

function anchorage({b,q,l,pillar,r}){
  // Кістяк старого вітрильника. Шпангоути тягнуться від піску догори.
  for(const d of pair){
    for(let j=0;j<5;j++){
      const a=1.114+j*.293;
      pillar(a*d,1.129,5.977,()=>{
        const h=3.715+Math.abs(2-j)*1.084;
        b.beam([0,-.339,.52],[0,.979,-.451],.576,.593,oak);
        b.beam([0,.792,-.423],[0,h-.121,-1.301],.579,.738,wood);
        b.block(0,h,-1.312,.837,.286,.789,cream);
        q.beam([0,h-.104,-1.323],[1.488,h-1.016,-.914],.156,.277,oak);
      },.714);
    }
    // Такелаж і уламки обшивки об’єднують шпангоути старого корабля.
    for(let j=0;j<4;j++){
      const anchor=t=>{
        const a=1.114+(j+t)*.293;
        return [r*.714*d*Math.sin(a),0,r*.714*Math.cos(a)];
      };
      for(let row=0;row<3;row++){
        const point=t=>{
          const [x,,z]=anchor(t),h=.89+row*.459;
          const k=1+(.431+h*.196)/(.714*r);
          return [x*k,h,z*k];
        };
        q.beam(point(0),point(1),.294,.441,row===2?teal:oak);
      }
      const tie=t=>{
        const [x,,z]=anchor(t);
        const k=1+1.285/(.714*r);
        return [x*k,3.57+Math.abs(2-j-t)*1.084-2.389*t*(1-t),z*k];
      };
      for(let i=0;i<4;i++)q.beam(tie(i/4),tie(i/4+.25),.069,.069,cream,6);
      if(j%2){
        const [x,h,z]=tie(.5);
        q.ring(x,h-.537,z,.611,.141,ruby,d*(1.114+(j+.5)*.293));
      }
    }
    pillar(.549*d,1.428,3.145,()=>{
      b.drum(0,.629,0,1.255,1.55,1.743,oak,9);
      b.drum(0,1.71,0,1.437,1.441,.441,teal,9);
      b.drum(0,2.073,0,.731,.864,.327,cream,8);
      l.drum(0,2.593,0,.515,.682,.841,0xff9641,8);
      b.drum(0,3.219,0,.093,.963,.418,wine,8);
    });
  }
  pillar(PI,3.373,6.536,()=>{
    for(let j=0;j<4;j++)b.block(0,.544+j*.882,0,8.172+j*.783,1.051,2.903,j===2?teal:oak);
    b.block(0,3.986,0,11.116,.271,3.18,cream);
    for(let j=0;j<10;j++)q.block(j*.974-4.414,3.394,1.486,.116,1.134,.221,wood);
    b.drum(0,8.828,0,.139,.336,14.427,oak,10);
    b.block(0,13.775,0,10.416,.216,.298,wood);
    for(let i=0;i<9;i++){
      const color=i%2?white:0xb6292f;
      for(let j=0;j<5;j++){
        const a=PI*j/5,c=PI*(j+1)/5;
        const t=-4.5+i;
        const a0=[t,13.65-1.433*j,1.322*Math.sin(a)+.328];
        const a1=[t,13.65-1.433*(j+1),1.322*Math.sin(c)+.328];
        const v=a=>[a[0]+1.006,a[1],a[2]];
        b.face([a1,v(a1),v(a0),a0],color);
        b.face([a0,v(a0),v(a1),a1],color,.83);
      }
    }
    for(const d of pair){
      b.beam([d*4.876,4,0],[0,15.46,0],.078,.078,dark);
      q.ring(d*3.456,2.48,1.669,.527,.124,gold);
      q.drum(d*3.456,2.48,1.532,.471,.477,.139,iron,12,front);
    }
    b.block(1.591,15.398,0,3.29,1.297,.113,ruby);
  });
  b.ring(0,.057,0,r*.287,.083,cream,front,32);
  for(let j=0;j<8;j++)b.at(0,0,0,j*PI/4,p=>{
    const len=r*(j%2?.186:.314);
    p.face([[-.83,.098,0],[0,.098,len],[0,.098,0]],teal);
    p.face([[0,.098,0],[0,.098,len],[.83,.098,0]],cream);
  });
}

function bazaar({s,b,q,l,pillar,r}){
  // Двір з мозаїкою і двома черепичними куполами.
  b.block(0,.01,0,r*.951,.094,r*.951,0xf1cd92);
  for(let i=0;i<8;i++)b.at(0,0,0,i*PI/4,p=>{
    p.block(0,.076,r*.307,r*.113,.039,r*.113,teal,PI/4);
    p.block(0,.099,r*.307,r*.063,.023,r*.063,white,PI/4);
  });
  for(const d of pair){
    for(const a of [.639,1.839])pillar(d*a,1.914,9.3,()=>{
      b.drum(0,2.4,0,1.377,2.041,5.156,0xffcb95,10);
      b.drum(0,5.1,0,1.977,1.989,.596,brick,10);
      for(let i=0;i<8;i++)s.at(0,0,0,TAU*i/8,()=>{
        windowFrame(q,l,0,4.017,1.396,.563,1.026,oak,0xffb74b,true);
      });
      b.drum(0,6.17,0,.831,1.003,2.085,cream,10);
      b.drum(0,8.489,0,.081,1.182,2.881,teal,10);
      b.oval(0,10.043,0,.206,.353,.206,gold);
    });
    pillar(d*2.568,3.664,9.663,()=>{
      b.drum(0,3.063,0,3.471,3.532,6.426,cream,8);
      b.drum(0,6.23,0,3.913,3.916,.502,brick,8);
      b.oval(0,6.483,0,3.58,3.126,3.58,teal,14);
      q.drum(0,9.812,0,.061,.101,1.432,gold,7);
      q.ring(0,10.933,0,.522,.121,gold);
      for(let i=0;i<8;i++)s.at(0,0,0,i*PI/4,()=>{
        b.block(0,2.332,3.21,1.847,4.552,.212,wine);
        q.arch(0,3.64,3.33,.845,.336,.304,[white,brick],11,1.281);
        lantern(s,0,3.32,3.561,.37);
        b.block(-1.217,2.875,3.179,.197,5.764,.329,brick);
      });
    });
  }
  b.drum(0,.096,0,r*.15,r*.15,.067,teal,8,PI/8);
  b.drum(0,.127,0,r*.115,r*.115,.041,cream,8);
  b.drum(0,.149,0,r*.074,r*.074,.041,cobalt,8);
}

function fjord({s,b,q,l,pillar,r}){
  // Кам’яне коло на льоду. На кожній стелі — власний різьблений знак.
  for(let j=1;j<=9;j++){
    const a=TAU*j/10, tall=j===5?9.163:3.98+Math.sin(j*6.831)*1.716+(j%3)*1.1;
    pillar(a,1.846,tall,()=>{
      b.panel([[-1.583,-.679],[1.582,-.679],[1.25,tall-.841],[.291,tall],[-1.296,tall-.671]],0,1.946,0x535f7e);
      b.panel([[-1.333,tall-.859],[1.281,tall-.921],[1.251,tall-.547],[.326,tall+.18],[-1.193,tall-.338]],0,2.018,snow);
      l.beam([0,1.446,1.011],[0,tall-.978,1.011],.151,.153,0x72fbee);
      for(let i=0;i<3;i++){
        const d=(j+i)%2?1:-1,y=tall-1.491-i*.591;
        l.beam([0,y,1.031],[d*.619,y+(j%3===1?-.464:.437),1.031],.139,.139,0x74e1f3);
      }
      b.oval(0,.161,0,2,.451,1.61,snow);
      shield(q,.726,1.196,1.197,.799,j%2?ruby:teal);
      if(j===5)for(const d of pair){
        const horn=[[d*1.186,tall-1.401,0],[d*2.938,tall-.449,0],[d*3.693,tall+.361,0],[d*3.941,tall+1.692,0]];
        for(let i=0;i<3;i++)b.beam(horn[i],horn[i+1],.76-i*.213,.953-i*.318,cream,8);
      }
    });
  }
  b.drum(0,.009,0,r*.51,r*.51,.113,0x9ed3ea,14);
  for(let i=1;i<9;i++){
    const a=TAU*i/9;
    b.at(0,0,0,a,p=>{
      const end=r*(i%2?.227:.31);
      p.beam([1,.079,r*.455],[0,.079,end],.143,.025,snow);
      p.beam([0,.079,end],[1.622,.079,end-1.134],.099,.028,0xdfffff);
      p.beam([0,.079,end],[-.443,.079,end-1.02],.068,.022,snow);
    });
  }
}

function desert({s,b,q,l,pillar,r}){
  const sun=0xe99537,sand=0xdfa055,navy=0x164254;
  // Довгий процесійний двір із пілонами звернений до оази.
  for(const d of pair){
    for(const a of [.698,1.177,1.667,2.124])pillar(d*a,1.547,8.931,()=>{
      b.block(0,.165,0,2.991,1.233,2.891,sand);
      b.drum(0,3.748,0,.788,1.297,6.363,cream,12);
      b.drum(0,7.435,0,1.631,.833,1.221,teal,12);
      b.block(0,8.193,0,3.121,.514,3.254,sand);
      for(let i=0;i<4;i++)b.drum(0,1.024+i*.314,0,1.316-i*.019,1.362-i*.019,.196,i%2?navy:teal,12);
      for(let i=0;i<8;i++)q.block(0,2.648+i*.511,.964-i*.027,.354,.316,.169,i%2?sun:navy,[0,0,PI/4]);
      q.drum(0,6.693,0,.912,.944,.294,gold,12);
    });
    pillar(2.806*d,3.865,10.989,()=>{
      b.panel([[-3.973,-.738],[3.973,-.738],[3.107,10.157],[-3.107,10.157]],0,4.986,sand);
      for(let j=0;j<4;j++)b.block(0,9.842+j*.305,0,6.431+j*.351,.347,5.134+j*.363,j%2?cream:navy);
      b.block(0,5.876,2.549,1.991,6.576,.195,navy);
      for(let i=0;i<5;i++){
        const y=3.492+i*1.176;
        q.block(0,y,2.721,.689,.673,.167,i%2?teal:gold,[0,0,PI/4]);
        l.block(0,y,2.838,.344,.342,.143,0x80eaf7,[0,0,PI/4]);
      }
      for(const sign of pair)q.block(sign*2.444,4.967,2.588,.129,9.773,.139,cream);
      b.block(0,.496,0,8.327,1.472,5.538,navy);
    });
  }
  const span=r*.492,z=-.743*r;
  b.block(0,7.327,z,span+.725,1.589,3.445,navy);
  b.block(0,8.281,z,span+1.233,.391,4.047,gold);
  b.drum(0,7.887,z+1.871,1.796,1.793,.381,navy,18,front);
  l.drum(0,7.875,z+2.118,1.244,1.278,.189,0xff9a32,18,front);
  q.ring(0,7.875,z+2.242,1.325,.136,gold);
  for(let i=0;i<18;i++)b.at(0,0,0,TAU*i/18,p=>{
    p.block(0,.092,r*.297,.692,.057,r*.053,i%2?navy:sun);
  });
  b.drum(0,.037,0,r*.144,r*.144,.072,sun,16);
  b.drum(0,.082,0,r*.09,r*.09,.059,gold,16);
}

function courtOfSumo({s,b,q,l,pillar,r}){
  // Кам’яно-глиняний поміст. Балки сходяться на чотирьох кутах
  // за межами відкритої зони, під дахом залишається місце для камери.
  const span=r*.519, width=2*span;
  b.block(0,.038,0,width+.636,.143,width+.636,0xdab577);
  b.drum(0,.116,0,r*.459,r*.459,.081,0xeccd8e,44);
  b.ring(0,.127,0,r*.449,.163,cream,front,48,5);
  for(const d of pair){
    b.block(d*.981,.171,0,.289,.067,3.885,white);
    for(const sign of pair)pillar(Math.atan2(d,sign),.936,8.991,()=>{
      b.drum(0,4.496,0,.614,.741,9.679,wine,10);
      for(const y of [.418,1.316,7.526,8.387])q.drum(0,y,0,.823,.859,.289,gold,10);
      q.drum(0,5.763,0,.663,.691,2.905,d*sign>0?teal:ruby,10);
      lantern(s,0,5.745,.954,.548,d*sign>0?0xff6939:0xffe6bd);
    },Math.SQRT2*.519);
  }
  for(let i=0;i<4;i++)s.at(0,0,0,i*PI/2,()=>{
    b.block(0,8.834,span,width+3.031,.821,1.152,wine);
    b.block(0,9.366,span,width+4.543,.268,1.442,oak);
    b.block(0,8.556,span+.621,width+3.316,.191,.146,gold);
    for(const d of pair){
      b.beam([span*d,6.753,span],[(span-2.361)*d,8.811,span],.471,.411,wine);
      q.block((span+1.316)*d,7.927,span,1.105,1.671,.633,d>0?teal:ruby);
      q.drum((span+1.316)*d,6.912,span,.398,.554,1.611,d>0?teal:ruby,9);
    }
    const knot=j=>[span*(.227*j-.908),8.173-(1-((j-4)*.25)**2),span];
    for(let j=0;j<8;j++){
      q.beam(knot(j),knot(j+1),.124,.126,oak,6);
      if(j%2){
        const [x,y,z]=knot(j);
        l.block(x,y-.332,z,.334,.764,.074,0xffeda5,[0,0,PI/8]);
      }
    }
  });
  roof(b,0,9.768,0,width+5.006,width+5.006,2.563,.211,0x323758,oak,.956);
  b.block(0,12.436,0,width*.26+1.314,.391,width*.26+1.314,0x283349);
  b.drum(0,13.139,0,.147,.352,1.186,gold,9);
  // Реальна опора для високого стрибка з бонусом.
  const w=s.district.world;
  w.floors.push({x:s.origin.x,z:s.origin.z,ry:s.origin.yaw,w:width+4.997,d:width+4.997,
    top:s.origin.y+9.77,slope:2.563,cap:.211});
}

function audience({s,b,q,l,pillar,r,solid}){
  // Двір імператора. Парадна зала на кам'яній основі та червоні
  // барабани, головна стежка веде до трону по центральній осі.
  const width=Math.min(r*.713,22.293);
  for(const d of pair){
    for(const a of [.713,1.573,2.222])pillar(a*d,1.663,5.636,()=>{
      b.block(0,.613,0,2.513,1.653,2.514,slate);
      b.block(0,1.55,0,2.917,.379,2.977,iron);
      for(const z of pair)q.block(0,2.365,z*.863,.189,2.134,.187,oak);
      b.drum(0,3.447,0,1.454,1.453,1.555,ruby,18,front);
      q.drum(0,3.447,.796,1.334,1.334,.071,cream,18,front);
      q.ring(0,3.447,.862,1.349,.11,gold);
      q.drum(0,3.451,.851,.514,.518,.151,wine,10,front);
      for(let i=0;i<10;i++){
        const v=TAU*i/10;
        l.oval(1.197*Math.sin(v),3.446+1.197*Math.cos(v),.898,.067,.067,.062,0xffac41,5);
      }
      for(const sign of pair){
        b.drum(sign*1.435,3.373,0,.083,.093,5.215,oak,7);
        b.block(sign*1.435,5.225,0,.492,1.622,.111,wine);
        b.block(sign*1.435,5.337,.065,.247,.239,.088,gold,[0,0,PI/4]);
      }
    });
  }
  const z=-.751*r;
  s.at(0,0,z,0,()=>{
    for(let j=0;j<4;j++)b.block(0,.284*j,0,width+2.536-.492*j,.337,6.929-j*.654,slate);
    b.block(0,3.937,0,width,6.025,4.198,wine);
    for(let j=0;j<=6;j++){
      const x=width*(j/6-.5);
      b.drum(x,3.891,2.538,.224,.28,5.648,ruby,10);
      b.drum(x,1.451,2.538,.42,.421,.834,gold,8);
      b.block(x,6.67,2.443,.81,.661,1.241,teal);
      if(j===6)break;
      windowFrame(q,l,x+width/12,3.88,2.152,width/6-.548,3.943,oak,0xff8c35);
      for(let i=-1;i<=1;i++)q.block(x+width/12+i*width/31,3.881,2.277,.112,4.028,.105,oak);
    }
    b.block(0,6.985,0,width+1.234,.589,6.596,teal);
    roof(b,0,7.281,0,width+4.436,9.333,2.013,.663,0xe88724,wine,1.078);
    b.block(0,9.788,0,width*.728+1.261,1.325,6.048,ruby);
    roof(b,0,10.47,0,width*.728+4.676,8.028,2.474,.431,0xf2a128,wine,.739);
    b.block(0,12.971,0,width*.474+2.247,.389,3.477,gold);
    for(const d of pair)lantern(s,d*width*.391,5.314,3.476,.543);
  });
  for(let j=0;j<Math.ceil(width);j++){
    const x=width*((j+.5)/Math.ceil(width)-.5);
    for(const row of [-1,0,1])solid(x,z+row*2.185,1.365,10.337);
  }
  b.block(0,.037,0,r*.738,.117,r*.738,0xcda983,PI/4);
  b.block(0,.1,0,r*.646,.061,r*.646,cream,PI/4);
  b.drum(0,.141,0,r*.204,r*.204,.067,teal,8);
  for(let i=0;i<8;i++)b.at(0,0,0,i*PI/4,p=>p.block(0,.18,r*.173,r*.114,.033,r*.116,gold,PI/4));
}

const designs={UKR:sunny,POL:frost,DEU:works,FRA:gardens,PRT:anchorage,
  TUR:bazaar,SWE:fjord,EGY:desert,JPN:courtOfSumo,CHN:audience};
const brick=0xb65534;

export function courtBase(w){
  if(!w.art||!designs[w.art.id])return null;
  const {x,z,r}=w.layout.arena;
  let bearing=0,dist=Infinity;
  for(const line of w.roads)for(const [u,v] of line){
    const d=(x-u)**2+(z-v)**2;
    if(d<dist&&d>0){dist=d;bearing=Math.atan2(u-x,v-z)}
  }
  return {x,z,r,y:w.groundH(x,z),yaw:bearing};
}

export function countryCourt(w){
  const {x,z,r,y,yaw}=w.finaleGround;
  const c=Math.cos(yaw),n=Math.sin(yaw);
  const design=designs[w.art.id];
  const offset=(u,v)=>[x+c*u+n*v,z-n*u+c*v];
  const origin={x,z};
  w.art.site('court',origin,s=>{
    function solid(u,v,radius,h,ground=0){
      const [px,pz]=offset(u,v);
      w._addCollider(px,pz,radius,y+ground+h,.876*radius);
    }
    function pillar(angle,radius,h,draw,distance=.791){
      const u=Math.sin(angle)*r*distance,v=Math.cos(angle)*r*distance;
      const [px,pz]=offset(u,v);
      if(w.roadDist(px,pz)<radius+2.512||w.inWater(px,pz))return;
      const dy=w.groundH(px,pz)-y;
      s.at(u,dy,v,angle+PI,draw);
      solid(u,v,radius,h,dy);
    }
    design({s,b:s.shell,q:s.detail,l:s.lamps,pillar,r,solid});
  },{y,yaw,range:216});
  if(w.art.id==='JPN'||w.art.id==='CHN'){
    const japan=w.art.id==='JPN';
    const width=japan?r*1.038+.642:r*.738;
    w.floors.push({x,z,ry:japan?yaw:yaw+PI/4,w:width,d:width,top:y+(japan?.149:.126)});
  }
  const [tx,tz]=offset(6.854,r*.848);
  if(w._nearRoad(tx,tz)>2.841&&!w.inWater(tx,tz))w._makeSign(tx,tz,t('НЕБЕЗПЕКА: БОС!'),yaw);
}
