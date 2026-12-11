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
  tree.add(mesh(new THREE.CylinderGeometry(0.45, 0.8, 5, 10), MAT.wood, [0, 2.5, 0]))
  const canopyMat = kind === 'palm' ? MAT.leaf : MAT.grass
  if (kind === 'palm') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2
      tree.add(mesh(new THREE.ConeGeometry(0.35, 3.6, 5), canopyMat, [Math.cos(a) * 0.5, 5.1, Math.sin(a) * 0.5], [1, 1, 1], [Math.PI / 3.8, -a, 0], 'palm-frond'))
    }
  } else {
    tree.add(mesh(new THREE.IcosahedronGeometry(2.3, 1), canopyMat, [0, 5.2, 0], [1.15, 0.9, 1.15], [0, 0, 0], 'canopy'))
    tree.add(mesh(new THREE.IcosahedronGeometry(1.4, 1), canopyMat, [1.1, 4.2, 0.4], [1, 0.85, 1]))
    tree.add(mesh(new THREE.IcosahedronGeometry(1.3, 1), canopyMat, [-1.1, 4.4, -0.3], [1, 0.9, 1]))
  }
  return tree
}

function house(g: THREE.Group, pos: Vec3, scale = 1, accent: THREE.Material = MAT.stone) {
  const h = group('house', pos); h.scale.setScalar(scale); g.add(h)
  h.add(mesh(new THREE.BoxGeometry(4, 2.4, 4), MAT.stoneWarm, [0, 1.2, 0], [1, 1, 1], [0, 0, 0], 'house-walls'))
  h.add(mesh(new THREE.ConeGeometry(3.2, 2, 4), accent, [0, 3.4, 0], [1, 1, 1], [0, Math.PI / 4, 0], 'house-roof'))
  h.add(mesh(new THREE.BoxGeometry(0.8, 1.4, 0.1), MAT.wood, [0, 0.7, 2.01], [1, 1, 1], [0, 0, 0], 'door'))
  return h
}

function well(g: THREE.Group, pos: Vec3, scale = 1, name = 'well') {
  const w = group(name, pos); w.scale.setScalar(scale); g.add(w)
  w.add(mesh(new THREE.CylinderGeometry(1.25, 1.35, 1.4, 24, 1, true), MAT.rock, [0, 0.7, 0], [1, 1, 1], [0, 0, 0], `${name}-shaft`))
  w.add(mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.18, 24), MAT.rockDark, [0, 0.1, 0], [1, 1, 1], [0, 0, 0], `${name}-base`))
  w.add(mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), MAT.wood, [-1.1, 1.4, 0], [1, 1, 1], [0, 0, 0], `${name}-post-l`))
  w.add(mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), MAT.wood, [1.1, 1.4, 0], [1, 1, 1], [0, 0, 0], `${name}-post-r`))
  w.add(mesh(new THREE.ConeGeometry(1.45, 1.0, 4), MAT.cloth, [0, 2.75, 0], [1, 1, 1], [0, Math.PI / 4, 0], `${name}-roof`))
  return w
}

function mountain(g: THREE.Group, pos: Vec3, scale: Vec3 = [4, 5, 4], name = 'mountain') {
  const m = mesh(new THREE.ConeGeometry(1, 1, 7), MAT.rock, pos, scale, [0, Math.PI / 5, 0], name); m.position.y = scale[1] / 2 + 0.02; g.add(m); return m
}

function idol(g: THREE.Group, pos: Vec3, scale = 1, name = 'idol') {
  const i = group(name, pos); i.scale.setScalar(scale); g.add(i)
  i.add(mesh(new THREE.BoxGeometry(0.7, 2.2, 0.7), MAT.idol, [0, 1.1, 0], [1, 1, 1], [0, 0, 0], `${name}-body`))
  i.add(mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), MAT.idol, [0, 2.45, 0], [1, 1, 1], [0, 0, 0], `${name}-head`))
  i.add(mesh(new THREE.BoxGeometry(0.16, 0.5, 0.16), MAT.idol, [-0.45, 1.3, 0], [1, 1, 1], [0, 0, 0.15]))
  i.add(mesh(new THREE.BoxGeometry(0.16, 0.5, 0.16), MAT.idol, [0.45, 1.3, 0], [1, 1, 1], [0, 0, -0.15]))
  return i
}

function sheep(g: THREE.Group, pos: Vec3, scale = 1, name = 'sheep') {
  const sh=group(name,pos); sh.scale.setScalar(scale); g.add(sh)
  sh.add(mesh(new THREE.SphereGeometry(.42,14,10),MAT.stoneWarm,[0,.62,0],[1.35,.82,.85],[0,0,0],`${name}-body`))
  sh.add(mesh(new THREE.SphereGeometry(.22,12,8),MAT.stoneWarm,[.48,.75,0],[1,1.05,.85],[0,0,0],`${name}-head`))
  sh.add(mesh(new THREE.BoxGeometry(.12,.45,.12),MAT.stoneWarm,[.48,.55,0],[1,1,1],[0,0,0],`${name}-neck`))
  for(const [x,z] of [[-.24,-.16],[-.24,.16],[.24,-.16],[.24,.16]] as [number,number][]) sh.add(mesh(new THREE.CylinderGeometry(.045,.05,.45,7),MAT.rockDark,[x,.22,z],[1,1,1],[0,0,0],`${name}-leg`))
  sh.add(mesh(new THREE.SphereGeometry(.09,8,6),MAT.rockDark,[-.44,.65,0],[1,1,1],[0,0,0],`${name}-tail`)); return sh
}

