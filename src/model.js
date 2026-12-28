// Pure models. The trace library is digitised and calibrated, not raw analyser data.
const C0=299792458, X0=3, X1=Math.log10(4e7), NPT=785, TAU=2*Math.PI;
// core: A = MS1130 measured library, B = MS1150 measured library. Other parts in the same group use these as estimates.
// tr, trMax: typical and maximum 20-80 % rise time, ps. jm: published 12 kHz-20 MHz maximum in fs by MHz. tmax: ambient limit where it is not 105 C.
const XO={psrr:-110,rip:[5e5,1e7],tr:50,trMax:70}, V={psrr:-114,rip:[5e4,1e6],tr:50,trMax:70}, T6={tr:60,trMax:80}, JA_={312.5:37,625:40}, JB_={491.52:33,625:30}, JB2={491.52:32,625:30};
const PARTS={
 MS1130:{core:'A',kind:'DSO',lim:[10,1000],pkg:'2.5×2.0',ja:90,...XO}, MS1180:{core:'A',kind:'DSO',lim:[10,1000],pkg:'2.0×1.6',ja:110,...XO},
 MS1135:{core:'A',kind:'DSO',lim:[10,1000],pkg:'2.5×2.0',ja:90,vdd:[2.375,3.3,3.465],rip:[1e3,1e7],psrr:0,tr:50,trMax:70},
 MS1133:{core:'A',kind:'DSO',dual:1,lim:[10,1000],pkg:'2.5×2.0',ja:90,...XO,...T6}, MS1183:{core:'A',kind:'DSO',dual:1,lim:[10,1000],pkg:'2.0×1.6',ja:110,...XO,...T6},
 MS1153:{core:'B',kind:'DSO',dual:1,lim:[20,2200],pkg:'2.5×2.0',ja:90,...XO,...T6}, MS1193:{core:'B',kind:'DSO',dual:1,lim:[20,2200],pkg:'2.0×1.6',ja:110,...XO,...T6},
 MS1150:{core:'B',kind:'DSO',lim:[20,2200],pkg:'2.5×2.0',ja:90,...XO}, MS1190:{core:'B',kind:'DSO',lim:[20,2200],pkg:'2.0×1.6',ja:110,...XO},
 MS1220:{core:'A',kind:'VCO',lim:[10,1000],pkg:'3.2×2.5',ja:80,...V}, MS1240:{core:'B',kind:'VCO',lim:[20,2200],pkg:'3.2×2.5',ja:80,...V},
 MS1300:{core:'A',kind:'TCO',lim:[10,1000],pkg:'3.2×2.5',ja:80,...V}, MS1310:{core:'B',kind:'TCO',lim:[20,2200],pkg:'3.2×2.5',ja:80,...V},
 MS1500:{core:'A',kind:'JA',lim:[10,1000],pkg:'3.2×2.5',ja:80,...XO,...T6}, MS1510:{core:'B',kind:'JA',lim:[20,2200],pkg:'3.2×2.5',ja:80,...XO,...T6},
 MS2008:{core:'B',kind:'时钟发生器',lim:[20,2200],pkg:'5×5',ja:36,idd:[[160,190],[150,180]],...XO,...T6},
 MS2508:{core:'B',kind:'JA 8路',lim:[20,2200],pkg:'5×5',ja:36,idd:[[160,190],[150,180]],...XO,...T6},
 MS4000:{core:'MS4000',kind:'雷达扫频源',lim:[2000,42000],rf:1,tmax:85,psrr:null},MS4022:{core:'MS4022',kind:'射频合成器',lim:[675,22000],rf:1,tmax:70,psrr:null,vdd:[6,6,6]}};
