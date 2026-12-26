const PN=eval(require('fs').readFileSync(__dirname+'/src/studio-core.js','utf8')+';PN');let bad=0;const near=(n,a,b,t)=>{const e=Math.abs(a/b-1);if(!(e<=t))bad++;console.log(e<=t?'ok  ':'FAIL',n,a.toExponential(4),b.toExponential(4))};
// Allan deviation against closed forms
{const fc=1e8,h0=1e-20,pn=[];for(let e=-3;e<=6.001;e+=.05){const f=10**(e+3);pn.push([f,10*Math.log10(h0*fc*fc/2/f/f)])}for(const t of[1e-5,1e-4])near('ADEV white FM',PN.adev(pn,fc,[t])[0][1],Math.sqrt(h0/2/t),.02)}
{const fc=1e8,L=1e-15,fh=1e7,h2=2*L/fc/fc;for(const t of[1e-5,1e-4])near('ADEV white PM',PN.adev([[1,-150],[fh,-150]],fc,[t])[0][1],Math.sqrt(3*fh*h2/4)/(Math.PI*t),.02)}
// PCIe Gen 1: independent complex arithmetic on a linear frequency grid, flat noise
{const fc=1e8,T=12e-9,G=PN.pcie({fc,pn:[[1e3,-150],[5e7,-150]],spurs:[]},T)[0],w2=Math.PI*2;near('folded floor, 4 bands',G.S[10],4e-15,.001);const memo=new Map(),par=b=>{const k=b.bw+'/'+b.pk;if(!memo.has(k)){const z=PN.zetaFromPeak(b.pk);memo.set(k,[z,b.bw/Math.sqrt(1+2*z*z+Math.sqrt((1+2*z*z)**2+1))])}return memo.get(k)};
 const lp=(f,b)=>{const[z,fn]=par(b),x=f/fn,d=[1-x*x,2*z*x],m=d[0]**2+d[1]**2,n=2*z*x;return[(d[0]+n*d[1])/m,(n*d[0]-d[1])/m]};
 for(const k of[0,1,2,7,11]){const r=G.rows[k];let s=0;const N=400000,df=5e7/N;for(let i=0;i<N;i++){const f=(i+.5)*df,p=lp(f,r.a),q=lp(f,r.b),c=Math.cos(w2*f*T),d=-Math.sin(w2*f*T),m=v=>[v[0]*c-v[1]*d,v[0]*d+v[1]*c],A=m(p),B=q;s+=((A[0]-B[0])**2+(A[1]-B[1])**2)*f*f/(f*f+1.5e6**2)*df}
  if(s<1e-3){console.log('     identical PLLs, no delay ->',r.rms);if(r.rms>1e-20)bad++;continue}near('PCIe Gen1 row '+k,r.rms,Math.sqrt(2*G.S[10]*s)/(w2*fc),.005)}}
// combination counts of AN946 Table 3.1, and manual Fig 4.3 digitised (one common scale for the reading error)
{const g=PN.pcie({fc:1e8,pn:[[1e3,-150],[5e7,-150]],spurs:[]});near('combinations',g.map(x=>x.rows.length).join()==='16,64,64,64,16,16'?1:0,1,0)}
{const d=JSON.parse(require('fs').readFileSync(__dirname+'/research/fig43.json')),a=PN.pcie({fc:1e8,pn:d.pn,spurs:[]}).map(x=>x.worst.rms*1e15),man=[0,130,41,41,16,10],k=[1,2,4,5].map(i=>man[i]/a[i]),m=Math.exp(k.reduce((x,y)=>x+Math.log(y),0)/4);near('Fig 4.3 common scale',m,1,.04);for(const i of[1,2,3,4,5]){const v=Math.round(a[i]*m);near('Fig 4.3 Gen'+(i+1),v,man[i],0)}console.log('     Gen1 pp',(a[0]*m*9.507e-3).toFixed(3),'ps, manual shows 1 ps')}
// one spur through one filter, against the closed form
{const fs=2e7,sp=[[fs,-80]],base=PN.pcie({fc:1e8,pn:[[1e3,-170],[5e7,-170]],spurs:[]}),g=PN.pcie({fc:1e8,pn:[[1e3,-170],[5e7,-170]],spurs:sp});for(const i of[0,3]){const r=g[i].rows[5],q=base[i].rows[5];let k=g[i].f.findIndex(x=>x>=fs);const w=q.g[k-1]+(q.g[k]-q.g[k-1])*(fs-g[i].f[k-1])/(g[i].f[k]-g[i].f[k-1]);near('spur Gen'+(i+1),r.spur,PN.spurPP(-80,1e8)/2/Math.SQRT2*Math.sqrt(w),.001);near(' total',r.j,i?Math.hypot(q.rms,r.spur):q.rms*9.507+r.spur*2*Math.SQRT2,1e-6)}}
process.exit(bad?1:0)
