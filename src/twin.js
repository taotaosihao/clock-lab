// Rebuild the clock net of a board from measured V+ / V-. No DOM. SI units.
// Forward model: steady state in the frequency domain. Two uncoupled lossless 50 ohm lines, source behind Rs per leg, one differential load and a capacitance to ground at the far end,
// probe at any distance before that end. Smooth (Gaussian) edges, unlike the ngspice netlist in circuit.js, which the tests use as an independent source.
const TWIN=(()=>{
const Z0=50,PSMM=6.5e-12,LN=Math.log,TAU2=2*Math.PI,NG=512;
// [min, typ, max] differential swing comes from the datasheet table; source impedance is an assumption
const RS={CML:50,LVDS:50,'LVDS-EXT':50},med=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]},pct=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.max(0,Math.round(p*(s.length-1))))]};
function ifft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
 for(let l=2;l<=n;l<<=1){const h=l>>1,a=TAU2/l,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=l){let cr=1,ci=0;for(let k=0;k<h;k++){const p=i+k,q=p+h,x=re[q]*cr-im[q]*ci,y=re[q]*ci+im[q]*cr;re[q]=re[p]-x;im[q]=im[p]-y;re[p]+=x;im[p]+=y;const z=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=z}}}}
// b: {T, vpp, tr (20-80%), g (load between the legs in units of 1/100 ohm), gc (load of each leg to a quiet point in units of 1/50 ohm, seen by the common mode), cl, skew, td, duty}; at: {tau (probe to load), bw, dsk}. Returns one period of V+ and V- without their mean.
function wave(b,at,n=NG){const re=new Float64Array(n),im=new Float64Array(n),s=b.tr/1.683,yd=b.g/100,A=b.vpp/2,K=n/2-1,bwk=at.bw?LN(2)/2/(at.bw*at.bw):0;
 for(let k=1;k<=K;k++){const f=k/b.T,w=TAU2*f,ga=Math.exp(-w*w*s*s/2-bwk*f*f);if(ga<1e-5)break;const c=A*Math.sin(Math.PI*k*b.duty)/(Math.PI*k)*ga;if(Math.abs(c)<1e-9)continue;
  // forward waves at the load, then reflections: B = (1-Z0 Y)(1+Z0 Y)^-1 F in common / differential mode. Source is matched, so nothing comes back.
  const fp=[1,0],a=-w*b.skew,fn=[-Math.cos(a),-Math.sin(a)],yc=w*b.cl*Z0,gam=(gr)=>{const nr=1-gr,ni=-yc,dr=1+gr,di=yc,m=dr*dr+di*di;return[(nr*dr+ni*di)/m,(ni*dr-nr*di)/m]},gd=gam(2*yd*Z0),gc=gam((b.gc||0));
  const cm=[(fp[0]+fn[0])/2,(fp[1]+fn[1])/2],df=[(fp[0]-fn[0])/2,(fp[1]-fn[1])/2],mu=(x,y)=>[x[0]*y[0]-x[1]*y[1],x[0]*y[1]+x[1]*y[0]],bc=mu(gc,cm),bd=mu(gd,df),bp=[bc[0]+bd[0],bc[1]+bd[1]],bn=[bc[0]-bd[0],bc[1]-bd[1]];
  // forward wave is earlier by tau at the probe, the returning one later; the V- line is longer by the skew, seen in full at the load and in proportion before it
  const e=w*at.tau,ep=[Math.cos(e),Math.sin(e)],em=[ep[0],-ep[1]],fr=b.td>0?Math.min(1,at.tau/b.td):0,h=w*b.skew*fr,sp=[Math.cos(h),Math.sin(h)],sm=[sp[0],-sp[1]];
  const vp0=mu(fp,ep),vp1=mu(bp,em),vn0=mu(mu(fn,ep),sp),vn1=mu(mu(bn,em),sm);let vp=[vp0[0]+vp1[0],vp0[1]+vp1[1]],vn=[vn0[0]+vn1[0],vn0[1]+vn1[1]];
  if(at.dsk){const z=-w*at.dsk;vn=mu(vn,[Math.cos(z),Math.sin(z)])}
  if(at.pa){const u=f/at.pf,dr=1-u*u,di=u*(at.pz||.45),m=dr*dr+di*di,hr=1+at.pa*(dr/m-1),hi=-at.pa*di/m;vp=mu(vp,[hr,hi]);vn=mu(vn,[hr,hi])}
  // V+ into the real part, V- into the imaginary part of one inverse transform
  re[k]=c*(vp[0]-vn[1]);im[k]=c*(vp[1]+vn[0]);re[n-k]=c*(vp[0]+vn[1]);im[n-k]=c*(-vp[1]+vn[0])}
 ifft(re,im);return{p:re,q:im}}
