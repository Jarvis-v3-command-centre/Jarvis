const fs=require('fs');
exports.rd=(f,d)=>{try{return JSON.parse(fs.readFileSync('data/'+f,'utf8'))}catch(e){return d}};
exports.wr=(f,v)=>{fs.mkdirSync('data',{recursive:true});fs.writeFileSync('data/'+f,JSON.stringify(v,null,1))};
exports.sast=()=>new Date(Date.now()+7200000);
exports.ymd=d=>d.toISOString().slice(0,10);
exports.sleep=ms=>new Promise(r=>setTimeout(r,ms));
const MODELS=(process.env.GEMINI_MODEL||'gemini-3.5-flash,gemini-3.1-flash-lite,gemini-2.5-flash-lite').split(',');
async function call(m,prompt,search,k){
 const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+m+':generateContent?key='+k,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],...(search?{tools:[{google_search:{}}]}:{})})});
 const j=await r.json().catch(()=>({}));
 if(r.ok)return {ok:1,text:((j.candidates&&j.candidates[0]&&j.candidates[0].content&&j.candidates[0].content.parts)||[]).map(p=>p.text||'').join('')};
 return {ok:0,status:r.status,msg:String((j.error&&j.error.message)||r.status)};
}
exports.gem=async(prompt,search=true)=>{
 const k=process.env.GEMINI_API_KEY;if(!k)throw new Error('GEMINI_API_KEY secret is missing');
 const errs=[];
 for(const m of MODELS){
  for(let i=0;i<2;i++){
   const x=await call(m,prompt,search,k);
   if(x.ok)return x.text;
   if((x.status==503||x.status==429)&&i==0){await exports.sleep(30000);continue}
   let note=m+(search?' WITH search':'')+' -> '+x.status+' '+x.msg.slice(0,150);
   if(search&&x.status!=404){const y=await call(m,'Reply with OK',false,k);note+=y.ok?' [works WITHOUT search]':' [also fails without search]'}
   errs.push(note);break;
  }
 }
 throw new Error('No Gemini model worked. '+errs.join(' | '));
};
exports.JA=t=>{const m=t.match(/\[[\s\S]*\]/);return JSON.parse(m?m[0]:t)};
