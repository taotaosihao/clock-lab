// Differential clock link: netlist, input checks, waveform analysis. No DOM, no engine: used by the page, the tests and spice/run.js.
// SI units throughout. Source: ideal ramps behind Rs per leg. Lines: lossless, uncoupled. Everything except swing, rise time, Z0 and 0.1 uF is an assumption.
const CKT=(()=>{
const BASE={f:156.25e6,vpp:.8,tr:50e-12,rs:50,z0:50,tdp:1e-9,tdn:1e-9,cc:1e-7,cl:0,term:'T1',rl:100};
const PRESET={
 c50:{n:'C · 端接 50 Ω',p:{cc:null,term:'T1',rl:50},probe:'tx'},c100:{n:'C · 端接 100 Ω(匹配)',p:{cc:null,term:'T1',rl:100},probe:'tx'},c150:{n:'C · 端接 150 Ω',p:{cc:null,term:'T1',rl:150},probe:'tx'},
 d10:{n:'D · 偏斜 10 ps',p:{cc:null,term:'T2',rl:50,tdn:1.01e-9}},d50:{n:'D · 偏斜 50 ps',p:{cc:null,term:'T2',rl:50,tdn:1.05e-9}},d100:{n:'D · 偏斜 100 ps',p:{cc:null,term:'T2',rl:50,tdn:1.1e-9}},d50t1:{n:'D · 偏斜 50 ps,差分端接',p:{cc:null,term:'T1',rl:100,tdn:1.05e-9}},
 e100p:{n:'E · 电容 100 pF',p:{cc:1e-10}},e1n:{n:'E · 电容 1 nF',p:{cc:1e-9}},e10n:{n:'E · 电容 10 nF',p:{cc:1e-8}},e100n:{n:'E · 电容 0.1 µF(手册图 9)',p:{cc:1e-7}}};
const LIM={f:[1e7,1e9,'载波频率','10–1000 MHz'],vpp:[.05,3,'差分摆幅','0.05–3 Vpp'],tr:[5e-12,2e-9,'上升时间','5–2000 ps'],rs:[1,500,'源阻抗','1–500 Ω'],z0:[20,150,'特性阻抗','20–150 Ω'],tdp:[2e-11,1e-8,'正路延迟','0.02–10 ns'],tdn:[2e-11,1e-8,'负路延迟','0.02–10 ns'],cc:[1e-11,1e-5,'耦合电容','10 pF–10 µF'],cl:[0,2e-11,'负载电容','0–20 pF'],rl:[1,1e5,'端接电阻','1 Ω–100 kΩ']};
const ramp=p=>p.tr/.6,skew=p=>p.tdn-p.tdp;
// source swing that gives vpp into a matched line; independent of the load, so a mismatch shows up in the waveform
const open=p=>p.vpp/2*(p.rs+p.z0)/p.z0;
function check(p){const e=[],w=[];for(const[k,[a,b,n,t]]of Object.entries(LIM)){if(k==='cc'&&p.cc===null)continue;if(!(p[k]>=a*(1-1e-9)&&p[k]<=b*(1+1e-9)))e.push(`${n}须在 ${t} 之间。`)}if(!['T1','T2'].includes(p.term))e.push('端接方式只能是 T1 或 T2。');
 if(!e.length){const T=1/p.f;if(ramp(p)>.45*T)e.push('上升时间过长:0%–100% 边沿须小于周期的 45%。');const q=plan(p);if(q.steps>3e6)e.push('这组参数需要的计算量过大。请提高频率、缩短延迟或减小耦合电容。');
  const rm=p.term==='T1'?2*p.z0:p.z0;if(Math.abs(p.rl/rm-1)>.02)w.push(`端接偏离匹配值 ${+rm.toPrecision(4)} Ω,会产生反射。`);if(Math.abs(p.rs/p.z0-1)>.02)w.push('源阻抗与传输线不匹配,反射会在两端之间来回。');if(p.term==='T1'&&skew(p))w.push('T1 对共模没有端接,单端测得的偏斜会偏大。测量偏斜请改用 T2。')}
 return{e,w}}
// How long to run: line echoes and the coupling network must have settled before the recorded periods
function plan(p){const T=1/p.f,g=(r,z)=>Math.abs((r-z)/(r+z)),gs=g(p.rs,p.z0),gd=p.term==='T1'?g(p.rl/2,p.z0):g(p.rl,p.z0),gc=p.term==='T1'?(skew(p)?1:0):gd,rho=gs*Math.max(gd,gc),td=Math.max(p.tdp,p.tdn);
 let t=2*td+(rho>1e-5?2*td*Math.log(1e-4)/Math.log(Math.min(rho,.9999)):0)+10*p.cl*p.z0;
 // coupling: the source starts in mid half-cycle, where the steady-state capacitor voltage is nearly zero; only the remainder has to decay
 if(p.cc){const tau=tauOf(p),x=T/2/tau,r=1-1/Math.cosh(Math.min(50,x/2));if(r>1e-4)t+=tau*Math.log(r/1e-4)}
 const n=Math.max(2,Math.ceil(t/T)),rec=2,dt=Math.min(ramp(p)/40,T/400);return{T,start:n*T,stop:(n+rec)*T,dt,steps:(n+rec)*T/dt}}
const tauOf=p=>p.cc*(p.rs+(p.term==='T1'?p.rl/2:p.rl));
const s=x=>+x.toPrecision(9)+'';
// Lines use the lossless LTRA model. The plain T element adds breakpoints without end next to a capacitor; REL and ABS switch that off, the fixed step resolves the edges.
function netlist(p){const q=plan(p),a=open(p)/2,r=ramp(p),T=q.T,w=T/2-r,td=T/4-r/2,src=(n,k)=>`V${n}a s${n} x${n} PULSE(0 ${s(2*a*k)} ${s(td)} ${s(r)} ${s(r)} ${s(w)} ${s(T)})\nV${n}b x${n} 0 PULSE(0 ${s(-a*k)} 0 ${s(r/4)} ${s(r/4)} 1 2)\n`;
 const line=(n,td)=>`.model line${n} LTRA(R=0 G=0 L=${s(p.z0*td)} C=${s(td/p.z0)} LEN=1 REL=1e3 ABS=1e12)\n`,cc=p.cc!==null,rx=cc?['rp','rn']:['lp','ln'];return`* 差分时钟链路 ${s(p.f/1e6)} MHz ${p.term}\n`.replace(/[^\x00-\x7f]+/g,'link')+src('p',1)+src('n',-1)+
 `Rsp sp tp ${s(p.rs)}\nRsn sn tn ${s(p.rs)}\nOp tp 0 lp 0 linep\nOn tn 0 ln 0 linen\n`+line('p',p.tdp)+line('n',p.tdn)+
 (cc?`Cp lp rp ${s(p.cc)}\nCn ln rn ${s(p.cc)}\n`:'')+(p.term==='T1'?`Rt ${rx[0]} ${rx[1]} ${s(p.rl)}\n`+(cc?`* bias path for the floating receiver side, assumed\nRbp rp 0 1e6\nRbn rn 0 1e6\n`:''):`Rtp ${rx[0]} 0 ${s(p.rl)}\nRtn ${rx[1]} 0 ${s(p.rl)}\n`)+
 (p.cl?`Clp ${rx[0]} 0 ${s(p.cl)}\nCln ${rx[1]} 0 ${s(p.cl)}\n`:'')+`.options reltol=1e-5 abstol=1e-12 vntol=1e-7\n.tran ${s(q.dt)} ${s(q.stop)} ${s(q.start)} ${s(q.dt)}\n.end\n`}
const nodes=p=>p.cc!==null?{txp:'tp',txn:'tn',rxp:'rp',rxn:'rn'}:{txp:'tp',txn:'tn',rxp:'lp',rxn:'ln'};
// first crossing of level v in direction d after t0
function cross(t,y,v,d,t0){for(let i=1;i<t.length;i++)if(t[i]>=t0&&(y[i-1]-v)*d<0&&(y[i]-v)*d>=0)return t[i-1]+(v-y[i-1])/(y[i]-y[i-1])*(t[i]-t[i-1]);return NaN}
const at=(t,y,x)=>{let a=0,b=t.length-1;if(x<=t[0])return y[0];if(x>=t[b])return y[b];while(b-a>1){const m=a+b>>1;t[m]<=x?a=m:b=m}return y[a]+(y[b]-y[a])*(x-t[a])/(t[b]-t[a])};
const range=y=>{let a=1/0,b=-1/0;for(const v of y){if(v<a)a=v;if(v>b)b=v}return[a,b]};
// raw = {t,txp,txn,rxp,rxn}, seconds and volts
function analyse(p,raw){const q=plan(p),T=q.T,r=ramp(p),t=raw.t,d=raw.rxp.map((v,i)=>v-raw.rxn[i]),dx=raw.txp.map((v,i)=>v-raw.txn[i]),cm=raw.rxp.map((v,i)=>(v+raw.rxn[i])/2),[lo,hi]=range(d),sk=skew(p);
 // mid of a positive source edge inside the record, leaving room for the arrival
 const e0=q.start+T/4,ar=e0+Math.min(p.tdp,p.tdn),w0=q.start+(((ar-q.start)-T/4)%T+T)%T;
 const P=cross(t,raw.rxp,0,1,w0),N=cross(t,raw.rxn,0,-1,w0),o={swing:hi-lo,high:hi,low:lo,skewSet:sk,skew:Math.abs(N-P)<T/2?N-P:NaN,cm:Math.max(...range(cm).map(Math.abs)),tau:p.cc?tauOf(p):null,settle:p.cc?tauOf(p)*Math.log(100):null};
 const zero=cross(t,d,0,1,w0);
 // When the skew exceeds the edge the differential signal rests at zero. Its ends are where the two neighbouring edges, extended as straight lines, meet zero.
 // From half a period on, an edge can no longer be paired with one edge of the other leg.
 const base=w0+T/4;o.paired=Math.abs(sk)<T/2-r;o.cross=[zero-base];if(!o.paired){o.cross=[NaN];o.skew=NaN}else if(Math.abs(sk)>r*1.0001){const a5=cross(t,d,.5*lo,1,w0),a2=cross(t,d,.2*lo,1,a5),b2=cross(t,d,.2*hi,1,a2),b5=cross(t,d,.5*hi,1,b2),s=a2+(a2-a5)*2/3,e=b2-(b5-b2)*2/3;if(e>s&&Math.abs(at(t,d,(s+e)/2))<.02*hi)o.cross=[s-base,e-base]}
 const lv=(hi-lo),t20=cross(t,d,lo+.2*lv,1,w0),t80=cross(t,d,lo+.8*lv,1,t20);o.rise=t80-t20;
 // droop: from the end of the edge to just before the next one
 const a=zero+.8*r+Math.abs(sk)+20*p.cl*p.z0,b=zero+T/2-.8*r-Math.abs(sk),va=at(t,d,a),vb=at(t,d,b);o.droop=p.cc?NaN:null;if(b>a&&p.cc&&va>0&&vb>0){const k=-Math.log(vb/va)/(b-a);o.droop=1-Math.exp(-k*T/2)}
 // reflected step seen at the sender, when the round trip fits between two edges
 const rt=2*Math.min(p.tdp,p.tdn);if(!sk&&rt>1.2*r&&rt+1.2*r<T/2){const z=q.start+T/4;const k=(at(t,dx,z+rt+.6*r)-at(t,dx,z+rt-.6*r));o.echo=k}else o.echo=null;return o}
// CSV from KiCad or this page. Time in the first column; names decide the rest.
function parseWave(txt){
 const L=txt.replace(/^\ufeff/,'').split(/\r?\n/).map(l=>l.trim()).filter(l=>l&&l[0]!=='#');
 if(L.length<11)throw Error('第一列须为时间，且至少有 10 行数据。');
 const sep=L[0].includes(';')?';':L[0].includes('\t')?'\t':',',cut=l=>l.split(sep).map(c=>c.trim().replace(/^"|"$/g,'').trim());
 const H=cut(L[0]).map(h=>h.toLowerCase()),scale=H.map(()=>1);
 const time=H[0].match(/^(?:time|时间)(?:[ _(\[]+([a-zµμ]+)[)\]]?)?$/);
 const units={s:1,sec:1,ms:1e-3,us:1e-6,'µs':1e-6,'μs':1e-6,ns:1e-9,ps:1e-12};
 if(!time||!Object.hasOwn(units,time[1]||'s'))throw Error('第一列须为时间，请标明 s、ms、µs、ns 或 ps。');
 scale[0]=units[time[1]||'s'];
 for(let i=1;i<H.length;i++)H[i]=H[i].replace(/[ _(\[]+(mv|v)[)\]]?$/,(m,u)=>{scale[i]=u==='mv'?1e-3:1;return ''});
 const R=L.slice(1).map(cut).map(row=>row.map((c,i)=>c?Number(sep===','?c:c.replace(',','.'))*scale[i]:NaN));
 const find=(...k)=>H.findIndex((h,i)=>i&&k.some(x=>h.replace(/[^a-z0-9_]/g,'').replace(/^v/,'')===x));
 const col=i=>R.map(r=>r[i]),out={t:col(0)},a=find('rxp','rp','lp'),b=find('rxn','rn','ln');if(a>0&&b>0){out.rxp=col(a);out.rxn=col(b);out.d=out.rxp.map((v,i)=>v-out.rxn[i]);const c=find('txp','tp'),e=find('txn','tn');if(c>0&&e>0){out.txp=col(c);out.txn=col(e)}}
 else if(H.filter(Boolean).length===2)out.d=col(1);else throw Error('没有找到接收端两路波形。列名应为 V(/rxp) 和 V(/rxn),或只导出一列差分电压。');
 for(const k of Object.keys(out))if(out[k].some(v=>!isFinite(v)))throw Error('波形中有无法识别的数值。');for(let i=1;i<out.t.length;i++)if(out.t[i]<=out.t[i-1])throw Error('时间列须逐行递增。');return out}
// Largest difference between two differential waveforms after aligning a rising zero crossing, relative to the swing of b
function compare(ta,da,tb,db,T){const x=cross(ta,da,0,1,ta[0]+.1*T),y=cross(tb,db,0,1,tb[0]+.1*T),[l,h]=range(db);if(!isFinite(x)||!isFinite(y))return{aligned:false,shift:NaN,max:NaN,n:0};let m=0,n=0;const S=ta.map(v=>v-x+y);for(let i=0;i<S.length;i++){let u=S[i];if(u>tb.at(-1)||u<tb[0])u=tb[0]+((u-tb[0])%T+T)%T;if(u>tb[tb.length-1])continue;m=Math.max(m,Math.abs(da[i]-at(tb,db,u)));n++}return{aligned:n>0,shift:y-x,max:m/(h-l),n}}
return{BASE,PRESET,LIM,check,plan,netlist,nodes,analyse,parseWave,compare,cross,at,tauOf,ramp,open}})();
if(typeof module!=='undefined')module.exports=CKT;
