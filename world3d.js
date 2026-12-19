/* World3D – das 3D-Lagebild mit Babylon.js
 *
 * Jede Gruppe ist eine Insel, in der Mitte liegt das Neue (Leuchtturm, Halle, Baum …).
 * Menschen sind Figuren. Wer mitmacht, geht über die Brücke zur Mitte und leuchtet.
 *   Nebel     = spürbarer Widerstand (Ursache unbekannt) bzw. Nicht-Wissen, sobald bekannt
 *   Geröll    = Nicht-Können          Dornen = Nicht-Wollen          Schranke = Nicht-Dürfen
 *   Brücke    = Gruppe ist gestartet (rot und brüchig: überrollt)
 *   Himmel    = Vertrauen (Sturm bis Sonne)       Licht der Mitte = Qualität
 * Konkrete Hürden erscheinen nur, wenn das Team sie herausgefunden hat (Erkenntnisse),
 * in der verdeckten Sicht der Moderation oder in der Auflösung.
 * Alles ist prozedural erzeugt: keine Modelle, keine Texturen, nur Code.
 */
(function (root) {
  'use strict';
  const VERSION = '8.56.2';
  const CDN = ['https://cdn.jsdelivr.net/npm/babylonjs@' + VERSION + '/babylon.js', 'https://cdn.babylonjs.com/v' + VERSION + '/babylon.js', 'https://cdn.babylonjs.com/babylon.js'];
  const BK = ['W', 'K', 'O', 'D'];
  const BN = { W: 'Nicht-Wissen', K: 'Nicht-Können', O: 'Nicht-Wollen', D: 'Nicht-Dürfen' };
  let loading = null;

  function load() {
    if (root.BABYLON) return Promise.resolve(root.BABYLON);
    if (loading) return loading;
    loading = new Promise((res, rej) => {
      let i = 0;
      const next = () => {
        if (i >= CDN.length) { loading = null; rej(new Error('Babylon.js konnte nicht geladen werden')); return; }
        const s = document.createElement('script'); s.src = CDN[i++]; s.async = true;
        s.onload = () => root.BABYLON ? res(root.BABYLON) : next();
        s.onerror = () => { s.remove(); next(); };
        document.head.appendChild(s);
      };
      next();
    });
    return loading;
  }
  function supported() {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }

  /* ------------------------------------------------------------ Hilfen */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const SHADERS = {
    skyV: 'precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 vP;void main(){vP=position;gl_Position=worldViewProjection*vec4(position,1.0);}',
    skyF: 'precision highp float;varying vec3 vP;uniform vec3 top;uniform vec3 horizon;uniform vec3 sunDir;uniform vec3 sunCol;void main(){vec3 d=normalize(vP);float h=clamp(d.y,0.0,1.0);vec3 c=mix(horizon,top,pow(h,0.55));float s=max(dot(d,sunDir),0.0);c+=sunCol*(pow(s,600.0)*1.6+pow(s,12.0)*0.18);if(d.y<0.0)c=horizon*0.92;gl_FragColor=vec4(c,1.0);}',
    waterV: 'precision highp float;attribute vec3 position;uniform mat4 world;uniform mat4 worldViewProjection;uniform float time;varying vec3 vW;varying vec3 vN;' +
      'void main(){vec3 p=position;float a=p.x*0.18+time*0.9,b=p.z*0.21+time*0.7,c=(p.x+p.z)*0.5+time*1.6;' +
      'p.y+=sin(a)*0.16+cos(b)*0.13+sin(c)*0.05;float dx=cos(a)*0.0288+cos(c)*0.025;float dz=-sin(b)*0.0273+cos(c)*0.025;' +
      'vN=normalize(vec3(-dx,1.0,-dz));vec4 w=world*vec4(p,1.0);vW=w.xyz;gl_Position=worldViewProjection*vec4(p,1.0);}',
    waterF: 'precision highp float;varying vec3 vW;varying vec3 vN;uniform vec3 cam;uniform vec3 deep;uniform vec3 shallow;uniform vec3 horizon;uniform vec3 sunDir;uniform vec3 sunCol;uniform float time;' +
      'void main(){vec3 n=normalize(vN);vec3 v=normalize(cam-vW);float fr=pow(1.0-max(dot(n,v),0.0),4.0);' +
      'float r=length(vW.xz);vec3 base=mix(shallow,deep,smoothstep(8.0,70.0,r));' +
      'float sp=sin(vW.x*1.7+time*1.3)*sin(vW.z*1.9-time*1.1);base+=vec3(0.03)*smoothstep(0.6,1.0,sp);' +
      'vec3 col=mix(base,horizon,clamp(fr*0.85,0.0,0.85));float s=pow(max(dot(reflect(-sunDir,n),v),0.0),220.0);col+=sunCol*min(s*0.55,0.35);' +
      'float f=smoothstep(70.0,230.0,length(vW-cam));col=mix(col,horizon,f);gl_FragColor=vec4(col,1.0);}'
  };

  /* ------------------------------------------------------------ Welt */
  function create(host, opts) {
    const B = root.BABYLON;
    opts = opts || {};
    const coarse = root.matchMedia && root.matchMedia('(pointer:coarse)').matches;
    const quality = opts.quality || (coarse ? 'mittel' : 'hoch');
    const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const C3 = h => B.Color3.FromHexString(h);
    const V3 = (x, y, z) => new B.Vector3(x, y, z);

    // DOM
    const el = document.createElement('div'); el.className = 'w3d';
    el.innerHTML = '<canvas tabindex="0" aria-label="3D-Lagebild"></canvas><div class="w3d-tags"></div><div class="w3d-fx"></div><div class="w3d-banner" hidden></div><div class="w3d-card" hidden></div>' +
      '<div class="w3d-btns"><button type="button" data-w="legend" aria-pressed="false">Legende</button><button type="button" data-w="spin" aria-pressed="true">Drehen</button><button type="button" data-w="home">Übersicht</button><button type="button" data-w="full">Vollbild</button></div><div class="w3d-legend" hidden></div>';
    host.appendChild(el);
    const canvas = el.querySelector('canvas'), tagsEl = el.querySelector('.w3d-tags'), fxEl = el.querySelector('.w3d-fx'), bannerEl = el.querySelector('.w3d-banner'), cardEl = el.querySelector('.w3d-card'), legendEl = el.querySelector('.w3d-legend');

    const engine = new B.Engine(canvas, quality !== 'niedrig', { preserveDrawingBuffer: !!opts.preserve, stencil: true, powerPreference: 'high-performance' }, true);
    if (quality === 'mittel') engine.setHardwareScalingLevel(Math.max(1, 1.5 / (root.devicePixelRatio || 1)));
    if (quality === 'niedrig') engine.setHardwareScalingLevel(1.5);
    const scene = new B.Scene(engine);
    scene.clearColor = new B.Color4(0.6, 0.75, 0.9, 1);
    scene.ambientColor = new B.Color3(0.25, 0.25, 0.28);
    scene.fogMode = B.Scene.FOGMODE_EXP2; scene.fogDensity = 0.0055;
    scene.skipPointerMovePicking = true;

    const camera = new B.ArcRotateCamera('cam', -Math.PI / 2 - 0.35, 0.9, 52, V3(0, 1, 0), scene);
    camera.lowerRadiusLimit = 14; camera.upperRadiusLimit = 110; camera.lowerBetaLimit = 0.25; camera.upperBetaLimit = 1.36;
    camera.wheelDeltaPercentage = 0.01; camera.pinchDeltaPercentage = 0.004; camera.panningSensibility = 0; camera.minZ = 0.5; camera.maxZ = 900;
    camera.attachControl(canvas, true);
    camera.useAutoRotationBehavior = !reduced;
    if (camera.autoRotationBehavior) { camera.autoRotationBehavior.idleRotationSpeed = 0.045; camera.autoRotationBehavior.idleRotationWaitTime = 5000; camera.autoRotationBehavior.idleRotationSpinupTime = 2500; }

    const hemi = new B.HemisphericLight('hemi', V3(0.2, 1, 0.1), scene); hemi.intensity = 0.7; hemi.groundColor = new B.Color3(0.32, 0.3, 0.28);
    const sun = new B.DirectionalLight('sun', V3(-0.55, -0.75, 0.4).normalize(), scene); sun.position = sun.direction.scale(-90); sun.intensity = 1.2;
    let shadows = null;
    if (quality !== 'niedrig') {
      shadows = new B.ShadowGenerator(quality === 'hoch' ? 2048 : 1024, sun);
      shadows.usePercentageCloserFiltering = true; shadows.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM;
      shadows.bias = 0.0015; shadows.normalBias = 0.03; sun.shadowMinZ = 1; sun.shadowMaxZ = 220;
      sun.autoUpdateExtends = false; sun.orthoLeft = -60; sun.orthoRight = 60; sun.orthoTop = 60; sun.orthoBottom = -60;
    }
    const caster = m => { if (shadows) shadows.addShadowCaster(m, false); };
    const glow = new B.GlowLayer('glow', scene, { blurKernelSize: quality === 'hoch' ? 48 : 24, mainTextureRatio: 0.5 }); glow.intensity = 0.75;
    let pipe = null;
    if (quality !== 'niedrig') {
      pipe = new B.DefaultRenderingPipeline('pipe', true, scene, [camera]);
      pipe.samples = engine.webGLVersion > 1 && quality === 'hoch' ? 4 : 1;
      pipe.fxaaEnabled = true;
      pipe.bloomEnabled = true; pipe.bloomThreshold = 0.82; pipe.bloomWeight = 0.32; pipe.bloomKernel = 48; pipe.bloomScale = 0.5;
      pipe.imageProcessingEnabled = true;
      const ip = pipe.imageProcessing; ip.toneMappingEnabled = true; ip.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;
      ip.exposure = 1.15; ip.contrast = 1.08; ip.vignetteEnabled = true; ip.vignetteWeight = 1.4; ip.vignetteColor = new B.Color4(0.05, 0.08, 0.15, 0);
    }

    for (const k in SHADERS) { const t = k.endsWith('V') ? 'VertexShader' : 'FragmentShader'; B.Effect.ShadersStore['w3d' + k.slice(0, -1) + t] = SHADERS[k]; }
    const sky = B.MeshBuilder.CreateSphere('sky', { diameter: 800, segments: 24, sideOrientation: B.Mesh.BACKSIDE }, scene);
    const skyMat = new B.ShaderMaterial('skyM', scene, { vertex: 'w3dsky', fragment: 'w3dsky' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'top', 'horizon', 'sunDir', 'sunCol'] });
    skyMat.backFaceCulling = false; skyMat.disableDepthWrite = true; sky.material = skyMat; sky.isPickable = false; sky.infiniteDistance = true; sky.renderingGroupId = 0;
    const water = B.MeshBuilder.CreateGround('water', { width: 460, height: 460, subdivisions: quality === 'hoch' ? 180 : 100 }, scene);
    water.position.y = -0.05;
    const waterMat = new B.ShaderMaterial('waterM', scene, { vertex: 'w3dwater', fragment: 'w3dwater' }, { attributes: ['position'], uniforms: ['world', 'worldViewProjection', 'time', 'cam', 'deep', 'shallow', 'horizon', 'sunDir', 'sunCol'] });
    water.material = waterMat; water.isPickable = true; water.metadata = { water: 1 };
    glow.addExcludedMesh(sky); glow.addExcludedMesh(water);

    // gemeinsame Materialien und Texturen
    const mats = {};
    function mat(name, hex, o) {
      o = o || {};
      if (mats[name]) return mats[name];
      const m = new B.StandardMaterial(name, scene);
      m.diffuseColor = C3(hex); m.specularColor = new B.Color3(o.spec || 0.06, o.spec || 0.06, o.spec || 0.06); m.specularPower = 32;
      if (o.em) m.emissiveColor = C3(o.em);
      if (o.alpha != null) m.alpha = o.alpha;
      return mats[name] = m;
    }
    function softTex(name, inner, outer) {
      const t = new B.DynamicTexture(name, { width: 128, height: 128 }, scene, false);
      const ctx = t.getContext(); const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
      g.addColorStop(0, inner); g.addColorStop(1, outer); ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128); t.hasAlpha = true; t.update(); return t;
    }
    const puffTex = softTex('puff', 'rgba(255,255,255,0.9)', 'rgba(255,255,255,0)');
    const sparkTex = softTex('spark', 'rgba(255,255,255,1)', 'rgba(255,255,255,0)');
    const stripeTex = (() => { const t = new B.DynamicTexture('stripe', { width: 256, height: 32 }, scene, false); const c = t.getContext(); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#d63a2f'; c.fillRect(i * 32, 0, 32, 32); } t.update(); return t; })();

    // Vorlagen für Instanzen
    function template(name, build, material) { const m = build(); m.name = name; m.material = material; m.isVisible = false; m.isPickable = false; return m; }
    function thin(name, base, n, material, opt) {
      opt = opt || {};
      const m = base.clone(name); m.makeGeometryUnique && m.makeGeometryUnique(); m.isVisible = true; m.material = material; m.isPickable = false;
      m._mat = new Float32Array(16 * Math.max(1, n)); m.thinInstanceSetBuffer('matrix', m._mat, 16, false);
      if (opt.color) { m._col = new Float32Array(4 * Math.max(1, n)).fill(1); m.thinInstanceSetBuffer('color', m._col, 4, false); }
      m.alwaysSelectAsActiveMesh = true; m.receiveShadows = !!opt.receive; if (opt.cast !== false) caster(m);
      m._n = n; return m;
    }
    const tmpM = new B.Matrix(), tmpQ = new B.Quaternion(), tmpS = new B.Vector3(), tmpP = new B.Vector3();
    function setInst(m, i, x, y, z, s, yaw, pitch, roll, sy) {
      tmpS.set(s, sy == null ? s : sy, s); tmpP.set(x, y, z);
      B.Quaternion.RotationYawPitchRollToRef(yaw || 0, pitch || 0, roll || 0, tmpQ);
      B.Matrix.ComposeToRef(tmpS, tmpQ, tmpP, tmpM); tmpM.copyToArray(m._mat, i * 16);
    }
    function setCol(m, i, c, a) { const d = m._col; d[i * 4] = c.r; d[i * 4 + 1] = c.g; d[i * 4 + 2] = c.b; d[i * 4 + 3] = a == null ? 1 : a; }

    const personBase = (() => {
      const body = B.MeshBuilder.CreateCapsule('pb', { height: 0.95, radius: 0.24, tessellation: 10, subdivisions: 2 }, scene); body.position.y = 0.48;
      const head = B.MeshBuilder.CreateSphere('ph', { diameter: 0.36, segments: 8 }, scene); head.position.y = 1.1;
      const m = B.Mesh.MergeMeshes([body, head], true); m.isVisible = false; return m;
    })();
    const haloBase = template('halo', () => B.MeshBuilder.CreateIcoSphere('hb', { radius: 0.13, subdivisions: 2 }, scene), null);
    const plankBase = template('plank', () => B.MeshBuilder.CreateBox('pk', { width: 1.9, height: 0.12, depth: 0.42 }, scene), null);
    const postBase = template('post', () => B.MeshBuilder.CreateCylinder('po', { height: 0.9, diameter: 0.12, tessellation: 6 }, scene), null);
    const coneBase = template('thorn', () => { const c = B.MeshBuilder.CreateCylinder('th', { height: 1, diameterTop: 0, diameterBottom: 0.38, tessellation: 5 }, scene); c.bakeTransformIntoVertices(B.Matrix.Translation(0, 0.5, 0)); return c; }, null);
    const rockBase = template('rock', () => { const r = B.MeshBuilder.CreateIcoSphere('rk', { radius: 0.45, subdivisions: 1, flat: true }, scene); return r; }, null);
    const treeBase = (() => {
      const trunk = B.MeshBuilder.CreateCylinder('tt', { height: 0.9, diameterTop: 0.16, diameterBottom: 0.26, tessellation: 6 }, scene); trunk.position.y = 0.45;
      const c1 = B.MeshBuilder.CreateCylinder('t1', { height: 1.5, diameterTop: 0, diameterBottom: 1.4, tessellation: 7 }, scene); c1.position.y = 1.5;
      const c2 = B.MeshBuilder.CreateCylinder('t2', { height: 1.1, diameterTop: 0, diameterBottom: 1.0, tessellation: 7 }, scene); c2.position.y = 2.15;
      [trunk, c1, c2].forEach((m, i) => { const col = i ? new B.Color4(0.33, 0.55, 0.3, 1) : new B.Color4(0.42, 0.3, 0.2, 1); const n = m.getTotalVertices(); const cs = []; for (let k = 0; k < n; k++) cs.push(col.r, col.g, col.b, 1); m.setVerticesData(B.VertexBuffer.ColorKind, cs); });
      const m = B.Mesh.MergeMeshes([trunk, c1, c2], true); m.convertToFlatShadedMesh(); m.material = mat('vc', '#ffffff', { spec: 0.04 }); m.isVisible = false; return m;
    })();
    const houseBase = (() => {
      const box = B.MeshBuilder.CreateBox('hbx', { width: 1.6, height: 1.1, depth: 1.3 }, scene); box.position.y = 0.55;
      const roof = B.MeshBuilder.CreateCylinder('hrf', { height: 1.75, diameter: 1.45, tessellation: 3 }, scene); roof.rotation.z = Math.PI / 2; roof.rotation.y = 0; roof.position.y = 1.35; roof.scaling.y = 1; roof.scaling.x = 1;
      roof.bakeCurrentTransformIntoVertices();
      const colB = [0.95, 0.92, 0.86], colR = [0.75, 0.3, 0.22];
      [[box, colB], [roof, colR]].forEach(([m, c]) => { const n = m.getTotalVertices(); const cs = []; for (let k = 0; k < n; k++) cs.push(c[0], c[1], c[2], 1); m.setVerticesData(B.VertexBuffer.ColorKind, cs); });
      const m = B.Mesh.MergeMeshes([box, roof], true); m.convertToFlatShadedMesh(); m.material = mat('vc', '#ffffff', { spec: 0.04 }); m.isVisible = false; return m;
    })();
    const crateBase = template('crate', () => B.MeshBuilder.CreateBox('cr', { size: 0.55 }, scene), null);

    /* ------------------------------------------------------------ Aufbau je Szenario */
    let W = null; // aktuelle Welt
    let state = { T: 50, Q: 55 }, env = { s: 0.5, q: 0.5 }, envT = { s: 0.5, q: 0.5 };
    let time = 0, lastRes = null, lastEv = null, lastOver = {}, reveal = false, focusId = null, camGoal = null, built = null;

    function islandMesh(name, R, seed, pal) {
      const r = rng(seed), p = [r() * 6.28, r() * 6.28, r() * 6.28, r() * 6.28, r() * 6.28];
      const rings = 16, segs = 56, pos = [], col = [], idx = [];
      const land = C3(pal.land), sand = C3('#e9d9a6'), wet = C3('#a99a74'), rock = C3('#8b8577');
      const m = th => 1 + 0.11 * Math.sin(3 * th + p[0]) + 0.06 * Math.sin(5 * th + p[1]) + 0.035 * Math.sin(9 * th + p[2]);
      const hill = (x, z) => 0.22 * Math.sin(x * 0.55 + p[3]) * Math.cos(z * 0.5 + p[4]) + 0.08 * Math.sin(x * 1.7 + z * 1.3);
      const hAt = (t, x, z) => t < 0.8 ? 1.15 + hill(x, z) * sstep(0.0, 0.5, 1 - t / 0.8 + 0.3) : lerp(1.15 + hill(x, z) * 0.3, -2.4, sstep(0.8, 1.32, t));
      const push = (x, y, z, c) => { pos.push(x, y, z); col.push(c.r, c.g, c.b, 1); };
      const colFor = (y, t, x, z) => { const n = 0.04 * Math.sin(x * 2.1 + z * 1.7); if (y > 0.62 && t < 0.86) return new B.Color3(land.r + n, land.g + n, land.b + n * 0.5); if (y > 0.08) return sand; if (y > -0.6) return wet; return rock; };
      push(0, hAt(0, 0, 0), 0, colFor(1.2, 0, 0, 0));
      for (let j = 1; j <= rings; j++) {
        const t = j / rings * 1.32;
        for (let s = 0; s < segs; s++) {
          const th = s / segs * Math.PI * 2, rr = t * R * m(th), x = Math.cos(th) * rr, z = Math.sin(th) * rr, y = hAt(t, x, z);
          push(x, y, z, colFor(y, t, x, z));
        }
      }
      for (let s = 0; s < segs; s++) idx.push(0, 1 + s, 1 + (s + 1) % segs);
      for (let j = 1; j < rings; j++) for (let s = 0; s < segs; s++) {
        const a = 1 + (j - 1) * segs + s, b = 1 + (j - 1) * segs + (s + 1) % segs, c = 1 + j * segs + s, d = 1 + j * segs + (s + 1) % segs;
        idx.push(a, c, b, b, c, d);
      }
      const mesh = new B.Mesh(name, scene), vd = new B.VertexData();
      vd.positions = pos; vd.indices = idx; vd.colors = col; const nr = []; B.VertexData.ComputeNormals(pos, idx, nr); vd.normals = nr; vd.applyToMesh(mesh);
      mesh.convertToFlatShadedMesh(); mesh.material = mat('terrain', '#ffffff', { spec: 0.02 }); mesh.receiveShadows = true;
      return { mesh, top: (x, z) => { const rr = Math.sqrt(x * x + z * z) / R; return hAt(rr, x, z); }, m };
    }

    function build(X) {
      if (W) { W.dispose.forEach(m => { try { m.dispose(); } catch (e) {} }); }
      W = { X, id: X.id, dispose: [], isl: {}, figs: [], tags: {}, ps: [] };
      const own = m => { W.dispose.push(m); return m; };
      const pal = Object.assign({ sky: '#9fc4e8', water: '#1d5b8f', land: '#9bb069', accent: '#f5a623', hub: '#ffffff' }, (X.WORLD && X.WORLD.palette) || {});
      W.pal = pal; W.accent = C3(pal.accent);
      const ops = X.OPS, k = ops.length, RING = 17 + k * 1.15, HUB_R = 6.8;
      W.hubR = HUB_R;
      const hub = islandMesh('hubIsland', HUB_R, hashStr(X.id + 'hub'), pal); own(hub.mesh); hub.mesh.metadata = { hub: 1 };
      W.hubTop = hub.top;
      const plaza = own(B.MeshBuilder.CreateCylinder('plaza', { diameter: HUB_R * 1.25, height: 0.3, tessellation: 40 }, scene));
      plaza.position.y = 1.2; plaza.material = mat('plaza', '#d9d2c3', { spec: 0.04 }); plaza.receiveShadows = true;

      const totalPeople = X.TOTAL;
      const pMat = new B.StandardMaterial('pMat', scene); pMat.diffuseColor = new B.Color3(1, 1, 1); pMat.specularColor = new B.Color3(0.12, 0.12, 0.12); own(pMat);
      const people = own(thin('people', personBase, totalPeople, pMat, { color: true }));
      const haloMat = new B.StandardMaterial('haloMat', scene); haloMat.diffuseColor = W.accent; haloMat.emissiveColor = W.accent.scale(1.3); haloMat.disableLighting = true; own(haloMat);
      const halos = own(thin('halos', haloBase, totalPeople, haloMat, { cast: false }));
      W.people = people; W.halos = halos;

      // Inseln
      let fi = 0;
      ops.forEach((id, i) => {
        const D = X.DEPTS[id], ang = -Math.PI / 2 + (i + 0.5) / k * Math.PI * 2;
        const R = 3.5 + Math.sqrt(D.n) * 0.82, cx = Math.cos(ang) * RING, cz = Math.sin(ang) * RING;
        const seed = hashStr(X.id + id);
        const im = islandMesh('isl_' + id, R, seed, pal); own(im.mesh);
        im.mesh.position.set(cx, 0, cz); im.mesh.metadata = { dept: id };
        const dir = V3(-cx, 0, -cz).normalize(), yaw = Math.atan2(dir.x, dir.z);
        const I = { id, D, R, cx, cz, ang, dir, yaw, top: (x, z) => im.top(x - cx, z - cz), mesh: im.mesh, r: rng(seed) };
        // Häuser und Bäume
        const r = I.r, spots = [];
        const free = (x, z, d) => spots.every(s => (s[0] - x) ** 2 + (s[1] - z) ** 2 > d * d);
        const place = (maxR, d, avoidFront) => { for (let t = 0; t < 60; t++) { const a = r() * 6.283, rr = Math.sqrt(r()) * maxR, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr; const fr = (x - cx) * dir.x + (z - cz) * dir.z; if (avoidFront && fr > R * 0.35 && Math.abs((x - cx) * dir.z - (z - cz) * dir.x) < 1.6) continue; if (free(x, z, d)) { spots.push([x, z]); return [x, z]; } } return null; };
        const nh = 1 + Math.floor(D.n / 7);
        for (let h = 0; h < nh; h++) { const p = place(R * 0.45, 2.4, true); if (!p) continue; const hi = houseBase.createInstance('h_' + id + h); own(hi); hi.position.set(p[0], I.top(p[0], p[1]) - 0.05, p[1]); hi.rotation.y = yaw + (r() - 0.5) * 0.8; hi.scaling.setAll(0.9 + r() * 0.35); caster(hi); hi.isPickable = false; }
        const nt = 3 + Math.floor(r() * 4);
        for (let t = 0; t < nt; t++) { const p = place(R * 0.7, 1.3, true); if (!p) continue; const ti = treeBase.createInstance('t_' + id + t); own(ti); ti.position.set(p[0], I.top(p[0], p[1]) - 0.05, p[1]); ti.scaling.setAll(0.75 + r() * 0.6); ti.rotation.y = r() * 6; caster(ti); ti.isPickable = false; }
        // Figuren
        I.figs = [];
        for (let f = 0; f < D.n; f++) {
          const p = place(R * 0.68, 0.62, false) || [cx + (r() - 0.5) * R, cz + (r() - 0.5) * R];
          const home = V3(p[0], I.top(p[0], p[1]), p[1]);
          const fig = { i: fi++, dept: id, home, pos: home.clone(), path: [], on: false, wait: 0, phase: r() * 6, yaw: r() * 6.28, slot: f, tint: 0.85 + r() * 0.15 };
          W.figs.push(fig); I.figs.push(fig);
        }
        // Brücke
        const start = V3(cx + dir.x * R * 0.88, 0, cz + dir.z * R * 0.88), end = dir.scale(-HUB_R * 0.92);
        const L = B.Vector3.Distance(start, end), np = Math.max(8, Math.ceil(L / 0.5));
        I.bridge = { start, end, L, np, prog: 0, goal: 0, over: false };
        I.planks = own(thin('planks_' + id, plankBase, np, mat('wood', '#ffffff', { spec: 0.04 }), { color: true, receive: true }));
        I.posts = own(thin('posts_' + id, postBase, Math.ceil(np / 3) * 2 + 2, mat('woodD', '#6b4a2e'), {}));
        I.arch = t => { const x = lerp(start.x, end.x, t), z = lerp(start.z, end.z, t); return V3(x, 1.12 + Math.sin(Math.PI * t) * 0.95 + (t < 0.05 ? 0 : 0), z); };
        // Hürden
        I.thorns = own(thin('thorns_' + id, coneBase, 22, mat('thorn', '#7a1f2b', { spec: 0.1 }), {}));
        I.thornPos = []; for (let t = 0; t < 22; t++) { const a = t / 22 * 6.283 + r() * 0.12; const fr = Math.cos(a) * dir.x + Math.sin(a) * dir.z; if (fr > 0.93) { I.thornPos.push(null); continue; } const rr = R * im.m(a) * 0.9; const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr; I.thornPos.push([x, I.top(x, z) - 0.1, z, (r() - 0.5) * 0.5, (r() - 0.5) * 0.5, 0.7 + r() * 0.6]); }
        I.rocks = own(thin('rocks_' + id, rockBase, 8, mat('rockM', '#8f8778', { spec: 0.05 }), {}));
        I.rockPos = []; for (let t = 0; t < 8; t++) { const off = (t - 3.5) * 0.42 + (r() - 0.5) * 0.3, back = R * 0.55 + r() * 0.9; const x = cx + dir.x * back + dir.z * off, z = cz + dir.z * back - dir.x * off; I.rockPos.push([x, I.top(x, z), z, r() * 6, 0.7 + r() * 0.7]); }
        const gateBase = V3(cx + dir.x * R * 0.8 + dir.z * 1.25, 0, cz + dir.z * R * 0.8 - dir.x * 1.25); gateBase.y = I.top(gateBase.x, gateBase.z);
        I.gatePost = own(B.MeshBuilder.CreateBox('gp_' + id, { width: 0.25, height: 1.3, depth: 0.25 }, scene)); I.gatePost.position.set(gateBase.x, gateBase.y + 0.65, gateBase.z); I.gatePost.material = mat('gateP', '#3d4a57'); caster(I.gatePost);
        const arm = own(B.MeshBuilder.CreateBox('ga_' + id, { width: 2.7, height: 0.16, depth: 0.16, faceUV: [0, 1, 2, 3, 4, 5].map(() => new B.Vector4(0, 0, 1, 1)) }, scene));
        arm.setPivotPoint(V3(-1.35, 0, 0)); arm.position.set(gateBase.x + 1.35, gateBase.y + 1.2, gateBase.z);
        const pivot = own(new B.TransformNode('gpiv_' + id, scene)); pivot.position.set(gateBase.x, gateBase.y + 1.2, gateBase.z); pivot.rotation.y = yaw + Math.PI / 2;
        arm.parent = pivot; arm.position.set(1.35, 0, 0); arm.setPivotPoint(V3(-1.35, 0, 0));
        const armMat = new B.StandardMaterial('armM_' + id, scene); armMat.diffuseTexture = stripeTex; armMat.specularColor = new B.Color3(0.1, 0.1, 0.1); arm.material = own(armMat); caster(arm);
        I.arm = arm; I.armAng = 0; I.armGoal = 0; I.gateVis = 0;
        // Nebel
        const fog = new B.ParticleSystem('fog_' + id, quality === 'hoch' ? 220 : 120, scene); own(fog);
        fog.particleTexture = puffTex; fog.emitter = V3(cx, 1.8, cz);
        fog.minEmitBox = V3(-R * 0.9, -0.4, -R * 0.9); fog.maxEmitBox = V3(R * 0.9, 1.4, R * 0.9);
        fog.color1 = new B.Color4(0.92, 0.93, 0.96, 0.24); fog.color2 = new B.Color4(0.8, 0.83, 0.9, 0.2); fog.colorDead = new B.Color4(0.85, 0.87, 0.92, 0);
        fog.minSize = 2.2; fog.maxSize = 4.8; fog.minLifeTime = 4; fog.maxLifeTime = 7; fog.emitRate = 0;
        fog.direction1 = V3(-0.25, 0.04, -0.25); fog.direction2 = V3(0.25, 0.12, 0.25); fog.minEmitPower = 0.15; fog.maxEmitPower = 0.4; fog.updateSpeed = 0.012;
        fog.blendMode = B.ParticleSystem.BLENDMODE_STANDARD; fog.minAngularSpeed = -0.2; fog.maxAngularSpeed = 0.2; fog.start();
        I.fog = fog; I.fogRate = 0;
        I.thornK = 0; I.rockK = 0;
        W.isl[id] = I;
      });
      // Team auf der Mitte (Stab)
      if (X.STAB) {
        const D = X.DEPTS[X.STAB], r = rng(hashStr(X.id + 'stab'));
        const I = { id: X.STAB, D, figs: [], stab: true };
        for (let f = 0; f < D.n; f++) { const a = -Math.PI / 2 + (f - (D.n - 1) / 2) * 0.32 + Math.PI, rr = HUB_R * 0.38; const home = V3(Math.cos(a) * rr, 1.35, Math.sin(a) * rr); const fig = { i: fi++, dept: X.STAB, home, pos: home.clone(), path: [], on: false, wait: 0, phase: r() * 6, yaw: a, slot: f, tint: 1, stab: 1 }; W.figs.push(fig); I.figs.push(fig); }
        W.isl[X.STAB] = I;
      }
      buildHub(X, pal, own, hub);
      buildProps(X, pal, own);
      buildClouds(own);
      // Regen
      const rain = new B.ParticleSystem('rain', 1500, scene); own(rain);
      rain.particleTexture = sparkTex; rain.emitter = V3(0, 34, 0); rain.minEmitBox = V3(-55, 0, -55); rain.maxEmitBox = V3(55, 0, 55);
      rain.color1 = new B.Color4(0.75, 0.82, 0.95, 0.55); rain.color2 = new B.Color4(0.7, 0.78, 0.9, 0.4); rain.colorDead = new B.Color4(0.7, 0.8, 0.9, 0);
      rain.minSize = 0.06; rain.maxSize = 0.1; rain.minScaleY = 9; rain.maxScaleY = 14; rain.minLifeTime = 1.2; rain.maxLifeTime = 1.6;
      rain.direction1 = V3(-0.6, -10, 0.2); rain.direction2 = V3(-0.3, -10, 0.4); rain.minEmitPower = 2.6; rain.maxEmitPower = 3.2; rain.emitRate = 0;
      rain.billboardMode = B.ParticleSystem.BILLBOARDMODE_STRETCHED; rain.start(); W.rain = rain;

      // Beschriftungen
      tagsEl.innerHTML = '';
      Object.keys(W.isl).forEach(id => { if (W.isl[id].stab) return; const t = document.createElement('button'); t.type = 'button'; t.className = 'w3d-tag'; t.dataset.dept = id; tagsEl.appendChild(t); W.tags[id] = t; });
      const ht = document.createElement('div'); ht.className = 'w3d-tag hub'; tagsEl.appendChild(ht); W.tags._hub = ht;
      ht.textContent = (X.TXT && X.TXT.produkt) || 'Das Neue';
      W.figBuf = true;
      legend();
      built = X.id;
    }

    function buildHub(X, pal, own) {
      const type = (X.WORLD && X.WORLD.hub) || 'leuchtturm', acc = C3(pal.accent);
      const H = { type, light: own(new B.PointLight('hubL', V3(0, 9, 0), scene)) };
      H.light.diffuse = C3('#ffd9a0'); H.light.range = 40; H.light.intensity = 0.6;
      const vcol = (m, f) => { const p = m.getVerticesData(B.VertexBuffer.PositionKind), cs = []; for (let i = 0; i < p.length; i += 3) { const c = f(p[i], p[i + 1], p[i + 2]); cs.push(c[0], c[1], c[2], 1); } m.setVerticesData(B.VertexBuffer.ColorKind, cs); };
      if (type === 'leuchtturm') {
        const tower = own(B.MeshBuilder.CreateCylinder('tower', { height: 9, diameterTop: 1.7, diameterBottom: 2.8, tessellation: 28, subdivisions: 9 }, scene));
        vcol(tower, (x, y) => (Math.floor((y + 4.5) / 1.5) % 2) ? [0.97, 0.97, 0.95] : [0.82, 0.18, 0.16]);
        tower.convertToFlatShadedMesh(); tower.position.y = 1.35 + 4.5; tower.material = mat('vc', '#ffffff', { spec: 0.15 }); caster(tower); tower.receiveShadows = true;
        const gal = own(B.MeshBuilder.CreateCylinder('gal', { height: 0.25, diameter: 2.9, tessellation: 28 }, scene)); gal.position.y = 10.5; gal.material = mat('dark', '#2b3440'); caster(gal);
        const lamp = own(B.MeshBuilder.CreateCylinder('lamp', { height: 1.4, diameter: 1.5, tessellation: 16 }, scene)); lamp.position.y = 11.3;
        H.lampMat = new B.StandardMaterial('lampM', scene); H.lampMat.diffuseColor = C3('#fff3c4'); H.lampMat.emissiveColor = C3('#ffd76a'); lamp.material = own(H.lampMat);
        const roof = own(B.MeshBuilder.CreateCylinder('roof', { height: 1.3, diameterTop: 0, diameterBottom: 2.1, tessellation: 16 }, scene)); roof.position.y = 12.65; roof.material = mat('red', '#c0392b'); caster(roof);
        const beam = own(B.MeshBuilder.CreateCylinder('beam', { height: 30, diameterTop: 0.5, diameterBottom: 7, tessellation: 24, cap: B.Mesh.NO_CAP }, scene));
        beam.bakeTransformIntoVertices(B.Matrix.Translation(0, -15, 0).multiply(B.Matrix.RotationZ(Math.PI / 2)));
        const piv = own(new B.TransformNode('beamPiv', scene)); piv.position.y = 11.3; beam.parent = piv;
        H.beamMat = new B.StandardMaterial('beamM', scene); H.beamMat.emissiveColor = C3('#ffe7a0'); H.beamMat.diffuseColor = new B.Color3(0, 0, 0); H.beamMat.alpha = 0.12; H.beamMat.backFaceCulling = false; H.beamMat.disableLighting = true; H.beamMat.alphaMode = B.Engine.ALPHA_ADD; beam.material = own(H.beamMat); beam.isPickable = false;
        glow.addExcludedMesh(beam);
        H.piv = piv; H.light.position.y = 11.3; H.glowMesh = lamp;
      } else if (type === 'halle') {
        const hall = own(B.MeshBuilder.CreateBox('hall', { width: 6.2, height: 3, depth: 4.4 }, scene)); hall.position.y = 1.35 + 1.5; hall.material = mat('hallW', '#efe2c8', { spec: 0.04 }); caster(hall); hall.receiveShadows = true;
        const roof = own(B.MeshBuilder.CreateCylinder('hroof', { height: 6.8, diameter: 5.6, tessellation: 3 }, scene)); roof.rotation.z = Math.PI / 2; roof.bakeCurrentTransformIntoVertices(); roof.scaling.y = 0.55; roof.bakeCurrentTransformIntoVertices(); roof.position.y = 1.35 + 3 + 0.77;
        roof.material = mat('hroofM', '#b5532f', { spec: 0.05 }); caster(roof); roof.convertToFlatShadedMesh && roof.convertToFlatShadedMesh();
        H.winMat = new B.StandardMaterial('winM', scene); H.winMat.diffuseColor = C3('#3a2c1d'); H.winMat.emissiveColor = C3('#ffb347'); own(H.winMat);
        for (let i = 0; i < 4; i++) { const w = own(B.MeshBuilder.CreatePlane('win' + i, { width: 0.9, height: 1 }, scene)); const side = i < 2 ? 1 : -1; w.position.set(-1.6 + (i % 2) * 3.2, 1.35 + 1.6, side * 2.21); w.rotation.y = side > 0 ? Math.PI : 0; w.material = H.winMat; }
        const door = own(B.MeshBuilder.CreatePlane('door', { width: 1.2, height: 1.9 }, scene)); door.position.set(0, 1.35 + 0.95, -2.21); door.material = H.winMat;
        const lan = own(B.MeshBuilder.CreateSphere('lantern', { diameter: 1.1, segments: 12 }, scene)); lan.position.set(0, 7.7, 0); const lp = own(B.MeshBuilder.CreateCylinder('lanPole', { height: 1.2, diameter: 0.1 }, scene)); lp.position.set(0, 7.0, 0); lp.material = mat('dark', '#2b3440');
        H.lampMat = new B.StandardMaterial('lanM', scene); H.lampMat.emissiveColor = C3('#ffcf70'); H.lampMat.diffuseColor = C3('#ffe2a8'); lan.material = own(H.lampMat); H.glowMesh = lan; H.light.position.y = 7.7;
        // Herz-Schild aus zwei Kugeln und Kegel
        const h1 = own(B.MeshBuilder.CreateSphere('hs1', { diameter: 0.7, segments: 10 }, scene)), h2 = h1.clone('hs2'), h3 = own(B.MeshBuilder.CreateCylinder('hs3', { height: 0.8, diameterTop: 1.15, diameterBottom: 0, tessellation: 4 }, scene));
        h1.position.set(-0.28, 0.1, 0); h2.position.set(0.28, 0.1, 0); h3.position.set(0, -0.32, 0); h3.rotation.y = Math.PI / 4; h3.scaling.z = 0.55;
        const heart = B.Mesh.MergeMeshes([h1, h2, h3], true); own(heart); heart.position.set(0, 1.35 + 3.9, -2.4); heart.scaling.setAll(0.8);
        const hm = new B.StandardMaterial('heartM', scene); hm.diffuseColor = acc; hm.emissiveColor = acc.scale(0.55); heart.material = own(hm); caster(heart);
        W.dispose.push(h2);
      } else {
        const trunk = own(B.MeshBuilder.CreateCylinder('trunk', { height: 5.5, diameterTop: 0.8, diameterBottom: 1.7, tessellation: 10 }, scene)); trunk.position.y = 1.35 + 2.75; trunk.material = mat('bark', '#6d4c35'); caster(trunk);
        const canopy = own(new B.TransformNode('canopy', scene)); canopy.position.y = 1.35 + 6.2; H.canopy = canopy;
        const leaf = mat('leaf', '#4f9d55', { spec: 0.03 }), leaf2 = mat('leaf2', '#69b45e', { spec: 0.03 });
        [[0, 0.6, 0, 3.4], [-2.2, -0.3, 0.6, 2.4], [2.1, -0.2, -0.5, 2.5], [0.4, -0.4, 2.1, 2.2], [-0.5, -0.2, -2.2, 2.3], [1.3, 1.6, 0.9, 2], [-1.2, 1.4, -0.8, 2]].forEach((c, i) => {
          const s = own(B.MeshBuilder.CreateIcoSphere('cn' + i, { radius: c[3], subdivisions: 2, flat: true }, scene)); s.parent = canopy; s.position.set(c[0], c[1], c[2]); s.material = i % 2 ? leaf2 : leaf; caster(s); s.receiveShadows = true;
        });
        const shade = own(B.MeshBuilder.CreateDisc('shade', { radius: 5.2, tessellation: 40 }, scene)); shade.rotation.x = Math.PI / 2; shade.position.y = 1.37; const sm = new B.StandardMaterial('shadeM', scene); sm.diffuseColor = C3('#2b4a3a'); sm.alpha = 0.18; sm.disableLighting = true; shade.material = own(sm); H.shade = shade;
        H.flyMat = new B.StandardMaterial('flyM', scene); H.flyMat.emissiveColor = C3('#fff2a8'); H.flyMat.disableLighting = true; own(H.flyMat);
        H.flies = own(thin('flies', haloBase, 40, H.flyMat, { cast: false })); H.glowMesh = null; H.light.position.y = 7;
        H.lampMat = null;
      }
      // Fahne in Akzentfarbe
      const pole = own(B.MeshBuilder.CreateCylinder('pole', { height: 4.2, diameter: 0.1, tessellation: 6 }, scene)); pole.position.set(W.hubR * 0.52, 1.35 + 2.1, W.hubR * 0.3); pole.material = mat('dark', '#2b3440'); caster(pole);
      const flag = own(B.MeshBuilder.CreatePlane('flag', { width: 1.3, height: 0.8, sideOrientation: B.Mesh.DOUBLESIDE }, scene)); flag.position.set(W.hubR * 0.52 + 0.66, 1.35 + 3.75, W.hubR * 0.3); const fm = new B.StandardMaterial('flagM', scene); fm.diffuseColor = acc; fm.emissiveColor = acc.scale(0.2); fm.backFaceCulling = false; flag.material = own(fm); H.flag = flag;
      W.hub = H;
    }

    function buildProps(X, pal, own) {
      const theme = (X.WORLD && X.WORLD.theme) || 'hafen', r = rng(hashStr(X.id + 'props'));
      W.boats = [];
      if (theme === 'hafen' || theme === 'hitze') {
        for (let b = 0; b < 4; b++) {
          const hull = B.MeshBuilder.CreateBox('hull', { width: 1, height: 0.45, depth: 2.6 }, scene);
          const mast = B.MeshBuilder.CreateCylinder('mast', { height: 2.4, diameter: 0.08 }, scene); mast.position.y = 1.4;
          const sail = B.MeshBuilder.CreateCylinder('sail', { height: 1.8, diameterTop: 0, diameterBottom: 1.3, tessellation: 3 }, scene); sail.position.set(0, 1.5, 0.15); sail.scaling.x = 0.08;
          [hull, mast, sail].forEach((m, i) => { const c = i === 0 ? [0.55, 0.32, 0.2] : i === 1 ? [0.3, 0.25, 0.2] : (b % 2 ? [0.97, 0.95, 0.9] : [C3(pal.accent).r, C3(pal.accent).g, C3(pal.accent).b]); const n = m.getTotalVertices(), cs = []; for (let q = 0; q < n; q++) cs.push(c[0], c[1], c[2], 1); m.setVerticesData(B.VertexBuffer.ColorKind, cs); });
          const boat = B.Mesh.MergeMeshes([hull, mast, sail], true); own(boat); boat.material = mat('vc', '#ffffff'); caster(boat);
          const a = r() * 6.283, rr = 36 + r() * 14; W.boats.push({ m: boat, a, rr, sp: (r() < 0.5 ? -1 : 1) * (0.012 + r() * 0.01), ph: r() * 6 });
        }
      }
      if (theme === 'tafel') {
        const crates = own(thin('crates', crateBase, 18, mat('crateM', '#b07f4a', { spec: 0.04 }), { receive: true }));
        for (let c = 0; c < 18; c++) { const a = 0.35 + (c % 6) * 0.22, rr = W.hubR * 0.62 + Math.floor(c / 6) * 0.05, st = Math.floor(c / 6); setInst(crates, c, Math.cos(a) * rr, 1.35 + 0.28 + st * 0.55, Math.sin(a) * rr, 1, a + (r() - 0.5) * 0.3); }
        crates.thinInstanceBufferUpdated('matrix');
        const van = B.MeshBuilder.CreateBox('van', { width: 1.5, height: 1.3, depth: 3 }, scene); van.position.y = 0.95;
        const cab = B.MeshBuilder.CreateBox('cab', { width: 1.5, height: 0.9, depth: 1 }, scene); cab.position.set(0, 0.75, 1.95);
        [van, cab].forEach((m, i) => { const c = i ? [0.85, 0.9, 0.95] : [0.95, 0.95, 0.92]; const n = m.getTotalVertices(), cs = []; for (let q = 0; q < n; q++) cs.push(c[0], c[1], c[2], 1); m.setVerticesData(B.VertexBuffer.ColorKind, cs); });
        const v = B.Mesh.MergeMeshes([van, cab], true); own(v); v.material = mat('vc', '#ffffff'); v.position.set(-W.hubR * 0.55, 1.35, W.hubR * 0.25); v.rotation.y = 0.6; caster(v);
      }
      if (theme === 'hitze') {
        for (let p = 0; p < 5; p++) {
          const pole = B.MeshBuilder.CreateCylinder('pp', { height: 2, diameter: 0.07 }, scene); pole.position.y = 1;
          const top = B.MeshBuilder.CreateCylinder('pt', { height: 0.45, diameterTop: 0.05, diameterBottom: 2, tessellation: 10 }, scene); top.position.y = 2.1;
          [pole, top].forEach((m, i) => { const c = i ? (p % 2 ? [1, 0.55, 0.3] : [0.98, 0.95, 0.88]) : [0.3, 0.3, 0.3]; const n = m.getTotalVertices(), cs = []; for (let q = 0; q < n; q++) cs.push(c[0], c[1], c[2], 1); m.setVerticesData(B.VertexBuffer.ColorKind, cs); });
          const u = B.Mesh.MergeMeshes([pole, top], true); own(u); u.material = mat('vc', '#ffffff'); const a = 3.6 + p * 0.5, rr = W.hubR * 0.78; u.position.set(Math.cos(a) * rr, 1.35, Math.sin(a) * rr); caster(u);
        }
      }
    }

    function buildClouds(own) {
      W.clouds = [];
      const r = rng(77), cm = new B.StandardMaterial('cloudM', scene); cm.diffuseColor = new B.Color3(1, 1, 1); cm.emissiveColor = new B.Color3(0.55, 0.57, 0.6); cm.specularColor = new B.Color3(0, 0, 0); cm.alpha = 0.92; own(cm); W.cloudMat = cm;
      for (let c = 0; c < 9; c++) {
        const parts = []; const n = 4 + Math.floor(r() * 3);
        for (let i = 0; i < n; i++) { const s = B.MeshBuilder.CreateIcoSphere('cp', { radius: 1.6 + r() * 1.6, subdivisions: 2, flat: true }, scene); s.position.set(i * 1.9 - n, r() * 0.8, (r() - 0.5) * 2); s.scaling.y = 0.62; parts.push(s); }
        const m = B.Mesh.MergeMeshes(parts, true); own(m); m.material = cm; m.isPickable = false; glow.addExcludedMesh(m);
        const a = r() * 6.283, rr = 70 + r() * 60; m.position.set(Math.cos(a) * rr, 30 + r() * 14, Math.sin(a) * rr);
        W.clouds.push({ m, sp: 0.6 + r() * 0.8, base: 0.7 + r() * 0.6 });
      }
    }

    /* ------------------------------------------------------------ Zustand übernehmen */
    function knownOf(S) {
      const K = {};
      (S.ins || []).forEach(i => { const k = K[i.dept] || (K[i.dept] = { all: false, keys: {} }); if (i.txt.indexOf('O-Ton') >= 0) k.all = true; else BK.forEach(b => { if (i.txt.indexOf(BN[b]) >= 0) k.keys[b] = 1; }); });
      return K;
    }
    function update(S, X, o) {
      o = o || {};
      if (!S || !X) return;
      if (built !== X.id) build(X);
      reveal = !!o.reveal || S.phase === 'end';
      const known = knownOf(S);
      W.S = S; W.known = known;
      envT.s = sstep(28, 68, S.T); envT.q = clamp(S.Q / 100, 0, 1);
      // Figuren: wer macht mit?
      Object.keys(W.isl).forEach(id => {
        const I = W.isl[id], d = S.d[id]; if (!d) return;
        I.live = !!d.live; I.users = d.users; I.d = d;
        const isOn = I.figs.filter(f => f.on).length;
        if (!I.stab) {
          I.bridge.goal = d.live ? 1 : 0; I.bridge.over = !!(S.f && S.f.overrun && S.f.overrun[id]);
          const kn = reveal ? { all: true, keys: {} } : (known[id] || { all: false, keys: {} });
          const vis = b => kn.all || kn.keys[b];
          I.vis = { W: vis('W'), K: vis('K'), O: vis('O'), D: vis('D') };
          const anyKnown = I.vis.W || I.vis.K || I.vis.O || I.vis.D;
          const mx = Math.max(d.b.W, d.b.K, d.b.O, d.b.D);
          I.fogRate = I.vis.W ? Math.max(0, d.b.W - 15) * 1.1 : (anyKnown ? Math.max(0, mx - 30) * 0.35 : Math.max(0, mx - 15) * 0.9);
          I.thornK = I.vis.O ? sstep(20, 85, d.b.O) : 0;
          I.rockK = I.vis.K ? Math.round(sstep(15, 90, d.b.K) * 8) : 0;
          I.gateVis = I.vis.D && d.b.D >= 18 ? 1 : 0; I.armGoal = d.b.D >= 50 ? 0 : lerp(1.35, 0, sstep(18, 50, d.b.D));
        }
        if (d.users !== isOn) {
          let need = d.users - isOn, delay = 0;
          const pool = need > 0 ? I.figs.filter(f => !f.on) : I.figs.filter(f => f.on).reverse();
          pool.slice(0, Math.abs(need)).forEach(f => {
            f.on = need > 0; f.wait = delay; delay += 0.35 + Math.random() * 0.3;
            if (I.stab) { f.path = []; return; }
            const hs = hubSlot(I, f);
            const pts = [];
            for (let t = 0; t <= 8; t++) pts.push(I.arch(t / 8));
            if (f.on) f.path = [pts[0]].concat(pts.slice(1), [hs]); else f.path = pts.slice().reverse().concat([f.home.clone()]);
            if (!f.on) f.path.unshift(hubSlot(I, f));
          });
        }
      });
      // Ereignisse und Ergebnis als Effekt
      if (S.ev && S.step === 'lage' && (!lastEv || lastEv !== S.round + S.ev.titel)) { lastEv = S.round + S.ev.titel; banner((X.RN[S.round] ? X.RN[S.round].w + ' · ' : '') + S.ev.titel); }
      if (S.res && S.step === 'ergebnis' && lastRes !== S.res.r + ':' + S.seq) {
        const first = lastRes === null && o.initial; lastRes = S.res.r + ':' + S.seq;
        if (!first) Object.keys(S.res.by || {}).forEach(id => { const dd = S.res.by[id].d; if (dd && W.isl[id]) burst(id, dd); });
      }
      Object.keys(W.isl).forEach(id => { const ov = !!(S.f && S.f.overrun && S.f.overrun[id]); if (ov && !lastOver[id] && !o.initial) smoke(id); lastOver[id] = ov; });
      tagsUpdate();
      if (focusId) card(focusId);
    }
    function hubSlot(I, f) {
      const k = f.slot, a = I.ang + Math.PI + ((k % 6) - 2.5) * 0.11, rr = W.hubR * 0.86 - Math.floor(k / 6) * 0.62;
      return V3(Math.cos(a) * rr, 1.35, Math.sin(a) * rr);
    }

    /* ------------------------------------------------------------ Effekte */
    function banner(txt) {
      bannerEl.textContent = txt; bannerEl.hidden = false; bannerEl.classList.remove('on'); void bannerEl.offsetWidth; bannerEl.classList.add('on');
      clearTimeout(banner.t); banner.t = setTimeout(() => { bannerEl.hidden = true; }, 6500);
    }
    function burst(id, dd) {
      const I = W.isl[id], pos = I.stab ? V3(0, 2.5, 0) : V3(I.cx, 2.4, I.cz);
      const ps = new B.ParticleSystem('burst', 160, scene); ps.particleTexture = sparkTex; ps.emitter = pos.clone();
      ps.minEmitBox = V3(-1.5, 0, -1.5); ps.maxEmitBox = V3(1.5, 0.5, 1.5);
      if (dd > 0) { ps.color1 = new B.Color4(1, 0.9, 0.4, 1); ps.color2 = new B.Color4(0.5, 1, 0.6, 1); } else { ps.color1 = new B.Color4(0.6, 0.6, 0.65, 0.8); ps.color2 = new B.Color4(0.9, 0.4, 0.35, 0.8); }
      ps.colorDead = new B.Color4(1, 1, 1, 0); ps.minSize = 0.12; ps.maxSize = 0.32; ps.minLifeTime = 0.8; ps.maxLifeTime = 1.8;
      ps.direction1 = V3(-1, 4, -1); ps.direction2 = V3(1, 7, 1); ps.gravity = V3(0, -4, 0); ps.minEmitPower = 1; ps.maxEmitPower = 2.2;
      ps.manualEmitCount = Math.min(160, 30 + Math.abs(dd) * 12); ps.blendMode = B.ParticleSystem.BLENDMODE_ADD; ps.disposeOnStop = true; ps.targetStopDuration = 2.5; ps.start();
      floatTxt(pos, (dd > 0 ? '+' : '') + dd, dd > 0 ? 'up' : 'down');
    }
    function smoke(id) {
      const I = W.isl[id]; if (!I || I.stab) return;
      const ps = new B.ParticleSystem('smoke', 120, scene); ps.particleTexture = puffTex; ps.emitter = V3(I.bridge.start.x, 1.4, I.bridge.start.z);
      ps.color1 = new B.Color4(0.8, 0.25, 0.2, 0.55); ps.color2 = new B.Color4(0.35, 0.3, 0.3, 0.45); ps.colorDead = new B.Color4(0.2, 0.2, 0.2, 0);
      ps.minSize = 1; ps.maxSize = 2.6; ps.minLifeTime = 1.5; ps.maxLifeTime = 3; ps.direction1 = V3(-0.4, 1.5, -0.4); ps.direction2 = V3(0.4, 2.5, 0.4);
      ps.manualEmitCount = 70; ps.disposeOnStop = true; ps.targetStopDuration = 3.5; ps.start();
    }
    const fxQ = [];
    function floatTxt(pos, txt, cls) { const d = document.createElement('div'); d.className = 'w3d-float ' + cls; d.textContent = txt; fxEl.appendChild(d); fxQ.push({ d, pos: pos.clone(), t: 0 }); }

    /* ------------------------------------------------------------ Beschriftung, Karte, Legende */
    const lvl = v => v >= 65 ? 'hi' : v >= 40 ? 'mid' : 'lo';
    function tagsUpdate() {
      if (!W || !W.S) return;
      const X = W.X, TX = X.TXT || {};
      Object.keys(W.tags).forEach(id => {
        if (id === '_hub') return;
        const I = W.isl[id], t = W.tags[id], d = I.d; if (!d) return;
        const chips = BK.filter(b => I.vis && I.vis[b] && d.b[b] >= 40).map(b => '<i class="' + lvl(d.b[b]) + '">' + BN[b].replace('Nicht-', '') + '</i>').join('');
        t.innerHTML = '<b>' + I.D.icon + ' ' + esc(I.D.kurz) + '</b><span>' + d.users + '/' + I.D.n + (d.live ? ' · ' + esc(TX.live || 'live') : '') + '</span>' + (chips ? '<em>' + chips + '</em>' : '');
        t.classList.toggle('live', !!d.live); t.classList.toggle('over', !!I.bridge.over);
        t.setAttribute('aria-label', I.D.name + ': ' + d.users + ' von ' + I.D.n + (d.live ? ', ' + (TX.live || 'live') : ''));
      });
    }
    function card(id) {
      const I = W && W.isl[id]; if (!I || !I.d) { cardEl.hidden = true; return; }
      const X = W.X, d = I.d, TX = X.TXT || {};
      const rows = BK.map(b => I.vis[b] ? '<div class="r"><span>' + BN[b] + '</span><span class="bar"><i class="' + lvl(d.b[b]) + '" style="width:' + d.b[b] + '%"></i></span><span>' + (reveal ? d.b[b] : (d.b[b] >= 65 ? 'hoch' : d.b[b] >= 40 ? 'mittel' : 'niedrig')) + '</span></div>' : '').join('');
      cardEl.innerHTML = '<button type="button" class="x" data-w="close" aria-label="Schließen">×</button><h4>' + I.D.icon + ' ' + esc(I.D.name) + '</h4><p>' + d.users + ' von ' + I.D.n + ' ' + esc(TX.usersShort || 'machen mit') + '. ' + (d.live ? esc(TX.liveVerb || 'Gestartet') + '.' : esc(TX.notLive || 'nicht gestartet') + '.') + (I.bridge.over ? ' <b class="hi">Überrollt.</b>' : '') + '</p>' +
        (rows ? '<div class="rows">' + rows + '</div>' : '<p class="m">Die Ursachen sind noch im Nebel. Fragen, zuhören, mitarbeiten lichtet ihn.</p>');
      cardEl.hidden = false;
    }
    function legend() {
      const TX = (W && W.X.TXT) || {};
      legendEl.innerHTML = '<b>So liest du das Lagebild</b><ul>' +
        '<li><i class="sw fog"></i>Nebel: spürbarer Widerstand, Ursache unbekannt</li><li><i class="sw rock"></i>Geröll: Nicht-Können</li><li><i class="sw thorn"></i>Dornen: Nicht-Wollen</li><li><i class="sw gate"></i>Schranke: Nicht-Dürfen</li>' +
        '<li><i class="sw br"></i>Brücke: ' + esc(TX.einheit || 'Gruppe') + ' ' + esc(TX.live || 'gestartet') + ' (rot: überrollt)</li><li><i class="sw on"></i>Leuchtende Figur: ' + esc(TX.usersShort || 'macht mit') + '</li><li><i class="sw sky"></i>Himmel: ' + esc(TX.T || 'Vertrauen') + '</li><li><i class="sw hub"></i>Licht der Mitte: ' + esc(TX.Q || 'Qualität') + '</li></ul>' +
        '<p>Konkrete Hürden erscheinen erst, wenn das Team sie herausgefunden hat.</p>';
    }

    /* ------------------------------------------------------------ Bedienung */
    function focus(id) {
      focusId = id;
      if (!id || !W.isl[id] || W.isl[id].stab) { camGoal = { t: V3(0, 1, 0), r: 52 }; cardEl.hidden = true; focusId = null; return; }
      const I = W.isl[id]; camGoal = { t: V3(I.cx * 0.85, 1.2, I.cz * 0.85), r: 24 }; card(id);
    }
    scene.onPointerObservable.add(pi => {
      if (pi.type !== B.PointerEventTypes.POINTERTAP) return;
      const p = scene.pick(scene.pointerX, scene.pointerY, m => m.isPickable && m.metadata);
      const md = p && p.pickedMesh && p.pickedMesh.metadata;
      if (md && md.dept) focus(md.dept); else if (md && (md.water || md.hub)) focus(null);
    });
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-w],[data-dept]'); if (!b) return;
      if (b.dataset.dept) { focus(b.dataset.dept); return; }
      const a = b.dataset.w;
      if (a === 'close') focus(null);
      if (a === 'home') focus(null);
      if (a === 'legend') { legendEl.hidden = !legendEl.hidden; b.setAttribute('aria-pressed', String(!legendEl.hidden)); }
      if (a === 'spin') { const on = !camera.useAutoRotationBehavior; camera.useAutoRotationBehavior = on; if (on && camera.autoRotationBehavior) { camera.autoRotationBehavior.idleRotationSpeed = 0.045; camera.autoRotationBehavior.idleRotationWaitTime = 5000; } b.setAttribute('aria-pressed', String(on)); }
      if (a === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen().catch(() => {}); }
    });
    document.addEventListener('fullscreenchange', () => setTimeout(resize, 60));
    canvas.addEventListener('keydown', e => {
      if (!W) return; const ids = W.X.OPS; let i = ids.indexOf(focusId);
      if (e.key === 'ArrowRight') { focus(ids[(i + 1) % ids.length]); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { focus(ids[(i - 1 + ids.length) % ids.length]); e.preventDefault(); }
      else if (e.key === 'Escape') focus(null);
    });

    /* ------------------------------------------------------------ Bild für Bild */
    const cSky = { top: new B.Color3(), hor: new B.Color3() };
    function envColors(s) {
      const sk = C3(W.pal.sky), storm = C3('#7d8894'), stormTop = C3('#4f5a66');
      const top = B.Color3.Lerp(stormTop, new B.Color3(sk.r * 0.55, sk.g * 0.72, Math.min(1, sk.b * 1.1)), s);
      const hor = B.Color3.Lerp(storm, B.Color3.Lerp(sk, new B.Color3(1, 1, 1), 0.25), s);
      cSky.top.copyFrom(top); cSky.hor.copyFrom(hor);
    }
    const sunDir = new B.Vector3();
    function frame() {
      if (!W) return;
      const dt = Math.min(0.05, engine.getDeltaTime() / 1000); time += dt;
      env.s = lerp(env.s, envT.s, 1 - Math.exp(-dt * 1.2)); env.q = lerp(env.q, envT.q, 1 - Math.exp(-dt * 1.5));
      envColors(env.s);
      sunDir.copyFrom(sun.direction).scaleInPlace(-1).normalize();
      const sunCol = B.Color3.Lerp(C3('#b8c0c8'), C3('#ffe6b8'), env.s);
      skyMat.setColor3('top', cSky.top); skyMat.setColor3('horizon', cSky.hor); skyMat.setVector3('sunDir', sunDir); skyMat.setColor3('sunCol', sunCol.scale(env.s));
      scene.fogColor = cSky.hor; scene.clearColor.set(cSky.hor.r, cSky.hor.g, cSky.hor.b, 1);
      const wc = C3(W.pal.water);
      waterMat.setFloat('time', time); waterMat.setVector3('cam', camera.position); waterMat.setColor3('deep', B.Color3.Lerp(C3('#2d3b47'), wc.scale(0.7), env.s));
      waterMat.setColor3('shallow', B.Color3.Lerp(C3('#4d5f6b'), B.Color3.Lerp(wc, C3('#6fd0c9'), 0.45), env.s)); waterMat.setColor3('horizon', cSky.hor); waterMat.setVector3('sunDir', sunDir); waterMat.setColor3('sunCol', sunCol.scale(0.4 + env.s));
      sun.intensity = 0.55 + 0.95 * env.s; sun.diffuse = sunCol; hemi.intensity = 0.55 + 0.3 * env.s;
      if (pipe) pipe.imageProcessing.exposure = 1.0 + 0.2 * env.s;
      W.cloudMat.emissiveColor.set(0.35 + 0.3 * env.s, 0.37 + 0.3 * env.s, 0.42 + 0.28 * env.s);
      W.clouds.forEach((c, i) => { c.m.position.x += c.sp * dt * (1.4 - env.s); if (c.m.position.x > 130) c.m.position.x = -130; const sc = c.base * (1.25 - env.s * 0.6); c.m.scaling.set(sc, sc, sc); c.m.visibility = 0.55 + 0.45 * (1 - env.s); });
      W.rain.emitRate = Math.max(0, (0.32 - env.s) * 3200);
      // Mitte
      const H = W.hub, q = env.q;
      H.light.intensity = 0.2 + q * 1.1;
      if (H.lampMat) H.lampMat.emissiveColor = B.Color3.Lerp(C3('#5a4a2a'), C3('#ffd76a'), 0.25 + 0.75 * q);
      if (H.piv) { H.piv.rotation.y += dt * (0.35 + q * 0.6); H.beamMat.alpha = 0.03 + 0.14 * q; }
      if (H.winMat) { const share = W.S ? W.S.hist.length ? (W.S.hist[W.S.hist.length - 1].users / W.X.TOTAL) : 0 : 0; H.winMat.emissiveColor = B.Color3.Lerp(C3('#3a2a18'), C3('#ffb347'), 0.2 + 0.8 * Math.max(share, q * 0.4)); }
      if (H.canopy) {
        const share = W.S ? (W.X.ALL.reduce((s, id) => s + W.S.d[id].users, 0) / W.X.TOTAL) : 0;
        H.g = lerp(H.g == null ? 0.5 : H.g, 0.45 + 0.6 * share, 1 - Math.exp(-dt)); H.canopy.scaling.setAll(H.g); H.shade.scaling.setAll(0.4 + H.g * 0.7);
        const nf = Math.round(q * 40);
        for (let i = 0; i < 40; i++) { const a = time * (0.3 + (i % 5) * 0.07) + i * 2.4, rr = 2 + (i % 7) * 0.8; setInst(H.flies, i, Math.cos(a) * rr, 3.5 + Math.sin(time * 1.3 + i) * 1.2 + (i % 4), Math.sin(a) * rr, i < nf ? 0.55 : 0); }
        H.flies.thinInstanceBufferUpdated('matrix');
      }
      if (H.flag) H.flag.rotation.y = Math.sin(time * 1.6) * 0.25;
      W.boats.forEach(b => { b.a += b.sp * dt * 6; b.m.position.set(Math.cos(b.a) * b.rr, Math.sin(time * 1.2 + b.ph) * 0.12 + 0.05, Math.sin(b.a) * b.rr); b.m.rotation.y = -b.a + (b.sp > 0 ? 0 : Math.PI); b.m.rotation.z = Math.sin(time + b.ph) * 0.06; });
      // Inseln: Brücken, Hürden
      const ease = 1 - Math.exp(-dt * 3);
      Object.keys(W.isl).forEach(id => {
        const I = W.isl[id]; if (I.stab) return;
        const br = I.bridge; br.prog = clamp(br.prog + (br.goal > br.prog ? dt * 0.55 : -dt * 0.8), 0, 1);
        const wood = br.over ? new B.Color3(0.78, 0.36, 0.3) : new B.Color3(0.66, 0.48, 0.32);
        const dirYaw = Math.atan2(br.end.x - br.start.x, br.end.z - br.start.z);
        for (let p = 0; p < br.np; p++) {
          const t = (p + 0.5) / br.np, show = t <= br.prog, pt = I.arch(t), pt2 = I.arch(Math.min(1, t + 0.01)), pitch = -Math.atan2(pt2.y - pt.y, B.Vector3.Distance(new B.Vector3(pt.x, 0, pt.z), new B.Vector3(pt2.x, 0, pt2.z)));
          const broken = br.over && (p * 7919) % 5 === 0;
          setInst(I.planks, p, pt.x, pt.y + (broken ? -0.25 : 0), pt.z, show ? 1 : 0, dirYaw, pitch + (broken ? 0.4 : 0), broken ? 0.3 : 0);
          setCol(I.planks, p, p % 2 ? wood : wood.scale(0.88));
        }
        I.planks.thinInstanceBufferUpdated('matrix'); I.planks.thinInstanceBufferUpdated('color');
        let pi = 0; for (let p = 0; p <= br.np; p += 3) { const t = p / br.np, pt = I.arch(t), show = t <= br.prog ? 1 : 0; [-0.9, 0.9].forEach(o => { setInst(I.posts, pi++, pt.x + Math.cos(dirYaw) * o, pt.y + 0.45, pt.z - Math.sin(dirYaw) * o, show); }); }
        while (pi < I.posts._n) setInst(I.posts, pi++, 0, -50, 0, 0);
        I.posts.thinInstanceBufferUpdated('matrix');
        I.fog.emitRate = lerp(I.fog.emitRate, I.fogRate, ease);
        I.thornS = lerp(I.thornS || 0, I.thornK, ease);
        I.thornPos.forEach((tp, i) => { if (!tp) { setInst(I.thorns, i, 0, -50, 0, 0); return; } const s = I.thornS * tp[5]; setInst(I.thorns, i, tp[0], tp[1], tp[2], s > 0.02 ? 1 : 0, 0, tp[3], tp[4], s * 1.6); });
        I.thorns.thinInstanceBufferUpdated('matrix');
        I.rockS = lerp(I.rockS || 0, I.rockK, ease);
        I.rockPos.forEach((rp, i) => { const s = clamp(I.rockS - i, 0, 1); setInst(I.rocks, i, rp[0], rp[1] + 0.1, rp[2], s * rp[4], rp[3], rp[3] * 0.5, 0); });
        I.rocks.thinInstanceBufferUpdated('matrix');
        I.armAng = lerp(I.armAng, I.armGoal, ease); I.arm.rotation.z = I.armAng;
        const gv = lerp(I.gatePost.scaling.y, I.gateVis, ease); I.gatePost.scaling.y = Math.max(0.001, gv); I.arm.scaling.set(Math.max(0.001, gv), Math.max(0.001, gv), Math.max(0.001, gv)); I.gatePost.isVisible = I.arm.isVisible = gv > 0.02;
      });
      // Figuren
      const off = new B.Color3(0.82, 0.84, 0.88), stabCol = C3('#3a5b8c');
      W.figs.forEach(f => {
        if (f.wait > 0) f.wait -= dt;
        else if (f.path.length) {
          const tgt = f.path[0], dx = tgt.x - f.pos.x, dy = tgt.y - f.pos.y, dz = tgt.z - f.pos.z, dist = Math.sqrt(dx * dx + dy * dy + dz * dz), step = dt * 3.2;
          if (dist <= step) { f.pos.copyFrom(tgt); f.path.shift(); } else { f.pos.x += dx / dist * step; f.pos.y += dy / dist * step; f.pos.z += dz / dist * step; f.yaw = Math.atan2(dx, dz); }
          f.phase += dt * 11;
        }
        const walking = f.path.length && f.wait <= 0;
        const bob = walking ? Math.abs(Math.sin(f.phase)) * 0.1 : Math.sin(time * 1.5 + f.phase) * 0.015;
        const idleYaw = !walking && f.on && !f.stab ? Math.atan2(-f.pos.x, -f.pos.z) + Math.PI : f.yaw;
        setInst(W.people, f.i, f.pos.x, f.pos.y + bob, f.pos.z, 1, walking ? f.yaw : idleYaw);
        const c = f.on ? W.accent : (f.stab ? stabCol : off);
        setCol(W.people, f.i, f.on ? new B.Color3(lerp(1, c.r, 0.85), lerp(1, c.g, 0.85), lerp(1, c.b, 0.85)) : c.scale(f.tint));
        setInst(W.halos, f.i, f.pos.x, f.pos.y + 1.55 + Math.sin(time * 2 + f.phase) * 0.06, f.pos.z, f.on ? 1 : 0);
      });
      W.people.thinInstanceBufferUpdated('matrix'); W.people.thinInstanceBufferUpdated('color'); W.halos.thinInstanceBufferUpdated('matrix');
      // Kamera
      if (camGoal) {
        const k = 1 - Math.exp(-dt * 2.4);
        camera.target = B.Vector3.Lerp(camera.target, camGoal.t, k); camera.radius = lerp(camera.radius, camGoal.r, k);
        if (B.Vector3.Distance(camera.target, camGoal.t) < 0.05 && Math.abs(camera.radius - camGoal.r) < 0.1) camGoal = null;
      }
      // Beschriftungen projizieren
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return;
      const vp = camera.viewport.toGlobal(w, h), tm = scene.getTransformMatrix(), id4 = B.Matrix.IdentityReadOnly;
      const proj = p => B.Vector3.Project(p, id4, tm, vp);
      Object.keys(W.tags).forEach(id => {
        const t = W.tags[id]; const p = id === '_hub' ? V3(0, W.hub.type === 'leuchtturm' ? 14 : W.hub.type === 'baum' ? 11.5 : 8, 0) : V3(W.isl[id].cx, 4.2, W.isl[id].cz);
        const s = proj(p); const vis = s.z > 0 && s.z < 1;
        t.style.transform = 'translate(' + Math.round(s.x) + 'px,' + Math.round(s.y) + 'px) translate(-50%,-100%)'; t.style.opacity = vis ? '' : '0';
        if (id !== '_hub') t.classList.toggle('focus', id === focusId);
      });
      for (let i = fxQ.length - 1; i >= 0; i--) { const f = fxQ[i]; f.t += dt; const s = proj(f.pos.add(V3(0, 1 + f.t * 1.6, 0))); f.d.style.transform = 'translate(' + Math.round(s.x) + 'px,' + Math.round(s.y) + 'px) translate(-50%,-50%)'; f.d.style.opacity = String(Math.max(0, 1 - f.t / 2.4)); if (f.t > 2.4) { f.d.remove(); fxQ.splice(i, 1); } }
    }
    scene.onBeforeRenderObservable.add(frame);

    let running = true, visible = true;
    const loop = () => { if (running && visible && !document.hidden) scene.render(); };
    engine.runRenderLoop(loop);
    const io = root.IntersectionObserver ? new IntersectionObserver(es => { visible = es[0].isIntersecting; }) : null; if (io) io.observe(el);
    function resize() { engine.resize(); }
    const ro = root.ResizeObserver ? new ResizeObserver(() => resize()) : null; if (ro) ro.observe(el);
    root.addEventListener('resize', resize);

    return {
      el, scene, engine, camera,
      update, resize, focus,
      renderOnce() { scene.render(); },
      pause(v) { running = !v; },
      setTime(t) { time = t; },
      dispose() { running = false; if (io) io.disconnect(); if (ro) ro.disconnect(); root.removeEventListener('resize', resize); engine.stopRenderLoop(); scene.dispose(); engine.dispose(); el.remove(); }
    };
  }

  root.World3D = { load, supported, create, VERSION };
})(typeof window !== 'undefined' ? window : this);
