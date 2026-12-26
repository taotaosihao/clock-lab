const m=require('./src/model.js'),D=require('./research/data.json'),A=require('assert');m.loadLib(D);let w=0;
for(const[k,c]of[['MS1130','A'],['MS1150','B']])for(const r of D[k])w=Math.max(w,Math.abs(m.curveJitter(m.curve(c,r.f),r.f,12e3,2e7)/r.j-1));
console.log('worst deviation from 75 printed jitters %',(w*100).toFixed(2));A(w<.01);
const near=(a,b,t)=>A(Math.abs(a/b-1)<t,a+' vs '+b);
near(m.jitter(()=>-150,100,12e3,2e7),Math.sqrt(2e-15*(2e7-12e3))/(2*Math.PI*1e8)*1e15,1e-3);
near(m.spurJitter(-110,312.5),2.28,.01);
A.equal(m.orderCode('MS1150','LVDS','A',312.5,true),'MS1150BA312M5000R');A.equal(m.orderCode('MS1190','LVPECL','B',625,true),'MS1190DB625M0000R');
near(m.bufJ(312.5,0),16,1e-9);near(m.bufJ(2000,1),12,1e-9);A.equal(m.curve('B',100),null);
const f=m.fmcw({f0:36,f1:40,T:100,R:20});near(f.res,.03747,.001);near(f.beat,5.337e6,.001);
const J=(bw,l,fl)=>m.jitter(m.jaModel('B',156.25,312.5,bw,l,fl).out,312.5,12e3,2e7);
near(J(.01,-150,-170),23.904,.02);A(J(4000,-60,-110)>J(100,-60,-110));console.log('JA 100Hz dirty ref',J(100,-90,-135),'4kHz',J(4000,-90,-135));
const s=m.beatSpectrum({f0:36,f1:40,T:100,R:20,dR:.12,span:[19.8,20.4]});const pk=s.filter((p,i)=>i&&i<s.length-1&&p[1]>s[i-1][1]&&p[1]>s[i+1][1]&&p[1]>-6).map(p=>p[0]);console.log('peaks',pk);A.equal(pk.length,2);
console.log('Tj',m.thermal(m.PARTS.MS1190,'LVPECL',105),m.thermal(m.PARTS.MS1150,'LVPECL',85).tj);console.log('OK');
// --- hardware additions
for(const k of['MS4000','MS4022'])for(const r of D[k]){const j=m.curveJitter(m.curve(k,r.f),r.f,12e3,2e7);near(j,r.j,.01)}
near(m.curveJitter(m.curve('MS4022',11000),11000,12e3,2e7),22.02,.01);
for(const[c,f]of[['B',625],['A',156.25]]){const e=m.edges(m.curve(c,f).L,f,3);console.log('time domain',f,'TIE',(e.TIE.rms*1e15).toFixed(1),'theory',(e.calc[0]*1e15).toFixed(1),'period',(e.PER.rms*1e15).toFixed(2),(e.calc[1]*1e15).toFixed(2),'c2c',(e.C2C.rms*1e15).toFixed(2),(e.calc[2]*1e15).toFixed(2));near(e.PER.rms,e.calc[1],.02);near(e.C2C.rms,e.calc[2],.02)}
{const L=m.curve('B',625).L,js=[];for(let s=1;s<=40;s++){const q=m.acquire(L,0,8,100,m.rng(s));js.push(m.jitter(l=>m.sample(q,l),625,12e3,2e7))};const a=js.reduce((x,y)=>x+y)/40;console.log('virtual analyser mean',a.toFixed(2),'min',Math.min(...js).toFixed(2),'max',Math.max(...js).toFixed(2));near(a,20.351,.03)}
{let hi=0,mx=0;for(let s=1;s<=3000;s++){const u=m.unit('MS1150',s);for(const T of[-40,25,85,105]){hi=Math.max(hi,Math.abs(m.ppmAt(u,T,10)));mx=Math.max(mx,m.noiseShift(u,T))}}console.log('3000 units: worst ppm',hi.toFixed(1),'worst noise shift dB',mx.toFixed(2));A(hi<=20&&mx<=3.53)}
near(m.spurLevel(m.PARTS.MS1135,50,312.5,1e4),-133,1e-6);
const q=m.startup({ramp:1,oe:0});A(q.valid>10&&q.valid<11);console.log('HW OK');

A.equal?.(m.orderDual('MS1133','HCSL','A',156.25,312.5,true),'MS1133EA156M312R');A.equal?.(m.orderDual('MS1193','LVPECL','B',312.5,625,true),'MS1193DB312M625R');A(m.orderDual('MS1133','HCSL','A',1250,625,true)===null);A(m.orderDual('MS1153','LVDS','A',1250,625,true)==='MS1153BAC50M625R');console.log('dual OK');
