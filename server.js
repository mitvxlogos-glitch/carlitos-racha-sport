'use strict';
const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_FOOTBALL_KEY;
const API_BASE = 'https://v3.football.api-sports.io';
const BASKETBALL_BASE = 'https://v1.basketball.api-sports.io';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';
app.disable('x-powered-by');
app.use((req,res,next)=>{res.setHeader('Access-Control-Allow-Origin',ALLOWED_ORIGIN);res.setHeader('Access-Control-Allow-Methods','GET,OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');if(req.method==='OPTIONS')return res.sendStatus(204);next();});
app.use(express.static(path.join(__dirname,'public')));
app.use(express.static(__dirname));
const cache = new Map();
const TTL = {leagues: 6*60*60*1000, fixtures: 2*60*1000, predictions: 60*60*1000, odds: 3*60*60*1000, status: 10*60*1000};
function cacheGet(k){const v=cache.get(k);if(!v||Date.now()-v.time>v.ttl){cache.delete(k);return null;}return v.data;}
function cacheSet(k,data,ttl){cache.set(k,{data,time:Date.now(),ttl});}
async function football(endpoint,params={},ttl=60000){
 if(!API_KEY)throw Object.assign(new Error('Falta configurar API_FOOTBALL_KEY en las variables de entorno del servidor.'),{status:503});
 const query=new URLSearchParams();for(const [k,v] of Object.entries(params)){if(v!==undefined&&v!==null&&String(v)!=='')query.set(k,String(v));}
 const url=API_BASE+'/'+endpoint+(query.size?'?'+query.toString():'');
 const key=url;const hit=cacheGet(key);if(hit)return {...hit,_cached:true};
 const response=await fetch(url,{method:'GET',headers:{'x-apisports-key':API_KEY},signal:AbortSignal.timeout(15000)});
 let body;try{body=await response.json()}catch{throw Object.assign(new Error('Respuesta no válida del proveedor deportivo.'),{status:502});}
 if(!response.ok|| (body.errors&&Object.keys(body.errors).length))throw Object.assign(new Error('API-FOOTBALL: '+JSON.stringify(body.errors||body.message||response.status)),{status:502});
 const result={get:body.get,results:body.results,paging:body.paging,response:body.response,errors:body.errors||[],provider:'API-FOOTBALL',cached:false};
 cacheSet(key,result,ttl);return result;
}
app.get('/api/health',(req,res)=>res.json({ok:true,service:'carlitos-racha-sport-api',version:'2.1.0-engine',engineDailyEndpoint:true,time:new Date().toISOString()}));
app.get('/api/status',async(req,res)=>{try{const data=await football('status',{},TTL.status);res.json({ok:true,configured:true,provider:'API-FOOTBALL',account:data.response?.account||data.response?.[0]?.account||data.response?.[0]||data.response||null,quota:{requests:data.response?.requests||data.response?.account?.requests||null},checkedAt:new Date().toISOString()});}catch(e){res.status(e.status||502).json({ok:false,configured:!!API_KEY,error:e.message});}});
app.get('/api/football/leagues',async(req,res)=>{try{const params={season:req.query.season,country:req.query.country,search:req.query.search};const data=await football('leagues',params,TTL.leagues);res.json(data);}catch(e){res.status(e.status||502).json({error:e.message});}});
app.get('/api/football/fixtures',async(req,res)=>{try{const date=req.query.date;if(!date&&!req.query.live&&!req.query.league&&!req.query.team)return res.status(400).json({error:'Indica date=YYYY-MM-DD, live=all, league o team.'});if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date))return res.status(400).json({error:'Fecha inválida. Usa YYYY-MM-DD.'});const params={date,live:req.query.live,league:req.query.league,season:req.query.season,team:req.query.team,next:req.query.next,last:req.query.last,timezone:req.query.timezone||'America/Santiago'};res.json(await football('fixtures',params,TTL.fixtures));}catch(e){res.status(e.status||502).json({error:e.message});}});
app.get('/api/football/predictions',async(req,res)=>{try{const fixture=Number(req.query.fixture);if(!Number.isInteger(fixture)||fixture<=0)return res.status(400).json({error:'fixture ID requerido.'});res.json(await football('predictions',{fixture},TTL.predictions));}catch(e){res.status(e.status||502).json({error:e.message});}});
app.get('/api/football/odds',async(req,res)=>{try{const fixture=Number(req.query.fixture);if(!Number.isInteger(fixture)||fixture<=0)return res.status(400).json({error:'fixture ID requerido.'});res.json(await football('odds',{fixture,bookmaker:req.query.bookmaker,bet:req.query.bet},TTL.odds));}catch(e){res.status(e.status||502).json({error:e.message});}});

