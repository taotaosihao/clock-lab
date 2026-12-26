// Executor interface of 时钟芯片线上仿真系统.md section 8. Executors return raw data only; metrics come from the shared analysis code.
// Every method is async. state: preparing, running, analysing, done, failed, aborted.
const BACKENDS=(()=>{
const FORMAT='clock-lab-scenario',LIST={S01:'相位噪声与 RMS 抖动',S02:'改变积分区间',S03:'切换载波频率',S04:'PCIe 参考时钟抖动',S05:'电源纹波引起的杂散',S06:'供电电压与温度扫描',S07:'上电与输出使能时序',S08:'输出摆幅与上升时间',S09:'端接不匹配',S10:'两路延迟偏斜',S11:'耦合电容变化'};
const num=v=>typeof v==='number'&&isFinite(v);
function shape(s){const e=[];if(!s||s.format!==FORMAT||s.version!==1)return['不是本系统的场景文件。'];if(!LIST[s.scenario])e.push('场景编号无效。');if(!['simulation','laboratory'].includes(s.backend))e.push('执行方式无效。');if(!s.dut||typeof s.dut.model!=='string'||!num(s.dut.carrier_hz))e.push('缺少器件型号或载波频率。');const k=kind(s);if(k)e.push(...extra(s,k));return e}
// Section 8.2: a field or value the executor does not support is refused, never dropped or rounded
const FIELDS={phase:{'':['format','version','scenario','backend','dut','conditions','measurement','analysis'],dut:['model','carrier_hz','output','unit'],conditions:['vdd_v','temperature_c'],measurement:['averages','correlations','shot'],analysis:['integration_hz','metrics','spurs','pcie_gen']},
 link:{'':['format','version','scenario','backend','dut','conditions','circuit','analysis'],dut:['model','carrier_hz','output','unit'],conditions:['vdd_v','temperature_c'],analysis:['metrics']}};
// metric name: unit and where the shared analysis code puts it
const METRICS={phase:{rms_jitter:['fs',m=>m.j]},link:{swing:['V',m=>m.swing],rise:['s',m=>m.rise],skew:['s',m=>m.skew],common_mode_peak:['V',m=>m.cm],droop:['1',m=>m.droop],zero_crossing:['s',m=>m.cross],echo:['V',m=>m.echo]}};
function extra(s,k){const e=[];for(const[g,ok]of Object.entries(FIELDS[k])){const o=g?s[g]:s;if(o===undefined)continue;if(!o||typeof o!=='object'||Array.isArray(o)){e.push(`${g} 的格式不正确。`);continue}for(const q of Object.keys(o))if(!ok.includes(q))e.push(`不支持的字段 ${g?g+'.':''}${q}。`)}
 const m=(s.analysis||{}).metrics;if(m!==undefined){if(!Array.isArray(m)||!m.length)e.push('analysis.metrics 须为指标名称的列表。');else for(const q of m)if(!Object.hasOwn(METRICS[k],q))e.push(`不支持的指标 ${q}。可用:${Object.keys(METRICS[k]).join('、')}。`)}return e}
const summary=(s,r)=>{const k=kind(s),t=METRICS[k];return Object.fromEntries(((s.analysis||{}).metrics||Object.keys(t)).map(q=>[q,{value:t[q][1](r.metrics),unit:t[q][0]}]))};
// parts: {phase:{validate,run}, link:{validate,run}} supplied by the page
const kind=s=>['S09','S10','S11'].includes(s.scenario)?'link':['S01','S02','S03','S04'].includes(s.scenario)?'phase':null;
function simulation(parts){let job=null;return{id:'simulation',async describe(){return{connected:true,name:'仿真',scenarios:Object.keys(LIST).filter(k=>kind({scenario:k})),parameters:Object.fromEntries(Object.entries(parts).map(([k,p])=>[k,p.describe?p.describe():{}])),metrics:Object.fromEntries(Object.entries(METRICS).map(([k,t])=>[k,Object.fromEntries(Object.entries(t).map(([q,v])=>[q,v[0]]))]))}},
 async validate(s){const e=shape(s);if(e.length)return e;const k=kind(s);return k?parts[k].validate(s):[`“${LIST[s.scenario]}”没有接入统一接口。请使用操作台里对应的页面。`]},
 async prepare(s){job={s,k:kind(s)}},async run(on=()=>{}){const j=job;if(!j)throw Error('还没有写入配置。');on('running');const raw=await parts[j.k].run(j.s);return{origin:'simulated',scenario:j.s,...raw}},
 async abort(){if(job&&parts[job.k].abort)parts[job.k].abort();job=null}}}
const OFF='真实实验室未接入。本期只预留接口。';
const laboratory=()=>{const no=async()=>{throw Error(OFF)};return{id:'laboratory',async describe(){return{connected:false,name:'真实实验室',reason:OFF,scenarios:[]}},async validate(){return[OFF]},prepare:no,run:no,abort:no}};
// One path for every executor: check, configure, acquire, analyse
async function execute(b,s,analyse,on=()=>{}){try{on('preparing');const e=await b.validate(s);if(e.length)throw Object.assign(Error(e.join(' ')),{list:e});await b.prepare(s);const r=await b.run(on);if(r.origin!==(b.id==='simulation'?'simulated':'measured'))throw Error('执行器返回的来源不正确。');on('analysing');r.metrics=analyse(r);r.summary=summary(s,r);on('done');return Object.freeze(r)}catch(x){on(x.aborted?'aborted':'failed');throw x}}
return{FORMAT,LIST,FIELDS,METRICS,shape,kind,simulation,laboratory,execute}})();
if(typeof module!=='undefined')module.exports=BACKENDS;