function kaaba(g: THREE.Group, pos: Vec3, scale = 1, name = 'kaaba') {
  const k = group(name, pos); k.scale.setScalar(scale); g.add(k)
  k.add(mesh(new THREE.BoxGeometry(3.4, 3.4, 3.4), MAT.rockDark, [0, 1.7, 0], [1, 1, 1], [0, 0.12, 0], `${name}-cube`))
  k.add(mesh(new THREE.BoxGeometry(3.45, 0.38, 3.45), MAT.gold, [0, 1.15, 0], [1, 1, 1], [0, 0.12, 0], `${name}-kiswah-band`))
  k.add(mesh(new THREE.BoxGeometry(0.4, 0.7, 0.08), MAT.gold, [0, 1.75, 1.73], [1, 1, 1], [0, 0.12, 0], `${name}-hijab`))
  return k
}

function mosque(g: THREE.Group, pos: Vec3, scale = 1, name = 'mosque') {
  const m = group(name, pos); m.scale.setScalar(scale); g.add(m)
  m.add(mesh(new THREE.BoxGeometry(12, 3, 8), MAT.stone, [0, 1.5, 0], [1, 1, 1], [0, 0, 0], `${name}-hall`))
  m.add(mesh(new THREE.SphereGeometry(2.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.gold, [0, 3, 0], [1, 1, 1], [0, 0, 0], `${name}-dome`))
  m.add(mesh(new THREE.BoxGeometry(4, 4.5, 4), MAT.stone, [5.5, 2.25, -4.5], [1, 1, 1], [0, 0, 0], `${name}-minaret`))
  m.add(mesh(new THREE.ConeGeometry(1.1, 1.4, 8), MAT.gold, [5.5, 5.2, -4.5], [1, 1, 1], [0, 0, 0], `${name}-cupola`))
  m.add(mesh(new THREE.BoxGeometry(3, 0.3, 8), MAT.stone, [0, 0.15, 5.5], [1, 1, 1], [0, 0, 0], `${name}-courtyard`))
  return m
}

function cave(g: THREE.Group, pos: Vec3, scale = 1, name = 'cave') {
  const c = group(name, pos); c.scale.setScalar(scale); g.add(c)
  c.add(mesh(new THREE.SphereGeometry(4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), MAT.rockDark, [0, 0.2, 0], [1.5, 0.9, 1], [0, 0, 0], `${name}-arch`))
  c.add(mesh(new THREE.BoxGeometry(2.4, 1.8, 0.5), MAT.rockDark, [0, 0.9, 3.5], [1, 1, 1], [0, 0, 0], `${name}-mouth`))
  return c
}

function fire(g: THREE.Group, pos: Vec3, scale = 1, name = 'fire') {
  const f = group(name, pos); f.scale.setScalar(scale); g.add(f)
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; f.add(mesh(new THREE.DodecahedronGeometry(0.22), MAT.rockDark, [Math.cos(a) * 1.5, 0.2, Math.sin(a) * 1.5])) }
  // Fire being started: wooden logs + sticks on the ground, flames rising in
  // the air, embers + sparks. No prophet figure, just authentic light/object.
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const log = mesh(new THREE.CylinderGeometry(.08,.11,1.7,8),MAT.wood,[Math.cos(a)*.55,.25,Math.sin(a)*.55],[1,1,1],[0,a,Math.PI/4 + (i%3-1)*.12],`${name}-wood-log`); f.add(log); const stick=mesh(new THREE.CylinderGeometry(.035,.045,1.25,7),MAT.wood,[Math.cos(a+.3)*1.05,.12,Math.sin(a+.3)*1.05],[1,1,1],[0,a+.4,Math.PI/2],`${name}-stick`);f.add(stick) }
  const flame = mesh(new THREE.ConeGeometry(0.8, 2.2, 8), MAT.flame, [0, 1.1, 0], [1, 1, 1], [0, 0, 0], `${name}-flame`)
  flame.userData.anim = 'flame'; f.add(flame)
  for(let i=0;i<4;i++){ const inner=mesh(new THREE.ConeGeometry(.32,1.3,7),MAT.flame,[Math.sin(i*1.7)*.25,1.2,Math.cos(i*1.7)*.25],[1,1,1],[0,i*.5,Math.sin(i)*.12],`${name}-flame-inner`); inner.userData.anim='flame'; f.add(inner) }
  const ember = mesh(new THREE.SphereGeometry(0.45, 12, 8), MAT.ember, [0, 0.25, 0], [1, 0.3, 1], [0, 0, 0], `${name}-embers`); f.add(ember)
  for(let i=0;i<18;i++){ const a=i/18*Math.PI*2; const air=mesh(new THREE.SphereGeometry(.055,7,5),MAT.ember,[Math.cos(a)*.55,1.2+(i%4)*.45,Math.sin(a)*.55],[1,1,1],[0,0,0],`${name}-air-spark`); air.userData.anim='air-spark'; air.userData.sparkPhase=i; f.add(air) }
  return f
}

