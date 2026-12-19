const {rd,wr,gem,JA,ymd,sast,sleep}=require('./lib'),V=require('./v3');
const S=Object.assign({days:[5,6,0],extraDates:[],skipDates:[],maxPicks:50,skipLeagues:[],deadZone:[2.01,2.29]},rd('settings.json',{}));
const MAP={'0 8 * * *':'picks','*/10 8-21 * * *':'live','30 21 * * *':'backtest','0 5 * * 1':'review'};
const task=process.env.TASK||MAP[process.env.SCHEDULE]||'picks',force=!!process.env.TASK;
const now=sast(),today=ymd(now),stamp=now.toISOString().slice(0,16).replace('T',' ');
const active=(S.days.includes(now.getUTCDay())||S.extraDates.includes(today))&&!S.skipDates.includes(today);
const st=rd('status.json',{agents:{}});st.agents=st.agents||{};
const mark=(k,s,t)=>{st.agents[k]={s,t:t||'',at:stamp}};
const done=()=>{st.active=active;st.updated=stamp;wr('status.json',st)};
const LIVE=['1H','HT','2H','ET','BT','P','LIVE','INT'],FIN=['FT','AET','PEN'],VOID=['PST','CANC','ABD','SUSP','AWD','WO'];
const nw=s=>new Set(String(s).toLowerCase().match(/[a-z]{4,}/g)||[]),ov=(a,b)=>[...a].some(w=>b.has(w));
const find=(fx,p)=>{const t=p.m.split(/\s+(?:vs?\.?|-)\s+/i);const H=nw(t[0]),A=nw(t[1]);return fx.find(f=>ov(H,nw(f.teams.home.name))&&ov(A,nw(f.teams.away.name)))};
async function fixtures(){const k=process.env.APIFOOTBALL_KEY;if(!k)return null;
 const r=await fetch(`https://v3.football.api-sports.io/fixtures?date=${today}&timezone=Africa/Johannesburg`,{headers:{'x-apisports-key':k}});
 const j=await r.json();return j.response||[]}
function apply(p,f){const s=f.fixture.status.short,h=f.goals.home||0,a=f.goals.away||0;
 if(LIVE.includes(s)){p.live={h,a,min:f.fixture.status.elapsed,s};p.flag=V.flag(p.mk,h,a)}
 else if(FIN.includes(s)){p.final=h+'-'+a;p.res=V.grade(p.mk,h,a)?'hit':'miss';delete p.live;delete p.flag}
 else if(VOID.includes(s)){p.res='void';delete p.live}}
const logRun=(m)=>console.log(`[${stamp}] ${task}: ${m}`);
async function picks(){
 if(!active&&!force){logRun('not an active day, sleeping');mark('a4','sleep','Not an active day');return done()}
 try{
 mark('a1','run');const f=await gem(`Today is ${today} (South Africa). List as many football fixtures as possible for today from ALL leagues on Betway South Africa (betway.co.za). For each: kickoff time in SAST, league, teams, competition type (league/cup/friendly/youth), and Betway odds for Home, Draw, Away, Over 1.5, Over 2.5, Under 2.5, Under 3.5 where visible. Plain list, no commentary.`);mark('a1','done','Fixtures found');
 mark('a2','run');const m=await gem(`For these fixtures, get from Forebet: average goals, predicted scoreline, 1X2 coefficient and the favourite. Also say if PredictZ, WinDrawWin and FootyStats agree on the winner or goal trend.\n${f}`);mark('a2','done','Math verified');
 mark('a3','run');const n=await gem(`For these fixtures, find: last 5 games goals scored and conceded per team, missing top strikers, injured #1 goalkeepers or defenders (count of starting defenders out), suspensions, derbies, heavy rotation, bad weather forecast.\n${f}`);mark('a3','done','News gathered');
 mark('a4','run');
 const raw=await gem(`V3 MASTER REFERENCE GUIDE: only matches on Betway South Africa today. Need Betway odds, Forebet avg goals, predicted scoreline, 1X2 coef, whether PredictZ/WinDrawWin/FootyStats agree, last-5 form, injuries, suspensions.\nCombine this data. Output ONLY a JSON array, one object per fixture, no commentary. Keys: ko (HH:MM SAST), lg, m ("Home vs Away"), type ("league" or "other"), o:{h,d,a,o15,o25,u25,u35} (numbers or null), avg (Forebet avg goals), sc (Forebet scoreline like "2-1"), coef (favourite coef), fav ("1" or "2"), favOdds (Betway odds of favourite), sec (true if backup models agree), dm (starting defenders missing for the team expected to concede), gk (true if a #1 goalkeeper is out), c5 (goals conceded per game last 5 by the weaker defence), ts (favourite missing top scorer), derby, rot (rotating for midweek cup), wx (heavy rain/snow), bs (both teams missing main strikers), susp (Betway market suspended), just (one-sentence proof). Never invent numbers: use null if unknown.\nFIXTURES:\n${f}\nMATH:\n${m}\nNEWS:\n${n}`,false);
 const all=JA(raw),out=[],skipped=[];
 all.forEach(p=>{if(S.skipLeagues.some(l=>String(p.lg).toLowerCase().includes(l.toLowerCase()))){skipped.push(p.m+' - skipped league (your settings)');return}
  const r=V.evaluate(p,S);r.skip?skipped.push(p.m+' - '+r.skip):out.push({ko:p.ko,lg:p.lg,m:p.m,type:p.type,avg:p.avg,sc:p.sc,coef:p.coef,sec:!!p.sec,...r})});
 out.sort((a,b)=>(b.hi-a.hi)||String(a.ko).localeCompare(String(b.ko)));
 const list=out.slice(0,S.maxPicks).map((p,i)=>({id:today+'-'+i,date:today,v:V.RULES_VERSION,...p}));
 wr('picks.json',{date:today,generated:stamp,scanned:all.length,skipped:skipped.slice(0,60),picks:list});
 mark('a4','done',`${list.length} picks, ${skipped.length} skipped`);logRun(list.length+' picks');
 }catch(e){['a1','a2','a3','a4'].forEach(k=>{if(st.agents[k]&&st.agents[k].s=='run')mark(k,'err',e.message)});logRun('FAILED '+e.message)}
 done()}
