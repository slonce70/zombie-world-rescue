import { PI, pair, gable, windowFrame } from './shapes.js';

const iron=0x323447, ash=0x482935, oak=0x86382b, red=0xad3133;
const brass=0xf6a838, grain=0xb75f31, bone=0xffe6aa, teal=0x15879b;

export function shield(b,x,y,z,r,paint) {
  b.drum(x,y,z,r,r,.169,paint,14,[PI/2,0,0]);
  b.ring(x,y,z+.079,r,.052,brass,0,14);
  for(let i=0;i<4;i++){
    const a=PI*i/2;
    b.block(x+.54*r*Math.sin(a),y+.54*r*Math.cos(a),z+.108,r*.46,r*.466,.064,bone,[0,0,PI/4-a]);
  }
  b.oval(x,y,z+.108,.359*r,.359*r,.241*r,iron,9);
}

function carving(s,x,y,z,sign,k) {
  const b=s.shell,q=s.detail;
  s.at(x,y,z,sign<0?PI:0,()=>{
    b.panel([[-.306*k,0],[.083*k,0],[.614*k,1.128*k],[.236*k,1.351*k]],0,.331*k,grain);
    b.panel([[.196*k,1.343*k],[.605*k,1.599*k],[1.281*k,1.216*k],[1.227*k,.917*k],
      [.627*k,1.082*k],[.514*k,.921*k]],0,.401*k,grain);
    b.panel([[.152*k,1.285*k],[-.317*k,1.928*k],[.5*k,1.562*k]],0,.361*k,brass);
    q.beam([.329*k,.953*k,0],[1.105*k,.702*k,0],.106*k,.284*k,brass);
    for(const side of pair) {
      q.drum(.691*k,1.296*k,.219*k*side,.112*k,.119*k,.075*k,brass,9,[PI/2,0,0]);
      q.drum(.719*k,1.31*k,.253*k*side,.046*k,.049*k,.054*k,iron,8,[PI/2,0,0]);
    }
    for(let i=0;i<3;i++)q.block((.813+i*.166)*k,(.981-i*.043)*k,0,.082*k,.141*k,.197*k,bone);
  });
}

export function longhouse(s,extra) {
  const b=s.shell,q=s.detail;
  const length=8.701+extra;
  const mid=-extra*.5;
  s.at(0,0,mid,PI/2,()=>gable(b,0,3.588,0,length,10.719,3.489,0xdbeaf9,ash,oak));
  b.block(0,7.194,mid,.234,.346,length+.379,grain);
  for(const sign of pair){
    const z=mid+(length*.5-.057)*sign;
    for(const side of pair){
      b.beam([side*5.438,3.471,z],[-side*1.396,8.087,z],.361,.359,ash);
      q.beam([side*5.432,3.719,z+.05*sign],[-side*1.27,8.225,z+.05*sign],.121,.121,brass);
      carving(s,side*1.08,7.673,z,side,.917);
      q.block(side*1.747,4.611,z,.113,2.073,.157,grain);
      q.block(side*3.264,4.177,z,.117,1.213,.171,grain);
    }
    windowFrame(q,s.lamps,0,5.51,z,1.029,1.393,ash,0xff9632,true);
    q.block(0,5.572,z+.134,1.178,.121,.133,brass,[0,0,.801]);
    q.block(0,5.571,z+.144,1.178,.121,.142,brass,[0,0,-.801]);
    s.at(sign*4.538,0,mid,sign*PI/2,()=>{
      for(let j=0;j<9;j++)b.drum(0,.52+j*.342,0,.179,.182,length-.519,
        j%2?0x804332:0x9e503d,8,[0,0,PI/2]);
      for(let j=-2;j<=2;j++){
        const dx=j*(length-1.566)/5;
        if(j%2)windowFrame(q,s.lamps,dx,2.187,.188,1.482,1.277,ash,0xffc767);
        else shield(q,dx,2.321,.209,.751,j===0?red:teal);
        q.block(dx+length/10,1.839,.113,.193,3.614,.268,ash);
        q.block(dx+length/10,3.34,.181,.268,.147,.297,brass);
      }
    });
    // Банкетні лавки вздовж довгих стін, без перешкоди на осі проходу.
    b.block(sign*3.332,.622,mid,1.116,.62,length-3.846,ash);
    b.block(sign*3.329,.976,mid,1.157,.143,length-3.861,grain);
    for(const k of pair)q.block(sign*3.324,1.189,mid+1.846*k,.881,.302,1.271,k<0?teal:red);
    b.block(sign*2.841,3.147,mid,1.185,.247,length-1.029,ash);
    s.lamps.drum(sign*2.764,2.733,mid-extra*.26,.214,.336,.557,0xffad48,9);
  }
  for(const sign of pair){
    q.block(sign*1.728,2.043,3.808,.484,3.712,.495,grain);
    for(let j=0;j<7;j++)q.block(sign*1.728,.77+j*.422,4.063,.207,.206,.091,brass,[0,0,PI*.25]);
    shield(q,sign*3.127,3.463,3.793,.576,sign<0?teal:red);
  }
}