const at=(y,u)=>{const n=y.length,x=(u-Math.floor(u))*n,i=Math.floor(x),f=x-i;return y[i%n]*(1-f)+y[(i+1)%n]*f};
// Fold a record {rows:[t,V+,V-]} on its period
function fold(rows,Tn,M=256){const t=rows.map(r=>r[0]),N=t.length,d=rows.map(r=>r[1]-r[2]),lo=pct(d,.12),hi=pct(d,.88),A=hi-lo,noise=med(d.slice(1).map((v,i)=>Math.abs(v-d[i])))/1.35;if(!(A>Math.max(.04,6*noise)))throw Error('两路之间几乎没有时钟信号，无法反推。');
 const c=[];let arm=false;for(let i=1;i<N;i++){if(d[i]<lo+.2*A)arm=true;else if(arm&&d[i-1]<lo+.8*A&&d[i]>=lo+.8*A){c.push(t[i-1]+(lo+.8*A-d[i-1])/(d[i]-d[i-1])*(t[i]-t[i-1]));arm=false}}
 let T=c.length>1?(c[c.length-1]-c[0])/(c.length-1):NaN;if(Tn){if(isFinite(T)&&Math.abs(T/Tn-1)>.02)throw Error(`实测频率约 ${+(1e-6/T).toPrecision(5)} MHz,与料号的 ${+(1e-6/Tn).toPrecision(7)} MHz 不符。请先核对料号。`);if(!isFinite(T)||(t[N-1]-t[0])*Math.abs(T/Tn-1)/T<.004)T=Tn}
 if(!isFinite(T)||t[N-1]-t[0]<.98*T)throw Error('波形不到一个完整周期。请导出两个周期以上。');const dt=(t[N-1]-t[0])/(N-1);if(dt>T/24)throw Error('采样太稀，每个周期不到 24 点。请提高采样率。');
 const x=new Float64Array(M),p=new Float64Array(M),q=new Float64Array(M),k=new Uint32Array(M);for(let i=0;i<N;i++){const u=((t[i]-t[0])/T)%1,b=Math.min(M-1,Math.floor(u*M));x[b]+=u;p[b]+=rows[i][1];q[b]+=rows[i][2];k[b]++}
 const o=[];for(let i=0;i<M;i++)if(k[i])o.push([x[i]/k[i],p[i]/k[i],q[i]/k[i]]);const mp=o.reduce((s,r)=>s+r[1],0)/o.length,mq=o.reduce((s,r)=>s+r[2],0)/o.length;for(const r of o){r[1]-=mp;r[2]-=mq}
 const leg=j=>pct(o.map(r=>r[j]),.9)-pct(o.map(r=>r[j]),.1);if(Math.min(leg(1),leg(2))<.25*Math.max(leg(1),leg(2)))throw Error('有一路几乎没有信号。先查这一路的焊接、耦合电容和探头，再做反推。');
 return{T,x:o.map(r=>r[0]),p:o.map(r=>r[1]),q:o.map(r=>r[2]),pp:A,noise:noise/Math.sqrt(Math.max(1,N/o.length)),dt,off:[mp,mq]}}
// Levenberg-Marquardt with numeric derivatives and box limits. f returns residuals.
function lm(f,x0,st,lo,hi,it=14){let x=x0.slice(),r=f(x),S=r.reduce((s,v)=>s+v*v,0),la=1e-2;const m=x.length,cl=(v,i)=>Math.min(hi[i],Math.max(lo[i],v));
 for(let z=0;z<it;z++){const J=[];for(let j=0;j<m;j++){const h=x[j]+st[j]<=hi[j]?st[j]:-st[j],y=x.slice();y[j]+=h;const u=f(y);J.push(u.map((v,i)=>(v-r[i])/h*st[j]))}
  const H=J.map(a=>J.map(b=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s})),g=J.map(a=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*r[i];return s});let ok=false,dS=0;
  for(let q=0;q<5;q++){const M=H.map((a,i)=>[...a.map((v,j)=>i===j?v*(1+la)+1e-9:v),-g[i]]);for(let i=0;i<m;i++){let p=i;for(let k=i+1;k<m;k++)if(Math.abs(M[k][i])>Math.abs(M[p][i]))p=k;[M[i],M[p]]=[M[p],M[i]];const d=M[i][i]||1e-12;for(let j=i;j<=m;j++)M[i][j]/=d;for(let k=0;k<m;k++)if(k!==i){const e=M[k][i];if(e)for(let j=i;j<=m;j++)M[k][j]-=e*M[i][j]}}
   const y=x.map((v,i)=>cl(v+M[i][m]*st[i],i)),u=f(y),s=u.reduce((a,v)=>a+v*v,0);if(s<S){dS=S-s;x=y;r=u;S=s;la=Math.max(1e-6,la/5);ok=true;break}la*=6}
  if(!ok||dS<1e-3*(1+S)*.1)break}
 return{x,S}}
