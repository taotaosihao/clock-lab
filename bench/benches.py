"""Benches of the other pages, composed from instruments, boards and cables.
blender -b -P benches.py -- <out dir> <width> <samples> [names...]   writes <name>.png and <name>.json (screen/lid corners and device boxes)"""
import bpy,sys,json,math
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as w2c
ARG=sys.argv[sys.argv.index('--')+1:]; out,W,SMP=ARG[:3]; W=int(W); SMP=int(SMP); ASP=3.0; R=math.radians
def mat(n,c,r=.5,m=0.,coat=0.,emit=None,noise=None,brushed=False):
    M=bpy.data.materials.new(n); M.use_nodes=True; N=M.node_tree.nodes; L=M.node_tree.links; b=N['Principled BSDF']; b.inputs['Base Color'].default_value=(*[(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in(int(c[i:i+2],16)/255 for i in(1,3,5))],1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=m; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.12
    if noise:
        t=N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=noise[0]; t.inputs['Detail'].default_value=4; bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=noise[1]; bp.inputs['Distance'].default_value=.01; L.new(t.outputs['Fac'],bp.inputs['Height']); L.new(bp.outputs['Normal'],b.inputs['Normal'])
        if brushed: g=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.02,1,1); L.new(g.outputs['Object'],mp.inputs['Vector']); L.new(mp.outputs['Vector'],t.inputs['Vector'])
    return M
def fin(o,m,bev=0,seg=4):
    o.data.materials.append(m)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=seg; b.limit_method='ANGLE'
    for p in o.data.polygons: p.use_smooth=True
    o.modifiers.new('n','WEIGHTED_NORMAL') if bev else None; return o
def box(x,y,z,sx,sy,sz,m,bev=.02,par=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z)); o=bpy.context.object; o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(location=False,scale=True); fin(o,m,bev); o.parent=par; return o
def cyl(x,y,z,r,h,m,rot=(0,0,0),bev=.01,v=64,par=None):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,location=(x,y,z),rotation=rot,vertices=v); o=bpy.context.object; fin(o,m,bev); o.parent=par; return o
def tube(pts,r,m,h=None):
    c=bpy.data.curves.new('c','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=8; c.resolution_u=24; s=c.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1)
    for p,q in zip(s.bezier_points,pts): p.co=q[0]; p.handle_left=Vector(q[0])-Vector(q[1]); p.handle_right=Vector(q[0])+Vector(q[1])
    o=bpy.data.objects.new('t',c); S.collection.objects.link(o); c.materials.append(m); return o
def empty(x,y,z,rx=0):
    e=bpy.data.objects.new('e',None); e.location=(x,y,z); e.rotation_euler=(rx,0,0); S.collection.objects.link(e); return e
faces={}; anchors={}
def face(n,par,x,y,z,sx,sz): # front face (-y side) of a body: top-left, top-right, bottom-left
    faces[n]=(par,[(x-sx/2,y,z+sz/2),(x+sx/2,y,z+sz/2),(x-sx/2,y,z-sz/2)])
def feet(par,sx,sy): 
    for a in(-1,1):
        for b in(-1,1): cyl(a*sx,b*sy,-.0,.13,.16,RUB,par=par)
def build_materials():
    ALU=mat('case','#dfe4e6',.42,.0,.15,noise=(160,.12)); ALU2=mat('panel','#aab4b9',.34,.85,noise=(90,.1),brushed=True); DARK=mat('glass','#070c12',.12,0,.6); RUB=mat('rubber','#23292e',.75); PCB=mat('mask','#0c3558',.5,0,.18,noise=(60,.04)); PCBE=mat('fr4','#8f8a55',.8); GOLD=mat('gold','#e0b04c',.2,1); TIN=mat('tin','#d5dadd',.25,1); LID=mat('lid','#c9ced1',.3,.95,noise=(120,.08)); CER=mat('ceramic','#2a2f33',.55); SILK=mat('silk','#eef3f5',.6); COAX=mat('coax','#1b2329',.5,0,.2); PTFE=mat('ptfe','#f3f3ee',.5); CAPM=mat('mlcc','#b38a5c',.5); RED=mat('red','#c4452f',.4,0,.3); BLK=mat('blk','#15191d',.4,0,.3); KN=mat('knob','#30383e',.38,0,.3); BTN=mat('btn','#c3ccd1',.5); TRK=mat('trace','#1c5680',.45,0,.2); YEL=mat('yel','#e8b52a',.45,0,.2); BLU=mat('blu','#2f7fd0',.45,0,.2)
    return {k:v for k,v in locals().items()}

def world(par,p): bpy.context.view_layer.update(); return (par.matrix_world@Vector(p)) if par else Vector(p)
groups={}
class dev: # everything built inside belongs to one clickable device
    def __init__(s,n): s.n=n
    def __enter__(s): s.b=set(S.objects)
    def __exit__(s,*a): groups[s.n]=[o for o in S.objects if o not in s.b]
def inst(n,x,y,w,h,d=1.9,ports=(),knob=True):
    """Bench instrument with screen <n>; ports are (name, x offset, colour or None for coax). Returns port position and outward direction."""
    P={}
    with dev(n):
        A=empty(x,y,h/2+.14,R(-9)); f=-d/2; col=1.2 if knob and w>3.5 else .72 if knob else .3
        box(0,0,0,w,d,h,ALU,.11,A); box(0,f-.015,0,w-.15,.07,h-.15,ALU2,.05,A); sw,sh=w-col-.42,h-(.98 if ports else .5); sx,sz=-col/2+.02,(.26 if ports else 0)
        box(sx,f-.05,sz,sw+.2,.05,sh+.18,BLK,.05,A); box(sx,f-.075,sz,sw+.06,.02,sh+.05,DARK,.02,A); face(n,A,sx,f-.088,sz,sw,sh)
        if knob:
            kx=w/2-col/2-.08; r=.31 if col>1 else .2; cyl(kx,f-.15,h/2-.32-r,r,.26,KN,(R(90),0,0),.05,96,A); cyl(kx,f-.29,h/2-.32-r,r*.74,.03,BTN,(R(90),0,0),.01,96,A)
            for i in range(3 if col>1 else 0):
                for j in range(3): z=h/2-.32-2*r-.3-j*.25; z>-h/2+.45 and box(kx-.33+i*.33,f-.075,z,.25,.08,.15,BTN,.03,A)
        for q,px,m in ports:
            z=-h/2+.37; g=m or GOLD
            if m is None: cyl(px,f-.08,z,.2,.1,GOLD,(R(90),0,0),.02,6,A); cyl(px,f-.2,z,.12,.22,GOLD,(R(90),0,0),.01,64,A); cyl(px,f-.42,z,.17,.24,GOLD,(R(90),0,0),.02,6,A)
            else: cyl(px,f-.1,z,.17,.16,m,(R(90),0,0),.03,48,A); cyl(px,f-.24,z,.1,.18,GOLD if m in(RED,BLK) else m,(R(90),0,0),.01,48,A)
            a=world(A,(px,f-.44,z)); P[q]=(a,(world(A,(px,f-1.44,z))-a))
        for i in range(int((w-1)/.29)): box(-w/2+.55+i*.29,.1,h/2+.001,.13,d*.5,.02,RUB,.01,A)
        for a in(-1,1): cyl(a*(w/2-.4),-.55,-h/2-.06,.15,.18,RUB,par=A)
    return P
TOP=.42
def flat(x0,y0,x1,y1,w=.085,m=None):
    L=math.hypot(x1-x0,y1-y0); o=box((x0+x1)/2,(y0+y1)/2,TOP+.004,L+w*.6,w,.01,m or GOLD,0); o.rotation_euler[2]=math.atan2(y1-y0,x1-x0)
def smd(x,y,m,k=1.35,r=0,sx=.17,sy=.09,sz=.08):
    e=empty(x,y,TOP); e.rotation_euler[2]=r; sx,sy,sz=sx*k,sy*k,sz*k; box(0,0,sz/2,sx*.6,sy,sz,m,.01,e); [box(a*sx*.4,0,sz/2,sx*.25,sy*1.03,sz*1.04,TIN,.01,e) for a in(-1,1)]
def sma(x,y,a,plug=True):
    """edge connector facing angle a (degrees); returns where the cable starts"""
    c,s_=math.cos(R(a)),math.sin(R(a)); at=lambda d,o=0:(x+d*c-o*s_,y+d*s_+o*c)
    b=box(*at(-.02),TOP-.02,.24,.52,.52,GOLD,.04); b.rotation_euler[2]=R(a)
    for o in(-.21,.21): b=box(*at(-.26,o),TOP+.02,.36,.09,.07,GOLD,.01); b.rotation_euler[2]=R(a)
    for d,r,l,v in((.2,.23,.15,64),(.44,.15,.3,64))+(((.68,.21,.3,6),) if plug else ()): q=cyl(*at(d),TOP,r,l,GOLD,(0,R(90),0),.015,v); q.rotation_euler=(0,R(90),R(a))
    return (Vector((*at(.82),TOP)),Vector((c,s_,0)))
def pcb(n,x,y,w,d,lid=(1.3,1.02),off=(0,.08),ports=(),busy=True,block=False):
    """Board <n>: package with a printable lid; ports are (name, side R/L/F, position along the side)."""
    P={}
    with dev(n):
        box(x,y,TOP-.06,w,d,.12,PCB,.015); cx,cy=x+off[0],y+off[1]; a,b=lid
        for i in(-1,1):
            for j in(-1,1): u,v=x+i*(w/2-.23),y+j*(d/2-.23); cyl(u,v,.17,.11,.34,TIN); cyl(u,v,TOP+.03,.15,.07,TIN,bev=.025); cyl(u,v,TOP+.003,.21,.008,GOLD,bev=0)
        box(cx,cy,TOP+.09,a+.18,b+.18,.18,CER,.035); box(cx,cy,TOP+.24,a,b,.16,LID,.055); z=TOP+.322; faces[n]=(None,[(cx-a/2,cy+b/2,z),(cx+a/2,cy+b/2,z),(cx-a/2,cy-b/2,z)])
        for i in(-1,0,1):
            for j in(-1,1): box(cx+i*a*.34,cy+j*(b/2+.14),TOP+.012,.24,.2,.025,GOLD,.006)
        for q,side,t in ports:
            if side=='B': X=x+t; P[q]=sma(X,y+d/2,90); flat(X,y+d/2-.1,X,cy+b*.3); flat(X,cy+b*.3,cx-a/2-.09,cy+b*.3)
            elif side=='F': X=x+t; P[q]=sma(X,y-d/2,-90); flat(cx+(t-off[0])*.5,cy-b/2-.1,X,y-d/2+.45); flat(X,y-d/2+.45,X,y-d/2+.1)
            else:
                g=1 if side=='R' else -1; X=x+g*w/2; P[q]=sma(X,y+t,0 if g>0 else 180); s0=cx+g*(a/2+.09); t0=max(-b*.3,min(b*.3,t*.35)); m=min(.35,abs(X-s0)*.35); flat(s0,cy+t0,s0+g*m*.4,cy+t0); flat(s0+g*m*.4,cy+t0,X-g*.55,y+t); flat(X-g*.55,y+t,X-g*.12,y+t)
        if block: box(x-w/2+.27,y+d/2-.72,TOP+.2,.48,.8,.4,BLK,.025); [cyl(x-w/2+.2,y+d/2-.91+i*.38,TOP+.41,.09,.03,TIN,bev=0,v=24) for i in range(2)]; P['vdd']=(Vector((x-w/2+.05,y+d/2-.53,TOP+.24)),Vector((-1,0,0))); P['gnd']=(Vector((x-w/2+.05,y+d/2-.91,TOP+.24)),Vector((-1,0,0)))
        if busy:
            for i in range(3): smd(cx-a/2-.36,cy+.3-i*.27,CAPM)
            for i in(-1,0,1): smd(cx+i*.38,cy+b/2+.42,CAPM if i else CER,r=R(90))
            if w>3.2:
                for i in range(3): smd(cx-a/2-.75,cy+.3-i*.27,CER)
                box(x-w/2+.75,y-d/2+.5,TOP+.11,.6,.44,.2,CER,.025); [box(x-w/2+.55+i*.2,y-d/2+.5+j*.28,TOP+.02,.08,.14,.03,TIN,.005) for i in range(3) for j in(1,-1)]
        for i in range(12):
            u,v=x-w/2+.5+(i*73%100)/100*(w-1),y-d/2+.2+(i*37%100)/100*(d-.4)
            if abs(u-cx)>a/2+.25 or abs(v-cy)>b/2+.25: cyl(u,v,TOP+.002,.032,.005,GOLD,bev=0,v=16)
    return P
def coax(a,b,mid=None,m=None,r=.095,lift=.13,k=1.):
    (p,d),(q,e)=a,b; d=d.normalized(); e=e.normalized(); L=(q-p).length*k; m=m or COAX
    mid=[(Vector((u,v,lift)),Vector((c,s_,0))) for u,v,c,s_ in(mid or [])]
    tube([(p-d*.08,d*min(.8,L*.3))]+mid+[(q+e*.02,-e*min(1.,L*.32))],r,m)
    if r>.08: tube([(p-d*.1,d*.1),(p+d*.24,d*.1)],r*1.35,RUB); tube([(q-e*.1,e*.1),(q+e*.24,e*.1)],r*1.35,RUB)
def leads(ps,pb,sx): # supply wires, red above black
    for q,t,dy in(('+','vdd',.1),('-','gnd',-.1)): (a,d),(b,f)=ps[q],pb[t]; tube([(a,d.normalized()*.5),(Vector(((a.x+b.x)/2+sx,min(a.y,b.y)-.75+dy,.1)),Vector((.6,.05,0))),(b,Vector((.45,0,0)))],.06,RED if q=='+' else BLK)
def probe(b,tip,m,mid): # scope probe standing on the board
    t=Vector(tip); u=Vector((.32,-.18,.93)).normalized(); q=(t+u*.95); o=cyl(*(t+u*.5),.085,.8,m,(0,0,0),.03,32); o.rotation_euler=u.to_track_quat('Z','Y').to_euler(); o=cyl(*(t+u*.06),.025,.16,TIN,(0,0,0),0,16); o.rotation_euler=u.to_track_quat('Z','Y').to_euler(); coax((q,u),b,mid,m,.05,.09)
def horn(x,y,z):
    import bmesh
    g=bmesh.new(); a=[(0,-.14,-.09),(0,.14,-.09),(0,.14,.09),(0,-.14,.09)]; b=[(1.15,-.52,-.4),(1.15,.52,-.4),(1.15,.52,.4),(1.15,-.52,.4)]; va=[g.verts.new(q) for q in a]; vb=[g.verts.new(q) for q in b]
    for i in range(4): g.faces.new((va[i],va[(i+1)%4],vb[(i+1)%4],vb[i]))
    M=bpy.data.meshes.new('h'); g.to_mesh(M); o=bpy.data.objects.new('h',M); S.collection.objects.link(o); o.location=(x,y,z); M.materials.append(GOLD); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.035; box(x-.22,y,z,.46,.34,.24,GOLD,.02); box(x-.36,y,z-.3,.14,.2,.5,TIN,.01)
def corner(n,x,y,z,s=1.05): # trihedral reflector on a stand, open towards -x and the viewer
    import bmesh
    with dev(n):
        g=bmesh.new(); o0=g.verts.new((0,0,0)); p=[g.verts.new(q) for q in((-s,0,0),(0,-s,0),(0,0,s))]
        for i,j in((0,1),(1,2),(2,0)): g.faces.new((o0,p[i],p[j]))
        M=bpy.data.meshes.new('t'); g.to_mesh(M); o=bpy.data.objects.new('t',M); S.collection.objects.link(o); o.location=(x,y,z); o.rotation_euler=(0,0,R(-12)); M.materials.append(ALU2); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.05
        cyl(x-.42,y-.42,z/2-.05,.07,z-.1,ALU2); cyl(x-.42,y-.42,.06,.55,.12,RUB,bev=.03)
AN=(('in',.9,None),)
def pn(two):
    p=inst('psu',-6.35,1.25,2.6,1.85,1.7,(('-',-.75,BLK),('+',-.15,RED))); a=pcb('dut',-3.05,-.75,3.35,2.55,ports=(('o','F',.75),),block=True); q=inst('screen',4.95,.95,5.5,3.0,2.1,(('a',1.2,None),('b',1.95,None))); leads(p,a,-.05)
    coax(a['o'],q['b'],[(1.2,-3.05,1.6,.0),(5.6,-2.2,1.2,.45)])
    if two: b=pcb('cmp',.45,-.75,2.75,2.55,ports=(('o','F',.7),)); coax(b['o'],q['a'],[(3.0,-2.35,1.1,.1)])
def td():
    p=inst('psu',-6.35,1.25,2.6,1.85,1.7,(('-',-.75,BLK),('+',-.15,RED))); a=pcb('dut',-2.6,-.8,4.1,2.75,ports=(('p','R',.62),('n','R',-.62)),block=True); q=inst('screen',4.45,.95,6.5,3.0,2.1,(('a',-1.6,None),('b',-.8,None))); leads(p,a,-.05); coax(a['p'],q['a'],[(1.95,-1.55,.8,-.05)]); coax(a['n'],q['b'],[(2.2,-2.0,1.1,-.02)])
def pu(ref):
    p=inst('psu',-6.35,1.25,2.6,1.85,1.7,(('-',-.75,BLK),('+',-.15,RED))); a=pcb('dut',-2.6,-1.0,4.1,2.75,ports=(('p','R',-.5),)+((('r','B',-1.15),) if ref else ()),block=True); q=inst('screen',4.45,.95,6.5,3.0,2.1,(('a',-2.3,YEL),('b',-1.6,BLU),('c',-.6,None))); leads(p,a,-.05); coax(a['p'],q['c'],[(2.2,-2.3,1.1,0)])
    probe(q['a'],(-1.35,.0,TOP),YEL,[(1.2,-.95,.8,-.1)]); probe(q['b'],(-1.15,-.55,TOP),BLU,[(1.5,-1.35,.8,-.1)])
    if ref: g=inst('ref',-2.75,3.0,2.9,1.4,1.3,(('o',-1.0,None),)); coax(g['o'],a['r'],k=.8)
def out_():
    p=inst('temp',-6.2,1.1,2.7,1.95,1.7,(('t',-.6,YEL),)); a=pcb('dut',-2.35,-.8,4.3,2.85,lid=(1.55,1.22),ports=(('p','R',.62),('n','R',-.62))); q=inst('screen',4.6,.95,6.2,3.0,2.1,(('a',-1.5,None),('b',-.7,None))); coax(a['p'],q['a'],[(2.1,-1.55,.8,-.05)]); coax(a['n'],q['b'],[(2.35,-2.0,1.1,-.02)])
    t=Vector((-2.98,-.42,TOP+.34)); (b,d)=p['t']; cyl(t.x,t.y,t.z,.07,.05,YEL); tube([(b,d.normalized()*.5),(Vector((-5.0,-1.15,.12)),Vector((.6,-.05,0))),(t+Vector((-.7,.05,.42)),Vector((.45,.05,.05))),(t,Vector((.12,0,-.25)))],.04,YEL)
def ja():
    g=inst('ref',-6.0,1.05,3.4,2.15,1.8,(('o',.2,None),)); a=pcb('dut',-1.75,-.8,3.9,2.75,ports=(('i','L',-.1),('o','R',-.1))); q=inst('screen',4.75,.95,5.8,3.0,2.1,(('a',-1.2,None),)); coax(g['o'],a['i'],[(-5.35,-1.25,.35,-.3)],k=.7); coax(a['o'],q['a'],[(2.0,-1.5,.9,-.05)])
def ch(k):
    ws=[2.6]+[1.8]*k+[2.8]; gap=1.75 if k<3 else 1.2 if k<4 else 1.02; sc=1; tot=sum(ws)+gap*(k+1); x=-tot/2; prev=None
    for i,w in enumerate(ws):
        last=i==len(ws)-1; n='src' if i==0 else 'load' if last else f'b{i}'; ps=(() if i==0 else (('i','L',0),))+(() if last else (('o','R',0),))
        a=pcb(n,x+w/2,0,w,2.5 if i in(0,len(ws)-1) else 2.2,lid=(1.3,1.0) if i==0 else (1.75,1.6) if last else (1.2,1.0),off=(0,.0),ports=ps,busy=i==0)
        if prev: (p,d),(q,e)=prev,a['i']; L=q.x-p.x; tube([(p-d*.05,Vector((max(.12,L*.4),0,0))),(q+Vector((.05,0,0)),Vector((max(.12,L*.4),0,0)))] if L<.35 else [(p-d*.05,Vector((L*.25,0,0))),((p+q)/2-Vector((0,0,.22)),Vector((L*.25,0,0))),(q+Vector((.05,0,0)),Vector((L*.25,0,0)))],.12,COAX)
        prev=a.get('o'); x+=w+gap
    ORT[f'ch{k}']=max(12.5,tot+.7)
def fm():
    a=pcb('dut',-5.1,-.35,4.0,3.0,lid=(1.5,1.2),off=(-.35,.05)); top_=TOP+.62
    with dev('ant'):
        for y in(.55,-1.25): flat(-4.6,-.3+(.25 if y>0 else -.25),-3.7,y); horn(-3.05,y,top_)
    corner('t1',3.2,-.5,1.15,1.65); corner('t2',7.0,.6,1.15,1.65)
ORT={}
SC=dict(pn1=lambda:pn(0),pn2=lambda:pn(1),td=td,pu0=lambda:pu(0),pu1=lambda:pu(1),out=out_,ja=ja,fm=fm,**{f'ch{k}':(lambda k=k:ch(k)) for k in range(5)})
CAM=dict(fm=(0,-.1,.95),**{f'ch{k}':(0,0,.35) for k in range(5)})
def area(loc,size,e,col=(1,1,1),to=(0,0,0)):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=size; l.color=col; o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o)
for name in ARG[3:] or SC:
    bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
    globals().update(build_materials()); faces.clear(); groups.clear(); SC[name]()
    bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.is_shadow_catcher=True
    area((-7,-5,9),5,1050,(1,.97,.93)); area((8,-7,7),7,420,(.86,.93,1)); area((0,7,8),6,620)
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.8,.87,.93,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
    cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=ORT.get(name,17.0); co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; tgt=Vector(CAM.get(name,(0,.1,1.22))); el=R(33); d=Vector((0,-math.cos(el),math.sin(el))); co.location=tgt+d*30; co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
    r=S.render; r.resolution_x=W; r.resolution_y=round(W/ASP); r.film_transparent=True; r.engine='CYCLES'; S.cycles.samples=SMP; S.cycles.use_denoising=True; r.threads_mode='FIXED'; r.threads=4; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=.35
    r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'; r.filepath=f'{out}/{name}.png'; bpy.context.view_layer.update()
    pr=lambda v:[round((c:=w2c(S,co,v)).x,5),round(1-c.y,5)]
    def bb(os):
        v=[w2c(S,co,o.matrix_world@Vector(c)) for o in os if o.type=='MESH' for c in o.bound_box]; return [round(min(p.x for p in v),4),round(1-max(p.y for p in v),4),round(max(p.x for p in v),4),round(1-min(p.y for p in v),4)]
    json.dump(dict(aspect=ASP,faces={k:[pr(world(p,q)) for q in v] for k,(p,v) in faces.items()},box={k:bb(v) for k,v in groups.items()}),open(f'{out}/{name}.json','w')); bpy.ops.render.render(write_still=True)
