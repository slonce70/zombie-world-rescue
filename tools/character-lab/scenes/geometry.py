"""Спільна геометрія для моделей довкілля. Будуємо в метрах Three.js,
експортуємо з Blender з єдиним матеріалом та кольорами у вершинах.
"""
from functools import lru_cache
from math import cos, sin, tau, pi, sqrt
from contextlib import contextmanager
import bpy
import bmesh
from mathutils import Vector, Matrix

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
PAIR = (-1, 1)
IRON, INK, SLATE, COPPER = '344157', '172039', '5c7284', 'b06c3d'
BEAM, PLANK, BIRCH, WHEAT = '5e3226', '994c2a', 'd68e46', 'f3c464'
GOLD, LIGHT, WHITE = 'ffb230', 'fff3a7', 'fff1cd'
RUBY, CHERRY, MINT, OCEAN = 'd92734', '822037', '24b9ac', '15567b'
GLASS, SKY, LEAF = '254265', '6ccae0', '34764c'


@lru_cache(maxsize=256)
def linear(code):
    return tuple(((v/255+.055)/1.055)**2.4 if v > 10 else v/3294.6 for v in bytes.fromhex(code))


class Craft:
    def __init__(self,lod):
        self.lod=lod
        self.v,self.f,self.c,self.smooth=[],[],[],[]
        self.basis=Matrix.Identity(4)
        self.near=lod==0

    def n(self,sides):
        return sides if isinstance(sides,int) else sides[self.lod]

    def vertex(self,point,paint,shade=1):
        p=self.basis@Vector(point)
        self.v.append((p.x,-p.z,p.y))
        # Альфа — маска ламп для нічного шейдера, без окремої геометрії.
        self.c.append((*[min(1,v*shade) for v in linear(paint)],0 if paint==LIGHT else 1))
        return len(self.v)-1

    def face(self,points,smooth=False):
        self.f.append(tuple(points))
        self.smooth.append(bool(smooth))

    @contextmanager
    def at(self,x,y,z,angle=0,axis=Y):
        prev=self.basis
        self.basis=prev@Matrix.Translation(Vector((x,y,z)))@Matrix.Rotation(angle,4,Vector(axis))
        try:
            yield
        finally:
            self.basis=prev

    def loft(self,loops,paint,soft=False,closed=True):
        """Перетини від основи до вершини. Верхня кришка з окремою нормальною."""
        prev=None
        for i,loop in enumerate(loops):
            tone=paint if isinstance(paint,str) else paint[min(i,len(paint)-1)]
            ids=[self.vertex(p,tone,.73+.27*i/max(1,len(loops)-1)) for p in loop]
            if prev is not None:
                for j in range(len(ids)):
                    self.face([prev[j-1],prev[j],ids[j],ids[j-1]],soft)
            elif closed:
                self.face(ids[::-1])
            prev=ids
        if closed:
            self.face(prev)

    def box(self,x,y,z,w,h,d,paint,cut=0):
        u,v=w*.5,d*.5
        a=min(cut,u*.76,v*.76)
        corners=((-u,-v),(u,-v),(u,v),(-u,v)) if not a else (
            (-u+a,-v),(u-a,-v),(u,-v+a),(u,v-a),(u-a,v),(-u+a,v),(-u,v-a),(-u,-v+a))
        self.loft([[(x+i,y+s*h*.5,z+j) for i,j in corners] for s in PAIR],paint)

    def bar(self,p,q,width,paint,depth=None):
        a,b=Vector(p),Vector(q)
        delta=b-a
        mid=(a+b)*.5
        if delta.length<.000001:return
        rot=Vector(Y).rotation_difference(delta)
        axes=rot.to_matrix()
        h,u,v=delta*.5,axes@Vector((width*.5,0,0)),axes@Vector((0,0,(depth or width)*.5))
        self.loft([[mid+h*k+u*i+v*j for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]] for k in PAIR],paint)

    def revolve(self,center,profile,paint,n=(18,8),axis=Y,soft=True,angle=0):
        count=self.n(n)
        if count<3:return
        c=Vector(center)
        ax=Vector(axis).normalized()
        u=ax.cross(Vector(Z if abs(ax.z)<.99 else Y)).normalized()
        v=ax.cross(u)
        ring=[u*cos(angle+i*tau/count)+v*sin(angle+i*tau/count) for i in range(count)]
        self.loft([[c+ax*t+s*r for s in ring] for t,r in profile],paint,soft)

    def cyl(self,x,y,z,r,h,paint,axis=Y,n=(16,8),r2=None,soft=True):
        self.revolve((x,y,z),[(-h*.5,r),(h*.5,r if r2 is None else r2)],paint,n,axis,soft)

    def rod(self,p,q,r,paint,n=(8,5),r2=None):
        p,q=Vector(p),Vector(q)
        self.cyl(*((p+q)*.5),r,(p-q).length,paint,q-p,n,r2)

    def oval(self,x,y,z,rx,ry,rz,paint,n=(12,7),levels=(7,4)):
        count,rows=self.n(n),self.n(levels)
        if count<3:return
        out=[]
        for j in range(rows):
            b=(j/(rows-1)-.5)*pi*.921
            out.append([(x+rx*cos(b)*cos(i*tau/count),y+ry*sin(b),z+rz*cos(b)*sin(i*tau/count)) for i in range(count)])
        self.loft(out,paint,True)

    def ring(self,x,y,z,r,width,paint,axis=Z,n=(16,8),steps=(6,4)):
        count,rows=self.n(n),self.n(steps)
        if count<3 or rows<3:return
        center=Vector((x,y,z))
        normal=Vector(axis).normalized()
        u=normal.cross(Vector(Z if abs(normal.z)<.99 else Y)).normalized()
        v=normal.cross(u)
        bands=[]
        for i in range(count):
            angle=tau*i/count
            a=u*cos(angle)+v*sin(angle)
            bands.append([self.vertex(center+a*(r+width*cos(tau*j/rows))+normal*width*sin(tau*j/rows),paint) for j in range(rows)])
        for i in range(count):
            for j in range(rows):
                self.face((bands[i-1][j-1],bands[i][j-1],bands[i][j],bands[i-1][j]),True)

    def panel(self,points,z,depth,paint):
        self.loft([[(x,y,z+side*depth*.5) for x,y in points] for side in PAIR],paint)

    def mesh(self,name,mat):
        data=bpy.data.meshes.new(name)
        data.from_pydata(self.v,[],self.f)
        data.polygons.foreach_set('use_smooth',self.smooth)
        if data.validate(): raise ValueError('Некоректна топологія '+name)
        bm=bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bmesh.ops.triangulate(bm,faces=list(bm.faces))
        if any(f.calc_area()<1.e-10 for f in bm.faces): raise ValueError('Нульова площа '+name)
        bm.to_mesh(data)
        bm.free()
        data.update()
        attr=data.color_attributes.new(name='Paint',type='BYTE_COLOR',domain='POINT')
        for sample,rgb in zip(attr.data,self.c,strict=True):sample.color=rgb
        data.materials.append(mat)
        obj=bpy.data.objects.new(name,data)
        bpy.context.scene.collection.objects.link(obj)
        return obj
