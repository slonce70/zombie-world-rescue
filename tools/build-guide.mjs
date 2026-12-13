// Вхідні знімки з живої гри, без мережі. З кореня репозиторію:
// node test/route-atlas.mjs
// ZR_DIR=shots/v810/final node test/_tour-countries.mjs --mobile
// ZR_DIR=shots/v810/art/rings4 node test/_tour-arenas.mjs
// Для порівняння можна зняти v800 в окремому вікні локального сервера:
// ZR_PORT=8980 ZR_DIR=shots/v810/reference node test/_tour-countries.mjs --mobile --arrival
// node tools/build-guide.mjs
import {execFileSync} from 'node:child_process';
import {writeFileSync,readFileSync,existsSync} from 'node:fs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const dest='shots/v810';
const regions=[
 ['UKR','Україна','Село Сонячне','windmill','Млин над заплавою','Річка відділяє в’їзд від села. Три мости ведуть на площу, до млина й уздовж соняшникового поля.','Відчини хлів, виведи трьох мешканців і віднови сигнал. Після оборони площі знайди інструменти й відбудуй центр села.'],
 ['POL','Польща','Крижане депо','railDepot','Станція біля озера','За гірським перевалом лежить замерзле озеро. Від ринку дорога спускається до залізниці. Далі стежка огинає замкові мури.','Запали три вогнища, запусти рятувальний потяг і знайди вхід у крипту. Під землею відкрий карту, щоб побачити план ходів.'],
 ['DEU','Німеччина','Осінній конвой','cityGate','Міська брама','Майстерня, дорога конвою і казарми лежать у різних кварталах. Над червоними кронами видно вежі міської брами.','Причепи трос і відступи до стрілок. Виведи механіків, заведи три вантажівки та захисти браму, доки конвой проходить містом.'],
 ['FRA','Франція','Куля над Парижем','balloon','Майданчик польотів','Вулиця проходить через терасу кав’ярні. За виноградниками видно високу вежу й майданчик для польотів над долиною.','Стрибни на міхах пекарні двічі. Один із балонів шукай усередині кав’ярні. Заправ кулю, піднімися в кошику й дістанься винних льохів.'],
 ['ESP','Іспанія','Фієста повертається','tower','Дзвіниця','Площа свята з’єднує дзвіницю з великим маєтком. У маєтку два поверхи, сходи, галереї й зачинена зала.','Врятуй музикантів і повтори мелодію чотирма ударами. Проведи святковий віз до площі. У маєтку відкрий план поверху, щоб знайти полонених.'],
 ['PRT','Португалія','Маяк Атлантики','pier','Рибальська гавань','Променад із мозаїкою виходить до гавані. На одному боці височіє маяк, на другому тягнуться причали з кранами й човнами.','Розплутай сіті біля трьох буїв. Утримуй кнопку, щоб повернути промінь маяка, і відпусти на зеленій мітці. На причалі впіймай три вантажі.'],
 ['ITA','Італія','Фонтан бажань','plazaFountain','Площа біля фонтану','Між тратторією та ареною лежать канали з п’ятьма мостами. Римська арка стоїть просто над дорогою до акведука.','Збери замовлення кухарів. Вентилі впливають один на одного, тож стеж за рівнем у всіх трьох водогонах. Пролети крізь водяні кільця.'],
 ['TUR','Туреччина','Килими й Босфор','grandBazaar','Великий базар','Ринкові галереї виходять до чайного двору. З вежі видно обидва береги протоки й причали порома.','Поверни килими торговцям, засвіти маяк і звільни склад спецій. Відремонтуй корабель, забери трьох пасажирів і доправ їх на берег.'],
 ['SWE','Швеція','Північне сяйво','longboat','Дракар на льоду','Довгий дім і засніжені причали стоять біля замерзлої затоки. Вітрило дракара видно здалеку навіть у сутінках.','Зігрійся біля вогнища, розтопи кригу біля дверей і виведи людей. Тримайся в рухомому колі сяйва, потім пройди слалом на льоду.'],
 ['EGY','Єгипет','Таємниця піраміди','pyramids','Брама гробниці','Караванна дорога веде від оази на плато зі сфінксом і трьома пірамідами. Велика піраміда має тринадцять уступів.','Знайди дві печатки й переживи засідку біля гробниці. Батут ліворуч від брами допоможе піднятися на п’ятий уступ. На малих вершинах є припаси.'],
 ['JPN','Японія','Сад тисячі ліхтариків','torii','Алея квітучих сакур','Сад перетинають водні канали. Мости ведуть через ворота торії повз алеї сакур до пагоди та двору з барабаном.','Зупинися біля чайного дому та врятуй садівників. Пронеси вогонь через два мости. Якщо він згасне, повернись до останнього ліхтаря. Перестрибуй хвилі барабана.'],
 ['CHN','Китай','Вогні Великої стіни','greatwall','Підйом на мур','Піднятися на мур можна сходами з обох кінців. Між сигнальними вежами можна пройти по гребеню разом із супутниками.','Займи дві плити з напарником або скористайся сувоями. Захищай вогонь чи обери на карті шлях по стіні через три брами. У фіналі розверни вартових.'],
];

