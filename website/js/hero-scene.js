/* Ternix — hero 3D scene
 * "One terminal. Everything." A glowing core with six orbiting protocol nodes,
 * packets streaming along the links, and a drifting particle field.
 *
 * export function initHeroScene(canvas) -> { destroy() }
 */
import * as THREE from '../vendor/three.module.min.js'

const NODES = [
  { label: 'SSH',    color: '--accent',   radius: 2.35, speed: 0.30, tilt: [0.55, 0.15], phase: 0.0 },
  { label: 'TELNET', color: '--cyan',     radius: 2.05, speed: -0.24, tilt: [-0.7, 0.4], phase: 1.1 },
  { label: 'SERIAL', color: '--amber',    radius: 2.6,  speed: 0.19, tilt: [0.2, -0.9], phase: 2.2 },
  { label: 'RDP',    color: '--accent-2', radius: 2.2,  speed: -0.27, tilt: [1.1, 0.3], phase: 3.3 },
  { label: 'VNC',    color: '--green',    radius: 2.8,  speed: 0.22, tilt: [-0.35, -0.5], phase: 4.4 },
  { label: 'PHONE',  color: '--cyan',     radius: 1.9,  speed: -0.33, tilt: [0.9, -0.6], phase: 5.5 }
]

function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}

function makeGlowTexture(size = 128, inner = 0.0, soft = 1.0) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(inner, 'rgba(255,255,255,1)')
  g.addColorStop(0.25 * soft, 'rgba(255,255,255,0.55)')
  g.addColorStop(0.55 * soft, 'rgba(255,255,255,0.12)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const easeOutCubic = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3)
const easeOutBack = (t) => { const c1 = 1.4, c3 = c1 + 1; t = Math.min(1, Math.max(0, t)); return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2) }