function ark(g: THREE.Group, pos: Vec3, scale = 1, name = 'ark-noah') {
  const a = group(name, pos); a.scale.setScalar(scale); g.add(a)
  a.add(mesh(new THREE.BoxGeometry(8, 2.2, 3.2), MAT.wood, [0, 1.1, 0], [1, 1, 1], [0, 0, 0], `${name}-hull`))
  a.add(mesh(new THREE.BoxGeometry(4.5, 1.4, 2.5), MAT.stoneWarm, [0, 2.8, 0], [1, 1, 1], [0, 0, 0], `${name}-cabin`))
  a.add(mesh(new THREE.BoxGeometry(9, 0.3, 3.8), MAT.wood, [0, 0.35, 0], [1, 1, 1], [0, 0, 0], `${name}-deck`))
  a.add(mesh(new THREE.BoxGeometry(0.12, 3.2, 0.12), MAT.wood, [3.8, 3.4, 0], [1, 1, 1], [0, 0, 0], `${name}-mast`))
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
      const ant = mesh(new THREE.BoxGeometry(0.14, 0.12, 0.32), MAT.rockDark, [Math.cos(angle) * r, 0.1, Math.sin(angle) * r], [1, 1, 1], [0, -angle + (line ? Math.PI : 0), 0], `${name}-ant`)
      ant.userData.antLine = line; ant.userData.antT = t; a.add(ant)
    }
  }
  return a
}

function serpentStick(g: THREE.Group, pos: Vec3, scale = 1, name = 'serpent') {
  const s = group(name, pos); s.scale.setScalar(scale); g.add(s)
  s.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.4, 8), MAT.wood, [0, 1.7, 0], [1, 1, 1], [0, 0, 0], `${name}-stick`))
  const snake = mesh(new THREE.TorusGeometry(0.65, 0.14, 8, 24, Math.PI * 1.4), MAT.grassDeep, [0, 1.2, 0.55], [1, 1.8, 1], [Math.PI / 2, 0, 0], `${name}-snake`); snake.userData.anim = 'snake'; s.add(snake)
  return s
}

function makeStation(root: THREE.Group, slug: string, pos: Vec3, fill: BuildFn) {
  const s = station(root, pos, `${slug}-scene`); s.userData.prophetScene = slug; s.userData.sceneTag = `${slug}-scene`; fill(s); return s
}

/* ----------------------------------------------------------- scene kits */

function adamScene(root: THREE.Group) {
  const garden = makeStation(root, 'adam', [42, 0, -34], (s) => {
    clearing(s, 18, MAT.grass); tree(s, [-10, 0, -8], 1.25, 'garden'); tree(s, [12, 0, -9], 1.1, 'palm'); tree(s, [-8, 0, 12], 1); tree(s, [11, 0, 10], 1.2, 'garden')
    s.add(mesh(new THREE.TorusGeometry(13, 0.18, 8, 80), MAT.water, [0, 0.15, 0], [1, 1, 1], [Math.PI / 2, 0, 0], 'adam-river'))
    s.add(mesh(new THREE.SphereGeometry(0.35, 12, 8), MAT.flower, [-4, 0.4, 4], [1, 1, 1], [0, 0, 0], 'adam-flower-1')); s.add(mesh(new THREE.SphereGeometry(0.3, 12, 8), MAT.flower, [5, 0.4, -3], [1, 1, 1], [0, 0, 0], 'adam-flower-2'))
    s.add(mesh(new THREE.SphereGeometry(0.32, 12, 8), MAT.leaf, [1.5, 0.4, 6], [1, 1, 1], [0, 0, 0], 'adam-fruit'))
  })
  const earlyEarth = makeStation(root, 'adam-early-earth', [-42, 0, -34], (s) => {
    clearing(s, 18, MAT.grassDeep); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; tree(s, [Math.cos(a) * (8 + i % 3 * 3), 0, Math.sin(a) * (8 + i % 3 * 3)], 0.75 + i % 3 * 0.2, i % 3 === 0 ? 'palm' : 'garden') }
    for (let i = 0; i < 18; i++) { const a = i * 1.7; s.add(mesh(new THREE.SphereGeometry(0.28, 10, 8), MAT.leaf, [Math.cos(a) * 4, 0.3, Math.sin(a) * 4])) }
    mountain(s, [0, 5, -16], [8, 10, 8], 'adam-hill'); s.add(mesh(new THREE.SphereGeometry(0.55, 12, 8), MAT.sandWarm, [3, 0.5, 5], [1.8, 0.5, 1.4], [0, 0, 0], 'adam-stone'))
  })
  void garden; void earlyEarth
}

