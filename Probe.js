const fs=require('fs');
const T=[
['Forebet','https://www.forebet.com/en/football-predictions','Avg'],
['PredictZ','https://www.predictz.com/predictions/today/','predict'],
['WinDrawWin','https://www.windrawwin.com/predictions/today/','win'],
['FootyStats','https://footystats.org/predictions','predict'],
['Premier Injuries','https://www.premierinjuries.com/injury-table.php','injur'],
['Betway SA','https://www.betway.co.za/sport/soccer','odds']
];
(async()=>{const out=[];
for(const [n,u,k] of T){
 try{const r=await fetch(u,{headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36','Accept-Language':'en'},redirect:'follow',signal:AbortSignal.timeout(20000)});
  const t=await r.text();
  out.push({site:n,status:r.status,bytes:t.length,hasKeyword:t.toLowerCase().includes(k.toLowerCase()),blocked:/captcha|cloudflare|access denied|unusual activity|enable javascript/i.test(t.slice(0,6000))});
 }catch(e){out.push({site:n,error:String(e.message||e)})}}
fs.mkdirSync('data',{recursive:true});
fs.writeFileSync('data/probe.json',JSON.stringify(out,null,1));console.log(out);
})();
