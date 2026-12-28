// Numerical consistency checks. Printed jitter is a calibration target, not an independent measurement.
const assert=require('node:assert/strict'),M=require('./src/model'),P=require('./src/studio-core'),E=require('./src/diag')(M,P);
const D={...require('./research/data.json'),MS1300:require('./research/ms1300/curves.json')};
M.loadLib(D);
const near=(actual,want,tol=1e-9)=>assert(Math.abs(actual/want-1)<=tol,`${actual} vs ${want} (relative tolerance ${tol})`);
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const lib=M.getLib(),tau=2*Math.PI;
let count=0,worst=0;
for(const [part,core] of Object.entries({MS1130:'A',MS1150:'B',MS1300:'MS1300',MS4000:'MS4000',MS4022:'MS4022'})){
 const rows=D[part],raw=[],loo=[];
 for(const [i,r] of rows.entries()){
  assert(r.f>0&&r.j>0&&(!i||r.f>rows[i-1].f),part);
  if(part!=='MS1300')for(const k of ['c','d'])assert.match(r[k],/^[0-9a-z]{1570}$/);
  const c=M.curve(core,r.f);
  assert.equal(M.basis(part,c).k,'measured');
  for(const t of [c.L,c.D])assert(t.length===785&&t.every(Number.isFinite));
  const j=M.curveJitter(c,r.f,12e3,2e7),display=M.traceJitter(c.D,r.f,12e3,2e7);
  if(r.raw)assert(Math.abs(r.raw-display)<.005);
  worst=Math.max(worst,Math.abs(j/r.j-1));raw.push(display/r.j-1);count++;
  if((core==='A'||core==='B')&&i>0&&i<rows.length-1){
   // Hold out the entire trace. Predict it using the same interpolation as the app.
   const a=lib[core],held=a.splice(i,1)[0];
   try{const pred=M.curve(core,r.f);assert(!pred.measured);loo.push(Math.abs(M.curveJitter(pred,r.f,12e3,2e7)/r.j-1))}
   finally{a.splice(i,0,held)}
  }
 }
 const pct=x=>(100*x).toFixed(2)+'%';
 console.log(part,rows.length,'mean signed display error',pct(mean(raw)),loo.length?`held out ${loo.length}, mean absolute ${pct(mean(loo))}, max ${pct(Math.max(...loo))}`:'');
 if(loo.length){
  const [bias,avg,max]=core==='A'?[.0356,.0484,.1571]:[.0336,.0245,.0999];
  for(const [a,b] of [[mean(raw),bias],[mean(loo),avg],[Math.max(...loo),max]])assert(Math.abs(a-b)<.0001);
 }
}
assert.equal(count,85);assert(worst<.01);
console.log(count,'curves, worst calibration residual',(100*worst).toFixed(3)+'%');

// The exact integral for L(f)=1e-12*(1000/f)^3 exposes first-bin overcounting.
const fc=1e8,N=1<<17,df=fc/N,ny=fc/2;
const steep=Float64Array.from({length:785},(_,i)=>-120-30*(M.xAt(i)-3));
const lo=64e6/N,hi=32e6,area=1e-3/2*(1/lo**2-1/hi**2);
const tie=power=>Math.sqrt(2*power)/(tau*fc);
near(M.edgeCalc(steep,64,N,hi)[0],Math.sqrt(2*area)/(tau*64e6));
near(M.residFM(steep,lo,hi),Math.sqrt(2e-3*Math.log(hi/lo)));
const c=M.curve('A',100),ms=M.edgeCalc(c.L,100);
near(ms[0]*1e15,221.814,1e-5);
assert.deepEqual(M.edges(c.L,100,1).calc,ms);
console.log('MS1130 100 MHz expected TIE',ms[0]*1e15,'fs');
// Project each real sequence onto the alternating Nyquist mode. Only half a bin
// falls inside the integration range, and there is no negative-frequency partner.
const flat=new Float64Array(785).fill(-150);
// The app extrapolates at −30 dB/decade below 1 kHz, even for a flat trace.
const below1k=1e-15*1e9/2*(1/df**2-1/1e6);
near(M.edgeCalc(flat,100)[0],tie(1e-15*(ny-1e3)+below1k));
let v=0;
for(let seed=0;seed<4096;seed++){
 const q=M.edges(flat,100,seed,16).tie;
 v+=(q.reduce((a,x,i)=>a+(i%2?-x:x),0)/16)**2
}
near(v/4096,tie(1e-15*fc/32)**2,.07);

