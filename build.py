import base64,json,pathlib
r=pathlib.Path(__file__).parent; rd=lambda p:(r/p).read_text()
for src,out in (('src/page.html','msd-clock-lab.html'),('src/studio.html','pn-studio.html'),('src/diagnose.html','diagnose.html')):
    if not (r/src).exists(): continue
    h=rd(src); b64=lambda p,t:f'data:{t};base64,'+base64.b64encode((r/p).read_bytes()).decode()
    for k,p in (('/*CSS*/','src/ui.css'),('/*LAB*/','src/lab.css'),('/*NCSS*/','src/nav.css'),('/*NAV*/','src/nav.js'),('/*MODEL*/','src/model.js'),('/*CORE*/','src/studio-core.js'),('/*UI*/','src/ui.js'),('/*CIRCUIT*/','src/circuit.js'),('/*BACKEND*/','src/backend.js'),('/*DIAG*/','src/diag.js'),('/*TWIN*/','src/twin.js'),('/*LINK*/','src/link.js'),('/*RIGJS*/','src/rigs.js')): h=h.replace(k,rd(p),1)
    d=json.loads(rd('research/data.json')); d['MS1300']=json.loads(rd('research/ms1300/curves.json')); h=h.replace('/*DATA*/',json.dumps(d,separators=(',',':'),ensure_ascii=False),1)
    h=h.replace('/*FONT*/',b64('vendor/archivo/archivo.woff2','font/woff2'),1).replace('/*BENCHPIC*/',b64('bench/bench.webp','image/webp'),1).replace('/*LINKPIC*/',json.dumps({**json.loads(rd('bench/link.json')),'pic':{v:b64(f'bench/link-{v}.webp','image/webp') for v in(a+b+c for a in'ad' for b in'12' for c in'cn')}}) if '/*LINKPIC*/' in h else '',1).replace('/*BENCH*/',rd('bench/bench.json'),1)
    if '/*RIGS*/' in h: h=h.replace('/*RIGS*/',json.dumps({f.stem:{**json.loads(f.read_text()),'src':b64(f'bench/rig/{f.stem}.webp','image/webp')} for f in sorted((r/'bench/rig').glob('*.json'))}),1)
    if '/*DEMO*/' in h:
        K=json.loads(rd('tests/known/cases.json')); N={'C1':'抖动超标，客户怀疑芯片抗干扰差','C2':'没有输出，客户怀疑整批有问题','C3':'24 块板中一块抖动特别大','C4':'幅度只有一半','C6':'上电 18 ms 才有时钟','C7':'换了电源，抖动仍超标','C8':'幅度是手册的两倍','C9':'偶发掉链路，客户要原因报告','C10':'边沿太慢'}; D={}
        for k,t in N.items():
            x=K[k]['case']
            for q in x.get('runs',[]):
                f=q.pop('file',None)
                if f: q['csv']=rd('tests/known/'+f); q['name']=f[:-4]
            D[k]={'t':t,'x':x}
        h=h.replace('/*DEMO*/',json.dumps(D,ensure_ascii=False,separators=(',',':')).replace('</','<\\/'),1)
    (r/out).write_text(h); print(out,len(h))
