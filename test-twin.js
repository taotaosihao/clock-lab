// Rebuild boards from waveforms made by ngspice (circuit.js), with scope bandwidth, noise and gain error added. node test-twin.js [write]
const path=require('path'),fs=require('fs'),C=require('./src/circuit.js'),M=require('./src/model.js'),W=require('./src/twin.js');
(async()=>{const{Simulation}=await import(path.resolve(__dirname,'vendor/eecircuit-engine.mjs')),s=new Simulation();await s.start();let bad=0;
const F={CML:[.6,.8,1],LVDS:[.5,.7,.9],'LVDS-EXT':[.8,1.2,1.6]};
const sim=async p=>{const q={...C.BASE,cc:null,...p},k=C.nodes(q);s.setNetList(C.netlist(q));const r=await s.runSim(),g=n=>Array.from(r.data.find(x=>x.name.toLowerCase()===`v(${n})`).values,Number),t=Array.from(r.data.find(x=>x.name.toLowerCase()==='time').values,Number);return{q,t,pin:[g(k.txp),g(k.txn)],rx:[g(k.rxp),g(k.rxn)]}};
// what a scope would store: Gaussian response, noise, 2 periods and a bit, 10 ps steps
const scope=(w,pt,bw,seed,noise=.004,gain=1)=>{const T=1/w.q.f,n=4096,r=M.rng(seed),dt=T/n,t0=w.t[0],sg=.1325/bw,K=Math.ceil(4*sg/dt),ker=Array.from({length:2*K+1},(_,i)=>Math.exp(-(((i-K)*dt)**2)/2/sg/sg)),ks=ker.reduce((a,b)=>a+b,0),f=w[pt].map(y=>{const one=Array.from({length:n},(_,i)=>C.at(w.t,y,t0+i*dt));return one.map((_,i)=>ker.reduce((a,k,j)=>a+k*one[(i+j-K+n*4)%n],0)/ks)});
 const st=1e-11,N=Math.round(2.3*T/st),u0=r.u();return Array.from({length:N},(_,i)=>{const u=((i*st/T+u0)%1)*n;return[+(i*st).toExponential(5),...f.map(y=>+(gain*W.at(y,u/n)+r.n()*noise).toFixed(5))]})};
const D=[// name, circuit, format, records [probe, bw GHz], known trace length mm or 0, expected loads that must be listed first, expected skew ps, unique?
['double load, receiver only',{rl:50,tdp:.52e-9,tdn:.52e-9},'CML',[['rx',12]],0,2,0,false],
['double load, receiver and pin',{rl:50,tdp:.52e-9,tdn:.52e-9},'CML',[['rx',12],['pin',12]],0,2,0,true],
['double load, pin only',{rl:50,tdp:.52e-9,tdn:.52e-9},'CML',[['pin',12]],0,2,0,true],
['open end, pin',{rl:1e5,tdp:.65e-9,tdn:.65e-9},'CML',[['pin',12]],0,0,0,true],
['open end, receiver',{rl:1e5,tdp:.65e-9,tdn:.65e-9},'CML',[['rx',12]],0,0,0,true],
['good board, both',{rl:100,tdp:.6e-9,tdn:.6e-9},'CML',[['rx',12],['pin',12]],0,1,0,true],
['good board, 312.5 MHz LVDS',{rl:100,f:312.5e6,vpp:.68,tdp:.4e-9,tdn:.4e-9},'LVDS',[['rx',10],['pin',10]],0,1,0,true],
['weak chip on a good board',{rl:100,vpp:.52,tdp:.5e-9,tdn:.5e-9},'CML',[['rx',12],['pin',12]],0,1,0,true],
['unequal legs',{rl:100,tdp:.5e-9,tdn:.611e-9},'CML',[['rx',12]],0,1,111,null],
['unequal legs and double load',{rl:50,tdp:.45e-9,tdn:.5e-9},'CML',[['rx',12],['pin',12]],0,2,50,true],
['wrong resistor 150',{rl:150,tdp:.55e-9,tdn:.55e-9},'CML',[['pin',12],['rx',12]],0,2/3,0,true],
['slow scope, double load',{rl:50,tdp:.52e-9,tdn:.52e-9},'CML',[['pin',2]],0,2,0,true],
['625 MHz, echo on half a period',{rl:50,f:625e6,tdp:.39e-9,tdn:.39e-9},'CML',[['pin',16]],60,2,0,null],
['625 MHz double, length known',{rl:50,f:625e6,tdp:.3e-9,tdn:.3e-9},'CML',[['pin',16]],46,2,0,true],
['LVDS-EXT double',{rl:50,vpp:1.15,tdp:.7e-9,tdn:.7e-9},'LVDS-EXT',[['pin',12],['rx',12]],0,2,0,true]];
const[sh,of]=(process.argv.find(a=>/^\d\/\d$/.test(a))||'0/1').split('/').map(Number);let i=0;for(const[n,p,fmt,rec,mm,g,sk,uni]of D){if(D.findIndex(d=>d[0]===n)%of!==sh){i+=rec.length;continue}const w=await sim(p),recs=rec.map(([pt,bw],j)=>({name:pt,pt,rows:scope(w,pt,bw*1e9,++i*7+j,.004,1+(j?-.01:.008))})),t=Date.now();let o;try{o=W.solve(recs,{fmt,F:F[fmt],f:w.q.f/1e6,bw:rec[0][1],mm})}catch(e){console.log('FAIL',n,e.message);bad++;continue}
 const ms=Date.now()-t,b=o.best,has=o.sets.some(x=>Math.abs(x.g-g)<.12*Math.max(1,g)),top=Math.abs(b.g-g)<.12*Math.max(1,g),v=w.q.vpp,vb=(o.sets.find(x=>Math.abs(x.g-g)<.12*Math.max(1,g))||b).b.vpp,dsk=(b.b.skew*1e12)-sk,tdErr=b.refl&&rec.some(r=>r[0]==='pin')?b.tau[rec.findIndex(r=>r[0]==='pin')]*1e12-w.q.tdp*1e12:0;
 const ok=o.ok&&has&&(uni===true?top&&o.sets.length===1:uni===false?o.sets.length>1&&o.next&&o.next[0].k==='pin':true)&&Math.abs(vb/v-1)<.05&&Math.abs(dsk)<8&&Math.abs(tdErr)<20;if(!ok)bad++;
 console.log(ok?'ok  ':'FAIL',n.padEnd(34),`${ms} ms | rms ${(b.rms*100).toFixed(1)}% |`,o.sets.map(x=>`${x.name} ${x.b.vpp.toFixed(2)}V S${x.S.toFixed(1)}`).join(' / '),`| skew ${(b.b.skew*1e12).toFixed(0)}±${(o.err.skew*1e12).toFixed(0)} | td ${b.refl?b.tau.map(x=>(x*1e12).toFixed(0)).join(','):'-'} (${w.q.tdp*1e12|0}) | next ${o.next?o.next.map(x=>x.k+x.d.toFixed(2)).join(' '):'-'}`);
 if(process.argv.includes('write')&&i<=3){fs.mkdirSync('tests/twin',{recursive:true});if(recs.length===2)recs.forEach(r=>fs.writeFileSync(`tests/twin/${r.pt}.csv`,'time_s,V+,V-\n'+r.rows.map(q=>q.join(',')).join('\n')+'\n'))}}
console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0)})();
