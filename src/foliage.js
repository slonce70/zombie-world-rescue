// Статичні насадження. На відміну від загального InstancedMesh дальній
// ліс не потрапляє в карту тіней цілої країни. Матриці, відтінки й межі
// рослин лишаються тими самими, колайдери створюються один раз у World.
import { InstancedMesh, InstancedBufferAttribute, Sphere } from 'three';

export class Foliage {
  constructor() {
    this.rows = [];
    this.x = this.z = Infinity;
  }

  add(scene, mesh, low, range = 81) {
    if (!mesh.count) return;
    const count = mesh.count;
    const far = new InstancedMesh(low, mesh.material, count);
    far.name = mesh.name + '-far';
    const matrices = mesh.instanceMatrix.array.slice();
    const colors = mesh.instanceColor?.array.slice();
    if (colors) far.instanceColor = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
    far.receiveShadow = mesh.receiveShadow;
    far.castShadow = false;
    far.count = 0;
    this.rows.push({ mesh, far, matrices, colors, range, sides: new Uint8Array(count) });
    scene.add(mesh, far);
  }

  move(x, z) {
    // Поворот камери не викликає перепакування. Зі зміною напрямку руху
    // двометрова смуга запобігає мерехтінню на межі.
    if ((x-this.x)**2 + (z-this.z)**2 < 9) return;
    this.x = x;
    this.z = z;
    for (const { mesh, far, matrices, colors, range, sides } of this.rows) {
      let dirty = false;
      for (let i = 0; i < sides.length; ++i) {
        const d2 = (matrices[16*i+12]-x)**2 + (matrices[16*i+14]-z)**2;
        const cutoff = range + (sides[i] === 1 ? 2 : -2);
        const side = d2 < cutoff * cutoff ? 1 : 2;
        if (sides[i] !== side) {
          sides[i] = side;
          dirty = true;
        }
      }
      if (!dirty) continue;
      mesh.count = far.count = 0;
      for (let i = 0; i < sides.length; ++i) {
        const dest = sides[i] === 1 ? mesh : far;
        const n = dest.count++;
        const out = dest.instanceMatrix.array;
        for (let j = 0; j < 16; ++j) out[16*n+j] = matrices[16*i+j];
        if (colors) {
          const rgb = dest.instanceColor.array;
          for (let j = 0; j < 3; ++j) rgb[3*n+j] = colors[3*i+j];
        }
      }
      upload(mesh);
      upload(far);
    }
  }
}

function upload(mesh) {
  mesh.visible = mesh.count > 0;
  if (!mesh.visible) return;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  // Three не інвалідує загальну сферу після setMatrixAt/зміни count.
  // Без перепобудови зсувається або зникає весь ближній ліс.
  mesh.boundingSphere ??= new Sphere();
  mesh.computeBoundingSphere();
}
