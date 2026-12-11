import * as THREE from 'three'

/**
 * Per-prophet scenes for the vast shared world. The reference tree stays at
 * the origin; every prophet gets separate, generously spaced stations in his
 * own environment, on the ground, at readable relative sizes. No faces.
 */

export const PROPHET_SCENE_SLUGS = [
  'adam', 'idris', 'nuh', 'hud', 'salih', 'ibrahim', 'lut', 'ismail',
  'ishaq', 'yaqub', 'yusuf', 'ayyub', 'shuayb', 'musa', 'harun',
  'dhul-kifl', 'dawud', 'sulayman', 'ilyas', 'alyasa', 'yunus',
  'zakariyya', 'yahya', 'isa', 'muhammad',
] as const

export type ProphetSceneSlug = (typeof PROPHET_SCENE_SLUGS)[number]

type Vec3 = [number, number, number]
type BuildFn = (root: THREE.Group) => void

const MAT = {
  sand: new THREE.MeshStandardMaterial({ color: 0xc2a56c, roughness: 1 }),
  sandWarm: new THREE.MeshStandardMaterial({ color: 0xd8b77a, roughness: 1 }),
  grass: new THREE.MeshStandardMaterial({ color: 0x3f7a44, roughness: 0.95 }),
  grassDeep: new THREE.MeshStandardMaterial({ color: 0x245432, roughness: 0.95 }),
  earth: new THREE.MeshStandardMaterial({ color: 0x5b432b, roughness: 1 }),
  rock: new THREE.MeshStandardMaterial({ color: 0x6c665c, roughness: 0.98 }),
  rockDark: new THREE.MeshStandardMaterial({ color: 0x3c3b36, roughness: 0.98 }),
  stone: new THREE.MeshStandardMaterial({ color: 0xc8bda2, roughness: 0.92 }),
  stoneWarm: new THREE.MeshStandardMaterial({ color: 0xb79a6a, roughness: 0.9 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd4aa46, roughness: 0.35, metalness: 0.55 }),
  silver: new THREE.MeshStandardMaterial({ color: 0xd8e0df, roughness: 0.28, metalness: 0.55 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.95 }),
  cloth: new THREE.MeshStandardMaterial({ color: 0x315d4b, roughness: 0.95 }),
  wool: new THREE.MeshStandardMaterial({ color: 0xe7dfcf, roughness: 1 }),
  ember: new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.4, emissive: 0xff3b0a, emissiveIntensity: 1.3 }),
  flame: new THREE.MeshStandardMaterial({ color: 0xffb23f, roughness: 0.3, emissive: 0xff6a1a, emissiveIntensity: 2.1, transparent: true, opacity: 0.88 }),
  water: new THREE.MeshStandardMaterial({ color: 0x1f6d86, roughness: 0.12, metalness: 0.08, transparent: true, opacity: 0.82 }),
  moon: new THREE.MeshStandardMaterial({ color: 0xf3e7bf, roughness: 0.75, emissive: 0x332c18, emissiveIntensity: 0.15 }),
  sun: new THREE.MeshStandardMaterial({ color: 0xffc34f, roughness: 0.5, emissive: 0xffa533, emissiveIntensity: 1.2 }),
  idol: new THREE.MeshStandardMaterial({ color: 0x7e6a54, roughness: 0.95 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x4f8d43, roughness: 0.9 }),
  flower: new THREE.MeshStandardMaterial({ color: 0xd76b9f, roughness: 0.85 }),
}

function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, pos: Vec3, scale: Vec3 = [1, 1, 1], rot: Vec3 = [0, 0, 0], name = '') {
  const m = new THREE.Mesh(geometry, material.clone())
  m.position.set(...pos)
  m.scale.set(...scale)
  m.rotation.set(...rot)
  m.castShadow = true
  m.receiveShadow = true
  if (m.material instanceof THREE.MeshStandardMaterial) m.material.flatShading = true
  if (name) { m.name = name; m.userData.sceneTag = name }
  return m
}

function group(name: string, pos: Vec3 = [0, 0, 0]) {
  const g = new THREE.Group(); g.name = name; g.position.set(...pos); return g
}

function station(root: THREE.Group, pos: Vec3, name: string) {
  const g = group(name, pos); root.add(g); return g
}

function clearing(g: THREE.Group, radius = 12, material = MAT.grass) {
  const disc = mesh(new THREE.CylinderGeometry(radius, radius * 1.03, 0.08, 48), material, [0, 0.04, 0], [1, 1, 1], [0, 0, 0], `${g.name || 'scene'}-clearing`)
  disc.receiveShadow = true; disc.castShadow = false; g.add(disc); return disc
}

function tree(g: THREE.Group, pos: Vec3, scale = 1, kind: 'olive' | 'palm' | 'garden' = 'garden') {
  const tree = group('tree', pos); tree.scale.setScalar(scale); g.add(tree)
  const trunkH = kind === 'palm' ? 4.8 : 4.4
  tree.add(mesh(new THREE.CylinderGeometry(0.32, 0.62, trunkH, 12), MAT.wood, [0, trunkH / 2, 0], [1, 1, 1], [0, 0, kind === 'palm' ? 0.035 : 0]))
  // Small trunk striations + roots keep the silhouette from reading as a lollipop.
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2
    tree.add(mesh(new THREE.ConeGeometry(0.32, 0.8, 5), MAT.wood, [Math.cos(a) * 0.34, 0.22, Math.sin(a) * 0.34], [1, 1, 1], [0.2, a, 0]))
  }
  const canopyMat = kind === 'palm' ? MAT.leaf : kind === 'olive' ? MAT.grassDeep : MAT.grass
  if (kind === 'palm') {
    // Layered tapered fronds: a proper palm silhouette rather than cone spears.
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 + (i % 2 ? 0.12 : 0)
      const radial = i % 2 ? 0.38 : 0.55
      const y = trunkH + 0.05 + (i % 3) * 0.12
      const frond = mesh(new THREE.ConeGeometry(0.25, 3.25, 5), canopyMat, [Math.cos(a) * radial, y, Math.sin(a) * radial], [1, 1, 0.42], [Math.PI / 3.7 + (i % 3) * 0.08, -a, Math.sin(i * 1.7) * 0.12], 'palm-frond')
      tree.add(frond)
      tree.add(mesh(new THREE.SphereGeometry(0.14, 7, 5), canopyMat, [Math.cos(a) * 0.72, y - 0.32, Math.sin(a) * 0.72], [1.4, .4, 1.4]))
    }
  } else {
    const canopyY = trunkH + 0.7
    tree.add(mesh(new THREE.IcosahedronGeometry(1.85, 1), canopyMat, [0, canopyY, 0], [1.18, .92, 1.18], [0, 0, 0], 'canopy'))
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2
      tree.add(mesh(new THREE.IcosahedronGeometry(0.88 + (i % 3) * .1, 1), canopyMat, [Math.cos(a) * 1.05, canopyY - .35 + (i % 3) * .28, Math.sin(a) * 1.05], [1, .82, 1]))
    }
    if (kind === 'olive') {
      for (let i = 0; i < 12; i++) {
        const a = i * 2.39996
        tree.add(mesh(new THREE.SphereGeometry(.055, 7, 5), MAT.ember, [Math.cos(a) * 1.45, canopyY + Math.sin(a * 1.7) * .6, Math.sin(a) * 1.45], [1,1,1], [0,0,0], 'olive'))
      }
    }
  }
  return tree
}

function house(g: THREE.Group, pos: Vec3, scale = 1, accent: THREE.Material = MAT.stone) {
  const h = group('house', pos); h.scale.setScalar(scale); g.add(h)
  h.add(mesh(new THREE.BoxGeometry(4, 2.4, 4), MAT.stoneWarm, [0, 1.2, 0], [1, 1, 1], [0, 0, 0], 'house-walls'))
  h.add(mesh(new THREE.BoxGeometry(4.35, .18, 4.35), accent, [0, 2.42, 0], [1,1,1], [0,0,0], 'house-eaves'))
  h.add(mesh(new THREE.ConeGeometry(3.2, 2, 4), accent, [0, 3.4, 0], [1, 1, 1], [0, Math.PI / 4, 0], 'house-roof'))
  h.add(mesh(new THREE.BoxGeometry(4.02, 2.35, .08), MAT.wood, [0, 1.2, 2.01], [1,1,1],[0,0,0], 'house-paneling'))
  // A framed door, shuttered windows and a small porch; no depicted occupants.
  h.add(mesh(new THREE.BoxGeometry(0.9, 1.45, 0.12), MAT.wood, [0, 0.73, 2.04], [1, 1, 1], [0, 0, 0], 'door'))
  for (const x of [-1.25, 1.25]) {
    h.add(mesh(new THREE.BoxGeometry(.78,.76,.12), accent, [x,1.35,2.02],[1,1,1],[0,0,0], 'house-window'))
    h.add(mesh(new THREE.BoxGeometry(.54,.48,.08),MAT.silver,[x,1.35,2.08],[1,1,1],[0,0,0],'house-glass'))
  }
  h.add(mesh(new THREE.BoxGeometry(1.25,.12,.9),MAT.stone,[0,.06,2.55],[1,1,1],[0,0,0], 'house-step'))
  return h
}

function well(g: THREE.Group, pos: Vec3, scale = 1, name = 'well') {
  const w = group(name, pos); w.scale.setScalar(scale); g.add(w)
  w.add(mesh(new THREE.CylinderGeometry(1.25, 1.35, 1.4, 24, 1, true), MAT.rock, [0, 0.7, 0], [1, 1, 1], [0, 0, 0], `${name}-shaft`))
  w.add(mesh(new THREE.CylinderGeometry(1.32, 1.32, 0.18, 24), MAT.rockDark, [0, 0.1, 0], [1, 1, 1], [0, 0, 0], `${name}-base`))
  w.add(mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.12, 24), MAT.water, [0, 0.18, 0], [1, 1, 1], [0, 0, 0], `${name}-water`))
  // Outer masonry stones + a complete frame, lifting rope and bucket.
  for (let i = 0; i < 24; i++) {
    const a=i/24*Math.PI*2
    w.add(mesh(new THREE.BoxGeometry(.25,.32,.24),MAT.stone,[Math.cos(a)*1.32,.68,Math.sin(a)*1.32],[1,1,1],[0,a,0]))
  }
  for (const x of [-1.1,1.1]) w.add(mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), MAT.wood, [x, 1.4, 0], [1, 1, 1], [0, 0, 0], x < 0 ? `${name}-post-l` : `${name}-post-r`))
  w.add(mesh(new THREE.BoxGeometry(2.35,.12,.14),MAT.wood,[0,2.48,0],[1,1,1],[0,0,0], `${name}-frame`))
  w.add(mesh(new THREE.ConeGeometry(1.45, 1.0, 4), MAT.cloth, [0, 2.75, 0], [1, 1, 1], [0, Math.PI / 4, 0], `${name}-roof`))
  w.add(mesh(new THREE.CylinderGeometry(.035,.035,.55,7),MAT.rockDark,[0,1.65,0],[1,1,1],[0,0,0], `${name}-rope`))
  w.add(mesh(new THREE.BoxGeometry(.38,.3,.32),MAT.wood,[0,1.24,0],[1,1,1],[0,0,0], `${name}-bucket`))
  return w
}

function mountain(g: THREE.Group, pos: Vec3, scale: Vec3 = [4, 5, 4], name = 'mountain') {
  const m = mesh(new THREE.ConeGeometry(1, 1, 7), MAT.rock, pos, scale, [0, Math.PI / 5, 0], name); m.position.y = scale[1] / 2 + 0.02; g.add(m); return m
}

function idol(g: THREE.Group, pos: Vec3, scale = 1, name = 'idol') {
  const i = group(name, pos); i.scale.setScalar(scale); g.add(i)
  // Deliberately abstract devotional object: no head, body, silhouette or face.
  i.add(mesh(new THREE.BoxGeometry(0.9, .28, .9), MAT.stone, [0,.14,0],[1,1,1],[0,0,0], `${name}-base`))
  i.add(mesh(new THREE.CylinderGeometry(.28,.42,.65,8),MAT.idol,[0,.58,0],[1,1,1],[0,0,0], `${name}-plinth`))
  i.add(mesh(new THREE.OctahedronGeometry(.5,0),MAT.idol,[0,1.32,0],[1,1.35,1],[0,0,0], `${name}-form`))
  i.add(mesh(new THREE.TorusGeometry(.42,.055,7,24),MAT.gold,[0,1.32,0],[1,1,1],[Math.PI/2,0,0], `${name}-inlay`))
  i.add(mesh(new THREE.ConeGeometry(.18,.3,6),MAT.gold,[0,1.95,0],[1,1,1],[0,0,0], `${name}-finial`))
  return i
}

function sheep(g: THREE.Group, pos: Vec3, scale = 1, name = 'sheep') {
  const sh=group(name,pos); sh.scale.setScalar(scale); g.add(sh)
  sh.add(mesh(new THREE.SphereGeometry(.42,14,10),MAT.wool,[0,.62,0],[1.35,.82,.85],[0,0,0],`${name}-body`))
  for (let i=0;i<7;i++) { const a=i/7*Math.PI*2; sh.add(mesh(new THREE.SphereGeometry(.15,8,6),MAT.wool,[Math.cos(a)*.27,.72+(i%2)*.1,Math.sin(a)*.2],[1,1,1],[0,0,0])) }
  sh.add(mesh(new THREE.SphereGeometry(.22,12,8),MAT.stoneWarm,[.48,.75,0],[1,1.05,.85],[0,0,0],`${name}-head`))
  sh.add(mesh(new THREE.SphereGeometry(.07,7,5),MAT.rockDark,[.66,.76,.055],[1,1,1],[0,0,0],`${name}-ear`))
  sh.add(mesh(new THREE.BoxGeometry(.12,.45,.12),MAT.stoneWarm,[.48,.55,0],[1,1,1],[0,0,0],`${name}-neck`))
  for(const [x,z] of [[-.24,-.16],[-.24,.16],[.24,-.16],[.24,.16]] as [number,number][]) sh.add(mesh(new THREE.CylinderGeometry(.045,.05,.45,7),MAT.rockDark,[x,.22,z],[1,1,1],[0,0,0],`${name}-leg`))
  sh.add(mesh(new THREE.SphereGeometry(.09,8,6),MAT.rockDark,[-.44,.65,0],[1,1,1],[0,0,0],`${name}-tail`)); return sh
}

function kaaba(g: THREE.Group, pos: Vec3, scale = 1, name = 'kaaba') {
  const k = group(name, pos); k.scale.setScalar(scale); g.add(k)
  const kiswah = mesh(new THREE.BoxGeometry(3.4, 3.4, 3.4), MAT.rockDark, [0, 1.7, 0], [1, 1, 1], [0, 0.12, 0], `${name}-cube`); (kiswah.material as THREE.MeshStandardMaterial).color.setHex(0x080807); k.add(kiswah)
  k.add(mesh(new THREE.BoxGeometry(3.45, 0.38, 3.45), MAT.gold, [0, 1.15, 0], [1, 1, 1], [0, 0.12, 0], `${name}-kiswah-band`))
  k.add(mesh(new THREE.BoxGeometry(0.4, 0.7, 0.08), MAT.gold, [0, 1.75, 1.73], [1, 1, 1], [0, 0.12, 0], `${name}-hijab`))
  // Corner mounts + inscribed gold edging; no raster approximation or face.
  for (const x of [-1.7,1.7]) for (const z of [-1.7,1.7]) k.add(mesh(new THREE.BoxGeometry(.12,.12,.12),MAT.silver,[x,1.7,z],[1,1,1],[0,0,0]))
  for (const y of [.72,1.52,2.08]) k.add(mesh(new THREE.BoxGeometry(3.43,.035,3.43),MAT.gold,[0,y,0],[1,1,1],[0,.12,0]))
  k.add(mesh(new THREE.BoxGeometry(.025,1.15,.025),MAT.gold,[-.35,1.75,1.74],[1,1,1],[0,0,0], `${name}-inscription`))
  k.add(mesh(new THREE.BoxGeometry(.025,1.15,.025),MAT.gold,[.35,1.75,1.74],[1,1,1],[0,0,0]))
  return k
}

