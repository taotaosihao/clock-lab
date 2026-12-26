"""Test bench picture: supply, evaluation board, coax, phase-noise analyser. Orthographic camera, so flat faces map to the page by a plain affine transform.
blender -b -P scene.py -- <out.png> <width> <samples>     also writes <out>.json with face and anchor positions as fractions of the picture"""
import bpy,sys,json,math
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as w2c
out,W,SMP=sys.argv[sys.argv.index('--')+1:][:3]; W=int(W); SMP=int(SMP); ASP=2.3; R=math.radians
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
def mat(n,c,r=.5,m=0.,coat=0.,emit=None,noise=None,brushed=False):
    M=bpy.data.materials.new(n); M.use_nodes=True; N=M.node_tree.nodes; L=M.node_tree.links; b=N['Principled BSDF']; b.inputs['Base Color'].default_value=(*[(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in(int(c[i:i+2],16)/255 for i in(1,3,5))],1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=m; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.12
    if noise:
        t=N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=noise[0]; t.inputs['Detail'].default_value=4; bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=noise[1]; bp.inputs['Distance'].default_value=.01; L.new(t.outputs['Fac'],bp.inputs['Height']); L.new(bp.outputs['Normal'],b.inputs['Normal'])
        if brushed: g=N.new('ShaderNodeTexCoord'); mp=N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.02,1,1); L.new(g.outputs['Object'],mp.inputs['Vector']); L.new(mp.outputs['Vector'],t.inputs['Vector'])
    return M
ALU=mat('case','#dfe4e6',.42,.0,.15,noise=(160,.12)); ALU2=mat('panel','#aab4b9',.34,.85,noise=(90,.1),brushed=True); DARK=mat('glass','#070c12',.12,0,.6); RUB=mat('rubber','#23292e',.75); PCB=mat('mask','#0c3558',.5,0,.18,noise=(60,.04)); PCBE=mat('fr4','#8f8a55',.8); GOLD=mat('gold','#e0b04c',.2,1); TIN=mat('tin','#d5dadd',.25,1); LID=mat('lid','#c9ced1',.3,.95,noise=(120,.08)); CER=mat('ceramic','#2a2f33',.55); SILK=mat('silk','#eef3f5',.6); COAX=mat('coax','#1b2329',.5,0,.2); PTFE=mat('ptfe','#f3f3ee',.5); CAPM=mat('mlcc','#b38a5c',.5); RED=mat('red','#c4452f',.4,0,.3); BLK=mat('blk','#15191d',.4,0,.3); KN=mat('knob','#30383e',.38,0,.3); BTN=mat('btn','#c3ccd1',.5); TRK=mat('trace','#1c5680',.45,0,.2)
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
# analyser (right): tilted back a little so the screen faces the camera
A=empty(4.75,.75,1.62,R(-9)); AW,AH,AD=5.5,2.95,2.3
box(0,0,0,AW,AD,AH,ALU,.12,A); box(0,-AD/2-.015,0,AW-.16,.07,AH-.16,ALU2,.05,A); box(-.62,-AD/2-.05,.12,3.86,.05,2.42,BLK,.06,A); box(-.62,-AD/2-.075,.12,3.66,.02,2.22,DARK,.02,A); face('screen',A,-.62,-AD/2-.088,.12,3.6,2.16)
kx=1.98; cyl(kx,-AD/2-.17,.78,.36,.3,KN,(R(90),0,0),.05,96,A); cyl(kx,-AD/2-.33,.78,.27,.03,BTN,(R(90),0,0),.01,96,A)
for i in range(3):
    for j in range(3): box(kx-.4+i*.4,-AD/2-.075,-.0-j*.27,.3,.08,.17,BTN,.03,A)
for i,x in enumerate((1.62,2.3)): cyl(x,-AD/2-.08,-1.03,.2,.1,GOLD,(R(90),0,0),.02,6,A); cyl(x,-AD/2-.2,-1.03,.12,.22,GOLD,(R(90),0,0),.01,64,A); cyl(x,-AD/2-.32,-1.03,.075,.02,PTFE,(R(90),0,0),0,48,A)
for x in(-2.2,2.2): cyl(x,-.7,-1.52,.16,.2,RUB,par=A)
for i in range(16): box(-2.2+i*.29,.1,AH/2+.001,.13,1.2,.02,RUB,.01,A)
# supply (left)
P=empty(-6.05,1.0,1.02,R(-9)); PW,PH,PD=2.7,1.8,1.9
box(0,0,0,PW,PD,PH,ALU,.1,P); box(0,-PD/2-.015,0,PW-.14,.06,PH-.14,ALU2,.04,P); box(-.22,-PD/2-.045,.3,1.9,.04,.86,BLK,.04,P); box(-.22,-PD/2-.065,.3,1.76,.02,.72,DARK,.02,P); face('psu',P,-.22,-PD/2-.078,.3,1.72,.68)
cyl(1.02,-PD/2-.12,.3,.19,.2,KN,(R(90),0,0),.03,64,P)
for x,m in((-.75,BLK),(-.1,RED)): cyl(x,-PD/2-.1,-.45,.16,.16,m,(R(90),0,0),.03,48,P); cyl(x,-PD/2-.24,-.45,.1,.16,GOLD,(R(90),0,0),.01,48,P)
for i in range(2): box(.62+i*.42,-PD/2-.06,-.45,.3,.07,.18,BTN,.03,P)
for x in(-1,1): cyl(x,-.55,-.93,.12,.16,RUB,par=P)
# evaluation board, modelled at 1:1 and then enlarged about its centre: it is the subject of the picture
before=set(S.objects); K=1.5
bx,by,bz=-1.62,-1.75,.3; BW,BD=3.7,2.7
o=box(bx,by,bz,BW,BD,.09,PCB,.012)
for a in(-1,1):
    for b in(-1,1): cyl(bx+a*(BW/2-.2),by+b*(BD/2-.2),bz-.15,.1,.3,TIN); cyl(bx+a*(BW/2-.2),by+b*(BD/2-.2),bz+.07,.13,.06,TIN,bev=.02); cyl(bx+a*(BW/2-.2),by+b*(BD/2-.2),bz+.046,.18,.006,GOLD,bev=0)
top=bz+.045
def trk(x0,y0,x1,y1,w=.05,m=TRK): 
    L=math.hypot(x1-x0,y1-y0); o=box((x0+x1)/2,(y0+y1)/2,top+.004,L+w,w,.008,m,0); o.rotation_euler[2]=math.atan2(y1-y0,x1-x0)
cx,cy=bx-.1,by+.1; C=1.02,.82
box(cx,cy,top+.07,C[0]+.14,C[1]+.14,.14,CER,.03); box(cx,cy,top+.19,C[0],C[1],.13,LID,.045); faces['chip']=(None,[(cx-C[0]/2,cy+C[1]/2,top+.257),(cx+C[0]/2,cy+C[1]/2,top+.257),(cx-C[0]/2,cy-C[1]/2,top+.257)])
for a in(-1,0,1):
    for b in(-1,1): box(cx+a*.36,cy+b*(C[1]/2+.11),top+.01,.2,.16,.02,GOLD,.005)
yo=(.14,-.14); ex=bx+BW/2
for i,s in enumerate((1,-1)): # differential pair to two SMA edge connectors
    y1=by+s*.62; trk(cx+C[0]/2,cy+s*.13,cx+C[0]/2+.35,cy+s*.13,.055,GOLD); trk(cx+C[0]/2+.35,cy+s*.13,ex-.65,y1,.055,GOLD); trk(ex-.65,y1,ex-.12,y1,.055,GOLD)
    box(ex-.02,y1,bz+.03,.2,.42,.42,GOLD,.03); cyl(ex+.16,y1,bz+.05,.19,.12,GOLD,(0,R(90),0),.015); cyl(ex+.38,y1,bz+.05,.13,.36,GOLD,(0,R(90),0),.006)
    for k in(-1,1): box(ex-.2,y1+k*.17,bz+.06,.3,.07,.05,GOLD,.01)
def smd(x,y,m,sx=.17,sy=.09,sz=.08,r=0):
    e=empty(x,y,top); e.rotation_euler[2]=r; box(0,0,sz/2,sx*.6,sy,sz,m,.008,e); box(-sx*.4,0,sz/2,sx*.25,sy*1.03,sz*1.04,TIN,.008,e); box(sx*.4,0,sz/2,sx*.25,sy*1.03,sz*1.04,TIN,.008,e)
for i in range(4): smd(cx-.9,cy+.45-i*.24,CAPM); 
for i in range(3): smd(cx-1.25,cy+.4-i*.3,CER)
for s in(1,-1): smd(cx+1.02,by+s*.42+.02,CAPM,r=s*.62)
smd(cx-.3,cy+.78,CER,r=R(90)); smd(cx,cy+.78,CAPM,r=R(90)); smd(cx+.3,cy+.78,CER,r=R(90))
box(cx-1.05,by-.8,top+.09,.5,.36,.16,CER,.02); [box(cx-1.22+i*.17,by-.8+s*.23,top+.02,.07,.12,.03,TIN,.005) for i in range(3) for s in(1,-1)]
for i in range(6): box(cx+.35+i*.2,by-1.08,top+.06,.17,.17,.12,BLK,.01); cyl(cx+.35+i*.2,by-1.08,top+.24,.026,.3,GOLD,bev=0,v=16)
box(bx-BW/2+.2,by+.55,top+.16,.36,.62,.32,BLK,.02); [cyl(bx-BW/2+.14,by+.4+i*.3,top+.33,.07,.02,TIN,bev=0,v=24) for i in range(2)]
for i in range(26): # vias and silk ticks
    a=(i*73%100)/100; b=(i*37%100)/100; x=bx-BW/2+.4+a*(BW-.9); y=by-BD/2+.2+b*(BD-.4)
    if abs(x-cx)>.75 or abs(y-cy)>.65: cyl(x,y,top+.002,.028,.004,GOLD,bev=0,v=20)
# cables
def world(par,p): bpy.context.view_layer.update(); return (par.matrix_world@Vector(p)) if par else Vector(p)
y1,y2=by+.62,by-.62; e=ex+.55
def plug(p,rot): cyl(*p,.17,.26,GOLD,rot,.02,6); 
plug((e,y1,bz+.05),(0,R(90),0)); plug((e,y2,bz+.05),(0,R(90),0))
from mathutils import Matrix
piv=Vector((bx,by,0)); big=lambda p:piv+(Vector(p)-piv)*K; bpy.context.view_layer.update(); MM=Matrix.Translation(piv)@Matrix.Scale(K,4)@Matrix.Translation(-piv); board=[o for o in S.objects if o not in before]
for o in board:
    if not o.parent: o.matrix_world=MM@o.matrix_world
bpy.context.view_layer.update()
faces['chip']=(None,[tuple(big(q)) for q in faces['chip'][1]])
for (y,xx),sg in(((y1,1.62),0),((y2,2.3),1)):
    q=world(A,(xx,-AD/2-.42,-1.03)); d=world(A,(xx,-AD/2-1.2,-1.03))-q; cyl(q.x,q.y+.02,q.z,.17,.24,GOLD,(R(81),0,0),.02,6)
    a=big((e+.12,y,bz+.05)); tube([(a,Vector((.7,0,-.05))),(Vector((q.x-1.0+sg*.25,q.y-1.5-sg*.55,.14)),Vector((.8,-.02,0))),(q+d*.12,-d*1.1)],.1,COAX); tube([(a,Vector((.09,0,0))),(a+Vector((.3,0,0)),Vector((.09,0,0)))],.115,RUB); 
for x,m,dy in((-.75,BLK,-.12),(-.1,RED,.12)):
    q=world(P,(x,-PD/2-.3,-.45)); z=big((bx-BW/2+.02,by+.55+dy*1.2,bz+.2)); tube([(q,Vector((0,-.5,-.1))),(Vector(((q.x+z.x)/2,q.y-.95+dy,.1)),Vector((.6,.05,0))),(z,Vector((.45,.0,.0)))],.055,m)
# floor catches shadows only
bpy.ops.mesh.primitive_plane_add(size=60); fl=bpy.context.object; fl.is_shadow_catcher=True
def area(loc,size,e,col=(1,1,1),to=(0,0,0)):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=size; l.color=col; o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o)
area((-7,-5,9),5,1050,(1,.97,.93)); area((8,-7,7),7,420,(.86,.93,1)); area((0,7,8),6,620)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.8,.87,.93,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=16.1; co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; tgt=Vector((.0,-.6,.98)); d=Vector((0,-math.cos(R(33)),math.sin(R(33)))); co.location=tgt+d*30; co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
S.render.resolution_x=W; S.render.resolution_y=round(W/ASP); S.render.film_transparent=True; S.render.engine='CYCLES'; S.cycles.samples=SMP; S.cycles.use_denoising=True; S.cycles.device='CPU'; S.render.threads_mode='FIXED'; S.render.threads=6; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=.35
S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.render.filepath=out
bpy.context.view_layer.update(); pr=lambda v:[round((c:=w2c(S,co,v)).x,5),round(1-c.y,5)]
def bb(os):
    v=[w2c(S,co,o.matrix_world@Vector(c)) for o in os if o.type=='MESH' for c in o.bound_box]; return [round(min(p.x for p in v),4),round(1-max(p.y for p in v),4),round(max(p.x for p in v),4),round(1-min(p.y for p in v),4)]
J=dict(aspect=ASP,box=dict(psu=bb([o for o in S.objects if o.parent==P]),board=bb([o for o in board if o.name in S.objects]),analyser=bb([o for o in S.objects if o.parent==A])),faces={k:[pr(world(p,q)) for q in v] for k,(p,v) in faces.items()},anchors=dict(psu=pr(world(P,(0,-PD/2,PH/2))),chip=pr(Vector((cx,cy+C[1]/2,top+.25))),board=pr(Vector((bx,by-BD/2,bz))),screen=pr(world(A,(0,-AD/2,AH/2))),coax=pr(Vector((ex+1.6,by-.6,.2)))))
json.dump(J,open(out.replace('.png','.json'),'w')); bpy.ops.render.render(write_still=True)