async function basketball(endpoint,params={},ttl=60000){
 if(!API_KEY)throw Object.assign(new Error('Falta configurar API_FOOTBALL_KEY en Render.'),{status:503});
 const query=new URLSearchParams();for(const [k,v] of Object.entries(params)){if(v!==undefined&&v!==null&&String(v)!=='')query.set(k,String(v));}
 const url=BASKETBALL_BASE+'/'+endpoint+(query.size?'?'+query.toString():'');
 const key=url;const hit=cacheGet(key);if(hit)return {...hit,_cached:true};
 const response=await fetch(url,{method:'GET',headers:{'x-apisports-key':API_KEY},signal:AbortSignal.timeout(15000)});
 let body;try{body=await response.json()}catch{throw Object.assign(new Error('Respuesta no válida de API-BASKETBALL.'),{status:502});}
 if(!response.ok|| (body.errors&&Object.keys(body.errors).length))throw Object.assign(new Error('API-BASKETBALL: '+JSON.stringify(body.errors||body.message||response.status)),{status:502});
 const result={get:body.get,results:body.results,paging:body.paging,response:body.response,errors:body.errors||[],provider:'API-BASKETBALL',cached:false};
 cacheSet(key,result,ttl);return result;
}
app.get('/api/basketball/status',async(req,res)=>{try{const data=await basketball('status',{},TTL.status);res.json({ok:true,configured:true,provider:'API-BASKETBALL',account:data.response?.account||data.response?.[0]||data.response||null,checkedAt:new Date().toISOString()});}catch(e){res.status(e.status||502).json({ok:false,configured:!!API_KEY,error:e.message});}});
app.get('/api/basketball/leagues',async(req,res)=>{try{res.json(await basketball('leagues',{season:req.query.season,country:req.query.country,search:req.query.search||'NBA'},TTL.leagues));}catch(e){res.status(e.status||502).json({error:e.message});}});
app.get('/api/basketball/games',async(req,res)=>{try{const date=req.query.date;if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date))return res.status(400).json({error:'Indica date=YYYY-MM-DD.'});res.json(await basketball('games',{date,league:req.query.league,season:req.query.season,team:req.query.team,timezone:req.query.timezone||'America/Santiago'},TTL.fixtures));}catch(e){res.status(e.status||502).json({error:e.message});}});
app.get('/api/basketball/odds',async(req,res)=>{try{const game=Number(req.query.game);if(!Number.isInteger(game)||game<=0)return res.status(400).json({error:'game ID requerido.'});res.json(await basketball('odds',{game,bookmaker:req.query.bookmaker,bet:req.query.bet},TTL.odds));}catch(e){res.status(e.status||502).json({error:e.message});}});