const IDD={A:[[80,100],[90,110]],B:[[150,180],[160,190]]}; // [LVDS],[others] typ,max mA
const FMT={CML:[.6,.8,1,'A'],LVDS:[.5,.7,.9,'B'],'LVDS-EXT':[.8,1.2,1.6,'C'],LVPECL:[1.2,1.4,1.6,'D'],HCSL:[1.1,1.35,1.6,'E'],'HCSL 内部端接':[1.1,1.35,1.6,'F'],'LVPECL 直流偏置电阻':[1.2,1.4,1.6,'G']};
const CHIRP=[['RFOUT0',2,3.5,1],['RFOUT1',3,7,2],['RFOUT2',8,14,4],['RFOUT3',24,27,5],['RFOUT4',36,42,5]];
let LIB={};
for(const[k,p]of Object.entries(PARTS))if(!p.rf)p.jm=p.core==='A'?JA_:k==='MS1240'||k==='MS1310'?JB2:k==='MS1510'?{312.5:32,625:30}:JB_;
function loadLib(D){const dec=(s,z=80)=>{const L=new Float64Array(NPT);for(let i=0;i<NPT;i++)L[i]=-z-parseInt(s.substr(2*i,2),36)/10;return L};
 const all=k=>D[k].map(r=>({...r,src:k,L:dec(r.c,r.z),D:dec(r.d,r.z)}));LIB={A:all('MS1130'),B:all('MS1150')};for(const k of['MS4000','MS4022'])if(D[k])LIB[k]=all(k);
 // MS1300 publishes four traces of its own; other carriers borrow the group-A traces
 if(D.MS1300){const own=D.MS1300.map(r=>({...r,src:'MS1300',L:Float64Array.from(r.L),D:Float64Array.from(r.D)}));LIB.MS1300=LIB.A.filter(a=>!own.some(o=>Math.abs(o.f-a.f)<1e-6)).concat(own).sort((x,y)=>x.f-y.f);PARTS.MS1300.lib='MS1300'}}
// Two curves per carrier. D: what the screenshot shows (plots, markers). L: baseline and spur power scaled so 12 kHz-20 MHz equals the printed jitter (all calculations).
// They differ because one pixel is wider than a spur, so integrating D overstates spur power.
const xAt=i=>X0+(X1-X0)*i/(NPT-1);
function sample(L,lf){const t=(lf-X0)/(X1-X0)*(NPT-1);if(t<=0){return L[0]-30*(lf-X0)} // ASSUME -30 dB/dec below 1 kHz
 const i=Math.min(NPT-2,Math.floor(t)),u=Math.min(1,t-i);return L[i]*(1-u)+L[i+1]*u}
// Phase noise for any carrier. Between measured carriers: interpolate 20log(f)-normalised curves (time-domain noise).
const inChirp=f=>CHIRP.some(b=>f>=b[1]*1e3&&f<=b[2]*1e3);
function curve(core,f){const a=LIB[core],n=a.length;if(n===1&&f>=675&&f<=22000){const up=k=>a[0][k].map(v=>v+20*Math.log10(f/a[0].f)),L=up('L');return{L,D:up('D'),measured:Math.abs(f-a[0].f)<1e-6,scaled:true,near:[a[0].f,a[0].f],from:[a[0].src]}}if(!(f>=a[0].f&&f<=a[n-1].f)||core==='MS4000'&&!inChirp(f))return null;
 const hit=a.find(r=>Math.abs(r.f-f)<1e-6);if(hit)return{L:hit.L,D:hit.D,measured:true,inst:hit.j,near:[hit.f],from:[hit.src]};
 let i=0;while(a[i+1].f<f)i++;const p=a[i],q=a[i+1],t=Math.log(f/p.f)/Math.log(q.f/p.f),mix=c=>{const o=new Float64Array(NPT);for(let k=0;k<NPT;k++)o[k]=(1-t)*(p[c][k]-20*Math.log10(p.f))+t*(q[c][k]-20*Math.log10(q.f))+20*Math.log10(f);return o},L=mix('L');
 return{L,D:mix('D'),measured:false,near:[p.f,q.f],from:[...new Set([p.src,q.src])]}}
// What a curve is worth for part n. own: every trace used was published for this very part. 'measured' describes the source image, not the simulated result.
function basis(n,c){const own=c.from.every(s=>s===n),src=c.from.join('、');if(own&&c.measured)return{k:'measured',own,t:'公开图校准',s:`${n} ${c.near[0]} MHz`};if(c.scaled)return{k:'scaled',own,t:'换算',s:`由 ${c.near[0]} MHz 按 20·log(f)`};
 return{k:own?'interpolated':'borrowed',own,t:own?'插值':'借用 '+c.from.filter(s=>s!==n).join('、'),s:c.measured?`${src} ${c.near[0]} MHz 曲线,估算`:`${c.near[0]} 与 ${c.near[1]} MHz 之间${own?'':',估算'}`}}