function mosque(g: THREE.Group, pos: Vec3, scale = 1, name = 'mosque') {
  const m = group(name, pos); m.scale.setScalar(scale); g.add(m)
  m.add(mesh(new THREE.BoxGeometry(12, 3, 8), MAT.stone, [0, 1.5, 0], [1, 1, 1], [0, 0, 0], `${name}-hall`))
  m.add(mesh(new THREE.SphereGeometry(2.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.gold, [0, 3, 0], [1, 1, 1], [0, 0, 0], `${name}-dome`))
  m.add(mesh(new THREE.BoxGeometry(2.3,.25,.25),MAT.stone,[0,5.25,0],[1,1,1],[0,0,0], `${name}-dome-finial`))
  for (const x of [-5.5,5.5]) for (const z of [-4.5,4.5]) {
    const side=x<0?'w':'e'; const tag=`${name}-minaret-${side}-${z<0?'n':'s'}`
    m.add(mesh(new THREE.CylinderGeometry(.42,.5,5.5,10), MAT.stone, [x, 2.75, z], [1, 1, 1], [0, 0, 0], `${name}-minaret`))
    m.add(mesh(new THREE.CylinderGeometry(.3,.3,.25,10),MAT.gold,[x,4.7,z],[1,1,1],[0,0,0],tag))
    m.add(mesh(new THREE.ConeGeometry(.62,1.15,8), MAT.gold, [x, 5.9, z], [1, 1, 1], [0, 0, 0], `${name}-cupola`))
  }
  for (let i=0;i<8;i++) { const a=i/8*Math.PI*2; m.add(mesh(new THREE.CylinderGeometry(.18,.22,3,8),MAT.stone,[Math.cos(a)*1.8,1.5,Math.sin(a)*1.8],[1,1,1],[0,0,0], `${name}-column`)) }
  m.add(mesh(new THREE.BoxGeometry(3, 0.3, 8), MAT.stone, [0, 0.15, 5.5], [1, 1, 1], [0, 0, 0], `${name}-courtyard`))
  m.add(mesh(new THREE.BoxGeometry(.8,.05,1.6),MAT.cloth,[0,.2,5.5],[1,1,1],[0,0,0], `${name}-mosaic`))
  return m
}

function cave(g: THREE.Group, pos: Vec3, scale = 1, name = 'cave') {
  const c = group(name, pos); c.scale.setScalar(scale); g.add(c)
  c.add(mesh(new THREE.SphereGeometry(4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.rock, [0, 0.2, 0], [1.5, 0.9, 1], [0, 0, 0], `${name}-arch`))
  // Separate dark recess + threshold, not a black slab across the entrance.
  c.add(mesh(new THREE.BoxGeometry(1.5, 1.4, .5), MAT.rockDark, [0,.72,3.1],[1,1,1],[0,0,0], `${name}-mouth`))
  c.add(mesh(new THREE.BoxGeometry(1.8,.12,.8),MAT.stone,[0,.06,3.8],[1,1,1],[0,0,0], `${name}-threshold`))
  for (let i=0;i<10;i++) { const a=i/10*Math.PI*2; c.add(mesh(new THREE.DodecahedronGeometry(.24+(i%3)*.1,0),MAT.rockDark,[Math.cos(a)*3.5,.12,Math.sin(a)*2.5],[1,1,.7],[0,a,0])) }
  return c
}

function fire(g: THREE.Group, pos: Vec3, scale = 1, name = 'fire') {
  const f = group(name, pos); f.scale.setScalar(scale); g.add(f)
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; f.add(mesh(new THREE.DodecahedronGeometry(0.22), MAT.rockDark, [Math.cos(a) * 1.5, 0.2, Math.sin(a) * 1.5])) }
  // Fire being started: wooden logs + sticks on the ground, flames rising in
  // the air, embers + sparks. No prophet figure, just authentic light/object.
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const log = mesh(new THREE.CylinderGeometry(.08,.11,1.45,8),MAT.wood,[Math.cos(a)*.88,.34,Math.sin(a)*.88],[1,1,1],[0,a+Math.PI/2,(i%3-1)*.12],`${name}-wood-log`); f.add(log); const stick=mesh(new THREE.CylinderGeometry(.035,.045,1.25,7),MAT.wood,[Math.cos(a+.3)*1.05,.12,Math.sin(a+.3)*1.05],[1,1,1],[0,a+.4,Math.PI/2],`${name}-stick`);f.add(stick) }
  const flame = mesh(new THREE.ConeGeometry(0.8, 2.2, 8), MAT.flame, [0, 1.45, 0], [1, 1, 1], [0, 0, 0], `${name}-flame`)
  flame.userData.anim = 'flame'; f.add(flame)
  for(let i=0;i<4;i++){ const inner=mesh(new THREE.ConeGeometry(.32,1.3,7),MAT.flame,[Math.sin(i*1.7)*.25,1.5,Math.cos(i*1.7)*.25],[1,1,1],[0,i*.5,Math.sin(i)*.12],`${name}-flame-inner`); inner.userData.anim='flame'; f.add(inner) }
  const ember = mesh(new THREE.SphereGeometry(0.45, 12, 8), MAT.ember, [0, 0.25, 0], [1, 0.3, 1], [0, 0, 0], `${name}-embers`); f.add(ember)
  for(let i=0;i<24;i++){ const a=i/24*Math.PI*2; const air=mesh(new THREE.SphereGeometry(.055,7,5),MAT.ember,[Math.cos(a)*.55,1.5+(i%4)*.45,Math.sin(a)*.55],[1,1,1],[0,0,0],`${name}-air-spark`); air.userData.anim='air-spark'; air.userData.sparkPhase=i; f.add(air) }
  return f
}

function ark(g: THREE.Group, pos: Vec3, scale = 1, name = 'ark-noah') {
  const a = group(name, pos); a.scale.setScalar(scale); g.add(a)
  // Layered hull + cabin + roof, waterline, rails, keel and mast. Keep a
  // restrained wooden ship silhouette; no people or angels.
  a.add(mesh(new THREE.BoxGeometry(8, 1.5, 3.2), MAT.wood, [0, 1.15, 0], [1, 1, 1], [0, 0, 0], `${name}-hull`))
  a.add(mesh(new THREE.CylinderGeometry(.05,1.35,3.2,4),MAT.wood,[4.02,1.1,0],[1,1,1],[0,0,Math.PI/2], `${name}-bow`))
  a.add(mesh(new THREE.BoxGeometry(4.5, 1.4, 2.5), MAT.stoneWarm, [-.3, 2.8, 0], [1, 1, 1], [0, 0, 0], `${name}-cabin`))
  a.add(mesh(new THREE.ConeGeometry(1.65,1.15,4),MAT.wood,[-.3,4.1,0],[1,1,1],[0,Math.PI/4,0], `${name}-cabin-roof`))
  a.add(mesh(new THREE.BoxGeometry(4.8,.12,2.7),MAT.silver,[-.3,3.52,0],[1,1,1],[0,0,0], `${name}-roof-lip`))
  a.add(mesh(new THREE.BoxGeometry(9, 0.3, 3.8), MAT.wood, [0, 0.45, 0], [1, 1, 1], [0, 0, 0], `${name}-deck`))
  a.add(mesh(new THREE.BoxGeometry(9.1,.08,.08),MAT.silver,[0,1.72,-1.58],[1,1,1],[0,0,0], `${name}-rail-s`))
  a.add(mesh(new THREE.BoxGeometry(9.1,.08,.08),MAT.silver,[0,1.72,1.58],[1,1,1],[0,0,0], `${name}-rail-n`))
  a.add(mesh(new THREE.BoxGeometry(.12, 3.2, 0.12), MAT.wood, [3.8, 3.4, 0], [1, 1, 1], [0, 0, 0], `${name}-mast`))
  for(let i=-3;i<=3;i++){ a.add(mesh(new THREE.BoxGeometry(.08,.7,3.25),MAT.rockDark,[i*1.1,.85,0],[1,1,1],[0,0,0], `${name}-plank`)) }
  return a
}

function oceanPatch(g: THREE.Group, pos: Vec3, radius = 30, name = 'ocean') {
  const w = mesh(new THREE.CylinderGeometry(radius, radius, 0.12, 72), MAT.water, pos, [1, 1, 1], [0, 0, 0], name); w.castShadow = false; w.receiveShadow = true; g.add(w); return w
}

function ants(g: THREE.Group, pos: Vec3, scale = 1, name = 'ants') {
  const a = group(name, pos); a.scale.setScalar(scale); g.add(a)
  // ant mound + two processions, one returning + some coming out
  a.add(mesh(new THREE.ConeGeometry(1.4, 1.1, 12), MAT.earth, [0, 0.55, 0], [1, 1, 1], [0, 0, 0], `${name}-mound`))
  a.add(mesh(new THREE.BoxGeometry(0.35, 0.4, 0.35), MAT.rockDark, [0, 1.1, 0], [1, 1, 1], [0, 0, 0], `${name}-entrance`))
  for (let line = 0; line < 2; line++) {
    for (let i = 0; i < 18; i++) {
      const t = i / 17
      const angle = line * Math.PI + t * 0.45
      const r = 1.5 + t * 9
      const ant = group(`${name}-ant`,[Math.cos(angle) * r, 0.1, Math.sin(angle) * r]); ant.scale.setScalar(.65); a.add(ant)
      ant.rotation.y=-angle + (line ? Math.PI : 0)
      ant.add(mesh(new THREE.SphereGeometry(.11,8,6),MAT.rockDark,[0,.1,0],[1.15,.75,1.15],[0,0,0], `${name}-ant-abdomen`))
      ant.add(mesh(new THREE.SphereGeometry(.075,7,5),MAT.rockDark,[.12,.13,0],[1,.8,.9],[0,0,0], `${name}-ant-thorax`))
      ant.add(mesh(new THREE.SphereGeometry(.055,7,5),MAT.rockDark,[.22,.14,0],[1,.8,.9],[0,0,0], `${name}-ant-head`))
      for(let leg=0;leg<6;leg++){ const side=leg%2?1:-1; const z=side*.055; ant.add(mesh(new THREE.CylinderGeometry(.008,.008,.2,4),MAT.rockDark,[.02+(Math.floor(leg/2)-1)*.055,.08,z],[1,1,1],[0,0,side*.45], `${name}-ant-leg`)) }
      ant.userData.antLine = line; ant.userData.antT = t
    }
  }
  // Two entrances + labels as objects, no depicted figures.
  a.add(mesh(new THREE.TorusGeometry(.12,.025,5,12),MAT.gold,[1.1,1.05,.2],[1,1,1],[0,0,0], `${name}-hole-gold`))
  return a
}

function serpentStick(g: THREE.Group, pos: Vec3, scale = 1, name = 'serpent') {
  const s = group(name, pos); s.scale.setScalar(scale); g.add(s)
  const stick=mesh(new THREE.CylinderGeometry(0.065, 0.085, 3.4, 8), MAT.wood, [0, 1.7, 0], [1, 1, 1], [0, 0, 0], `${name}-stick`); s.add(stick)
  // Rod-made snake made from layered bends + head; snake/stick states are
  // explicitly revealed during the repeated transformation animation.
  const snake = group(`${name}-snake`,[0,.12,.55]); snake.userData.anim='snake'; s.add(snake)
  for(let i=0;i<10;i++){ const a=i/10*Math.PI*1.55; snake.add(mesh(new THREE.SphereGeometry(.115-(i*.003),7,5),MAT.grassDeep,[Math.sin(a)*.48,1.05+Math.cos(a*.6)*.18,i*.035],[1,.85,1],[0,0,0])) }
  snake.add(mesh(new THREE.SphereGeometry(.15,9,6),MAT.grassDeep,[.48,1.02,.36],[1.15,.85,.9],[0,0,0], `${name}-snake-head`))
  snake.add(mesh(new THREE.ConeGeometry(.035,.14,5),MAT.gold,[.6,.99,.39],[1,1,1],[0,0,Math.PI/2], `${name}-snake-tongue`))
  return s
}

function makeStation(root: THREE.Group, slug: string, pos: Vec3, fill: BuildFn) {
  const s = station(root, pos, `${slug}-scene`); s.userData.prophetScene = slug; s.userData.sceneTag = `${slug}-scene`; fill(s); return s
}

/* ----------------------------------------------------------- scene kits */

function adamScene(root: THREE.Group) {
  // Signature: one centre divided into paradise (left) + early earth (right).
  // The original Tree of the Prophets remains the untouched shared centre.
  const garden = makeStation(root, 'adam', [0,0,0], (s) => {
    clearing(s, 34, MAT.grass);
    const paradise=station(s,[-18,0,0],'adam-paradise-garden')
    tree(paradise,[-8,0,-8],1.1,'garden'); tree(paradise,[-11,0,9],1.05,'palm'); tree(paradise,[-4,0,12],.9,'garden'); tree(paradise,[-18,0,-4],.95,'garden')
    paradise.add(mesh(new THREE.BoxGeometry(1.8,.07,28),MAT.water,[0,.15,0],[1,1,1],[0,.1,0],'adam-river'))
    for (let i=0;i<14;i++) { const a=i*1.7; paradise.add(mesh(new THREE.SphereGeometry(.14,8,6),MAT.flower,[Math.cos(a)*4-10,.18,Math.sin(a)*4],[1,1,1],[0,0,0],'adam-garden-fruit')) }
    paradise.add(mesh(new THREE.SphereGeometry(0.32, 12, 8), MAT.leaf, [-4,.45,4], [1,1,1], [0,0,0], 'adam-fruit'))
    // Fruit name remains intentionally unspecified in the Qur'an; never "apple".
    // Separate forbidden/special tree + glowing fruit; it is not called apple.
    const special=tree(paradise,[-4,0,4],.95,'garden');special.name='adam-special-tree';special.userData.sceneTag='adam-special-tree';const glowingFruit=mesh(new THREE.SphereGeometry(.22,12,8),MAT.sun,[0,4.25,0],[1,1,1],[0,0,0],'adam-glowing-fruit');const gfm=glowingFruit.material as THREE.MeshStandardMaterial;gfm.emissive.setHex(0xffd072);gfm.emissiveIntensity=.8;special.add(glowingFruit)
    // First clay + life; rings of light pillars bow + one dark smoke stays;
    // ripple marks forgiveness + restoration. No human or angel body.
    const clay=mesh(new THREE.SphereGeometry(.45,14,10),MAT.earth,[0,.4,0],[1,.75,1],[0,0,0],'adam-clay');clay.position.y=.35;s.add(clay);s.add(mesh(new THREE.SphereGeometry(.48,12,8),MAT.sun,[0,.4,0],[1,.75,1],[0,0,0], 'adam-life-glow')); const lifeGlow=s.getObjectByName('adam-life-glow') as THREE.Mesh;(lifeGlow.material as THREE.MeshStandardMaterial).transparent=true;(lifeGlow.material as THREE.MeshStandardMaterial).opacity=.25;(lifeGlow.material as THREE.MeshStandardMaterial).emissive.setHex(0xffe3a0);(lifeGlow.material as THREE.MeshStandardMaterial).emissiveIntensity=.8
    const pillars=group('adam-light-pillars',[0,0,0]);s.add(pillars);for(let i=0;i<12;i++){const a=i/12*Math.PI*2;const pillar=mesh(new THREE.CylinderGeometry(.08,.12,3.2,8,1,true),MAT.silver,[Math.cos(a)*3.5,1.55,Math.sin(a)*3.5],[1,1,1],[0,0,0], `adam-light-pillar`);const pm=pillar.material as THREE.MeshStandardMaterial;pm.transparent=true;pm.opacity=.55;pm.emissive.setHex(0xfff4d0);pm.emissiveIntensity=.45;pillars.add(pillar)}const smoke=mesh(new THREE.ConeGeometry(.45,2.8,8),MAT.rockDark,[4,1.3,0],[1,1,1],[0,0,0],'adam-dark-smoke');const sm=smoke.material as THREE.MeshStandardMaterial;sm.transparent=true;sm.opacity=.48;s.add(smoke);s.add(mesh(new THREE.TorusGeometry(2.5,.08,7,48),MAT.sun,[0,.05,0],[1,1,1],[Math.PI/2,0,0], 'adam-light-ripple'));s.add(mesh(new THREE.ConeGeometry(.08,.35,5),MAT.leaf,[0,.35,2.3],[1,1,1],[0,0,0], `adam-tiny-sprout`));(s.getObjectByName('adam-tiny-sprout') as THREE.Mesh).position.y=.2
  })
  const earlyEarth = station(root,[0,0,0],'adam-early-earth'); earlyEarth.userData.prophetScene='adam'; earlyEarth.userData.sceneTag='adam-early-earth';
  // Early earth fills the other half of the SAME split world.
  for (let i=0;i<7;i++) { const a=i/7*Math.PI*2; tree(earlyEarth,[14+Math.cos(a)*7,0,Math.sin(a)*7],.7+.1*(i%3),i%3===0?'palm':'garden') }
  tree(earlyEarth,[25,0,11],.85,'palm'); tree(earlyEarth,[25,0,-12],.8,'garden')
  for (let i=0;i<12;i++) { const a=i*2.39996; earlyEarth.add(mesh(new THREE.ConeGeometry(.12,.3,5),MAT.leaf,[12+Math.cos(a)*4,.15,Math.sin(a)*4],[1,1,1],[0,a,0],'adam-sunrise-sprout')) }
  mountain(earlyEarth,[30,0,-18],[8,8,8],'adam-hill'); earlyEarth.add(mesh(new THREE.SphereGeometry(0.55, 12, 8), MAT.sandWarm, [16,.4,5], [1.8,.5,1.4], [0,0,0], 'adam-stone'))
  const sunRay=mesh(new THREE.SphereGeometry(.7,12,8),MAT.sun,[22,5,0],[1,1,1],[0,0,0],'adam-first-sunrise'); sunRay.position.y=5; earlyEarth.add(sunRay)
  void garden
}