async function live(final){
 const P=rd('picks.json',{picks:[]});if(P.date!=today||!P.picks.length){logRun('no picks today');return done()}
 try{mark('live','run');const fx=await fixtures();
  if(fx){P.picks.forEach(p=>{if(p.res)return;const f=find(fx,p);if(f)apply(p,f)});wr('picks.json',P);mark('live','done',stamp)}
  else mark('live','off','No live score key. Add APIFOOTBALL_KEY secret')
 }catch(e){mark('live','err',e.message)}
 if(!final)return done()}
async function backtest(){
 await live(true);const P=rd('picks.json',{picks:[]});if(P.date!=today)return done();
 mark('bt','run');
 try{const pend=P.picks.filter(p=>!p.res);
  if(pend.length&&process.env.GEMINI_API_KEY){
   const r=JA(await gem(`Find the FINAL full-time scores for these football matches played today. Output ONLY a JSON array of {id, score:"H-A"} (score null if not finished).\n`+pend.map(p=>`${p.id}: ${p.m} (${p.lg}) at ${p.ko}`).join('\n')));
   r.forEach(x=>{const p=P.picks.find(q=>q.id==x.id),s=String(x.score||'').match(/(\d+)\D+(\d+)/);if(!p||!s)return;p.final=x.score;p.res=V.grade(p.mk,+s[1],+s[2])?'hit':'miss';delete p.live;delete p.flag})}
  wr('picks.json',P);
  const H=rd('history.json',[]),ids=new Set(H.map(h=>h.id));
  P.picks.filter(p=>p.res&&p.res!='void'&&!ids.has(p.id)).forEach(p=>H.push({id:p.id,date:p.date,ko:p.ko,lg:p.lg,m:p.m,type:p.type,mk:p.mk,odds:p.odds,hi:p.hi,sec:p.sec,avg:p.avg,coef:p.coef,tags:p.tags,res:p.res,final:p.final,v:p.v}));
  wr('history.json',H);const w=P.picks.filter(p=>p.res=='hit').length,l=P.picks.filter(p=>p.res=='miss').length;
  mark('bt','done',`${w} hit, ${l} miss`);logRun(`${w} hit ${l} miss`)
 }catch(e){mark('bt','err',e.message)}
 done()}
