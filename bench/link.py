"""Differential link picture: source board, two coax lines, receiver board. One picture per circuit variant.
blender -b -P link.py -- <out dir> <width> <samples> [variants...]   variant = coupling(a|d) + termination(1|2) + load capacitor(c|n), e.g. a1n. Writes link.json with the projection, so the page can print live values on the board."""
import bpy,sys,json,math
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as w2c
ARG=sys.argv[sys.argv.index('--')+1:]; out,W,SMP=ARG[:3]; W=int(W); SMP=int(SMP); ASP=3.0; R=math.radians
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
# two boards; the signal pair runs along y = +Y and -Y
Y=.98; BD=4.5; top=.36; VAR={}
def tag(k,*o): VAR.setdefault(k,[]).extend(o)
def new(f):
    b=set(S.objects); f(); return [o for o in S.objects if o not in b]
def trk(x0,y0,x1,y1,w=.13,m=GOLD):
    L=math.hypot(x1-x0,y1-y0); o=box((x0+x1)/2,(y0+y1)/2,top+.005,L+w*.6,w,.012,m,0); o.rotation_euler[2]=math.atan2(y1-y0,x1-x0); return o
def smd(x,y,m,sx,sy,sz,r=0):
    e=empty(x,y,top); e.rotation_euler[2]=r; box(0,0,sz/2,sx*.66,sy,sz,m,.02,e); [box(a*sx*.41,0,sz/2,sx*.2,sy*1.02,sz*1.03,TIN,.03,e) for a in(-1,1)]; [box(a*sx*.5,0,.01,sx*.34,sy*1.25,.02,GOLD,.005,e) for a in(-1,1)]
def board(cx,w):
    box(cx,0,top-.07,w,BD,.14,PCB,.02)
    for a in(-1,1):
        for b in(-1,1): x=cx+a*(w/2-.3); y=b*(BD/2-.3); cyl(x,y,.14,.13,.3,TIN); cyl(x,y,top+.05,.17,.09,TIN,bev=.03); cyl(x,y,top+.004,.25,.01,GOLD,bev=0)
board(-4.55,5.7); board(4.55,5.7)
cx,cy=-6.05,0; box(cx,cy,top+.13,2.0,1.86,.26,CER,.05); box(cx,cy,top+.33,1.82,1.68,.2,LID,.07)
for a in(-1,0,1):
    for b in(-1,1): box(cx+a*.62,b*1.0,top+.01,.34,.26,.03,GOLD,.008)
for s_ in(1,-1):
    y=s_*Y; trk(cx+.95,s_*.42,cx+1.35,s_*.42); trk(cx+1.35,s_*.42,-4.25,y); trk(-4.25,y,-1.75,y); smd(-3.75,y,CER,1.08,.62,.24); trk(1.75,y,6.35,y)
    for x,d in((-1.7,1),(1.7,-1)):
        box(x,y,top-.03,.3,.66,.66,GOLD,.05); cyl(x+d*.27,y,top,.3,.2,GOLD,(0,R(90),0),.02); cyl(x+d*.55,y,top,.2,.4,GOLD,(0,R(90),0),.01); cyl(x+d*.86,y,top,.27,.42,GOLD,(0,R(90),0),.03,6)
        for k in(-1,1): box(x-d*.32,y+k*.27,top+.03,.42,.11,.08,GOLD,.02)
    for x in(-2.62,5.0): cyl(x,y,top+.02,.2,.03,GOLD,bev=.005); cyl(x,y,top+.2,.085,.36,GOLD,bev=.02); cyl(x,y,top+.36,.13,.05,GOLD,bev=.02) # turret test points
    m=RED if s_>0 else BLK; a=Vector((-.72,y,top)); b=Vector((.72,y,top))
    tube([(a-Vector((.05,0,0)),Vector((.1,0,0))),(a+Vector((.32,0,0)),Vector((.1,0,0)))],.17,m); tube([(b+Vector((.05,0,0)),Vector((.1,0,0))),(b-Vector((.32,0,0)),Vector((.1,0,0)))],.17,m)
    tube([(a,Vector((.45,0,0))),(Vector((0,y+s_*.0,.16)),Vector((.35,0,0))),(b,Vector((.45,0,0)))],.12,COAX)
    # coupling capacitor or straight through
    tag('a',*new(lambda:smd(2.95,y,CAPM,1.0,.62,.42)))
    # load capacitor from the line outwards to ground
    tag('c',*new(lambda:(trk(4.05,y,4.05,y+s_*.2,.13),smd(4.05,y+s_*.56,CAPM,.62,.44,.3,R(90)))))
    box(4.05,s_*1.86,top+.006,.56,.12,.014,GOLD,.004) 
    tag('2',*new(lambda:smd(6.25,s_*.52,CER,.94,.86,.24,R(90))))
gp=new(lambda:box(6.25,0,top+.006,1.3,.24,.014,GOLD,.004)); tag('2',*gp)
tag('1',*new(lambda:smd(6.25,0,CER,1.96,.86,.24,R(90))))
for i in range(9): cyl(-7.1+i*.62,-1.95,top+.003,.04,.006,GOLD,bev=0,v=20) if abs(-7.1+i*.62+4.55)<2.3 else None
# floor catches shadows only
bpy.ops.mesh.primitive_plane_add(size=60); fl=bpy.context.object; fl.is_shadow_catcher=True
def area(loc,size,e,col=(1,1,1),to=(0,0,0)):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=size; l.color=col; o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o)
area((-7,-5,9),5,1050,(1,.97,.93)); area((8,-7,7),7,420,(.86,.93,1)); area((0,7,8),6,620)
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.8,.87,.93,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=15.5; co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; tgt=Vector((0,-.05,.2)); d=Vector((0,-math.cos(R(52)),math.sin(R(52)))); co.location=tgt+d*30; co.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
S.render.resolution_x=W; S.render.resolution_y=round(W/ASP); S.render.film_transparent=True; S.render.engine='CYCLES'; S.cycles.samples=SMP; S.cycles.use_denoising=True; S.cycles.device='CPU'; S.render.threads_mode='FIXED'; S.render.threads=6; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'; S.view_settings.exposure=.35
S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; pass
bpy.context.view_layer.update(); pr=lambda v:[round((c:=w2c(S,co,Vector(v))).x,5),round(1-c.y,5)]
o0=pr((0,0,top)); d=lambda v:[round(q-w,5) for q,w in zip(pr((v[0],v[1],top+v[2])),o0)]
json.dump(dict(aspect=ASP,o=o0,x=d((1,0,0)),y=d((0,1,0)),z=d((0,0,1)),Y=Y),open(out+'/link.json','w'))
for v in ARG[3:] or [a+b+c for a in'ad' for b in'12' for c in'cn']:
    for k,os in VAR.items():
        for o in os: o.hide_render=k not in v
    S.render.filepath=f'{out}/link-{v}.png'; bpy.ops.render.render(write_still=True)
