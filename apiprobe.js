// FREE coverage test for API-Football. Uses about 15 of your 100 free daily requests.
const fs=require('fs');
const K=process.env.APIFOOTBALL_KEY,B='https://v3.football.api-sports.io',D=process.env.PROBE_DELAY==null?7000:+process.env.PROBE_DELAY;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out={note:'API-Football coverage test',errors:[],samples:[]};
const today=new Date(Date.now()+7200000).toISOString().slice(0,10);out.date=today;
async function api(path){
 await sleep(D);
 try{const r=await fetch(B+path,{headers:{'x-apisports-key':K}});const j=await r.json();
  const e=j.errors&&(Array.isArray(j.errors)?j.errors:Object.values(j.errors));
  if(r.status!=200||(e&&e.length)){out.errors.push({path,http:r.status,msg:e&&e.join('; ')})}
  return j}catch(e){out.errors.push({path,msg:String(e.message||e)});return {}}}
(async()=>{
 if(!K){out.errors.push({msg:'APIFOOTBALL_KEY secret is missing'});return save()}
 const s=await api('/status');const R=s.response||{};
 out.account={plan:R.subscription&&R.subscription.plan,active:R.subscription&&R.subscription.active,usedToday:R.requests&&R.requests.current,dailyLimit:R.requests&&R.requests.limit_day};
 const bk=await api('/odds/bookmakers');const list=(bk.response||[]).map(b=>b.name);
 out.bookmakers={count:list.length,betwayNames:list.filter(n=>/betway/i.test(n)),saBookmakersFound:list.filter(n=>/hollywood|supabets|sportingbet|world sports|10bet|gbets|sunbet|lulabet|betfred|bet365|1xbet/i.test(n)),allNames:list.slice(0,80)};
 const fx=await api('/fixtures?date='+today+'&timezone=Africa/Johannesburg');const F=fx.response||[];
 const by={};F.forEach(f=>{const k=f.league.country+' - '+f.league.name;by[k]=(by[k]||0)+1});
 out.fixturesToday={total:F.length,leaguesTop20:Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,20)};
 const NS=F.filter(f=>f.fixture.status.short=='NS'),top=[39,140,78,135,61,2,3,88,94,144],pick=[];
 NS.filter(f=>top.includes(f.league.id)).slice(0,2).forEach(f=>pick.push(f));
 const psl=NS.find(f=>f.league.id==288);if(psl)pick.push(psl);
 if(!pick.length)NS.slice(0,3).forEach(f=>pick.push(f));
 for(const f of pick){
  const id=f.fixture.id,s={match:f.teams.home.name+' vs '+f.teams.away.name,league:f.league.country+' - '+f.league.name,kickoff:f.fixture.date};
  const od=await api('/odds?fixture='+id);const bks=(od.response&&od.response[0]&&od.response[0].bookmakers)||[];
  s.oddsBookmakers=bks.map(b=>b.name);
  const bw=bks.find(b=>/betway/i.test(b.name));s.hasBetway=!!bw;
  const src=bw||bks[0];
  if(src){s.oddsFrom=src.name;const get=n=>(src.bets.find(b=>b.name==n)||{values:[]}).values;
   const pr=n=>{const v=get('Goals Over/Under').find(x=>x.value==n);return v&&v.odd};
   s.odds={home:(get('Match Winner').find(x=>x.value=='Home')||{}).odd,draw:(get('Match Winner').find(x=>x.value=='Draw')||{}).odd,away:(get('Match Winner').find(x=>x.value=='Away')||{}).odd,over15:pr('Over 1.5'),over25:pr('Over 2.5'),under25:pr('Under 2.5'),under35:pr('Under 3.5')}}
  const inj=await api('/injuries?fixture='+id);s.injuriesListed=(inj.response||[]).length;s.injuriesSample=(inj.response||[]).slice(0,4).map(i=>i.team.name+': '+i.player.name+' ('+(i.player.reason||i.player.type)+')');
  const pd=await api('/predictions?fixture='+id);const p=pd.response&&pd.response[0];
  if(p){s.prediction={advice:p.predictions.advice,underOver:p.predictions.under_over,goals:p.predictions.goals,percent:p.predictions.percent,homeForm:p.teams&&p.teams.home&&p.teams.home.last_5&&p.teams.home.last_5.form,awayForm:p.teams&&p.teams.away&&p.teams.away.last_5&&p.teams.away.last_5.form}}
  out.samples.push(s)}
 const st=await api('/status');out.usedAfter=st.response&&st.response.requests&&st.response.requests.current;
 save()})();
function save(){fs.mkdirSync('data',{recursive:true});fs.writeFileSync('data/apiprobe.json',JSON.stringify(out,null,1));console.log(JSON.stringify(out,null,1).slice(0,3000))}