function idrisScene(root: THREE.Group) { makeStation(root,'idris',[42,0,34],(s)=>{
  clearing(s,18,MAT.grassDeep); mountain(s,[-12,0,-10],[7,5,7],'idris-hill'); tree(s,[-8,0,7],1.05,'olive'); const workshop=house(s,[7,0,8],.75,MAT.stone); workshop.name='idris-workshop'; workshop.userData.sceneTag='idris-workshop'
  s.add(mesh(new THREE.BoxGeometry(1.5,1.05,1.15),MAT.stone,[-4,.55,4],[1,1,1],[0,.25,0],'idris-tablet'))
  s.add(mesh(new THREE.CylinderGeometry(.08,.12,1.45,8),MAT.silver,[-3,.75,4],[1,1,1],[0,0,Math.PI/2.8], 'idris-pen-of-light'))
  const bright=mesh(new THREE.SphereGeometry(.34,12,8),MAT.sun,[2,4.2,-3],[1,1,1],[0,0,0],'idris-star'); s.add(bright); const high=mesh(new THREE.SphereGeometry(.55,10,7),MAT.sun,[2,4.2,-3],[1,1,1],[0,0,0],'idris-high-station'); (high.material as THREE.MeshStandardMaterial).transparent=true; (high.material as THREE.MeshStandardMaterial).opacity=.18; s.add(high)
  // Constellation + script-like strokes in the sky, made of light only.
  const pts:number[]=[]; const stars=[[4,9,-12],[6,10,-11],[8,8.8,-12],[7,11,-10],[4.4,11.2,-9],[8,10.5,-13],[5.4,8.7,-9]]; for(let i=0;i<stars.length;i++){const p=stars[i];s.add(mesh(new THREE.SphereGeometry(.14,7,5),MAT.silver,[p[0],p[1],p[2]])); if(i){const q=stars[i-1];pts.push(q[0],q[1],q[2],p[0],p[1],p[2])}} const lines=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pts,3)),new THREE.LineBasicMaterial({color:0xe7d49a,transparent:true,opacity:.5}));lines.name='idris-constellation';s.add(lines); s.add(mesh(new THREE.SphereGeometry(.09,6,4),MAT.sun,[11,8,8],[1,1,1],[0,0,0],'idris-shooting-star'))
}) }
function hudScene(root: THREE.Group) { makeStation(root,'hud',[-42,0,34],(s)=>{
  clearing(s,19,MAT.sand); for(let i=0;i<16;i++){const a=i/16*Math.PI*2;s.add(mesh(new THREE.ConeGeometry(1.5,1,8),MAT.sandWarm,[Math.cos(a)*12,.4,Math.sin(a)*12],[1,.4,1],[0,a,0],'hud-dune'))} 
  // Great towers + halls; dark clouds + roaring sandstorm + untouched patch;
  // eroded tops + older carving; camels + golden hidden detail + haze.
  for(let i=0;i<4;i++){const a=i/4*Math.PI*2;s.add(mesh(new THREE.BoxGeometry(1.8,5.2,1.8),MAT.sandWarm,[Math.cos(a)*8,2.4,Math.sin(a)*8],[1,1,1],[0,a,0], `hud-tall-tower`));s.add(mesh(new THREE.BoxGeometry(3.2,.18,3.2),MAT.sand,[Math.cos(a)*8,5,Math.sin(a)*8],[1,1,1],[0,a,0], `hud-tower-top`))}for(let i=0;i<5;i++){s.add(mesh(new THREE.BoxGeometry(1.2,1.2,1.2),MAT.wood,[Math.cos(i*2.1)*6,.6,Math.sin(i*2.1)*6],[1,1,1],[0,i,0],'hud-tent'));s.add(mesh(new THREE.BoxGeometry(3,1.4,3),MAT.stone,[Math.cos(i*1.9)*10,.7,Math.sin(i*1.9)*10],[1,1,1],[0,i,0], `hud-hall`))} 
  // she-camel + caravan-like animal presence without figures
  const camel=mesh(new THREE.SphereGeometry(.45,10,7),MAT.sandWarm,[3,.8,3],[1.25,.6,.7],[0,0,0], `hud-camel`);s.add(camel); 
  const cloud=mesh(new THREE.SphereGeometry(4,14,8),MAT.rockDark,[10,5,-8],[1.3,.5,1],[0,0,0], `hud-dark-cloud`);const cm=cloud.material as THREE.MeshStandardMaterial;cm.transparent=true;cm.opacity=.5;s.add(cloud); 
  for(let i=0;i<35;i++){const a=i*2.39996;const p=mesh(new THREE.SphereGeometry(.06,5,4),MAT.sandWarm,[Math.cos(a)*(3+i%8),.5+(i%5)*.35,Math.sin(a)*(3+i%8)],[1,1,1],[0,0,0], `hud-sandstorm-particle`);s.add(p);}s.add(mesh(new THREE.CylinderGeometry(.5,.5,.15,16),MAT.sun,[15,.2,15],[1,1,1],[0,0,0], `hud-untouched-patch`));s.add(mesh(new THREE.BoxGeometry(.3,.3,.3),MAT.stone,[-3,.2,3],[1,1,1],[0,0,0], `hud-older-carving`));s.add(mesh(new THREE.BoxGeometry(.25,.25,.25),MAT.rockDark,[3,.2,-3],[1,1,1],[0,0,0], `hud-rock-wears-away`)); 
}) }
function salihScene(root: THREE.Group) { makeStation(root,'salih',[70,0,-42],(s)=>{
  clearing(s,18,MAT.sand); mountain(s,[-13,0,-9],[12,14,12],'salih-mountain'); const rock=mountain(s,[4,0,2],[5,9,5],'salih-cleft'); rock.rotation.y=.25; 
  // Rock-cut homes + carved thresholds + bird + cliff + shared well.
  for(let i=0;i<6;i++){const a=i/6*Math.PI*2;s.add(mesh(new THREE.BoxGeometry(.9,1.15,.15),MAT.rockDark,[Math.cos(a)*5.2-10,.58,Math.sin(a)*4.2-8],[1,1,1],[0,-a,0], `salih-doorway`));s.add(mesh(new THREE.BoxGeometry(1.05,1.32,.1),MAT.rock,[Math.cos(a)*5.3-10,.65,Math.sin(a)*4.3-8],[1,1,1],[0,-a,0], `salih-rock-cut-door`))} 
  well(s,[10,0,-5],.85,'salih-well'); const camel=group('she-camel',[9,0,7]);camel.userData.sceneTag='she-camel';s.add(camel); camel.add(mesh(new THREE.SphereGeometry(.55,14,9),MAT.sandWarm,[0,.85,0],[1.25,.65,.72],[0,0,0], `she-camel-body`));camel.add(mesh(new THREE.SphereGeometry(.32,12,8),MAT.sandWarm,[0,1.1,0],[1,1.1,1],[0,0,0], `she-camel-hump`));camel.add(mesh(new THREE.SphereGeometry(.22,11,7),MAT.sandWarm,[.48,1.05,0],[1,.9,.85],[0,0,0], `she-camel-head`));camel.add(mesh(new THREE.CylinderGeometry(.12,.18,.85,7),MAT.sandWarm,[.38,.65,0],[1,1,1],[0,0,.45], `she-camel-neck`));for(const side of [-1,1]){camel.add(mesh(new THREE.ConeGeometry(.05,.22,5),MAT.sandWarm,[.58,1.25,side*.09],[1,1,1],[0,0,-.35], `she-camel-ear`))}for(const [x,z] of [[-.32,-.2],[-.32,.2],[.32,-.2],[.32,.2]] as [number,number][])camel.add(mesh(new THREE.CylinderGeometry(.055,.06,.65,7),MAT.sandWarm,[x,.32,z],[1,1,1],[0,0,0], `she-camel-leg`));camel.add(mesh(new THREE.CylinderGeometry(.025,.04,.5,5),MAT.sandWarm,[-.52,.85,0],[1,1,1],[0,0,Math.PI/3], `she-camel-tail`)); 
  for(let i=0;i<8;i++){s.add(mesh(new THREE.SphereGeometry(.045,5,4),MAT.sand,[9+i*.35,.03,7.5+(i%2)*.15],[1,1,1],[0,0,0], `salih-camel-tracks`))} s.add(mesh(new THREE.TorusGeometry(1.2,.04,5,24),MAT.sandWarm,[14,.1,7],[1,1,1],[Math.PI/2,0,0], `salih-empty-spot`));s.add(mesh(new THREE.TorusGeometry(3,.05,5,48),MAT.rockDark,[9,.05,7],[1,1,1],[Math.PI/2,0,0], `salih-shockwave`)); const carved=mesh(new THREE.SphereGeometry(.2,8,5),MAT.gold,[-10,3.4,-8],[1.4,.6,1],[0,0,0], `salih-carved-bird`);s.add(carved); 
}) }

function ibrahimScene(root: THREE.Group) {
  // Three linked stations along one readable route; rotate/move to see each.
  makeStation(root,'ibrahim-fire',[48,0,-44],(s)=>{ clearing(s,14); const b=fire(s,[0,0,0],1.4,'ibrahim-fire'); b.userData.anim='fire-ignite'; const fallen1=idol(s,[-8,0,4],1,'ibrahim-fallen-idol'); fallen1.rotation.x=Math.PI/2; fallen1.position.y=.34; const fallen2=idol(s,[8,0,5],1,'ibrahim-fallen-idol-2'); fallen2.rotation.x=Math.PI/2; fallen2.position.y=.34
    const cool=mesh(new THREE.SphereGeometry(1.55,24,14),MAT.silver,[0,1.5,0],[1.15,1.25,1.15],[0,0,0],'ibrahim-cool-fire'); const cm=cool.material as THREE.MeshStandardMaterial; cm.color.setHex(0xb8eaff); cm.emissive.setHex(0x80d9ff); cm.emissiveIntensity=.75; cm.transparent=true; cm.opacity=.82; cool.visible=false; s.add(cool)
    const petals=group('ibrahim-cool-petals',[0,.1,0]); petals.visible=false; for(let i=0;i<18;i++){const a=i/18*Math.PI*2; const petal=mesh(new THREE.SphereGeometry(.14,8,6),MAT.silver,[Math.cos(a)*1.6,.4+(i%3)*.5,Math.sin(a)*1.6],[1,.35,1],[0,0,0]);const pm=petal.material as THREE.MeshStandardMaterial;pm.color.setHex(0xe1f8ff);pm.emissive.setHex(0xb6ecff);pm.emissiveIntensity=.8;petals.add(petal)} s.add(petals)
  })
  makeStation(root,'ibrahim-idols',[48,0,0],(s)=>{ clearing(s,16); idol(s,[-7,0,-5],1.2,'ibrahim-idol-1'); idol(s,[0,0,5],1.1,'ibrahim-idol-2'); idol(s,[7,0,-4],1.25,'ibrahim-idol-3'); s.add(mesh(new THREE.ConeGeometry(1,1.2,4),MAT.rockDark,[7,.6,-4],[.5,1,.5],[0,0,0],'ibrahim-destroyed-idol')); })
  makeStation(root,'ibrahim-kaaba',[48,0,44],(s)=>{ clearing(s,17); kaaba(s,[0,0,0],1.25,'ibrahim-kaba-full');
    // Halfway construction: lower walls + golden band + stones still being laid + scaffolding.
    const half=group('ibrahim-kaba-halfway',[-12,0,0]); half.userData.sceneTag='ibrahim-kaba-halfway'; s.add(half)
    for(let i=0;i<4;i++){ const wall=mesh(new THREE.BoxGeometry(i%2?3.4:.18,.85,i%2?.18:3.4),MAT.stone,[i===1?1.7:i===3?-1.7:0,.425,i===0?1.7:i===2?-1.7:0],[1,1,1],[0,.12,0], `ibrahim-kaba-halfway-wall`); half.add(wall); const band=mesh(new THREE.BoxGeometry(i%2?3.45:.22,.14,i%2?.22:3.45),MAT.gold,[i===1?1.7:i===3?-1.7:0,.5,i===0?1.7:i===2?-1.7:0],[1,1,1],[0,.12,0], `ibrahim-kaba-halfway-band`);half.add(band) }
    half.add(mesh(new THREE.CylinderGeometry(.06,.06,3.8,7),MAT.wood,[-1.8,1.9,0],[1,1,1],[0,0,.04], 'ibrahim-scaffold-l')); half.add(mesh(new THREE.CylinderGeometry(.06,.06,3.8,7),MAT.wood,[1.8,1.9,0],[1,1,1],[0,0,-.04], 'ibrahim-scaffold-r'))
    house(s,[10,0,7],.8); tree(s,[-10,0,-7],.8,'palm'); s.add(mesh(new THREE.TorusGeometry(7,.12,8,80),MAT.gold,[0,.04,0],[1,1,1],[Math.PI/2,0,0],'ibrahim-pilgrimage-path')); const ram=mesh(new THREE.IcosahedronGeometry(.5),MAT.stoneWarm,[4,.5,4]);ram.scale.set(1.2,.8,.7);ram.name='ibrahim-ram-offering';s.add(ram)
  })
}

