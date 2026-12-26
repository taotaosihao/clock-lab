"""Generate the KiCad 10 template of the differential link. Run inside the KiCad image: python3 make_template.py <out dir>"""
import re,sys,uuid,json,pathlib
out=pathlib.Path(sys.argv[1]); NAME='clock-link'; LIB='/usr/share/kicad/symbols/%s.kicad_sym'
NS=uuid.UUID('6f1f2c7e-3a53-4d55-9b0e-2f6d3c2b7a11'); n=[0]
def uid(): n[0]+=1; return str(uuid.uuid5(NS,str(n[0])))
ROOT=uid()
def sym(lib,name):
    s=open(LIB%lib).read(); i=s.index('\n\t(symbol "%s"\n'%name)+1; d=0; j=i; q=False
    while True:
        c=s[j]
        if c=='"' and s[j-1]!='\\': q=not q
        if not q: d+=(c=='(')-(c==')')
        j+=1
        if d==0 and c==')': break
    return s[i:j].strip().replace('(symbol "%s"'%name,'(symbol "%s:%s"'%(lib,name),1)
E='(effects (font (size 1.27 1.27))%s)'
items=[]; refs=[]
def prop(k,v,x,y,hide=False,just='',rot=0): return '(property "%s" "%s" (at %.2f %.2f %d) %s%s)'%(k,v.replace('"','\\"'),x,y,rot,'(hide yes) ' if hide else '',E%(' (justify %s)'%just if just else ''))
def place(lib,name,ref,val,x,y,rot=0,pins=2,extra=(),rp=None,vp=None):
    rp=rp or (x+3,y-1.5); vp=vp or (x+3,y+1.5); u=uid(); power=ref.startswith('#'); pr=rot if name in('R','C') else 0
    ps=[prop('Reference',ref,*rp,hide=power,just='left' if not rot else '',rot=pr),prop('Value',val,*vp,hide=power or name in('VPULSE','TLINE'),just='left' if not rot else '',rot=pr),prop('Footprint','',x,y,True),prop('Datasheet','',x,y,True),prop('Description','',x,y,True)]
    ps+=[prop(k,v,*(a or (x,y)),hide=a is None,just='left') for k,v,a in extra]
    items.append('(symbol (lib_id "%s:%s") (at %.2f %.2f %d) (unit 1) (exclude_from_sim no) (in_bom yes) (on_board yes) (dnp no) (uuid "%s")\n  %s\n  %s\n  (instances (project "%s" (path "/%s" (reference "%s") (unit 1)))))'%(lib,name,x,y,rot,u,'\n  '.join(ps),' '.join('(pin "%d" (uuid "%s"))'%(k+1,uid()) for k in range(pins)),NAME,ROOT,ref))
def wire(*p):
    for a,b in zip(p,p[1:]): items.append('(wire (pts (xy %.2f %.2f) (xy %.2f %.2f)) (stroke (width 0) (type default)) (uuid "%s"))'%(*a,*b,uid()))
