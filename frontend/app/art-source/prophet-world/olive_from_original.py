"""Boil the original olive tree down to what the web needs: wood, one quad a leaf, and where each name hangs."""
import bpy,re,json,gzip,sys
from mathutils import Vector
# usage: blender -b -P olive_from_original.py -- FOLDER_WITH_tree.glb OUT.json.gz
S=sys.argv[-2].rstrip('/')+'/'; OUT=sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=S+'tree.glb')
def col(m):
    b=next((n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None); c=b.inputs['Base Color'].default_value; return [c[0],c[1],c[2]]
wood=[];leaves=[];names=[];shell=None
K=9.0
for o in bpy.data.objects:
    if o.type!='MESH': continue
    me=o.data; M=o.matrix_world; n=o.name
    if re.search('bole|bough|scaffold|lateral|Root flare|Fine root|ramule|petiole',n):
        ca=me.color_attributes[0] if me.color_attributes else None
        if 'ramule' in n and len(me.polygons)>40:
            m=o.modifiers.new('d','DECIMATE'); m.ratio=.45
            me=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        vs=[[round(x*K,3) for x in M@v.co] for v in me.vertices]
        me.calc_loop_triangles(); wood.append({'n':n,'v':vs,'f':[list(t.vertices) for t in me.loop_triangles]})
    elif 'foliage' in n:
        # connected pieces are single leaves
        adj=list(range(len(me.vertices)))
        def find(a):
            while adj[a]!=a: adj[a]=adj[adj[a]]; a=adj[a]
            return a
        at={}
        mi={}
        for p in me.polygons:
            for v in p.vertices: mi[v]=p.material_index
        for v in mi:
            k=(mi[v],)+tuple(round(x,5) for x in me.vertices[v].co)
            if k in at: adj[find(v)]=find(at[k])
            else: at[k]=v
        for p in me.polygons:
            r=find(p.vertices[0])
            for v in p.vertices[1:]:
                q=find(v); adj[q]=r
        g={}
        for p in me.polygons: g.setdefault(find(p.vertices[0]),[]).append(p)
        for ps in g.values():
            vv={v for p in ps for v in p.vertices}
            if len(vv)<5: continue
            pts=[M@me.vertices[v].co for v in vv]; c=sum(pts,Vector())/len(pts)
            a=max(pts,key=lambda q:(q-c).length); b=max(pts,key=lambda q:(q-a).length); ax=(b-a)
            if ax.length<.012: continue
            w=max(pts,key=lambda q:((q-c)-ax*((q-c).dot(ax)/ax.length_squared)).length); wv=(w-c)-ax*((w-c).dot(ax)/ax.length_squared)
            mat=me.materials[ps[0].material_index]; mn=mat.name
            if 'lamina' not in mn and 'reverse' not in mn and 'Olives' not in mn: continue
            leaves.append([[round(x*K,2) for x in a],[round(x*K,2) for x in b],[round(x*K,2) for x in wv],[round(x,2) for x in col(mat)],int('Olives' in mn)])
    elif 'solid gilt leaf' in n or 'enamel field' in n:
        i=int(n[:2]); bb=[M@Vector(c) for c in o.bound_box]
        if 'enamel' in n:
            names.append([i]+[round(sum(b[k] for b in bb)/8*K,2) for k in range(3)]+[round(M.to_scale().x*K,3)])
            if i==6: shell=[[round(x,3) for x in v.co] for v in me.vertices]; print('enamel',len(shell),shell[:30])
print('wood tris',sum(len(w['f']) for w in wood),'leaves',len(leaves),'names',sorted(names)[:3])
import collections; print(collections.Counter(l[4] for l in leaves)); print([round(max(l[0][k] for l in leaves),1) for k in range(3)],[round(min(l[0][k] for l in leaves),1) for k in range(3)])
json.dump({'wood':wood,'leaves':leaves,'names':sorted(names)},gzip.open(OUT,'wt'),separators=(',',':'))
