// V3 MASTER REFERENCE GUIDE: Rule Sets A-E. Do not edit unless you mean to change V3.
exports.RULES_VERSION='V3';
exports.grade=(mk,a,b)=>({O15:a+b>=2,O25:a+b>=3,U25:a+b<=2,U35:a+b<=3,W1:a>b,W2:b>a})[mk];
exports.flag=(mk,a,b)=>{const t=a+b;return (mk=='O15'&&t>=2||mk=='O25'&&t>=3)?'secured':(mk=='U25'&&t>=3||mk=='U35'&&t>=4)?'busted':''};
exports.evaluate=(p,S)=>{
 const n=x=>x==null||x===''?NaN:+x,o=p.o||{},avg=n(p.avg),coef=n(p.coef),fo=n(p.favOdds),dz=S.deadZone||[2.01,2.29],tags=[];
 if(![o.o15,o.o25,o.u25,o.u35].some(x=>n(x)>1)||p.susp)return {skip:'E: Betway odds missing'};
 const sc=String(p.sc||'').match(/(\d+)\D+(\d+)/);if(!sc||isNaN(avg))return {skip:'E: no Forebet score or avg'};
 const a=+sc[1],b=+sc[2],tot=a+b,mar=Math.abs(a-b);
 if(tot>=4&&avg<=2.0||tot<=1&&avg>=2.75)return {skip:'E: scoreline contradicts avg goals'};
 let mk,why;
 if(avg>=2.75)mk='O25';
 else if(avg>=2.30)mk='O15';
 else if(avg>=dz[0]&&avg<=dz[1]){
  if(p.sec&&(p.dm>=2||p.gk||p.c5>=2)){mk='O15';tags.push('dz-rescue');why='dead zone rescued by models + defence injuries'}
  else return {skip:'A: dead zone'}}
 else if(avg>dz[1])mk='O15';
 else mk='U25';
 if(tot==3&&avg<=2.0&&mk[0]=='O'){mk='U25';tags.push('math-override')}
 if(mk=='O15'&&n(o.o15)<1.12){mk='O25';tags.push('step-up')}
 else if(mk=='O25'&&n(o.o25)>1.65){mk='O15';tags.push('step-down')}
 else if(mk=='U25'&&n(o.u25)>2.0){mk='U35';tags.push('step-up-under')}
 const lock=p.type=='league'&&coef>1.40&&coef<1.95&&fo>=coef&&mar>=2&&avg>=2.40&&(p.fav=='1'||p.fav=='2');
 const risky=p.ts||p.derby||p.rot;
 if(lock&&!risky){mk='W'+p.fav;tags.push('lock5')}
 else if(lock&&risky&&mk[0]!='O'){mk='O15';why='win favourite downgraded (top scorer out/derby/rotation)';tags.push('downgrade')}
 let hi=false;
 if(mk[0]=='O'){
  if(p.wx||p.bs){if(mk=='O25'){mk='O15';tags.push('weather-down')}else return {skip:'D: bad weather or both strikers out'}}
  if(p.dm>=2||p.gk||p.c5>=2){hi=true;tags.push('injury-edge')}}
 const odds=n(({O15:o.o15,O25:o.o25,U25:o.u25,U35:o.u35,W1:o.h,W2:o.a})[mk]);
 if(!(odds>1))return {skip:'E: odds missing for chosen market'};
 const names={O15:'Over 1.5 Goals',O25:'Over 2.5 Goals',U25:'Under 2.5 Goals',U35:'Under 3.5 Goals',W1:'Home Win (1)',W2:'Away Win (2)'};
 const conf=50+(p.sec?20:0)+(hi?20:0)+(mk[0]=='W'?8:0)+(p.type=='league'?5:-15);
 return {mk,market:names[mk],odds,hi,conf,tags,just:p.just||why||`Avg goals ${avg}, predicted ${a}-${b}${p.sec?', backup models agree':''}`};
};
