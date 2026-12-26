"""Wrap the browser build of ngspice so the page can start it as a worker, also when opened from disk (file://)."""
import json,pathlib
d=pathlib.Path(__file__).parent; src=(d/'eecircuit-engine.umd.js').read_text()
pre='''/* the UMD build resolves its embedded data: URL against an undefined base */
{const U=self.URL;self.URL=class extends U{constructor(u,b){String(u).startsWith('data:')||b===undefined?super(u):super(u,b)}}}
self.addEventListener('unhandledrejection',e=>self.postMessage({fatal:String(e.reason&&e.reason.message||e.reason)}));
'''
glue='''
;(()=>{const S=(self['EEcircuit-engine']||{}).Simulation;let s=null,q=Promise.resolve();
self.onmessage=e=>{const{id,net}=e.data;q=q.then(async()=>{try{if(!s){s=new S();await s.start()}if(!net){self.postMessage({id,ready:1,info:s.getInitInfo()});return}
s.setNetList(net);const r=await s.runSim(),er=s.getError(),o={};for(const v of r.data)o[v.name.toLowerCase()]=Float64Array.from(v.values,Number);
if(!o.time||o.time.length<10)throw Error((er||[]).join(' ').slice(0,300)||'no data');self.postMessage({id,o})}catch(x){self.postMessage({id,error:String(x&&x.message||x)})}})}})();
'''
(d/'ngspice-engine.js').write_text('/* ngspice (BSD-3-Clause) built for browsers by eecircuit-engine 1.9.0 (MIT), see eecircuit-engine.LICENSE */\nself.NGSPICE_SRC='+json.dumps(pre+src+glue,ensure_ascii=True).replace('</','<\\/')+';\n')