def junction(x,y): items.append('(junction (at %.2f %.2f) (diameter 0) (color 0 0 0 0) (uuid "%s"))'%(x,y,uid()))
def label(t,x,y): items.append('(label "%s" (at %.2f %.2f 0) %s (uuid "%s"))'%(t,x,y,E%' (justify left bottom)',uid()))
def text(t,x,y,sim=True,size=1.27): items.append('(text "%s" (exclude_from_sim %s) (at %.2f %.2f 0) (effects (font (size %s %s)) (justify left top)) (uuid "%s"))'%(t.replace('\n','\\n'),'no' if sim else 'yes',x,y,size,size,uid()))
g=[0]
def gnd(x,y): g[0]+=1; place('power','GND','#PWR%02d'%g[0],'GND',x,y,pins=1)
M=1.27; X=lambda k:k*M
def row(leg,y,sgn):
    k=1 if leg=='p' else 2; vs=dict(p='y1=-0.4 y2=0.4',n='y1=0.4 y2=-0.4')[leg]
    vx,vy=X(30),y+X(10); place('Simulation_SPICE','VPULSE','V%d'%k,'VPULSE',vx,vy,extra=[('Sim.Pins','1=+ 2=-',None),('Sim.Type','PULSE',None),('Sim.Device','V',None),('Sim.Params',vs+' td=1.5583333n tr=83.333333p tf=83.333333p tw=3.1166667n per=6.4n',None)],rp=(vx+4,vy-1.5)); gnd(vx,vy+X(4))
    wire((vx,vy-X(4)),(vx,y),(X(37),y)); place('Device','R','R%d'%k,'50',X(40),y,90,rp=(X(40),y-3),vp=(X(40),y+3)); wire((X(43),y),(X(56),y)); label('tx'+leg,X(47),y)
    tx=X(62); place('Simulation_SPICE','TLINE','T%d'%k,'TLINE',tx,y,pins=4,extra=[('Sim.Device','SPICE',None),('Sim.Params','type="O" model="line%s" lib=""'%leg,None),('Sim.Pins','1=1 2=2 3=3 4=4',None)],rp=(tx-1.5,y-4)); gnd(tx-X(4),y+X(2)); gnd(tx+X(4),y+X(2))
    wire((tx+X(6),y),(X(79),y)); label('line_'+leg,X(70),y); place('Device','C','C%d'%k,'100n',X(82),y,90,rp=(X(82),y-4),vp=(X(82),y+4)); wire((X(85),y),(X(104),y),(X(114),y)); label('rx'+leg,X(89),y); junction(X(104),y)
    place('Device','R','R%d'%(k+3),'1Meg',X(114),y+X(6)); wire((X(114),y),(X(114),y+X(3))); gnd(X(114),y+X(9))
place('power','PWR_FLAG','#FLG01','PWR_FLAG',X(30),X(62),pins=1)
YP,YN=X(48),X(80); row('p',YP,1); row('n',YN,-1); ym=X(64); place('Device','R','R3','100',X(104),ym); wire((X(104),YP),(X(104),ym-X(3))); wire((X(104),ym+X(3)),(X(104),YN))
text('.tran 2.0833333p 44.8n 32n 2.0833333p uic\n.options reltol=1e-5 abstol=1e-12 vntol=1e-7',X(24),X(104))
text('.model linep LTRA(R=0 G=0 L=50n C=20p LEN=1 REL=1e3 ABS=1e12)\n.model linen LTRA(R=0 G=0 L=50n C=20p LEN=1 REL=1e3 ABS=1e12)',X(24),X(110))
text('差分时钟链路模板。参数与网页“差分电路”的基准值一致，时钟源为行为模型。\n传输线：L = Z0 × 延迟，C = 延迟 / Z0。要增加 50 ps 偏斜，把 linen 改为 L=52.5n C=21p。\n单端端接 T2：删除 R3，在 rxp 和 rxn 各接一个 50 Ω 到地。\n.tran 行须保留 uic，否则耦合电容从错误的直流状态开始。小电容（≤ 10 nF）须延长仿真时间。\n导出：仿真窗口显示 V(/rxp) 和 V(/rxn)，再选“文件 > 导出当前图为 CSV”，在网页中导入对比。',X(24),X(20),False,1.8)
libs='\n'.join(sym(*q) for q in(('Simulation_SPICE','VPULSE'),('Simulation_SPICE','TLINE'),('Device','R'),('Device','C'),('power','GND'),('power','PWR_FLAG')))
out.mkdir(exist_ok=True); (out/(NAME+'.kicad_sch')).write_text('(kicad_sch (version 20250114) (generator "eeschema") (generator_version "9.0") (uuid "%s") (paper "A4")\n(title_block (title "Differential clock link") (rev "1"))\n(lib_symbols\n%s\n)\n%s\n(sheet_instances (path "/" (page "1")))\n(embedded_fonts no)\n)\n'%(ROOT,libs,'\n'.join(items)))
(out/(NAME+'.kicad_pro')).write_text(json.dumps({"meta":{"filename":NAME+".kicad_pro","version":3},"schematic":{"legacy_lib_dir":"","legacy_lib_list":[]},"sheets":[[ROOT,"Root"]],"text_variables":{}},indent=2)+'\n')
