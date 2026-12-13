import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { openBrowserTest } from './_browser.mjs';

const { BASE, page, errors, closeTest } = await openBrowserTest({ context: { serviceWorkers: 'block' } });
try {
  await page.route('**/src/main.js', r => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.goto(`${BASE}/?test&fresh`);
  const result = await page.evaluate(async () => {
    const T = await import('three');
    const { prepareCast, setRigDetail, COUNTRY_ACTORS, prepareCountryActor, releaseCountryActor } = await import('/src/cast.js');
    const { makeHero, makeBoss, makeZombie, cloneRig, setAnim, updateRig, attachHeroGear } = await import('/src/characters.js');
    const { RNG } = await import('/src/utils.js');
    const { COUNTRIES } = await import('/src/countries.js');
    const oldKing = makeBoss('king');
    await prepareCast();
    if (oldKing.cast || makeBoss('frost').cast || makeBoss('iron').cast) {
      throw new Error('Варіанти інших босів або резервна модель короля підмінені');
    }
    const scene = new T.Scene();
    const renderer = new T.WebGLRenderer({ alpha: true });
    renderer.setSize(96, 96, false);
    scene.add(new T.HemisphereLight(0xfff6ee, 0x9eb9ed, 2));
    const camera = new T.OrthographicCamera(-1.4, 1.4, 1.4, -1.4, .1, 50);
    camera.position.set(0, 1.15, -5);
    camera.lookAt(0, 1.15, 0);
    const v = new T.Vector3(), eye = new T.Vector3(), output = [];
    for (const [type, triangles, bytes, boneLimit, id] of [
      ['hero', [13000, 7000, 3000], [650000, 350000, 160000], 32],
      ['runner', [8000, 4000, 1800], [450000, 225000, 105000], 16],
      ['tank', [8000, 4000, 1800], [450000, 225000, 105000], 16],
      ['walker', [8000, 4000, 1800], [450000, 225000, 105000], 16],
      ['king', [13000, 7000, 3000], [650000, 350000, 160000], 13],
      ...Object.entries(COUNTRY_ACTORS).map(([id,name]) => [name, [13000, 7000, 3000], [650000, 350000, 160000], 13, id]),
    ]) {
      const actor = id && await prepareCountryActor(id);
      const boss = !!id || type === 'king';
      const rig = id ? makeBoss(COUNTRIES[id].boss.style, actor) : type === 'hero' ? makeHero('classic') : type === 'king' ? makeBoss('king') : makeZombie(type, new RNG(723));
      if (rig.cast !== type) throw new Error('Включилась резервна модель ' + type);
      if (boss) {
        for (const key of ['height','radius','ztype']) {
          if (rig[key] !== oldKing[key]) throw new Error('Зміна параметрів короля ' + key);
        }
        for (const key of ['scale','belly','armsForward','headR']) {
          if (rig.spec[key] !== oldKing.spec[key]) throw new Error('Зміна параметрів скелета ' + key);
        }
      }
      camera.position.y = boss ? 3.2 : 1.15;
      camera.zoom = boss ? .38 : 1;
      camera.lookAt(0,camera.position.y,0);
      camera.updateProjectionMatrix();
      // Клон уже намальованої моделі не повинен вдруге застосувати позицію
      // та масштаб світу під час прив’язки сітки до нового скелета.
      rig.group.position.x = 8;
      rig.anim.phase = 0;
      updateRig(rig,0);
      rig.group.updateMatrixWorld(true);
      const twin = cloneRig(rig);
      twin.anim.phase = 0;
      updateRig(twin,0);
      twin.group.updateMatrixWorld(true);
      const bounds = new T.Box3().setFromObject(rig.group,true);
      const other = new T.Box3().setFromObject(twin.group,true);
      if (bounds.min.distanceTo(other.min) > .0001 || bounds.max.distanceTo(other.max) > .0001) {
        throw new Error(type + ' · зсунуті вершини клона ' + [bounds.min.x, other.min.x]);
      }
      rig.group.position.x = 0;
      const { skinned, skeleton, group, lods } = rig;
      const bone = (name) => skeleton.getBoneByName(name);
      const heights = [];
      scene.add(group);
      for (const [lod, distance] of [2, 14, 40].entries()) {
        function check(ok, message) { if (!ok) throw new Error(type + ' LOD' + lod + ' · ' + message); }
        setRigDetail(rig, eye.set(0, 1, -distance * (boss ? rig.spec.scale : 1)));
        const geo = skinned.geometry;
        check(rig.lod === lod && rig.skeleton === skeleton && geo === lods[lod], 'перехід без заміни скелета');
        check(skeleton.bones.length <= boneLimit && skeleton.bones.every((b, i) => b !== twin.skeleton.bones[i]),
          'кістки й незалежний клон');
        const { position, normal, skinIndex, skinWeight } = geo.attributes;
        const memory = geo.index.array.byteLength + Object.values(geo.attributes).reduce((s,a) => s+a.array.byteLength, 0);
        const size = new T.Box3().setFromBufferAttribute(position).getSize(v).toArray();
        if (!lod) heights.push(...size);
        check(size.every((x, i) => Math.abs(x/heights[i]-1) < .03), 'габарити ' + size);
        check(memory <= bytes[lod] && geo.index.count/3 <= triangles[lod], 'бюджет геометрії');
        check(geo.index.array.every(i => i < position.count) && skinWeight.itemSize === 4 && skinIndex.itemSize === 4,
          'індекси вершин або число впливів');
        const feet = { footL: [], footR: [] };
        const blends = new Set();
        for (let i=0; i<position.count; i++) {
          check(Math.abs(v.fromBufferAttribute(normal, i).length() - 1) < .001, 'нормаль ' + i);
          let sum = 0;
          for (let j=0; j<4; j++) {
            const b = skeleton.bones[skinIndex.getComponent(i,j)], w = skinWeight.getComponent(i,j);
            check(b?.isBone && w >= 0 && w <= 1, 'ненаявна кістка або некоректна вага');
            sum += w;
            if (w > 0 && w < 1) blends.add(b.name);
            if (w === 1 && feet[b.name] && Math.abs(position.getY(i)) < .001) feet[b.name].push(i);
          }
          check(Math.abs(sum-1) < .001, 'сума ваг не дорівнює одиниці');
        }
        for (const side of ['L','R']) {
          check(blends.has('elbow'+side) && blends.has('knee'+side) && feet['foot'+side].length > 2,
            'немає плавного згину або підошви ' + side);
        }
        const sole = name => Math.min(...feet[name].map(i => skinned.getVertexPosition(i,v).applyMatrix4(skinned.matrixWorld).y));
        function pose(mode, phase, speed) {
          setAnim(rig, mode);
          Object.assign(rig.anim, { phase, speed });
          updateRig(rig,0);
          group.updateMatrixWorld(true);
        }
        pose('idle',0,0);
        check(Math.abs(sole('footL')) < .01 && Math.abs(sole('footR')) < .01,'підошви у спокої');
        if (type === 'king') {
          // Перевіряємо видиму поверхню готової сітки. До переробки живіт
          // проступав спереду, а верхня частина камзола перекривала плащ.
          const visible = (x,y,z) => {
            const origin = new T.Vector3(x,y,z).multiplyScalar(rig.spec.scale);
            const ray = new T.Raycaster(origin,new T.Vector3(0,0,-Math.sign(z)));
            const hit = ray.intersectObject(skinned)[0];
            check(hit, 'промінь не зустрів сітки ' + [x,y,z]);
            return new T.Color().fromBufferAttribute(geo.attributes.color,hit.face.a);
          };
          for (const x of [-.16,.16]) {
            const chest = visible(x,1.22,-2), cloak = visible(x,1.31,2);
            check(chest.g < Math.max(chest.r,chest.b), 'живіт перекриває камзол');
            check(cloak.r > 2*cloak.b, 'камзол перекриває мантію');
          }
          const ruby = visible(0,2.18,-2);
          check(size[1] > 2.34 && ruby.r > ruby.b && ruby.b > ruby.g, 'корона з рубіном');
        }
        renderer.render(scene, camera);
        const { calls, triangles: drawn } = renderer.info.render;
        check(calls === 1 && drawn * 3 === geo.index.count, 'один виклик для всієї сітки');
        const gl = renderer.getContext(), pixels = new Uint8Array(96*96*4);
        gl.readPixels(0, 0, 96, 96, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        check(pixels.some((p,i) => i%4 === 3 && p), 'порожній кадр');
        const twinPose = twin.skeleton.getBoneByName('kneeL').rotation.x;
        let error = 0;
        for (const [mode, speed] of [['walk', 2], ['run', 7]]) {
          for (let i=0; i<10*16; i++) {
            const phase = i*Math.PI/8;
            pose(mode,phase,speed);
            const left = sole('footL'), right = sole('footR');
            const support = Math.cos(phase) > 0 ? right : left;
            error = Math.max(error, Math.abs(support));
            check(error < .02 && Math.min(left,right) > -.02, 'відхилення стоп ' + [phase,left,right]);
            if (i%16 === 0) {
              check(left > .04 && bone('kneeL').rotation.x < -.6 && bone('elbowL').rotation.x > .4,
                'коліно, лікоть або перенесення лівої стопи ' + [bone('kneeL').rotation.x,bone('elbowL').rotation.x,left]);
              if (type === 'hero') check(bone('pack').rotation.x < -.05, 'рюкзак нерухомий');
            }
            if (type === 'walker' && i%16 === 4) {
              function stride(side) {
                const hip = bone('leg'+side).getWorldPosition(v).z;
                return Math.abs(bone('foot'+side).getWorldPosition(v).z - hip);
              }
              check(stride('R') < .86 * stride('L'), 'волоцюга втратив коротший правий крок');
            }
          }
        }
        check(twin.skeleton.getBoneByName('kneeL').rotation.x === twinPose,'фази клона зв’язані');
        if (type === 'hero') {
          Object.assign(rig.anim, { grounded:false, verticalSpeed:5 });
          pose('aim',.7,6);
          check(Math.min(sole('footL'),sole('footR')) > .04,'стопи не підняті в стрибку');
          Object.assign(rig.anim, { grounded:true, verticalSpeed:0, extSquash:.92 });
          pose('aim',0,0);
          check(Math.max(Math.abs(sole('footL')),Math.abs(sole('footR'))) < .02,'приземлення');
          rig.anim.extSquash = 1;
        }
        setAnim(rig,'die');
        rig.dieSpin = .13;
        for (let i=0; i<20; i++) {
          updateRig(rig,.05);
          group.updateMatrixWorld(true);
          for (let j=0; j<position.count; j+=13) {
            check(Number.isFinite(skinned.getVertexPosition(j,v).lengthSq()),'нечислова координата при падінні');
          }
        }
        check(rig.parts.head.getWorldPosition(v).y < .6, 'персонаж не впав');
        output.push({ type, lod, calls, triangles: drawn, bytes: memory, maxContactErrorMm: +(error*1000).toFixed(2) });
      }
      if (type === 'hero') {
        for (const name of ['helmet','vest','sneakers','spacesuit']) {
          const pieces = attachHeroGear(rig,name);
          checkGear(pieces.length > 0 && pieces.every(m => m.parent),name);
          if (name === 'sneakers') checkGear(pieces.every(m => m.parent.name.startsWith('foot')),name);
        }
        checkGear(bone('head').scale.x < .01 && bone('pack').scale.x < .01 && twin.parts.head.scale.x === 1,'скафандр');
      }
      scene.remove(group);
      skeleton.dispose();
      twin.skeleton.dispose();
      if (actor) releaseCountryActor(actor);
    }
    function checkGear(ok,name) { if (!ok) throw new Error('Спорядження · ' + name); }
    renderer.dispose();
    return output;
  });
  assert.deepEqual(errors, []);
  const walkers = result.filter(r => r.type === 'walker');
  assert.equal(walkers.length, 3);
  assert.equal(new Set(result.map(r=>r.type)).size, 16);
  assert.ok(walkers.reduce((sum, r) => sum + r.bytes, 0) <= 314952, 'Сукупний бюджет сіток волоцюги');
  const files = walkers.map(r => new URL(`../assets/cast/walker-${r.lod}.glb`, import.meta.url));
  assert.ok(files.reduce((sum, file) => sum + statSync(file).size, 0) <= 512*1024, 'Бюджет кешу волоцюги');
  console.table(result);
} finally {
  await closeTest();
}
