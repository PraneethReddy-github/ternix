/* ============================================================
   Ternix — vault scene (Three.js)
   The encrypted vault: a dark glass dodecahedron with glowing
   accent edges, a counter-rotating outer wireframe, a shell of
   particles that periodically "seals" (scatter → rush inward →
   lock with an edge flash → hold → loosen), and a 12-point key
   ring orbiting the whole thing.

   export function initVaultScene(canvas) → { destroy() }
   ============================================================ */
import * as THREE from '../vendor/three.module.min.js'

const PARTICLES = 1500
const RING_POINTS = 12
const CYCLE = 6.0 // seconds per seal cycle

/* ---------- helpers ---------- */
function cssVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}

function readPalette() {
  return {
    accent: new THREE.Color(cssVar('--accent', '#89b4fa')),
    accent2: new THREE.Color(cssVar('--accent-2', '#cba6f7')),
    cyan: new THREE.Color(cssVar('--cyan', '#94e2d5')),
    green: new THREE.Color(cssVar('--green', '#7ee787')),
    amber: new THREE.Color(cssVar('--amber', '#f9e2af')),
    light: document.documentElement.dataset.theme === 'light'
  }
}

/** Soft radial glow sprite, generated procedurally. */
function makeGlowTexture(size = 128, inner = 0.0, power = 1.0) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, inner * size, size / 2, size / 2, size / 2)
  g.addColorStop(0, `rgba(255,255,255,${1 * power})`)
  g.addColorStop(0.25, `rgba(255,255,255,${0.55 * power})`)
  g.addColorStop(0.55, `rgba(255,255,255,${0.14 * power})`)
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Crisp dot sprite for the particle shell. */
function makeDotTexture(size = 64) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,255,255,0.85)')
  g.addColorStop(0.6, 'rgba(255,255,255,0.18)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const easeOutBack = (t) => {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
}
const clamp01 = (v) => Math.min(1, Math.max(0, v))

/**
 * Seal-cycle state at time t (seconds within [0, CYCLE)).
 * Returns { seal: 0..1 (0 scattered, 1 locked), flash: 0..1 }.
 * Timeline:  0.0–1.6 scattered/drifting  (seal 0)
 *            1.6–3.0 rush inward         (seal 0→1, ease-in)
 *            3.0–3.3 lock flash
 *            3.0–4.8 hold sealed         (seal 1)
 *            4.8–6.0 loosen              (seal 1→0)
 */
function sealState(t) {
  let seal = 0
  let flash = 0
  if (t < 1.6) seal = 0
  else if (t < 3.0) {
    const p = (t - 1.6) / 1.4
    seal = p * p * (3 - 2 * p) // smoothstep
    seal = Math.pow(seal, 1.35) // slightly ease-in: the rush accelerates
  } else if (t < 4.8) seal = 1
  else seal = 1 - easeInOutCubic((t - 4.8) / 1.2)
  if (t >= 3.0 && t < 3.55) flash = 1 - clamp01((t - 3.0) / 0.55)
  return { seal, flash }
}

