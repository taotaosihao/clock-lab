const P=require('./src/studio-core.js'),A=require('assert');const near=(n,a,b,t=5e-4)=>{const ok=Math.abs(a/b-1)<=t;console.log(ok?'ok  ':'FAIL',n,a.toExponential(4),'expected',b);if(!ok)process.exitCode=1};
const D={fc:1e8,pn:[[10,-87],[100,-130],[1000,-140],[1e6,-140]],spurs:[[16666,-85],[33333,-77]],filter:{sys:'emb',ext:3,edges:'rise',H:[{type:'lp2',p:{zeta:1,fn:2e7}},{type:'lp1',p:{fc:4e6}}]}};
const r=P.analyse(D);console.log('-- SiTime manual Fig 4.1');near('unf jitter',r.un.jitter,2.853e-13);near('unf rad',r.un.rad,1.792e-4);near('unf deg',r.un.deg,1.027e-2);near('unf EVM dB',r.un.evmDb,-74.932);near('unf resid FM',r.un.fm,81.65);near('spur RSS',r.un.spurRss,3.422e-13);near('spur lin',r.un.spurLin,1.257e-12);near('max spur pp',r.un.maxSpur[2],8.992e-13);
near('filt jitter',r.fi.jitter,2.941e-12,1e-3);near('filt rad',r.fi.rad,1.848e-3,1e-3);near('filt deg',r.fi.deg,.1059,1e-3);near('filt EVM dB',r.fi.evmDb,-54.667,1e-3);
console.log('-- PLL constants');for(const[bw,z,w]of[[5e6,1.16,11459670],[16e6,1.16,36670944],[8e6,.54,27039420],[1e7,.73,30087861],[1.8e6,.73,5415815],[5e5,14,.112e6],[1e6,.73,3.0e6],[22e6,14,.785e6*2*Math.PI]])near(`wn bw=${bw} z=${z}`,2*Math.PI*P.fnFromBw(bw,z),w,.006);
for(const[pk,z]of[[1,1.16],[2,.73],[3,.54],[.01,14]])near('zeta@'+pk+'dB',P.zetaFromPeak(pk),z,.05);
near('pp 1e-12',P.ppFactor(1e-12),14.069);near('pp 1e-6',P.ppFactor(1e-6),9.507);
module.exports={P,near};
