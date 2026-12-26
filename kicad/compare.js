// KiCad template vs the web bench. Netlist comes from kicad-cli, KiCad's ngspice solves it, the browser engine solves the page's netlist.
// node kicad/compare.js <netlist from kicad-cli> <ngspice command...>
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),C=require('../src/circuit.js'),[,,net,...ng]=process.argv;
(async()=>{const{Simulation}=await import(path.join(__dirname,'../vendor/eecircuit-engine.mjs')),S=new Simulation();await S.start();let bad=0;const base=fs.readFileSync(net,'utf8');
 const cases=[['base',{},x=>x],['skew 50 ps',{tdn:1.05e-9},x=>x.replace('linen LTRA(R=0 G=0 L=50n C=20p','linen LTRA(R=0 G=0 L=52.5n C=21p')],['1 nF',{cc:1e-9},x=>x.replace(/100n/g,'1n').replace('44.8n 32n','1292.8n 1280n')],['150 ohm',{rl:150},x=>x.replace(/^(R3 \S+ \S+) 100$/m,'$1 150')]];
 for(const[n,p,f]of cases){const dir=path.dirname(net),t=f(base);if(n!=='base'&&t===base)throw Error('template text changed: '+n);
  fs.writeFileSync(dir+'/run.cir',t.replace('.end\n','.control\nset noaskquit\nrun\nset wr_singlescale\nset wr_vecnames\noption numdgt=9\nwrdata out.txt v("/rxp") v("/rxn")\nquit\n.endc\n.end\n'));execFileSync(ng[0],ng.slice(1),{stdio:'pipe',timeout:40000});
  const r=fs.readFileSync(dir+'/out.txt','utf8').trim().split('\n').slice(1).map(l=>l.trim().split(/\s+/).map(Number)),csv='Time;V(/rxp);V(/rxn)\n'+r.map(q=>q.join(';')).join('\n');if(n==='base')fs.writeFileSync(dir+'/kicad.csv',csv);
  const w=C.parseWave(csv),q={...C.BASE,...p},k=C.nodes(q);S.setNetList(C.netlist(q));const d=await S.runSim(),g=v=>Array.from(d.data.find(x=>x.name.toLowerCase()===v).values,Number),P=g(`v(${k.rxp})`),N=g(`v(${k.rxn})`),c=C.compare(w.t,w.d,g('time'),P.map((v,i)=>v-N[i]),1/q.f),ok=c.max<=.01&&c.n>1000;if(!ok)bad++;console.log(ok?'ok  ':'FAIL',n,'largest difference',(c.max*100).toFixed(3),'% of swing, points',c.n)}
 process.exit(bad?1:0)})().catch(e=>{console.error(e.message);process.exit(2)});