function lutScene(root: THREE.Group) { makeStation(root,'lut',[78,0,42],(s)=>{
  clearing(s,18,MAT.sand); mountain(s,[-12,0,-12],[8,8,8],'lut-hill'); const h=house(s,[5,0,4],.9); h.userData.sceneTag='lut-walled-town'; h.name='lut-walled-town'
  // Walled town + unbroken doorway + lit threshold; consequences, no violence to people.
  for(let i=0;i<4;i++){ const a=i/4*Math.PI*2; const wall=mesh(new THREE.BoxGeometry(4.5,1.6,.25),MAT.stone,[Math.cos(a)*8,.8,Math.sin(a)*8],[1,1,1],[0,-a,0], `lut-town-wall`);s.add(wall) }
  const door=mesh(new THREE.BoxGeometry(.85,1.4,.1),MAT.wood,[5,.7,5.92],[1,1,1],[0,0,0],'lut-unbroken-doorway');s.add(door)
  const fallen=mesh(new THREE.BoxGeometry(4,.5,3),MAT.rockDark,[-5,.5,-5],[1,1,1],[0,0,.16],'lut-destroyed-settlement');s.add(fallen); s.add(mesh(new THREE.SphereGeometry(1.4,16,8),MAT.ember,[9,1.4,8],[1,.5,1],[0,0,0],'lut-smoke-fire'))
  for(let i=0;i<4;i++){ const x=i%2?-4:4; const z=i<2?-4:4; const lantern=mesh(new THREE.SphereGeometry(.14,9,7),MAT.sun,[x,1.1,z],[1,1,1],[0,0,0], `lut-lantern-${i}`); const lm=lantern.material as THREE.MeshStandardMaterial;lm.emissive.setHex(0xffb34d);lm.emissiveIntensity=1.3;s.add(lantern);s.add(mesh(new THREE.CylinderGeometry(.03,.04,1.1,6),MAT.rockDark,[x,.55,z])) }
  s.add(mesh(new THREE.TorusGeometry(5,.1,6,48),MAT.sun,[0,.08,0],[1,1,1],[Math.PI/2,0,0], 'lut-lantern-path'))
  const inverted=mesh(new THREE.BoxGeometry(4,.5,3),MAT.rockDark,[5,-.25,7],[1,1,1],[Math.PI,0,.16],'lut-inverted-town');s.add(inverted); inverted.visible=false
  for(let i=0;i<16;i++){ const pebble=mesh(new THREE.DodecahedronGeometry(.18,0),MAT.rockDark,[(i%4-1.5)*4,1+(i%3)*.4,(Math.floor(i/4)-1.5)*4],[1,1,1],[0,i,0], `lut-falling-stone`);s.add(pebble);pebble.userData.anim='lut-stones'; }
}) }
function ismailScene(root: THREE.Group) { makeStation(root,'ismail',[78,0,0],(s)=>{ clearing(s,18,MAT.sandWarm); well(s,[0,0,0],1,'ismail-zamzam'); kaaba(s,[-12,0,8],.7,'ismail-kaba'); tree(s,[11,0,-7],1.1,'palm'); s.add(mesh(new THREE.ConeGeometry(1.3,.8,12),MAT.sandWarm,[8,.4,8],[1,.5,1],[0,0,0],'ismail-offering')) }) }
function ishaqScene(root: THREE.Group) { makeStation(root,'ishaq',[78,0,-42],(s)=>{
  clearing(s,18,MAT.grass); tree(s,[-12,0,0],1.3,'garden'); tree(s,[12,0,6],1.1,'garden'); tree(s,[8,0,-9],.85,'palm'); 
  // Tent + table + fire; guests shown as three lights, never people.
  const tent=mesh(new THREE.ConeGeometry(3.2,3.4,4,1,true),MAT.cloth,[0,1.65,-5],[1,1,1],[0,Math.PI/4,0],'ishaq-tent');s.add(tent);s.add(mesh(new THREE.BoxGeometry(1.2,1.1,1.2),MAT.stone,[3,.55,-1],[1,1,1],[0,0,0], `ishaq-fire-pit`));const ishaqFire=fire(s,[3,0,-1],.45,'ishaq-fire');ishaqFire.traverse(o=>{if(o.name.endsWith('-air-spark'))o.visible=false}); 
  s.add(mesh(new THREE.BoxGeometry(2.4,.12,1.4),MAT.gold,[0,1.1,-4],[1,1,1],[0,0,0],'ishaq-table'));s.add(mesh(new THREE.SphereGeometry(.35,12,8),MAT.stoneWarm,[2,.5,-3],[1,1,1],[0,0,0], 'ishaq-calf'));s.add(mesh(new THREE.SphereGeometry(.18,10,7),MAT.wool,[-4,.3,-3],[1,1,1],[0,0,0], `ishaq-lamb`))
  for(let i=0;i<3;i++){const light=mesh(new THREE.SphereGeometry(.22,10,7),MAT.silver,[-1.2+i*1.2,.8,-7],[1,1,1],[0,0,0], `ishaq-light-${i}`);const m=light.material as THREE.MeshStandardMaterial;m.transparent=true;m.opacity=.55;m.emissive.setHex(0xfff4d0);m.emissiveIntensity=.7;s.add(light)}
  const star=mesh(new THREE.SphereGeometry(.35,12,8),MAT.sun,[0,5.3,-4],[1,1,1],[0,0,0],'ishaq-star');const sm=star.material as THREE.MeshStandardMaterial;sm.emissive.setHex(0xffd877);sm.emissiveIntensity=1;s.add(star); s.add(mesh(new THREE.BoxGeometry(3,.15,1.5),MAT.wood,[0,.3,5],[1,1,1],[0,.3,0],'ishaq-prayer-mat'))
}) }
function yaqubScene(root: THREE.Group) { makeStation(root,'yaqub',[104,0,42],(s)=>{
  clearing(s,18,MAT.grass); const tent=mesh(new THREE.ConeGeometry(3.4,3.3,4,1,true),MAT.cloth,[0,1.6,-4],[1,1,1],[0,Math.PI/4,0],'yaqub-tent');s.add(tent);tree(s,[-10,0,0],1.1);tree(s,[10,0,5],1.05,'palm'); 
  s.add(mesh(new THREE.BoxGeometry(1.4,.35,1.8),MAT.cloth,[3,.25,4],[1,1,1],[0,.25,0],'yaqub-shirt'));s.add(mesh(new THREE.BoxGeometry(1.4,.08,1.8),MAT.cloth,[0,4.1,0],[1,1,1],[0,0,0], `yaqub-shirt-on-branch`)); 
  const shirtOnBranch=s.getObjectByName('yaqub-shirt-on-branch') as THREE.Mesh;shirtOnBranch.position.y=3; 
  // Caravan + shirt dust + twelve lamps + colour restoration; no depicted family.
  const caravan=group('yaqub-caravan',[12,0,4]);s.add(caravan);for(let i=0;i<4;i++){caravan.add(mesh(new THREE.BoxGeometry(.7,.5,1),MAT.sandWarm,[0,.65,i*1.2],[1,1,1],[0,0,0], `yaqub-caravan-camel`));caravan.add(mesh(new THREE.BoxGeometry(.5,.12,.6),MAT.cloth,[0,1.1,i*1.2],[1,1,1],[0,0,0], `yaqub-caravan-goods`))}
  const cloud=mesh(new THREE.SphereGeometry(3,16,8),MAT.sandWarm,[10,1.8,0],[1.3,.45,1],[0,0,0],'yaqub-dust-cloud');const clm=cloud.material as THREE.MeshStandardMaterial;clm.transparent=true;clm.opacity=.28;s.add(cloud); 
  const lamps=group('yaqub-lamps',[0,0,0]);s.add(lamps);for(let i=0;i<12;i++){const a=i/12*Math.PI*2;const lamp=mesh(new THREE.SphereGeometry(.12,8,6),MAT.sun,[Math.cos(a)*5,.65,Math.sin(a)*5-4],[1,1,1],[0,0,0], `yaqub-lamp`);const lm=lamp.material as THREE.MeshStandardMaterial;lm.emissive.setHex(0xffd779);lm.emissiveIntensity=.7;lamps.add(lamp);lamps.add(mesh(new THREE.CylinderGeometry(.03,.045,.4,5),MAT.rockDark,[Math.cos(a)*5,.25,Math.sin(a)*5-4]))} 
  s.add(mesh(new THREE.CylinderGeometry(.2,.2,3,8),MAT.gold,[4,1.5,3],[1,1,1],[0,0,0],'yaqub-staff'))
}) }

function yusufScene(root: THREE.Group) {
  makeStation(root,'yusuf',[104,0,0],(s)=>{
    clearing(s,18,MAT.sandWarm); 
    // sun + moon bowing toward the well's honoured son; keep simple light objects.
    const sun=mesh(new THREE.SphereGeometry(2.1,24,12),MAT.sun,[-9,3.2,-8],[1,1,1],[0,0,0],'yusuf-sun'); sun.userData.anim='yusuf-bow-sun'; s.add(sun)
    const moon=mesh(new THREE.SphereGeometry(1.8,24,12,0,Math.PI*1.5),MAT.moon,[9,3.2,-8],[1,1,1],[0,0,.25],'yusuf-moon'); moon.userData.anim='yusuf-bow-moon'; s.add(moon)
    well(s,[0,0,4],1.25,'yusuf-well'); 
    const stars=group('yusuf-stars',[0,0,0]); for(let i=0;i<11;i++){const a=i/11*Math.PI*2; stars.add(mesh(new THREE.SphereGeometry(.22,10,8),MAT.silver,[Math.cos(a)*6,3+Math.sin(a)*.8,Math.sin(a)*6]))} s.add(stars)
    const thrown=mesh(new THREE.BoxGeometry(1.4,.35,1.4),MAT.wood,[4,.2,4],[1,1,1],[0,.2,0],'yusuf-thrown-into-well-cover'); s.add(thrown)
  })
  makeStation(root,'yusuf-egypt',[128,0,0],(s)=>{
    clearing(s,19,MAT.sand); s.add(mesh(new THREE.BoxGeometry(24,.08,18),MAT.water,[-10,.15,7],[1,1,1],[0,0,0], 'yusuf-river'))
    s.add(mesh(new THREE.ConeGeometry(7,9,4),MAT.sandWarm,[-8,4.5,-8],[1,1,1],[0,Math.PI/4,0],'yusuf-pyramid')); s.add(mesh(new THREE.ConeGeometry(5,7,4),MAT.sandWarm,[3,3.5,-10],[1,1,1],[0,Math.PI/4,0],'yusuf-pyramid-2'))
    // Granary + caravan + market stalls.
    const granary=mesh(new THREE.CylinderGeometry(1.2,1.5,3,12),MAT.stone,[8,1.5,2],[1,1,1],[0,0,0],'yusuf-granary');s.add(granary);s.add(mesh(new THREE.SphereGeometry(1.22,12,6,0,Math.PI*2,0,Math.PI/2),MAT.gold,[8,3,2],[1,1,1],[0,0,0], 'yusuf-granary-roof'))
    const caravan=group('yusuf-caravan',[6,0,6]);s.add(caravan);for(let i=0;i<4;i++){const camel=mesh(new THREE.BoxGeometry(.75,.55,1.1),MAT.sandWarm,[i*1.2,.65,0],[1,1,1],[0,0,0], `yusuf-caravan-camel`);caravan.add(camel)} s.add(mesh(new THREE.BoxGeometry(1,.25,.7),MAT.cloth,[4,1.1,5],[1,1,1],[0,0,0], 'yusuf-shirt-cloth'))
    const market=group('yusuf-market',[0,0,4]);s.add(market);for(let i=-1;i<=1;i++){market.add(mesh(new THREE.BoxGeometry(1.5,1.1,1),MAT.wood,[i*3,.55,0],[1,1,1],[0,0,0], `yusuf-market-stall`));market.add(mesh(new THREE.SphereGeometry(.1,7,5),MAT.gold,[i*3,1.3,.3],[1,1,1],[0,0,0], `yusuf-golden-corn`))}
  })
  makeStation(root,'yusuf-seven-cows',[154,0,0],(s)=>{ clearing(s,17,MAT.grass); s.add(mesh(new THREE.BoxGeometry(22,.07,12),MAT.water,[-4,.12,0],[1,1,1],[0,0,0], 'yusuf-seven-river')); for(let i=0;i<7;i++){ const fat=mesh(new THREE.SphereGeometry(.65,12,8),MAT.wool,[-8+i*1.6,.55,0],[1.2,.8,.8],[0,0,0], `yusuf-fat-cow`);s.add(fat); const thin=mesh(new THREE.SphereGeometry(.45,12,8),MAT.rockDark,[-8+i*1.6,.45,4],[1.1,.6,.65],[0,0,0], `yusuf-thin-cow`);s.add(thin)} })
}
function ayyubScene(root: THREE.Group) { makeStation(root,'ayyub',[104,0,-42],(s)=>{ clearing(s,16,MAT.grass); house(s,[5,0,4],.9); tree(s,[-8,0,-6],1.1); s.add(mesh(new THREE.CylinderGeometry(1,1,.1,24),MAT.water,[-4,.1,4],[1,1,1],[0,0,0],'ayyub-water')); s.add(mesh(new THREE.SphereGeometry(.35,12,8),MAT.sun,[3,1.2,0],[1,1,1],[0,0,0],'ayyub-restored-health')) }) }
function shuaybScene(root: THREE.Group) { makeStation(root,'shuayb',[130,0,42],(s)=>{
  clearing(s,18,MAT.sand); const left=mesh(new THREE.BoxGeometry(4,3,3),MAT.wood,[-6,1.5,0],[1,1,1],[0,0,0],'shuayb-market-l');const right=mesh(new THREE.BoxGeometry(4,3,3),MAT.wood,[6,1.5,0],[1,1,1],[0,0,0],'shuayb-market-r');s.add(left);s.add(right)
  // Simple stalls + cloth awnings + goods; no figures.
  for(const x of [-6,6]) { s.add(mesh(new THREE.BoxGeometry(3.5,.12,2.4),MAT.wood,[x,1.15,2.1],[1,1,1],[0,0,0], `shuayb-stall`)); s.add(mesh(new THREE.BoxGeometry(3.7,1.2,2.5),MAT.cloth,[x,3.1,.3],[1,1,1],[0,0,0], `shuayb-awning`)); for(let i=0;i<4;i++)s.add(mesh(new THREE.SphereGeometry(.16,7,5),MAT.gold,[x-1+i%2*.5,1.32,1.5+Math.floor(i/2)*.4],[1,1,1],[0,0,0], `shuayb-weight`)) }
  // Giant balance scales with two hanging pans + chains; correctable animation.
  const scales=group('shuayb-scales',[0,0,0]); s.add(scales); scales.add(mesh(new THREE.CylinderGeometry(.15,.25,2.6,9),MAT.gold,[0,1.3,0],[1,1,1],[0,0,0], 'shuayb-scales-stand'))
  const beam=mesh(new THREE.CylinderGeometry(.06,.06,4.6,8),MAT.gold,[0,2.55,0],[1,1,1],[0,0,Math.PI/2],'shuayb-scales-beam');scales.add(beam)
  for(const side of [-1,1]) { const pan=mesh(new THREE.CylinderGeometry(.62,.5,.16,16,1,true),MAT.gold,[side*2.15,1.45,0],[1,1,1],[0,0,0],side<0?'shuayb-scale-pan-l':'shuayb-scale-pan-r');scales.add(pan); scales.add(mesh(new THREE.CylinderGeometry(.025,.025,1,6),MAT.silver,[side*2.15,1.95,0],[1,1,1],[0,0,0], `shuayb-chain`)); for(let i=0;i<4;i++){const a=i/4*Math.PI*2;scales.add(mesh(new THREE.CylinderGeometry(.02,.02,1.1,5),MAT.silver,[side*2.15+Math.cos(a)*.4,1.9,Math.sin(a)*.4],[1,1,1],[0,0,.12], `shuayb-chain`))} scales.add(mesh(new THREE.SphereGeometry(.12,7,5),MAT.gold,[side*2.15,1.28,0],[1,1,1],[0,0,0], `shuayb-weight`)) }
  s.add(mesh(new THREE.CylinderGeometry(.2,.2,.1,16),MAT.gold,[0,.05,5],[1,1,1],[0,0,0], 'shuayb-coin')); s.add(mesh(new THREE.SphereGeometry(3.2,24,12,0,Math.PI*2,0,Math.PI/2),MAT.rockDark,[0,8,-5],[1.3,.45,1],[0,0,0], 'shuayb-dark-cloud')); 
}) }