// MOTOR PREDICTOR PRO: only creates candidates from real bookmaker odds.
// Probabilities are de-vigged bookmaker consensus, not independently validated forecasts.
const ENGINE_TTL = 5 * 60 * 1000;
const ENGINE_MARKETS = [
 {key:'winner',label:'Ganador',kind:'winner',minBooks:3},
 {key:'goals25',label:'Goles +2.5',kind:'goals25',minBooks:3},
 {key:'btts',label:'Ambos anotan',kind:'btts',minBooks:3},
 {key:'ht05',label:'Gol 1T +0.5',kind:'ht05',minBooks:3},
 {key:'corners75',label:'Córners +7.5',kind:'corners75',minBooks:3}
];
const median = values => { const a=values.slice().sort((x,y)=>x-y); if(!a.length)return null; const m=Math.floor(a.length/2); return a.length%2?a[m]:(a[m-1]+a[m])/2; };
const norm = value => String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
function marketOutcomes(bet, fixture, def) {
 const name=norm(bet.name), values=Array.isArray(bet.values)?bet.values:[];
 if(def.kind==='winner' && !(/match winner|1x2|full time result/.test(name)) ) return null;
 if(def.kind==='goals25' && !(/goal.*over.*under|over\/under.*goal|total goals/.test(name)) ) return null;
 if(def.kind==='btts' && !(/both teams.*score|btts/.test(name)) ) return null;
 if(def.kind==='ht05' && !((/first half|1st half|half time/.test(name)) && (/goal|over\/under|total/.test(name))) ) return null;
 if(def.kind==='corners75' && !(/corner/.test(name) && (/over|under|total/.test(name))) ) return null;
 const out={};
 for(const item of values){
  const label=norm(item.value), odd=Number(String(item.odd||'').replace(',','.'));
  if(!(odd>1&&Number.isFinite(odd)))continue;
  if(def.kind==='winner'){
   if(label==='home'||label==='1'||label.includes(norm(fixture.teams?.home?.name)))out.Home=odd;
   else if(label==='draw'||label==='x'||label==='tie')out.Draw=odd;
   else if(label==='away'||label==='2'||label.includes(norm(fixture.teams?.away?.name)))out.Away=odd;
  } else if(def.kind==='goals25'){
   if(/over\s*2[.,]5/.test(label))out.Over=odd;
   if(/under\s*2[.,]5/.test(label))out.Under=odd;
  } else if(def.kind==='btts'){
   if(label==='yes')out.Yes=odd;
   if(label==='no')out.No=odd;
  } else if(def.kind==='ht05'){
   if(/over\s*0[.,]5/.test(label))out.Over=odd;
   if(/under\s*0[.,]5/.test(label))out.Under=odd;
  } else if(def.kind==='corners75'){
   if(/over\s*7[.,]5/.test(label))out.Over=odd;
   if(/under\s*7[.,]5/.test(label))out.Under=odd;
  }
 }
 const required=def.kind==='winner'?['Home','Draw','Away']:def.kind==='btts'?['Yes','No']:['Over','Under'];
 return required.every(k=>out[k])?out:null;
}
function evaluateFixtureOdds(fixture, oddsData) {
 const response=oddsData.response||[];
 const books=response.flatMap(x=>x.bookmakers||[]);
 const picks=[];
 for(const def of ENGINE_MARKETS){
  const perBook=[];
  for(const book of books){
   let outcomes=null;
   for(const bet of (book.bets||[])){outcomes=marketOutcomes(bet,fixture,def);if(outcomes)break;}
   if(!outcomes)continue;
   const keys=Object.keys(outcomes), inv=keys.map(k=>1/outcomes[k]),sum=inv.reduce((a,b)=>a+b,0);
   if(!sum)continue;
   const probs={};keys.forEach((k,i)=>probs[k]=inv[i]/sum);
   perBook.push({name:book.name,outcomes,probs});
  }
  if(perBook.length<def.minBooks)continue;
  const selections=def.kind==='winner'?['Home','Draw','Away']:def.kind==='btts'?['Yes','No']:['Over'];
  for(const selection of selections){
   const comparablePrices=perBook.map(b=>b.outcomes[selection]).filter(v=>Number.isFinite(v)&&v>1);
   const medianPrice=median(comparablePrices);
   // Reject extreme price outliers instead of treating a possibly mismatched/stale quote as guaranteed value.
   const comparableBooks=perBook.filter(b=>b.outcomes[selection] <= medianPrice*1.35);
   const best=comparableBooks.reduce((a,b)=>b.outcomes[selection]>a.odds?{odds:b.outcomes[selection],book:b.name}:a,{odds:0,book:''});
   const fair=median(perBook.map(b=>b.probs[selection]).filter(Number.isFinite));
   if(!(best.odds>1&&fair>0&&fair<1&&medianPrice>1))continue;
   const ev=(fair*best.odds-1)*100, breakEven=100/best.odds;
   if(ev<3 || fair*100-breakEven<2)continue;
   const marketSelection=def.kind==='winner'?(selection==='Home'?'Local':selection==='Away'?'Visitante':'Empate')
     :def.kind==='btts'?'Sí':def.kind==='ht05'?'Más de 0.5 goles (1T)':def.kind==='corners75'?'Más de 7.5 córners':'Más de 2.5 goles';
   picks.push({market:def.label,selection:marketSelection,odds:best.odds,bookmaker:best.book,probability:fair*100,breakEven,ev,booksCount:perBook.length,source:'API-FOOTBALL · consenso sin margen',verifiedAt:new Date().toISOString()});
  }
 }
 picks.sort((a,b)=>b.ev-a.ev);
 return picks[0]||null;
}
async function mapLimit(items,limit,worker){
 const out=new Array(items.length);let cursor=0;
 const runners=Array.from({length:Math.min(limit,items.length)},async()=>{while(true){const i=cursor++;if(i>=items.length)return;try{out[i]=await worker(items[i],i);}catch(e){out[i]={error:e.message};}}});
 await Promise.all(runners);return out;
}
app.get('/api/engine/daily',async(req,res)=>{
 try{
  const date=String(req.query.date||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return res.status(400).json({ok:false,error:'Indica date=YYYY-MM-DD.'});
  const fixtureData=await football('fixtures',{date,timezone:'America/Santiago'},TTL.fixtures);
  const now=Date.now();
  const fixtures=(fixtureData.response||[]).filter(x=>{
   const status=x.fixture?.status?.short;
   return x.fixture?.date && new Date(x.fixture.date).getTime()>now && (!status||status==='NS'||status==='TBD');
  }).slice(0,20);
  const evaluated=await mapLimit(fixtures,3,async fixture=>{
   const id=Number(fixture.fixture?.id);if(!id)return null;
   const odds=await football('odds',{fixture:id},ENGINE_TTL);
   const pick=evaluateFixtureOdds(fixture,odds);
   if(!pick)return null;
   return {fixtureId:id,event:(fixture.teams?.home?.name||'Local')+' vs '+(fixture.teams?.away?.name||'Visitante'),league:fixture.league?.name||'Fútbol',kickoff:fixture.fixture?.date||null,fixture,pick};
  });
  const candidates=evaluated.filter(x=>x&&!x.error&&x.pick).sort((a,b)=>b.pick.ev-a.pick.ev);
  const chosen=candidates.slice(0,7).map((x,i)=>({...x,rank:i+1}));
  res.json({ok:true,date,generatedAt:new Date().toISOString(),provider:'API-FOOTBALL',fixturesChecked:fixtures.length,eligibleCount:candidates.length,picks:chosen,shortfall:Math.max(0,7-chosen.length),method:'Probabilidad consenso sin margen (de-vig) de al menos 3 casas por mercado; se excluyen cuotas superiores a 1.35 veces la mediana del mismo mercado para reducir outliers. No es una probabilidad independiente ni garantía de valor.',rules:{minimumEV:3,minimumEdgePercentagePoints:2,minimumBookmakers:3,maxPicks:7}});
 }catch(e){res.status(e.status||502).json({ok:false,error:e.message||'No se pudo generar el Predictor Pro.'});}
});

app.get('/api/*',(req,res)=>res.status(404).json({error:'Endpoint no encontrado.'}));
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'index.html')));
app.listen(PORT,()=>console.log('CARLITOS RACHA SPORT API listening on '+PORT));
