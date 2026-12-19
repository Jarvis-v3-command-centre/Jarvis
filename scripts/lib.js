const fs=require('fs');
exports.rd=(f,d)=>{try{return JSON.parse(fs.readFileSync('data/'+f,'utf8'))}catch(e){return d}};
exports.wr=(f,v)=>{fs.mkdirSync('data',{recursive:true});fs.writeFileSync('data/'+f,JSON.stringify(v,null,1))};
exports.sast=()=>new Date(Date.now()+7200000); // use getUTC* on it = SAST clock
exports.ymd=d=>d.toISOString().slice(0,10);
exports.sleep=ms=>new Promise(r=>setTimeout(r,ms));
exports.gem=async(prompt,search=true)=>{
 const k=process.env.GEMINI_API_KEY;if(!k)throw new Error('GEMINI_API_KEY secret is missing');
 for(let i=0;i<4;i++){
  const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key='+k,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],...(search?{tools:[{google_search:{}}]}:{})})});
  if(r.status==429||r.status==503){await exports.sleep(30000*(i+1));continue}
  const j=await r.json();if(!r.ok)throw new Error(j.error&&j.error.message||'Gemini error '+r.status);
  return ((j.candidates&&j.candidates[0]&&j.candidates[0].content.parts)||[]).map(p=>p.text||'').join('');
 }
 throw new Error('Gemini free limit reached, will retry next run');
};
exports.JA=t=>{const m=t.match(/\[[\s\S]*\]/);return JSON.parse(m?m[0]:t)};