function musaScene(root: THREE.Group) {
  makeStation(root,'musa-early',[-48,0,0],(s)=>{ clearing(s,15,MAT.grass);s.add(mesh(new THREE.BoxGeometry(16,.07,3),MAT.water,[0,.14,0],[1,1,1],[0,0,0], 'musa-river'));const basket=mesh(new THREE.CylinderGeometry(.5,.4,.5,12,1,true),MAT.wood,[0,.35,0],[1,1,1],[0,0,0],'musa-basket');s.add(basket);s.add(mesh(new THREE.CylinderGeometry(.52,.52,.06,12),MAT.wood,[0,.58,0],[1,1,1],[0,0,0], `musa-basket-lid`));tree(s,[8,0,-4],.8,'palm');tree(s,[-8,0,-5],.75); })
  makeStation(root,'musa-fire',[-48,0,48],(s)=>{ clearing(s,15,MAT.sand);mountain(s,[-10,0,-8],[8,8,8],'musa-burning-mountain');const bush=mesh(new THREE.SphereGeometry(.8,12,8),MAT.leaf,[4,.8,4],[1.2,.8,1],[0,0,0],'musa-burning-bush');s.add(bush);fire(s,[4,0,4],.5,'musa-burning-fire');s.add(mesh(new THREE.CylinderGeometry(.06,.08,3.4,8),MAT.wood,[0,1.7,0],[1,1,1],[0,0,.05], 'musa-staff')); })
  makeStation(root,'musa-parted-sea',[0,0,0],(s)=>{
    // Ocean surrounds the constant tree in the middle; a dry corridor opens
    // down; two high walls of water stand separated on either side. Generic
    // flood + unrelated props are suppressed by the engine for Musa.
    oceanPatch(s,[0,.02,0],44,'musa-ocean')
    s.add(mesh(new THREE.BoxGeometry(4,.05,24),MAT.sandWarm,[0,.12,0],[1,1,1],[0,0,0],'musa-dry-corridor'))
    const wallL=mesh(new THREE.BoxGeometry(1.3,12,24),MAT.water,[-6,6,0],[1,1,1],[0,0,0],'musa-parted-wall-left'); wallL.userData.anim='water-wall';s.add(wallL)
    const wallR=mesh(new THREE.BoxGeometry(1.3,12,24),MAT.water,[6,6,0],[1,1,1],[0,0,0],'musa-parted-wall-right'); wallR.userData.anim='water-wall';s.add(wallR)
    // Fish visible inside + crests + foam at the edges of both walls.
    for(let i=0;i<14;i++){ const z=(i%7-3)*3; const y=2+(i%4)*2.3; for(const side of [-1,1]) { const fish=mesh(new THREE.SphereGeometry(.18,8,6),MAT.silver,[side*6,y,z],[1.8,.55,.8],[0,0,side*.4], `musa-wall-fish-${i}`); s.add(fish); } }
    for(const side of [-1,1]) { for(let i=0;i<8;i++){ const foam=mesh(new THREE.SphereGeometry(.18,7,5),MAT.wool,[side*4.7,.25+(i%3)*.2,(i-3.5)*2.5],[1.4,.5,1],[0,0,0], `musa-wall-foam`);s.add(foam); } }
    // A second dry road marker + illuminated corridor keep the centre unmistakable.
    s.add(mesh(new THREE.BoxGeometry(.8,.04,23),MAT.silver,[0,.15,0],[1,1,1],[0,0,0], 'musa-dry-path-glow'))
    // Walls also release/fall on pursuers in consequence form (no people); in
    // the sustained story shot the parted corridor itself remains protected.
    for(let i=0;i<12;i++){const side=i%2?1:-1;const falling=mesh(new THREE.SphereGeometry(.18,7,5),MAT.water,[side*5.2,4+(i%4)*.6,(i-5)*1.8],[1,1,1],[0,0,0], i===0?'musa-walls-fall':`musa-walls-fall-${i}`);falling.visible=false;s.add(falling)}
    // small dry shore + offering space away from tree
    s.add(mesh(new THREE.ConeGeometry(4,.5,12),MAT.rock,[-32,.22,12],[1,.4,1],[0,0,0],'musa-shore'))
  })
  makeStation(root,'musa-tablets',[0,0,42],(s)=>{ clearing(s,12);mountain(s,[-7,0,0],[5,7,5],'musa-tablets-mountain');for(const side of [-1,1]){const tablet=mesh(new THREE.BoxGeometry(.7,1.8,.18),MAT.stone,[side*.42,1.25,0],[1,1,1],[0,0,side*-.08], `musa-tablet-${side<0?'left':'right'}`);s.add(tablet);for(let i=0;i<4;i++)s.add(mesh(new THREE.BoxGeometry(.35,.025,.025),MAT.gold,[side*.42,.85+i*.18,.11],[1,1,1],[0,0,0], `musa-tablet-marks`))} })
  makeStation(root,'musa-serpents',[48,0,0],(s)=>{ clearing(s,15); const center=serpentStick(s,[0,0,0],1.1,'musa-center-serpent'); const others=[]; for(let i=0;i<9;i++){const a=i/9*Math.PI*2; const sp=serpentStick(s,[Math.cos(a)*8,0,Math.sin(a)*8],.65,`musa-other-${i}`); sp.rotation.y=-a; sp.userData.anim='serpent-field'; sp.userData.baseX=sp.position.x;sp.userData.baseZ=sp.position.z;sp.userData.baseRotY=sp.rotation.y; others.push(sp)} center.userData.anim='serpent-fight'; center.userData.others=others; const swallowed=mesh(new THREE.SphereGeometry(.55,12,8),MAT.idol,[0,1.2,1.2],[1.4,.5,1],[0,0,0],'musa-swallowed-snake');s.add(swallowed); swallowed.visible=false })
  makeStation(root,'musa-pyramids',[48,0,42],(s)=>{ clearing(s,18,MAT.sand); s.add(mesh(new THREE.ConeGeometry(8,10,4),MAT.sandWarm,[-8,5,0],[1,1,1],[0,Math.PI/4,0],'musa-pyramid-1'));s.add(mesh(new THREE.ConeGeometry(6,8,4),MAT.sandWarm,[5,4,6],[1,1,1],[0,Math.PI/4,0],'musa-pyramid-2'));s.add(mesh(new THREE.ConeGeometry(4,5,4),MAT.sandWarm,[8,2.5,-7],[1,1,1],[0,Math.PI/4,0],'musa-pyramid-3'));tree(s,[-10,0,8],.7,'palm') })
}

function harunScene(root: THREE.Group) { makeStation(root,'harun',[130,0,0],(s)=>{
  clearing(s,17); mountain(s,[-13,0,-9],[8,10,8],'harun-mount'); const camp=mesh(new THREE.BoxGeometry(4,2.5,4),MAT.stone,[4,1.25,4],[1,1,1],[0,0,0],'harun-tent');s.add(camp); camp.name='harun-camp'; s.add(mesh(new THREE.BoxGeometry(5,.12,.12),MAT.sun,[-7,4,-8],[1,1,1],[0,0,Math.PI/2], 'harun-light-on-peak'))
  // Gold jewellery melting into a golden calf; purely abstract animal, no person.
  s.add(mesh(new THREE.BoxGeometry(1.4,.25,1.1),MAT.gold,[-4,.13,5],[1,1,1],[0,.3,0], 'harun-tablets')); s.add(mesh(new THREE.BoxGeometry(1.1,.15,.8),MAT.gold,[4,.1,-4],[1,1,1],[0,0,0], 'harun-melted-gold'))
  const calf=group('harun-golden-calf',[8,0,-4]); s.add(calf); calf.add(mesh(new THREE.SphereGeometry(.5,14,9),MAT.gold,[0,.65,0],[1.35,.78,.8],[0,0,0], `harun-calf-body`));calf.add(mesh(new THREE.SphereGeometry(.25,11,7),MAT.gold,[.5,.75,0],[1,.85,.85],[0,0,0], `harun-calf-head`));calf.add(mesh(new THREE.ConeGeometry(.05,.25,5),MAT.gold,[.5,.95,.08],[1,1,1],[0,0,0], `harun-calf-horn`));calf.add(mesh(new THREE.ConeGeometry(.05,.25,5),MAT.gold,[.5,.95,-.08],[1,1,1],[0,0,0], `harun-calf-horn`));for(const [x,z] of [[-.3,-.2],[-.3,.2],[.3,-.2],[.3,.2]] as [number,number][])calf.add(mesh(new THREE.CylinderGeometry(.04,.05,.55,6),MAT.gold,[x,.25,z]))
  const lantern=mesh(new THREE.SphereGeometry(.18,9,7),MAT.sun,[0,.8,2],[1,1,1],[0,0,0],'harun-lantern');const lm=lantern.material as THREE.MeshStandardMaterial;lm.emissive.setHex(0xffb43d);lm.emissiveIntensity=.8;s.add(lantern);s.add(mesh(new THREE.CylinderGeometry(.03,.04,.75,6),MAT.rockDark,[0,.4,2]))
}) }
function dhulKiflScene(root: THREE.Group) { makeStation(root,'dhul-kifl',[130,0,-42],(s)=>{ clearing(s,16); const hut=house(s,[5,0,4],1); hut.name='dhul-kifl-hut'; well(s,[-7,0,5],.9); s.add(mesh(new THREE.BoxGeometry(3,.2,2),MAT.gold,[4,1.2,-4],[1,1,1],[0,0,0],'dhul-kifl-scales'))
  const lamp=mesh(new THREE.SphereGeometry(.22,10,7),MAT.sun,[5,1.45,4],[1,1,1],[0,0,0],'dhul-kifl-lamp'); const m=lamp.material as THREE.MeshStandardMaterial;m.emissive.setHex(0xffd27a);m.emissiveIntensity=1.2;s.add(lamp);s.add(mesh(new THREE.CylinderGeometry(.05,.08,.45,7),MAT.rockDark,[5,.22,4],[1,1,1],[0,0,0], `dhul-kifl-lamp-stand`)); s.add(mesh(new THREE.SphereGeometry(.5,9,6),MAT.sun,[5,1.35,4],[1,1,1],[0,0,0], `dhul-kifl-lamp-glow`)); 
  const hidden=s.getObjectByName('dhul-kifl-lamp-glow') as THREE.Mesh; (hidden.material as THREE.MeshStandardMaterial).transparent=true; (hidden.material as THREE.MeshStandardMaterial).opacity=.15;
}) }
function dawudScene(root: THREE.Group) { makeStation(root,'dawud',[154,0,42],(s)=>{
  clearing(s,18); mountain(s,[-12,0,-9],[8,10,8],'dawud-mountain'); mountain(s,[12,0,-11],[6,7,6],'dawud-mountain-2'); s.add(mesh(new THREE.BoxGeometry(2,1.5,.2),MAT.gold,[4,1.3,4],[1,1,1],[0,0,0],'dawud-psalms')); 
  // Flocks + glorification + molten iron + chain mail + sling + helmet shadow
  // + mihrab; consequences on landscape only, no violence to people.
  for(let i=0;i<14;i++){const a=i/14*Math.PI*2;const bird=mesh(new THREE.SphereGeometry(.12,8,6),MAT.rockDark,[Math.cos(a)*9,3+(i%4)*.5,Math.sin(a)*7],[1.3,.75,1],[0,0,0], `dawud-bird`);s.add(bird);bird.userData.anim='dawud-bird';bird.userData.phase=i} 
  s.add(mesh(new THREE.CylinderGeometry(.8,.8,.3,16),MAT.ember,[-5,.18,5],[1,1,1],[0,0,0],'dawud-molten-iron'));s.add(mesh(new THREE.BoxGeometry(1.4,1.6,.12),MAT.silver,[-5,.9,5],[1,1,1],[0,0,0], `dawud-melted-gold-jewellery`));for(let i=0;i<10;i++){s.add(mesh(new THREE.TorusGeometry(.1,.02,5,12),MAT.silver,[3+(i%5)*.3,.1+Math.floor(i/5)*.12,5],[1,1,1],[Math.PI/2,0,0], `dawud-chainmail-ring`))} 
  const sling=mesh(new THREE.TorusGeometry(.65,.055,7,24,Math.PI*1.4),MAT.wood,[8,1.4,-4],[1,1,1],[Math.PI/2,0,0],'dawud-sling');s.add(sling);s.add(mesh(new THREE.SphereGeometry(.16,9,6),MAT.rockDark,[8,1.4,-4],[1,1,1],[0,0,0], 'dawud-sling-stone')); const arc=mesh(new THREE.SphereGeometry(.18,8,6),MAT.rockDark,[8,1.4,-4],[1,1,1],[0,0,0], `dawud-sling-arc`);s.add(arc); 
  const shadow=mesh(new THREE.CylinderGeometry(.8,1.1,.08,16),MAT.rockDark,[0,.08,9],[1.8,1,1],[0,0,0],'dawud-helmet-shadow');const shm=shadow.material as THREE.MeshStandardMaterial;shm.transparent=true;shm.opacity=.45;s.add(shadow); const mihrab=mesh(new THREE.BoxGeometry(1.5,1.4,.3),MAT.rockDark,[5,.7,-8],[1,1,1],[0,0,0],'dawud-mihrab');s.add(mihrab); 
}) }

function palace(g: THREE.Group, pos: Vec3, scale=1,name='palace') { return mosque(g,pos,scale,name); }

function sulaymanScene(root: THREE.Group) {
  makeStation(root,'sulayman',[154,0,0],(s)=>{
    clearing(s,25)
    palace(s,[0,0,-4],1.15,'sulayman-palace')
    const glassFloor=mesh(new THREE.CylinderGeometry(10,10,.15,64),MAT.silver,[0,.08,8],[1,1,1],[0,0,0],'sulayman-glass-courtyard'); const gfm=glassFloor.material as THREE.MeshStandardMaterial;gfm.transparent=true;gfm.opacity=.38;gfm.metalness=.12;gfm.roughness=.14;s.add(glassFloor)
    // Water beneath glass + copper shine + throne + staff + Saba + armies.
    s.add(mesh(new THREE.BoxGeometry(17,.08,17),MAT.water,[0,.02,8],[1,1,1],[0,0,0], 'sulayman-water-under-glass'))
    const throne=mesh(new THREE.BoxGeometry(4,1.4,2.4),MAT.gold,[0,.75,2],[1,1,1],[0,0,0],'sulayman-throne');s.add(throne);s.add(mesh(new THREE.BoxGeometry(4.2,2.4,.25),MAT.gold,[0,1.2,.75],[1,1,1],[0,0,0], `sulayman-throne-back`)); s.add(mesh(new THREE.BoxGeometry(4.3,.12,2.6),MAT.gold,[0,1.55,2],[1,1,1],[0,0,0], `sulayman-throne-canopy-lip`))
    const saba=mesh(new THREE.CylinderGeometry(1.4,1.8,.7,16),MAT.gold,[10,.35,-5],[1,1,1],[0,0,0],'sulayman-throne-of-saba');s.add(saba); s.userData.sabaAppeared=false
    const copper=mesh(new THREE.BoxGeometry(1.2,.7,.9),MAT.ember,[-10,.35,4],[1,1,1],[0,0,0],'sulayman-copper-shine');const cm=copper.material as THREE.MeshStandardMaterial;cm.color.setHex(0xb87333);cm.emissive.setHex(0x4a2108);cm.emissiveIntensity=.25;s.add(copper)
    const staff=mesh(new THREE.CylinderGeometry(.07,.09,4,8),MAT.gold,[-12,2,6],[1,1,1],[0,0,.08],'sulayman-staff');s.add(staff); s.add(mesh(new THREE.SphereGeometry(.12,8,6),MAT.gold,[-11.8,4.05,6],[1,1,1],[0,0,0], `sulayman-staff-end`))
    // Armies shown only as ranks of light, dust + flocks, never figures.
    const army=group('sulayman-marching-army',[0,0,18]);s.add(army);for(let row=0;row<3;row++)for(let i=0;i<12;i++){const light=mesh(new THREE.SphereGeometry(.09,7,5),MAT.silver,[i*1.3-7,.35+row*.15,row*1.2],[1,1,1],[0,0,0], `sulayman-army-light`);const am=light.material as THREE.MeshStandardMaterial;am.emissive.setHex(0xffd47b);am.emissiveIntensity=.5;army.add(light); if(i%3===0)army.add(mesh(new THREE.SphereGeometry(.3,8,6),MAT.sandWarm,[i*1.3-7,1.4+row*.25,row*1.2],[1,1,1],[0,0,0], `sulayman-army-flock`)) }
    const bird=group('sulayman-hoopoe',[8,3,-2]); bird.userData.anim='hoopoe'; s.add(bird)
    bird.add(mesh(new THREE.SphereGeometry(.45,14,10),MAT.sandWarm,[0,0,0],[1.3,.8,1],[0,0,0], `hoopoe-body`))
    bird.add(mesh(new THREE.SphereGeometry(.28,12,8),MAT.rockDark,[.5,.2,0],[1,.8,1],[0,0,0], `hoopoe-head`))
    bird.add(mesh(new THREE.ConeGeometry(.12,.35,6),MAT.gold,[.72,.15,0],[1,1,1],[0,0,Math.PI/2],'hoopoe-bill'))
    bird.add(mesh(new THREE.BoxGeometry(.1,.8,.2),MAT.rockDark,[0,.45,.2],[1,1,1],[0,0,.3],'hoopoe-crest'))
    // Extra wings, tail, legs + crest.
    bird.add(mesh(new THREE.SphereGeometry(.22,9,6),MAT.sandWarm,[-.1,.05,.3],[1.3,.25,1.1],[0,0,-.35], `hoopoe-wing-l`));bird.add(mesh(new THREE.SphereGeometry(.22,9,6),MAT.sandWarm,[-.1,.05,-.3],[1.3,.25,1.1],[0,0,.35], `hoopoe-wing-r`));bird.add(mesh(new THREE.ConeGeometry(.15,.55,5),MAT.rockDark,[-.48,.05,0],[1,1,1],[0,0,Math.PI/2], `hoopoe-tail`))
    for(const z of [-.14,.14])bird.add(mesh(new THREE.CylinderGeometry(.018,.018,.32,5),MAT.rockDark,[.12,-.25,z],[1,1,1],[0,0,.1], `hoopoe-leg`))
    // Fly out + back home, investigating what ants called about.
    const hoopoeHome=new THREE.Vector3(8,3,-2); bird.userData.home=hoopoeHome.toArray()
  })
  makeStation(root,'sulayman-ants',[184,0,24],(s)=>{ clearing(s,12); ants(s,[0,0,0],1.1,'sulayman-ants'); s.add(mesh(new THREE.TorusGeometry(1.3,.06,5,24),MAT.earth,[0,.05,0],[1,1,1],[Math.PI/2,0,0], 'sulayman-ants-hole-l')); s.add(mesh(new THREE.BoxGeometry(.16,.1,.16),MAT.gold,[4,.1,0],[1,1,1],[0,0,0], `sulayman-golden-ant`)) })
  // Hoopoe investigation scouts + ants returning/coming out are separate from
  // the palace but on the same ground; ants are animated per frame.
}