// RMS jitter in fs of an SSB L(f) function, integrated trapezoidally on a dense log grid
function jitter(fn,fMHz,lo,hi,n=3000){const a=Math.log10(lo),b=Math.log10(hi);let s=0,pf=lo,ps=10**(fn(a)/10);
 for(let i=1;i<=n;i++){const l=a+(b-a)*i/n,f=10**l,S=10**(fn(l)/10);s+=(S+ps)/2*(f-pf);pf=f;ps=S}
 return Math.sqrt(2*s)/(TAU*fMHz*1e6)*1e15}
// Integrate f^order * L_linear(f) in adjacent bands. Split at every trace knot,
// including the change of slope at 1 kHz. Each segment is a power law.
function traceIntegral(L,lo,order=0){
 let a=Math.log10(lo),i=0,level=sample(L,a);
 while(i<NPT&&xAt(i)<=a)i++;
 return hi=>{
  const end=Math.log10(hi);let sum=0;
  while(a<end){
   const b=i<NPT?Math.min(end,xAt(i)):end,next=sample(L,b);
   const h=(b-a)*Math.LN10,u=(next-level)*Math.LN10/10+(1+order)*h;
   sum+=10**(level/10+(1+order)*a)*h*(Math.abs(u)<1e-12?1:Math.expm1(u)/u);
   a=b;level=next;if(i<NPT&&a===xAt(i))i++;
  }
  return sum
 }
}
function traceJitter(L,fMHz,lo,hi){return Math.sqrt(2*traceIntegral(L,lo)(hi))/(TAU*fMHz*1e6)*1e15}
const curveJitter=(c,f,lo,hi)=>traceJitter(c.L,f,lo,hi);
// Supply-ripple spur: datasheet level at 50 mVpp / 312.5 MHz. Linear in ripple; ASSUME delay modulation, so +20log(fc/312.5)
// MS1135 publishes the spur level against ripple frequency; the others give one number for a band.
const PS1135=[[1e3,-105],[5e3,-125],[1e4,-133],[5e4,-150],[1e5,-155],[1e6,-161],[1e7,-164]];
const psTab=x=>{const t=PS1135;if(x<=t[0][0])return t[0][1];for(let i=1;i<t.length;i++)if(x<=t[i][0]){const u=Math.log(x/t[i-1][0])/Math.log(t[i][0]/t[i-1][0]);return t[i-1][1]*(1-u)+t[i][1]*u}return t[t.length-1][1]};
const spurLevel=(p,mv,f,fr)=>p.psrr==null||!(mv>0&&f>0&&fr>=p.rip[0]&&fr<=p.rip[1])?null:(p.psrr===0?psTab(fr):p.psrr)+20*Math.log10(mv/50)+20*Math.log10(f/312.5);
const spurJitter=(dbc,f)=>dbc==null?0:Math.sqrt(2*10**(dbc/10))/(TAU*f*1e6)*1e15;
const rss=(...a)=>Math.sqrt(a.reduce((s,x)=>s+x*x,0));
// Jitter attenuator. ASSUME 1st-order loop (datasheet: <0.1 dB peaking), H=1/(1+jf/BW)
const refNoise=(l1k,floor)=>lf=>10*Math.log10(10**((l1k-30*(lf-3))/10)+10**(floor/10));
function jaModel(core,fin,fout,bw,l1k,floor){const c=curve(core,fout);if(!c)return null;const ref=refNoise(l1k,floor),N=20*Math.log10(fout/fin);
 const h2=lf=>1/(1+(10**lf/bw)**2),e=lf=>{const r=(10**lf/bw)**2;return r/(1+r)};
 const own=lf=>sample(c.L,lf)+10*Math.log10(e(lf)),thru=lf=>ref(lf)+N+10*Math.log10(h2(lf));
 return{c,ref,refN:lf=>ref(lf)+N,own,thru,out:lf=>10*Math.log10(10**(own(lf)/10)+10**(thru(lf)/10))}}
// MS2700 additive jitter: datasheet points, log-log interpolation
const BUF=[[156.25,25,35],[312.5,16,22],[2000,8,12]];
function bufJ(f,max){const k=max?2:1;if(f<156.25||f>2000)return null;const i=f<=312.5?0:1,p=BUF[i],q=BUF[i+1],t=Math.log(f/p[0])/Math.log(q[0]/p[0]);return Math.exp((1-t)*Math.log(p[k])+t*Math.log(q[k]))}
function thermal(p,fmt,ta){const I=(p.idd||IDD[p.core])[fmt==='LVDS'?0:1],v=p.vdd||[1.71,1.8,1.89];
 const w=[v[1]*I[0]/1e3,v[2]*I[1]/1e3];return{I,w,tj:w.map(x=>ta+x*p.ja),taMax:w.map(x=>125-x*p.ja)}}
