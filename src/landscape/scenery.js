import {Mesh,InstancedMesh,Vector3} from 'three';
import {readModel} from '../cast.js';
import {toonMat} from '../renderkit.js';

// Вершини вікон і ліхтарів мають alpha=0 в Blender. Колір самосвітіння
// зберігається у матеріалі. Жодних нових ламп, сортування чи проходів.
function sceneryPaint(){
  const m=toonMat(0xffffff,0xffac45,.19).clone();
  m.vertexColors=true;
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      totalEmissiveRadiance *= 1.0 - diffuseColor.a;
      diffuseColor.a = 1.0;
    `);
  };
  return m;
}

// Одна відповідь на країну з двома відстанями й окремими рухомими
// частинами. Геометрії належать рівню, однакові вагони ділять буфери.
export const scenerySets={
  UKR:['mill','mill','sails'],
  POL:['railway','engine','coach'],
  TUR:['bosphorus','ferry'],
  FRA:['paris','eiffel'],
  DEU:['convoy','truck','axle','plant'],
  EGY:['guardian','sphinx'],
  CHN:['terracotta','sentinel'],
  ESP:['fiesta','cart','cartwheels'],
  ITA:['fontana','fontana'],
  JPN:['matsuri','fox','taiko'],
  PRT:['atlantic','trawler'],
  SWE:['skald','dragon'],
};

export async function prepareScenery(id){
  const set=scenerySets[id];
  if(!Array.isArray(set))return null;
  const [name,...parts]=set;
  const ctrl=new AbortController();
  const timer=setTimeout(()=>ctrl.abort(),5000);
  try{
    const scene=await readModel('scenery',name,ctrl.signal);
    const library=new Map(),materials=new Set();
    let grid;
    for(const part of parts){
      const pair=[];
      for(let lod=0;lod<2;lod++){
        const key=part+'_'+lod;
        const obj=scene.getObjectByName(key);
        const geo=obj?.geometry,n=geo?.attributes.normal;
        if(!obj?.isMesh||!n||!geo.index||!geo.attributes.color||!obj.material.vertexColors)
          throw Error('Невідома сітка '+key);
        geo.computeBoundingSphere();
        if(!Number.isFinite(geo.boundingSphere.radius)||geo.boundingSphere.radius<=0)
          throw Error('Порожня сітка '+key);
        grid??=obj.scale.x;
        const {position:p,color}=geo.attributes;
        if(!Number.isFinite(grid)||grid<=0||obj.scale.x!==grid||obj.scale.y!==grid||obj.scale.z!==grid||
          p.count!==n.count||p.count!==color.count||color.itemSize!==4||!color.normalized||!n.normalized)
          throw Error('Несумісні атрибути '+key);
        geo.userData.shared=true;
        obj.material.userData.shared=true;
        materials.add(obj.material);
        pair.push(geo);
      }
      library.set(part,pair);
    }
    const items=[],position=new Vector3();
    for(const m of materials)m.dispose();
    materials.clear();
    const material=sceneryPaint();
    materials.add(material);
    return {
      name,items,library,
      night(k){material.emissiveIntensity=.19+k*.67},
      place(parent,part,x=0,y=0,z=0,yaw=0,range=65,instances=1){
        const lods=library.get(part);
        const mesh=instances>1?new InstancedMesh(lods[0],material,instances):new Mesh(lods[0],material);
        mesh.name='scenery/'+part;
        mesh.position.set(x,y,z);
        mesh.scale.setScalar(grid);
        mesh.rotation.y=yaw;
        mesh.castShadow=mesh.receiveShadow=true;
        parent.add(mesh);
        items.push({mesh,lods,range,lod:0});
        return mesh;
      },
      update(eye){
        for(const row of items){
          const {mesh,lods,lod,range}=row;
          mesh.getWorldPosition(position);
          const edge=range+(lod?-4:4);
          const far=(eye.x-position.x)**2+(eye.z-position.z)**2>edge*edge;
          if(Number(far)!==lod){
            mesh.geometry=lods[row.lod=Number(far)];
            mesh.castShadow=!far;
          }
        }
      },
      dispose(){
        items.length=0;
        for(const pair of library.values())for(const geo of pair)geo.dispose();
        library.clear();
        for(const material of materials)material.dispose();
        materials.clear();
      },
    };
  }catch(e){
    ctrl.abort();
    console.warn('Резервне оточення',name,e.message);
    return null;
  }finally{clearTimeout(timer)}
}