export function longboat(w) {
  const river=w.rivers[0],p=river.pts[1];
  w.art.site('longboat',{x:p[0],z:p[1]},s=>{
    const b=s.shell,q=s.detail;
    for(let i=-8;i<8;i++){
      const section=(j,sign,level)=>{
        const u=j/8;
        return [u*7.243,level+.964*u**4,sign*(1.106+level*.559)*(1-u**4)];
      };
      for(const sign of pair){
        const point=(j,k)=>section(j,sign,k);
        for(let l=0;l<4;l++){
          const a=l*.393-.311,d=a+.397;
          const face=[point(i,a),point(i+1,a),point(i+1,d),point(i,d)];
          b.face(face,l%2?oak:grain);b.face(face.reverse(),ash);
        }
        b.beam(point(i,1.259),point(i+1,1.259),.186,.146,brass);
        const mid=point(i+.5,1.061);
        if(Math.abs(i+.5)<6){
          shield(q,mid[0],mid[1],mid[2]+sign*.122,.349,i%2?teal:red);
          q.beam([mid[0],1.137,mid[2]],[mid[0]+1.086,.092,mid[2]+sign*2.285],.097,.094,ash);
        }
      }
      const a=section(i,-1,.759),c=section(i+1,1,.759);
      b.block((a[0]+c[0])/2,(a[1]+c[1])/2,0,.923,.168,Math.max(.31,c[2]-a[2]),grain);
    }
    for(const side of pair){
      if(w.scenery?.name==='skald')w.scenery.place(s.group,'dragon',side*7.076,1.936,0,side===1?0:PI,72);
      else carving(s,side*7.11,1.62,0,side,1.179);
    }
    b.drum(0,5.061,0,.131,.218,10.152,ash,9);
    b.block(0,9.407,0,9.514,.173,.216,grain);
    const pt=(u,v)=>[u*4.178*(1-.112*v),9.35-v*6.265,1.195*Math.sin(PI*v)+.158*(1-u*u)+.125];
    for(let i=0;i<9;i++)for(let j=0;j<6;j++){
      const u=i/4.5-1,t=j/6;
      const face=[pt(u,t),pt(u+1/4.5,t),pt(u+1/4.5,t+1/6),pt(u,t+1/6)];
      b.face(face,i%2?bone:red);b.face(face.reverse(),i%2?bone:red);
    }
    for(const sign of pair)q.beam([sign*4.248,9.414,0],[sign*6.085,1.559,0],.061,.052,ash);
    s.group.matrixAutoUpdate=true;
    s.animate=t=>{s.group.rotation.x=.043*Math.sin(t*.623);s.group.position.y=river.level+.066*Math.sin(t*.832)};
  },{y:river.level,yaw:-PI/2+.102});
}