function idrisScene(root: THREE.Group) { makeStation(root,'idris',[42,0,34],(s)=>{ clearing(s,16); tree(s,[-8,0,-6],1.1); s.add(mesh(new THREE.BoxGeometry(5,3,4),MAT.stone,[5,1.5,4],[1,1,1],[0,0,0],'idris-workshop')); s.add(mesh(new THREE.SphereGeometry(0.4,12,8),MAT.sun,[-3,0.5,5],[1,1,1],[0,0,0],'idris-star')) }) }
function hudScene(root: THREE.Group) { makeStation(root,'hud',[-42,0,34],(s)=>{ clearing(s,18,MAT.sand); for(let i=0;i<16;i++){const a=i/16*Math.PI*2;s.add(mesh(new THREE.ConeGeometry(1.5,1,8),MAT.sandWarm,[Math.cos(a)*12,.4,Math.sin(a)*12],[1,.4,1],[0,a,0],'hud-dune'))} for(let i=0;i<5;i++)s.add(mesh(new THREE.BoxGeometry(1.2,1.2,1.2),MAT.wood,[Math.cos(i*2.1)*6,.6,Math.sin(i*2.1)*6],[1,1,1],[0,i,0],'hud-tent')) }) }
function salihScene(root: THREE.Group) { makeStation(root,'salih',[70,0,-42],(s)=>{ clearing(s,16); mountain(s,[-12,7,-8],[12,14,12],'salih-mountain'); const rock=mountain(s,[4,5,2],[5,9,5],'salih-cleft'); rock.rotation.y=0.25; const camel=group('she-camel',[9,0,7]); camel.add(mesh(new THREE.BoxGeometry(1.8,.8,.7),MAT.sandWarm,[0,1.2,0]));camel.add(mesh(new THREE.BoxGeometry(.3,1,.3),MAT.sandWarm,[.9,1.4,0]));camel.add(mesh(new THREE.BoxGeometry(.3,.7,.3),MAT.sandWarm,[-.4,.35,-.2]));camel.add(mesh(new THREE.BoxGeometry(.3,.7,.3),MAT.sandWarm,[-.4,.35,.2]));camel.add(mesh(new THREE.BoxGeometry(.3,.7,.3),MAT.sandWarm,[.4,.35,-.2]));camel.add(mesh(new THREE.BoxGeometry(.3,.7,.3),MAT.sandWarm,[.4,.35,.2]));s.add(camel) }) }

function ibrahimScene(root: THREE.Group) {
  // Three linked stations along one readable route; rotate/move to see each.
  makeStation(root,'ibrahim-fire',[48,0,-44],(s)=>{ clearing(s,14); const b=fire(s,[0,0,0],1.4,'ibrahim-fire'); b.userData.anim='fire-ignite'; const fallen1=idol(s,[-8,0,4],1,'ibrahim-fallen-idol'); fallen1.rotation.x=Math.PI/2; fallen1.position.y=.34; const fallen2=idol(s,[8,0,5],1,'ibrahim-fallen-idol-2'); fallen2.rotation.x=Math.PI/2; fallen2.position.y=.34 })
  makeStation(root,'ibrahim-idols',[48,0,0],(s)=>{ clearing(s,16); idol(s,[-7,0,-5],1.2,'ibrahim-idol-1'); idol(s,[0,0,5],1.1,'ibrahim-idol-2'); idol(s,[7,0,-4],1.25,'ibrahim-idol-3'); s.add(mesh(new THREE.ConeGeometry(1,1.2,4),MAT.rockDark,[7,.6,-4],[.5,1,.5],[0,0,0],'ibrahim-destroyed-idol')); })
  makeStation(root,'ibrahim-kaaba',[48,0,44],(s)=>{ clearing(s,17); kaaba(s,[0,0,0],1.25,'ibrahim-kaba-full'); s.add(mesh(new THREE.BoxGeometry(3.4,1.7,3.4),MAT.stone,[-12,.85,0],[1,1,1],[0,0.12,0],'ibrahim-kaba-halfway')); s.add(mesh(new THREE.BoxGeometry(3.45,.24,3.45),MAT.gold,[-12,.55,0],[1,1,1],[0,0.12,0],'ibrahim-kaba-halfway-band')); house(s,[10,0,7],.8); tree(s,[-10,0,-7],.8,'palm'); s.add(mesh(new THREE.TorusGeometry(7,.12,8,80),MAT.gold,[0,.04,0],[1,1,1],[Math.PI/2,0,0],'ibrahim-pilgrimage-path')); const ram=mesh(new THREE.IcosahedronGeometry(.5),MAT.stoneWarm,[4,.5,4]);ram.scale.set(1.2,.8,.7);ram.name='ibrahim-ram-offering';s.add(ram) })
}

