import {readFileSync} from "node:fs";
import {execFileSync} from 'node:child_process';
import { chromium } from 'playwright';
// З кореня, після npm ci і встановлення pandoc та Chromium для Playwright.
const release=execFileSync('pandoc',['-f','gfm','-t','html5','--wrap=none','docs/release-v810.md'],{encoding:'utf8'}).split(/(?=<h2 )/);
const body=execFileSync('pandoc',['-f','gfm','-t','html5','--wrap=none','docs/production-plan.md'],{encoding:'utf8'});
const parts=body.split(/(?=<h2 )/);
const img=(file,type='png')=>'data:image/'+type+';base64,'+readFileSync(file).toString('base64');
const lab=img('docs/benchmarks/walker-lab.png');
const hero=img('docs/benchmarks/cast-team.png');
const local=img('docs/benchmarks/regional.jpg','jpeg');
const arenas=img('docs/benchmarks/opponents.jpg','jpeg');
const first=parts[0].replace(/<h1.*?<\/h1>/,'').replace(/ · <a .*/,'</p>');
const [rules,review]=parts[3].split('</ol>');
const [sequence,upnext]=parts[2].split('</table>');
const [matrix,continuous,entry]=release[3].split(/(?=<h3 )/);
const pages=[
 ['План виробництва','<div class="art"><img src="'+hero+'"></div><h1>Порятунок світу</h1><h3>Специфікація оновлення та правила приймання</h3>'+first+parts[1]+'<div class="stats"><b>12 країн<small>4 розміри карт</small></b><b>27 персонажів<small>81 сітка Blender</small></b><b>117 GLB<small>В офлайн-пакеті</small></b></div>'+upnext],
 ['Черговість і приймання',sequence+'</table>'+rules+'</ol>'],
 ['Базові виміри',parts[4]],
 ['Перший персонаж',parts[5].replace(/ · <a.*?<\/p>/,'</p>')+'<img class="lab" src="'+lab+'"><div class="caption">Одна фаза тієї самої анімації. Зліва показано v790, справа — новий прототип поруч із камерою.</div>'],
 ['Від прототипу до гри',parts[6]+parts[7]],
 ['Україна · прохід місії',parts[8]+parts[9]],
 ['Поведінка та світ',parts[10]+parts[11]+'<h2>Незалежне рев’ю</h2>'+review],
 ['Випуск і звітність',parts[12]],
 ['Збірка v810',release[1]+'<img class="lab" src="'+local+'">'],
 ['Фінальні арени','<h2>Одна кампанія, дванадцять арен</h2><p>Кадри гри у порядку проходження від України до Китаю. У кожної арени свій підхід і центральний майданчик для руху.</p><img class="lab" style="width:100%" src="'+arenas+'">'],
 ['Фактичні перевірки',release[2]],
 ['Замір по країнах',matrix],
 ['Довгий прогін і випуск',continuous+release[5]],
 ['Запуск і рух',entry],
];
const html=`<!doctype html><html lang="uk"><meta charset="utf-8"><title>Порятунок світу · Специфікація оновлення</title>
<style>
@page {size:A4;margin:0}*{box-sizing:border-box}
body{margin:0;color:#173044;background:#fff;font:14.5px/1.48 -apple-system,system-ui,sans-serif;-webkit-print-color-adjust:exact;}
.page{width:210mm;height:296.8mm;position:relative;break-after:page;padding:13mm 15mm 15mm}
.page:last-child{break-after:auto}
header,footer{font-size:11px;letter-spacing:1.55px;color:#0c736a;text-transform:uppercase;font-weight:750;display:flex;justify-content:space-between}
header{margin-bottom:20px;border-bottom:1px solid #aac9d0;padding-bottom:11px}
footer{position:absolute;bottom:10mm;left:15mm;right:15mm;border-top:1px solid #c8d6dd;padding-top:8px;color:#50697c;font-size:10px}
h1,h2,h3{line-height:1.13;color:#0d2b45;margin:0 0 11px;letter-spacing:-.4px}
h1{font-size:37px;font-weight:900}h2{font-size:1.68em;font-weight:830;margin-top:1.1em}
h2:first-child{margin-top:0}h3{font-size:1.23em;color:#087e73}
p,li{margin:0 0 .58em}li>p{margin:0} ul,ol{padding-left:19px;margin:12px 0}
li::marker{font-weight:bold;color:#0a8274}
strong{color:#0b314d}a{color:#076d68}
code{font: .92em ui-monospace,Menlo,monospace;overflow-wrap:anywhere;background:#ecf4f4;color:#164e58}
table{font-size:.92em;line-height:1.31;width:100%;margin:12px 0 16px;border-spacing:0;border:1px solid #c1d9e3;border-radius:8px;overflow:hidden}
th{background:#143553;color:white;text-align:left} td,th{padding:.44em .62em;vertical-align:top}
tr:nth-child(even) td{background:#eef6f7}td:first-child{font-weight:730;color:#0a5d58}
.art{height:170px;border-radius:11px;overflow:hidden;margin-bottom:18px}
.art img{width:100%;height:100%;object-fit:cover;object-position:50% 27%}
.lab{display:block;width:83%;margin:18px auto 0;border-radius:12px}
.caption{text-align:center;color:#536879;font-size:11px;width:86%;margin:8px auto}
.page:nth-child(1) h2{margin-top:14px;font-size:1.35em}
.page:nth-child(1) th:nth-child(2){width:37%}
.page:nth-child(1) th:nth-child(3){width:22%}
.art{height:344px; margin-bottom:30px}
.art img{object-position:center}
.page:nth-child(9) .lab{width:69%;margin:12px auto;}
.page:nth-child(10) td{padding:10px;}
.page:nth-child(10) td:first-child{width:25%}
.page:nth-child(12) th:first-child{width:22%}
.stats{margin:22px 0;display:grid;grid-template-columns:repeat(3,1fr);background:#123450;color:#8ef2ca;padding:17px;border-radius:12px}
.stats b{text-align:center;font-size:23px}
.stats small{display:block;color:white;font-size:13px;font-weight:600}
.page:nth-child(1) h2{font-size:23px;margin-top:27px}
.page:nth-child(1) h1{font-size:42px}
.page:nth-child(2) main{line-height:1.36}
.page:nth-child(2) table{line-height:1.28}
.page:nth-child(2) td,.page:nth-child(2) th{padding:5px 8px}
.page:nth-child(2) th:nth-child(2){width:37%}
.page:nth-child(2) th:nth-child(3){width:22%}
.page:nth-child(5) td,.page:nth-child(5) th{font-size:12px}
.page:nth-child(8) table td{padding:12px}
.page:nth-child(8) h3{margin-top:24px}
</style><body>${pages.map(([name,content],i)=>`<section class="page"><header><span>Порятунок світу &nbsp; / &nbsp; v810</span><span>${name}</span></header><main>${content}</main><footer><span>13 грудня 2026 &nbsp; · &nbsp; Редакція 3</span><span>${i+1} &nbsp; / &nbsp; ${pages.length}</span></footer></section>`).join('')}</body></html>`;
const b=await chromium.launch();
const p=await b.newPage();
await p.setContent(html);
await p.emulateMedia({media:'print'});
const layout=await p.evaluate(()=>{
  document.querySelectorAll('a[href]:not([href^="http"])').forEach(a=>a.replaceWith(a.textContent));
  return [...document.querySelectorAll('.page')].map(page=>{
    const main=page.querySelector('main'),foot=page.querySelector('footer');
    let fs=15.5;
    do{
      main.style.fontSize=fs+'px';
      fs-=.1;
    }while(fs>10&&main.getBoundingClientRect().bottom+12>foot.getBoundingClientRect().top);
    return [main.style.fontSize,Math.floor(foot.getBoundingClientRect().top-main.getBoundingClientRect().bottom)];
  });
});
console.log(layout);
if(layout.some(([,gap])=>gap < 10)) throw new Error('Вміст не помістився на сторінці');
await p.pdf({path:'docs/production-plan.pdf',printBackground:true,preferCSSPageSize:true,tagged:true});
await b.close();
