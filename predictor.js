(()=>{'use strict';
const $=id=>document.getElementById(id),KEY='crs_app_v1';
const state={all:[],sport:'football',leagues:[],markets:[],risk:'balanced',legs:3,minProb:55,minOdds:1.5,date:''};
function cfg(){try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch{return {}}}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=(v,d=2)=>Number(v).toFixed(d);
const base=()=>String(cfg().backendUrl||'https://carlitos-racha-sport-api.onrender.com').replace(/\/$/,'');
function chip(label,group,value,active,disabled=false){return '<button type="button" class="crs-chip '+(active?'selected':'')+'" data-group="'+group+'" data-value="'+esc(value)+'" '+(disabled?'disabled':'')+' aria-pressed="'+active+'">'+label+'</button>'}
function marketKey(p){return String(p.pick.market||'').toLowerCase()}
function matchesFilters(p){
 const market=marketKey(p),prob=Number(p.pick.probability),odds=Number(p.pick.odds);
 if(state.leagues.length&&!state.leagues.includes(p.league))return false;
 if(state.markets.length&&!state.markets.some(m=>market.includes(m)))return false;
 if(prob<state.minProb||odds<state.minOdds)return false;
 if(state.risk==='safe'&&prob<65)return false;
 if(state.risk==='bold'&&prob<50)return false;
 return true;
}
function renderCard(p){
 const f=p.fixture||{},home=f.teams?.home?.name||'Local',away=f.teams?.away?.name||'Visitante';
 const date=f.fixture?.date?new Date(f.fixture.date).toLocaleString('es-CL',{dateStyle:'short',timeStyle:'short',timeZone:'America/Santiago'}):'Horario no disponible';
 return '<article class="panel predictor-pick"><div class="predictor-pick-head"><span>'+esc(p.league)+' · '+date+'</span><span class="tag good">CUOTA VERIFICADA</span></div><h3>'+esc(home)+' vs '+esc(away)+'</h3><div class="predictor-selection">'+esc(p.pick.selection)+'</div><div class="predictor-grid"><div><small>Cuota</small><b>'+num(p.pick.odds)+'</b></div><div><small>Prob. consenso</small><b>'+num(p.pick.probability,1)+'%</b></div><div><small>EV consenso</small><b class="predictor-green">+'+num(p.pick.ev,1)+'%</b></div></div><p class="muted">'+esc(p.pick.market)+' · '+esc(p.pick.bookmaker)+' · '+p.pick.booksCount+' casas</p><button type="button" class="secondary-btn" data-copy="'+p.rank+'">Copiar pick</button></article>';
}
function renderFilters(){
 const leagues=[...new Set(state.all.map(p=>p.league))].sort();
 $('crsLeagueChips').innerHTML=chip('Todas','league','__all',state.leagues.length===0)+leagues.map(x=>chip(esc(x),'league',x,state.leagues.includes(x))).join('');
 const markets=[['Ganador','ganador'],['Gol 1T','gol 1t'],['Córners +7.5','córners'],['Goles +2.5','goles'],['Ambos anotan','ambos anotan']];
 $('crsMarketChips').innerHTML=chip('Todos','market','__all',state.markets.length===0)+markets.map(([l,v])=>chip(l,'market',v,state.markets.includes(v))).join('');
 $('crsSportChips').innerHTML=chip('Todos','sport','all',state.sport==='all')+chip('⚽ Fútbol','sport','football',state.sport==='football')+chip('🏀 Baloncesto','sport','basketball',state.sport==='basketball')+chip('🏈 NFL','sport','nfl',state.sport==='nfl');
 $('crsMinProb').value=state.minProb;$('crsProbValue').textContent=state.minProb+'%';
 $('crsMinOdds').value=state.minOdds;$('crsOddsValue').textContent=num(state.minOdds);
 $('crsLegs').innerHTML=[2,3,4,5,6].map(v=>chip(String(v),'legs',String(v),state.legs===v)).join('');
 document.querySelectorAll('[data-risk]').forEach(b=>b.classList.toggle('selected',b.dataset.risk===state.risk));
}
function renderResults(){
 const picks=state.all.filter(matchesFilters).slice(0,7);
 $('predictorResults').innerHTML=picks.length?picks.map(renderCard).join(''):'<article class="panel empty-state">SIN APUESTA. Ninguna selección disponible cumple todos los filtros elegidos. No se agregan picks débiles.</article>';
 $('crsFilterCount').textContent=picks.length+' selecciones cumplen · '+state.all.length+' analizadas'+(state.sport!=='all'&&state.sport!=='football'?' · Este deporte aún no tiene motor de cuotas conectado.':'');
 $('copyAllPicks').hidden=!picks.length;$('crsBuildCombo').hidden=picks.length<2;
}
async function copy(t){if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(t);const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();document.execCommand('copy');a.remove()}
function mount(){
 const nav=document.querySelector('.nav-tabs'),main=document.querySelector('main.shell');if(!nav||!main||$('view-predictor'))return;
 const tab=document.createElement('button');tab.className='nav-tab';tab.dataset.view='predictor';tab.innerHTML='<span>✦</span>IA Creator';nav.appendChild(tab);
 const section=document.createElement('section');section.className='view';section.id='view-predictor';section.hidden=true;
 section.innerHTML='<div class="section-head"><div><p class="eyebrow">COMBINADAS A TU MEDIDA</p><h2>IA CREATOR</h2></div></div><article class="panel"><p class="muted">Elige tus filtros. El motor consulta cuotas reales disponibles y muestra solo selecciones que superan sus reglas de valor.</p><div class="crs-filter-block"><b>RIESGO</b><div class="crs-chip-row"><button data-risk="safe" class="crs-chip">Segura</button><button data-risk="balanced" class="crs-chip selected">Equilibrada</button><button data-risk="bold" class="crs-chip">Atrevida</button></div></div><div class="crs-filter-block"><b>DEPORTE · ELIGE UNO</b><div id="crsSportChips" class="crs-chip-row"></div><p class="muted">Actualmente el motor automático de valor usa fútbol. Baloncesto y NFL se activarán cuando sus cuotas y mercados estén integrados; no se mostrarán como conectados antes de eso.</p></div><div class="crs-filter-block"><b>LIGAS / TORNEOS</b><div id="crsLeagueChips" class="crs-chip-row"></div><p class="muted">Las ligas se generan desde las oportunidades devueltas por el proveedor.</p></div><div class="crs-filter-block"><b>MERCADOS CLAVE</b><div id="crsMarketChips" class="crs-chip-row"></div></div><div class="crs-filter-block"><b>SELECCIONES EN LA COMBINADA</b><div id="crsLegs" class="crs-chip-row"></div></div><div class="crs-filter-block"><label for="crsMinProb"><b>PROBABILIDAD MÍNIMA</b> <strong id="crsProbValue">55%</strong></label><input id="crsMinProb" type="range" min="45" max="85" step="1" value="55"></div><div class="crs-filter-block"><label for="crsMinOdds"><b>CUOTA MÍNIMA</b> <strong id="crsOddsValue">1.50</strong></label><input id="crsMinOdds" type="range" min="1.2" max="4" step="0.05" value="1.5"></div><div class="crs-filter-block"><label class="field"><span>FECHA DE ANÁLISIS</span><input id="predictorDate" type="date"></label></div><button class="primary-btn full" id="runPredictor">GENERAR COMBINADA IA</button><button type="button" class="secondary-btn full" id="copyAllPicks" hidden>Copiar selecciones</button><div id="predictorStatus" class="form-note">Listo para consultar cuotas reales.</div><div id="crsFilterCount" class="muted">Aún no hay selecciones analizadas.</div></article><div id="predictorResults" class="predictor-results"></div><button type="button" class="primary-btn full" id="crsBuildCombo" hidden>CONSTRUIR COMBINADA CON ESTOS FILTROS</button><div id="crsComboResult" aria-live="polite"></div><article class="panel"><b>Transparencia</b><p class="muted">La probabilidad procede del consenso de cuotas sin margen de al menos tres casas. El motor actual evalúa los mercados disponibles en API-FOOTBALL. Las selecciones de una combinada no son necesariamente independientes; no se debe multiplicar probabilidades sin revisar correlación.</p></article>';
 main.insertBefore(section,main.querySelector('footer')||null);
 const show=()=>{document.querySelectorAll('.view').forEach(v=>{v.classList.toggle('active',v===section);v.hidden=v!==section});document.querySelectorAll('.nav-tab').forEach(b=>b.classList.toggle('active',b===tab))};
 tab.addEventListener('click',show);
 state.date=new Date().toLocaleDateString('en-CA',{timeZone:'America/Santiago'});$('predictorDate').value=state.date;
 renderFilters();
 section.addEventListener('click',e=>{
  const risk=e.target.closest('[data-risk]');if(risk){state.risk=risk.dataset.risk;renderFilters();renderResults();return}
  const c=e.target.closest('[data-group]');if(c){const {group,value}=c.dataset;if(group==='sport'){state.sport=value;renderFilters();renderResults();return}
   if(group==='league'){state.leagues=value==='__all'?[]:(state.leagues.includes(value)?state.leagues.filter(x=>x!==value):[...state.leagues,value]);}
   if(group==='market'){state.markets=value==='__all'?[]:(state.markets.includes(value)?state.markets.filter(x=>x!==value):[...state.markets,value]);}
   if(group==='legs')state.legs=Number(value);renderFilters();renderResults();return}
  const cp=e.target.closest('[data-copy]');if(cp){const p=state.all.find(x=>String(x.rank)===cp.dataset.copy);if(p){const f=p.fixture||{};copy('👑 CARLITOS RACHA SPORT\n'+p.event+'\n'+p.league+'\n'+p.pick.market+': '+p.pick.selection+'\nCuota '+num(p.pick.odds)+' · Prob. '+num(p.pick.probability,1)+'% · EV +'+num(p.pick.ev,1)+'%\nFuente: '+p.pick.source).then(()=>cp.textContent='✓ Copiado')}}
 });
 $('crsMinProb').addEventListener('input',e=>{state.minProb=Number(e.target.value);renderFilters();renderResults()});
 $('crsMinOdds').addEventListener('input',e=>{state.minOdds=Number(e.target.value);renderFilters();renderResults()});
 $('copyAllPicks').addEventListener('click',()=>copy(state.all.filter(matchesFilters).slice(0,7).map(p=>p.event+' | '+p.pick.market+' | '+p.pick.selection+' @ '+num(p.pick.odds)+' | Prob '+num(p.pick.probability,1)+'% | EV +'+num(p.pick.ev,1)+'%').join('\n')));
 $('runPredictor').addEventListener('click',async()=>{
  const btn=$('runPredictor'),status=$('predictorStatus');btn.disabled=true;btn.textContent='ANALIZANDO…';status.textContent='Consultando partidos y cuotas verificadas…';state.all=[];
  try{const r=await fetch(base()+'/api/engine/daily?date='+encodeURIComponent($('predictorDate').value),{headers:{Accept:'application/json'}});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'El backend no pudo generar el análisis.');state.all=d.picks||[];state.sport='football';status.textContent='Revisados '+d.fixturesChecked+' partidos · '+d.eligibleCount+' oportunidades válidas · fecha '+d.date+'.';renderFilters();renderResults();if(!state.all.length)status.textContent+=' El proveedor no encontró valor suficiente: SIN APUESTA.';if(d.shortfall)status.textContent+=' No se completan selecciones con picks débiles.';}
  catch(e){status.textContent='Error: '+e.message+' Comprueba el estado del backend y la clave API en Render.';renderResults()}
  finally{btn.disabled=false;btn.textContent='GENERAR COMBINADA IA'}
 });
 $('copyAllPicks').hidden=true;
 $('crsBuildCombo').addEventListener('click',()=>{
  const legs=state.all.filter(matchesFilters).slice(0,state.legs),box=$('crsComboResult');
  if(legs.length<2){box.innerHTML='<div class="form-note">SIN APUESTA: se necesitan al menos dos selecciones válidas con estos filtros.</div>';return}
  const odds=legs.reduce((v,p)=>v*Number(p.pick.odds),1),prob=legs.reduce((v,p)=>v*(Number(p.pick.probability)/100),1),ev=(odds*prob-1)*100;
  if(new Set(legs.map(p=>String(p.fixtureId||p.event))).size!==legs.length){box.innerHTML='<div class="form-note">SIN APUESTA: hay selecciones repetidas del mismo partido.</div>';return}
  if(ev<3){box.innerHTML='<div class="form-note">SIN APUESTA: la combinada calculada no alcanza EV +3%. Cuota '+num(odds)+' · Probabilidad conjunta '+num(prob*100,2)+'% · EV '+num(ev,2)+'%.</div>';return}
  box.innerHTML='<article class="panel predictor-pick"><span class="tag good">COMBINADA CON FILTROS</span><h3>'+legs.length+' selecciones</h3>'+legs.map(p=>'<p class="muted">'+esc(p.event)+' · '+esc(p.pick.selection)+' @ '+num(p.pick.odds)+'</p>').join('')+'<div class="predictor-grid"><div><small>Cuota total</small><b>'+num(odds)+'</b></div><div><small>Prob. conjunta</small><b>'+num(prob*100,2)+'%</b></div><div><small>EV estimado</small><b class="predictor-green">+'+num(ev,2)+'%</b></div></div><p class="muted">Cálculo matemático suponiendo independencia entre selecciones. Si hay correlación, esta probabilidad no es válida. No se calcula stake automático.</p></article>';
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();