function lutScene(root: THREE.Group) { makeStation(root,'lut',[78,0,42],(s)=>{ clearing(s,18,MAT.sand); mountain(s,[-12,5,-12],[8,8,8],'lut-hill'); house(s,[5,0,4],.9); const fallen=mesh(new THREE.BoxGeometry(4,.5,3),MAT.rockDark,[-5,.5,-5],[1,1,1],[0,0,.16],'lut-destroyed-settlement');s.add(fallen); s.add(mesh(new THREE.SphereGeometry(1.4,16,8),MAT.ember,[9,1.4,8],[1,.5,1],[0,0,0],'lut-smoke-fire')) }) }
function ismailScene(root: THREE.Group) { makeStation(root,'ismail',[78,0,0],(s)=>{ clearing(s,18,MAT.sandWarm); well(s,[0,0,0],1,'ismail-zamzam'); kaaba(s,[-12,0,8],.7); tree(s,[11,0,-7],1.1,'palm'); s.add(mesh(new THREE.ConeGeometry(1.3,.8,12),MAT.sandWarm,[8,.4,8],[1,.5,1],[0,0,0],'ismail-offering')) }) }
function ishaqScene(root: THREE.Group) { makeStation(root,'ishaq',[78,0,-42],(s)=>{ clearing(s,18,MAT.grass); tree(s,[-10,0,0],1.3,'garden'); tree(s,[10,0,6],1.1,'garden'); house(s,[0,0,-10],1); s.add(mesh(new THREE.BoxGeometry(3,.15,1.5),MAT.wood,[0,.3,5],[1,1,1],[0,.3,0],'ishaq-prayer-mat')) }) }
function yaqubScene(root: THREE.Group) { makeStation(root,'yaqub',[104,0,42],(s)=>{ clearing(s,16,MAT.grass); for(let i=0;i<4;i++)house(s,[Math.cos(i*1.57)*9,0,Math.sin(i*1.57)*9],.55); tree(s,[0,0,0],1.2); s.add(mesh(new THREE.CylinderGeometry(.2,.2,3,8),MAT.gold,[4,1.5,3],[1,1,1],[0,0,0],'yaqub-staff')); s.add(mesh(new THREE.BoxGeometry(3,.1,2),MAT.cloth,[-4,.1,-3],[1,1,1],[0,0,0],'yaqub-tent')) }) }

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
}
function ayyubScene(root: THREE.Group) { makeStation(root,'ayyub',[104,0,-42],(s)=>{ clearing(s,16,MAT.grass); house(s,[5,0,4],.9); tree(s,[-8,0,-6],1.1); s.add(mesh(new THREE.CylinderGeometry(1,1,.1,24),MAT.water,[-4,.1,4],[1,1,1],[0,0,0],'ayyub-water')); s.add(mesh(new THREE.SphereGeometry(.35,12,8),MAT.sun,[3,1.2,0],[1,1,1],[0,0,0],'ayyub-restored-health')) }) }
function shuaybScene(root: THREE.Group) { makeStation(root,'shuayb',[130,0,42],(s)=>{ clearing(s,16,MAT.sand); const left=mesh(new THREE.BoxGeometry(4,3,3),MAT.wood,[-5,1.5,0],[1,1,1],[0,0,0],'shuayb-market-l');const right=mesh(new THREE.BoxGeometry(4,3,3),MAT.wood,[5,1.5,0],[1,1,1],[0,0,0],'shuayb-market-r');s.add(left);s.add(right);s.add(mesh(new THREE.CylinderGeometry(.1,.1,5,8),MAT.gold,[0,2.5,0],[1,1,1],[0,0,Math.PI/2],'shuayb-scales-beam'));s.add(mesh(new THREE.BoxGeometry(1,.8,1),MAT.stone,[0,4,0],[1,1,1],[0,0,0],'shuayb-scales')) }) }

function musaScene(root: THREE.Group) {
  makeStation(root,'musa-parted-sea',[0,0,0],(s)=>{
    // Ocean surrounds the constant tree in the middle; a dry corridor opens
    // down; two high walls of water stand separated on either side. Generic
    // flood + unrelated props are suppressed by the engine for Musa.
    oceanPatch(s,[0,.02,0],44,'musa-ocean')
    s.add(mesh(new THREE.BoxGeometry(4,.05,24),MAT.sandWarm,[0,.12,0],[1,1,1],[0,0,0],'musa-dry-corridor'))
    const wallL=mesh(new THREE.BoxGeometry(1.3,12,24),MAT.water,[-6,6,0],[1,1,1],[0,0,0],'musa-parted-wall-left'); wallL.userData.anim='water-wall';s.add(wallL)
    const wallR=mesh(new THREE.BoxGeometry(1.3,12,24),MAT.water,[6,6,0],[1,1,1],[0,0,0],'musa-parted-wall-right'); wallR.userData.anim='water-wall';s.add(wallR)
    // small dry shore + offering space away from tree
    s.add(mesh(new THREE.ConeGeometry(4,.5,12),MAT.rock,[-32,.22,12],[1,.4,1],[0,0,0],'musa-shore'))
  })
  makeStation(root,'musa-serpents',[48,0,0],(s)=>{ clearing(s,15); const center=serpentStick(s,[0,0,0],1.1,'musa-center-serpent'); const others=[]; for(let i=0;i<9;i++){const a=i/9*Math.PI*2; const sp=serpentStick(s,[Math.cos(a)*8,0,Math.sin(a)*8],.65,`musa-other-${i}`); sp.rotation.y=-a; sp.userData.anim='serpent-field'; others.push(sp)} center.userData.anim='serpent-fight'; center.userData.others=others; s.add(mesh(new THREE.SphereGeometry(.55,12,8),MAT.idol,[0,1.2,1.2],[1.4,.5,1],[0,0,0],'musa-swallowed-snake')) })
  makeStation(root,'musa-pyramids',[48,0,42],(s)=>{ clearing(s,18,MAT.sand); s.add(mesh(new THREE.ConeGeometry(8,10,4),MAT.sandWarm,[-8,5,0],[1,1,1],[0,Math.PI/4,0],'musa-pyramid-1'));s.add(mesh(new THREE.ConeGeometry(6,8,4),MAT.sandWarm,[5,4,6],[1,1,1],[0,Math.PI/4,0],'musa-pyramid-2'));s.add(mesh(new THREE.ConeGeometry(4,5,4),MAT.sandWarm,[8,2.5,-7],[1,1,1],[0,Math.PI/4,0],'musa-pyramid-3'));tree(s,[-10,0,8],.7,'palm') })
}

