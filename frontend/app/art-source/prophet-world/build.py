"""Build the prophet world.

    /Applications/Blender.app/Contents/MacOS/Blender -b -P build.py -- [scene ids]

Writes public/world/<id>.glb and src/pages/islam/world/places.ts.
Run several at once with --part, then once more with the id `none` to write places.ts.
Add --preview <folder> to also render a quick picture of each scene, or run
show('musa-sea') in Blender's Python console to open one for editing.
"""
import importlib
import hashlib
import json
import os
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent if '__file__' in globals() else Path(HERE)  # noqa: F821
sys.path.insert(0, str(HERE))
import bpy  # noqa: E402
import kit  # noqa: E402
import models  # noqa: E402
import palace  # noqa: E402
import places  # noqa: E402

importlib.reload(kit)
importlib.reload(models)
importlib.reload(palace)
importlib.reload(places)
APP = HERE.parents[1]
OUT = APP / 'public/world'


def make(p):
    s = kit.Scene(sum(map(ord, p['id'])))
    p['build'](s)
    places.around(s, p)
    assert not s.stack, p['id'] + ' left something pushed'
    return s


def show(key):
    make(next(p for p in places.PLACES if p['id'].endswith(key))).show(bpy)


def preview(p, s, folder):
    s.show(bpy)
    scene = bpy.context.scene
    cam = scene.camera
    eye, look = kit.Vector(p['eye']), kit.Vector(p['look'])
    cam.location = eye
    cam.rotation_mode = 'QUATERNION'
    cam.rotation_quaternion = (look - eye).to_track_quat('-Z', 'Y')
    cam.data.lens = 34
    cam.data.clip_end = 400
    for name in ('Cube',):
        if name in bpy.data.objects:
            bpy.data.objects[name].hide_render = True
    scene.render.engine = 'BLENDER_WORKBENCH'
    sh = scene.display.shading
    sh.light, sh.color_type, sh.show_shadows = 'STUDIO', 'VERTEX', True
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = 480, 300, 100
    scene.render.filepath = f"{folder}/{p['id']}.png"
    bpy.ops.render.render(write_still=True)


def main(args):
    folder, part = None, '--part' in args
    args = [a for a in args if a != '--part']
    if '--preview' in args:
        i = args.index('--preview')
        folder = args[i + 1]
        args = args[:i] + args[i + 2:]
    OUT.mkdir(parents=True, exist_ok=True)
    table = []
    state = json.loads((HERE / 'spots.json').read_text()) if (HERE / 'spots.json').exists() else {'rays': {}}
    for extra in sorted(HERE.glob('spots-*.json')) if not part else ():
        more = json.loads(extra.read_text())
        state['rays'].update(more.pop('rays')); state.update(more); extra.unlink()
    for p in places.PLACES:
        table.append({k: v for k, v in p.items() if k != 'build'})
        if args and p['id'] not in args:
            continue
        t = time.time()
        s = make(p)
        tris, size = s.export(OUT / f"{p['id'].lstrip('-')}.glb")
        web = lambda at: [round(at[0], 2), round(at[2], 2), round(-at[1], 2)]
        if hasattr(s, 'leaves'):
            state['leaves'], state['marks'] = [web(q) for q in s.leaves], [web(q) for q in s.marks]
        ray = places.RAYS.get(p['id'])
        if ray:
            state['rays'][p['id']] = web((ray[0], ray[1], ray[2] if len(ray) > 2 else s.height(ray[0], ray[1])))
        if folder:
            preview(p, s, folder)
        print(f"{p['id']:22} {tris:6} triangles {size // 1024:4} KB {time.time() - t:5.1f}s", flush=True)
    if part:        # several Blenders at once: the last run, without --part, gathers what they found
        keep = {k: v for k, v in state.items() if k != 'rays' and hasattr(s, 'leaves')}
        (HERE / f'spots-{os.getpid()}.json').write_text(json.dumps({**keep, 'rays': {k: state['rays'][k] for k in args if k in state['rays']}}))
        return
    (HERE / 'spots.json').write_text(json.dumps(state))
    for p in table:
        p['id'] = p['id'].lstrip('-')
        if p['id'] in state['rays']:
            p['ray'] = state['rays'][p['id']]
        if p['sky'] == 'cave':
            p['inside'] = True
        for k in ('eye', 'look'):
            x, y, z = p[k]
            p[k] = [x, z, -y]
    order = {}
    for p in table:
        order.setdefault(p['slug'], []).append(p)
    text = '/** Written by art-source/prophet-world/build.py. Edit places.py and build again. */\n'
    text += """export interface Place {
  id: string; slug: string; title: string; note: string; ref: string; chapter: string
  sky: 'day' | 'dawn' | 'dusk' | 'night' | 'storm' | 'cave' | 'deep'; weather: string; sound: string
  eye: [number, number, number]; look: [number, number, number]
  /** Where the ray of light stands for the prophet. */
  ray?: [number, number, number]
  /** A room or a cave, seen only from the front. */
  inside?: boolean
}

"""
    # The files are cached for a year, so their address changes when they do.
    files = hashlib.md5(b''.join(p.read_bytes() for p in sorted(OUT.glob('*.glb')))).hexdigest()[:8]
    text += f"export const VERSION = '{files}'\n\n"
    text += '/** The name leaves of the tree, and what stands around it, in the order of the prophets. */\n'
    text += 'export const LEAVES: [number, number, number][] = ' + json.dumps(state['leaves']) + '\n'
    text += 'export const MARKS: [number, number, number][] = ' + json.dumps(state['marks']) + '\n\n'
    text += 'export const TREE = ' + json.dumps(order.pop('')[0], ensure_ascii=False) + ' as unknown as Place\n\n'
    text += 'export const PLACES = {\n' + ''.join(
        f"  '{slug}': [\n" + ''.join('    ' + json.dumps(p, ensure_ascii=False) + ',\n' for p in ps) + '  ],\n'
        for slug, ps in order.items()) + '} as unknown as Record<string, Place[]>\n'
    (APP / 'src/pages/islam/world/places.ts').write_text(text)


if __name__ == '__main__' and '--' in sys.argv:
    main(sys.argv[sys.argv.index('--') + 1:])