const NAME=g=>g<.06?'没有端接':Math.abs(g-1)<.13?'一组 100 Ω':Math.abs(g-2)<.22?'两组 100 Ω 并联':Math.abs(g-3)<.3?'三组 100 Ω 并联':`${Math.round(100/g)} Ω`;
/* recs: [{name, rows, pt:'pin'|'rx'|''}], o: {fmt, F:[min,typ,max], f (MHz), bw (GHz), mm (trace length)} */
function solve(recs,o){if(!RS[o.fmt])throw Error(`反推目前支持 CML、LVDS 和 LVDS-EXT。${o.fmt?o.fmt+' 的输出结构不同，还没有做。':'请先填完整料号。'}`);const F=o.F,Tn=o.f?1e-6/o.f:0,R=(()=>{if(o.bw&&o.f&&o.bw*1e3<2.5*o.f)throw Error(`示波器带宽 ${o.bw} GHz 对 ${o.f} MHz 的时钟太低，只能看到近似正弦波，无法反推。请用 ${Math.ceil(o.f*5/1e3)} GHz 以上的示波器和探头。`);return recs.map(r=>({...r,...fold(r.rows,Tn)}))})(),T=R.reduce((s,r)=>s+r.T,0)/R.length,tmax=o.mm?Math.max(6e-11,o.mm*PSMM*1.25):1.6e-9;
 const nR=R.length,pin=R.some(r=>r.pt==='pin');for(const r of R){const n=r.x.length;r.w=r.x.map((_,i)=>['p','q'].map(k=>{const a=r[k],h=(i+1)%n,l=(i+n-1)%n,dx=((r.x[h]-r.x[l]+1)%1)*T,sl=(a[h]-a[l])/dx,A=r.pp/2;return Math.sqrt(40/n)/Math.sqrt(r.noise**2+(.016*A)**2+(4e-12*sl)**2)}))}
 // x = [ln swing ratio, tr ps, ln bw GHz, cl pF, duty, skew ps, td ps, common-mode load, probe resonance strength, ln its frequency in GHz, ln its damping, then per record: t0 (periods), tau ps, deskew ps]
 const Q=11,only1=R.every(r=>r.pt==='pin'),lo=[LN(.3),20,LN(.8),0,.42,-600,20,0,0,LN(1.2),LN(.12)],hi=[LN(1.8),160,LN(40),6,.58,600,tmax*1e12,2.2,.8,LN(14),LN(1.2)],st=[.02,3,.1,.15,.004,4,15,.1,.03,.08,.1];for(const r of R){lo.push(-2,0,-60);hi.push(2,r.pt==='rx'?Math.min(400,tmax*1e12):tmax*1e12,60);st.push(.002,8,2)}
 const tauOf=(x,i)=>R[i].pt==='pin'?x[6]:Math.min(x[Q+1+3*i],x[6]);
 const board=(x,g)=>({T,vpp:F[1]*Math.exp(x[0]),tr:x[1]*1e-12,g,cl:x[3]*1e-12,duty:x[4],skew:x[5]*1e-12,td:x[6]*1e-12,gc:x[7]}),atOf=(x,i)=>({tau:tauOf(x,i)*1e-12,bw:Math.exp(x[2])*1e9,dsk:x[Q+2+3*i]*1e-12,pa:x[8],pf:Math.exp(x[9])*1e9,pz:Math.exp(x[10]),t0:x[Q+3*i]});
 const prior=x=>{const v=Math.exp(x[0])*F[1],s=.04*F[1],p=[Math.max(0,F[0]-v,v-F[2])/s,(Math.exp(x[0])-1)/.5,(x[1]-55)/12,o.bw?(x[2]-LN(o.bw))/.15:(x[2]-LN(12))/.8,x[3]/1.2,(x[4]-.5)/.015,x[5]/(only1?5:150),(x[7]-.5)/1.5,x[8]/.25,(x[9]-LN(4))/1,(x[10]-LN(.45))/.6];
  if(o.mm)p.push((x[6]-o.mm*6.5)/(o.mm*6.5*.12));else if(pin)p.push(LN(x[6]/500)/.8); // a clock trace of a few mm is unusual
  R.forEach((r,i)=>{p.push(x[Q+2+3*i]/4);if(r.pt==='rx')p.push(x[Q+1+3*i]/90)});return p};
 const model=(x,g,i)=>wave(board(x,g),atOf(x,i));
 const res=g=>x=>{const out=prior(x);for(let i=0;i<nR;i++){const r=R[i],m=model(x,g,i),t0=x[Q+3*i],n=r.x.length;for(let j=0;j<n;j++){out.push((r.p[j]-at(m.p,r.x[j]-t0))*r.w[j][0],(r.q[j]-at(m.q,r.x[j]-t0))*r.w[j][1])}}return out};
 const cost=(g,x)=>res(g)(x).reduce((s,v)=>s+v*v,0);
 // phase by correlation of the differential signals
 const phase=(x,g)=>{for(let i=0;i<nR;i++){const r=R[i],m=model(x,g,i);let b=-1/0,bu=0;for(let u=0;u<128;u++){let s=0;for(let j=0;j<r.x.length;j+=2)s+=(r.p[j]-r.q[j])*(at(m.p,r.x[j]-u/128)-at(m.q,r.x[j]-u/128));if(s>b){b=s;bu=u/128}}x[Q+3*i]=bu}return x};
 // skew seed from the crossing of each leg
 const cr=(r,k,s,lv=.5)=>{const a=r[k],n=a.length,h=pct(a,.9),l=pct(a,.1),m=s>0?l+lv*(h-l):h-lv*(h-l);let i75=-1;for(let i=0;i<n;i++){const u=s*(a[i]-m),v=s*(a[(i+1)%n]-m);if(u<0&&v>=0){let far=0;for(let d=1;d<n/8;d++)far+=s*(a[(i+d)%n]-m)>0?1:0;if(far>n/8*.7){i75=(r.x[i]+((r.x[(i+1)%n]-r.x[i]+1)%1)*(-u)/(v-u))*T;break}}}return i75},wrap=v=>v-Math.round(v/T)*T;
 const sk0=R.every(r=>r.pt==='pin')?0:(()=>{const c=R.filter(r=>r.pt!=='pin').concat(R)[0],v=wrap(cr(c,'q',-1)-cr(c,'p',1));return Math.max(-500,Math.min(500,v*1e12||0))})();
 const seeds=[];const tg=[30,120,240,400,600,850,1150,1500].filter(t=>t<=tmax*1e12);if(!tg.length)tg.push(tmax*1e12*.7);
 const start=(g,t,c=0)=>{const a=[0,55,LN(o.bw||12),.3,.5,sk0,pin||nR>1?Math.max(t,40):Math.max(t,300),c,.03,LN(4),LN(.45)];for(const r of R)a.push(0,r.pt==='rx'?Math.min(20,t):t,0);const k=1+(1-g)/(1+g);a[0]=LN(Math.max(.35,Math.min(1.7,med(R.map(r=>r.pp/(F[1]*(r.pt==='pin'?1:k)))))));return phase(a.map((v,i)=>Math.min(hi[i],Math.max(lo[i],v))),g)};
 const fit=(g,from,it)=>{const f=res(g);let b=null;for(const s of from){const q=lm(f,s,st,lo,hi,it);if(!b||q.S<b.S)b=q}return b};
 const only=R.every(r=>r.pt==='rx'),TG=only?[30]:tg;
 const gs=[0,.15,.3,.5,.75,1,1.3,1.6,2,2.5,3,3.6],prof=gs.map(g=>{const c=TG.flatMap(t=>Math.abs(sk0)>12?[start(g,t),start(g,t,Math.max(1,g))]:[start(g,t,.5)]).map(x=>[cost(g,x),x]).sort((a,b)=>a[0]-b[0]).slice(0,only?2:3).map(q=>q[1]),b=fit(g,c,10);return{g,...b}});
 // neighbours lend their solution to each other, then the best region is refined
 for(const pass of[1,-1])for(let i=pass>0?1:gs.length-2;i>=0&&i<gs.length;i+=pass){const q=fit(gs[i],[prof[i-pass].x],8);if(q.S<prof[i].S)Object.assign(prof[i],q)}
 let best=prof.reduce((a,b)=>b.S<a.S?b:a);{let i=gs.indexOf(best.g),a=gs[Math.max(0,i-1)],b=gs[Math.min(gs.length-1,i+1)];for(let k=0;k<3;k++){for(const g of[a+(best.g-a)/2,best.g+(b-best.g)/2]){const q=fit(g,[best.x],8);prof.push({g,...q})}prof.sort((x,y)=>x.g-y.g);best=prof.reduce((x,y)=>y.S<x.S?y:x);const j=prof.indexOf(best);a=prof[Math.max(0,j-1)].g;b=prof[Math.min(prof.length-1,j+1)].g}}
 let S0=best.S;const rms=(x,g)=>{let s=0,n=0;R.forEach((r,i)=>{const m=model(x,g,i),t0=x[Q+3*i];r.x.forEach((u,j)=>{s+=((r.p[j]-r.q[j])-(at(m.p,u-t0)-at(m.q,u-t0)))**2;n++});s/=1});return Math.sqrt(s/n)/med(R.map(r=>r.pp))};
 // every kind of load that explains the record about as well: standard values, plus an odd one when none of them does
 const LIMS=9,ODDS={0:1,1:0,2:1,3:5},cand=[];for(const g of[0,1,2,3]){if(prof.reduce((a,b)=>Math.abs(b.g-g)<Math.abs(a.g-g)?b:a).S-S0>400)continue;const near=prof.reduce((a,b)=>Math.abs(b.g-g)<Math.abs(a.g-g)?b:a),q=fit(g,[near.x,...[1.5,2.2,3.5,6].map(f=>near.x.map((v,i)=>i===8?.25:i===9?LN(f):i===10?LN(.35):v))],22);cand.push({g,x:q.x,S:q.S+ODDS[g]})}
 const c0=Math.min(...cand.map(c=>c.S));if(c0-S0-4>LIMS){const q=fit(best.g,[best.x,...[1.5,2.2,3.5,6].map(f=>best.x.map((v,i)=>i===8?.25:i===9?LN(f):i===10?LN(.35):v))],22);if(q.S<best.S)Object.assign(best,q)}S0=Math.min(best.S,...cand.map(c=>c.S-ODDS[c.g]));if(c0-S0-4>LIMS)cand.push({...best,S:S0+4,odd:true});const Sb=Math.min(...cand.map(c=>c.S)),sets=cand.filter(c=>c.S-Sb<LIMS).sort((a,b)=>a.S-b.S).map(c=>desc(c));
 // interval of the load from the profile
 const inr=prof.filter(p=>p.S-S0<4).map(p=>p.g),gr=[Math.min(...inr),Math.max(...inr)];
 function desc(c){const x=c.x,b=board(x,c.g),v=b.vpp,G=(1-c.g)/(1+c.g),refl=Math.abs(G)>.12;return{g:c.g,name:c.odd?`约 ${Math.round(100/c.g)} Ω`:NAME(c.g),odd:!!c.odd,S:c.S,dS:c.S-Sb,rms:rms(x,c.g),b,x,at:R.map((_,i)=>atOf(x,i)),R:c.g>.02?100/c.g:Infinity,gamma:G,refl,chipOk:v>=F[0]*.97&&v<=F[2]*1.03,tau:R.map((r,i)=>tauOf(x,i)*1e-12)}}
 const b=sets[0];
 // measured offset between the legs at each point, read low on the edge so that a reflection step does not matter
 const skm=R.map(r=>wrap(cr(r,'q',-1,.25)-cr(r,'p',1,.25)));
 // At the receiver alone the swing fixes only vpp/(1+g): a lower load with a stronger chip gives the same record. Every load the datasheet swing allows stays possible.
 const kv=b.b.vpp/(1+b.g),gA=Math.max(0,Math.min(b.g,F[0]*.97/kv-1)),gB=Math.max(b.g,F[2]*1.03/kv-1),amb=!pin&&gB>1.25*gA+.05?{g:[gA,gB],R:[100/gB,gA>.02?100/gA:Infinity],v:[kv*(1+gA),kv*(1+gB)]}:null,alt=amb?[gA,gB].map(g=>({...b,g,b:{...b.b,g,vpp:kv*(1+g)}})):[];
 // error of the skew and distance: re-fit with the value moved, on both sides
 const sd=j=>{const f=res(b.g),h=st[j]*1.5,go=d=>{const v=b.x[j]+d;if(v<lo[j]||v>hi[j])return Infinity;const l=lo.slice(),u=hi.slice(),x=b.x.slice();l[j]=u[j]=x[j]=v;return lm(f,x,st.map((q,i)=>i===j?1e-9:q),l,u,5).S},base=f(b.x).reduce((a,v)=>a+v*v,0),c=Math.min(go(h),go(-h))-base;return c>.02?h/Math.sqrt(c):Infinity};
 return{ok:b.rms<.07,T,R,sets,best:b,prof:prof.map(p=>[p.g,p.S-S0]),gr,err:{skew:sd(5)*1e-12,td:sd(6)*1e-12,vpp:sd(0)*b.b.vpp},F,o,skm,amb,next:next(sets.length>1?sets:[...sets,...alt],R,o,sets.length<2)}}