function ilyasScene(root: THREE.Group) { makeStation(root,'ilyas',[154,0,-42],(s)=>{
  clearing(s,17); mountain(s,[-12,0,-9],[8,10,8],'ilyas-mount'); const temple=mosque(s,[0,0,-4],.65,'ilyas-temple');temple.userData.sceneTag='ilyas-temple'; 
  const idolBal=idol(s,[5,0,4],1.2,'ilyas-bal');idolBal.userData.sceneTag='ilyas-bal'; // abstract Ba'l, no face
  const beam=mesh(new THREE.BoxGeometry(12,.12,.4),MAT.sun,[-2,2.8,4],[1,1,1],[0,0,0],'ilyas-sunrise-beam');const bm=beam.material as THREE.MeshStandardMaterial;bm.transparent=true;bm.opacity=.45;bm.emissive.setHex(0xffe0a0);bm.emissiveIntensity=.5;s.add(beam);s.add(mesh(new THREE.TorusGeometry(3.5,.06,7,48),MAT.silver,[5,.2,4],[1,1,1],[Math.PI/2,0,0], `ilyas-peace-ripple`)); s.add(mesh(new THREE.SphereGeometry(1,12,8),MAT.ember,[0,1,4],[1,.5,1],[0,0,0],'ilyas-altar-fire')); s.add(mesh(new THREE.CylinderGeometry(.15,.15,4,8),MAT.wood,[5,2,5],[1,1,1],[0,0,0],'ilyas-staff'));const swallow=mesh(new THREE.SphereGeometry(.16,8,6),MAT.silver,[-5,3.5,-4],[1.2,.8,1],[0,0,0], `ilyas-swallow`);s.add(swallow);swallow.userData.anim='flying-bird'; 
}) }
function alyasaScene(root: THREE.Group) { makeStation(root,'alyasa',[178,0,42],(s)=>{
  clearing(s,17,MAT.grass); const palm1=tree(s,[-7,0,0],1.15,'palm');palm1.name='alyasa-palm-1';const palm2=tree(s,[7,0,0],1.1,'palm');palm2.name='alyasa-palm-2';s.add(mesh(new THREE.BoxGeometry(16,.07,2.4),MAT.water,[0,.1,0],[1,1,1],[0,0,0], `alyasa-water`)); 
  s.add(mesh(new THREE.CylinderGeometry(.15,.15,4,8),MAT.wood,[-5,2,0],[1,1,1],[0,0,0],'alyasa-staff')); s.add(mesh(new THREE.SphereGeometry(.5,12,8),MAT.leaf,[4,.5,4],[1.8,.7,1.4],[0,0,0],'alyasa-restored-life')); house(s,[5,0,4],.8); 
  const light=mesh(new THREE.SphereGeometry(.18,9,7),MAT.sun,[0,3.8,0],[1,1,1],[0,0,0],'alyasa-lantern-of-light');const lm=light.material as THREE.MeshStandardMaterial;lm.transparent=true;lm.opacity=.55;lm.emissive.setHex(0xffe19a);lm.emissiveIntensity=.8;s.add(light); const heron=mesh(new THREE.SphereGeometry(.25,10,7),MAT.wool,[8,1.1,4],[1.3,.75,.9],[0,0,0],'alyasa-heron');s.add(heron); 
}) }
function yunusScene(root: THREE.Group) { makeStation(root,'yunus',[178,0,0],(s)=>{
  clearing(s,18,MAT.sand); oceanPatch(s,[0,0,0],24,'yunus-ocean'); 
  // Ship + lot + lots + huge fish + plankton + prayer + shore + gourd + city.
  const ship=mesh(new THREE.BoxGeometry(5,1.2,2.2),MAT.wood,[-12,.8,-5],[1,1,1],[0,.25,0],'yunus-ship');s.add(ship);s.add(mesh(new THREE.CylinderGeometry(.04,.04,3.5,6),MAT.wood,[-12.8,1.7,-5],[1,1,1],[0,0,.08], `yunus-ship-mast`));s.add(mesh(new THREE.SphereGeometry(.22,8,6),MAT.gold,[-12,.65,-5],[1,1,1],[0,0,0], `yunus-lot`)); 
  const whale=mesh(new THREE.SphereGeometry(4,32,18),MAT.rockDark,[0,.5,0],[1.55,.9,.85],[0,0,0],'yunus-whale');const wm=whale.material as THREE.MeshStandardMaterial;wm.color.setHex(0x184a5b);s.add(whale);s.add(mesh(new THREE.ConeGeometry(.65,1.5,6),MAT.rockDark,[6.2,.35,0],[1,1,1],[0,0,Math.PI/2], `yunus-whale-tail`));s.add(mesh(new THREE.ConeGeometry(.35,.8,6),MAT.rockDark,[0,.65,3.35],[1,1,1],[0,0,.2], `yunus-whale-fin`));s.add(mesh(new THREE.SphereGeometry(.12,7,5),MAT.silver,[-4,.75,1.8],[1,1,1],[0,0,0], `yunus-small-fish`))
  // Inside darkness + faint glowing plankton + rising prayer light.
  for(let i=0;i<24;i++){const a=i*2.39996;const r=(i%5)*.35;const plank=mesh(new THREE.SphereGeometry(.045,6,4),MAT.sun,[Math.cos(a)*r,.8+(i%4)*.35,Math.sin(a)*r],[1,1,1],[0,0,0], `yunus-plankton`);const pm=plank.material as THREE.MeshStandardMaterial;pm.transparent=true;pm.opacity=.45;pm.emissive.setHex(0x6fffd6);pm.emissiveIntensity=.5;s.add(plank);} 
  const prayer=mesh(new THREE.CylinderGeometry(.1,.25,5,10,1,true),MAT.sun,[0,3.2,0],[1,1,1],[0,0,0],'yunus-prayer-rising-light');const pm=prayer.material as THREE.MeshStandardMaterial;pm.transparent=true;pm.opacity=.32;pm.emissive.setHex(0xfff0b0);pm.emissiveIntensity=.7;s.add(prayer); 
  // Bare shore + quickly growing gourd + city lights on horizon + dawn.
  const shore=group('yunus-shore',[0,0,14]);s.add(shore);shore.add(mesh(new THREE.ConeGeometry(4,.6,12),MAT.rock,[0,.2,0],[1,.4,1],[0,0,0], `yunus-bare-shore`));const vine=mesh(new THREE.CylinderGeometry(.07,.1,4,7),MAT.leaf,[2,1.5,0],[1,1,1],[0,0,.22], `yunus-gourd-vine`);shore.add(vine);shore.add(mesh(new THREE.SphereGeometry(.8,12,8),MAT.leaf,[3.5,3.4,0],[1.2,1,1],[0,0,0], `yunus-gourd`));for(let i=0;i<18;i++){const a=i/18*Math.PI*2;const light=mesh(new THREE.SphereGeometry(.1,7,5),MAT.sun,[Math.cos(a)*10,.35,Math.sin(a)*6-2],[1,1,1],[0,0,0], `yunus-city-lights`);shore.add(light)} s.add(mesh(new THREE.ConeGeometry(1,.6,12),MAT.rockDark,[8,.3,4],[1,.3,1],[0,0,0],'yunus-still-light'))
}) }
function zakariyyaScene(root: THREE.Group) { makeStation(root,'zakariyya',[178,0,-42],(s)=>{
  clearing(s,18,MAT.grass); const hall=mesh(new THREE.BoxGeometry(4,2.4,4),MAT.stone,[4,1.2,-4],[1,1,1],[0,0,0],'zakariyya-prayer-hall');s.add(hall);s.add(mesh(new THREE.SphereGeometry(1.3,18,10,0,Math.PI*2,0,Math.PI/2),MAT.stone,[4,2.4,-4],[1.2,.5,1],[0,0,0], `zakariyya-mihrab-dome`)); 
  // Mihrab niche + lamp + fruit + old tree + light + three-day silence.
  const niche=mesh(new THREE.BoxGeometry(1.3,1.4,.3),MAT.rockDark,[4,.75,-1.8],[1,1,1],[0,0,0],'zakariyya-mihrab-niche');s.add(niche);s.add(mesh(new THREE.SphereGeometry(.65,12,8,0,Math.PI*2,0,Math.PI/2),MAT.stone,[4,1.4,-1.8],[1,1,1],[0,0,0], `zakariyya-niche-arch`)); 
  const lamp=mesh(new THREE.SphereGeometry(.22,10,7),MAT.sun,[4,1.65,-1.5],[1,1,1],[0,0,0],'zakariyya-lamp');const lm=lamp.material as THREE.MeshStandardMaterial;lm.emissive.setHex(0xffd27a);lm.emissiveIntensity=1;s.add(lamp);s.add(mesh(new THREE.CylinderGeometry(.04,.06,.45,7),MAT.rockDark,[4,1.25,-1.5],[1,1,1],[0,0,0], `zakariyya-lamp-stand`)); 
  const fruit=mesh(new THREE.CylinderGeometry(.5,.4,.8,14),MAT.gold,[-4,.45,4],[1,1,1],[0,0,0],'zakariyya-fruit-bowl');s.add(fruit);for(let i=0;i<8;i++){const a=i/8*Math.PI*2;s.add(mesh(new THREE.SphereGeometry(.12,8,6),MAT.leaf,[-4+Math.cos(a)*.25,.9,4+Math.sin(a)*.25],[1,1,1],[0,0,0], `zakariyya-fruit`))}tree(s,[8,0,5],1.25,'olive'); 
  const light=mesh(new THREE.SphereGeometry(.35,10,7),MAT.silver,[4,4,-4],[1,1,1],[0,0,0],'zakariyya-soft-light');const slm=light.material as THREE.MeshStandardMaterial;slm.transparent=true;slm.opacity=.45;slm.emissive.setHex(0xfff4d2);slm.emissiveIntensity=.5;s.add(light);s.add(mesh(new THREE.SphereGeometry(.12,7,5),MAT.silver,[-2,2.2,-3],[1,1,1],[0,0,0], `zakariyya-dust-in-beam`)); 
  s.add(mesh(new THREE.CylinderGeometry(.12,.12,3,8),MAT.wood,[-4,1.5,4],[1,1,1],[0,0,0],'zakariyya-staff')); s.add(mesh(new THREE.SphereGeometry(.4,12,8),MAT.leaf,[0,1.5,4],[1,1,1],[0,0,0],'zakariyya-offering'))
}) }
function yahyaScene(root: THREE.Group) { makeStation(root,'yahya',[202,0,42],(s)=>{
  clearing(s,17,MAT.grass); tree(s,[-9,0,-5],1.1);tree(s,[9,0,4],.95,'olive'); 
  // Child's wisdom: self-opening scroll + open book + peace + day cycle.
  const scroll=mesh(new THREE.CylinderGeometry(.12,.12,2.6,12),MAT.stoneWarm,[4,.55,3],[1,1,1],[0,0,Math.PI/2],'yahya-scroll');s.add(scroll);s.add(mesh(new THREE.BoxGeometry(1.5,.08,1.2),MAT.gold,[-4,.8,-4],[1,1,1],[0,.2,0], `yahya-open-book`));s.add(mesh(new THREE.BoxGeometry(.04,.15,1.1),MAT.stone,[-4,.86,-4],[1,1,1],[0,.2,0], `yahya-book-spine`)); 
  s.add(mesh(new THREE.CylinderGeometry(.15,.15,.5,12),MAT.water,[-5,.25,3],[1,1,1],[0,0,0],'yahya-water')); s.add(mesh(new THREE.BoxGeometry(4,.1,3),MAT.wood,[3,.1,0],[1,1,1],[0,0,0],'yahya-prayer-mat')); 
  const sun=mesh(new THREE.SphereGeometry(.45,12,8),MAT.sun,[0,5,-8],[1,1,1],[0,0,0],'yahya-sunrise');s.add(sun);const dusk=mesh(new THREE.SphereGeometry(.4,12,8),MAT.moon,[8,4,-8],[1,1,1],[0,0,0], `yahya-dusk`);s.add(dusk);const dawn=mesh(new THREE.SphereGeometry(.4,12,8),MAT.sun,[-8,3,-8],[1,1,1],[0,0,0], `yahya-dawn-again`);s.add(dawn); 
  const words=mesh(new THREE.SphereGeometry(.28,9,7),MAT.silver,[0,4.5,3],[1,1,1],[0,0,0],'yahya-words-of-peace');const wm=words.material as THREE.MeshStandardMaterial;wm.transparent=true;wm.opacity=.45;wm.emissive.setHex(0xfff0c2);wm.emissiveIntensity=.5;s.add(words);const dove=mesh(new THREE.SphereGeometry(.18,9,6),MAT.wool,[5,2,3],[1.2,.8,.9],[0,0,0],'yahya-white-dove');s.add(dove);dove.userData.anim='flying-bird'; 
}) }

function isaScene(root: THREE.Group) { makeStation(root,'isa',[202,0,0],(s)=>{
  clearing(s,18,MAT.grass); house(s,[4,0,4],1); s.add(mesh(new THREE.ConeGeometry(.6,1.6,4),MAT.stone,[-5,.8,-4],[1,1,1],[0,0,0],'isa-rock-pool')); s.add(mesh(new THREE.BoxGeometry(2,.05,1.4),MAT.cloth,[8,.1,0],[1,1,1],[0,0,0],'isa-carpet')); s.add(mesh(new THREE.SphereGeometry(.3,12,8),MAT.silver,[0,1.3,4],[1,1,1],[0,0,0],'isa-lamp')); 
  const palm=tree(s,[-9,0,5],.9,'palm');palm.name='isa-palm';palm.userData.sceneTag='isa-palm'; s.add(mesh(new THREE.BoxGeometry(.9,.07,.7),MAT.wood,[-9,4.4,5],[1,1,1],[0,.2,0],'isa-cradle')); for(let i=0;i<5;i++){const a=i/5*Math.PI*2;const d=mesh(new THREE.SphereGeometry(.07,7,5),MAT.gold,[-9+Math.cos(a)*.35,4.65,5+Math.sin(a)*.25],[1,1,1],[0,0,0], `isa-palm-date`);s.add(d)} 
  const pool=mesh(new THREE.BoxGeometry(.12,.12,3),MAT.water,[-9,.12,1],[1,1,1],[0,0,0], 'isa-stream');s.add(pool); s.add(mesh(new THREE.SphereGeometry(.1,7,5),MAT.leaf,[-9,.18,-1],[1,1,1],[0,0,0], `isa-stream-plant`))
  // Handful of clay forms + living birds in flight; one clay bird not yet alive.
  for(let i=0;i<6;i++){ const clay=mesh(new THREE.SphereGeometry(.14,9,7),MAT.stoneWarm,[2+i*.22,.55,-3],[1,1,1],[0,0,0], `isa-clay-bird-${i}`);s.add(clay); const bird=mesh(new THREE.SphereGeometry(.18,9,6),MAT.silver,[4+i*.35,2.3+(i%2)*.45,-3+i*.12],[1.3,.75,1],[0,0,0], `isa-living-bird-${i}`);s.add(bird); (bird.userData.anim='flying-bird');bird.userData.phase=i }
  const unborn=mesh(new THREE.SphereGeometry(.14,9,7),MAT.stoneWarm,[1.2,.55,-3],[1,1,1],[0,0,0],'isa-clay-bird-unborn');s.add(unborn)
  // Table + cradle + beam + gentle glow; no voice or person depicted.
  const table=mesh(new THREE.BoxGeometry(1.5,.12,1),MAT.gold,[4,1.1,4],[1,1,1],[0,0,0],'isa-table');s.add(table);s.add(mesh(new THREE.BoxGeometry(1.1,.7,.7),MAT.silver,[4,.35,4],[1,1,1],[0,0,0], `isa-table-support`));const cradle=mesh(new THREE.SphereGeometry(.32,12,8),MAT.silver,[4,1.45,4],[1,1,1],[0,0,0], `isa-cradle-glow`);const cm=cradle.material as THREE.MeshStandardMaterial;cm.transparent=true;cm.opacity=.45;cm.emissive.setHex(0xfff0c2);cm.emissiveIntensity=.5;s.add(cradle)
  const beam=mesh(new THREE.CylinderGeometry(.12,.35,5,10,1,true),MAT.silver,[4,4,4],[1,1,1],[0,0,0],'isa-beam');const bm=beam.material as THREE.MeshStandardMaterial;bm.transparent=true;bm.opacity=.18;bm.emissive.setHex(0xfff4d0);bm.emissiveIntensity=.5;s.add(beam);s.add(mesh(new THREE.BoxGeometry(1.2,.1,1.2),MAT.gold,[4,6,4],[1,1,1],[0,0,0], `isa-table-light`)); s.add(mesh(new THREE.BoxGeometry(.25,.25,.25),MAT.gold,[4,6.2,4],[1,1,1],[0,0,0], `isa-beam-source`))
}) }

