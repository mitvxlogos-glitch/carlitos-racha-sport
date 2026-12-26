(()=>{'use strict';
const $=id=>document.getElementById(id);
const KEY='crs_app_v1';
function getConfig(){try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch{return {}}}
function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function money(n,d=2){return Number(n).toFixed(d)}
function baseUrl(){const c=getConfig();return String(c.backendUrl||'https://carlitos-racha-sport-api.onrender.com').replace(/\/$/,'')}
function renderPick(p){
 const f=p.fixture||{},fx=f.fixture||{},home=f.teams?.home?.name||'Local',away=f.teams?.away?.name||'Visitante';
 const when=fx.date?new Date(fx.date).toLocaleString('es-CL',{dateStyle:'short',timeStyle:'short'}):'Horario no disponible';
 return '<article class="panel predictor-pick"><div class="predictor-pick-head"><span>#'+p.rank+' · '+escapeHtml(p.league)+'</span><span class="tag good">CUOTA VERIFICADA</span></div><h3>'+escapeHtml(home)+' vs '+escapeHtml(away)+'</h3><p class="muted">'+when+'</p><div class="predictor-selection">'+escapeHtml(p.pick.selection)+'</div><div class="predictor-grid"><div><small>Cuota</small><b>'+money(p.pick.odds)+'</b></div><div><small>Prob. consenso</small><b>'+money(p.pick.probability,1)+'%</b></div><div><small>EV consenso</small><b class="predictor-green">+'+money(p.pick.ev,1)+'%</b></div></div><p class="muted">Casa: '+escapeHtml(p.pick.bookmaker)+' · '+p.pick.booksCount+' casas comparadas · '+escapeHtml(p.pick.market)+'</p><p class="predictor-source">Fuente: '+escapeHtml(p.pick.source)+' · '+new Date(p.pick.verifiedAt).toLocaleTimeString('es-CL')+'</p></article>';
}
function mount(){
 const nav=document.querySelector('.nav-tabs'),main=document.querySelector('main.shell');
 if(!nav||!main||$('view-predictor'))return;
 const tab=document.createElement('button');tab.className='nav-tab';tab.dataset.view='predictor';tab.innerHTML='<span>✦</span>Predictor';nav.appendChild(tab);
 const section=document.createElement('section');section.className='view';section.id='view-predictor';section.hidden=true;
 section.innerHTML='<div class="section-head"><div><p class="eyebrow">ESCANEO AUTOMÁTICO</p><h2>PREDICTOR PRO · 7 DEL DÍA</h2></div></div><article class="panel"><p class="muted">Busca hasta 20 partidos próximos y compara mercados con al menos 3 casas de apuestas. Solo publica selecciones que superan los filtros de valor. No fuerza siete picks.</p><div class="predictor-controls"><label class="field"><span>Fecha (Chile)</span><input id="predictorDate" type="date"></label><button class="primary-btn" id="runPredictor">Generar 7 mejores</button></div><div id="predictorStatus" class="form-note">Listo para consultar el backend.</div></article><div id="predictorResults" class="predictor-results"></div><article class="panel predictor-note"><b>Transparencia del modelo</b><p class="muted">La probabilidad mostrada es el consenso de cuotas sin margen (de-vig), no una predicción independiente. El EV es una señal de comparación de precios y no demuestra rentabilidad futura. Si la API no entrega suficientes casas o mercados, el partido se descarta.</p></article>';
 const footer=main.querySelector('footer');main.insertBefore(section,footer||null);
 function show(){document.querySelectorAll('.view').forEach(v=>{v.classList.toggle('active',v.id==='view-predictor');v.hidden=v.id!=='view-predictor'});document.querySelectorAll('.nav-tab').forEach(b=>b.classList.toggle('active',b===tab));}
 tab.addEventListener('click',show);
 const date=$('predictorDate');date.value=new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
 $('runPredictor').addEventListener('click',async()=>{
  const status=$('predictorStatus'),results=$('predictorResults'),button=$('runPredictor');
  button.disabled=true;button.textContent='Analizando…';status.textContent='Consultando partidos y cuotas verificables…';results.innerHTML='';
  try{
   const url=baseUrl()+'/api/engine/daily?date='+encodeURIComponent(date.value);
   const response=await fetch(url,{headers:{Accept:'application/json'}});
   const data=await response.json();
   if(!response.ok||!data.ok)throw new Error(data.error||'El backend no pudo generar el análisis.');
   status.textContent='Revisados '+data.fixturesChecked+' partidos · '+data.eligibleCount+' oportunidades válidas · '+data.picks.length+' seleccionadas.';
   if(data.picks.length)results.innerHTML=data.picks.map(renderPick).join('');
   else results.innerHTML='<article class="panel empty-state">SIN APUESTA. No se encontraron mercados con tres casas, EV mínimo +3% y ventaja mínima de 2 puntos. No se inventaron selecciones.</article>';
   if(data.shortfall)status.textContent+=' Faltan '+data.shortfall+' para completar siete; no se rellenan con picks débiles.';
   status.textContent+=' Fecha de consulta: '+new Date(data.generatedAt).toLocaleString('es-CL')+'.';
  }catch(e){status.textContent='Error: '+e.message+'. Comprueba /api/status, la variable API_FOOTBALL_KEY y el despliegue de Render.';}
  finally{button.disabled=false;button.textContent='Generar 7 mejores';}
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();