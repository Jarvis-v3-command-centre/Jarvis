// FREE test 2: does API-Football carry Betway prices and goal-market odds? Uses about 12 requests.
const fs=require('fs');
const K=process.env.APIFOOTBALL_KEY,B='https://v3.football.api-sports.io',D=process.env.PROBE_DELAY==null?7000:+process.env.PROBE_DELAY;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out={note:'API-Football test 2: Betway and goal-market odds',errors:[],results:[]};
const day=n=>new Date(Date.now()+7200000+n*864e5).toISOString().slice(0,10);
async function api(path){
 await sleep(D);
 try{const r=await fetch(B+path,{headers:{'x-apisports-key':K}});const j=await r.json();
  const e=j.errors&&(Array.isArray(j.errors)?j.errors:Object.values(j.errors));
  if(r.status!=200||(e&&e.length))out.errors.push({path,http:r.status,msg:e&&e.join('; ')});
  return j}catch(e){out.errors.push({path,msg:String(e.message||e)});return {}}}
(async()=>{
 if(!K){out.errors.push({msg:'APIFOOTBALL_KEY secret is missing'});return save()}
 const bets=await api('/odds/bets');
 out.betTypes=(bets.response||[]).filter(b=>/over|under|goals|total/i.test(b.name)).slice(0,25).map(b=>b.id+': '+b.name);
 const bk=await api('/odds/bookmakers');const ids={};(bk.response||[]).forEach(b=>{if(b.name)ids[b.name]=b.id});
 out.bookmakerIds=ids;
 const want=['Betway','Bet365','Pinnacle','William Hill','1xBet','10Bet'];
 for(const name of want){
  if(!ids[name]){out.results.push({bookmaker:name,note:'not in bookmaker list'});continue}
  for(const d of (name=='Betway'?[day(0),day(1)]:[day(0)])){
   const o=await api('/odds?date='+d+'&bookmaker='+ids[name]);
   const R=o.response||[],r={bookmaker:name,id:ids[name],date:d,pages:o.paging&&o.paging.total,fixturesOnPage1:R.length};
   const ou=R.filter(x=>x.bookmakers[0]&&x.bookmakers[0].bets.some(b=>b.name=='Goals Over/Under'));
   r.withGoalsOverUnder=ou.length;
   const ex=ou[0];
   if(ex){const g=ex.bookmakers[0].bets.find(b=>b.name=='Goals Over/Under').values;const v=n=>(g.find(x=>x.value==n)||{}).odd;
    r.example={league:ex.league.country+' - '+ex.league.name,fixtureId:ex.fixture.id,over15:v('Over 1.5'),over25:v('Over 2.5'),under25:v('Under 2.5'),under35:v('Under 3.5')}}
   r.leaguesOnPage1=[...new Set(R.map(x=>x.league.country+' - '+x.league.name))].slice(0,10);
   out.results.push(r)}}
 save()})();
function save(){fs.mkdirSync('data',{recursive:true});fs.writeFileSync('data/apiprobe2.json',JSON.stringify(out,null,1));console.log(JSON.stringify(out,null,1).slice(0,2500))}
