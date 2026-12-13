import {Batch,PI,TAU,pair} from './shapes.js';

const iron=0x304152, gold=0xffb52f, bone=0xffe6a8, pine=0x814323;
const flat=[PI/2,0,0];

// Пружна платформа з двома стрілками в бік тайника. Механіка
// знаходить гравця за тим самим центром, що й кільце на землі.
export function trampoline(world,pad,y,dest) {
  const b=new Batch();
  b.drum(0,.134,0,1.173,1.244,.254,iron,18);
  b.drum(0,.252,0,1.018,1.051,.114,0x1f92bb,18);
  b.ring(0,.256,0,1.161,.152,0xee7124,flat,22,6);
  for(let i=0;i<12;i++){
    const a=TAU*i/12;
    b.block(1.151*Math.sin(a),.378,1.151*Math.cos(a),.112,.065,.256,gold,a);
  }
  if(dest){
    for(const z of [.47,-.119])for(const dir of pair)
      b.beam([.519*dir,.349,z-.296],[0,.349,z+.029],.163,.044,bone);
  }else b.ring(0,.322,0,.534,.069,bone,flat);
  const mesh=b.mesh(world.art.surface,'launch',false);
  mesh.position.set(pad.x,y,pad.z);
  if(dest)mesh.rotation.y=Math.atan2(dest.x-pad.x,dest.z-pad.z);
  world.scene.add(mesh);
  return mesh;
}

// Дошки, обв'язка та запечатана бирка. Розмір ящика дорівнює
// розміру його опори і не залежить від розміру всієї карти.
export function freight(world,size,light) {
  const b=new Batch(),p=world.art.style;
  const wood=light?0xcd8441:0x9b5b28;
  b.block(0,0,0,.893,.886,.897,pine);
  for(let i=0;i<4;i++)b.at(0,0,0,i*PI/2,()=>{
    for(let k=0;k<4;k++)b.block(-.308+.206*k,0,.448,.191,.82,.055,k%2?wood:0xb76e37);
    for(const d of pair){
      b.block(0,.431*d,.449,.975,.109,.081,0xe3aa64);
      b.block(.448*d,0,.457,.109,.79,.087,wood);
    }
    b.block(0,0,.476,.097,1.07,.043,0xf0b869,[0,0,PI/4]);
    b.block(.168,.163,.496,.284,.214,.018,bone);
    b.block(.168,.163,.511,.197,.082,.022,p.accent);
  });
  for(let j=0;j<4;j++)b.block(-.341+j*.227,.46,0,.216,.054,.881,wood);
  for(const d of pair)b.block(.344*d,.48,0,.057,.032,.984,iron);
  const m=b.mesh(world.art.surface,'freight');
  m.scale.setScalar(size);
  return m;
}

// Скриня зі спільною рухомою кришкою. Замок і накладки запікаються
// у сітки двох її частин і не створюють окремого проходу малювання.
export function chest(world,group,lid) {
  const base=new Batch(),top=new Batch();
  const p=world.art.style;
  base.block(0,.402,0,1.804,.778,.987,iron);
  for(let i=0;i<4;i++)base.block(0,.153+.164*i,0,1.818,.146,1.019,pine);
  base.block(0,.102,0,1.861,.115,1.086,gold);
  base.block(0,.74,0,1.854,.089,1.075,gold);
  top.block(0,.121,-.5,1.877,.224,1.104,p.wood);
  top.block(0,.264,-.5,1.812,.129,1.049,p.accent);
  for(const d of pair){
    const x=d*.697;
    base.block(x,.418,0,.151,.75,1.096,iron);
    top.block(x,.167,-.5,.165,.369,1.139,iron);
    for(let j=0;j<3;j++)base.oval(x,.174+.236*j,-.56,.048,.048,.03,gold,7);
    top.block(0,.238,-.5+.55*d,1.869,.094,.069,gold);
    base.block(.928*d,.466,0,.073,.15,.609,iron);
  }
  top.drum(0,-.021,-1.088,.199,.204,.128,gold,8,flat);
  top.block(0,-.014,-1.156,.151,.151,.045,p.accent,[0,0,PI/4]);
  for(let i=0;i<5;i++){
    const a=TAU*i/5;
    top.block(.124*Math.sin(a),.338,-.5+.124*Math.cos(a),.082,.044,.246,gold,a);
  }
  group.add(base.mesh(world.art.surface,'chest'));
  lid.add(top.mesh(world.art.surface,'lid'));
  lid.position.set(0,.8,.5);
  group.add(lid);
}
