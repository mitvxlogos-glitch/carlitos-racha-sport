'use strict';
const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_FOOTBALL_KEY;
const API_BASE = 'https://v3.football.api-sports.io';\nconst BASKETBALL_BASE = 'https://v1.basketball.api-sports.io';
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
app.get('/api/health',(req,res)=>res.json({ok:true,service:'carlitos-racha-sport-api',time:new Date().toISOString()}));
app.get('/api/status',async(req,res)=>{try{const data=await football('status',{},TTL.status);res.json({ok:true,configured:true,provider:'API-FOOTBALL',account:data.response?.account||data.response?.[0]?.account||data.response?.[0]||data.response||null,quota:{requests:data.response?.requests||data.response?.account?.requests||null},checkedAt:new Date().toISOString()});}catch(e){res.status(e.status||502).json({ok:false,configured:!!API_KEY,error:e.message});}});
app.get('/api/football/leagues',async(req,res)=>{try{const params={season:req.query.season,country:req.query.country,search:req.query.search};const data=await football('leagues',params,TTL.leagues);res.json(data);}catch(e){res.status(e.status||502).json({error:e.message});}});
app.get('/api/football/fixtures',async(req,res)=>{try{const date=req.query.date;if(!date&&!req.query.live&&!req.query.league&&!req.query.team)return res.status(400).json({error:'Indica date=YYYY-MM-DD, live=all, league o team.'});if(date&&!/^\\d{4}-\\d{2}-\\d{2}$/.test(date))return res.status(400).json({error:'Fecha inválida. Usa YYYY-MM-DD.'});const params={date,live:req.query.live,league:req.query.league,season:req.query.season,team:req.query.team,next:req.query.next,last:req.query.last,timezone:req.query.timezone||'America/Santiago'};res.json(await football('fixtures',params,TTL.fixtures));}catch(e){res.status(e.status||502).json({error:e.message});}});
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
app.get('/api/basketball/games',async(req,res)=>{try{const date=req.query.date;if(!date||!/^\\d{4}-\\d{2}-\\d{2}$/.test(date))return res.status(400).json({error:'Indica date=YYYY-MM-DD.'});res.json(await basketball('games',{date,league:req.query.league,season:req.query.season,team:req.query.team,timezone:req.query.timezone||'America/Santiago'},TTL.fixtures));}catch(e){res.status(e.status||502).json({error:e.message});}});
app.get('/api/basketball/odds',async(req,res)=>{try{const game=Number(req.query.game);if(!Number.isInteger(game)||game<=0)return res.status(400).json({error:'game ID requerido.'});res.json(await basketball('odds',{game,bookmaker:req.query.bookmaker,bet:req.query.bet},TTL.odds));}catch(e){res.status(e.status||502).json({error:e.message});}});
\napp.get('/api/*',(req,res)=>res.status(404).json({error:'Endpoint no encontrado.'}));
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'index.html')));
app.listen(PORT,()=>console.log('CARLITOS RACHA SPORT API listening on '+PORT));