/* ============================================================ */
export function initVaultScene(canvas) {
  if (!canvas) return { destroy() {} }
  const parent = canvas.parentElement || canvas
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

  /* ---------- renderer ---------- */
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
      premultipliedAlpha: true
    })
  } catch (_e) {
    // No WebGL — leave the canvas blank; the page backdrop shows through.
    return { destroy() {} }
  }
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)
  camera.position.set(0, 0.3, 6.8)
  const camTarget = new THREE.Vector3(0, 0, 0)

  const root = new THREE.Group()
  scene.add(root)

  let palette = readPalette()
  const glowTex = makeGlowTexture(128)
  const dotTex = makeDotTexture(64)

  /* ---------- the vault: dark glass dodecahedron ---------- */
  const vaultGeo = new THREE.DodecahedronGeometry(1.25, 0)
  const vaultMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0e18,
    metalness: 0.35,
    roughness: 0.28,
    transparent: true,
    opacity: 0.86,
    transmission: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.2,
    emissive: new THREE.Color(0x0a0c16),
    emissiveIntensity: 1,
    side: THREE.FrontSide,
    depthWrite: true
  })
  const vault = new THREE.Mesh(vaultGeo, vaultMat)
  root.add(vault)

  // Emissive accent edges (thin) + a soft additive duplicate for the glow
  const edgesGeo = new THREE.EdgesGeometry(vaultGeo, 1)
  const edgeMat = new THREE.LineBasicMaterial({
    color: palette.accent.clone(),
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  const edges = new THREE.LineSegments(edgesGeo, edgeMat)
  vault.add(edges)

  // Vertex sparks at the dodecahedron corners
  const vertPos = []
  {
    const seen = new Set()
    const p = vaultGeo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const k = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`
      if (!seen.has(k)) { seen.add(k); vertPos.push(x, y, z) }
    }
  }
  const vertGeo = new THREE.BufferGeometry()
  vertGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertPos, 3))
  const vertMat = new THREE.PointsMaterial({
    map: glowTex,
    color: palette.accent2.clone(),
    size: 0.3,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true
  })
  const vertSparks = new THREE.Points(vertGeo, vertMat)
  vault.add(vertSparks)

  // Inner core glow (a single big additive sprite behind the vault)
  const coreGlowMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: palette.accent.clone(),
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false
  })
  const coreGlow = new THREE.Sprite(coreGlowMat)
  coreGlow.scale.setScalar(5.2)
  coreGlow.renderOrder = -1
  root.add(coreGlow)

  // Lock flash: a second sprite that pops on seal
  const flashMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false
  })
  const flash = new THREE.Sprite(flashMat)
  flash.scale.setScalar(5.5)
  root.add(flash)

  /* ---------- outer wireframe icosahedron ---------- */
  const outerGeo = new THREE.IcosahedronGeometry(2.25, 1)
  const outerEdges = new THREE.EdgesGeometry(outerGeo, 1)
  const outerMat = new THREE.LineBasicMaterial({
    color: palette.accent2.clone(),
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  const outer = new THREE.LineSegments(outerEdges, outerMat)
  root.add(outer)

  /* ---------- particle shell ---------- */
  // Each particle has a "sealed" position on a tight sphere (r≈1.75) and a
  // "scattered" position far out along the same direction with noise.
  const sealedPos = new Float32Array(PARTICLES * 3)
  const scatterPos = new Float32Array(PARTICLES * 3)
  const phase = new Float32Array(PARTICLES)
  const speed = new Float32Array(PARTICLES)
  const curPos = new Float32Array(PARTICLES * 3)
  const colors = new Float32Array(PARTICLES * 3)
  const sizes = new Float32Array(PARTICLES)

  const tmpC = new THREE.Color()
  for (let i = 0; i < PARTICLES; i++) {
    // Fibonacci sphere for an even sealed shell
    const y = 1 - (i / (PARTICLES - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const th = i * 2.399963229728653 // golden angle
    const x = Math.cos(th) * r
    const z = Math.sin(th) * r
    const rs = 1.72 + (Math.random() - 0.5) * 0.06
    sealedPos[i * 3] = x * rs
    sealedPos[i * 3 + 1] = y * rs
    sealedPos[i * 3 + 2] = z * rs

    const rd = 3.0 + Math.random() * 2.4
    const jx = (Math.random() - 0.5) * 1.4
    const jy = (Math.random() - 0.5) * 1.4
    const jz = (Math.random() - 0.5) * 1.4
    scatterPos[i * 3] = x * rd + jx
    scatterPos[i * 3 + 1] = y * rd + jy
    scatterPos[i * 3 + 2] = z * rd + jz

    phase[i] = Math.random() * Math.PI * 2
    speed[i] = 0.6 + Math.random() * 0.8
    sizes[i] = 0.035 + Math.random() * 0.05

    curPos[i * 3] = scatterPos[i * 3]
    curPos[i * 3 + 1] = scatterPos[i * 3 + 1]
    curPos[i * 3 + 2] = scatterPos[i * 3 + 2]
  }
  const partGeo = new THREE.BufferGeometry()
  partGeo.setAttribute('position', new THREE.BufferAttribute(curPos, 3))
  partGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  const partMat = new THREE.PointsMaterial({
    map: dotTex,
    size: 0.095,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true
  })
  const particles = new THREE.Points(partGeo, partMat)
  root.add(particles)

  const lightDeep = new THREE.Color(0x24306a)
  function colorParticles(seal) {
    // scattered → cool cyan/blue (plaintext drifting), sealed → accent/mauve (locked)
    const a = palette.cyan, b = palette.accent, c = palette.accent2
    for (let i = 0; i < PARTICLES; i++) {
      const mix = (i % 7) / 6
      tmpC.copy(a).lerp(b, mix) // scattered gradient
      const sealedC = tmpC.clone().lerp(c, 0.55 + 0.45 * mix)
      tmpC.lerp(sealedC, seal)
      if (palette.light) tmpC.lerp(lightDeep, 0.45)
      // sealed particles are a touch brighter
      const br = 0.75 + 0.25 * seal
      colors[i * 3] = tmpC.r * br
      colors[i * 3 + 1] = tmpC.g * br
      colors[i * 3 + 2] = tmpC.b * br
    }
    partGeo.attributes.color.needsUpdate = true
  }

  /* ---------- key ring: 12 bright orbiting points ---------- */
  const ringGroup = new THREE.Group()
  ringGroup.rotation.x = THREE.MathUtils.degToRad(64)
  ringGroup.rotation.z = THREE.MathUtils.degToRad(-18)
  root.add(ringGroup)

  const ringR = 2.95
  const ringLineGeo = new THREE.BufferGeometry()
  {
    const seg = 128
    const arr = new Float32Array((seg + 1) * 3)
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2
      arr[i * 3] = Math.cos(a) * ringR
      arr[i * 3 + 1] = Math.sin(a) * ringR
      arr[i * 3 + 2] = 0
    }
    ringLineGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3))
  }
  const ringLineMat = new THREE.LineBasicMaterial({
    color: palette.green.clone(),
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  ringGroup.add(new THREE.Line(ringLineGeo, ringLineMat))

  const keyGeo = new THREE.BufferGeometry()
  const keyPos = new Float32Array(RING_POINTS * 3)
  keyGeo.setAttribute('position', new THREE.BufferAttribute(keyPos, 3))
  const keyMat = new THREE.PointsMaterial({
    map: glowTex,
    color: palette.green.clone(),
    size: 0.42,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true
  })
  const keyPoints = new THREE.Points(keyGeo, keyMat)
  ringGroup.add(keyPoints)
  // a tighter bright pip on top of each glow
  const keyPipMat = new THREE.PointsMaterial({
    map: dotTex,
    color: 0xffffff,
    size: 0.09,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  ringGroup.add(new THREE.Points(keyGeo, keyPipMat))

  function placeKeyRing(t) {
    for (let i = 0; i < RING_POINTS; i++) {
      const a = (i / RING_POINTS) * Math.PI * 2 + t * 0.55
      keyPos[i * 3] = Math.cos(a) * ringR
      keyPos[i * 3 + 1] = Math.sin(a) * ringR
      keyPos[i * 3 + 2] = Math.sin(a * 3 + t) * 0.06
    }
    keyGeo.attributes.position.needsUpdate = true
  }

  /* ---------- lights ---------- */
  const keyLight = new THREE.PointLight(palette.accent.clone(), 12, 12, 2)
  keyLight.position.set(2.5, 2.2, 3.2)
  const fillLight = new THREE.PointLight(palette.accent2.clone(), 8, 12, 2)
  fillLight.position.set(-3, -1.5, 2.5)
  const rim = new THREE.DirectionalLight(0xffffff, 0.9)
  rim.position.set(-1, 3, -4)
  scene.add(keyLight, fillLight, rim, new THREE.AmbientLight(0x334, 0.8))

  /* ---------- theme ---------- */
  function applyPalette() {
    palette = readPalette()
    edgeMat.color.copy(palette.accent)
    vertMat.color.copy(palette.accent2)
    coreGlowMat.color.copy(palette.accent)
    outerMat.color.copy(palette.accent2)
    ringLineMat.color.copy(palette.green)
    keyMat.color.copy(palette.green)
    keyLight.color.copy(palette.accent)
    fillLight.color.copy(palette.accent2)
    // On a light backdrop additive glow washes out — deepen the body and
    // lean on stronger, more saturated edges/dots so the vault stays readable.
    // Blending: additive glow reads on dark; on light use normal blending
    // with deepened colours so the wire/particles don't vanish.
    const blend = palette.light ? THREE.NormalBlending : THREE.AdditiveBlending
    for (const m of [edgeMat, vertMat, coreGlowMat, flashMat, outerMat, partMat, ringLineMat, keyMat, keyPipMat]) {
      if (m.blending !== blend) { m.blending = blend; m.needsUpdate = true }
    }
    if (palette.light) {
      const deep = new THREE.Color(0x1b2550)
      edgeMat.color.copy(palette.accent).lerp(deep, 0.55)
      vertMat.color.copy(palette.accent2).lerp(deep, 0.45)
      coreGlowMat.color.copy(palette.accent).lerp(deep, 0.2)
      outerMat.color.copy(palette.accent2).lerp(deep, 0.55)
      ringLineMat.color.copy(palette.green).lerp(new THREE.Color(0x1f5a3a), 0.6)
      keyMat.color.copy(palette.green).lerp(new THREE.Color(0x1f5a3a), 0.5)
      keyPipMat.color.set(0xffffff)
      flashMat.color.copy(palette.accent2)
      vaultMat.color.set(0x141a2c)
      vaultMat.opacity = 0.96
      coreGlowMat.opacity = 0.22
      outerMat.opacity = 0.38
      edgeMat.opacity = 1
      partMat.opacity = 1
      partMat.size = 0.11
      ringLineMat.opacity = 0.3
    } else {
      keyPipMat.color.set(0xffffff)
      flashMat.color.set(0xffffff)
      vaultMat.color.set(0x0b0e18)
      vaultMat.opacity = 0.86
      coreGlowMat.opacity = 0.8
      outerMat.opacity = 0.3
      edgeMat.opacity = 0.95
      partMat.opacity = 0.9
      partMat.size = 0.095
      ringLineMat.opacity = 0.16
    }
    colorParticles(lastSeal)
  }
  const onTheme = () => applyPalette()
  window.addEventListener('ternix:theme', onTheme)

  /* ---------- sizing ---------- */
  function resize() {
    const w = Math.max(1, parent.clientWidth || canvas.clientWidth || 480)
    const h = Math.max(1, parent.clientHeight || canvas.clientHeight || 420)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // keep the vault framed on narrow canvases
    camera.fov = w < h ? 46 : 38
    camera.updateProjectionMatrix()
    if (!running) renderOnce()
  }
  const ro = new ResizeObserver(() => resize())
  ro.observe(parent)

  /* ---------- pointer parallax ---------- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
  const onPointer = (e) => {
    const r = canvas.getBoundingClientRect()
    if (!r.width || !r.height) return
    pointer.tx = ((e.clientX - r.left) / r.width - 0.5) * 2
    pointer.ty = ((e.clientY - r.top) / r.height - 0.5) * 2
  }
  const onPointerLeave = () => { pointer.tx = 0; pointer.ty = 0 }
  if (!reduced) {
    window.addEventListener('pointermove', onPointer, { passive: true })
    document.addEventListener('pointerleave', onPointerLeave)
  }

  /* ---------- animation ---------- */
  let running = false
  let visible = true
  let raf = 0
  let lastSeal = 0
  let entry = 0 // entry animation 0..1
  const whiteC = new THREE.Color(0xffffff)
  const clock = new THREE.Clock(false)
  let elapsed = 0

  function update(dt) {
    elapsed += dt
    const t = elapsed
    entry = Math.min(1, entry + dt / 1.1)
    const ent = easeOutBack(entry)

    const { seal, flash: fl } = sealState(t % CYCLE)
    lastSeal = seal

    // parallax
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3)
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3)
    camera.position.x = pointer.x * 0.5
    camera.position.y = 0.3 - pointer.y * 0.35
    camera.lookAt(camTarget)

    // root breathing + entry scale
    const breathe = 1 + Math.sin(t * 1.3) * 0.012
    root.scale.setScalar(Math.max(0.001, ent) * breathe)

    // vault rotation — slows while sealed (locked), drifts when open
    const spin = 0.22 - 0.12 * seal
    vault.rotation.y += dt * spin
    vault.rotation.x = Math.sin(t * 0.35) * 0.18
    vault.rotation.z = Math.cos(t * 0.27) * 0.08

    // outer cage counter-rotates
    outer.rotation.y -= dt * 0.11
    outer.rotation.x += dt * 0.05
    outer.rotation.z = Math.sin(t * 0.2) * 0.1

    // key ring
    ringGroup.rotation.y += dt * 0.06
    placeKeyRing(t)

    // particles: lerp between scatter/seal with per-particle lag + drift
    const pos = partGeo.attributes.position.array
    for (let i = 0; i < PARTICLES; i++) {
      // stagger: outer particles arrive slightly later than inner ones
      const lag = (i % 13) / 13 * 0.28
      const s = clamp01((seal - lag) / (1 - lag))
      const e = s * s * (3 - 2 * s)
      const ph = phase[i] + t * speed[i]
      const drift = (1 - e) * 0.22
      const jitter = e * 0.012
      const i3 = i * 3
      pos[i3] = scatterPos[i3] + (sealedPos[i3] - scatterPos[i3]) * e
        + Math.sin(ph) * drift + Math.sin(ph * 5.1) * jitter
      pos[i3 + 1] = scatterPos[i3 + 1] + (sealedPos[i3 + 1] - scatterPos[i3 + 1]) * e
        + Math.cos(ph * 1.3) * drift + Math.cos(ph * 4.3) * jitter
      pos[i3 + 2] = scatterPos[i3 + 2] + (sealedPos[i3 + 2] - scatterPos[i3 + 2]) * e
        + Math.sin(ph * 0.7) * drift
    }
    partGeo.attributes.position.needsUpdate = true
    particles.rotation.y += dt * (0.05 + 0.1 * seal)
    colorParticles(seal)

    // edge glow: base pulse + lock flash
    const pulse = 0.65 + 0.2 * Math.sin(t * 2.1)
    const lightBase = palette.light ? 1 : 0.95
    edgeMat.opacity = Math.min(1, lightBase * (0.75 + 0.25 * seal) * pulse + fl)
    if (palette.light) edgeMat.color.copy(palette.accent).lerp(lightDeep, 0.55).lerp(palette.accent2, fl * 0.9)
    else edgeMat.color.copy(palette.accent).lerp(whiteC, fl * 0.9)
    vertMat.size = 0.26 + 0.12 * seal + 0.3 * fl
    coreGlowMat.opacity = (palette.light ? 0.22 : 0.8) * (0.7 + 0.3 * seal) + fl * 0.35
    coreGlow.scale.setScalar(5.2 + fl * 1.6)
    flashMat.opacity = fl * (palette.light ? 0.35 : 0.7)
    flash.scale.setScalar(5.5 + (1 - fl) * 3)
    outerMat.opacity = (palette.light ? 0.38 : 0.3) + fl * 0.3
    keyLight.intensity = 12 + fl * 30
    fillLight.intensity = 8 + fl * 14
    vaultMat.emissive.copy(palette.accent).multiplyScalar(0.05 + 0.08 * seal + 0.5 * fl)
  }

  function renderOnce() {
    renderer.render(scene, camera)
  }

  function loop() {
    if (!running) return
    raf = requestAnimationFrame(loop)
    const dt = Math.min(0.05, clock.getDelta())
    update(dt)
    renderOnce()
  }

  function start() {
    if (running || reduced) return
    running = true
    clock.start()
    clock.getDelta()
    raf = requestAnimationFrame(loop)
  }
  function stop() {
    if (!running) return
    running = false
    cancelAnimationFrame(raf)
    clock.stop()
  }
  function syncRunning() {
    if (visible && !document.hidden) start()
    else stop()
  }

  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting)
    syncRunning()
  }, { threshold: 0.05 })
  io.observe(parent)
  const onVis = () => syncRunning()
  document.addEventListener('visibilitychange', onVis)

  /* ---------- initial frame ---------- */
  applyPalette()
  resize()
  if (reduced) {
    // Static sealed state, fully entered, mid-hold.
    entry = 1
    elapsed = 3.9
    update(0)
    renderOnce()
  } else {
    update(0)
    renderOnce()
    syncRunning()
  }

  /* ---------- teardown ---------- */
  function destroy() {
    stop()
    io.disconnect()
    ro.disconnect()
    document.removeEventListener('visibilitychange', onVis)
    window.removeEventListener('ternix:theme', onTheme)
    window.removeEventListener('pointermove', onPointer)
    document.removeEventListener('pointerleave', onPointerLeave)
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose()
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material]
        mats.forEach((m) => m.dispose())
      }
    })
    glowTex.dispose()
    dotTex.dispose()
    renderer.dispose()
  }

  return { destroy }
}