// Dual-frequency parts are ordered by code pairs, MS1133/MS1153 datasheets Table 3; 983.05 and 1250 MHz only on MS1153/MS1193
const FCODE=[['010',10],['100',100],['106',106.25],['122',122.88],['153',153.6],['156',156.25],['212',212.5],['245',245.76],['250',250],['307',307.2],['312',312.5],['322',322.2656525],['491',491.52],['500',500],['614',614.4],['625',625],['644',644.53125],['750',750],['983',983.05],['C50',1250]];
const fcode=(p,f)=>{const q=FCODE.find(q=>Math.abs(q[1]-f)<1e-6);return q&&f>=p.lim[0]&&(p.core==='B'||f<=750)?q[0]:null};
function orderDual(part,fmt,temp,f1,f2,reel){const p=PARTS[part],a=fcode(p,f1),b=fcode(p,f2);return a&&b?part+FMT[fmt][3]+temp+a+'M'+b+(reel?'R':''):null}
function orderCode(part,fmt,temp,f,reel,oe='A'){const d=f<1000?3:4,[a,b='']=f.toFixed(7-d).split('.');return part+FMT[fmt][3]+temp+(part==='MS1135'?oe:'')+a.padStart(3,'0')+'M'+b+(reel?'R':'')}
function fmcw(o){const B=Math.abs(o.f1-o.f0)*1e9,T=o.T*1e-6,S=B/T,tau=2*o.R/C0;return{B,S,slope:S/1e12,res:C0/2/B,beat:S*tau,tau,inlPk:INL[o.inl||0][2]*B,inlRms:INL[o.inl||0][1]*B}}
// datasheet FSW43 screenshots: [setup, INL rms, INL peak]
const INL=[['39.6 GHz 锯齿,视频带宽 1.1%',6.002e-5,2.463e-4],['39.6 GHz 三角,视频带宽 1.1%',7.445e-5,3.099e-4],['40 GHz 非对称三角,视频带宽 0.1%',1.773e-6,8.572e-6]];
// Hann-windowed dechirped spectrum of two equal point targets, in dB, over range
function beatSpectrum(o,n=512){const m=fmcw(o),f0=o.f0*1e9,out=[],span=o.span;const R=o.targets||[o.R,o.R+o.dR];
 const W=x=>{const s=y=>Math.abs(y)<1e-9?1:Math.sin(Math.PI*y)/(Math.PI*y);return s(x)+.5*(s(x-1)+s(x+1))}; // window centred, real
 let mx=0;for(let i=0;i<=n;i++){const r=span[0]+(span[1]-span[0])*i/n;let re=0,im=0;for(const q of R){const x=(r-q)/m.res,ph=TAU*(f0+m.B/2)*2*q/C0,w=W(x);re+=w*Math.cos(ph);im+=w*Math.sin(ph)}
 const a=Math.hypot(re,im);mx=Math.max(mx,a);out.push([r,a])}// Transmit phase noise after de-chirp: range correlation 4 sin^2(pi f tau), RBW = 1.5/T (Hann), summed for both targets
 const c=o.L,enbw=1.5/(o.T*1e-6),pn=r=>{if(!c)return 0;let s=0;for(const q of R){const fo=Math.max(1/(o.T*1e-6),Math.abs(r-q)*2*m.S/C0),tau=2*q/C0;s+=10**(sample(c,Math.log10(Math.min(4e7,fo)))/10)*Math.min(4,4*Math.sin(Math.PI*fo*tau)**2)*enbw}return s};
 return out.map(([r,a])=>[r,Math.max(-100,10*Math.log10((a/mx)**2+pn(r)+1e-12)),10*Math.log10(pn(r)+1e-12)])}