// Which measurement separates the boards that are still possible: simulate each one on all of them
function next(sets,R,o,cont){if(sets.length<2)return null;const td=o.mm?o.mm*PSMM:.5e-9,pin=R.some(r=>r.pt==='pin'),rx=R.some(r=>r.pt!=='pin'),L=[];
 const run=(f)=>{const w=sets.map(f);let m=1/0;for(let i=1;i<w.length;i++){let s=1/0;for(let u=0;u<64;u++){let e=0;for(let j=0;j<NG;j+=4)e+=((w[0].p[j]-w[0].q[j])-(at(w[i].p,j/NG-u/64)-at(w[i].q,j/NG-u/64)))**2;s=Math.min(s,Math.sqrt(e/(NG/4)))}m=Math.min(m,s)}return{w,d:m/(o.F?.[1]||.8)}},bw=s=>s.at[0].bw;
 if(!pin)L.push({k:'pin',t:'在芯片输出脚旁再测一次波形',why:'端接不对会在芯片脚留下反射台阶；芯片幅度低则没有台阶。',...run(s=>wave({...s.b,td},{tau:td,bw:bw(s)}))});
 if(!rx)L.push({k:'rx',t:'在接收端引脚旁再测一次波形',why:'接收端能直接看到到达的幅度。',...run(s=>wave({...s.b,td},{tau:0,bw:bw(s)}))});
 /* removing "one" resistor is only defined when the loads are standard ones */if(!cont)L.push({k:'pull',t:'确认板上真有端接电阻时，临时拆掉它，在接收端重测幅度',why:'如果原来有两组端接，拆掉一组后幅度应回到典型值；如果只有一组，幅度会升到约两倍。',...run(s=>wave({...s.b,g:Math.max(0,s.g-1),td},{tau:0,bw:bw(s)}))});
 L.push({k:'ohm',t:'断电，拆下或断开芯片一侧，用万用表量两根时钟线之间的电阻',why:cont?'直接读出总阻值。':'两组端接约 50 Ω,一组约 100 Ω。接收端内部端接可能要上电才接通，这时量不到。',w:null,d:Math.min(...sets.slice(1).map(s=>Math.abs(s.g-sets[0].g)))*.08});
 return L.sort((a,b)=>b.d-a.d)}
// Figures of one waveform, read the same way for measured, rebuilt and changed boards
function read(w,T){const n=w.p.length,d=Array.from(w.p,(v,i)=>v-w.q[i]),h=pct(d,.85),l=pct(d,.15),A=h-l;let i=0;while(i<n&&!(d[i]<0&&d[(i+1)%n]>=0&&d[(i+Math.round(n/8))%n]>.3*h))i++;const c=(z,s)=>{for(let k=0;k<n/2;k++){const a=d[((i+s*k)%n+n)%n],b=d[((i+s*(k+1))%n+n)%n];if((a-z)*(b-z)<=0&&a!==b)return s*(k+(z-a)/(b-a))}return NaN};const lo=c(l+.2*A,-1),up=c(l+.8*A,1);return{pp:A,rise:(up-lo)*T/n,peak:Math.max(...d)-Math.min(...d)}}
// Change the rebuilt board
const change=(s,c)=>({...s.b,g:c.g??s.g,skew:c.skew??s.b.skew,cl:c.cl??s.b.cl,vpp:c.vpp??s.b.vpp});
return{solve,wave,fold,read,change,NAME,RS,PSMM,at}})();
if(typeof module!=='undefined')module.exports=TWIN;