function muhammadScene(root: THREE.Group) {
  makeStation(root,'muhammad-hira',[48,0,-44],(s)=>{ clearing(s,15); cave(s,[0,0,-4],1.25,'muhammad-hira-cave'); mountain(s,[0,4,-8],[10,12,10],'muhammad-hira-mount'); s.add(mesh(new THREE.BoxGeometry(1.5,.12,1.5),MAT.stone,[0,.06,4],[1,1,1],[0,0,0],'hira-seat')); s.add(mesh(new THREE.BoxGeometry(1,.15,1),MAT.silver,[0,1.2,-3.5],[1,1,1],[0,0,0],'hira-light-presence'))
    // Column of light + glowing revelation letters; no figure of any kind.
    const column=mesh(new THREE.CylinderGeometry(.18,.5,7,12,1,true),MAT.silver,[0,3.4,-3.5],[1,1,1],[0,0,0],'muhammad-revelation-column');const colm=column.material as THREE.MeshStandardMaterial;colm.transparent=true;colm.opacity=.24;colm.emissive.setHex(0xffedbd);colm.emissiveIntensity=.65;s.add(column)
    const letters=group('muhammad-revelation-letters',[0,1.4,-3.3]);s.add(letters);for(let i=0;i<16;i++){const stroke=mesh(new THREE.BoxGeometry(.05,.32+(i%3)*.08,.035),MAT.sun,[(i%4-1.5)*.22,(Math.floor(i/4)-1.5)*.22,0],[1,1,1],[0,0,(i%3-1)*.22], `muhammad-letter-stroke`);const lm=stroke.material as THREE.MeshStandardMaterial;lm.emissive.setHex(0xffdf93);lm.emissiveIntensity=.8;letters.add(stroke);letters.userData.anim='revelation-letters'} 
  })
  makeStation(root,'muhammad-makkah',[48,0,0],(s)=>{ clearing(s,20,MAT.sandWarm); kaaba(s,[0,0,0],1.15,'muhammad-kaba'); s.add(mesh(new THREE.TorusGeometry(8,.12,8,96),MAT.gold,[0,.04,0],[1,1,1],[Math.PI/2,0,0],'makkah-pilgrimage-ring')); s.add(mesh(new THREE.ConeGeometry(1.5,1,12),MAT.sandWarm,[8,.5,-4],[1,.5,1],[0,0,0],'makkah-hill')); s.add(mesh(new THREE.BoxGeometry(4,2,3),MAT.stone,[-9,1,5],[1,1,1],[0,0,0],'makkah-house')); s.add(mesh(new THREE.SphereGeometry(1.4,12,8),MAT.sun,[0,3,0],[1,1,1],[0,0,0], `muhammad-makkah-valley-light`)); const valleyLight=s.getObjectByName('muhammad-makkah-valley-light') as THREE.Mesh;if(valleyLight){const vm=valleyLight.material as THREE.MeshStandardMaterial;vm.transparent=true;vm.opacity=.28;vm.emissive.setHex(0xffd889);vm.emissiveIntensity=.8} })
  makeStation(root,'muhammad-madinah',[48,0,44],(s)=>{ clearing(s,18,MAT.grass); s.add(mesh(new THREE.BoxGeometry(1.5,1,1.5),MAT.stone,[0,.5,0],[1,1,1],[0,0,0],'madinah-first-mosque')); mosque(s,[0,0,0],1.35,'madinah-mosque'); tree(s,[10,0,8],.9,'olive'); tree(s,[-10,0,-7],.9,'palm'); house(s,[8,0,-8],.65); house(s,[-8,0,9],.65); s.add(mesh(new THREE.BoxGeometry(12,.06,.45),MAT.sun,[0,.08,-4],[1,1,1],[0,0,0],'muhammad-path-of-light')) })
}

const BUILDERS: Record<ProphetSceneSlug, BuildFn> = {
  adam: (r) => adamScene(r), idris: (r) => idrisScene(r), nuh: (r) => nuhScene(r), hud: (r) => hudScene(r), salih: (r) => salihScene(r), ibrahim: (r) => ibrahimScene(r), lut: (r) => lutScene(r), ismail: (r) => ismailScene(r), ishaq: (r) => ishaqScene(r), yaqub: (r) => yaqubScene(r), yusuf: (r) => yusufScene(r), ayyub: (r) => ayyubScene(r), shuayb: (r) => shuaybScene(r), musa: (r) => musaScene(r), harun: (r) => harunScene(r), 'dhul-kifl': (r) => dhulKiflScene(r), dawud: (r) => dawudScene(r), sulayman: (r) => sulaymanScene(r), ilyas: (r) => ilyasScene(r), alyasa: (r) => alyasaScene(r), yunus: (r) => yunusScene(r), zakariyya: (r) => zakariyyaScene(r), yahya: (r) => yahyaScene(r), isa: (r) => isaScene(r), muhammad: (r) => muhammadScene(r),
}

function nuhScene(root: THREE.Group) {
  // Nuh: tree remains at the origin in midst of open water; ark floats and
  // travels on a living surface; rain falls from above; lightning and rain
  // sound are tied to the same scene (WorldStage uses the Flood ambience).
  makeStation(root, 'nuh', [0, 0, 0], (s) => {
    oceanPatch(s, [0, 0.02, 0], 44, 'nuh-ocean')
    const ship = ark(s, [24, 0.28, 0], 1.35, 'nuh-ark'); ship.userData.anim = 'nuh-ark'; ship.rotation.y = -0.35
    // separate dry place + offering shore at edge, all on ground
    s.add(mesh(new THREE.ConeGeometry(4, .5, 12), MAT.rock, [-34, .22, 16], [1, .4, 1], [0, 0, 0], 'nuh-land'))
    // Falling rain as line segments; separate flood/ground fountains + shore.
    const count = 360; const pos = new Float32Array(count * 6)
    for (let i = 0; i < count; i++) { const x=(Math.random()-.5)*70;const z=(Math.random()-.5)*70;const y=Math.random()*22+1; pos[i*6]=x;pos[i*6+1]=y;pos[i*6+2]=z;pos[i*6+3]=x+.25;pos[i*6+4]=y-.65;pos[i*6+5]=z }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xb9d6e5, transparent: true, opacity: .5, depthWrite: false })); rain.name = 'nuh-rain'; rain.userData.anim='nuh-rain'; s.add(rain)
    for(let i=0;i<12;i++){const a=i/12*Math.PI*2;const fountain=mesh(new THREE.CylinderGeometry(.06,.12,2.4,6,1,true),MAT.water,[Math.cos(a)*18,1.2,Math.sin(a)*18],[1,1,1],[0,0,0], `nuh-ground-fountain`);(fountain.material as THREE.MeshStandardMaterial).transparent=true;(fountain.material as THREE.MeshStandardMaterial).opacity=.5;s.add(fountain)}
    // Jagged lightning in the air, periodically illuminating the whole scene.
    const pts=[0,10,0, -1.2,7.4,.4, -.5,5.7,-.2, .7,4.2,.5, -.2,2.2,.1, .5,.3,0];for(let i=0;i<pts.length;i+=3){pts[i]-=16;pts[i+2]-=12} const bolt = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pts,3)),new THREE.LineBasicMaterial({color:0xe6f4ff,transparent:true,opacity:.95})); bolt.name='nuh-lightning'; bolt.userData.anim='nuh-lightning'; bolt.visible=false; s.add(bolt); const light=mesh(new THREE.SphereGeometry(.25,8,6),MAT.sun,[-16,3,-12],[1,1,1],[0,0,0], `nuh-lightning-glow`);light.visible=false;s.add(light); (light.userData.anim='nuh-lightning-glow')
  })
}

export function buildBaseScene(): THREE.Group {
  const root=group('vast-base-stations')
  // All shared landmarks are separate, spaced stations on the vast ground,
  // away from the constant tree; nothing is packed into a miniature dish.
  kaaba(root,[34,0,-34],1.05,'base-kaaba')
  mosque(root,[34,0,34],1.05,'base-mosque')
  well(root,[-34,0,34],1.05,'base-well')
  tree(root,[-34,0,-34],1.1,'garden'); tree(root,[-52,0,-8],.95,'palm'); tree(root,[-48,0,12],.95,'olive')
  sheep(root,[-22,0,22],1,'base-sheep-1'); sheep(root,[-18,0,30],.9,'base-sheep-2'); sheep(root,[-30,0,28],.95,'base-sheep-3')
  house(root,[54,0,-4],.85,MAT.stone); house(root,[52,0,20],.75,MAT.stoneWarm)
  mosque(root,[70,0,0],1.05,'base-palace') // separate palace-style pavilion
  ark(root,[-52,.25,48],1,'base-ark'); mountain(root,[60,0,-50],[10,12,10],'base-mountain')
  // river + grassy banks, flowing water strip at its own streambed
  const river=mesh(new THREE.BoxGeometry(1.8,.06,46),MAT.water,[22,.04,0],[1,1,1],[0,.12,0],'base-river-water'); river.userData.anim='base-river'; root.add(river)
  // Scrollable flow texture + slow water shimmer; no static lake. 
  try {
    const cv=document.createElement('canvas'); cv.width=64; cv.height=64; const ctx=cv.getContext('2d')
    if(ctx){ ctx.fillStyle='#2d7f96'; ctx.fillRect(0,0,64,64); ctx.strokeStyle='rgba(255,255,255,.42)'; ctx.lineWidth=1.4; for(let i=-4;i<8;i++){ctx.beginPath();ctx.moveTo(0,i*10);ctx.bezierCurveTo(18,i*10-8,46,i*10+8,64,i*10);ctx.stroke();} }
    const flow=new THREE.CanvasTexture(cv); flow.colorSpace=THREE.SRGBColorSpace; flow.wrapS=THREE.RepeatWrapping; flow.wrapT=THREE.RepeatWrapping; flow.repeat.set(1,4); const rm=river.material as THREE.MeshStandardMaterial; rm.map=flow; rm.color.set(0xffffff); rm.transparent=true; rm.opacity=.88
  } catch { /* canvas unavailable */ }
  root.add(mesh(new THREE.BoxGeometry(2.6,.03,46),MAT.grassDeep,[22,.02,0],[1,1,1],[0,.12,0],'base-river-bank'))
  root.add(mesh(new THREE.ConeGeometry(5,7,4),MAT.sandWarm,[54,3.5,48],[1,1,1],[0,Math.PI/4,0],'base-pyramid'))
  return root
}