const jpg=(name,width=1080)=>{
  const path=dest+'/'+name;
  const bytes=name.endsWith('.jpg')?readFileSync(path):execFileSync('ffmpeg',['-v','error','-threads','1','-i',path,'-vf','scale='+width+':-2','-q:v','3','-frames:v','1','-f','mjpeg','pipe:1']);
  return 'data:image/jpeg;base64,'+bytes.toString('base64');
};
const number=i=>String(i+1).padStart(2,'0');
const atlas=regions.map(([id])=>jpg('atlas/'+id+'.png',736));
const compare=regions.every(([id])=>existsSync(dest+'/reference/'+id+'-start.png'));
const nav=regions.map(([id,country],i)=>`<a href="#${id}"><img src="${atlas[i]}" alt=""><b>${number(i)}</b> ${country}</a>`).join('');
const pages=regions.map(([id,country,title,site,caption,terrain,task],i)=>{
  const at=n=>'final/'+id+'-'+site+'-'+n+'.png';
  return `<section id="${id}">
    <header><a href="#index">↖ Атлас кампанії</a><span>${country}</span><b>${number(i)} / 12</b></header>
    <div class="columns"><article><h2>${title}</h2><p>${terrain}</p><p>${task}</p>
    <figure class="view"><img src="${jpg('final/'+id+'-start.png',1440)}" alt="Вхід у рівень · ${country}"><figcaption>Перший маршрут · мобільне вікно
      ${compare?`<button type="button" aria-pressed="false" data-src="${jpg('reference/'+id+'-start.png',1440)}">Показати v800</button>`:''}</figcaption></figure>
    </article><a class="map" href="#index"><img src="${atlas[i]}" alt="Карта · ${country}"></a></div>
    <div class="frames">${[[at('day'),caption+' · день'],[at('night'),caption+' · ніч'],['art/rings4/'+id+'-rival.jpg','Зустріч на арені']].map(([file,text])=>`<figure><img src="${jpg(file,822)}" alt="${text}"><figcaption>${text}</figcaption></figure>`).join('')}</div>
    <footer><span>Порятунок світу · v810</span><a href="#${regions[(i+1)%12][0]}">Далі · ${regions[(i+1)%12][1]} ↗</a></footer>
  </section>`;
}).join('');
const html=`<!doctype html><html lang="uk"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Порятунок світу · Атлас кампанії</title>
<style>
@page{size:1200px 900px;margin:0}*{box-sizing:border-box}
body{margin:0;background:#06111e;color:#f9f4e3;font:18px/1.45 system-ui,sans-serif;-webkit-print-color-adjust:exact}
section{margin:auto;max-width:1200px;padding:25px 42px 20px;break-after:page;background:#102338}
section:nth-of-type(even){background:#11283c}
header,footer{display:flex;align-items:center;justify-content:space-between;font-size:16px;letter-spacing:.04em}
header{border-bottom:1px solid #37546a;padding-bottom:14px;font-weight:700}
b{color:#ffcb6b}a{color:#72ebcd;text-decoration:none}
footer{color:#b0c9d2;margin-top:22px;border-top:1px solid #37546a;padding-top:15px}
.columns{display:grid;grid-template-columns:55% 43%;align-items:center;justify-content:space-between;min-height:503px}
h1,h2{margin:.25em 0;letter-spacing:-.045em;font-size:45px;line-height:1.04}
h1{font-size:49px}p{color:#d8e6e9;font-size:18px;margin:12px 0}
article p+p{color:#ffdfa1}figure{margin:0;position:relative}
img{display:block;width:100%;border-radius:11px}
.map img{border-radius:50%;clip-path:circle(46%);transform:scale(1.03)}
.view img{max-height:271px;object-fit:contain;background:#081926}
figcaption{color:#aecbd8;font-size:15px;margin-top:6px;line-height:1.25}
.frames{display:grid;grid-template-columns:repeat(3,1fr);gap:17px;margin-top:16px}
.frames img{height:185px;object-fit:cover}
nav{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;text-align:center;margin-top:13px}
nav a{font-size:17px;font-weight:700;color:white;padding:2px}
nav img{width:181px;clip-path:circle(46%);margin:0 auto}
nav b{margin-right:5px}a:hover{color:#ffcb6b}
button{cursor:pointer;background:#164258;border:1px solid #5ccfb1;color:#abfce5;border-radius:8px;font:700 15px system-ui;padding:9px 14px;min-height:44px}
button[aria-pressed=true]{color:#ffdfa1;border-color:#ffc262}
.view figcaption{display:flex;align-items:center;justify-content:space-between;gap:8px}
@media print{section{height:900px}section:last-child{break-after:auto}button{display:none}}
@media screen{figure img{cursor:zoom-in}section{margin-bottom:20px}dialog{padding:0;border:0;background:transparent;max-width:95vw}dialog::backdrop{background:#020a14dc}dialog img{max-height:93vh;object-fit:contain;cursor:zoom-out}}
@media screen and (max-width:950px){section{padding:22px}.columns{display:block}.map img{max-width:460px;margin:10px auto}.view img{max-height:none}nav{grid-template-columns:repeat(3,1fr)}nav img{max-width:100%}.frames img{height:auto}}
@media screen and (max-width:640px){section{padding:16px}nav{grid-template-columns:repeat(2,1fr)}h1,h2{font-size:33px}p{font-size:16px}.frames{display:block}.frames figure{margin-bottom:17px}header,footer,nav a{font-size:13px}}
</style><body><section id="index"><header><b>Порятунок світу</b><span>Вебкампанія · v810</span></header>
<h1>Дванадцять маршрутів</h1><p>Обери країну. У грі торкнися мінікарти або натисни Tab, щоб побачити шлях до наступної цілі.</p><nav>${nav}</nav></section>${pages}
<dialog aria-label="Збільшений кадр"><img alt=""></dialog><script>
const d=document.querySelector('dialog');d.onclick=()=>d.close();
for(const b of document.querySelectorAll('button[data-src]'))b.onclick=()=>{
  const image=b.closest('figure').querySelector('img');
  const before=b.getAttribute('aria-pressed')==='false';
  const alt=b.dataset.src;b.dataset.src=image.src;image.src=alt;
  b.setAttribute('aria-pressed',String(before));
  b.textContent=before?'Повернути v810':'Показати v800';
};
for(const im of document.querySelectorAll('figure img')){
  im.tabIndex=0;im.onclick=()=>{d.firstChild.src=im.src;d.firstChild.alt=im.alt;d.showModal()};
  im.onkeydown=e=>{if(e.key==='Enter')im.click()};
}
</script></body></html>`;
writeFileSync(dest+'/gallery.html',html);
const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:1200,height:900}});
  await page.setContent(html);
  await page.emulateMedia({media:'print'});
  const metrics=await page.evaluate(async()=>{
    await Promise.all([...document.images].filter(im=>im.src).map(im=>im.decode()));
    return [...document.querySelectorAll('section')].map(e=>[e.id,e.scrollHeight,e.scrollWidth]);
  });
  assert.equal(metrics.length,13);
  assert.deepEqual(metrics.filter(([,h,w])=>h>900||w>1200),[]);
  await page.pdf({path:'docs/field-guide-v810.pdf',preferCSSPageSize:true,printBackground:true,tagged:true});
  await page.emulateMedia({media:'screen'});
  await page.setViewportSize({width:390,height:844});
  await page.locator('nav a').first().click();
  await page.locator('#UKR figure img').first().click();
  assert.ok(await page.locator('dialog').isVisible());
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>document.body.scrollWidth),390);
  if(compare)for(const [id] of regions){
    const b=page.locator('#'+id+' button');
    const img=page.locator('#'+id+' .view img');
    const read=()=>img.evaluate(async e=>{await e.decode();return [e.naturalWidth,e.src.length]});
    const initial=await read();
    await b.click();
    assert.notDeepEqual(await read(),initial);
    await b.click();
    assert.deepEqual(await read(),initial);
  }
  console.log('12 маршрутів, 13 сторінок. Порівняння з v800',compare);
}finally{await browser.close()}