/* ---------- weekly learning: Analyst + Skeptic ---------- */
const band=(x,c)=>{if(x==null||isNaN(x))return null;for(const [lim,n] of c)if(x<lim)return n;return c[c.length-1][1]};
const DIMS={
 market:p=>p.mk,league:p=>p.lg,level:p=>p.hi?'HIGH':'Standard',models:p=>p.sec?'Models agree':'Models split',type:p=>p.type,
 avgBand:p=>band(+p.avg,[[2.01,'avg<=2.0'],[2.3,'avg 2.0-2.3'],[2.75,'avg 2.3-2.75'],[3.2,'avg 2.75-3.2'],[99,'avg 3.2+']]),
 oddsBand:p=>band(+p.odds,[[1.15,'odds<1.15'],[1.3,'odds 1.15-1.3'],[1.5,'odds 1.3-1.5'],[1.8,'odds 1.5-1.8'],[99,'odds 1.8+']]),
 weekday:p=>['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(p.date+'T12:00:00Z').getUTCDay()],
 kickoff:p=>band(parseInt(p.ko),[[13,'before 13h'],[16,'13h-16h'],[19,'16h-19h'],[99,'19h+']]),
 rule:p=>(p.tags&&p.tags.length)?p.tags[0]:'plain'};
function stats(H){
 const bm={};H.forEach(p=>{const b=bm[p.mk]=bm[p.mk]||{n:0,w:0};b.n++;if(p.res=='hit')b.w++});
 const base=m=>bm[m].w/bm[m].n,out={};
 for(const [d,fn] of Object.entries(DIMS)){const g={};
  H.forEach(p=>{const k=fn(p);if(k==null)return;const x=g[k]=g[k]||{n:0,w:0,pl:0,ex:0,va:0};const q=base(p.mk);x.n++;x.ex+=q;x.va+=q*(1-q);if(p.res=='hit'){x.w++;x.pl+=p.odds-1}else x.pl-=1});
  out[d]=Object.entries(g).map(([k,x])=>({k,n:x.n,hit:+(100*x.w/x.n).toFixed(1),roi:+(100*x.pl/x.n).toFixed(1),z:d=='market'||x.va==0?0:+((x.w-x.ex)/Math.sqrt(x.va)).toFixed(2)})).filter(r=>r.n>=8).sort((a,b)=>b.n-a.n)}
 return out}
async function review(){
 const H=rd('history.json',[]);const R={date:today,generated:stamp,total:H.length};
 if(H.length<30){R.note='Not enough results yet. The first review needs at least 30 finished picks.';R.suggestions=[];wr('review.json',R);mark('rv','done','Waiting for data');return done()}
 try{mark('rv','run');R.stats=stats(H);
  const wk=H.filter(p=>p.date>=ymd(new Date(now-7*864e5)));const sm=a=>({n:a.length,hit:a.length?+(100*a.filter(p=>p.res=='hit').length/a.length).toFixed(1):0,roi:a.length?+(100*a.reduce((s,p)=>s+(p.res=='hit'?p.odds-1:-1),0)/a.length).toFixed(1):0});
  R.overall=sm(H);R.week=sm(wk);
  const hot=[];for(const [d,rows] of Object.entries(R.stats))rows.forEach(r=>{if(d!='market')hot.push({dim:d,...r})});hot.sort((a,b)=>Math.abs(b.z)-Math.abs(a.z));
  const analyst=await gem(`You are the Weekly Analyst for a football picks system that follows the V3 rulebook. V3 must NOT be changed or broken. Study these results (z = how far a group is above or below what is normal for its market; roi = profit per 100 staked at flat stakes).\nOVERALL: ${JSON.stringify(R.overall)}\nLAST 7 DAYS: ${JSON.stringify(R.week)}\nBY MARKET: ${JSON.stringify(R.stats.market)}\nGROUPS (strongest signals first): ${JSON.stringify(hot.slice(0,40))}\nWrite up to 10 suggestions as ONLY a JSON array of {kind:"avoid"|"consider"|"watch", title, evidence (plain words with the numbers), n, strength:"strong"|"moderate"|"early", apply}. Rules: strong needs n>=50 and abs(z)>=2; moderate needs n>=30 and abs(z)>=1.65; anything smaller is kind "watch" with strength "early". "apply" is a settings patch ONLY when it is {"skipLeagues":["League name"]} or {"deadZone":[low,high]}, else null. Never suggest changing the V3 core rules. Be honest about luck.`,false);
  let sug=JA(analyst);mark('rv','done','Analyst done');mark('sk','run');
  const sk=await gem(`You are the Skeptic. Check each suggestion below against the numbers. Small samples and luck are the enemy. Return ONLY the JSON array with each item plus: verdict ("keep"|"downgrade"|"drop") and note (one sentence, plain words). Drop anything not backed by the numbers.\nOVERALL: ${JSON.stringify(R.overall)}\nGROUPS: ${JSON.stringify(hot.slice(0,40))}\nSUGGESTIONS: ${JSON.stringify(sug)}`,false);
  sug=JA(sk).filter(s=>s.verdict!='drop').map(s=>s.verdict=='downgrade'?{...s,kind:'watch',strength:'early'}:s);
  R.suggestions=sug;wr('review.json',R);mark('sk','done',sug.length+' kept');mark('rv','done',stamp);logRun(sug.length+' suggestions')
 }catch(e){['rv','sk'].forEach(k=>{if(st.agents[k]&&st.agents[k].s=='run')mark(k,'err',e.message)});logRun('FAILED '+e.message)}
 done()}
({picks,live:()=>live(false),backtest,review})[task]().catch(e=>{console.error(e);process.exit(0)});
