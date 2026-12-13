"""Пакуємо статичні країни у KHR_mesh_quantization без окремого декодера.
Вхід — власний glTF Blender: одна сітка на вузол, без TRS, з вершинною
фарбою, індексами, нормалями. Не використовувати для скелетної анімації.
"""
import json
import struct
from math import ceil, log2
from pathlib import Path


def compact(path):
    path=Path(path)
    blob=path.read_bytes()
    magic,version,length,jlen,jtype=struct.unpack_from('<4sIII4s',blob)
    if (magic,version,length,jtype)!=(b'glTF',2,len(blob),b'JSON'):
        raise ValueError('Не GLB 2.0: '+path.name)
    doc=json.loads(blob[20:20+jlen])
    if 'KHR_mesh_quantization' in doc.get('extensionsUsed',[]):return
    nodes=doc['nodes']
    if any(set(node)-{'mesh','name'} for node in nodes):raise ValueError('TRS не підтримується')
    acc=doc['accessors']
    original=memoryview(blob)[28+jlen:]
    views=doc['bufferViews']
    out=bytearray()
    def read(a):
        v=views[a['bufferView']]
        if v.get('byteStride') or a.get('byteOffset',0):raise ValueError('Спільний буфер')
        start=v.get('byteOffset',0)
        return original[start:start+v['byteLength']]
    def push(a,data,stride=0):
        v=views[a['bufferView']]
        v.update(byteLength=len(data),byteOffset=len(out))
        if stride:v['byteStride']=stride
        out.extend(data)
        out.extend(b'\0'*(-len(data)%4))
    # Однаковий масштаб усіх LOD, щоб перемикання міняло тільки geometry.
    parts=[m['primitives'][0] for m in doc['meshes']]
    limit=max(abs(v) for p in parts for key in ('min','max')
              for v in acc[p['attributes']['POSITION']][key])
    grid=2**ceil(log2(limit/32767))
    if grid>.001:raise ValueError('Крок більший за 1 мм')
    for node in nodes:node['scale']=[grid]*3
    for p,node in zip(parts,nodes,strict=True):
        pos,normal,paint=[acc[p['attributes'][k]] for k in ('POSITION','NORMAL','COLOR_0')]
        idx=acc[p['indices']]
        if (pos['componentType'],normal['componentType'],paint['componentType'])!=(5126,5126,5123):
            raise ValueError('Очікували float32 XYZ, float32 normal, uint16 RGBA')
        points=[tuple(round(v/grid) for v in row) for row in struct.iter_unpack('<fff',read(pos))]
        indices=read(idx)
        for tri in struct.iter_unpack({5123:'<HHH',5125:'<III'}[idx['componentType']],indices):
            x,y,z=[points[i] for i in tri]
            u=[a-b for a,b in zip(y,x)]
            v=[a-b for a,b in zip(z,x)]
            if all(u[k]*v[k-1]==u[k-1]*v[k] for k in range(3)):
                raise ValueError('Сплющений трикутник '+node['name']+' '+str(tri))
        pos.update(componentType=5122,min=list(map(min,zip(*points))),max=list(map(max,zip(*points))))
        push(pos,b''.join(struct.pack('<hhhxx',*row) for row in points),8)
        directions=struct.iter_unpack('<fff',read(normal))
        push(normal,b''.join(struct.pack('<bbbx',*[round(v*127) for v in row]) for row in directions),4)
        normal.update(componentType=5120,normalized=True)
        push(paint,bytes((x+128)//257 for x, in struct.iter_unpack('<H',read(paint))))
        paint.update(componentType=5121,normalized=True)
        push(idx,indices)
    for name in ('extensionsUsed','extensionsRequired'):
        doc.setdefault(name,[]).append('KHR_mesh_quantization')
    doc['buffers'][0]['byteLength']=len(out)
    description=json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode()
    description+=b' '*(-len(description)%4)
    header=struct.pack('<4sIII4s',b'glTF',2,28+len(out)+len(description),len(description),b'JSON')
    path.write_bytes(header+description+struct.pack('<I4s',len(out),b'BIN\0')+out)


if __name__=='__main__':
    import sys
    for item in sys.argv[1:]:compact(item)