// ---- virtual sample and virtual analyser ----
function rng(seed){let a=(seed*2654435761)>>>0;const u=()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296};const n=()=>Math.sqrt(-2*Math.log(1-u()))*Math.cos(TAU*u());return{u,n}}
const clip=(x,l)=>Math.max(-l,Math.min(l,x));
// ASSUME: unit spread fills the datasheet limits at 3 sigma. seed 0 = datasheet-typical unit.
function unit(name,seed){const p=PARTS[name],r=rng(seed+1),z=()=>seed?clip(r.n()/3,1):0,k=p.kind,pp=k==='DSO'||k==='时钟发生器'?{ini:6,lin:4,cub:4,age:6}:k==='VCO'?{ini:1,lin:0,cub:1,age:1}:k==='TCO'?{ini:1,lin:0,cub:.5,age:1}:k==='射频合成器'?{ini:.5,lin:.2,cub:.3,age:0}:{ini:0,lin:0,cub:0,age:0};
 return{seed,kind:k,ini:z()*pp.ini,lin:z()*pp.lin,cub:z()*pp.cub,age:z()*pp.age,noise:z()*2.45,swing:z(),idd:(1+z())/2}}
function ppmAt(u,T,years=0){const x=(T-25)/80,w=(4*x**3-3*x*.6);
 // TCO: +-0.5 ppm to 85 C, +-1 ppm to 105 C. VCO/TCO ageing limits are first-year values, DSO ones cover 10 years.
 const wide=u.kind==='TCO'?1+clip(Math.max(0,T-85)/20,1):1,yr=u.kind==='VCO'||u.kind==='TCO'?years:Math.min(years,10)/10;return u.ini+u.lin*x+u.cub*wide*clip(w,1)+u.age*Math.log10(1+9*yr)}
// Baseline shift: thermal noise 10log(T/298) + unit spread; typ-to-max in the datasheet is x1.5 = 3.5 dB over PVT
const noiseShift=(u,T)=>10*Math.log10((T+273.15)/298.15)+u.noise;
// Curve with its spurs cut out (same rule as splitSpurs). A plain running median is lifted where several spurs sit close together.
function floorTrace(L){const n=L.length,b=new Float64Array(n),o=Float64Array.from(L);for(let i=0;i<n;i++){const h=Math.min(14,i,n-1-i),w=Array.from(L.slice(i-h,i+h+1)).sort((a,c)=>a-c);b[i]=w[h]}
 for(let i=1;i<n-1;i++)if(L[i]-b[i]>3){let a=i,e=i;while(a>0&&L[a-1]-b[a-1]>.7)a--;while(e<n-1&&L[e+1]-b[e+1]>.7)e++;for(let k=a;k<=e;k++)o[k]=b[k];i=e}return o}
function acquire(L,shift,avg,corr,rand){const n=L.length,out=new Float64Array(n),med=floorTrace(L);
 for(let i=0;i<n;i++){let s=0,c=0;for(let k=Math.max(0,i-6);k<=Math.min(n-1,i+6);k++){s+=med[k];c++}const base=s/c,ex=L[i]-base,f=xAt(i),M=Math.max(1,avg)*(f<4?6:f<5?14:f<6?30:120)*Math.sqrt(Math.max(1,corr)/100+.5);
  out[i]=(ex>2?10*Math.log10(10**((base+shift)/10)+10**(L[i]/10)-10**(base/10)):base+shift)+rand.n()*4.34/Math.sqrt(M)}return out}
