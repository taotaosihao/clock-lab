// Clock presence in slow records: healthy starts must never look interrupted, real interruptions must be found once.
const fs=require('fs'),M=require('./src/model.js'),PN=require('./src/studio-core.js');M.loadLib(JSON.parse(fs.readFileSync('research/data.json')));const E=require('./src/diag.js')(M,PN);let bad=0,late=0,miss=0,n=0,ex=[];
for(let k=0;k<400;k++){const r=M.rng(k+1),N=600+Math.floor(r.u()*4000),T=20e-3+r.u()*40e-3,f=[100,156.25,312.5,625][k%4]*1e6,on=(1+r.u()*7)*1e-3,A=.15+r.u()*.5,cm=r.u()*.9,ac=k%3,low=k%5===4,gap=k%2?null:[T*.6,T*.6+T*(.03+r.u()*.1)],rows=[];
 for(let i=0;i<N;i++){const t=-2e-3+(T+2e-3)*i/N+(r.u()-.5)*2e-10,v=1.8*Math.min(1,Math.max(0,t/1e-3)),run=t>.9e-3+on&&!(gap&&t>gap[0]&&t<gap[1]),ph=((t*f*(1+3e-6))%1+1)%1,c=(low?(run&&Math.sin(2*Math.PI*ph)>0?A:0):(ac?0:cm*v/1.8)+(run?(Math.sin(2*Math.PI*ph)>0?A:-A)/2:0))+r.n()*.004;rows.push([t,v+r.n()*.004,v+r.n()*.004,c])}
 const result=E.diagnose({pn:'MS1130AA312M5000R',issue:'start',c:{oe:'vdd'},m:{},runs:[{kind:'power',rows,role:{vdd:1,oe:2,clk:3}}]}),a=result.runs[0].a;
 if(k===114){
  const assert=require('node:assert/strict');
  assert(result.finds.some(q=>q.id==='EVALIAS')&&!result.finds.some(q=>q.id==='STARTOK'));
  assert(!('tstart' in result.facts));
 }
 n++;if(!gap&&a.gaps?.length)bad++;if(gap&&a.gaps?.length!==1){miss++;ex.push([k,a.gaps?.length])}if(!(Math.abs(a.tClk-(.9e-3+on))<Math.max(.6e-3,T/150)))late++}
console.log('records',n,'| false interruptions',bad,'| missed or split',miss,ex.slice(0,6).join(' '),'| start time off',late);process.exitCode=bad>1||miss>20||late>20?1:0;
