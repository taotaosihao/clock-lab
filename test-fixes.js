// One check per review finding. SRC=backup/src DATA=backup/data.json runs the same checks on the code before the fixes.
const fs=require('fs'),S=process.env.SRC||'src',read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');let bad=0;
const ck=(n,f)=>{let ok=false,x='';try{const r=f();ok=r===true;if(!ok)x=JSON.stringify(r)}catch(e){x=e.message}if(!ok)bad++;console.log(ok?'ok  ':'FAIL',n,x)},near=(a,b,t)=>Math.abs(a/b-1)<=t||[a,b];
const throws=f=>{try{f()}catch(e){return /奈奎斯特|不小于/.test(e.message)||e.message}return'no error'};
const m=require('./'+S+'/model.js');m.loadLib(JSON.parse(read(process.env.DATA||'research/data.json')));const at=(c,f,x)=>m.sample(m.curve(c,f).D,Math.log10(x));
// hardware
ck('MS1135 order codes of datasheet Table 2',()=>m.orderCode('MS1135','LVDS','A',312.5,true,'A')==='MS1135BAA312M5000R'&&m.orderCode('MS1135','LVPECL','B',625,true,'B')==='MS1135DBB625M0000R');
ck('order code of parts without OE letter unchanged',()=>m.orderCode('MS1150','LVDS','A',312.5,true)==='MS1150BA312M5000R');
ck('MS4000 bands',()=>[7500,20000,3600,30000].slice(0,2).concat(30000,3050).map(f=>m.curve('MS4000',f)===null).join()==='true,true,true,true'&&[3100,7000,8000,14000,24000,27000,36000,39600].every(f=>m.curve('MS4000',f)));
ck('MS4000 85 C, MS4022 70 C',()=>m.PARTS.MS4000.tmax===85&&m.PARTS.MS4022.tmax===70);
ck('39.6 GHz at the 1.12 kHz marker',()=>Math.abs(at('MS4000',39600,1120)+60.32)<.2||at('MS4000',39600,1120));
ck('39.6 GHz jitter still as printed',()=>near(m.curveJitter(m.curve('MS4000',39600),39600,12e3,2e7),27.93,.01));
const ppm=(p,T,y)=>{let w=0;for(let s=1;s<4000;s++){const u=m.unit(p,s),v=m.ppmAt(u,T,y)-m.ppmAt(u,25,0);w=Math.max(w,Math.abs(v))}return w};
ck('VCO temperature limit 1 ppm',()=>{const u={...m.unit('MS1220',1),cub:1,ini:0,lin:0,age:0},w=Math.max(...[-40,-20,0,60,85,105].map(T=>Math.abs(m.ppmAt(u,T,0))));const k=ppm('MS1220',105,0);return k>.8&&k<=1.0001||[k,w]});
ck('TCO 0.5 ppm to 85 C, 1 ppm at 105 C',()=>{const a=Math.max(ppm('MS1300',85,0),ppm('MS1300',-40,0)),b=ppm('MS1300',105,0);return a<=.5001&&b>.8&&b<=1.0001||[a,b]});
ck('TCO first-year ageing 1 ppm, more after ten',()=>{const u={...m.unit('MS1300',1),ini:0,lin:0,cub:0,age:1};return Math.abs(m.ppmAt(u,25,1)-1)<1e-9&&m.ppmAt(u,25,10)>1.5||[m.ppmAt(u,25,1),m.ppmAt(u,25,10)]});
ck('mislabelled carriers',()=>{const f=m.getLib().A.map(r=>r.f);return f.includes(792.73)&&f.includes(921.5)&&!f.includes(792.93)&&!f.includes(921.25)});
ck('20 MHz spur of 900 MHz shown',()=>Math.abs(at('A',900,2e7)+145.31)<1.2||at('A',900,2e7));
ck('0.74 MHz spur of 212 MHz shown at -149',()=>{let w=-999;for(let f=7e5;f<8e5;f+=2e3)w=Math.max(w,at('A',212,f));return Math.abs(w+149)<1.5||w});
ck('shown curves vs all printed markers: median, 95 %',()=>{const e=[];for(const c of['A','B'])for(const r of m.getLib()[c])[1e4,1e5,1e6,1e7,2e7].forEach((o,i)=>e.push(m.sample(r.D,Math.log10(o))-r.m[i+1]));e.sort((a,b)=>a-b);const md=e[e.length>>1],a=e.map(Math.abs).sort((a,b)=>a-b)[Math.floor(.95*e.length)];console.log('     median',md.toFixed(2),'dB, 95 % within',a.toFixed(2),'dB, n =',e.length);return Math.abs(md)<.3&&a<1||[md,a]});
ck('jitter of every measured curve within 1 % of print',()=>{let w=0;for(const[k,a]of Object.entries(m.getLib()))for(const r of a)w=Math.max(w,Math.abs(m.curveJitter({L:r.L},r.f,12e3,2e7)/r.j-1));console.log('     worst',(w*100).toFixed(2)+' %');return w<.01||w});
ck('published jitter maxima',()=>{const w={MS1130:[312.5,37,625,40],MS1135:[312.5,37,625,40],MS1500:[312.5,37,625,40],MS1220:[312.5,37,625,40],MS1300:[312.5,37,625,40],MS1150:[491.52,33,625,30],MS2508:[491.52,33,625,30],MS1240:[491.52,32,625,30],MS1310:[491.52,32,625,30],MS1510:[312.5,32,625,30]};return Object.entries(w).every(([k,v])=>m.PARTS[k].jm[v[0]]===v[1]&&m.PARTS[k].jm[v[2]]===v[3])});
// rise time and OE letter straight from the datasheets
// 20–80 % Output Rise/Fall Time, electrical characteristics. Verify both parts
// in a shared datasheet. If the source texts are available, also re-read them.
const rise=JSON.parse(read('research/rise-times.json'));
ck('electrical rise times, typical and maximum',()=>{
 const seen=new Set();
 for(const {source,typ_ps,max_ps} of rise)for(const name of source.match(/MS\d{4}/g)){
  const p=m.PARTS[name];if(p.tr!==typ_ps||p.trMax!==max_ps)return[name,p.tr,p.trMax,typ_ps,max_ps];
  seen.add(name)
 }
 return rise.length===13&&seen.size===Object.values(m.PARTS).filter(p=>!p.rf).length
});
const pdf=process.env.PDF_TEXT_DIR||__dirname+'/research/pdf';
if(process.env.PDF_TEXT_DIR||fs.existsSync(pdf))ck('rise time per datasheet electrical table',()=>{
 for(const r of rise){
  const t=fs.readFileSync(pdf+'/'+r.source.replace(/\.pdf$/,'.txt'),'utf8').split('\n'),i=t.findIndex(l=>/Rise\/Fall/i.test(l));
  const q=i>=0&&t.slice(i-3,i+5).join('\n').match(/\b(50|60)\s+(70|80)\b/);
  if(!q||+q[1]!==r.typ_ps||+q[2]!==r.max_ps)return[r.source,q]
 }
 return true
});
ck('every clock part has a rise time',()=>{const q=Object.entries(m.PARTS).filter(([k,p])=>!p.rf&&!(p.tr===50||p.tr===60)).map(q=>q[0]);return q.length===0||q});
ck('formats F and G',()=>m.orderCode('MS1130','HCSL 内部端接','A',100,false)==='MS1130FA100M0000'&&m.orderCode('MS1130','LVPECL 直流偏置电阻','A',100,false)==='MS1130GA100M0000');
ck('edge spurs identified in period jitter',()=>{const c=m.curve('A',155.52),a=m.edgeCalc(c.L,155.52)[1],b=m.edgeCalc(m.noSpur(c.L),155.52)[1],d=m.curve('B',625),q=m.edgeCalc(d.L,625)[1]/m.edgeCalc(m.noSpur(d.L),625)[1];return a/b>1.5&&q<1.1||[a,b,q]});
ck('virtual measurement keeps the noise floor and the jitter',()=>{const w=[];for(const c of['A','B'])for(const r of m.getLib()[c]){const T=m.floorTrace||(x=>x),q=m.acquire(r.L,0,64,1000,m.rng(3)),d=[];const cl=m.floorTrace(r.L);for(let i=600;i<785;i++)if(r.L[i]-cl[i]<.5)d.push(q[i]-cl[i]);d.sort((a,b)=>a-b);w.push([Math.abs(d[d.length>>1]),Math.abs(m.curveJitter({L:q},r.f,12e3,2e7)/r.j-1),r.f])}const a=Math.max(...w.map(x=>x[0])),b=Math.max(...w.map(x=>x[1]));console.log('     worst floor shift',a.toFixed(2),'dB, worst jitter shift',(b*100).toFixed(1)+' %');return a<.3&&b<.03||[a,b]});
// Studio core
const PN=eval(read(S+'/studio-core.js')+';PN'),flat=(lo,hi,L=-150)=>[[lo,L],[hi,L]],EZ={sys:'easy',ext:3,edges:'rise'};
const man=[[10,-87],[100,-130],[1000,-140],[1e6,-140]];
ck('manual sample: no false spur, jitter kept',()=>{const r=PN.splitSpurs(man);return r.spurs.length===0&&r.pn.length===4||r.spurs});
const syn=(n,g)=>Array.from({length:n},(_,i)=>{const l=3+4.6*i/(n-1);return[10**l,g(l,i)]});
ck('steep smooth slope is not a spur',()=>PN.splitSpurs(syn(785,l=>-60-40*(l-3))).spurs.length===0);
ck('step corner is not a spur',()=>PN.splitSpurs(syn(785,l=>l<5?-100:-100-60*Math.min(1,(l-5)*8))).spurs.length===0);
ck('real spur found with its power',()=>{const r=PN.splitSpurs(syn(785,(l,i)=>(l<6?-100-20*(l-3):-160)+(i===400?25:0)));const f=10**(3+4.6*400/784);return r.spurs.length===1&&Math.abs(r.spurs[0][0]/f-1)<.001||r.spurs});
ck('spurs of a library curve are still found',()=>PN.splitSpurs(Array.from(m.curve('A',900).D,(v,i)=>[10**m.xAt(i),v])).spurs.length>0);
ck('PCIe refuses data starting above Nyquist',()=>throws(()=>PN.pcie({fc:1e8,pn:flat(6e7,8e7),spurs:[]})));
ck('PCIe refuses negative or missing delay',()=>throws(()=>PN.pcie({fc:1e8,pn:flat(1e3,4e7),spurs:[]},-1e-9))===true&&throws(()=>PN.pcie({fc:1e8,pn:flat(1e3,4e7),spurs:[]},NaN)));
ck('no filter + aliasing refuses it too',()=>throws(()=>PN.analyse({fc:1e8,pn:flat(6e7,8e7),spurs:[],filter:{...EZ,sys:'one'}})));
const chk=(F,pn=flat(1e3,4e7),fc=1e8)=>PN.checkFilter({fc,pn,spurs:[],filter:F});
ck('both edges: Nyquist = carrier',()=>chk({...EZ,edges:'both'},flat(6e7,8e7)).e.length===0&&chk(EZ,flat(6e7,8e7)).e.length===1);
ck('brick wall wider than data warned, span reported',()=>{const F={sys:'brick',lo:5e4,hi:8e7},r=PN.analyse({fc:6.2208e8,pn:flat(1e3,4e7),spurs:[],filter:F});return chk(F).w.length===1&&r.span.join()==='50000,40000000'&&chk({...F,hi:2e7}).w.length===0});
ck('zero, negative and empty parameters refused',()=>chk({...EZ,lpf:{bw:0,n:1}}).e.length===1&&chk({...EZ,hpf:{bw:-5,n:1}}).e.length===1&&chk({sys:'h1',ext:3,H:[{type:'lp2',p:{zeta:0,fn:NaN}}]}).e.length===2&&chk({sys:'cc1',ext:3,T:NaN,H:[1,2,3].map(()=>({type:'lp1',p:{fc:1e6}}))}).e.length===1);
ck('custom weighting: unsorted, empty, zero refused',()=>!!PN.checkWeight([[1e6,0],[1e3,0]])&&!!PN.checkWeight([])&&!!PN.checkWeight([[0,0],[1e3,0]])&&PN.checkWeight([[1e3,0],[1e6,-3]])===null);
ck('no aliasing: same answer for "none" and "easy", equal to integrating the data',()=>{const pn=flat(1e3,8e7),spurs=[[6e7,-90]],a=PN.analyse({fc:1e8,pn,spurs,filter:{sys:'one',ext:1,edges:'rise'}}),b=PN.analyse({fc:1e8,pn,spurs,filter:{...EZ,ext:1}}),w=Math.sqrt(2*1e-15*(8e7-1e3))/(2*Math.PI*1e8);return Math.abs(a.fi.jitter/w-1)<1e-3&&Math.abs(b.fi.jitter/w-1)<1e-3&&a.sf.length===1&&b.sf.length===1||[a.fi.jitter,b.fi.jitter,w]});
const csv=(t,r,n=0)=>{const q=PN.parseCsv(t);return JSON.stringify(q.rows)===JSON.stringify(r)&&q.bad.length===n||q};
ck('csv: semicolon with decimal comma',()=>csv('1000;-100,5\n1e4;-120,25',[[1000,-100.5],[1e4,-120.25]]));
ck('csv: tab with decimal comma',()=>csv('1000,5\t-100,5',[[1000.5,-100.5]]));
ck('csv: thousands separators refused with a note',()=>csv('1,000,-100\n10,000,-120',[],2)===true&&PN.parseCsv('1,000,-100').notes.length===1);
ck('csv: third column noted',()=>csv('1000,-100,-101\n1e4,-120,-121',[[1000,-100],[1e4,-120]])===true&&PN.parseCsv('1000,-100,-101').notes.length===1);
ck('csv: k and M suffixes',()=>csv('1k,-100\n10 kHz,-120\n1M,-140\n1.5 MHz,-150',[[1e3,-100],[1e4,-120],[1e6,-140],[1.5e6,-150]]));
ck('csv: quotes, unicode minus, header',()=>csv('Offset,Noise\n"1000","\u2212100"',[[1000,-100]]));
ck('csv: unreadable line that starts with a digit is reported',()=>csv('1x0,-90\n1000,-100',[[1000,-100]],1));
ck('csv: blanks as separator',()=>csv('1000 -100\n10000   -120',[[1000,-100],[1e4,-120]]));
// external references
{const d=JSON.parse(read('research/fig43.json')),g=PN.pcie({fc:1e8,pn:d.pn,spurs:[]})[0].worst.j*1e12;ck('Gen 1 on manual Fig 4.3 stays at the 1.6 ps the page states (manual: 1 ps)',()=>near(g,1.6,.03))}
const TI={'5-2':[4.864,4.209,8.117,5.873,4.209,3.281,8.180,5.654,8.117,8.180,9.352,8.525,5.873,5.654,8.525,6.563],'5-5':[2.639059,2.384618,4.637093,3.323399,2.384618,1.848678,4.710578,3.227408,4.637093,4.710578,5.268353,4.836191,3.323399,3.227408,4.836191,3.697889]};
{const G=PN.pcie({fc:1e8,pn:flat(1e3,5e7,-160),spurs:[]})[5],key=b=>(b.bw/1e6).toFixed(2)+'/'+b.pk;
 const ord=['0.50/0.01','0.50/2','1.00/0.01','1.00/2'],v=new Array(16);for(const r of G.rows)v[4*ord.indexOf(key(r.a))+ord.indexOf(key(r.b))]=r.rms;
 for(const[t,w]of Object.entries(TI)){const s=w,k=Math.exp(s.reduce((x,y,i)=>x+Math.log(y/v[i]),0)/16);ck('TI SNAA386 Table '+t+' pattern over 16 Gen 6 filters',()=>{const e=Math.max(...s.map((y,i)=>Math.abs(v[i]*k/y-1)));console.log('     worst deviation',(e*100).toFixed(1)+' %');return e<.06||[e,v]})}}
console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0);
