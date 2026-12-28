// Phase-noise analysis core. Formulas: SiTime Studio User Manual rev 1.0 (sections 2-4) and public PCIe notes (Skyworks AN562/AN946, TI SNAA386).
const PN=(()=>{const P2=2*Math.PI;
const cx=(re,im)=>({re,im}),mul=(a,b)=>cx(a.re*b.re-a.im*b.im,a.re*b.im+a.im*b.re),add=(a,b)=>cx(a.re+b.re,a.im+b.im),sub=(a,b)=>cx(a.re-b.re,a.im-b.im),
 div=(a,b)=>{const d=b.re*b.re+b.im*b.im;return cx((a.re*b.re+a.im*b.im)/d,(a.im*b.re-a.re*b.im)/d)},abs2=a=>a.re*a.re+a.im*a.im,ONE=cx(1,0);
const poly=(c,s)=>c.reduceRight((acc,k)=>add(mul(acc,s),cx(k,0)),cx(0,0)); // c[0]+c[1]s+...
// Block transfer functions of manual Fig 3.4. Corner parameters are in Hz.
const BLOCKS={
 lp1:{t:'ωc / (s + ωc)',p:{fc:16e6},n:p=>[P2*p.fc],d:p=>[P2*p.fc,1]},
 lp1g:{t:'b0 / (s + a0)',p:{b0:1e8,a0:1e8},n:p=>[p.b0],d:p=>[p.a0,1]},
 lp2:{t:'(2sζωn + ωn²) / (s² + 2sζωn + ωn²)',p:{zeta:1,fn:2e7},n:p=>{const w=P2*p.fn;return[w*w,2*p.zeta*w]},d:p=>{const w=P2*p.fn;return[w*w,2*p.zeta*w,1]}},
 lp2g:{t:'(b1s + b0) / (s² + a1s + a0)',p:{b1:1,b0:1,a1:1,a0:1},n:p=>[p.b0,p.b1],d:p=>[p.a0,p.a1,1]},
 lp3:{t:'ωc(s+α2ωc)(s+α1ωc) / (s³ + ωc(s+α2ωc)(s+α1ωc))',p:{fc:1e7,al1:.1,al2:.2},n:p=>{const w=P2*p.fc;return[p.al1*p.al2*w**3,(p.al1+p.al2)*w*w,w]},d:p=>{const w=P2*p.fc;return[p.al1*p.al2*w**3,(p.al1+p.al2)*w*w,w,1]}},
 lp3g:{t:'(b2s² + b1s + b0) / (s³ + a2s² + a1s + a0)',p:{b2:1,b1:1,b0:1,a2:1,a1:1,a0:1},n:p=>[p.b0,p.b1,p.b2],d:p=>[p.a0,p.a1,p.a2,1]},
 hp1:{t:'α1s / (s + ωc·e^(sT))',p:{al1:1,fc:4e6,T:0},f:(p,s)=>{const w=P2*p.fc,ph=s.im*p.T;return div(mul(cx(p.al1,0),s),add(s,cx(w*Math.cos(ph),w*Math.sin(ph))))}},
 hp2:{t:'s² / (s² + 2sζωn + ωn²)',p:{zeta:.707,fn:4e6},n:()=>[0,0,1],d:p=>{const w=P2*p.fn;return[w*w,2*p.zeta*w,1]}},
 hp2g:{t:'(b2s² + b1s + b0) / (s² + a1s + a0)',p:{b2:1,b1:0,b0:0,a1:1,a0:1},n:p=>[p.b0,p.b1,p.b2],d:p=>[p.a0,p.a1,1]},
 hp3:{t:'s³ / (s³ + ωc(s+α2ωc)(s+α1ωc))',p:{fc:4e6,al1:.1,al2:.2},n:()=>[0,0,0,1],d:p=>{const w=P2*p.fc;return[p.al1*p.al2*w**3,(p.al1+p.al2)*w*w,w,1]}},
 hp3g:{t:'(b3s³ + b2s² + b1s + b0) / (s³ + a2s² + a1s + a0)',p:{b3:1,b2:0,b1:0,b0:0,a2:1,a1:1,a0:1},n:p=>[p.b0,p.b1,p.b2,p.b3],d:p=>[p.a0,p.a1,p.a2,1]}};
const block=(b,f)=>{const s=cx(0,P2*f),B=BLOCKS[b.type];return B.f?B.f(b.p,s):div(poly(B.n(b.p),s),poly(B.d(b.p),s))};
const SYS={easy:'LPF × HPF × WF',one:'1',brick:'矩形窗(Brick wall)',h1:'H1',h1h2:'H1 × H2',emb:'H1 × (1 − H2)',cc1:'(H1·e^(−sT) − H2) × H3',cc2:'(H1 − H2·e^(−sT)) × H3',cc3:'(H1 + H2·e^(−sT)) × H3',pcie:'PCI Express 测试集'};
const butter=(f,fc,n,hp)=>{const r=(hp?fc/f:f/fc)**(2*n);return 1/(1+r)};
function interpDb(tab,f){const n=tab.length;if(f<=tab[0][0])return tab[0][1];if(f>=tab[n-1][0])return tab[n-1][1];let a=0,b=n-1;while(b-a>1){const m=(a+b)>>1;tab[m][0]<=f?a=m:b=m}
 const u=Math.log(f/tab[a][0])/Math.log(tab[b][0]/tab[a][0]);return tab[a][1]*(1-u)+tab[b][1]*u}
// |Y(f)|^2
function gain2(F,f,fc){switch(F.sys){case'one':return 1;case'brick':return f>=F.lo&&f<=F.hi?1:0;
 case'easy':{let g=1;if(F.lpf)g*=butter(f,F.lpf.bw,F.lpf.n,0);if(F.hpf)g*=butter(f,F.hpf.bw,F.hpf.n,1);if(F.wf==='period')g*=4*Math.sin(Math.PI*f/fc)**2;else if(F.wf==='c2c')g*=16*Math.sin(Math.PI*f/fc)**4;else if(F.wf==='custom'&&F.custom?.length)g*=10**(interpDb(F.custom,f)/10);return g}}
 const h=k=>block(F.H[k],f),d=cx(Math.cos(P2*f*(F.T||0)),-Math.sin(P2*f*(F.T||0)));
 switch(F.sys){case'h1':return abs2(h(0));case'h1h2':return abs2(mul(h(0),h(1)));case'emb':return abs2(mul(h(0),sub(ONE,h(1))));
 case'cc1':return abs2(mul(sub(mul(h(0),d),h(1)),h(2)));case'cc2':return abs2(mul(sub(h(0),mul(h(1),d)),h(2)));case'cc3':return abs2(mul(add(h(0),mul(h(1),d)),h(2)))}throw Error('filter '+F.sys)}
function grid(lo,hi,extra=[],perDec=500){const a=Math.log10(lo),b=Math.log10(hi),n=Math.max(200,Math.ceil((b-a)*perDec)),g=[];for(let i=0;i<=n;i++)g.push(10**(a+(b-a)*i/n));g[0]=lo;g[n]=hi;
 const s=new Set(g);for(const x of extra)if(x>lo&&x<hi){s.add(x)}return[...s].sort((x,y)=>x-y)}
// Fold the flat-extended curve into the first Nyquist zone. ext: 1 = no aliasing, 2/3 = up to that harmonic
// Beyond the last point the curve goes on flat at D.tail, or at the last sample. A bench trace ends between spikes, so its level is fixed on import: the median of its last 52 samples with the spurs taken out.
const floorDb=pn=>{const p=splitSpurs(pn).pn.slice(-52).map(q=>q[1]).sort((a,b)=>a-b);return p[p.length>>1]},tailDb=D=>D.tail??D.pn[D.pn.length-1][1];
function folded(pn,fc,ext,edges,max,tail=pn[pn.length-1][1]){
 const fs=edges==='both'?2*fc:fc,ny=fs/2,last=pn.at(-1)[0],base=(f,right=false)=>f<pn[0][0]?0:10**((f>last||right&&f===last?tail:interpDb(pn,f))/10);
 if(ext===1)return{hi:ny,S:f=>base(f),ny,top:Infinity};
 const top=max||(ext-1)*fc;
 // Evaluate the continuous density at the inner limit of the Nyquist boundary.
 // Both adjacent bands contribute there. Discrete spurs are folded separately.
 const S=f=>{
  let s=base(f);
  for(let k=1;k*fs-f<=top;k++){
   if(f===ny&&k*fs-f===top)break;
   s+=base(k*fs-f,f===ny);
   if(k*fs+f<=top)s+=base(k*fs+f)
  }
  return s
 };
 return{ny,hi:ny,top,S}
}
// Split the grid at mirrored trace knots and on both sides of density jumps.
// A tail step can face either direction after folding.
function foldedGrid(pn,fo,extra=[]){
 const fs=2*fo.ny,knots=pn.filter(p=>p[0]<=fo.top).map(p=>nyqAlias(p[0],fs));
 for(const f of [pn.at(-1)[0],fo.top]){
  const x=nyqAlias(f,fs);knots.push(x*(1-1e-9),x,x*(1+1e-9))
 }
 return grid(pn[0][0],fo.ny,knots.concat(extra))
}
const weightKnots=F=>F.sys==='easy'&&F.wf==='custom'?F.custom?.map(p=>p[0])||[]:[];
const trap=(x,y)=>{let s=0;for(let i=1;i<x.length;i++)s+=(y[i]+y[i-1])/2*(x[i]-x[i-1]);return s};
// Integral of a spectrum that is a power law between neighbouring points, the same rule interpDb draws. Exact on the data, so moving power into a spur table loses none.
const seg=(x0,y0,x1,y1)=>{if(!(y0>0&&y1>0))return(y0+y1)/2*(x1-x0);const l=Math.log(x1/x0);if(!(l>0))return 0;const u=Math.log(y1/y0)+l;return Math.abs(u)<1e-12?y0*x0*l:y0*x0*l*Math.expm1(u)/u};
const area=(x,y)=>{let s=0;for(let i=1;i<x.length;i++)s+=seg(x[i-1],y[i-1],x[i],y[i]);return s};
const spurPP=(dbc,fc)=>2*Math.SQRT2*Math.sqrt(2*10**(dbc/10))/(P2*fc);
function metrics(f,S,spurs,fc){const v=2*area(f,S),rad=Math.sqrt(v),evm=100*Math.sqrt(-2*Math.expm1(-.5*v));let m=null,rss=0,lin=0;for(const[x,a]of spurs){const p=spurPP(a,fc);lin+=p;rss+=(p/2/Math.SQRT2)**2;if(!m||a>m[1])m=[x,a,p]}
 return{jitter:rad/(P2*fc),rad,deg:rad*180/Math.PI,evm,evmDb:evm>0?20*Math.log10(evm/100):-Infinity,fm:Math.sqrt(2*area(f,f.map((x,i)=>x*x*S[i]))),spurRss:Math.sqrt(rss),spurLin:lin,maxSpur:m,total:Math.hypot(rad/(P2*fc),Math.sqrt(rss))}}
const nyq=D=>D.filter?.edges==='both'&&D.filter.sys!=='pcie'?D.fc:D.fc/2,lateMsg=D=>`相噪起始频率须低于奈奎斯特频率 ${+(nyq(D)/1e6).toPrecision(6)} MHz,否则无法折叠和滤波。`;
const nyqAlias=(f,fs)=>{const r=f%fs;return r>fs/2?fs-r:r};
function analyse(D){const{fc,pn,filter:F}=D,ext=F.sys==='brick'?1:(F.ext||1),noExt=ext===1; // manual ch. 4: without aliasing the data itself is integrated, no flat extension
 const lo=pn[0][0],hi0=pn[pn.length-1][0];if(!noExt&&lo>=nyq(D))throw Error(lateMsg(D));const xs=pn.map(p=>p[0]),fu=grid(lo,hi0,xs),Su=fu.map(f=>10**(interpDb(pn,f)/10));
 const spurs=D.spurs,un=metrics(fu,Su,spurs,fc);let fo=folded(pn,fc,ext,F.edges,F.top,tailDb(D));if(noExt)fo={...fo,hi:hi0};
 const brick=F.sys==='brick',a=brick?Math.max(F.lo,lo):lo,b=brick?Math.min(F.hi,hi0):fo.hi;if(!(a<b))throw Error('矩形窗与相噪数据没有重叠。');
 const weights=weightKnots(F),ff=noExt?grid(a,b,xs.concat(weights)):foldedGrid(pn,fo,weights),G=ff.map(f=>gain2(F,f,fc)),Sf=ff.map((f,i)=>G[i]*fo.S(f));
 const sf=spurs.filter(q=>q[0]<=fo.top).map(([f,a])=>{const g=ext>1?nyqAlias(f,2*fo.ny):f;return g>fo.hi||g<=0?null:[g,a+10*Math.log10(Math.max(1e-40,gain2(F,g,fc)))]}).filter(s=>s&&s[1]>-390);
 const norm=(f,S)=>{const t=area(f,S);return S.map(s=>t?s/t*100:0)};
 return{span:[a,b],cut:cutOff(D,fo.top),un,fi:metrics(ff,Sf,sf,fc),fu,Su,ff,Sf,G,sf,varU:norm(fu,Su),varF:norm(ff,Sf),ny:fo.ny,ext}}
// What lies above the folding limit and is therefore left out, spurs and noise alike
const cutOff=(D,top)=>({top,spurs:D.spurs.filter(q=>q[0]>top).length,noise:D.pn[D.pn.length-1][0]>top*(1+1e-9)});
// PLL with zero: natural frequency from 3 dB bandwidth and damping; damping from peaking
const mag2=(z,r)=>{const a=4*z*z*r*r;return(1+a)/((1-r*r)**2+a)};
function peaking(z){let m=1;for(let i=0;i<=6000;i++){const g=mag2(z,10**(-4+4.6*i/6000));if(g>m)m=g}return 10*Math.log10(m)}
function zetaFromPeak(db){let a=.2,b=60;for(let i=0;i<60;i++){const m=Math.sqrt(a*b);peaking(m)>db?a=m:b=m}return Math.sqrt(a*b)}
const fnFromBw=(bw,z)=>{const k=1+2*z*z;return bw/Math.sqrt(k+Math.sqrt(k*k+1))};
const ZT={.01:14,1:1.16,'1b':1.15,2:.73,3:.54}; // damping values printed in the public tables
const pll=(bw,pk)=>({type:'lp2',p:{zeta:ZT[pk],fn:fnFromBw(bw,ZT[pk])},bw,pk:parseFloat(pk)});
const cdr1=fc=>({type:'hp1',p:{al1:1,fc,T:0}});
const comb=(a,b)=>a.flatMap(x=>b.map(y=>[x,y]));const set=(bws,pks)=>comb(bws,pks).map(([b,p])=>pll(b,p));
// Gen5/6 CDR, TI SNAA386 eq. 6
const cdrHi=(f0,f1,fl)=>f=>{const s=cx(0,P2*f),w0=P2*f0,w1=P2*f1,wl=P2*fl,s2=mul(s,s);let h=div(s2,mul(add(s,cx(w0,0)),add(s,cx(w1,0))));h=mul(h,div(add(add(s2,mul(s,cx(2*w0,0))),cx(w0*w0,0)),add(add(s2,mul(s,cx(Math.SQRT2*w0,0))),cx(w0*w0,0))));return mul(h,div(s,add(s,cx(wl,0))))};
// AN946 Table 3.1 counts 16 combinations for 2.5G (4x4) and 64 for 5G and 8G/16G, which only works if H1 and H2 each run over BOTH tables (8x8). INFERRED: AN946 labels the tables f1 and f2 and AN562 p.6 speaks of 32 combinations, but 8x8 is what reproduces SiTime manual Fig 4.3.
const both=(a,b)=>{const u=[...a,...b];return{A:u,B:u}};
const g34={...both(set([2e6,4e6],[.01,2]),set([2e6,5e6],[.01,'1b'])),h3:f=>block(cdr1(1e7),f)};
const GENS=[{g:1,n:'Gen 1 · 2.5 GT/s',lim:86e-12,pp:1,A:set([1.5e6,22e6],[.01,3]),B:set([1.5e6,22e6],[.01,3]),h3:f=>block(cdr1(1.5e6),f)},
 {g:2,n:'Gen 2 · 5 GT/s',lim:3.1e-12,...both(set([5e6,16e6],[.01,1]),set([8e6,16e6],[.01,3])),h3:f=>block(cdr1(5e6),f)},
 {g:3,n:'Gen 3 · 8 GT/s',lim:1e-12,...g34},{g:4,n:'Gen 4 · 16 GT/s',lim:.5e-12,...g34},
 {g:5,n:'Gen 5 · 32 GT/s',lim:.15e-12,A:set([5e5,1.8e6],[.01,2]),B:set([5e5,1.8e6],[.01,2]),h3:cdrHi(20e6,1.1e6,160e3)},
 {g:6,n:'Gen 6 · 64 GT/s',lim:.1e-12,A:set([5e5,1e6],[.01,2]),B:set([5e5,1e6],[.01,2]),h3:cdrHi(10e6,3.88e6,87e3)}];
// Phase noise is folded up to 200 MHz from the carrier: TI SNAA386 section 3.5; SiTime manual p.17 for a 100 MHz clock.
const PTOP=200e6;
// H1 and H2 share one corner list, so the delay on H1 alone also covers H' = (H2 e^-sT - H1) H3 with the pair swapped.
// Spurs below fc/2 or folded into it pass through the same filter: RSS for RMS limits; for the Gen 1 peak-to-peak limit, pp = factor x random RMS + sum of spur pp.
// D.raw: the spurs are still in the trace. PCIe treats random noise and spurs differently, so they are separated first.
function pcieData(D){const tail=tailDb(D);if(!D.raw)return{...D,tail,own:0};const s=splitSpurs(D.pn);return{...D,tail,raw:0,pn:s.pn,spurs:[...(D.spurs||[]),...s.spurs],own:s.spurs.length}}
// A simulated or extrapolated spectrum can give a number, never a pass/fail result.
function pcieEstimate(D){
 if(D.lib||D.est||D.mod||['sim','curve','mod'].includes(D.src))return '仿真、示例或数字化曲线仅供估算。';
 if(D.pn[0][0]>1e4||D.pn.at(-1)[0]<PTOP)return [
  D.pn[0][0]>1e4&&'起点高于 10 kHz，缺少的低频未计入',
  D.pn.at(-1)[0]<PTOP&&'高频平直延伸至 200 MHz'
 ].filter(Boolean).join('，')+'，仅供估算。';
 return ''
}
function pcie(D,T=12e-9,only=0){D=pcieData(D);const{fc,pn}=D;if(fc<98.010389e6||fc>101.553772e6)throw Error('PCIe 分析要求时钟频率在 98.010389–101.553772 MHz 之间。');
 if(pn[0][0]>=fc/2)throw Error(lateMsg({fc}));if(!(T>=0))throw Error('路径延迟差须为不小于 0 的数。');
 const fo=folded(pn,fc,3,'rise',PTOP,D.tail),cut=cutOff({pn,spurs:D.spurs||[]},PTOP),sp=(D.spurs||[]).filter(q=>q[0]<=PTOP).map(q=>[nyqAlias(q[0],fc),spurPP(q[1],fc)]).filter(q=>q[0]>0),f=foldedGrid(pn,fo),S=f.map(fo.S);
 const del=x=>cx(Math.cos(P2*x*T),-Math.sin(P2*x*T)),all=[...f,...sp.map(q=>q[0])],e=all.map(del),n=f.length;
 return GENS.filter(G=>!only||G.g===only).map(G=>{const h3=all.map(x=>abs2(G.h3(x))),HA=G.A.map(b=>all.map(x=>block(b,x))),HB=G.B===G.A?HA:G.B.map(b=>all.map(x=>block(b,x))),rows=[];
  G.A.forEach((a,i)=>G.B.forEach((b,j)=>{const g=new Float64Array(n);let v=0,ss=0,sl=0;for(let k=0;k<all.length;k++){const w=abs2(sub(mul(HA[i][k],e[k]),HB[j][k]))*h3[k];if(k<n){g[k]=w;if(k)v+=seg(f[k-1],S[k-1]*g[k-1],f[k],S[k]*w)}else{const pp=sp[k-n][1]*Math.sqrt(w);sl+=pp;ss+=(pp/2/Math.SQRT2)**2}}
   const rms=Math.sqrt(2*v)/(P2*fc),spur=Math.sqrt(ss);rows.push({a,b,rms,spur,j:G.pp?rms*PP6+sl:Math.hypot(rms,spur),jr:G.pp?rms*PP6:rms,g})}));
  const w=rows.reduce((m,r)=>r.j>m.j?r:m);return{...G,rows,worst:w,f,S,T,cut,own:D.own,pass:pcieEstimate(D)?null:w.j<=G.lim}})}
const PP6=9.507; // ASSUME: Gaussian peak-to-peak / RMS at 1e-6. No public document at hand states how the 86 ps limit relates RMS to peak-to-peak.
function adev(pn,fc,taus){const lo=pn[0][0],hi=pn[pn.length-1][0];return taus.map(t=>{const n=Math.max(20000,Math.ceil((hi-lo)*t*0));const f=grid(lo,hi,pn.map(p=>p[0]),4000);const y=f.map(x=>{const a=Math.PI*t*x,s2=a>200?.375:Math.sin(a)**4; // mean of sin^4 once oscillation is unresolved
  return 2*(2*10**(interpDb(pn,x)/10)*x*x/fc/fc)*s2/(a*a)});return[t,Math.sqrt(trap(f,y))]})}
const invQ=ber=>{let a=0,b=40;const lt=x=>{const u=1/(1+.5*x/Math.SQRT2),z=x/Math.SQRT2;return Math.log(u)-z*z-1.26551223+u*(1.00002368+u*(.37409196+u*(.09678418+u*(-.18628806+u*(.27886807+u*(-1.13520398+u*(1.48851587+u*(-.82215223+u*.17087277))))))))-Math.LN2};for(let i=0;i<80;i++){const m=(a+b)/2;lt(m)>Math.log(ber)?a=m:b=m}return a};
const ppFactor=ber=>2*invQ(ber); // peak-to-peak / RMS for a Gaussian, 14.069 at 1e-12
// Fingerprint of a bench export (FNV-1a over its lines), so that a changed file is not taken for the original
const csvSum=t=>{let h=0x811c9dc5;for(const ch of t.replace(/^\ufeff/,'').split(/\r?\n/).filter(l=>l.trim()&&!l.startsWith('# Checksum:')).join('\n')){h^=ch.codePointAt(0);h=Math.imul(h,0x01000193)>>>0}return h.toString(16).padStart(8,'0')};
const benchCsv=(m,xAt)=>{const t=`# ${m.n} ${m.f} MHz, sample ${m.sd}, ${m.T} C, simulated. Column 2 is the displayed trace; integrate column 3 for jitter\n# Trace basis: ${m.b.k}, from ${m.c.from.join(' and ')} at ${m.c.near.join(' and ')} MHz\nOffset (Hz),Displayed phase noise (dBc/Hz),Calibrated phase noise (dBc/Hz)\n`+Array.from(m.L,(v,i)=>(10**xAt(i)).toFixed(2)+','+v.toFixed(3)+','+m.Lc[i].toFixed(4)).join('\n');return t.replace('\nOffset (Hz)',`\n# Checksum: ${csvSum(t)}\nOffset (Hz)`)};
// CSV exported by the bench: column 2 is what the screenshot shows, column 3 is calibrated and the only one to integrate
// Any trace of the bench's own header makes it a bench file: then it is read strictly, and what cannot be confirmed is an estimate.
const ownMark=/^\W*trace basis:|integrate column 3|(?:displayed|calibrated) phase noise/im;
// Check before stripping comments or reducing multi-column input to two columns.
const recordIssue=r=>Array.isArray(r.head)?exportIssue(r.head.join(',')):'';
function exportIssue(t,kind='measurement'){
 t=t.replace(/^\ufeff/,'');
 if(ownMark.test(t))return kind==='pn'?'':'这是仿真台相噪数据，请在相噪分析 Studio 的“相噪数据”中载入。';
 if(/^# Clock Lab, simulated link|^time,V\(\/txp\),V\(\/txn\),V\(\/rxp\),V\(\/rxn\)/im.test(t))return '这是收发端四路波形，请在仿真台的“差分电路”中对比。';
 if(/^Unfiltered offset \(Hz\)[,\t]dBc\/Hz|^指标,单位,未滤波,/im.test(t))return '这是 Studio 分析结果，请导入原始数据。';
 return ''
}
function ownCsv(t){const L=t.replace(/^\ufeff/,'').split(/\r?\n/).map(l=>l.trim()),h=L.findIndex(l=>/^"?offset \(hz\)/i.test(l)),rows=[],bad=[],top=L.slice(0,Math.max(0,h)),m=top.map(l=>l.match(/^# (\S+) ([\d.]+) MHz(?:, sample (\d+), (-?[\d.]+) C)?/)).find(Boolean),b=top.map(l=>l.match(/^# Trace basis: (\w+), from (.+?) at /)).find(Boolean),sum=top.map(l=>l.match(/^# Checksum: ([0-9a-f]{8})/)).find(Boolean);
 const cols=h<0?[]:L[h].split(',').map(q=>q.replace(/"/g,'').trim().toLowerCase());if(cols.join(',')!=='offset (hz),displayed phase noise (dbc/hz),calibrated phase noise (dbc/hz)')return{rows:[],bad:[],notes:['这像是仿真台导出的 CSV,但列名不完整,没有载入。请重新导出。']};
 L.forEach((l,i)=>{if(i<=h||!l||l[0]==='#')return;const c=l.split(','),q=c.map(Number);if(q.length===3&&c.every(v=>v.trim()!=='')&&q.every(isFinite))rows.push([q[0],q[2]]);else bad.push(i+1)});
 if(bad.length)return{rows:[],bad,notes:['这份仿真台 CSV 缺少数值或已损坏,没有载入。请重新导出。']};
 const same=!!sum&&sum[1]===csvSum(t),known=!!(m&&m[3]&&b);
 return{rows,bad,notes:[!known?'文件头不完整,无法确认来源,只作估算。':!same&&(sum?'文件内容与导出时不同,只作估算。':'文件没有校验码,无法确认内容未改动,只作估算。请从仿真台重新导出。'),'这是仿真台导出的 CSV。已读取第三列(按仪器读数校准),第二列只用于显示。'].filter(Boolean),
  own:{est:true,name:`${m?`${m[1]} ${m[2]} MHz `:''}仿真台导出${!b?'(来源未注明,估算)':b[1]==='borrowed'?`(借用 ${b[2].replace(' and ','、')} 曲线,估算)`:b[1]==='measured'?'':'(插值或换算,估算)'}${known&&!same?sum?'(内容已改动,估算)':'(旧版导出,估算)':''}`,fc:m?Math.round(m[2]*1e6*1e3)/1e3:null}}}
// One delimiter per file: ';' or tab allow a decimal comma, otherwise ',' and finally blanks. Anything ambiguous is reported, never guessed.
function parseCsv(t,kind='pn'){const issue=exportIssue(t,kind);if(issue)return{rows:[],bad:[],notes:[issue]};if(ownMark.test(t))return ownCsv(t);const rows=[],bad=[],notes=[],ls=t.replace(/^\ufeff/,'').split(/\r?\n/).map(l=>l.replace(/"/g,'').replace(/\u2212/g,'-').trim()),body=ls.filter(l=>l&&l[0]!=='#'),sep=body.some(l=>l.includes(';'))?';':body.some(l=>l.includes('\t'))?'\t':body.some(l=>l.includes(','))?',':' ';
 let scale=1;
 const N=/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i,num=(q,f)=>{q=q.trim();if(sep===';'||sep==='\t')q=q.includes('.')?q:q.replace(',','.');let k=1;if(f){const m=q.match(/^(.*?)\s*([kMG])?(Hz)?$/);if(m){q=m[1];k={k:1e3,M:1e6,G:1e9}[m[2]]||(m[3]?1:scale)}}return N.test(q)?Number(q)*k:NaN};let extra=0,thou=0;
 ls.forEach((l,i)=>{if(!l||l[0]==='#')return;let p=sep===' '?l.split(/\s+/):l.split(sep).map(q=>q.trim());while(p.length>2&&p[p.length-1]==='')p.pop();
  if(!rows.length&&!/^[+-]?[\d.]/.test(l)){
   const unit=(sep===' '?l:p[0]).match(/^(?:(?:offset|freq(?:uency)?|偏移|频率)[^,;\t]*?[ (\[_])?([kmg]?)hz(?:[)\]\s]|$)/i);
   if(unit)scale={k:1e3,m:1e6,g:1e9}[unit[1].toLowerCase()]||1
  }
  if(sep===','&&p.length>2&&/^\d{1,3}$/.test(p[0])&&/^\d{3}$/.test(p[1])){thou++;bad.push(i+1);return}
  if(sep===' '&&p.length===3&&/^[kMG]?Hz$/.test(p[1]))p=[p[0]+p[1],p[2]];
  const a=num(p[0]||'',1),b=num(p[1]||'',0),rest=p.slice(2);if(isFinite(a)&&isFinite(b)&&(sep!==' '||rest.every(q=>N.test(q)))){rows.push([a,b]);if(rest.length)extra++}else if(rows.length||/^[+-]?[\d.]/.test(l))bad.push(i+1)});
 if(scale!==1)notes.push('已按表头单位将偏移频率换算为 Hz。');if(thou)notes.push(`有 ${thou} 行像是带千分位的数字(如 1,000),无法确定含义。请去掉千分位逗号。`);if(extra)notes.push('文件有两列以上,只读取前两列。');return{rows,bad,notes}}
const checkWeight=c=>!c||c.length<2?'自定义加权至少需要两行“频率 Hz, 增益 dB”。':c.some((q,i)=>!(q[0]>0)||!isFinite(q[1])||i&&!(q[0]>c[i-1][0]))?'自定义加权的频率须大于 0 并逐行递增。':null;
const NBLK={h1:1,h1h2:2,emb:2,cc1:3,cc2:3,cc3:3};
// Errors block the result, warnings accompany it
function checkFilter(D){const e=[],w=[],F=D.filter,pn=D.pn,hz=v=>v>=1e6?+(v/1e6).toPrecision(6)+' MHz':v>=1e3?+(v/1e3).toPrecision(6)+' kHz':v+' Hz';if(pn.length<2)return{e,w};const lo=pn[0][0],hi=pn[pn.length-1][0],ny=nyq(D),pos=(v,n)=>{if(!(v>0&&isFinite(v)))e.push(n+'须大于 0。')};
 if(F.sys==='brick'){pos(F.lo,'矩形窗下限');pos(F.hi,'矩形窗上限');if(!(F.lo<F.hi))e.push('矩形窗的下限须小于上限。');else if(!(Math.max(F.lo,lo)<Math.min(F.hi,hi)))e.push('矩形窗与相噪数据没有重叠。');else if(F.lo<lo||F.hi>hi)w.push(`相噪数据只覆盖 ${hz(lo)}–${hz(hi)}。矩形窗设为 ${hz(F.lo)}–${hz(F.hi)},实际只积分了 ${hz(Math.max(F.lo,lo))}–${hz(Math.min(F.hi,hi))},抖动会偏小。`);return{e,w}}
 const x=F.sys==='pcie'?3:F.ext||1;if(x>1&&lo>=ny)e.push(lateMsg(D));
 if(F.sys==='easy'){if(F.lpf)pos(F.lpf.bw,'低通带宽');if(F.hpf)pos(F.hpf.bw,'高通带宽');if(F.wf==='custom'){const m=F.customError||checkWeight(F.custom);if(m)e.push(m);else if(F.custom[0][0]>lo||F.custom[F.custom.length-1][0]<(x>1?ny:hi))w.push('自定义加权没有覆盖全部频率,两端之外沿用端点的增益。')}}
 for(let i=0;i<(NBLK[F.sys]||0);i++)for(const[k,v]of Object.entries(F.H[i].p)){if(k==='zeta'||k==='fn'||k==='fc')pos(v,`H${i+1} 的 ${k==='zeta'?'ζ':k==='fn'?'ωn':'ωc'} `);else if(!isFinite(v))e.push(`H${i+1} 的 ${k} 须为数字。`)}
 if(F.sys.startsWith('cc')&&!(F.T>=0&&F.T!==null))e.push('延迟 T 须为不小于 0 的数。');
 if(x>1){const k=cutOff(D,F.sys==='pcie'?PTOP:(x-1)*D.fc);if(k.spurs||k.noise)w.push(`混叠只计到偏移 ${hz(k.top)}。更高频率的${[k.noise&&'相噪',k.spurs&&` ${k.spurs} 个杂散`].filter(Boolean).join('和')}没有计入。`)}
 if(x===1)w.push(`不计混叠:只积分数据自身的范围 ${hz(lo)}–${hz(hi)},不延伸也不折叠。`);else if(lo>ny/50)w.push(`相噪从 ${hz(lo)} 才开始,混叠到更低频率的噪声没有计入,结果可能偏小。`);return{e,w}}
function validate(D){const e=[];const{fc,pn}=D;if(!(fc>=1e4&&fc<=1e11))e.push('时钟频率须在 10 kHz–100 GHz 内。');return e.concat(validateTrace(pn)).slice(0,4)}
function validateTrace(pn){const e=[];if(pn.length<2)e.push('相噪数据至少需要两个点。');
 pn.forEach((p,i)=>{if(!(p[0]>=1&&p[0]<=5e10))e.push(`相噪第 ${i+1} 行:偏移频率须在 1 Hz–50 GHz 内。`);if(!(p[1]>=-300&&p[1]<=20))e.push(`相噪第 ${i+1} 行:数值须在 −300 至 20 dBc/Hz 内。`);if(i&&!(p[0]-pn[i-1][0]>=.001))e.push(`相噪第 ${i+1} 行:偏移频率必须递增。`)});return e.slice(0,4)}
const spurOk=(s,pn)=>pn.length>1&&s[0]>=pn[0][0]&&s[0]<=pn[pn.length-1][0]&&s[1]>=-300&&s[1]<=20&&s[1]>interpDb(pn,s[0]);
// Separate spurs from a measured trace. Baseline = running median over +-0.082 decade, shortened symmetrically at the ends so a smooth slope never looks like a spur.
// Needs >= 50 points per decade: with fewer, a spur and a corner cannot be told apart. Spur power = integral of the trace before minus after, with the integration rule of metrics(), so the total is conserved.
function splitSpurs(pn,thr=3){const n=pn.length,lx=pn.map(p=>Math.log10(p[0]));if(n<20||(n-1)/(lx[n-1]-lx[0])<50)return{pn:pn.map(p=>p.slice()),spurs:[],sparse:true};
 const base=pn.map((p,i)=>{let h=0;while(h<Math.min(i,n-1-i)&&lx[i+h+1]-lx[i]<=.0824&&lx[i]-lx[i-h-1]<=.0824)h++;return pn.slice(i-h,i+h+1).map(q=>q[1]).sort((a,b)=>a-b)[h]}),out=pn.map(p=>p.slice()),sp=[];
 for(let i=1;i<n-1;i++)if(pn[i][1]-base[i]>thr){let a=i,b=i;while(a>0&&pn[a-1][1]-base[a-1]>.7)a--;while(b<n-1&&pn[b+1][1]-base[b+1]>.7)b++;let P=0,m=a;const it=(t,k)=>seg(t[k-1][0],10**(t[k-1][1]/10),t[k][0],10**(t[k][1]/10));for(let k=a;k<=b;k++)if(pn[k][1]>pn[m][1])m=k;
  const top=pn[m][1],L=pn[Math.max(0,a-1)][1],R=pn[Math.min(n-1,b+1)][1];if(m>0&&m<n-1&&top-L>thr*.7&&top-R>thr*.7){const e=Math.min(n-1,b+1),s=Math.max(1,a);for(let k=s;k<=e;k++)P+=it(out,k);for(let k=a;k<=b;k++)out[k][1]=base[k];for(let k=s;k<=e;k++)P-=it(out,k);if(P>0)sp.push([pn[m][0],10*Math.log10(P)])}i=b}
 return{pn:out,spurs:sp}}
return{invQ,recordIssue,validateTrace,benchCsv,exportIssue,pcieEstimate,weightKnots,PTOP,csvSum,tailDb,floorDb,pcieData,area,seg,cutOff,checkFilter,checkWeight,BLOCKS,SYS,GENS,block,gain2,analyse,pcie,adev,ppFactor,parseCsv,validate,spurOk,spurPP,interpDb,splitSpurs,fnFromBw,zetaFromPeak,peaking,folded,abs2,trap,grid}})();
if(typeof module!=='undefined')module.exports=PN;