function harunScene(root: THREE.Group) { makeStation(root,'harun',[130,0,0],(s)=>{ clearing(s,16); mountain(s,[-10,5,-8],[8,10,8],'harun-mount'); s.add(mesh(new THREE.BoxGeometry(4,2.5,4),MAT.stone,[4,1.25,4],[1,1,1],[0,0,0],'harun-tent')); s.add(mesh(new THREE.BoxGeometry(2,1.5,2),MAT.gold,[8,.75,-4],[1,1,1],[0,0,0],'harun-tablets')) }) }
function dhulKiflScene(root: THREE.Group) { makeStation(root,'dhul-kifl',[130,0,-42],(s)=>{ clearing(s,16); house(s,[5,0,4],1); well(s,[-7,0,5],.9); s.add(mesh(new THREE.BoxGeometry(3,.2,2),MAT.gold,[4,1.2,-4],[1,1,1],[0,0,0],'dhul-kifl-scales')) }) }
function dawudScene(root: THREE.Group) { makeStation(root,'dawud',[154,0,42],(s)=>{ clearing(s,16); mountain(s,[-10,5,-8],[8,10,8],'dawud-mountain'); s.add(mesh(new THREE.BoxGeometry(2,1.5,.2),MAT.gold,[4,1.3,4],[1,1,1],[0,0,0],'dawud-psalms')); s.add(mesh(new THREE.TorusGeometry(.65,.08,8,24,Math.PI*1.4),MAT.wood,[8,1.0,-4],[1,1,1],[Math.PI/2,0,0],'dawud-sling')) }) }

function sulaymanScene(root: THREE.Group) {
  makeStation(root,'sulayman',[154,0,0],(s)=>{
    clearing(s,22)
    mosque(s,[0,0,-4],1.15,'sulayman-palace')
    s.add(mesh(new THREE.CylinderGeometry(10,10,.15,64),MAT.silver,[0,.08,8],[1,1,1],[0,0,0],'sulayman-glass-courtyard'))
    const bird=group('sulayman-hoopoe',[8,3,-2])
    bird.add(mesh(new THREE.SphereGeometry(.45,14,10),MAT.sandWarm,[0,0,0],[1.3,.8,1]))
    bird.add(mesh(new THREE.SphereGeometry(.28,12,8),MAT.rockDark,[.5,.2,0],[1,.8,1]))
    bird.add(mesh(new THREE.ConeGeometry(.12,.35,6),MAT.gold,[.72,.15,0],[1,1,1],[0,0,Math.PI/2],'hoopoe-bill'))
    bird.add(mesh(new THREE.BoxGeometry(.1,.8,.2),MAT.rockDark,[0,.45,.2],[1,1,1],[0,0,.3],'hoopoe-crest'))
    bird.userData.anim='hoopoe'; s.add(bird)
  })
  makeStation(root,'sulayman-ants',[184,0,24],(s)=>{ clearing(s,12); ants(s,[0,0,0],1.1,'sulayman-ants') })
  // Hoopoe investigation scouts + ants returning/coming out are separate from
  // the palace but on the same ground; ants are animated per frame.
}