function residFM(L,lo,hi){return Math.sqrt(2*traceIntegral(L,lo,2)(hi))}
// ---- time domain: edges with the phase-noise spectrum of the device ----
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}for(let l=2;l<=n;l<<=1){const a=TAU/l,h=l>>1,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=l){let r=1,m=0;for(let k=0;k<h;k++){const p=i+k,q=p+h,x=re[q]*r-im[q]*m,y=re[q]*m+im[q]*r;re[q]=re[p]-x;im[q]=im[p]-y;re[p]+=x;im[p]+=y;const t=r*wr-m*wi;m=r*wi+m*wr;r=t}}}}
// Noise floor beyond the measured span: median of the last half octave, so an edge spur is not extended
const floorOf=L=>{const w=Array.from(L.slice(NPT-52)).sort((a,b)=>a-b);return w[26]};
// running-median baseline: the curve without its discrete spurs
const noSpur=L=>{const o=new Float64Array(NPT);for(let i=0;i<NPT;i++){const h=Math.min(14,i,NPT-1-i),w=Array.from(L.slice(i-h,i+h+1)).sort((a,b)=>a-b),m=w[h];o[i]=Math.min(L[i],m+1)}return o};
// ASSUME: beyond TAIL the spectrum is a flat floor. The last 4 MHz of the screenshots hold edge spurs that no instrument reading calibrates.
const TAIL=3.6e7;
// Each FFT bin receives the integral over its nearest-frequency cell clipped
// to [df, fc/2]. Sampling just the centre overweights steep close-in noise.
function edgeCalc(L,fMHz,N=1<<17,tail=TAIL,put){
 const fc=fMHz*1e6,df=fc/N,integrate=traceIntegral(L,df),floor=10**(floorOf(L)/10),scale=2/(TAU*fc)**2;
 let a=0,b=0,c=0,lo=df;
 for(let k=1;k<=N/2;k++){
  const hi=Math.min((k+.5)*df,fc/2);
  const power=(lo<tail?integrate(Math.min(hi,tail)):0)+floor*Math.max(0,hi-Math.max(lo,tail));
  const S=power*scale,w=4*Math.sin(Math.PI*k/N)**2;
  a+=S;b+=S*w;c+=S*w*w;
  if(put)put(k,S);
  lo=hi
 }
 return[a,b,c].map(Math.sqrt)
}
function edges(L,fMHz,seed,N=1<<17,tail=TAIL){const fc=fMHz*1e6,df=fc/N,r=rng(seed+77),re=new Float64Array(N),im=new Float64Array(N);
 const calc=edgeCalc(L,fMHz,N,tail,(k,S)=>{
  // Nyquist is a single real coefficient. Other bins share power with their conjugate.
  if(k===N/2){re[k]=Math.sqrt(S)*r.n();return}
  const a=Math.sqrt(S)/2;re[k]=re[N-k]=r.n()*a;im[k]=r.n()*a;im[N-k]=-im[k]
 });
 fft(re,im);const st=(g,n)=>{let s=0,q=0,lo=1/0,hi=-1/0;for(let i=0;i<n;i++){const v=g(i);s+=v;q+=v*v;if(v<lo)lo=v;if(v>hi)hi=v}const m=s/n;return{rms:Math.sqrt(q/n-m*m),pp:hi-lo}};
 return{tie:re,df,N,T:1/fc,TIE:st(i=>re[i],N),PER:st(i=>re[i+1]-re[i],N-1),C2C:st(i=>re[i+2]-2*re[i+1]+re[i],N-2),calc}}
// ---- power-up ---- datasheet: tPWR 10 ms, OE 20/3 us; design guide: oscillates 2 ms after VDD(min), +-1 ppm at 10 ms; JA: signal 10 ms, lock 10 ms
function startup(o){const v=t=>Math.min(1,t/o.ramp)*1.8,tv=o.ramp*1.71/1.8,t9=o.ramp*.9,osc=tv+2,set=t9+10,e0=20,tau=(set-osc)/Math.log(e0),ja=o.ja,sig=o.sig,lock=ja?sig+10:null;
 // MS1500/MS1510 rev 0.2, Fig. 20. TSIG is a minimum, TLOCK a maximum.
 const minSig=t9+10;
 if(ja&&!(sig>=minSig))return{error:`参考时钟须在 VDD 达到 90% 后至少 10 ms 出现。当前最早为 ${+minSig.toPrecision(12)} ms。`};
 const initial=ja?Math.abs(o.ref)+e0:e0;
 const err=t=>t<(ja?sig:osc)?null:ja?initial*Math.exp(-(t-sig)*Math.log(initial/.01)/10):e0*Math.exp(-(t-osc)/tau);
 const ok=ja?lock:set,oe=o.oe,en=Math.max(oe,osc)+.02;return{v,tv,osc,set,lock,ok,en,valid:Math.max(ok,en),err,early:en<ok}}
if(typeof module!=='undefined')module.exports={FCODE,FMT,IDD,basis,traceJitter,TAIL,PARTS,loadLib,curve,curveJitter,jitter,jaModel,spurLevel,spurJitter,rss,bufJ,thermal,orderCode,fmcw,beatSpectrum,unit,ppmAt,noiseShift,acquire,edges,startup,sample,rng,residFM,xAt,INL,floorOf,floorTrace,noSpur,edgeCalc,orderDual,getLib:()=>LIB};
