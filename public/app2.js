/* SepsisWatch AI - dashboard, patient profile, entropy monitor, simulation, models, research.
   All patient data in /data/patients.json is REAL held-out test data scored by the deployed model. */
let DATA=null,RES=null,curPage="dash",curP=null,entV="Resp",entK="shannon",simP=null,simI=0,simTimer=null,simThr=60;
const S=(a,b)=>L=="mk"?a:b;
const band=s=>s>=70?"hi":s>=40?"mid":"lo";
const COL={hi:"#d6264a",mid:"#c77700",lo:"#1f9d55"};
const lastVal=(a,i=a.length-1)=>{for(let k=i;k>=0;k--)if(a[k]!=null)return a[k];return null};
const sc=(p,i=p.score.length-1)=>Math.round(p.score[i]*100);
function trend(p){const n=p.score.length,a=p.score[n-1],b=p.score[Math.max(0,n-4)];const d=(a-b)*100;return d>5?"↗":d<-5?"↘":"–"}

async function loadData(){if(DATA)return;
 try{DATA=(await (await fetch("/data/patients.json")).json()).patients;RES=await (await fetch("/data/research.json")).json()}
 catch(e){DATA=[];RES={models:[],entropy:[]}}}

/* ---------- SVG line chart ---------- */
function chart(o){const W=o.w||680,H=o.h||230,m={l:46,r:14,t:12,b:26},iw=W-m.l-m.r,ih=H-m.t-m.b;
 const xs=o.xs,x0=xs[0],x1=xs[xs.length-1]||x0+1,ymin=o.ymin,ymax=o.ymax;
 const X=x=>m.l+(x1==x0?0:(x-x0)/(x1-x0)*iw),Y=y=>m.t+ih-(y-ymin)/(ymax-ymin)*ih;
 let g="";
 (o.ticks||[0,.25,.5,.75,1].map(t=>ymin+t*(ymax-ymin))).forEach(t=>{g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${Y(t)}" y2="${Y(t)}" stroke="#eceef8"/><text x="${m.l-6}" y="${Y(t)+4}" text-anchor="end" font-size="11" fill="#6a7096">${o.fmt?o.fmt(t):t}</text>`});
 const step=Math.max(1,Math.ceil(xs.length/10));xs.forEach((x,i)=>{if(i%step==0)g+=`<text x="${X(x)}" y="${H-6}" text-anchor="middle" font-size="11" fill="#6a7096">${x}h</text>`});
 (o.hl||[]).forEach(h=>{g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${Y(h.y)}" y2="${Y(h.y)}" stroke="${h.c}" stroke-dasharray="4 4" opacity=".6"/>`});
 (o.vl||[]).forEach(v=>{if(v.x>=x0&&v.x<=x1)g+=`<line x1="${X(v.x)}" x2="${X(v.x)}" y1="${m.t}" y2="${m.t+ih}" stroke="${v.c}" stroke-dasharray="5 4"/><text x="${X(v.x)+4}" y="${m.t+11}" font-size="11" fill="${v.c}">${v.t}</text>`});
 let seg=[],cur=[];o.ys.forEach((y,i)=>{if(y==null){if(cur.length)seg.push(cur);cur=[]}else cur.push([X(xs[i]),Y(y)])});if(cur.length)seg.push(cur);
 seg.forEach(s=>{const d=s.map((p,i)=>(i?"L":"M")+p[0].toFixed(1)+" "+p[1].toFixed(1)).join(" ");
  if(o.area)g+=`<path d="${d} L${s[s.length-1][0]} ${Y(ymin)} L${s[0][0]} ${Y(ymin)}Z" fill="${o.color}" opacity=".12"/>`;
  g+=`<path d="${d}" fill="none" stroke="${o.color}" stroke-width="2.5" stroke-linejoin="round"/>`;
  if(o.dots)s.forEach(p=>g+=`<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="${o.color}"/>`)});
 return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">${g}</svg>`}

/* ---------- navigation ---------- */
function showPage(p){curPage=p;const pg=p=="home"?"analyze":p;
 ["dash","pat","sim","models","research","analyze"].forEach(x=>$("pg-"+x).classList.toggle("hide",x!=pg));
 document.querySelectorAll("#nav button").forEach(b=>b.classList.toggle("on",b.dataset.p==(p=="pat"||p=="sim"?"dash":p)));
 if(p!="sim")stopSim();
 if(p=="home")go(0);else if(p=="analyze")go(1);
 rerender();window.scrollTo(0,0)}
function openPatient(id){curP=DATA.find(p=>p.id==id);showPage("pat")}
async function rerender(){await loadData();
 if(curPage=="dash")rDash();else if(curPage=="pat")rPat();else if(curPage=="sim")rSim();else if(curPage=="models")rModels();else if(curPage=="research")rResearch()}

/* ---------- sub-tabs inside "Patients" ---------- */
function subtabs(a){return `<div class="tabs2" style="margin:0 0 14px"><button class="${a=="dash"?"on":""}" onclick="showPage('dash')">${S("Преглед","Overview")}</button><button class="${a=="sim"?"on":""}" onclick="showPage('sim')">${S("Симулација","Simulation")}</button></div>`}
/* ---------- 1. Patients overview ---------- */
function rDash(){const P=DATA,sc_=p=>sc(p),elev=P.filter(p=>sc_(p)>=40).length,pri=P.filter(p=>sc_(p)>=70).length;
 const sorted=[...P].sort((a,b)=>sc_(b)-sc_(a));
 $("pg-dash").innerHTML=`<div class="card">${subtabs("dash")}<div style="display:flex;justify-content:space-between;align-items:center"><h2>${S("Пациенти","Patients")}</h2><span class="demo" style="background:#3237b8">${S("Истражувачко демо","Research demo")}</span></div>
 <div class="sub">${S("Реални, де-идентификувани пациенти од тест-множество (не користени за тренинг). Последен час од записот.","Real, de-identified patients from the held-out test set (not used for training). Latest hour of each record.")}</div>
 <div class="kpis"><div class="kpi"><small>${S("Пациенти","Patients")}</small><b>${P.length}</b></div><div class="kpi"><small>${S("Покачен скор","Elevated score")}</small><b style="color:var(--amb)">${elev}</b></div><div class="kpi"><small>${S("Приоритетен преглед","Priority review")}</small><b style="color:var(--red)">${pri}</b></div></div>
 <table class="tb"><tr><th>${S("Пациент","Patient")}</th><th>${S("Возраст","Age")}</th><th>HR</th><th>MAP</th><th>${S("AI скор","AI score")}</th><th>${S("Тренд","Trend")}</th></tr>
 ${sorted.map(p=>{const s=sc_(p),b=band(s);return `<tr class="clk" onclick="openPatient('${p.id}')"><td><b>${p.id}</b></td><td>${Math.round(p.age)}</td><td>${lastVal(p.series.HR)??"–"}</td><td>${lastVal(p.series.MAP)??"–"}</td><td style="min-width:170px"><b style="color:${COL[b]}">${s}/100</b><div class="track"><i style="width:${s}%;background:${COL[b]}"></i></div></td><td style="font-size:20px;color:${COL[b]}">${trend(p)}</td></tr>`}).join("")}</table>
 <div class="note">${S("Скоровите се излез од модел трениран на балансиран примерок и не се клинички веројатности. Кликнете на пациент за профил.","Scores are outputs of a model trained on a balanced sample, not clinical probabilities. Click a patient for the profile.")}</div></div>`}

/* ---------- 2+3+4. Patient profile (score, vitals, entropy, SHAP) ---------- */
function vcard(name,val,unit,bad,warn){const c=val==null?"#6a7096":bad(val)?"#d6264a":warn(val)?"#c77700":"#161a3d";
 return `<div class="vc"><small>${name}</small><b style="color:${c}">${val==null?"–":val}</b><small>${unit}</small></div>`}
function rPat(){const p=curP;if(!p){showPage("dash");return}
 const n=p.hours.length,s=sc(p),b=band(s),h=p.hours,f=k=>lastVal(p.series[k]);
 const shap=p.shap[n-1],mx=Math.max(...shap.map(x=>Math.abs(x.s)))||1;
 const pos=shap.filter(x=>x.s>0).slice(0,3).map(x=>label(x.f)).join(", ");
 const ent=p.entropy[entV],ey=ent[entK],ev=ey.filter(x=>x!=null),ecur=ev.length?ev[ev.length-1]:null,echg=ev.length>1&&ev[0]?((ev[ev.length-1]-ev[0])/ev[0]*100):null;
 const sig=p.series[entV];
 $("pg-pat").innerHTML=`<button class="btn ghost" style="padding:8px 14px;margin-bottom:12px" onclick="showPage('dash')">← ${S("Назад","Back")}</button>
 <div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><div><h2>${S("Пациент","Patient")} ${p.id}</h2><div class="sub" style="margin:2px 0 0">${Math.round(p.age)} ${S("год.","y")} · ${p.gender==1?S("маж","male"):S("жена","female")} · ICU ${S("час","hour")} ${h[n-1]}</div></div><span class="pill" style="background:${b=="hi"?"#fde8ec":b=="mid"?"#fff3df":"#e5f6ec"};color:${COL[b]}">${b=="hi"?S("Приоритетен преглед","Priority review"):b=="mid"?S("Покачен скор","Elevated"):S("Низок скор","Low")}</span></div>
 <div class="kpis" style="margin-top:16px"><div class="kpi"><small>${S("Скор на модел","Model score")}</small><b style="color:${COL[b]}">${s} / 100</b><small>${trend(p)} ${S("тренд (3ч)","trend (3h)")}</small></div>
 <div class="kpi"><small>${S("Прв позитивен лабел","First positive label")}</small><b>${p.onset!=null?S("час ","hour ")+p.onset:S("нема","none")}</b><small>${S("Лабелот е поместен 6ч пред клиничкиот почеток","The label sits 6h before clinical onset")}</small></div></div>
 <h3>${S("Прогресија на скорот","Score progression")}</h3>
 ${chart({xs:h,ys:p.score.map(x=>x==null?null:x*100),ymin:0,ymax:100,color:"#3b82f6",dots:true,fmt:t=>t+"/100",hl:[{y:70,c:"#d6264a"},{y:40,c:"#c77700"}],vl:p.onset!=null?[{x:p.onset,c:"#d6264a",t:S("лабел","label")}]:[]})}
 <div class="vgrid">${vcard(S("Срцева фр.","Heart rate"),f("HR"),"bpm",v=>v>110,v=>v>100)}${vcard(S("Температура","Temperature"),f("Temp"),"°C",v=>v>=38.3,v=>v>=37.8)}${vcard("SpO₂",f("O2Sat"),"%",v=>v<92,v=>v<95)}${vcard("MAP",f("MAP"),"mmHg",v=>v<65,v=>v<70)}${vcard(S("Респ. фр.","Resp. rate"),f("Resp"),"/min",v=>v>24,v=>v>20)}${vcard(S("Лактат","Lactate"),f("Lactate"),"mmol/L",v=>v>=4,v=>v>=2)}</div>
 <hr style="border:0;border-top:1px solid var(--line);margin:18px 0"><h3>${S("AI објаснување","AI explanation")}</h3>
 <p style="margin:6px 0">${pos?S("Скорот е највисок поради: ","The score is driven mainly by: ")+"<b>"+pos+"</b>.":S("Нема фактори што го зголемуваат скорот.","No factors are pushing the score up.")}</p>
 <div class="note">${S("Симулиран приказ за истражување; бара независна клиничка проценка.","Research display; requires independent clinical assessment.")}</div></div>

 <div class="card" style="margin-top:16px"><h3 style="margin-top:0">${S("Објаснување на предвидувањето (SHAP)","Why was the patient flagged? (SHAP)")}</h3>
 ${shap.map(x=>{const w=Math.abs(x.s)/mx*100,pos_=x.s>0;return `<div class="fr"><div>${label(x.f)}<small>${x.v!=null?"= "+(+x.v.toFixed(2)):""}</small></div><div class="track"><i style="width:${w}%;background:${pos_?"#d6264a":"#1f9d55"}"></i></div><b style="color:${pos_?"#d6264a":"#1f9d55"}">${pos_?"+":"−"}${Math.abs(x.s).toFixed(2)}</b></div>`}).join("")}
 <div class="note">${S("Црвено го зголемува скорот; зелено го намалува. Тоа се придонеси на моделот, не причинско-последични наоди.","Red raises the model score; green lowers it. These are model contributions, not causal medical findings.")}</div></div>

 <div class="card" style="margin-top:16px"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">${S("Мониторинг на ентропија","Entropy monitoring")}</h3><span class="demo" style="background:#0f766e">${S("Истражувачка карактеристика","Exploratory feature")}</span></div>
 <div class="tabs2">${["Resp","HR","MAP"].map(v=>`<button class="${entV==v?"on":""}" onclick="entV='${v}';rPat()">${NAMES[L][v]}</button>`).join("")}<span style="flex:1"></span>${["shannon","perm"].map(k=>`<button class="${entK==k?"on":""}" onclick="entK='${k}';rPat()">${k=="shannon"?"Shannon":S("Пермутациона","Permutation")}</button>`).join("")}</div>
 <div class="note" style="margin:6px 0">${S("Оригинален сигнал","Original signal")}</div>
 ${chart({xs:h,ys:sig,ymin:Math.floor(Math.min(...sig.filter(x=>x!=null),0)>0?Math.min(...sig.filter(x=>x!=null)):0),ymax:Math.ceil(Math.max(...sig.filter(x=>x!=null),1)),color:"#2563eb",h:190})}
 <div class="note" style="margin:6px 0">${S("Ролинг ентропија (прозорец 12ч)","Rolling entropy (12h window)")} — ${entK=="shannon"?S("бита","bits"):S("нормализирана 0–1","normalised 0–1")}</div>
 ${chart({xs:h,ys:ey,ymin:0,ymax:entK=="shannon"?2:1,color:"#0f9488",area:true,h:190,fmt:t=>+t.toFixed(2)})}
 <div class="kpis"><div class="kpi"><small>${S("Моментална ентропија","Current entropy")}</small><b>${ecur!=null?ecur.toFixed(2):"–"}</b></div><div class="kpi"><small>${S("Промена низ периодот","Change over period")}</small><b>${echg!=null?(echg>0?"+":"")+echg.toFixed(1)+"%":"–"}</b></div></div>
 <details open style="margin-top:12px"><summary>${S("Што е ентропија?","What is entropy?")}</summary><p class="note" style="font-size:13px">${S("Мерењата од 12 часа се распределуваат во 4 опсези (според квартилите од тренинг податоците). Shannon-ентропијата (0–2 бита) покажува колку е распоредена вредноста: висока = променлив сигнал, ниска = сигналот стои или монотоно расте. Хипотеза: организмот во сепса има помала физиолошка комплексност.","The 12 hourly readings are sorted into 4 bins (cut at the training-data quartiles). Shannon entropy (0–2 bits) shows how spread out the values are: high = variable signal, low = flat or steadily trending. Hypothesis: a body fighting sepsis shows less physiological complexity.")}</p>
 <p class="note" style="font-size:13px"><b>${S("Чесно ограничување:","Honest limitation:")}</b> ${S("во нашето истражување само респираторната ентропија е значајно пониска кај сепса, а додавањето ентропија НЕ го подобри моделот. Затоа објавениот модел не ја користи; ентропијата е само за истражување.","in our research only respiratory entropy was significantly lower in sepsis, and adding entropy did NOT improve the model. The deployed model therefore does not use it; entropy is for exploration only.")}</p></details></div>`}

/* ---------- 5. Patient simulation ---------- */
function stopSim(){if(simTimer){clearInterval(simTimer);simTimer=null}}
function rSim(){if(!simP)simP=DATA.find(p=>p.sepsis)||DATA[0];const p=simP,n=p.hours.length,i=Math.min(simI,n-1),s=Math.round(p.score[i]*100);
 const alertIdx=p.score.findIndex(x=>x*100>=simThr),alertShown=alertIdx>=0&&alertIdx<=i;
 const lead=alertIdx>=0&&p.onset!=null?p.onset-p.hours[alertIdx]:null;
 const ys=p.score.map((x,k)=>k<=i?x*100:null);
 $("pg-sim").innerHTML=`<div class="card">${subtabs("sim")}<h2>${S("Симулација на пациент","Patient simulation")}</h2><div class="sub">${S("Повторно пуштање на вистински запис час по час: кога моделот прв крева аларм во однос на првиот позитивен лабел?","Replay a real record hour by hour: when does the model first raise an alert relative to the first positive label?")}</div>
 <div class="row" style="display:flex;gap:12px;align-items:end;flex-wrap:wrap;margin-bottom:12px">
 <div class="f"><label><small>${S("Пациент","Patient")}</small></label><div class="inp"><select onchange="simP=DATA.find(x=>x.id==this.value);simI=0;stopSim();rSim()">${DATA.map(x=>`<option ${x.id==p.id?"selected":""} value="${x.id}">${x.id} (${x.sepsis?S("сепса","sepsis"):S("контрола","control")})</option>`).join("")}</select></div></div>
 <div class="f"><label><small>${S("Праг за аларм (скор)","Alert threshold (score)")}</small></label><div class="inp"><select onchange="simThr=+this.value;rSim()">${[40,50,60,70].map(t=>`<option ${t==simThr?"selected":""}>${t}</option>`).join("")}</select></div></div>
 <button class="btn" onclick="playSim()"><span>${simTimer?"❚❚ "+S("Пауза","Pause"):"▶ "+S("Пушти","Play")}</span></button><button class="btn ghost" onclick="stopSim();simI=0;rSim()">↺ ${S("Рестарт","Restart")}</button></div>
 <div class="kpis"><div class="kpi"><small>${S("Час од ICU","ICU hour")}</small><b>${p.hours[i]}</b></div><div class="kpi"><small>${S("Скор","Score")}</small><b style="color:${COL[band(s)]}">${s}/100</b></div>
 <div class="kpi" style="${alertShown?"background:#fde8ec":""}"><small>${S("Аларм","Alert")}</small><b style="color:${alertShown?"var(--red)":"var(--mute)"}">${alertShown?S("АКТИВЕН од час ","ACTIVE since hour ")+p.hours[alertIdx]:S("не уште","not yet")}</b></div></div>
 ${chart({xs:p.hours,ys,ymin:0,ymax:100,color:"#3b82f6",dots:true,fmt:t=>t+"/100",hl:[{y:simThr,c:"#d6264a"}],vl:p.onset!=null?[{x:p.onset,c:"#d6264a",t:S("прв лабел","first label")}]:[]})}
 <div class="vgrid" style="margin-top:12px">${["HR","MAP","Resp","Temp","O2Sat","Lactate"].map(k=>vcard(NAMES[L][k]||k,lastVal(p.series[k],i),"",()=>false,()=>false)).join("")}</div>
 <div class="note" style="font-size:13px;margin-top:12px">${i>=n-1?(lead!=null?(lead>0?S(`Моделот крена аларм ${lead}ч пред првиот позитивен лабел.`,`The model raised the alert ${lead}h before the first positive label.`):lead==0?S("Алармот се совпадна со првиот лабел.","The alert coincided with the first label."):S(`Алармот доцни ${-lead}ч по лабелот.`,`The alert came ${-lead}h after the label.`)):p.onset==null?(alertIdx>=0?S("Контролен пациент: алармот се активираше (лажен аларм при овој праг).","Control patient: the alert fired (a false alarm at this threshold)."):S("Контролен пациент: нема аларм.","Control patient: no alert.")):S("Нема аларм при овој праг.","No alert at this threshold.")):S("Пуштете ја симулацијата до крај за резултат.","Play to the end for the result.")}</div></div>`}
function playSim(){if(simTimer){stopSim();rSim();return}if(simI>=simP.hours.length-1)simI=0;
 simTimer=setInterval(()=>{simI++;if(simI>=simP.hours.length-1){simI=simP.hours.length-1;stopSim()}rSim()},450);rSim()}

/* ---------- 6. Model comparison ---------- */
function rModels(){const M=RES.models;
 $("pg-models").innerHTML=`<div class="card"><h2>${S("Споредба на модели","Model comparison")}</h2><div class="sub">${S("Метрики на валидациско множество (150 + 150 пациенти), од нашиот notebook.","Validation-set metrics (150 + 150 patients), from our notebook.")}</div>
 <table class="tb"><tr><th>${S("Модел","Model")}</th><th>${S("Карактеристики","Features")}</th><th>AUROC</th><th>AUPRC</th><th>F1</th><th>${S("Сензитивност","Sensitivity")}</th><th>${S("Специфичност","Specificity")}</th></tr>
 ${M.map(r=>`<tr style="${r.f=="Deployed model"?"background:#eef0ff;font-weight:700":""}"><td>${r.m}</td><td>${r.f}</td><td><div style="display:flex;gap:8px;align-items:center">${r.auroc.toFixed(3)}<div class="track" style="width:90px"><i style="width:${(r.auroc-.5)/.3*100}%;background:#3237b8"></i></div></div></td><td>${r.auprc.toFixed(3)}</td><td>${r.f1.toFixed(3)}</td><td>${r.sens.toFixed(3)}</td><td>${r.spec.toFixed(3)}</td></tr>`).join("")}</table>
 <div class="note">${S("Последниот ред е објавениот модел (XGBoost со подесени хиперпараметри + лабораториски вредности). Другите се споредби по тип на модел и ентропија; не се сите со исти карактеристики, па споредбата е ориентациона.","The last row is the deployed model (tuned XGBoost + lab values). The others compare model types and entropy features; feature sets differ, so the comparison is indicative.")}</div></div>`}

/* ---------- 7. Research ---------- */
function rResearch(){const E=RES.entropy;
 $("pg-research").innerHTML=`<div class="card"><h2>${S("Истражување","Research")}</h2>
 <h3>${S("Методологија","Methodology")}</h3><ul class="note" style="font-size:14px;line-height:1.6"><li>${S("Податоци: PhysioNet/CinC Challenge 2019 (Kaggle „Prediction of Sepsis“), часовни ICU мерења.","Data: PhysioNet/CinC Challenge 2019 (Kaggle “Prediction of Sepsis”), hourly ICU records.")}</li>
 <li>${S("Дизајн: спарени парови сепса/контрола (по ICU час), 700/150/206 парови за тренинг/валидација/тест, поделба по пациент.","Design: matched sepsis/control pairs (by ICU hour); 700/150/206 pairs for train/validation/test, split by patient.")}</li>
 <li>${S("Карактеристики: 12-часовен прозорец — просек, std, мин, макс, опсег, последна вредност, наклон и удел на недостасувачки за витални знаци; плус лабораториски вредности.","Features: 12-hour window — mean, std, min, max, range, last value, slope and missing ratio per vital; plus lab values.")}</li>
 <li>${S("Објаснување: SHAP (XGBoost TreeExplainer).","Explainability: SHAP (XGBoost tree contributions).")}</li></ul>
 <h3>${S("Ентропија: Wilcoxon тест (спарен, Holm корекција)","Entropy: paired Wilcoxon test (Holm-corrected)")}</h3>
 <table class="tb"><tr><th>${S("Сигнал","Signal")}</th><th>${S("Медијана сепса","Median sepsis")}</th><th>${S("Медијана контрола","Median control")}</th><th>p (adj.)</th><th>${S("Значајно","Significant")}</th></tr>
 ${E.map(r=>`<tr><td>${r.v}</td><td>${r.sep.toFixed(3)}</td><td>${r.ctl.toFixed(3)}</td><td>${r.p<0.0001?"<0.0001":r.p.toFixed(3)}</td><td>${r.sig?"✓":"–"}</td></tr>`).join("")}</table>
 <h3>${S("Ограничувања","Limitations")}</h3><ul class="note" style="font-size:14px;line-height:1.6"><li>${S("Балансирани податоци (50/50): скорот рангира ризик, не е реална веројатност.","Balanced data (50/50): the score ranks risk; it is not a real-world probability.")}</li>
 <li>${S("Умерена дискриминација (AUROC ≈ 0.75 на валидација); нема надворешна валидација.","Moderate discrimination (AUROC ≈ 0.75 on validation); no external validation.")}</li>
 <li>${S("Само респираторната ентропија е значајна, а ентропијата не го подобри моделот.","Only respiratory entropy was significant, and entropy did not improve the model.")}</li>
 <li>${S("Лабелот во PhysioNet е поместен 6ч пред клиничкиот почеток.","PhysioNet labels are shifted 6h before clinical onset.")}</li>
 <li>${S("Истражувачки прототип, не е за клиничка употреба.","Research prototype, not for clinical use.")}</li></ul></div>`}

window.addEventListener("load",()=>{showPage("home")});