export function animateProphetScene(root: THREE.Object3D, slug: string, elapsed: number, _dt: number, reducedMotion = false) {
  const find = (name: string) => root.getObjectByName(name)
  const pulse = (v: number, speed: number, phase = 0) => Math.sin(v * speed + phase) * .5 + .5
  if (slug === 'nuh') {
    const ship = find('nuh-ark'); if (ship) { ship.position.y = .32 + Math.sin(elapsed*1.15)*.22; ship.position.z = Math.sin(elapsed*.22)*2.8; ship.position.x = 24 + Math.sin(elapsed*.16)*1.8; ship.rotation.z = Math.sin(elapsed*1.05)*.055; ship.rotation.y = -.35 + Math.sin(elapsed*.22)*.12 }
    const rain = find('nuh-rain') as THREE.LineSegments | undefined
    if (rain?.geometry) { const attr=(rain.geometry as THREE.BufferGeometry).attributes.position as THREE.BufferAttribute; const a=attr.array as Float32Array; for(let i=0;i<a.length;i+=6){ const fall=.42; a[i+1]-=fall;a[i+4]-=fall; if(a[i+4] < .1){ const x=(Math.random()-.5)*70;const z=(Math.random()-.5)*70;const y=20+Math.random()*4; a[i]=x;a[i+1]=y;a[i+2]=z;a[i+3]=x+.25;a[i+4]=y-.65;a[i+5]=z } } attr.needsUpdate=true }
    const bolt=find('nuh-lightning'); const glow=find('nuh-lightning-glow'); if(bolt){ const flash=!reducedMotion && pulse(elapsed,2.8)>.985; bolt.visible=flash; bolt.scale.y=.45+Math.sin(elapsed*17)*.15; if(glow)glow.visible=flash; const mat=(bolt as THREE.LineSegments).material as THREE.LineBasicMaterial;if(mat.opacity!==undefined)mat.opacity=flash?1:0; bolt.userData.flash=flash }
  } else if (slug === 'ibrahim') {
    const phase=(elapsed%18)/18
    const fire=find('ibrahim-fire'); const idols=find('ibrahim-idols'); const kaabaScene=find('ibrahim-kaaba')
    if(fire) fire.visible = phase < .38
    if(idols) idols.visible = phase > .25 && phase < .7
    if(kaabaScene) kaabaScene.visible = phase > .55
    const flame=find('ibrahim-fire-flame'); if(flame){ flame.scale.y=1+Math.sin(elapsed*8)*.12; flame.scale.x=1+Math.sin(elapsed*7)*.08 }
    const cool=find('ibrahim-cool-fire'); if(cool) cool.visible = phase > .25; if(cool){const m=(cool as THREE.Mesh).material as THREE.MeshStandardMaterial;if(m.emissiveIntensity!==undefined)m.emissiveIntensity=.55+.3*Math.sin(elapsed*2)} 
    const petals=find('ibrahim-cool-petals'); if(petals){petals.visible=phase>.25;petals.rotation.y=elapsed*.25;petals.position.y=.1+Math.sin(elapsed*.8)*.08}
    const inner=find('ibrahim-fire-flame-inner'); if(inner) inner.scale.setScalar(1+Math.sin(elapsed*11)*.09)
    find('ibrahim-fire')?.traverse((o)=>{ if(o.userData.anim==='air-spark'){ const phaseOffset=Number(o.userData.sparkPhase??0); o.position.y=1.3+((elapsed*.45+phaseOffset*.15)%2); o.position.x=Math.cos(phaseOffset+elapsed*.8)*.65;o.position.z=Math.sin(phaseOffset+elapsed*.8)*.65 } })
  } else if (slug === 'sulayman') {
    // Processions: ants return + emerge; army ranks march; hoopoe flies out
    // + returns with news; Saba + staff living details respond gently.
    root.traverse((o)=>{ if(o.userData.antLine===undefined || o.userData.antT===undefined) return; const line=Number(o.userData.antLine); const t=Number(o.userData.antT); const phase=(elapsed*.16 + t + (line?0.5:0)) % 1; const a=line*Math.PI + phase*.45; const r=1.5+phase*9; o.position.x=Math.cos(a)*r; o.position.z=Math.sin(a)*r; o.rotation.y=-a+(line?Math.PI:0); o.scale.setScalar(.85+Math.sin(elapsed*8+t*12)*.08) })
    const hoopoe=find('sulayman-hoopoe'); if(hoopoe){ const cycle=(elapsed%12)/12; const flying=cycle<.55; const out=flying?Math.sin(cycle/.55*Math.PI):1; hoopoe.position.y=3 + Math.sin(elapsed*2.1)*.35 + out*.8; hoopoe.position.x=8 + (flying?(1-Math.cos(cycle/.55*Math.PI))*6:Math.cos(elapsed*.8)*1.2); hoopoe.position.z=-2 + (flying?Math.sin(cycle/.55*Math.PI)*8:Math.sin(elapsed*.8)*1.2); hoopoe.rotation.y=Math.sin(elapsed*.8)*.35 }
    const army=find('sulayman-marching-army'); if(army){army.position.x=Math.sin(elapsed*.12)*.7;army.position.z=18-((elapsed*.22)%8)}
    const saba=find('sulayman-throne-of-saba'); if(saba){saba.scale.setScalar(.96+.04*Math.sin(elapsed*3));saba.rotation.y=Math.sin(elapsed*.4)*.04}
    const staff=find('sulayman-staff'); if(staff){staff.rotation.z=.08+Math.sin(elapsed*.7)*.025}
  } else if (slug === 'lut') {
    // Night escape → town lifts + flips + clay stones rain; consequences are
    // landscape only. One unbroken doorway remains in the escape station.
    const phase=(elapsed%14)/14; const fallen=find('lut-inverted-town'); const house=find('lut-walled-town'); const original=find('lut-destroyed-settlement'); if(fallen)fallen.visible=phase>.52;if(house)house.visible=phase<.55;if(original)original.visible=phase<.52
    if(fallen){ fallen.position.y=phase>.52?Math.min(2.4,(phase-.52)*8):0; fallen.rotation.x=phase>.52?Math.PI:0 }
    find('lut-falling-stone') && root.traverse(o=>{ if(o.name==='lut-falling-stone'){ const n=Number(o.userData.stoneN ?? (o.userData.stoneN=o.position.x)); o.position.y=phase>.5?Math.max(.12,6-((phase-.5)*12)+((n%4)*.2)):1; } })
  } else if (slug === 'shuayb') {
    // Cheating tips + honest measure becomes level; then storm + abandoned scale.
    const phase=(elapsed%12)/12; const scales=find('shuayb-scales'); if(scales){const beam=scales.getObjectByName('shuayb-scales-beam');if(beam){const tilt=phase<.45?Math.sin(phase*Math.PI*4)*.18:phase<.7?0:Math.sin(elapsed*2)*.03;beam.rotation.z=Math.PI/2+tilt} const panL=scales.getObjectByName('shuayb-scale-pan-l');const panR=scales.getObjectByName('shuayb-scale-pan-r');if(panL&&panR){panL.position.y=1.45+Math.sin(phase*Math.PI*4)*.18;panR.position.y=1.45-Math.sin(phase*Math.PI*4)*.18}}
    const cloud=find('shuayb-dark-cloud');if(cloud){cloud.position.y=phase>.55?Math.min(8,3+(phase-.55)*12):3;cloud.scale.setScalar(phase>.55?1.5:1)} 
  } else if (slug === 'dawud') {
    root.traverse(o=>{if(o.userData.anim==='dawud-bird'){const phase=Number(o.userData.phase??0);const t=elapsed*.18+phase;o.position.x=Math.cos(t)*9;o.position.z=Math.sin(t)*7;o.position.y=3+(phase%4)*.35+Math.sin(t*2)*.25;o.rotation.y=-t+Math.PI/2;o.rotation.z=Math.sin(t*4)*.12}});const stone=find('dawud-sling-stone');if(stone){const phase=(elapsed%4)/4;stone.position.x=8+Math.sin(phase*Math.PI)*2;stone.position.y=1.4+Math.sin(phase*Math.PI)*2;stone.position.z=-4+Math.cos(phase*Math.PI)*.5}const shadow=find('dawud-helmet-shadow');if(shadow){shadow.scale.setScalar(1+.03*Math.sin(elapsed*1.4));shadow.rotation.y=Math.sin(elapsed*.3)*.1}
  } else if (slug === 'ilyas') {
    const phase=(elapsed%12)/12;const beam=find('ilyas-sunrise-beam');if(beam)beam.scale.x=1+.08*Math.sin(elapsed*.7);const ripple=find('ilyas-peace-ripple');if(ripple)ripple.scale.setScalar(1+.08*Math.sin(elapsed*1.1));const swallow=find('ilyas-swallow');if(swallow){swallow.position.x=-5+Math.sin(elapsed*.4)*1;swallow.position.y=3.5+.25*Math.sin(elapsed*1.2);swallow.position.z=-4+Math.cos(elapsed*.4);swallow.rotation.y=Math.sin(elapsed*.4)*.3}
  } else if (slug === 'alyasa') {
    const light=find('alyasa-lantern-of-light');if(light){const phase=(elapsed%8)/8;light.position.x=-7+phase*14;light.position.z=0;light.position.y=3.8+Math.sin(elapsed*.8)*.08;light.scale.setScalar(1+.08*Math.sin(elapsed*1.3))}const heron=find('alyasa-heron');if(heron){heron.position.y=1.1+.12*Math.sin(elapsed*1.1);heron.position.x=8+Math.sin(elapsed*.3)*.4} 
  } else if (slug === 'salih') {
    const phase=(elapsed%12)/12;const camel=find('she-camel');if(camel){camel.position.x=9+Math.sin(elapsed*.12)*.4;camel.position.z=7+Math.cos(elapsed*.12)*.3;camel.rotation.y=Math.sin(elapsed*.15)*.05;camel.position.y=Math.sin(elapsed*2)*.025}const shock=find('salih-shockwave');if(shock){shock.scale.setScalar(1+((phase*4)%1)*.7);shock.rotation.z=elapsed*.03} 
  } else if (slug === 'hud') {
    const phase=(elapsed%14)/14;const storm=Math.sin(phase*Math.PI);root.traverse(o=>{if(o.name==='hud-sandstorm-particle'){const i=o.id%35;o.position.x+=.01+storm*.03;o.position.z+=.006;if(o.position.x>16)o.position.x=-16;if(o.position.z>16)o.position.z=-16}});const cloud=find('hud-dark-cloud');if(cloud){cloud.position.x=10-storm*4;cloud.scale.setScalar(1+storm*.25)} // tower erosion + untouched patch + seven days/eight nights represented by cycles
  } else if (slug === 'musa') {
    // Repeated transformation: sticks ↔ snakes; one serpent swallows all;
    // swallowed forms retreat + other snakes return to their staffs.
    const cycle=(elapsed%12)/12; const fighting=cycle>.2&&cycle<.72; const swallowing=cycle>.55&&cycle<.72
    const center=find('musa-center-serpent'); const swallowed=find('musa-swallowed-snake');
    if(swallowed){ swallowed.visible=fighting; const q=Math.max(0,Math.min(1,(cycle-.2)/.52)); swallowed.scale.setScalar(Math.max(.05,Math.sin(q*Math.PI)*.55+.3)); }
    if(center){ center.rotation.y=Math.sin(elapsed*1.8)*.18; center.rotation.z=Math.sin(elapsed*2.4)*.08 }
    for(let i=0;i<9;i++){
      const sp=find(`musa-other-${i}`); if(!sp) continue
      const snake=sp.getObjectByName(`musa-other-${i}-snake`); const stick=sp.getObjectByName(`musa-other-${i}-stick`); if(snake) snake.visible=fighting; if(stick) stick.visible=!fighting
      const baseX=Number(sp.userData.baseX ?? Math.cos(i/9*Math.PI*2)*8); const baseZ=Number(sp.userData.baseZ ?? Math.sin(i/9*Math.PI*2)*8); const baseRotY=Number(sp.userData.baseRotY ?? -(i/9*Math.PI*2))
      sp.rotation.z=fighting?Math.sin(elapsed*2.4+i)*.12:0; sp.rotation.y=baseRotY + (fighting ? Math.sin(elapsed*.5+i)*.03 : 0); sp.scale.setScalar(1)
      if(swallowing){ const q=Math.max(0,Math.min(1,(cycle-.55)/.17)); const retreat=1-q; sp.position.x=baseX*retreat; sp.position.z=baseZ*retreat } else { sp.position.x=baseX; sp.position.z=baseZ }
    }
    // The dry corridor + two high walls stay separated; inner waves + fish
    // keep moving without ever closing over the tree.
    const wallL=find('musa-parted-wall-left'); const wallR=find('musa-parted-wall-right'); if(wallL){wallL.scale.z=1;wallL.position.y=6+.14*Math.sin(elapsed*1.1);wallL.rotation.z=Math.sin(elapsed*.7)*.008} if(wallR){wallR.scale.z=1;wallR.position.y=6+.14*Math.sin(elapsed*1.1+1);wallR.rotation.z=Math.sin(elapsed*.7+1)*.008}
    root.traverse(o=>{ if(o.name.startsWith('musa-wall-fish-')){ const phase=Number(o.name.slice(-1)); const baseY=Number(o.userData.baseY ?? (o.userData.baseY=o.position.y)); o.position.y=baseY + Math.sin(elapsed*2+phase)*.12 } if(o.name.startsWith('musa-walls-fall')){const show=cycle>.72;o.visible=show;if(show){const baseY=Number(o.userData.fallBaseY ?? (o.userData.fallBaseY=o.position.y));o.position.y=Math.max(.15,baseY-(cycle-.72)*12)} } })
  } else if (slug === 'yusuf') {
    const bow=Math.sin(elapsed*.55)*.22; const sun=find('yusuf-sun'); const moon=find('yusuf-moon'); if(sun){sun.position.y=3.2 - bow; sun.rotation.z=-bow} if(moon){moon.position.y=3.2 - bow; moon.rotation.z=bow} 
  } else if (slug === 'isa') {
    root.traverse(o=>{ if(o.userData.anim==='flying-bird'){ const phase=Number(o.userData.phase??0); const t=(elapsed*.32+phase*.45)%(Math.PI*2);o.position.x=4+Math.cos(t)*3.5;o.position.z=4+Math.sin(t)*3;o.position.y=2.4+Math.sin(t*2+phase)*.5;o.rotation.y=-t+Math.PI/2;o.rotation.z=Math.sin(t*3)*.12 } })
    // Clay-bird transition: empty forms remain while living birds fly.
    const living=find('isa-living-bird-0'); if(living){const q=(Math.sin(elapsed*.3)+1)/2;living.position.y=2.3+q*.25}
  } else if (slug === 'yunus') {
    const phase=(elapsed%18)/18;const whale=find('yunus-whale');if(whale){whale.position.y=.5+.12*Math.sin(elapsed*.7);whale.rotation.z=Math.sin(elapsed*.45)*.04;whale.rotation.y=Math.sin(elapsed*.2)*.1}const ship=find('yunus-ship');if(ship){ship.position.x=-12+Math.sin(elapsed*.3)*.5;ship.position.y=.85+.1*Math.sin(elapsed*.8);ship.rotation.z=Math.sin(elapsed*.7)*.04}const plankton:THREE.Object3D[]=[];root.traverse(o=>{if(o.name==='yunus-plankton')plankton.push(o)});plankton.forEach((o,i)=>{o.position.y+=Math.sin(elapsed*1.5+i)*.002;o.scale.setScalar(.8+pulse(elapsed*.6,i%3)*.3)});const prayer=find('yunus-prayer-rising-light');if(prayer){prayer.position.y=3.2+((elapsed*.35)%2);prayer.scale.setScalar(1+.05*Math.sin(elapsed*1.2))}const gourd=find('yunus-gourd');if(gourd)gourd.scale.setScalar(Math.min(1.4,1+phase*.4)); 
  } else if (slug === 'zakariyya') {
    const phase=(elapsed%12)/12;const lamp=find('zakariyya-lamp');if(lamp){lamp.scale.setScalar(1+.06*Math.sin(elapsed*.8));const m=(lamp as THREE.Mesh).material as THREE.MeshStandardMaterial;if(m.emissiveIntensity!==undefined)m.emissiveIntensity=.75+.25*Math.sin(elapsed*.8)}const light=find('zakariyya-soft-light');if(light){light.position.y=4+.12*Math.sin(elapsed*1.2);light.scale.setScalar(1+.06*Math.sin(elapsed*1.1))}const silent=phase>.42&&phase<.68;root.traverse(o=>{if(o.name==='zakariyya-dust-in-beam')o.position.x=Math.sin(elapsed*.3)*.1}); /* Three-day silence shown + ambient ducked. */
  } else if (slug === 'yahya') {
    const phase=(elapsed%12)/12;const scroll=find('yahya-scroll');if(scroll){scroll.rotation.y=phase*Math.PI*.2;scroll.scale.setScalar(1+.03*Math.sin(elapsed))}const sun=find('yahya-sunrise');const dusk=find('yahya-dusk');const dawn=find('yahya-dawn-again');if(sun)sun.scale.setScalar(.9+pulse(elapsed,.4)*.2);if(dusk)dusk.rotation.y=elapsed*.1;if(dawn)dawn.scale.setScalar(.9+pulse(elapsed+.8,.4)*.2);const dove=find('yahya-white-dove');if(dove){dove.position.y=2+Math.sin(elapsed*1.3)*.25;dove.position.x=5+Math.sin(elapsed*.4)*.4;dove.rotation.y=Math.sin(elapsed*.5)*.3}const words=find('yahya-words-of-peace');if(words)words.scale.setScalar(1+.08*Math.sin(elapsed*.8))
  } else if (slug === 'muhammad') {
    const letters=find('muhammad-revelation-letters');if(letters){letters.position.y=1.4+Math.sin(elapsed*1.1)*.12;letters.rotation.y=Math.sin(elapsed*.2)*.025;letters.traverse(o=>{if(o.name==='muhammad-letter-stroke')o.position.z=Math.sin(elapsed*1.4+o.id)*.025})}
    const path=find('muhammad-path-of-light');if(path){const m=path as THREE.Mesh;if(m.material instanceof THREE.MeshStandardMaterial){m.material.transparent=true;m.material.emissive.setHex(0xffd889);m.material.emissiveIntensity=.35+.3*Math.sin(elapsed*1.2)+.3}} 
  } else if (slug === 'adam') {
    const phase=(elapsed%16)/16; const life=find('adam-life-glow');if(life){life.scale.setScalar(1+.15*Math.sin(elapsed*1.4));const m=life as THREE.Mesh;if(m.material instanceof THREE.MeshStandardMaterial)m.material.opacity=.2+.12*Math.sin(elapsed*1.4)}
    const pillars=find('adam-light-pillars');if(pillars){pillars.children.forEach((p,i)=>{p.rotation.x=phase>.15&&phase<.48?-.32:0;p.rotation.z=Math.sin(elapsed*.4+i)*.015;p.scale.y=.95+.05*Math.sin(elapsed*.8+i)})}
    const smoke=find('adam-dark-smoke');if(smoke){smoke.rotation.y=elapsed*.12;smoke.position.y=1.25+.1*Math.sin(elapsed*.4);smoke.scale.setScalar(1.05); /* refusal: no bow */}
    const fruit=find('adam-glowing-fruit');if(fruit){fruit.scale.setScalar(1+.08*Math.sin(elapsed*1.8));fruit.rotation.y=elapsed*.12}
    const paradise=find('adam-paradise-garden');const earth=find('adam-early-earth');const expand=phase>.55;if(paradise){paradise.position.y=expand?.4:0;paradise.scale.setScalar(expand?.96:1)}if(earth)earth.scale.setScalar(expand?1.015:1);const ripple=find('adam-light-ripple');if(ripple){ripple.rotation.z=elapsed*.12;ripple.scale.setScalar(1+.06*Math.sin(elapsed*1.2))}
  } else if (slug === 'idris') { 
    // gentle environmental life in addition to scene-wide slow rotation
  } else if (slug === 'ishaq') {
    const phase=(elapsed%12)/12;for(let i=0;i<3;i++){const light=find(`ishaq-light-${i}`);if(light){light.position.y=.8+.12*Math.sin(elapsed*1.2+i);light.scale.setScalar(1+.06*Math.sin(elapsed*1.4+i))}}const star=find('ishaq-star');if(star){star.scale.setScalar(1+.12*Math.sin(elapsed*1.5));star.rotation.y=elapsed*.15}const fire=find('ishaq-fire');if(fire){const flame=fire.getObjectByName('ishaq-fire-flame');if(flame)flame.scale.y=1+.08*Math.sin(elapsed*7)}
  } else if (slug === 'yaqub') {
    const phase=(elapsed%16)/16;const cloud=find('yaqub-dust-cloud');if(cloud){cloud.position.x=12-phase*10;cloud.position.y=1.8+Math.sin(phase*Math.PI)*.3;cloud.scale.setScalar(1+phase*.25)}const shirt=find('yaqub-shirt');if(shirt){shirt.position.x=3-Math.max(0,phase-.25)*8;shirt.rotation.z=Math.sin(elapsed*.7)*.06}const lamps=find('yaqub-lamps');if(lamps){const on=phase>.55;lamps.children.forEach(o=>{if(o.name==='yaqub-lamp'){const m=(o as THREE.Mesh).material as THREE.MeshStandardMaterial;if(m.emissiveIntensity!==undefined)m.emissiveIntensity=on?1.1+.2*Math.sin(elapsed*2+o.id):.15;o.scale.setScalar(on?1.08:.92)}})}const branchShirt=find('yaqub-shirt-on-branch');if(branchShirt)branchShirt.position.x=Math.sin(elapsed*.5)*.08
  }
}

export function buildProphetScene(slug: string): THREE.Group | null {
  const key = slug as ProphetSceneSlug
  if (!PROPHET_SCENE_SLUGS.includes(key)) return null
  const root = group(`${slug}-prophet-scene`); root.userData.prophetScene = slug
  if (slug === 'nuh') { /* handled by authored Noah reference + shared ocean/rain in engine */ }
  const build = BUILDERS[key] ?? (() => {})
  build(root)
  // Ensure every rendered prop in generated per-prophet scenes rests on ground.
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.receiveShadow = true } })
  return root
}