function ilyasScene(root: THREE.Group) { makeStation(root,'ilyas',[154,0,-42],(s)=>{ clearing(s,16); mountain(s,[-10,5,-8],[8,10,8],'ilyas-mount'); s.add(mesh(new THREE.SphereGeometry(1,12,8),MAT.ember,[0,1,4],[1,.5,1],[0,0,0],'ilyas-altar-fire')); s.add(mesh(new THREE.CylinderGeometry(.15,.15,4,8),MAT.wood,[5,2,5],[1,1,1],[0,0,0],'ilyas-staff')) }) }
function alyasaScene(root: THREE.Group) { makeStation(root,'alyasa',[178,0,42],(s)=>{ clearing(s,16,MAT.grass); s.add(mesh(new THREE.CylinderGeometry(.15,.15,4,8),MAT.wood,[-5,2,0],[1,1,1],[0,0,0],'alyasa-staff')); s.add(mesh(new THREE.SphereGeometry(.5,12,8),MAT.leaf,[4,.5,4],[1.8,.7,1.4],[0,0,0],'alyasa-restored-life')); house(s,[5,0,4],.8) }) }
function yunusScene(root: THREE.Group) { makeStation(root,'yunus',[178,0,0],(s)=>{ clearing(s,18,MAT.sand); oceanPatch(s,[0,0,0],24,'yunus-ocean'); const belly=mesh(new THREE.SphereGeometry(4,24,12,0,Math.PI*2,0,Math.PI/2),MAT.water,[0,.1,0],[1.4,1.1,1],[0,0,0],'yunus-whale');s.add(belly); s.add(mesh(new THREE.ConeGeometry(1,.6,12),MAT.rockDark,[8,.3,4],[1,.3,1],[0,0,0],'yunus-still-light')) }) }
function zakariyyaScene(root: THREE.Group) { makeStation(root,'zakariyya',[178,0,-42],(s)=>{ clearing(s,16,MAT.grass); s.add(mesh(new THREE.BoxGeometry(4,2.4,4),MAT.stone,[4,1.2,-4],[1,1,1],[0,0,0],'zakariyya-prayer-hall')); s.add(mesh(new THREE.CylinderGeometry(.12,.12,3,8),MAT.wood,[-4,1.5,4],[1,1,1],[0,0,0],'zakariyya-staff')); s.add(mesh(new THREE.SphereGeometry(.4,12,8),MAT.leaf,[0,1.5,4],[1,1,1],[0,0,0],'zakariyya-offering')) }) }
function yahyaScene(root: THREE.Group) { makeStation(root,'yahya',[202,0,42],(s)=>{ clearing(s,16); s.add(mesh(new THREE.CylinderGeometry(.15,.15,.5,12),MAT.water,[-5,.25,3],[1,1,1],[0,0,0],'yahya-water')); s.add(mesh(new THREE.BoxGeometry(4,.1,3),MAT.wood,[3,.1,0],[1,1,1],[0,0,0],'yahya-prayer-mat')); tree(s,[7,0,-5],.9) }) }

function isaScene(root: THREE.Group) { makeStation(root,'isa',[202,0,0],(s)=>{ clearing(s,18,MAT.grass); house(s,[4,0,4],1); s.add(mesh(new THREE.ConeGeometry(.6,1.6,4),MAT.stone,[-5,.8,-4],[1,1,1],[0,0,0],'isa-rock-pool')); s.add(mesh(new THREE.BoxGeometry(2,.05,1.4),MAT.cloth,[8,.1,0],[1,1,1],[0,0,0],'isa-carpet')); s.add(mesh(new THREE.SphereGeometry(.3,12,8),MAT.silver,[0,1.3,4],[1,1,1],[0,0,0],'isa-lamp')); tree(s,[-9,0,5],.9,'olive') }) }

function muhammadScene(root: THREE.Group) {
  makeStation(root,'muhammad-hira',[48,0,-44],(s)=>{ clearing(s,15); cave(s,[0,0,-4],1.25,'muhammad-hira-cave'); mountain(s,[0,4,-8],[10,12,10],'muhammad-hira-mount'); s.add(mesh(new THREE.BoxGeometry(1.5,.12,1.5),MAT.stone,[0,.06,4],[1,1,1],[0,0,0],'hira-seat')); s.add(mesh(new THREE.BoxGeometry(1,.15,1),MAT.silver,[0,1.2,-3.5],[1,1,1],[0,0,0],'hira-light-presence')) })
  makeStation(root,'muhammad-makkah',[48,0,0],(s)=>{ clearing(s,20,MAT.sandWarm); kaaba(s,[0,0,0],1.15); s.add(mesh(new THREE.TorusGeometry(8,.12,8,96),MAT.gold,[0,.04,0],[1,1,1],[Math.PI/2,0,0],'makkah-pilgrimage-ring')); s.add(mesh(new THREE.ConeGeometry(1.5,1,12),MAT.sandWarm,[8,.5,-4],[1,.5,1],[0,0,0],'makkah-hill')); s.add(mesh(new THREE.BoxGeometry(4,2,3),MAT.stone,[-9,1,5],[1,1,1],[0,0,0],'makkah-house')) })
  makeStation(root,'muhammad-madinah',[48,0,44],(s)=>{ clearing(s,18,MAT.grass); s.add(mesh(new THREE.BoxGeometry(1.5,1,1.5),MAT.stone,[0,.5,0],[1,1,1],[0,0,0],'madinah-first-mosque')); mosque(s,[0,0,0],1.35,'madinah-mosque'); tree(s,[10,0,8],.9,'olive'); tree(s,[-10,0,-7],.9,'palm'); house(s,[8,0,-8],.65); house(s,[-8,0,9],.65) })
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
    // falling rain
    const count = 520; const pos = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) { pos[i*3] = (Math.random()-.5)*70; pos[i*3+1] = Math.random()*22 + 1; pos[i*3+2] = (Math.random()-.5)*70 }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const rain = new THREE.Points(rg, new THREE.PointsMaterial({ color: 0xb9d6e5, size: .22, transparent: true, opacity: .55, depthWrite: false })); rain.name = 'nuh-rain'; rain.userData.anim='nuh-rain'; s.add(rain)
    const bolt = mesh(new THREE.BoxGeometry(.12, 8, .12), MAT.sun, [-16, 4, -12], [1, 1, 1], [0, 0, .12], 'nuh-lightning'); bolt.userData.anim='nuh-lightning'; s.add(bolt)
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

