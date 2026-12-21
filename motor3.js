/* CARLITOS RACHA SPORT · MOTOR 3.0
   Motor de evaluación transparente. No inventa cuotas, partidos ni probabilidades.
   Los datos se ingresan manualmente hasta conectar proveedores/API autorizados.
*/
(()=>{
'use strict';
const $=id=>document.getElementById(id), KEY='carlitos-racha-motor-3';
const today=()=>new Date().toLocaleDateString('en-CA');
const num=(v,d=2)=>Number(v).toFixed(d);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let db={bankroll:100,kelly:.25,dailyCap:5,maxStake:1,sports:['Fútbol','Baloncesto'],picks:[],history:[],combos:[]};
try{const old=JSON.parse(localStorage.getItem(KEY)||'null');if(old)db={...db,...old};else{const v2=JSON.parse(localStorage.getItem('carlitos-racha-sport-v3')||'null');if(v2)db={...db,bankroll:v2.bankroll||100,history:v2.history||[],picks:v2.picks||[]};}}catch{}
const save=()=>localStorage.setItem(KEY,JSON.stringify(db));
const fmt=(n,d=2)=>Number.isFinite(Number(n))?num(n,d):'—';
function page(id){document.querySelectorAll('.page').forEach(x=>x.hidden=x.id!==id);document.querySelectorAll('[data-page]').forEach(x=>x.classList.toggle('active',x.dataset.page===id));}
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>page(b.dataset.page)));
function exposure(){return db.history.filter(x=>x.day===today()).reduce((s,x)=>s+x.stake,0)+db.picks.filter(x=>x.approved&&x.day===today()&&!db.history.some(h=>h.id===x.id)).reduce((s,x)=>s+x.stake,0);}
function render(){
$('bankDisplay').textContent=fmt(db.bankroll)+' u';
const net=db.history.reduce((s,x)=>s+x.net,0),risk=db.history.reduce((s,x)=>s+x.stake,0);
$('netDisplay').textContent=fmt(net)+' u';$('yieldDisplay').textContent=fmt(risk?net/risk*100:0)+'%';
$('exposureDisplay').textContent=fmt(exposure())+' / '+fmt(db.bankroll*db.dailyCap/100)+' u';
$('approvedDisplay').textContent=db.picks.filter(p=>p.approved&&p.day===today()).length;
$('pickList').innerHTML=db.picks.length?db.picks.map(p=>'<article class="item"><div class="row between"><b>'+esc(p.event)+'</b><span class="pill '+(p.approved?'good':'bad')+'">'+(p.approved?'APROBADO':'RECHAZADO')+'</span></div><small>'+esc(p.sport)+' · '+esc(p.market)+' · '+esc(p.selection)+' · '+esc(p.book)+'</small><div class="stats">Cuota '+fmt(p.odds)+' · Prob. '+fmt(p.prob,1)+'% · EV '+fmt(p.ev)+'% · Línea '+esc(p.line||'—')+' · Stake '+fmt(p.stake)+' u</div><small>'+esc(p.reasons.join(' | ')||'Pasa filtros matemáticos; validar que datos sigan vigentes.')+'</small>'+(p.approved&&!db.history.some(h=>h.id===p.id)?'<div class="row"><button class="secondary" data-settle="'+p.id+'" data-result="Ganada">Ganada</button><button class="secondary" data-settle="'+p.id+'" data-result="Fallada">Fallada</button><button class="secondary" data-settle="'+p.id+'" data-result="Anulada">Anulada</button></div>':'')+'</article>').join(''):'<p class="muted">Todavía no hay picks evaluados.</p>';
$('historyList').innerHTML=db.history.length?[...db.history].reverse().map(h=>'<article class="item"><b>'+esc(h.event)+'</b><small>'+esc(h.day)+' · '+esc(h.selection)+' · '+h.result+' · Neto '+fmt(h.net)+' u</small></article>').join(''):'<p class="muted">Sin resultados registrados.</p>';
$('comboList').innerHTML=db.combos.length?db.combos.map(c=>'<article class="item"><b>'+esc(c.label)+'</b><small>Cuota '+fmt(c.odds)+' · Probabilidad conjunta '+fmt(c.prob,2)+'% · EV '+fmt(c.ev)+'% · '+(c.approved?'APROBADA':'RECHAZADA')+'</small></article>').join(''):'<p class="muted">No hay combinadas.</p>';
$('bankInput').value=db.bankroll;$('kellyInput').value=db.kelly;$('capInput').value=db.dailyCap;$('maxInput').value=db.maxStake;
document.querySelectorAll('[data-settle]').forEach(b=>b.onclick=()=>settle(b.dataset.settle,b.dataset.result));
}
function evaluate(){
const event=$('eventInput').value.trim(),sport=$('sportInput').value,market=$('marketInput').value,selection=$('selectionInput').value.trim(),book=$('bookInput').value,odds=Number($('oddsInput').value),prob=Number($('probInput').value),line=$('lineInput').value.trim(),marketLine=Number($('marketLineInput').value),source=$('sourceInput').value.trim(),time=$('timeInput').value;
const reasons=[];
if(!event||!selection||!source||!time)reasons.push('Faltan partido, selección, fuente o hora de consulta.');
if(!(odds>1&&odds<=100))reasons.push('Cuota decimal inválida.');
if(!(prob>0&&prob<100))reasons.push('Probabilidad estimada debe estar entre 0 y 100%.');
if(!Number.isFinite(marketLine))reasons.push('Ingresa la línea de mercado de referencia.');
const ev=(prob/100)*odds-1,breakeven=100/odds,edge=prob-breakeven;
if(Number.isFinite(ev)&&ev<.03)reasons.push('EV inferior al umbral +3%.');
if(Number.isFinite(ev)&&ev>.15)reasons.push('EV extraordinariamente alto: revisar error de datos/modelo.');
if(Number.isFinite(edge)&&edge<2)reasons.push('Ventaja sobre equilibrio menor a 2 puntos porcentuales.');
const age=(Date.now()-new Date(time).getTime())/60000;
if(Number.isFinite(age)&&(age<0||age>180))reasons.push('Cuota/fuente fuera de ventana de vigencia de 3 horas.');
const kelly=(odds*(prob/100)-1)/(odds-1);
if(!(kelly>0))reasons.push('Kelly no positivo.');
const raw=db.bankroll*Math.max(0,kelly)*db.kelly,limit=db.bankroll*db.dailyCap/100-exposure();
const stake=Math.max(0,Math.min(raw,db.maxStake,odds>2.2?1:Infinity,limit));
if(stake<=0)reasons.push('Límite diario agotado o stake calculado igual a cero.');
const approved=reasons.length===0;
const p={id:String(Date.now())+Math.random(),day:today(),event,sport,market,selection,book,odds,prob,ev:ev*100,breakeven,edge,line,marketLine,source,time,stake,approved,reasons};
db.picks.unshift(p);save();render();
$('evalResult').innerHTML='<div class="notice '+(approved?'good':'bad')+'"><b>'+(approved?'APROBADO POR FILTROS':'NO APROBADO')+'</b><br>EV '+fmt(ev*100)+'% · Equilibrio '+fmt(breakeven,2)+'% · Ventaja '+fmt(edge)+' pp · Kelly completo '+fmt(kelly*100)+'% · Stake '+fmt(stake)+' u<br>Referencia de línea: '+esc(line||'no indicada')+' vs mercado '+fmt(marketLine)+'<br>'+esc(reasons.join(' · ')||'La aprobación es matemática, no garantía de acierto. Probabilidad ingresada por el usuario; aún no es pronóstico independiente del sistema.')+'</div>';
}
$('evaluateBtn').onclick=evaluate;
function settle(id,result){const p=db.picks.find(x=>x.id===id);if(!p||db.history.some(h=>h.id===id))return;const net=result==='Ganada'?p.stake*(p.odds-1):result==='Fallada'?-p.stake:0;db.history.push({...p,result,net,day:today()});if(result!=='Anulada')db.bankroll=Math.max(0,db.bankroll+net);save();render();}
function combo(){
const ids=[...document.querySelectorAll('.comboCheck:checked')].map(x=>x.value),legs=ids.map(id=>db.picks.find(p=>p.id===id)).filter(Boolean),reasons=[];
if(legs.length<2)reasons.push('Selecciona al menos dos picks aprobados.');
if(new Set(legs.map(x=>x.event)).size!==legs.length)reasons.push('No combinar dos selecciones del mismo partido.');
if(legs.some(x=>!x.approved))reasons.push('Solo se admiten picks aprobados.');
const odds=legs.reduce((a,x)=>a*x.odds,1),prob=legs.reduce((a,x)=>a*x.prob/100,1),ev=prob*odds-1;
if(ev<.03)reasons.push('EV conjunto inferior a +3%.');
if(legs.length>3)reasons.push('Máximo tres selecciones para limitar acumulación de riesgo.');
const k=(odds*prob-1)/(odds-1),stake=Math.max(0,Math.min(db.bankroll*Math.max(0,k)*db.kelly,db.maxStake,1,db.bankroll*db.dailyCap/100-exposure()));
if(stake<=0)reasons.push('Stake cero o límite diario agotado.');
const approved=reasons.length===0,c={label:legs.map(x=>x.event+' '+x.selection).join(' + '),odds,prob:prob*100,ev:ev*100,approved,reasons,stake};
db.combos.unshift(c);save();render();
$('comboResult').innerHTML='<div class="notice '+(approved?'good':'bad')+'">'+(approved?'Combinada supera filtros':'Combinada rechazada')+' · Cuota '+fmt(odds)+' · Prob. conjunta '+fmt(prob*100,2)+'% · EV '+fmt(ev*100)+'% · Stake '+fmt(stake)+' u<br>La multiplicación supone independencia estadística; sin modelo de correlación validado, esta probabilidad es solo aproximada. '+esc(reasons.join(' · '))+'</div>';
}
$('comboBtn').onclick=combo;
function renderComboChoices(){const a=db.picks.filter(p=>p.approved&&!db.history.some(h=>h.id===p.id));$('comboChoices').innerHTML=a.length?a.map(p=>'<label class="check"><input class="comboCheck" type="checkbox" value="'+p.id+'"> '+esc(p.event)+' · '+esc(p.selection)+' · '+fmt(p.odds)+'</label>').join(''):'<p class="muted">Primero evalúa picks.</p>';}
const oldRender=render;const originalRender=render; // render combo checkboxes after every state refresh
function refresh(){render();renderComboChoices();}
$('saveSettings').onclick=()=>{const b=Number($('bankInput').value),k=Number($('kellyInput').value),c=Number($('capInput').value),m=Number($('maxInput').value);if(!(b>0&&k>0&&k<=.5&&c>0&&c<=10&&m>0)){alert('Revisa límites: Kelly hasta 50%, exposición diaria hasta 10%.');return}db.bankroll=b;db.kelly=k;db.dailyCap=c;db.maxStake=m;save();refresh();};
$('exportBtn').onclick=()=>{const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'}),a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download='carlitos-racha-motor-3-respaldo.json';a.click();URL.revokeObjectURL(u);};
$('restoreInput').onchange=async e=>{try{const x=JSON.parse(await e.target.files[0].text());if(!Array.isArray(x.picks)||!Array.isArray(x.history))throw Error();db={...db,...x};save();refresh();}catch{alert('Respaldo no válido.')}e.target.value='';};
$('evaluateBtn').onclick=()=>{evaluate();renderComboChoices();};$('comboBtn').onclick=combo;
refresh();page('home');
})();