const pn=[[1e3,-150],[4e7,-150]],run=(filter,extra={})=>P.analyse({fc,pn,filter,spurs:[],...extra});
for(const [edges,ext,bands] of [['rise',2,2],['rise',3,4],['both',2,1],['both',3,2]]){
 const r=run({sys:'one',edges,ext});
 near(r.Sf.at(-1),bands*1e-15);
 near(r.fi.jitter,tie(bands*1e-15*(r.ny-1e3)));
}
// The mirrored tail changes level at 25 MHz. The last fold ends at 15 MHz.
const cut=run({sys:'one',ext:3,top:185e6},{pn:[[1e3,-150],[75e6,-150]],tail:-160});
near(cut.fi.jitter,tie(1e-15*(75e6-1e3)+1e-16*(110e6-2e3)),1e-8);
// A 2 Hz triangular peak (dB vs log f) should not disappear between grid points.
// On this tiny interval log(f) is linear to within 1 ppm.
const custom=[[1e3,-100],[1999999,-100],[2e6,0],[2000001,-100],[1e8,-100]];
for(const ext of [1,3]){
 const r=run({sys:'easy',wf:'custom',custom,ext});
 const width=(r.span[1]-1e3-2)*1e-10+2*(1-1e-10)/(10*Math.LN10);
 near(Math.max(...r.G),1);near(r.fi.jitter,tie((ext===1?1:4)*1e-15*width),1e-6);
 console.log('2 MHz custom peak, ext',ext,r.fi.jitter*1e15,'fs')
}
const h={type:'lp1',p:{fc:1e6}},zero=run({sys:'cc1',T:0,H:[h,h,h]});
assert.equal(zero.fi.jitter,0);assert(zero.varF.every(v=>v===0));
const tiny=run({sys:'one'},{pn:[[1,-200],[2,-200]]});
near(tiny.fi.evm,100*Math.sqrt(2e-20));
assert.equal(P.pcie({fc,pn,spurs:[]},12e-9,6)[0].pass,null);
const full={fc,pn:[[1e3,-150],[2e8,-150]],spurs:[]};
assert.equal(typeof P.pcie(full,12e-9,6)[0].pass,'boolean');
assert.equal(P.pcie({...full,src:'sim'},12e-9,6)[0].pass,null);

// Exercise the actual bench CSV producer. The display trace and integral differ.
const take=L=>M.acquire(L,0,8,100,M.rng(3));
const m={c,n:'MS1130',b:M.basis('MS1130',c),f:100,sd:0,T:25,L:take(c.D),Lc:take(c.L)};
const csv=P.benchCsv(m,M.xAt),r=P.parseCsv(csv);
assert(r.own.est&&r.own.fc===fc&&r.rows.length===785&&!r.bad.length);
near(run({sys:'brick',lo:12e3,hi:2e7},{pn:r.rows}).fi.jitter*1e15,M.traceJitter(m.Lc,m.f,12e3,2e7),1e-5);
assert(!r.notes.some(t=>t.includes('不同')));
assert(P.parseCsv(csv.replace('25 C','27 C')).notes.some(t=>t.includes('不同')));
assert.deepEqual(P.parseCsv('Offset (MHz),L\n0.001,-110\n0.012,-130\n20,-160').rows,[[1000,-110],[12000,-130],[2e7,-160]]);
assert.deepEqual(P.parseCsv('offset_kHz,L\n5,-100\n6 MHz,-160').rows,[[5000,-100],[6e6,-160]]);
assert.throws(()=>E.readTable('offset (Hz),L\n1000,-110\n15000,90\n20000000,-160'),/数值/);
assert.throws(()=>E.readTable('offset (Hz),L\n0,-110\n1000,-130'),/偏移频率/);
assert(!P.parseCsv(csv.replace('Calibrated','Missing')).rows.length);
for(const target of ['sp','weight'])assert(!P.parseCsv(csv,target).rows.length);
assert.throws(()=>E.readTable(csv),/仿真台/);
assert.throws(()=>E.readTable('\ufeff指标,单位,未滤波,已滤波\n1,2\n2,3'),/分析结果/);
const old={kind:'pn',head:csv.split('\n')[3].toLowerCase().split(','),rows:r.rows};
const diagnose=run=>E.diagnose({pn:'MS1130AA100M0000R',issue:'jit',runs:[run]});
const oldResult=diagnose(old);
assert(oldResult.runs[0].err&&!oldResult.runs[0].a&&!oldResult.finds.some(q=>q.id==='JOK'));
assert(!('jit' in oldResult.facts));
const measured=E.readTable('offset_Hz,L_dBc_per_Hz\n'+r.rows.map(q=>q.join(',')).join('\n'));
assert(diagnose(measured).runs[0].a.cover);
assert(!diagnose({...measured,bad:1}).runs[0].a.cover);
assert(!('jit' in diagnose({...measured,rows:r.rows.slice(300)}).facts));
const ja={ja:true,ramp:1,oe:0,sig:4,ref:10};
assert(M.startup(ja).error);near(M.startup({...ja,sig:10.9}).valid,20.9);
assert.equal(M.spurLevel(M.PARTS.MS1300,50,312.5,2e6),null);
assert.equal(M.spurLevel(M.PARTS.MS1300,50,312.5,1e6),-114);
// The external waveform importer must not invent 0 V samples or treat ns as s.
const C=require('./src/circuit');
const wave=['Time (ns);V(/rxp) [mV];V(/rxn) [mV]',...Array.from({length:16},(_,i)=>[i,i%4<2?-200:200,i%4<2?200:-200].join(';'))].join('\n');
const w=C.parseWave(wave);
near(w.t[3],3e-9);near(w.d[2],.4);
assert.throws(()=>C.parseWave(wave.replace('2;200;', '2;;')),/数值/);
assert.throws(()=>C.parseWave(wave.replace('2;200;', ';200;')),/数值/);
assert.throws(()=>C.parseWave(wave.replace('2;200;', '1;200;')),/递增/);
const long=C.compare([...w.t,1+w.t[2]],[...w.d,w.d[2]],w.t,w.d,4e-9);
assert(long.aligned&&long.n===17&&long.max<1e-6);
console.log('simulation checks passed');