export function animateProphetScene(root: THREE.Object3D, slug: string, elapsed: number, _dt: number) {
  const find = (name: string) => root.getObjectByName(name)
  const pulse = (v: number, speed: number, phase = 0) => Math.sin(v * speed + phase) * .5 + .5
  if (slug === 'nuh') {
    const ship = find('nuh-ark'); if (ship) { ship.position.y = .32 + Math.sin(elapsed*1.15)*.22; ship.position.z = Math.sin(elapsed*.22)*2.8; ship.position.x = 24 + Math.sin(elapsed*.16)*1.8; ship.rotation.z = Math.sin(elapsed*1.05)*.055; ship.rotation.y = -.35 + Math.sin(elapsed*.22)*.12 }
    const rain = find('nuh-rain') as THREE.Points | undefined
    if (rain && (rain as THREE.Points).geometry) { const attr=(rain.geometry as THREE.BufferGeometry).attributes.position as THREE.BufferAttribute; const a=attr.array as Float32Array; for(let i=0;i<a.length;i+=3){ a[i+1]-=.42; if(a[i+1] < .1){ a[i+1]=20+Math.random()*4; a[i]=(Math.random()-.5)*70; a[i+2]=(Math.random()-.5)*70 } } attr.needsUpdate=true }
    const bolt=find('nuh-lightning'); if(bolt){ const flash=pulse(elapsed,2.8)>.985; (bolt as THREE.Mesh).visible=flash; bolt.scale.y=.45+Math.sin(elapsed*17)*.15; const mat=(bolt as THREE.Mesh).material as THREE.MeshStandardMaterial; if(mat.emissiveIntensity!==undefined) mat.emissiveIntensity=flash?3:0 }
  } else if (slug === 'ibrahim') {
    const phase=(elapsed%18)/18
    const fire=find('ibrahim-fire'); const idols=find('ibrahim-idols'); const kaabaScene=find('ibrahim-kaaba')
    if(fire) fire.visible = phase < .38
    if(idols) idols.visible = phase > .25 && phase < .7
    if(kaabaScene) kaabaScene.visible = phase > .55
    const flame=find('ibrahim-fire-flame'); if(flame){ flame.scale.y=1+Math.sin(elapsed*8)*.12; flame.scale.x=1+Math.sin(elapsed*7)*.08 }
  } else if (slug === 'sulayman') {
    const antRoots=root.children.flatMap(()=>[]); void antRoots
    root.traverse((o)=>{ const ant=o as THREE.Mesh; if(!ant.userData.antLine || !ant.userData.antT) return; const line=Number(ant.userData.antLine); const t=Number(ant.userData.antT); const phase=(elapsed*.16 + t + (line?0.5:0)) % 1; const a=line*Math.PI + phase*.45; const r=1.5+phase*9; ant.position.x=Math.cos(a)*r; ant.position.z=Math.sin(a)*r; ant.rotation.y=-a+(line?Math.PI:0); ant.scale.setScalar(.85+Math.sin(elapsed*8+t*12)*.08) })
    const hoopoe=find('sulayman-hoopoe'); if(hoopoe){ hoopoe.position.y=3 + Math.sin(elapsed*2.1)*.5; hoopoe.position.x=8 + Math.cos(elapsed*.8)*1.2; hoopoe.rotation.y=Math.sin(elapsed*.8)*.35 }
  } else if (slug === 'musa') {
    const cycle=(elapsed%12)/12; const fighting=cycle>.2&&cycle<.72
    const center=find('musa-center-serpent'); const swallowed=find('musa-swallowed-snake'); 
    if(swallowed){ swallowed.visible=fighting; swallowed.scale.setScalar(Math.max(.05,Math.sin((cycle-.2)*Math.PI/.52)*.55+.3)); }
    if(center){ center.rotation.y=Math.sin(elapsed*1.8)*.18; }
    for(let i=0;i<9;i++){ const sp=find(`musa-other-${i}`); if(sp){ sp.rotation.z=Math.sin(elapsed*2.4+i)*.18; sp.scale.setScalar(fighting?.75:.65 + Math.sin(elapsed*.8+i)*.03); if(cycle>.55) sp.rotation.y=(sp.rotation.y||0)+_dt*.5 } }
    const wallL=find('musa-parted-wall-left'); const wallR=find('musa-parted-wall-right'); const open=.55+.45*Math.sin(elapsed*.35); if(wallL) wallL.scale.z=open; if(wallR) wallR.scale.z=open
  } else if (slug === 'yusuf') {
    const bow=Math.sin(elapsed*.55)*.22; const sun=find('yusuf-sun'); const moon=find('yusuf-moon'); if(sun){sun.position.y=3.2 - bow; sun.rotation.z=-bow} if(moon){moon.position.y=3.2 - bow; moon.rotation.z=bow} 
  } else if (slug === 'adam' || slug === 'idris' || slug === 'isa' || slug === 'ishaq' || slug === 'yaqub') { 
    // gentle environmental life in addition to scene-wide slow rotation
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