export function initHeroScene(canvas) {
  const parent = canvas.parentElement
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

  /* ---------- renderer / camera ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0)
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)
  camera.position.set(0, 0.2, 8.2)
  const camBase = camera.position.clone()

  const rig = new THREE.Group()          // everything that tilts with scroll
  scene.add(rig)

  /* ---------- palette ---------- */
  let light = false
  const palette = {}
  function readPalette() {
    light = document.documentElement.dataset.theme === 'light'
    palette.accent = new THREE.Color(cssVar('--accent', '#89b4fa'))
    palette.accent2 = new THREE.Color(cssVar('--accent-2', '#cba6f7'))
    palette.green = new THREE.Color(cssVar('--green', '#7ee787'))
    palette.amber = new THREE.Color(cssVar('--amber', '#f9e2af'))
    palette.cyan = new THREE.Color(cssVar('--cyan', '#94e2d5'))
    palette.text = new THREE.Color(cssVar('--text', '#e6e9f2'))
    if (light) {
      // deepen for a light backdrop
      for (const k of ['accent', 'accent2', 'green', 'amber', 'cyan']) palette[k].multiplyScalar(0.72)
    }
  }
  readPalette()

  const glowTex = makeGlowTexture(128, 0, 1)
  const softTex = makeGlowTexture(256, 0, 1.6)

  /* ---------- core ---------- */
  const core = new THREE.Group()
  rig.add(core)

  const coreGeo = new THREE.IcosahedronGeometry(1.05, 1)
  const coreWire = new THREE.WireframeGeometry(coreGeo)
  const wirePos = coreWire.attributes.position
  const wireCol = new Float32Array(wirePos.count * 3)
  coreWire.setAttribute('color', new THREE.BufferAttribute(wireCol, 3))
  const coreLines = new THREE.LineSegments(coreWire, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }))
  core.add(coreLines)

  // faint inner facets
  const coreFill = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: palette.accent, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))
  core.add(coreFill)

  // inner glowing sphere + additive glow sprites
  const innerSphere = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }))
  core.add(innerSphere)
  const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: palette.accent, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }))
  coreGlow.scale.setScalar(4.2)
  core.add(coreGlow)
  const coreGlow2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: palette.accent2, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }))
  coreGlow2.scale.setScalar(1.9)
  core.add(coreGlow2)

  // outer halo ring (a second, larger icosahedron, very faint)
  const haloGeo = new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.45, 0))
  const halo = new THREE.LineSegments(haloGeo, new THREE.LineBasicMaterial({ color: palette.accent2, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }))
  core.add(halo)

  function colorCore() {
    const p = wirePos, c = coreWire.attributes.color
    const tmp = new THREE.Color()
    for (let i = 0; i < p.count; i++) {
      // gradient by position: top-left blue → bottom-right mauve
      const t = THREE.MathUtils.clamp((p.getX(i) - p.getY(i)) / 2.2 + 0.5, 0, 1)
      tmp.copy(palette.accent).lerp(palette.accent2, t)
      c.setXYZ(i, tmp.r, tmp.g, tmp.b)
    }
    c.needsUpdate = true
    coreFill.material.color.copy(palette.accent)
    coreGlow.material.color.copy(palette.accent)
    coreGlow2.material.color.copy(palette.accent2)
    halo.material.color.copy(palette.accent2)
    innerSphere.material.color.copy(light ? palette.accent.clone().lerp(new THREE.Color(0xffffff), 0.3) : palette.accent.clone().lerp(new THREE.Color(0xffffff), 0.8))
  }
  colorCore()

  /* ---------- nodes, rings, links, packets ---------- */
  const nodeGroup = new THREE.Group()
  rig.add(nodeGroup)

  const nodeGeo = new THREE.SphereGeometry(0.09, 16, 16)
  const nodes = NODES.map((def, i) => {
    const pivot = new THREE.Group()          // ring plane orientation
    pivot.rotation.set(def.tilt[0], def.tilt[1], 0)
    nodeGroup.add(pivot)

    const color = new THREE.Color()
    const ringGeo = new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: 129 }, (_, k) => { const a = (k / 128) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * def.radius, 0, Math.sin(a) * def.radius) })
    )
    const ring = new THREE.Line(ringGeo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false }))
    pivot.add(ring)

    const mesh = new THREE.Mesh(nodeGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }))
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }))
    glow.scale.setScalar(0.75)
    const holder = new THREE.Group()
    holder.add(mesh, glow)
    pivot.add(holder)

    // small halo ring around node (faces camera)
    const haloRing = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.165, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))
    holder.add(haloRing)

    // link line to the core
    const linkGeo = new THREE.BufferGeometry()
    linkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3))
    const link = new THREE.Line(linkGeo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }))
    scene.add(link)   // world space (we write world coords)

    // label
    const label = document.createElement('span')
    label.className = 'hero-node-label'
    label.textContent = def.label
    label.style.position = 'absolute'
    label.style.left = '0'
    label.style.top = '0'
    label.style.pointerEvents = 'none'
    label.style.willChange = 'transform, opacity'
    parent.appendChild(label)

    return { def, pivot, holder, mesh, glow, ring, haloRing, link, label, color, world: new THREE.Vector3(), angle: def.phase, flyIn: 1 + i * 0.08 }
  })

  function colorNodes() {
    for (const n of nodes) {
      n.color.copy(palette[n.def.color.replace('--', '').replace('-2', '2')] || palette.accent)
      n.ring.material.color.copy(n.color)
      n.glow.material.color.copy(n.color)
      n.haloRing.material.color.copy(n.color)
      n.link.material.color.copy(n.color)
      n.mesh.material.color.copy(light ? n.color.clone().lerp(new THREE.Color(0xffffff), 0.35) : new THREE.Color(0xffffff))
    }
  }
  colorNodes()

  // packets: a Points cloud, each packet parameterised by (node, t, dir, speed)
  const PACKETS_PER_LINK = 4
  const packetCount = nodes.length * PACKETS_PER_LINK
  const packetPos = new Float32Array(packetCount * 3)
  const packetCol = new Float32Array(packetCount * 3)
  const packets = []
  for (let i = 0; i < nodes.length; i++) {
    for (let k = 0; k < PACKETS_PER_LINK; k++) {
      packets.push({ node: i, t: Math.random(), dir: k % 2 ? 1 : -1, speed: 0.18 + Math.random() * 0.3 })
    }
  }
  const packetGeo = new THREE.BufferGeometry()
  packetGeo.setAttribute('position', new THREE.BufferAttribute(packetPos, 3))
  packetGeo.setAttribute('color', new THREE.BufferAttribute(packetCol, 3))
  const packetMat = new THREE.PointsMaterial({ size: 0.16, map: glowTex, vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true })
  const packetPts = new THREE.Points(packetGeo, packetMat)
  scene.add(packetPts)   // world space

  /* ---------- particle field ---------- */
  const FIELD = 620
  const fieldPos = new Float32Array(FIELD * 3)
  const fieldCol = new Float32Array(FIELD * 3)
  const fieldSeed = new Float32Array(FIELD)
  for (let i = 0; i < FIELD; i++) {
    const r = 3 + Math.random() * 7
    const th = Math.random() * Math.PI * 2
    const ph = Math.acos(2 * Math.random() - 1)
    fieldPos[i * 3] = r * Math.sin(ph) * Math.cos(th)
    fieldPos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.7
    fieldPos[i * 3 + 2] = r * Math.cos(ph) - 2
    fieldSeed[i] = Math.random() * Math.PI * 2
  }
  const fieldGeo = new THREE.BufferGeometry()
  fieldGeo.setAttribute('position', new THREE.BufferAttribute(fieldPos, 3))
  fieldGeo.setAttribute('color', new THREE.BufferAttribute(fieldCol, 3))
  const fieldMat = new THREE.PointsMaterial({ size: 0.06, map: glowTex, vertexColors: true, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })
  const field = new THREE.Points(fieldGeo, fieldMat)
  scene.add(field)

  function colorField() {
    const tmp = new THREE.Color()
    for (let i = 0; i < FIELD; i++) {
      const t = Math.random()
      tmp.copy(palette.accent).lerp(palette.accent2, t).multiplyScalar(light ? 0.85 : 0.55 + Math.random() * 0.45)
      fieldCol[i * 3] = tmp.r; fieldCol[i * 3 + 1] = tmp.g; fieldCol[i * 3 + 2] = tmp.b
    }
    fieldGeo.attributes.color.needsUpdate = true
  }
  colorField()

  function applyThemeIntensity() {
    const k = light ? 0.55 : 1
    coreGlow.material.opacity = 0.85 * k
    coreGlow2.material.opacity = 0.9 * k
    coreFill.material.opacity = light ? 0.08 : 0.045
    coreLines.material.opacity = light ? 1 : 0.95
    halo.material.opacity = 0.18 * (light ? 1.4 : 1)
    fieldMat.opacity = light ? 0.9 : 0.7
    packetMat.opacity = light ? 0.95 : 1
    for (const n of nodes) {
      n.glow.material.opacity = 0.95 * k
      n.link.material.opacity = light ? 0.35 : 0.22
      n.ring.material.opacity = light ? 0.2 : 0.11
    }
    if (light) {
      // additive blending on a light page is invisible; switch to normal blending
      const setBlend = (m) => { m.blending = THREE.NormalBlending; m.needsUpdate = true }
      ;[coreLines.material, coreFill.material, halo.material, fieldMat, packetMat].forEach(setBlend)
      coreGlow.material.blending = THREE.NormalBlending; coreGlow2.material.blending = THREE.NormalBlending
      nodes.forEach(n => { setBlend(n.ring.material); setBlend(n.link.material); setBlend(n.haloRing.material); n.glow.material.blending = THREE.NormalBlending })
    } else {
      const setBlend = (m) => { m.blending = THREE.AdditiveBlending; m.needsUpdate = true }
      ;[coreLines.material, coreFill.material, halo.material, fieldMat, packetMat].forEach(setBlend)
      coreGlow.material.blending = THREE.AdditiveBlending; coreGlow2.material.blending = THREE.AdditiveBlending
      nodes.forEach(n => { setBlend(n.ring.material); setBlend(n.link.material); setBlend(n.haloRing.material); n.glow.material.blending = THREE.AdditiveBlending })
    }
  }
  applyThemeIntensity()

  /* ---------- interaction state ---------- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, active: false }
  let scrollT = 0
  let width = 1, height = 1

  function onPointerMove(e) {
    const r = parent.getBoundingClientRect()
    pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1
    pointer.ty = -(((e.clientY - r.top) / r.height) * 2 - 1)
    pointer.active = true
  }
  function onPointerLeave() { pointer.active = false; pointer.tx = 0; pointer.ty = 0 }
  function onScroll() {
    const h = Math.max(1, window.innerHeight)
    scrollT = THREE.MathUtils.clamp(window.scrollY / h, 0, 1)
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  document.addEventListener('pointerleave', onPointerLeave)
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()

  function resize() {
    const r = parent.getBoundingClientRect()
    width = Math.max(1, Math.round(r.width))
    height = Math.max(1, Math.round(r.height))
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    // keep the composition framed on narrow canvases
    camera.fov = width < height ? 46 : 38
    camera.updateProjectionMatrix()
    canvas.style.width = width + 'px'
    canvas.style.height = height + 'px'
  }
  const ro = new ResizeObserver(() => { resize(); if (!running) renderOnce() })
  ro.observe(parent)
  resize()

  /* ---------- theme ---------- */
  function onTheme() {
    readPalette()
    colorCore()
    colorNodes()
    colorField()
    applyThemeIntensity()
    if (!running) renderOnce()
  }
  window.addEventListener('ternix:theme', onTheme)

  /* ---------- animation ---------- */
  const clock = new THREE.Clock(false)
  let running = false
  let raf = 0
  let visible = true
  let startTime = -1
  let elapsed = 0
  const v3 = new THREE.Vector3()
  const coreWorld = new THREE.Vector3()
  const zeroV = new THREE.Vector3()
  const tmpC = new THREE.Color()

  function update(dt, t) {
    // entry
    const entry = reduced ? 1 : easeOutBack(t / 1.25)
    const entryLin = reduced ? 1 : easeOutCubic(t / 1.1)
    core.scale.setScalar(Math.max(0.001, entry))

    // breathing + rotation
    const breathe = 1 + Math.sin(t * 1.3) * 0.025
    coreLines.scale.setScalar(breathe)
    coreFill.scale.setScalar(breathe)
    coreGlow.scale.setScalar(4.2 * (1 + Math.sin(t * 1.3) * 0.06))
    coreGlow2.scale.setScalar(1.9 * (1 + Math.sin(t * 2.1 + 1) * 0.08))
    innerSphere.material.opacity = 0.75 + Math.sin(t * 2.1 + 1) * 0.15
    core.rotation.y += dt * 0.18
    core.rotation.x = Math.sin(t * 0.35) * 0.18
    halo.rotation.y -= dt * 0.11
    halo.rotation.z += dt * 0.07

    // camera parallax
    const px = pointer.active ? pointer.tx : 0
    const py = pointer.active ? pointer.ty : 0
    pointer.x += (px - pointer.x) * Math.min(1, dt * 3)
    pointer.y += (py - pointer.y) * Math.min(1, dt * 3)
    camera.position.x = camBase.x + pointer.x * 0.35
    camera.position.y = camBase.y + pointer.y * 0.25 + scrollT * 0.9
    camera.position.z = camBase.z + scrollT * 0.6
    camera.lookAt(0, scrollT * 0.2, 0)

    // scroll tilt
    rig.rotation.x = THREE.MathUtils.lerp(rig.rotation.x, scrollT * 0.55, Math.min(1, dt * 4))
    rig.rotation.z = THREE.MathUtils.lerp(rig.rotation.z, scrollT * -0.12, Math.min(1, dt * 4))

    // nodes
    rig.updateMatrixWorld(true)
    core.getWorldPosition(coreWorld)
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]
      n.angle += dt * n.def.speed
      const fly = reduced ? 1 : easeOutCubic((t - 0.15 - i * 0.08) / 1.1)
      const r = n.def.radius * (1 + (1 - fly) * 2.2)
      n.holder.position.set(Math.cos(n.angle) * r, Math.sin(t * 0.9 + i) * 0.06, Math.sin(n.angle) * r)
      n.holder.updateMatrixWorld(true)
      n.holder.getWorldPosition(n.world)
      n.ring.material.opacity = (light ? 0.2 : 0.11) * entryLin
      n.glow.scale.setScalar(0.75 * (1 + Math.sin(t * 2.4 + i * 1.3) * 0.12) * fly)
      n.haloRing.lookAt(camera.position)
      n.haloRing.rotation.z += dt * 0.6
      n.haloRing.material.opacity = 0.55 * fly

      // link
      const lp = n.link.geometry.attributes.position
      lp.setXYZ(0, coreWorld.x, coreWorld.y, coreWorld.z)
      lp.setXYZ(1, n.world.x, n.world.y, n.world.z)
      lp.needsUpdate = true
      n.link.material.opacity = (light ? 0.35 : 0.22) * fly
    }

    // packets (world space)
    for (let i = 0; i < packets.length; i++) {
      const p = packets[i]
      p.t += dt * p.speed * p.dir
      if (p.t > 1) { p.t = 0; if (Math.random() < 0.3) p.dir = -p.dir, p.t = 1 }
      if (p.t < 0) { p.t = 1; if (Math.random() < 0.3) p.dir = -p.dir, p.t = 0 }
      const n = nodes[p.node]
      const fly = reduced ? 1 : easeOutCubic((t - 0.6 - p.node * 0.08) / 1.1)
      v3.copy(coreWorld).lerp(n.world, p.t)
      packetPos[i * 3] = v3.x; packetPos[i * 3 + 1] = v3.y; packetPos[i * 3 + 2] = v3.z
      // brighten near ends
      const edge = 0.7 + 0.3 * Math.sin(p.t * Math.PI)
      tmpC.copy(n.color).lerp(new THREE.Color(0xffffff), 0.55).multiplyScalar(edge * fly)
      packetCol[i * 3] = tmpC.r; packetCol[i * 3 + 1] = tmpC.g; packetCol[i * 3 + 2] = tmpC.b
    }
    packetGeo.attributes.position.needsUpdate = true
    packetGeo.attributes.color.needsUpdate = true

    // field drift
    field.rotation.y = t * 0.012 + pointer.x * 0.05
    field.rotation.x = pointer.y * -0.04 + scrollT * 0.15
    for (let i = 0; i < FIELD; i++) {
      fieldPos[i * 3 + 1] += Math.sin(t * 0.4 + fieldSeed[i]) * 0.0009
    }
    fieldGeo.attributes.position.needsUpdate = true
    fieldMat.opacity = (light ? 0.9 : 0.7) * entryLin
  }

  function updateLabels() {
    const camDist = camera.position.distanceTo(zeroV)
    for (const n of nodes) {
      v3.copy(n.world).project(camera)
      const x = (v3.x * 0.5 + 0.5) * width
      const y = (-v3.y * 0.5 + 0.5) * height
      const distToCam = n.world.distanceTo(camera.position)
      const behind = distToCam > camDist + 0.25 && Math.hypot(v3.x, v3.y) < 0.28
      const depthFade = THREE.MathUtils.clamp(1 - (distToCam - camDist) / 3.2, 0.35, 1)
      const fly = reduced ? 1 : easeOutCubic((elapsed - 0.5 - nodes.indexOf(n) * 0.08) / 1.0)
      const onScreen = v3.z < 1 && x > -40 && x < width + 40 && y > -20 && y < height + 20
      n.label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(16px, -50%)`
      n.label.style.opacity = onScreen ? (behind ? 0.15 : depthFade * fly).toFixed(2) : '0'
      if (behind) n.label.dataset.behind = '1'; else delete n.label.dataset.behind
    }
  }

  function renderOnce() {
    renderer.render(scene, camera)
    updateLabels()
  }

  function frame() {
    if (!running) return
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, clock.getDelta())
    elapsed += dt
    update(dt, elapsed)
    renderOnce()
  }

  function start() {
    if (running || destroyed) return
    running = true
    clock.start()
    raf = requestAnimationFrame(frame)
  }
  function stop() {
    running = false
    clock.stop()
    cancelAnimationFrame(raf)
  }
  function reconsider() {
    if (reduced) return
    if (visible && document.visibilityState !== 'hidden') start(); else stop()
  }

  const io = new IntersectionObserver((entries) => { visible = entries[0]?.isIntersecting ?? true; reconsider() }, { threshold: 0.02 })
  io.observe(parent)
  function onVisibility() { reconsider() }
  document.addEventListener('visibilitychange', onVisibility)

  let destroyed = false

  if (reduced) {
    // compose a fully settled frame, once
    update(0, 10)
    elapsed = 10
    renderOnce()
  } else {
    reconsider()
  }

  return {
    destroy() {
      destroyed = true
      stop()
      io.disconnect()
      ro.disconnect()
      window.removeEventListener('pointermove', onPointerMove)
      document.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('ternix:theme', onTheme)
      document.removeEventListener('visibilitychange', onVisibility)
      for (const n of nodes) n.label.remove()
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose()
        if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.dispose()) }
      })
      glowTex.dispose(); softTex.dispose()
      renderer.dispose()
    }
  }
}
