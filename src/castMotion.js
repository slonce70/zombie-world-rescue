// Геометрія ніг із tools/character-lab/build_cast.py. Довжина стегна й гомілки
// однакова, тож проведена через середину згину вісь задає напрям до стопи.
const SOLE = .14;
const joints = new WeakMap();

function bends(skeleton) {
  let names = joints.get(skeleton);
  if (!names) {
    names = Object.create(null);
    for (const bone of skeleton.bones) names[bone.name] = bone;
    joints.set(skeleton, names);
  }
  return names;
}

function step(hip, knee, foot, axis, bend, toe, pitch) {
  hip.rotation.x = axis + bend * .5 - pitch;
  knee.rotation.x = -bend;
  foot.rotation.x = bend * .5 - axis + toe;
}

// Виклик після основної пози updateRig. Поворот тіла, фаза й зовнішній імпульс
// приземлення належать грі. Додаткові кістки змінюють тільки візуальну позу.
export function applyBends(rig, opts = rig.anim) {
  if (!rig.skeleton) return;
  const j = bends(rig.skeleton);
  if (!j.kneeL) return;
  const a = rig.anim, mode = a.mode, phase = a.phase;
  const moving = mode === 'run' || mode === 'walk' || (mode === 'aim' && a.speed > .3);
  const sprint = mode === 'run' || (mode === 'aim' && a.speed > 6);
  const airborne = mode === 'jump' || ((mode === 'aim' || moving || mode === 'idle') && opts.grounded === false);
  const land = Math.max(0, 1 - (a.extSquash || 1));
  const wave = Math.sin(phase), lift = Math.cos(phase);
  const pitch = rig.body.rotation.x;
  const royal = rig.ztype === 'boss';
  const heavy = rig.ztype === 'tank' || royal, limp = rig.ztype === 'walker';
  if (heavy || limp) {
    // У здорованя ширша опора, у волоцюги більший нахил. Основне гойдання
    // лишаємо плечам, щоб зовнішній край черевика не прорізав землю.
    const roll = moving ? rig.body.rotation.z * (royal ? .949 : .86) : 0;
    rig.body.rotation.z -= roll;
    j.torso.rotation.z = roll;
    // У великій короні король відхиляє голову в протилежний бік.
    if (royal) j.head.rotation.z -= .45 * roll;
  }

  // Під час прицілювання й їзди кисті лишаються на старих точках кріплення.
  if (mode === 'aim' || mode === 'ride') {
    j.elbowL.rotation.x = j.elbowR.rotation.x = 0;
  } else {
    const reach = airborne ? .84 : moving ? (limp ? .34 : sprint ? 1.13 : .55) : mode === 'attack' ? .19 : .23;
    const sway = moving ? lift * .17 : wave * .036;
    j.elbowL.rotation.x = reach + sway;
    j.elbowR.rotation.x = reach - sway;
    j.armL.rotation.x -= (reach + sway) * .52;
    j.armR.rotation.x -= (reach - sway) * .52;
  }

  if (j.pack) {
    // Позитивна відстань від спини під час помаху запобігає перетину з одягом.
    const weight = airborne ? .105 : moving ? .055 : .009;
    j.pack.rotation.x = -weight * (1.1 + Math.cos(phase * 2 - .45)) - land * .45;
    j.pack.rotation.z = wave * weight * .38;
  }

  if (airborne) {
    const rise = Math.tanh((opts.verticalSpeed || 0) * .24);
    step(j.legL, j.kneeL, j.footL, .39, 1.05 + .22 * rise, -.14, pitch);
    step(j.legR, j.kneeR, j.footR, -.34, .89 + .22 * rise, -.33, pitch);
  } else if (moving || mode === 'idle' || mode === 'aim' || mode === 'land') {
    const swing = moving ? wave * (sprint ? .43 : .31) * (heavy ? .76 : limp ? .88 : 1) : 0;
    const stance = .135 + 4.2 * land;
    const arc = moving ? (sprint ? 1.18 : limp ? .9 : .81) * lift * lift : 0;
    const reach = Math.cos(swing) * Math.cos(stance * .5);
    // Волоцюга волочить праву стопу. Для коротшого кроку гомілка мусить
    // зігнутися сильніше, щоб обидві стопи зустріли землю на одній висоті.
    const right = limp ? -.76 * swing : -swing;
    const bend = limp ? 2 * Math.acos(Math.min(1, reach / Math.cos(right))) : stance;
    const rightArc = limp ? arc * .62 : arc;
    step(j.legL, j.kneeL, j.footL, swing, stance + (lift > 0 ? arc : 0), lift > 0 ? -.135 * arc : 0, pitch);
    step(j.legR, j.kneeR, j.footR, right, bend + (lift < 0 ? rightArc : 0), lift < 0 ? -.135 * rightArc : 0, pitch);
    // Висота таза в опорній фазі. Протилежна нога вільна для перенесення.
    // Враховуємо масштаб пружності та нахил корпуса навколо початку координат.
    const support = (j.legL.position.y - SOLE) * reach + SOLE;
    rig.body.position.y = (support - j.legL.position.y * Math.cos(pitch)) * rig.body.scale.y;
  } else {
    // Повертаємо нейтральні кути після зміни режиму, зокрема перед падінням.
    j.kneeL.rotation.x = j.kneeR.rotation.x = 0;
    j.footL.rotation.x = j.footR.rotation.x = 0;
  }
}
