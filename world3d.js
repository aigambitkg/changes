/* World3D – das 3D-Lagebild mit Babylon.js
 *
 * Ein zusammenhängender, realer Ort je Szenario (Firmengelände, Vereinsgelände, Stadtmitte).
 * Jede Gruppe hat dort ihr Gebäude und ihren Platz. Die Menschen bleiben an ihrem Arbeitsplatz.
 *   Leuchtendes Gerät in der Hand = arbeitet mit dem Neuen
 *   Sprechblase „Warum?“      = Nicht-Wissen        „Wie?“       = Nicht-Können
 *   Sprechblase „Will nicht“  = Nicht-Wollen        „Darf nicht“ = Nicht-Dürfen
 *   Sprechblase „…“           = etwas bremst, die Ursache kennt das Team noch nicht
 *   Leuchtende Leitung zur Mitte = Gruppe ist gestartet (rot: überrollt)
 * Maßnahmen werden als kleine Szene gezeigt: Die handelnde Person geht hin, darüber steht, was sie tut.
 * Alles ist prozedural erzeugt: keine Modelle, keine Bilddateien, nur Code.
 */
(function (root) {
  'use strict';
  const VERSION = '8.56.2';
  const CDN = ['https://cdn.jsdelivr.net/npm/babylonjs@' + VERSION + '/babylon.js', 'https://cdn.babylonjs.com/v' + VERSION + '/babylon.js', 'https://cdn.babylonjs.com/babylon.js'];
  const BK = ['W', 'K', 'O', 'D'];
  const BN = { W: 'Nicht-Wissen', K: 'Nicht-Können', O: 'Nicht-Wollen', D: 'Nicht-Dürfen' };
  const BUB = { W: { t: 'Warum?', c: '#1565c0' }, K: { t: 'Wie?', c: '#d98200' }, O: { t: 'Will nicht', c: '#c62828' }, D: { t: 'Darf nicht', c: '#6a3fb5' }, X: { t: '…', c: '#6b7785' }, A: { t: '!', c: '#8e1b14' }, J: { t: '✓', c: '#1a9b6c' }, S: { t: '· · ·', c: '#33455c' }, H: { t: 'Aha!', c: '#0e8fa3' } };
  const CELLS = ['W', 'K', 'O', 'D', 'X', 'A', 'J', 'S', 'H'], BIDX = {}; CELLS.forEach((k, i) => { BIDX[k] = i; });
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

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const SKY_V = 'precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 vP;void main(){vP=position;gl_Position=worldViewProjection*vec4(position,1.0);}';
  const SKY_F = 'precision highp float;varying vec3 vP;uniform vec3 top;uniform vec3 horizon;uniform vec3 sunDir;void main(){vec3 d=normalize(vP);float h=clamp(d.y,0.0,1.0);vec3 c=mix(horizon,top,pow(h,0.5));float s=max(dot(d,sunDir),0.0);c+=vec3(1.0,0.93,0.8)*(pow(s,500.0)*1.2+pow(s,10.0)*0.12);if(d.y<0.0)c=horizon;gl_FragColor=vec4(c,1.0);}';

  // Welche Art Szene ist eine Maßnahme? (nur für Symbol und Ton der Einblendung)
  function kind(id, name) {
    const s = (id + ' ' + name).toLowerCase();
    if (/druck|pflicht/.test(s)) return { i: '⚠️', bad: 1, typ: 'druck' };
    if (/stop|einspruch/.test(s)) return { i: '✋', bad: 1, typ: 'stop' };
    if (/l_schutz|schützen|erst das|erst die/.test(s)) return { i: '🛑', bad: 1, typ: 'schutz' };
    if (/vorbild|vorleb|probiere|gehe voran|l_vor/.test(s)) return { i: '🙌', typ: 'vorbild' };
    if (/stiftung|förder|budget|pauschale|fahrtkosten|übungszeit|zeit freigeben/.test(s)) return { i: '💶', typ: 'geld' };
    if (/zusage|regel|richtlinie|dsfa|check|beschluss|unterschr|_bv|vereinbar|rechte|folgenabsch/.test(s)) return { i: '📜', typ: 'regel' };
    if (/gespr|mitanp|unterwegs|schicht|zuhör|umfrage|zettel|kasten|sorgen|puls/.test(s)) return { i: '👂', typ: 'hoeren' };
    if (/train|üben|tandem|probe|pat:|pate|key|kärtchen|karten|magnet|unterweis|sprechstunde|hypercare|lernkarten/.test(s)) return { i: '🎓', typ: 'lernen' };
    if (/dank|fest|erfolg|kilos|anerkenn/.test(s)) return { i: '🎉', typ: 'feier' };
    if (/warum|komm|erklär|inform|dahinter|demo|vorführ|zeigen|werkstatt|workshop|offenes|offenlegen|sprachen|empfehl|townhall|ansage/.test(s)) return { i: '📣', typ: 'reden' };
    return { i: '🛠️', typ: 'technik' };
  }

  function create(host, opts) {
    const B = root.BABYLON;
    opts = opts || {};
    const coarse = root.matchMedia && root.matchMedia('(pointer:coarse)').matches;
    const quality = opts.quality || (coarse ? 'mittel' : 'hoch');
    const reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const C3 = h => B.Color3.FromHexString(h);
    const V3 = (x, y, z) => new B.Vector3(x, y, z);

    const el = document.createElement('div'); el.className = 'w3d';
    el.innerHTML = '<canvas tabindex="0" aria-label="3D-Lagebild"></canvas><div class="w3d-tags"></div><div class="w3d-fx"></div><div class="w3d-banner" hidden></div><div class="w3d-feed" aria-live="polite"></div><div class="w3d-card" hidden></div>' +
      '<div class="w3d-btns"><button type="button" data-w="legend" aria-pressed="false">Legende</button><button type="button" data-w="spin" aria-pressed="true">Drehen</button><button type="button" data-w="home">Übersicht</button><button type="button" data-w="full">Vollbild</button></div><div class="w3d-legend" hidden></div>';
    host.appendChild(el);
    const canvas = el.querySelector('canvas'), tagsEl = el.querySelector('.w3d-tags'), fxEl = el.querySelector('.w3d-fx'), bannerEl = el.querySelector('.w3d-banner'), cardEl = el.querySelector('.w3d-card'), legendEl = el.querySelector('.w3d-legend'), feedEl = el.querySelector('.w3d-feed');

    const engine = new B.Engine(canvas, quality !== 'niedrig', { preserveDrawingBuffer: !!opts.preserve, stencil: true, powerPreference: 'high-performance' }, true);
    if (quality === 'mittel') engine.setHardwareScalingLevel(Math.max(1, 1.5 / (root.devicePixelRatio || 1)));
    if (quality === 'niedrig') engine.setHardwareScalingLevel(1.5);
    const scene = new B.Scene(engine);
    scene.clearColor = new B.Color4(0.75, 0.85, 0.95, 1);
    scene.ambientColor = new B.Color3(0.3, 0.3, 0.32);
    scene.fogMode = B.Scene.FOGMODE_EXP2; scene.fogDensity = 0.0042;
    scene.skipPointerMovePicking = true;

    const HOME = { r: 72, b: 0.86 };
    const camera = new B.ArcRotateCamera('cam', -Math.PI / 2 - 0.3, HOME.b, HOME.r, V3(0, 1, 0), scene);
    camera.lowerRadiusLimit = 12; camera.upperRadiusLimit = 120; camera.lowerBetaLimit = 0.25; camera.upperBetaLimit = 1.4;
    camera.wheelDeltaPercentage = 0.01; camera.pinchDeltaPercentage = 0.004; camera.panningSensibility = 0; camera.minZ = 0.5; camera.maxZ = 900;
    camera.attachControl(canvas, true);
    camera.useAutoRotationBehavior = !reduced;
    const tuneSpin = () => { const a = camera.autoRotationBehavior; if (a) { a.idleRotationSpeed = 0.035; a.idleRotationWaitTime = 6000; a.idleRotationSpinupTime = 2500; } };
    tuneSpin();

    const hemi = new B.HemisphericLight('hemi', V3(0.2, 1, 0.1), scene); hemi.intensity = 0.62; hemi.groundColor = new B.Color3(0.42, 0.4, 0.38);
    const sun = new B.DirectionalLight('sun', V3(-0.5, -0.8, 0.35).normalize(), scene); sun.position = sun.direction.scale(-100); sun.intensity = 1.05; sun.diffuse = C3('#fff1d8');
    let shadows = null;
    if (quality !== 'niedrig') {
      shadows = new B.ShadowGenerator(quality === 'hoch' ? 2048 : 1024, sun);
      shadows.usePercentageCloserFiltering = true; shadows.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM;
      shadows.bias = 0.002; shadows.normalBias = 0.04; sun.shadowMinZ = 1; sun.shadowMaxZ = 240;
      sun.autoUpdateExtends = false; sun.orthoLeft = -55; sun.orthoRight = 55; sun.orthoTop = 55; sun.orthoBottom = -55;
    }
    const caster = m => { if (shadows) shadows.addShadowCaster(m, false); return m; };
    const glow = new B.GlowLayer('glow', scene, { blurKernelSize: quality === 'hoch' ? 32 : 16, mainTextureRatio: 0.5 }); glow.intensity = 0.55;
    if (quality !== 'niedrig') {
      const pipe = new B.DefaultRenderingPipeline('pipe', true, scene, [camera]);
      pipe.samples = engine.webGLVersion > 1 && quality === 'hoch' ? 4 : 1; pipe.fxaaEnabled = true;
      pipe.imageProcessingEnabled = true;
      const ip = pipe.imageProcessing; ip.toneMappingEnabled = true; ip.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = 1.0; ip.contrast = 1.1;
    }
    B.Effect.ShadersStore.w3dskyVertexShader = SKY_V; B.Effect.ShadersStore.w3dskyFragmentShader = SKY_F;
    const sky = B.MeshBuilder.CreateSphere('sky', { diameter: 800, segments: 16, sideOrientation: B.Mesh.BACKSIDE }, scene);
    const skyMat = new B.ShaderMaterial('skyM', scene, { vertex: 'w3dsky', fragment: 'w3dsky' }, { attributes: ['position'], uniforms: ['worldViewProjection', 'top', 'horizon', 'sunDir'] });
    skyMat.backFaceCulling = false; skyMat.disableDepthWrite = true; sky.material = skyMat; sky.isPickable = false; sky.infiniteDistance = true; glow.addExcludedMesh(sky);

    /* ------------------------------------------------------------ Baukasten */
    const tmpM = new B.Matrix(), tmpQ = new B.Quaternion(), tmpS = new B.Vector3(), tmpP = new B.Vector3();
    function setInst(m, i, x, y, z, s, yaw) {
      tmpS.set(s, s, s); tmpP.set(x, y, z); B.Quaternion.RotationYawPitchRollToRef(yaw || 0, 0, 0, tmpQ);
      B.Matrix.ComposeToRef(tmpS, tmpQ, tmpP, tmpM); tmpM.copyToArray(m._mat, i * 16);
    }
    function setCol(m, i, c) { const d = m._col; d[i * 4] = c.r; d[i * 4 + 1] = c.g; d[i * 4 + 2] = c.b; d[i * 4 + 3] = 1; }

    let W = null, time = 0, reveal = false, focusId = null, camGoal = null, built = null, lastRes = null, lastEv = null, peopleDirty = true;
    const fxQ = [], scenes = [], pulses = [];

    function build(X) {
      if (W) W.dispose.forEach(m => { try { m.dispose(); } catch (e) {} });
      scenes.length = 0; pulses.length = 0; feedEl.innerHTML = '';
      W = { X, dispose: [], zone: {}, figs: [], tags: {}, mats: {} };
      const own = m => { W.dispose.push(m); return m; };
      const cfg = X.WORLD || {}, pal = Object.assign({ sky: '#a9cdee', land: '#8fae6b', accent: '#f5a623', pflaster: '#cfd2d6' }, cfg.palette || {});
      W.pal = pal; W.accent = C3(pal.accent);
      const skyC = C3(pal.sky);
      skyMat.setColor3('top', new B.Color3(skyC.r * 0.5, skyC.g * 0.68, Math.min(1, skyC.b * 1.05))); const hor = B.Color3.Lerp(skyC, new B.Color3(1, 1, 1), 0.45);
      skyMat.setColor3('horizon', hor); skyMat.setVector3('sunDir', sun.direction.scale(-1)); scene.fogColor = hor; scene.clearColor.set(hor.r, hor.g, hor.b, 1);

      function mat(name, hex, o) {
        o = o || {}; if (W.mats[name]) return W.mats[name];
        const m = own(new B.StandardMaterial(name, scene)); m.diffuseColor = C3(hex); const sp = o.spec == null ? 0.05 : o.spec; m.specularColor = new B.Color3(sp, sp, sp);
        if (o.em) m.emissiveColor = C3(o.em); if (o.alpha != null) m.alpha = o.alpha; if (o.two) m.backFaceCulling = false;
        return W.mats[name] = m;
      }
      function box(p, w, h, d, x, y, z, m, o) {
        o = o || {}; const b = own(B.MeshBuilder.CreateBox('b', { width: w, height: h, depth: d }, scene)); b.parent = p; b.position.set(x, y, z); b.material = m; b.isPickable = false;
        if (o.ry) b.rotation.y = o.ry; if (o.rx) b.rotation.x = o.rx; if (o.cast !== false) caster(b); b.receiveShadows = o.recv !== false; return b;
      }
      function cyl(p, dia, h, x, y, z, m, o) { o = o || {}; const c = own(B.MeshBuilder.CreateCylinder('c', { diameter: dia, height: h, tessellation: o.t || 12, diameterTop: o.top == null ? dia : o.top }, scene)); c.parent = p; c.position.set(x, y, z); c.material = m; c.isPickable = false; if (o.rz) c.rotation.z = o.rz; if (o.cast !== false) caster(c); return c; }
      function plane(p, w, h, x, y, z, m, back) { const q = own(B.MeshBuilder.CreatePlane('p', { width: w, height: h }, scene)); q.parent = p; q.position.set(x, y, z); q.rotation.y = back ? 0 : Math.PI; q.material = m; q.isPickable = false; return q; }
      function prism(p, w, d, h, x, y, z, m) {
        const a = w / 2, c = d / 2, mesh = own(new B.Mesh('roof', scene)), vd = new B.VertexData();
        vd.positions = [-a, 0, -c, a, 0, -c, -a, 0, c, a, 0, c, -a, h, 0, a, h, 0]; vd.indices = [2, 5, 3, 2, 4, 5, 1, 4, 0, 1, 5, 4, 0, 4, 2, 3, 5, 1];
        const n = []; B.VertexData.ComputeNormals(vd.positions, vd.indices, n); vd.normals = n; vd.applyToMesh(mesh); mesh.convertToFlatShadedMesh();
        mesh.parent = p; mesh.position.set(x, y, z); mesh.material = m; mesh.isPickable = false; caster(mesh); return mesh;
      }
      function texMat(name, w, h, draw, o) {
        o = o || {}; const t = own(new B.DynamicTexture(name, { width: w, height: h }, scene, true)); draw(t.getContext(), w, h); t.update();
        const m = own(new B.StandardMaterial(name + 'M', scene)); m.diffuseTexture = t; m.specularColor = new B.Color3(0.08, 0.08, 0.08);
        if (o.em) { m.emissiveTexture = t; m.emissiveColor = new B.Color3(o.em, o.em, o.em); } return m;
      }
      function facade(seedStr, base, cols, rows, o) {
        o = o || {}; const r = rng(hashStr(seedStr));
        return texMat('fac' + seedStr, cols * 48, rows * 64, (c, w, h) => {
          c.fillStyle = base; c.fillRect(0, 0, w, h);
          for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
            c.fillStyle = r() < 0.22 ? '#ffe7a6' : (r() < 0.5 ? '#8fb0c9' : '#6c8ea8'); const wx = x * 48 + 7, wy = y * 64 + 12;
            c.fillRect(wx, wy, 34, o.band ? 30 : 38); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(wx, wy, 34, 5);
          }
          c.fillStyle = 'rgba(0,0,0,.12)'; for (let y = 1; y < rows; y++) c.fillRect(0, y * 64 - 2, w, 3);
        });
      }
      function sign(p, text, w, x, y, z, bg, back) {
        const m = texMat('sg' + text + bg, 512, 128, (c) => { c.fillStyle = bg; c.fillRect(0, 0, 512, 128); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; let fs = 64; c.font = '700 ' + fs + 'px system-ui,Segoe UI,Arial,sans-serif'; while (c.measureText(text).width > 480 && fs > 26) { fs -= 4; c.font = '700 ' + fs + 'px system-ui,Segoe UI,Arial,sans-serif'; } c.fillText(text, 256, 68); }, { em: 0.55 });
        box(p, w + 0.2, w / 4 + 0.2, 0.12, x, y, z + (back ? 0.08 : -0.08), mat('dark', '#27313d'));
        return plane(p, w, w / 4, x, y, z, m, back);
      }
      const M = { dark: mat('dark', '#27313d'), roof: mat('roofG', '#59626d'), glass: mat('glass', '#5d87a8', { spec: 0.5, em: '#1a2a36' }), white: mat('white', '#f4f4f1'), wood: mat('wood', '#a9794c'), metal: mat('metal', '#aeb6bf', { spec: 0.3 }), tyre: mat('tyre', '#1d2126') };

      /* Gebäudetypen (lokal: x quer, z zeigt zur Mitte; Gebäude steht hinten bei z < 0) */
      const TYP = {
        buero(p, z, o) {
          const fl = o.etagen || 2, w = o.breite || 9, d = 4.2, h = fl * 1.55 + 0.3;
          box(p, w, h, d, 0, h / 2, -4, facade(z.id + 'b', o.wand || '#dfe3e8', Math.round(w / 1.05), fl, { band: 1 }));
          box(p, w + 0.35, 0.22, d + 0.35, 0, h + 0.11, -4, M.roof); box(p, 1.2, 0.6, 0.9, w * 0.25, h + 0.52, -4.3, M.metal); box(p, 0.8, 0.45, 0.8, -w * 0.2, h + 0.45, -3.6, M.metal);
          plane(p, 1.5, 1.9, 0, 0.95, -1.88, M.glass); box(p, 2.4, 0.12, 1.1, 0, 2.1, -1.5, M.dark);
          return h;
        },
        halle(p, z, o) {
          const w = o.breite || 10.5, d = 5, h = 3.3, wall = mat('hw' + (o.wand || '#c9ced4'), o.wand || '#c9ced4', { spec: 0.15 });
          box(p, w, h, d, 0, h / 2, -4.2, wall); prism(p, w + 0.3, d + 0.3, 1.1, 0, h, -4.2, mat('hroof', '#7d868f', { spec: 0.2, two: 1 }));
          const gate = texMat('gate', 64, 64, (c) => { c.fillStyle = '#4a5560'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#3b444d'; for (let y = 0; y < 64; y += 8) c.fillRect(0, y, 64, 2); });
          [-w * 0.26, w * 0.26].forEach(x => plane(p, 2.6, 2.5, x, 1.25, -1.68, gate));
          box(p, w, 0.35, 0.05, 0, h - 0.5, -1.68, mat('stripe' + pal.accent, pal.accent)); cyl(p, 0.45, 1.6, w * 0.38, h + 1.2, -5, M.metal);
          return h + 0.8;
        },
        laden(p, z, o) {
          const w = o.breite || 7, h = 2.7; box(p, w, h, 4, 0, h / 2, -4, mat('lw' + (o.wand || '#efe9dd'), o.wand || '#efe9dd')); box(p, w + 0.3, 0.2, 4.3, 0, h + 0.1, -4, M.roof);
          plane(p, w * 0.55, 1.5, -w * 0.12, 1.15, -1.98, M.glass); plane(p, 1.1, 1.9, w * 0.32, 0.95, -1.98, M.dark);
          box(p, w * 0.9, 0.1, 1.2, 0, 2.2, -1.5, mat('awn' + (o.markise || pal.accent), o.markise || pal.accent), { rx: 0.25 });
          if (o.kreuz) { const g = mat('cross', '#19a34a', { em: '#0f7a35' }); box(p, 0.9, 0.3, 0.1, w * 0.36, h + 0.9, -2.1, g); box(p, 0.3, 0.9, 0.1, w * 0.36, h + 0.9, -2.1, g); }
          return h;
        },
        pavillon(p, z, o) {
          const w = o.breite || 8.5, h = 2.8; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(s => cyl(p, 0.18, h, s[0] * w * 0.46, h / 2, -3.6 + s[1] * 1.8, M.metal));
          box(p, w + 0.6, 0.18, 4.6, 0, h + 0.09, -3.6, mat('pav' + (o.wand || pal.accent), o.wand || pal.accent)); box(p, w, 1.1, 0.15, 0, 0.55, -5.3, mat('lw#efe9dd', '#efe9dd'));
          return h;
        },
        haeuser(p, z, o) {
          ['#f1e3c6', '#e9d5d0', '#dfe6d5'].forEach((c, i) => { const x = (i - 1) * 3.3; box(p, 2.9, 2.5, 3.4, x, 1.25, -4, mat('hs' + c, c)); prism(p, 3.2, 3.8, 1.5, x, 2.5, -4, mat('hr' + i, ['#a8503a', '#8a4a3c', '#6f5a52'][i], { two: 1 })); plane(p, 0.7, 1.5, x - 0.6, 0.75, -2.28, M.dark); plane(p, 0.8, 0.8, x + 0.6, 1.4, -2.28, M.glass); });
          return 3.6;
        },
        rathaus(p, z, o) {
          const h = TYP.buero(p, z, { etagen: 2, breite: 7.5, wand: o.wand || '#e8dcc6' }); box(p, 1.8, 6.8, 1.8, -2.2, 3.4, -4.4, mat('lw' + (o.wand || '#e8dcc6'), o.wand || '#e8dcc6'));
          const top = own(B.MeshBuilder.CreateCylinder('tt', { diameterTop: 0, diameterBottom: 2.7, height: 1.6, tessellation: 4 }, scene)); top.parent = p; top.position.set(-2.2, 7.6, -4.4); top.rotation.y = Math.PI / 4; top.material = mat('hr0', '#a8503a'); caster(top);
          const clock = own(B.MeshBuilder.CreateDisc('clk', { radius: 0.55, tessellation: 24 }, scene)); clock.parent = p; clock.position.set(-2.2, 5.7, -3.48); clock.rotation.y = Math.PI; clock.material = mat('clock', '#fffdf5', { em: '#666' });
          return h;
        },
        sport(p, z, o) {
          const pitch = texMat('pitch', 256, 256, (c) => { c.fillStyle = '#5c9b4b'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 8; i += 2) { c.fillStyle = '#65a653'; c.fillRect(i * 32, 0, 32, 256); } c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(8, 8, 240, 240); c.beginPath(); c.moveTo(8, 128); c.lineTo(248, 128); c.stroke(); c.beginPath(); c.arc(128, 128, 34, 0, 7); c.stroke(); });
          const g = own(B.MeshBuilder.CreateGround('pitchG', { width: 12.4, height: 6.4 }, scene)); g.parent = p; g.position.set(0, 0.13, -3.2); g.material = pitch; g.receiveShadows = true; g.isPickable = false;
          [-1, 1].forEach(s => { cyl(p, 0.1, 1.5, s * 6, 0.75, -4.2, M.white); cyl(p, 0.1, 1.5, s * 6, 0.75, -2.2, M.white); box(p, 0.1, 0.1, 2.1, s * 6, 1.5, -3.2, M.white); });
          box(p, 3, 2.2, 2, 4.2, 1.1, -0.2 - 6.2, mat('lw#efe9dd', '#efe9dd')); box(p, 3.3, 0.18, 2.3, 4.2, 2.3, -6.4, M.roof);
          return 2.2;
        }
      };
      /* Requisiten */
      function wheelSet(p, hw, zf, zb, par) { [[-hw, zf], [hw, zf], [-hw, zb], [hw, zb]].forEach(q => { const c = cyl(par, 0.55, 0.22, q[0], 0.28, q[1], M.tyre, { rz: Math.PI / 2, t: 10 }); }); }
      const PROP = {
        vans(p, z, o) { [0, 1].forEach(i => { const n = own(new B.TransformNode('van', scene)); n.parent = p; n.position.set(5.2 - i * 0.2, 0.12, -0.6 + i * 3.1); n.rotation.y = -Math.PI / 2 + 0.05 * i; const c = mat('van' + (o.fahrzeug || '#f4f4f1'), o.fahrzeug || '#f4f4f1', { spec: 0.3 }); box(n, 1.6, 1.5, 2.6, 0, 1.05, -0.5, c); box(n, 1.6, 1.0, 1.0, 0, 0.8, 1.25, c); plane(n, 1.4, 0.55, 0, 1.05, 1.76, M.glass, false); box(n, 1.62, 0.3, 2.61, 0, 0.75, -0.5, mat('stripe' + pal.accent, pal.accent)); wheelSet(p, 0.8, 1.1, -1.2, n); }); },
        autos(p, z, o) { [0, 1, 2].forEach(i => { const n = own(new B.TransformNode('car', scene)); n.parent = p; n.position.set(5.3, 0.12, -1.5 + i * 2.2); n.rotation.y = -Math.PI / 2; const c = mat('car' + i + (o.fahrzeug || ''), o.fahrzeug || ['#2f4a7a', '#8d99a6', '#f4f4f1'][i], { spec: 0.4 }); box(n, 1.4, 0.55, 3, 0, 0.6, 0, c); box(n, 1.25, 0.5, 1.5, 0, 1.1, -0.15, M.glass); wheelSet(p, 0.7, 0.95, -0.95, n); }); },
        paletten(p, z, o) { const cols = o.ware || ['#b98a52', '#b98a52', '#c9a06a']; [[-5.3, 0.2], [-5.3, 1.9], [-5.1, 3.6]].forEach((q, i) => { box(p, 1.2, 0.14, 1, q[0], 0.2, q[1], M.wood); for (let k = 0; k < 2 + (i % 2); k++) box(p, 1.05, 0.5, 0.9, q[0], 0.52 + k * 0.52, q[1], mat('ware' + cols[(i + k) % cols.length], cols[(i + k) % cols.length])); }); },
        tische(p, z, o) { [-2.6, 0, 2.6].forEach((x, i) => { box(p, 2, 0.08, 0.8, x, 0.82, -3.5, M.wood); box(p, 0.08, 0.8, 0.7, x - 0.9, 0.4, -3.5, M.metal, { cast: false }); box(p, 0.08, 0.8, 0.7, x + 0.9, 0.4, -3.5, M.metal, { cast: false }); (o.ware || []).forEach((c, k) => box(p, 0.5, 0.3, 0.45, x - 0.6 + k * 0.6, 1.02, -3.5, mat('ware' + c, c), { cast: false })); }); },
        schreibtische(p, z, o) { [-5.2, -5.2, -5.2].forEach((x, i) => { const zz = 0.3 + i * 1.9; box(p, 0.8, 0.07, 1.5, x, 0.78, zz, M.white); box(p, 0.7, 0.75, 0.06, x, 0.38, zz - 0.7, M.metal, { cast: false }); box(p, 0.7, 0.75, 0.06, x, 0.38, zz + 0.7, M.metal, { cast: false }); box(p, 0.05, 0.36, 0.6, x - 0.15, 1.1, zz, mat('screen', '#1d2630', { em: '#3f7fb5' }), { cast: false }); }); }
      };

      /* Boden, Platz, Wege, Umgebung */
      const ops = X.OPS, k = ops.length, RING = Math.max(25, k * 4.3);
      W.ring = RING;
      const ground = own(B.MeshBuilder.CreateGround('ground', { width: 700, height: 700 }, scene)); ground.material = mat('land', pal.land, { spec: 0 }); ground.receiveShadows = true; ground.metadata = { ground: 1 };
      const site = own(B.MeshBuilder.CreateDisc('site', { radius: RING + 10.5, tessellation: 72 }, scene)); site.rotation.x = Math.PI / 2; site.position.y = 0.03; site.material = mat('site', pal.boden || '#b8bcc0', { spec: 0 }); site.receiveShadows = true; site.isPickable = false;
      const plaza = own(B.MeshBuilder.CreateDisc('plaza', { radius: 8.6, tessellation: 56 }, scene)); plaza.rotation.x = Math.PI / 2; plaza.position.y = 0.07; plaza.material = mat('plaza', pal.pflaster, { spec: 0 }); plaza.receiveShadows = true; plaza.isPickable = false;
      const world = own(new B.TransformNode('world', scene));
      const r0 = rng(hashStr(X.id + 'env'));
      // Bäume
      const trunk = own(B.MeshBuilder.CreateCylinder('trunk', { height: 1.4, diameterTop: 0.22, diameterBottom: 0.34, tessellation: 6 }, scene)); trunk.material = mat('bark', '#6d4c35'); trunk.isVisible = false;
      const crown = own(B.MeshBuilder.CreateIcoSphere('crown', { radius: 1.25, subdivisions: 2, flat: true }, scene)); crown.material = mat('leaf', '#4f8f4a'); crown.isVisible = false;
      function tree(x, z, s) { const a = own(trunk.createInstance('t')), b = own(crown.createInstance('c')); a.position.set(x, 0.7 * s, z); a.scaling.setAll(s); b.position.set(x, 2.2 * s, z); b.scaling.set(s, s * 1.15, s); caster(a); caster(b); a.isPickable = b.isPickable = false; }
      for (let i = 0; i < 46; i++) { const a = r0() * 6.283, rr = RING + 13 + r0() * 36; tree(Math.cos(a) * rr, Math.sin(a) * rr, 0.9 + r0() * 0.9); }
      // Umgebung: weitere Gebäude am Horizont (Stadt bzw. Gewerbegebiet)
      for (let i = 0; i < 22; i++) {
        const a = i / 22 * 6.283 + r0() * 0.2, rr = RING + 46 + r0() * 50, w = 8 + r0() * 10, fl = cfg.umgebung === 'stadt' ? 2 + Math.floor(r0() * 3) : 2 + Math.floor(r0() * 6), h = fl * 1.9;
        const b = box(world, w, h, 7 + r0() * 6, Math.cos(a) * rr, h / 2, Math.sin(a) * rr, facade('sky' + (i % 5), ['#cfd6dd', '#d9d2c6', '#c5ccd6', '#dcdfe3', '#c9c3b8'][i % 5], 8, Math.min(fl, 6)), { ry: -a + Math.PI / 2, cast: false });
        b.receiveShadows = false;
      }

      /* Menschen */
      const N = X.TOTAL;
      function thin(name, mesh, material, color) {
        mesh.name = name; mesh.material = material; mesh.isPickable = false; mesh._mat = new Float32Array(16 * N); mesh.thinInstanceSetBuffer('matrix', mesh._mat, 16, false);
        if (color) { mesh._col = new Float32Array(4 * N).fill(1); mesh.thinInstanceSetBuffer('color', mesh._col, 4, false); }
        mesh.alwaysSelectAsActiveMesh = true; own(mesh); return mesh;
      }
      const mk = (w, h, d, x, y, z) => { const b = B.MeshBuilder.CreateBox('x', { width: w, height: h, depth: d }, scene); b.position.set(x, y, z); return b; };
      const pm = n => { const m = new B.StandardMaterial(n, scene); m.diffuseColor = new B.Color3(1, 1, 1); m.specularColor = new B.Color3(0.06, 0.06, 0.06); return own(m); };
      const P = {
        top: thin('pTop', B.Mesh.MergeMeshes([mk(0.44, 0.58, 0.25, 0, 1.06, 0), mk(0.12, 0.52, 0.14, -0.29, 1.06, 0), mk(0.12, 0.52, 0.14, 0.29, 1.06, 0)], true), pm('pTopM'), true),
        legs: thin('pLegs', B.Mesh.MergeMeshes([mk(0.18, 0.78, 0.2, -0.115, 0.39, 0), mk(0.18, 0.78, 0.2, 0.115, 0.39, 0)], true), mat('trouser', '#2d3440'), false),
        head: thin('pHead', (() => { const s = B.MeshBuilder.CreateSphere('h', { diameter: 0.34, segments: 10 }, scene); s.position.y = 1.56; const n = mk(0.12, 0.08, 0.12, 0, 1.38, 0); return B.Mesh.MergeMeshes([s, n], true); })(), pm('pHeadM'), true),
        hair: thin('pHair', (() => { const s = B.MeshBuilder.CreateSphere('hr', { diameter: 0.37, segments: 8, slice: 0.42 }, scene); s.rotation.x = -0.45; s.position.y = 1.575; s.position.z = -0.025; s.bakeCurrentTransformIntoVertices(); return s; })(), pm('pHairM'), true),
        dev: thin('pDev', (() => { const d = mk(0.26, 0.18, 0.03, 0, 1.12, 0.17); d.bakeCurrentTransformIntoVertices(); return d; })(), (() => { const m = pm('devM'); m.emissiveColor = W.accent.scale(1.4); m.diffuseColor = W.accent; m.disableLighting = true; return m; })(), false),
        ring: thin('pRing', B.MeshBuilder.CreateCylinder('rg', { diameter: 0.9, height: 0.03, tessellation: 20 }, scene), (() => { const m = pm('ringM'); m.diffuseColor = W.accent; m.emissiveColor = W.accent.scale(0.55); return m; })(), false)
      };
      [P.top, P.legs, P.head, P.hair].forEach(caster); W.P = P;
      const SKIN = ['#f2cfb3', '#e6b796', '#c98f67', '#9a6748', '#f5d9c2', '#b97f58'].map(C3), HAIR = ['#2a1f1a', '#5a3b25', '#8a6a3d', '#c9c2b8', '#1b1b1f', '#a14a2a', '#e3e0da'].map(C3);

      // Sprechblasen
      const sheet = document.createElement('canvas'); sheet.width = 256 * CELLS.length; sheet.height = 128; const sc = sheet.getContext('2d');
      CELLS.forEach((b, i) => {
        const x = i * 256; sc.fillStyle = BUB[b].c; sc.beginPath(); const rr = 34; sc.moveTo(x + 14 + rr, 8); sc.arcTo(x + 242, 8, x + 242, 96, rr); sc.arcTo(x + 242, 96, x + 14, 96, rr); sc.lineTo(x + 150, 96); sc.lineTo(x + 128, 124); sc.lineTo(x + 112, 96); sc.arcTo(x + 14, 96, x + 14, 8, rr); sc.arcTo(x + 14, 8, x + 242, 8, rr); sc.closePath(); sc.fill();
        sc.lineWidth = 6; sc.strokeStyle = '#fff'; sc.stroke(); sc.fillStyle = '#fff'; sc.textAlign = 'center'; sc.textBaseline = 'middle'; sc.font = '800 ' + (BUB[b].t.length > 7 ? 40 : 52) + 'px system-ui,Segoe UI,Arial,sans-serif'; sc.fillText(BUB[b].t, x + 128, 54);
      });
      const sm = own(new B.SpriteManager('bubbles', sheet.toDataURL(), N, { width: 256, height: 128 }, scene)); sm.fogEnabled = false; sm.isPickable = false; W.sm = sm;

      /* Zonen */
      let fi = 0;
      const person = (zone, slot, home, yaw, r, cloth) => {
        const c = C3(cloth), v = 0.86 + r() * 0.2;
        const f = { i: fi++, zone, slot, home, pos: home.clone(), yaw, homeYaw: yaw, path: [], on: false, rnd: r(), rnd2: r(), cloth: new B.Color3(clamp(c.r * v, 0, 1), clamp(c.g * v, 0, 1), clamp(c.b * v, 0, 1)), skin: SKIN[Math.floor(r() * SKIN.length)], hair: HAIR[Math.floor(r() * HAIR.length)], h: (0.94 + r() * 0.12) * 1.4, bub: -1 };
        f.sprite = new B.Sprite('s' + f.i, sm); f.sprite.isVisible = false; f.sprite.width = 1.5; f.sprite.height = 0.75;
        W.figs.push(f); return f;
      };
      const orte = cfg.orte || {};
      ops.forEach((id, i) => {
        const D = X.DEPTS[id], o = Object.assign({ typ: 'buero', kleid: '#5b7fa6' }, orte[id] || {});
        const ang = -Math.PI / 2 + (i + 0.5) / k * Math.PI * 2, cx = Math.cos(ang) * RING, cz = Math.sin(ang) * RING;
        const dir = V3(-cx, 0, -cz).normalize(), right = V3(dir.z, 0, -dir.x), yaw = Math.atan2(dir.x, dir.z);
        const node = own(new B.TransformNode('zone_' + id, scene)); node.position.set(cx, 0, cz); node.rotation.y = yaw;
        const L = (x, z, y) => V3(cx + right.x * x + dir.x * z, y || 0.12, cz + right.z * x + dir.z * z);
        const Z = { id, D, o, ang, cx, cz, dir, yaw, node, L, figs: [], r: rng(hashStr(X.id + id)) };
        const pad = box(node, 14, 0.12, 13, 0, 0.06, 0, mat('pad' + (o.boden || pal.pflaster), o.boden || pal.pflaster, { spec: 0 }), { cast: false }); pad.isPickable = true; pad.metadata = { dept: id };
        Z.h = (TYP[o.typ] || TYP.buero)(node, Z, o);
        (o.props || []).forEach(pn => PROP[pn] && PROP[pn](node, Z, o));
        sign(node, D.kurz, 4.6, 0, Z.h + 0.95, o.typ === 'sport' ? -6.4 : -1.9, o.schild || '#0b2545');
        // Weg und Leitung zur Mitte
        const len = RING - 6.5 - 8.4; box(node, 2.4, 0.06, len, 0, 0.09, 6.5 + len / 2, mat('weg', '#a9adb3', { spec: 0 }), { cast: false });
        const cm = own(new B.StandardMaterial('cab_' + id, scene)); cm.diffuseColor = C3('#6f7780'); cm.specularColor = new B.Color3(0, 0, 0);
        Z.cable = box(node, 0.3, 0.06, len + 9, 0, 0.15, (len + 9) / 2 - 0.2, cm, { cast: false }); Z.cableMat = cm;
        // Menschen auf dem Vorplatz, die vorderste Reihe steht der Mitte am nächsten
        const cols = Math.min(7, Math.ceil(Math.sqrt(D.n * 2)));
        for (let s = 0; s < D.n; s++) { const row = Math.floor(s / cols), col = s % cols, inRow = Math.min(cols, D.n - row * cols); const x = (col - (inRow - 1) / 2) * 1.55 + (Z.r() - 0.5) * 0.25, z = 4.9 - row * 1.7 + (Z.r() - 0.5) * 0.2; Z.figs.push(person(id, s, L(x, z), yaw + (Z.r() - 0.5) * 0.5, Z.r, o.kleid)); }
        Z.front = L(0, 6.6); Z.tagPos = V3(cx, Z.h + 2.6, cz);
        W.zone[id] = Z;
      });
      // Mitte: Projektbüro mit dem Team
      const hub = own(new B.TransformNode('hub', scene)), ho = Object.assign({ kleid: '#3a5b8c', name: (X.TXT && X.TXT.produkt) || 'Projekt' }, cfg.mitte || {});
      box(hub, 5.6, 2.9, 3.2, 0, 1.45, 1.2, facade(X.id + 'hub', ho.wand || '#e9edf1', 5, 2, { band: 1 })); box(hub, 6, 0.22, 3.6, 0, 3.0, 1.2, M.roof);
      plane(hub, 1.4, 1.9, 0, 0.95, -0.42, M.glass, true); sign(hub, ho.name, 4.4, 0, 3.75, -0.2, pal.schild || '#0b2545', true);
      W.qMat = own(new B.StandardMaterial('qM', scene)); W.qMat.disableLighting = true; box(hub, 0.5, 2.6, 0.5, 3.6, 1.3, 0.4, M.dark); W.qLamp = box(hub, 0.56, 0.9, 0.56, 3.6, 2.9, 0.4, W.qMat, { cast: false });
      if (X.STAB) {
        const D = X.DEPTS[X.STAB], Z = { id: X.STAB, D, stab: true, figs: [], o: ho, r: rng(hashStr(X.id + 'stab')) };
        for (let s = 0; s < D.n; s++) { const a = -Math.PI / 2 + (s - (D.n - 1) / 2) * 0.5, rr = 5.2; Z.figs.push(person(X.STAB, s, V3(Math.cos(a) * rr, 0.08, Math.sin(a) * rr), Math.PI + (Z.r() - 0.5) * 0.4, Z.r, ho.kleid)); Z.figs[s].ang = a; }
        Z.tagPos = V3(0, 5.2, 0); W.zone[X.STAB] = Z;
      }
      // Lichtpunkte auf den Leitungen
      const dotM = pm('dotM'); dotM.disableLighting = true; dotM.emissiveColor = W.accent.scale(1.5);
      W.dots = own(B.MeshBuilder.CreateSphere('dots', { diameter: 0.6, segments: 6 }, scene)); W.dots.material = dotM; W.dots.isPickable = false; W.dots._mat = new Float32Array(16 * k * 3); W.dots.thinInstanceSetBuffer('matrix', W.dots._mat, 16, false); W.dots.alwaysSelectAsActiveMesh = true;
      // Zeiger für die eigene Figur
      W.meCone = own(B.MeshBuilder.CreateCylinder('me', { diameterTop: 0.55, diameterBottom: 0, height: 0.6, tessellation: 4 }, scene)); const mm = pm('meM'); mm.disableLighting = true; mm.emissiveColor = C3('#ffffff'); mm.diffuseColor = C3('#ffffff'); W.meCone.material = mm; W.meCone.isVisible = false; W.meCone.isPickable = false;
      // Wirkungsringe
      for (let i = 0; i < 4; i++) { const d = own(B.MeshBuilder.CreateDisc('pulse' + i, { radius: 1, tessellation: 48 }, scene)); d.rotation.x = Math.PI / 2; d.position.y = 0.2; const m2 = own(new B.StandardMaterial('pulseM' + i, scene)); m2.disableLighting = true; m2.emissiveColor = W.accent; m2.alpha = 0; d.material = m2; d.isPickable = false; d.isVisible = false; glow.addExcludedMesh(d); pulses.push({ d, m: m2, t: 9, R: 1 }); }

      // Requisiten für die Szenen (liegen bereit und erscheinen nur, wenn sie gebraucht werden)
      W.props = {}; W.timers = []; W.busyUntil = 0; W.flashUntil = 0;
      const prop = (name, make) => { const n = own(new B.TransformNode('prop_' + name, scene)); make(n); n.setEnabled(false); W.props[name] = { n, until: 0, t0: 0 }; };
      const red = mat('rot', '#d63a2f'), paperLines = texMat('blatt', 128, 96, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 96); c.fillStyle = '#1565c0'; c.fillRect(12, 12, 70, 8); c.fillStyle = '#8a97a8'; [30, 44, 58, 72].forEach((y, i) => c.fillRect(12, y, 100 - i * 14, 5)); });
      const chart = texMat('chart', 128, 96, c => { c.fillStyle = '#16263a'; c.fillRect(0, 0, 128, 96); ['#4fc3f7', '#81c784', '#ffd54f', '#ff8a65'].forEach((col, i) => { c.fillStyle = col; c.fillRect(16 + i * 26, 80 - (i + 1) * 15, 18, (i + 1) * 15); }); }, { em: 0.9 });
      prop('pult', n => { box(n, 2.8, 0.18, 2.2, 0, 0.09, 0.3, mat('buehne', '#7b5a3c')); box(n, 0.9, 1.1, 0.55, 0, 0.73, -0.4, M.wood); box(n, 1.05, 0.07, 0.7, 0, 1.32, -0.4, M.dark); cyl(n, 0.05, 0.5, 0.3, 1.55, -0.4, M.metal, { cast: false }); });
      prop('tafel', n => { cyl(n, 0.07, 2, -0.6, 1, 0, M.metal); cyl(n, 0.07, 2, 0.6, 1, 0, M.metal); box(n, 1.6, 1.15, 0.06, 0, 1.6, 0, M.white); plane(n, 1.5, 1.05, 0, 1.6, -0.04, paperLines, true); });
      prop('schirm', n => { cyl(n, 0.1, 1.3, 0, 0.65, 0, M.metal); box(n, 0.9, 0.06, 0.5, 0, 0.04, 0, M.dark); box(n, 2, 1.25, 0.08, 0, 1.75, 0, M.dark); plane(n, 1.9, 1.15, 0, 1.75, -0.05, chart, true); });
      prop('tisch', n => { box(n, 1.9, 0.08, 0.95, 0, 0.88, 0, M.wood); box(n, 0.08, 0.86, 0.85, -0.85, 0.43, 0, M.metal, { cast: false }); box(n, 0.08, 0.86, 0.85, 0.85, 0.43, 0, M.metal, { cast: false }); box(n, 0.8, 0.02, 0.6, 0, 0.93, 0, M.white, { cast: false }); cyl(n, 0.16, 0.03, 0.25, 0.95, 0.15, red, { cast: false }); });
      prop('kiste', n => { box(n, 0.8, 0.6, 0.6, 0, 0.3, 0, mat('karton', '#c49a5a')); box(n, 0.5, 0.32, 0.04, 0, 0.8, 0, mat('screen', '#1d2630', { em: '#3f7fb5' }), { cast: false }); });
      prop('stop', n => { cyl(n, 0.1, 2.3, 0, 1.15, 0, M.metal); const o8 = cyl(n, 1.3, 0.08, 0, 2.5, 0, red, { t: 8 }); o8.rotation.x = Math.PI / 2; o8.rotation.y = Math.PI / 8; box(n, 0.85, 0.2, 0.1, 0, 2.5, 0, M.white, { cast: false }); });
      prop('schranke', n => { cyl(n, 0.14, 1.1, -1.9, 0.55, 0, M.dark); cyl(n, 0.14, 1.1, 1.9, 0.55, 0, M.dark); [-1.4, -0.7, 0, 0.7, 1.4].forEach((x, i) => box(n, 0.72, 0.2, 0.16, x, 1.05, 0, i % 2 ? M.white : red, { cast: false })); });
      prop('zahnrad', n => { const t = own(B.MeshBuilder.CreateTorus('gear', { diameter: 1.7, thickness: 0.36, tessellation: 12 }, scene)); t.parent = n; t.rotation.x = Math.PI / 2; const gm = pm('gearM'); gm.diffuseColor = W.accent; gm.emissiveColor = W.accent.scale(0.6); t.material = gm; t.isPickable = false; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; const z = box(n, 0.3, 0.3, 0.3, Math.cos(a) * 1.0, Math.sin(a) * 1.0, 0, gm, { cast: false }); z.rotation.z = a; } });
      // Flugobjekte: Blätter, Münzen, Datenpakete
      W.fly = own(B.MeshBuilder.CreateBox('fly', { width: 0.5, height: 0.05, depth: 0.38 }, scene)); const fm = pm('flyM'); fm.emissiveColor = new B.Color3(0.55, 0.55, 0.55); W.fly.material = fm; W.fly.isPickable = false; W.fly.alwaysSelectAsActiveMesh = true;
      W.fly._mat = new Float32Array(16 * 96); W.fly.thinInstanceSetBuffer('matrix', W.fly._mat, 16, false); W.fly._col = new Float32Array(4 * 96).fill(1); W.fly.thinInstanceSetBuffer('color', W.fly._col, 4, false); W.flying = []; W.flyDirty = true;
      // Konfetti und Funken
      const dotTex = own(new B.DynamicTexture('dot', { width: 16, height: 16 }, scene, false)); dotTex.getContext().fillStyle = '#fff'; dotTex.getContext().fillRect(0, 0, 16, 16); dotTex.update();
      const conf = own(new B.ParticleSystem('conf', 400, scene)); conf.particleTexture = dotTex; conf.emitter = V3(0, 3, 0); conf.minEmitBox = V3(-1.5, 0, -1.5); conf.maxEmitBox = V3(1.5, 0.4, 1.5);
      conf.direction1 = V3(-2.5, 6, -2.5); conf.direction2 = V3(2.5, 10, 2.5); conf.gravity = V3(0, -9, 0); conf.minSize = 0.14; conf.maxSize = 0.26; conf.minLifeTime = 1.2; conf.maxLifeTime = 2.2; conf.minEmitPower = 0.8; conf.maxEmitPower = 1.4; conf.minAngularSpeed = -6; conf.maxAngularSpeed = 6;
      conf.colorDead = new B.Color4(1, 1, 1, 0); conf.emitRate = 0; conf.blendMode = B.ParticleSystem.BLENDMODE_STANDARD; conf.start(); W.conf = conf;
      const say = document.createElement('div'); say.className = 'w3d-say'; say.hidden = true;

      // Beschriftungen
      tagsEl.innerHTML = '';
      ops.forEach(id => { const t = document.createElement('button'); t.type = 'button'; t.className = 'w3d-tag'; t.dataset.dept = id; tagsEl.appendChild(t); W.tags[id] = t; });
      const ht = document.createElement('div'); ht.className = 'w3d-tag hub'; tagsEl.appendChild(ht); W.tags._hub = ht;
      const me = document.createElement('div'); me.className = 'w3d-me'; me.hidden = true; tagsEl.appendChild(me); W.meTag = me;
      let cap = el.querySelector('.w3d-cap'); if (!cap) { cap = document.createElement('div'); el.appendChild(cap); } cap.className = 'w3d-cap'; cap.hidden = true; W.cap = cap; tagsEl.appendChild(say); W.say = say; W.sayUntil = 0;
      // Figuren einmal einfärben
      W.figs.forEach(f => { setCol(P.top, f.i, f.cloth); setCol(P.head, f.i, f.skin); setCol(P.hair, f.i, f.hair); });
      ['top', 'head', 'hair'].forEach(n => P[n].thinInstanceBufferUpdated('color'));
      peopleDirty = true; legend(); built = X.id; lastRes = null; lastEv = null;
    }

    /* ------------------------------------------------------------ Zustand übernehmen */
    function knownOf(S) {
      const K = {};
      (S.ins || []).forEach(i => { const k = K[i.dept] || (K[i.dept] = { all: false, keys: {} }); if (i.txt.indexOf('O-Ton') >= 0) k.all = true; else BK.forEach(b => { if (i.txt.indexOf(BN[b]) >= 0) k.keys[b] = 1; }); });
      return K;
    }
    function roleOf(S, pid) { try { const p = S.players[pid]; return p && root.Engine ? root.Engine.getRole(p.role, S) : null; } catch (e) { return null; } }
    // Welche Figur gehört zu welcher Rolle? Wer zuerst da war, steht vorn.
    function castOf(S) {
      const by = {}, cnt = {};
      (S.order || []).forEach(pid => { const r = roleOf(S, pid); if (!r) return; const z = W.zone[r.dept]; if (!z) return; const s = cnt[r.dept] || 0; cnt[r.dept] = s + 1; by[pid] = { fig: z.figs[s % z.figs.length], r, name: S.players[pid].name }; });
      return by;
    }
    function update(S, X, o) {
      o = o || {};
      if (!S || !X) return;
      if (built !== X.id) build(X);
      reveal = !!o.reveal || S.phase === 'end';
      const known = knownOf(S); W.S = S; W.cast = castOf(S); W.me = o.me && W.cast[o.me] ? W.cast[o.me] : null;
      const q = S.Q; W.qMat.emissiveColor = C3(q >= 65 ? '#35c46f' : q >= 45 ? '#f5b82e' : '#e2483d');
      Object.keys(W.zone).forEach(id => {
        const Z = W.zone[id], d = S.d[id]; if (!d) return;
        Z.d = d; Z.over = !!(S.f && S.f.overrun && S.f.overrun[id]);
        const kn = reveal ? { all: true, keys: {} } : (known[id] || { all: false, keys: {} });
        Z.vis = {}; BK.forEach(b => { Z.vis[b] = !!(kn.all || kn.keys[b]); });
        // Wer arbeitet mit dem Neuen? Feste Reihenfolge je Gruppe, damit niemand hin und her springt
        Z.figs.slice().sort((a, b) => a.rnd2 - b.rnd2).forEach((f, i) => { f.on = i < d.users; });
        // Sprechblasen: je höher die Hürden, desto mehr Menschen zeigen sie
        Z.figs.forEach(f => { f.bub = -1; });
        if (Z.stab) return;
        const off = Z.figs.filter(f => !f.on).sort((a, b) => a.rnd - b.rnd), hs = BK.filter(b => d.b[b] >= 35).sort((a, b) => d.b[b] - d.b[a]);
        const mx = Math.max(d.b.W, d.b.K, d.b.O, d.b.D), n = Math.round(off.length * clamp((mx - 25) / 55, 0, 1) * 0.75), sum = hs.reduce((s, b) => s + d.b[b] - 28, 0); let at = 0;
        hs.forEach((b, hi) => { let c = hi === hs.length - 1 ? n - at : Math.round(n * (d.b[b] - 28) / sum); c = clamp(c, 0, n - at); for (let j = 0; j < c; j++) off[at + j].bub = Z.vis[b] ? BIDX[b] : BIDX.X; at += c; });
      });
      peopleDirty = true;
      if (S.ev && S.step === 'lage' && lastEv !== S.round + S.ev.titel) { lastEv = S.round + S.ev.titel; if (!o.initial) banner((X.RN[S.round] ? X.RN[S.round].w + ' · ' : '') + S.ev.titel); }
      if (S.res && S.step === 'ergebnis') { const key = S.res.r + ':' + S.code; if (lastRes !== key) { lastRes = key; if (!o.initial) play(S, X); } }
      if (S.step !== 'ergebnis') lastRes = null;
      tagsUpdate(); if (focusId) card(focusId);
    }

    /* ------------------------------------------------------------ Szenen: Was ist in dieser Runde passiert? */
    function play(S, X) {
      scenes.length = 0; feedEl.innerHTML = ''; W.timers.length = 0;
      const A = X.A, seen = {}, team = [], dept = [];
      (S.order || []).forEach(pid => {
        const ch = S.choices && S.choices[pid], c = W.cast[pid]; if (!ch || !c) return;
        (ch.picks || []).forEach(pk => {
          const a = A[pk.a]; if (!a) return; const key = pk.a + ':' + (a.tg ? pk.t : ''); if (seen[key]) return;
          const who = c.r.person.split(',')[0] + ' · ' + c.r.titel, kd = kind(pk.a, a.n);
          if (a.r === 'DEPT') {
            if (/flur_neg/.test(pk.a) && W.zone[pk.t]) { seen[key] = 1; dept.push({ fig: c.fig, to: pk.t, i: '💬', bad: 1, typ: 'flur', txt: 'Bedenken machen die Runde', who }); }
            else if (/flur_pos/.test(pk.a) && W.zone[pk.t]) { seen[key] = 1; dept.push({ fig: c.fig, to: pk.t, i: '💬', typ: 'flur', txt: 'Gutes wird weitererzählt', who }); }
            else if (/melden/.test(pk.a)) { seen[key] = 1; dept.push({ fig: c.fig, to: null, i: '🗣️', typ: 'melden', txt: 'Spricht das eigene Anliegen offen an', who, quote: X.QUOTES[c.r.dept] && X.QUOTES[c.r.dept][c.r.bar] }); }
            else if (/pate|key/.test(pk.a)) { seen[key] = 1; dept.push({ fig: c.fig, to: c.r.dept, stay: 1, i: '🙋', typ: 'pate', txt: 'Meldet sich freiwillig als Hilfe für andere', who }); }
            return;
          }
          seen[key] = 1;
          if (a.r === 'LEAD') { dept.push({ fig: c.fig, to: c.r.dept, stay: 1, i: kd.i, bad: kd.bad, typ: kd.typ === 'schutz' ? 'schutz' : 'vorbild', txt: a.n, who }); return; }
          team.push({ fig: c.fig, to: a.tg && W.zone[pk.t] ? pk.t : null, i: kd.i, bad: kd.bad, typ: kd.typ, txt: a.n, who, prio: X.PRIO[a.r] || 0 });
        });
      });
      team.sort((a, b) => a.prio - b.prio);
      team.concat(dept.slice(0, 4)).slice(0, 10).forEach(s => scenes.push(s));
      X.OPS.forEach(id => { const d = S.d[id], Z = W.zone[id]; if (d.live === S.round) scenes.push(Z.over ? { to: id, i: '⚠️', bad: 1, typ: 'ueber', txt: 'Überrollt: ' + Z.D.kurz + ' startet trotz hoher Hürde', who: '' } : { to: id, i: '🚀', typ: 'start', txt: ((X.TXT && X.TXT.liveVerb) || 'Gestartet') + ': ' + Z.D.kurz, who: '' }); });
      const DUR = { reden: 5.2, druck: 5.2, hoeren: 5, lernen: 5, flur: 4.8, melden: 4.8, regel: 4.8, technik: 4.6, feier: 4.2, start: 4.2, ueber: 4.4, pate: 3.4, schutz: 3.8, vorbild: 4, stop: 3.8, geld: 3.8 };
      let at = time + 0.4;
      scenes.forEach(s => { s.dur = DUR[s.typ] || 4.2; if (s.typ === 'reden' && s.to) s.dur = 4.6; s.at = at; at += s.dur; s.done = false; });
      // Wo eine Gruppe startet, gehen die Geräte erst in der Startszene nacheinander an
      scenes.filter(s => s.typ === 'start' || s.typ === 'ueber').forEach(s => { W.zone[s.to].figs.filter(f => f.on).forEach((f, j) => { f.devAt = s.at + 1.2 + j * 0.14; }); });
      W.busyUntil = at + 6;
      W.resDelta = S.res.by; W.resAt = at; W.resShown = false;
    }
    const pt = (a, r) => V3(Math.cos(a) * r, 0.1, Math.sin(a) * r);
    function arcPath(fromAng, toAng, r) { const pts = []; let d = toAng - fromAng; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; const n = Math.max(1, Math.ceil(Math.abs(d) / 0.35)); for (let i = 1; i <= n; i++) pts.push(pt(fromAng + d * i / n, r)); return pts; }
    // Jemand geht zu einem Ziel, bleibt dort und geht zurück. Rückgabe: Sekunden bis zur Ankunft.
    function walk(f, target, Zt, stay, faceYaw) {
      if (!f || f.path.length) return 0.6;
      const Zf = W.zone[f.zone]; let out;
      if (Zf.stab) out = Zt ? arcPath(f.ang, Zt.ang, 6.6).concat([target]) : [target];
      else if (Zt === Zf) out = [target];
      else { out = [Zf.front.clone(), pt(Zf.ang, 9.5)]; if (Zt) out = out.concat(arcPath(Zf.ang, Zt.ang, 9.5)); out.push(target); }
      let len = 0, p0 = f.pos; out.forEach(q => { len += Math.hypot(q.x - p0.x, q.z - p0.z); p0 = q; });
      const back = out.slice(0, -1).reverse().concat([f.home.clone()]);
      f.path = out.map(p => ({ p })).concat(faceYaw != null ? [{ yaw: faceYaw }] : [], [{ wait: stay }], back.map(p => ({ p })), [{ yaw: f.homeYaw }]);
      return Math.min(2.6, len / 13);
    }
    const after = (d, fn) => W.timers.push({ at: time + d, fn });
    const face = (g, p) => Math.atan2(p.x - g.pos.x, p.z - g.pos.z);
    function look(figs, p, dur, delay) { after(delay || 0, () => figs.forEach(g => { if (!g.path.length) { g.lookYaw = face(g, p); g.lookUntil = time + dur; } })); }
    function tmp(figs, cell, dur, delay, stagger) { figs.forEach((g, i) => after((delay || 0) + i * (stagger || 0), () => { g.tmpBub = BIDX[cell]; g.tmpUntil = time + dur; })); }
    function hop(figs, dur, delay) { after(delay || 0, () => figs.forEach(g => { g.hopUntil = time + dur; })); }
    function stepTo(g, p, stay, delay, yaw) { if (g.path.length) return; g.path = [{ wait: delay || 0.01 }, { p }, { yaw: yaw != null ? yaw : g.homeYaw }, { wait: stay }, { p: g.home.clone() }, { yaw: g.homeYaw }]; }
    function showProp(name, pos, yaw, dur, follow, followFor) { const p = W.props[name]; p.n.position.copyFrom(pos); p.n.rotation.y = yaw || 0; p.n.setEnabled(true); p.t0 = time; p.until = time + dur; p.rest = pos.clone(); p.follow = follow || null; p.followUntil = time + (followFor || 0); }
    const FLY = { blatt: new B.Color3(1, 1, 1), geld: new B.Color3(1, 0.8, 0.2), daten: new B.Color3(0.35, 0.85, 1) };
    function fly(kindName, from, to, delay, dur) { if (W.flying.length < 96) W.flying.push({ c: FLY[kindName], from: from.clone(), to: to.clone(), t0: time + (delay || 0), dur: dur || 1.3 }); }
    function confetti(pos, n, sparks) { const c = W.conf; c.emitter = pos.clone(); if (sparks) { c.color1 = new B.Color4(1, 0.9, 0.4, 1); c.color2 = new B.Color4(0.4, 0.85, 1, 1); } else { c.color1 = new B.Color4(1, 0.35, 0.45, 1); c.color2 = new B.Color4(0.3, 0.75, 1, 1); } c.manualEmitCount = n; }
    function sayAt(g, text, dur) { if (!text) return; W.say.textContent = text; W.say.hidden = false; W.sayFig = g; W.sayUntil = time + dur; }
    function ring(Zt, bad, delay) { after(delay || 0, () => { const p = pulses.find(x => x.t > 1.8) || pulses[0]; p.t = 0; p.R = Zt ? 8.5 : W.ring + 9; p.d.position.x = Zt ? Zt.cx : 0; p.d.position.z = Zt ? Zt.cz : 0; p.m.emissiveColor = bad ? C3('#e2483d') : W.accent; p.d.isVisible = true; }); }

    function startScene(s) {
      const X = W.X, Zt = s.to && !W.zone[s.to].stab ? W.zone[s.to] : null, f = s.fig, Zf = f ? W.zone[f.zone] : null, D = s.dur;
      const zones = X.OPS.map(id => W.zone[id]), ops = W.figs.filter(g => !W.zone[g.zone].stab), aud = Zt ? Zt.figs : ops;
      const podium = V3(0, 0.1, -6.2), hubTop = V3(0, 2.2, -0.6), stay = D - 1.4;
      let capPos = Zt ? V3(Zt.front.x, 4.4, Zt.front.z) : V3(0, 5.4, -5), eta = 0;
      switch (s.typ) {
        case 'hoeren':
          if (Zt) { // Zuhören: drei Menschen treten vor, es wird gesprochen, ein typischer Satz fällt
            eta = walk(f, Zt.L(0, 7.6), Zt, stay, Zt.yaw + Math.PI);
            const g3 = Zt.figs.slice(0, 3); g3.forEach((g, i) => stepTo(g, Zt.L((i - 1) * 1.5, 6.1), stay - 0.6, eta * 0.6));
            tmp(g3, 'S', 1, eta + 0.8, 0.5); const top = BK.filter(b => Zt.vis[b]).sort((a, b) => Zt.d.b[b] - Zt.d.b[a])[0];
            after(eta + 1.6, () => sayAt(g3[1] || g3[0], top && X.QUOTES[Zt.id] ? X.QUOTES[Zt.id][top] : '', D - eta - 2)); ring(Zt, 0, eta);
          } else { // Umfrage: Zettel kommen aus allen Gruppen zum Projektbüro
            eta = walk(f, podium, null, stay, Math.PI); zones.forEach((Z, i) => { for (let j = 0; j < 3; j++) fly('blatt', Z.L((j - 1) * 1.6, 4, 1.8), hubTop, 0.5 + i * 0.15 + j * 0.12, 1.5); }); look(ops, V3(0, 0, 0), D - 1, 0.3);
          }
          break;
        case 'lernen':
          if (Zt) { // Üben: Tafel aufstellen, alle schauen hin, dann üben sie zu zweit
            const tp = Zt.L(-2.6, 7.2); showProp('tafel', tp, Zt.yaw, D); eta = walk(f, Zt.L(-1.2, 7.5), Zt, stay, Zt.yaw + Math.PI);
            look(Zt.figs, tp, 1.5, eta * 0.7);
            after(eta + 1.5, () => Zt.figs.forEach((g, i) => { const nb = Zt.figs[i ^ 1]; if (nb && !g.path.length) { g.lookYaw = face(g, nb.pos); g.lookUntil = time + D - eta - 2; } }));
            tmp(Zt.figs.filter(g => !g.on), 'J', 1.4, eta + 2.2, 0.15); ring(Zt, 0, eta);
          } else { eta = walk(f, podium, null, stay, Math.PI); zones.forEach((Z, i) => { for (let j = 0; j < 3; j++) fly('blatt', hubTop, Z.L((j - 1) * 1.6, 4, 1.6), 0.6 + i * 0.15 + j * 0.1, 1.5); tmp(Z.figs.filter(g => !g.on).slice(0, 3), 'J', 1.4, 2.4 + i * 0.15, 0.15); }); ring(null, 0, 0.6); }
          break;
        case 'reden':
          if (Zt) { // Erklären oder vorführen: Bildschirm vor der Gruppe, die Gruppe hört zu
            const sp = Zt.L(2.6, 7.2); showProp('schirm', sp, Zt.yaw, D); eta = walk(f, Zt.L(1.1, 7.5), Zt, stay, Zt.yaw + Math.PI);
            look(Zt.figs, sp, D - eta - 0.8, eta * 0.7); tmp(Zt.figs.filter(g => !g.on).slice(0, 5), 'H', 1.5, eta + 1.4, 0.25); ring(Zt, 0, eta);
          } else { // Versammlung: Rednerpult, aus jeder Gruppe kommen zwei zum Platz, alle hören zu
            showProp('pult', V3(0, 0.08, -6), 0, D); eta = walk(f, V3(0, 0.3, -5.6), null, stay, Math.PI);
            zones.forEach(Z => Z.figs.slice(0, 2).forEach((g, j) => stepTo(g, pt(Z.ang + (j ? 0.14 : -0.14), 8.9), D - 2.6, 0.2, Z.yaw)));
            look(ops, V3(0, 0, -6), D - 1.2, 0.4); ring(null, 0, eta + 0.3); ring(null, 0, eta + 1.5);
          }
          break;
        case 'regel': { // Regel, Zusage oder Beschluss: am Tisch unterschrieben, dann als Aushang an die Gebäude
          const tb = V3(1.8, 0.08, -6.4); showProp('tisch', tb, 0, D); eta = walk(f, V3(1.8, 0.1, -5.5), null, stay, Math.PI);
          after(eta + 0.5, () => confetti(V3(1.8, 1.3, -6.4), 25, 1));
          (Zt ? [Zt] : zones).forEach((Z, i) => { for (let j = 0; j < (Zt ? 4 : 2); j++) fly('blatt', V3(1.8, 1.2, -6.4), Z.L((j - 0.5) * 2.2, -1.7, Math.max(1.6, Z.h * 0.6)), eta + 1 + i * 0.16 + j * 0.2, 1.6); });
          look(aud, tb, D - 1, 0.4); tmp(aud.filter(g => !g.on && g.slot < 2), 'J', 1.3, eta + 2.8, 0.05); ring(Zt, 0, eta + 1);
          break; }
        case 'technik':
          if (Zt) { // Gerät oder Lösung wird zur Gruppe gebracht und dort aufgebaut
            const kp = Zt.L(1.8, 6.4); eta = walk(f, Zt.L(0.6, 7.4), Zt, stay, Zt.yaw + Math.PI); showProp('kiste', kp, Zt.yaw + Math.PI, D + 0.6, f, eta);
            after(eta + 0.3, () => confetti(V3(kp.x, 1.2, kp.z), 40, 1)); look(Zt.figs, kp, D - eta - 0.6, eta); tmp(Zt.figs.filter(g => !g.on).slice(0, 4), 'H', 1.4, eta + 1.3, 0.2); ring(Zt, 0, eta + 0.3);
          } else { // Arbeit am System im Projektbüro, Verbesserungen gehen an alle
            showProp('zahnrad', V3(0, 4.9, 1.2), 0, D); eta = walk(f, V3(-1.6, 0.1, -1.4), null, stay, 0); after(0.8, () => confetti(V3(0, 3.6, 0.6), 50, 1));
            zones.forEach((Z, i) => { for (let j = 0; j < 2; j++) fly('daten', hubTop, Z.L((j - 0.5) * 2, 4.2, 1.7), 1.4 + i * 0.12 + j * 0.25, 1.3); }); ring(null, 0, 1.4);
          }
          break;
        case 'geld': // Geld oder Zeit wird freigegeben
          eta = walk(f, podium, null, stay, Math.PI); (Zt ? [Zt] : zones).forEach((Z, i) => { for (let j = 0; j < (Zt ? 6 : 3); j++) fly('geld', hubTop, Z.L((j - 1) * 1.4, 4.4, 1.6), 0.7 + i * 0.14 + j * 0.16, 1.4); }); look(aud, V3(0, 0, 0), D - 1.2, 0.5); ring(Zt, 0, 1.2);
          break;
        case 'feier': { // Erfolg oder Dank: Konfetti, die Menschen freuen sich
          const c = Zt ? V3(Zt.cx, 2.5, Zt.cz) : V3(0, 3, -4); eta = walk(f, Zt ? Zt.L(0, 7.4) : podium, Zt, stay, Zt ? Zt.yaw + Math.PI : Math.PI);
          after(eta * 0.7 + 0.3, () => confetti(c, 160)); after(eta * 0.7 + 1.3, () => confetti(c, 100)); hop(Zt ? Zt.figs : ops.filter(g => g.on), 2.2, eta * 0.7 + 0.4); tmp(aud.filter(g => g.slot < 3), 'J', 1.8, eta * 0.7 + 0.6, 0.06); ring(Zt, 0, eta * 0.7);
          break; }
        case 'vorbild': // Vorleben: Die Person tritt vor und zeigt, dass sie selbst damit arbeitet
          if (s.stay && Zf && !Zf.stab) { capPos = V3(Zf.front.x, 4.4, Zf.front.z); stepTo(f, Zf.L(0, 6.8), D - 1.4, 0.05, Zf.yaw + Math.PI); f.forceDev = time + D; look(Zf.figs.filter(g => g !== f), Zf.L(0, 6.8), D - 1.2, 0.6); tmp(Zf.figs.filter(g => g !== f && !g.on).slice(0, 6), 'J', 1.4, 1.6, 0.2); ring(Zf, 0, 0.6); }
          else { eta = walk(f, podium, null, stay, Math.PI); f.forceDev = time + D + 1; look(ops, podium, D - 1.2, 0.5); zones.forEach((Z, i) => tmp(Z.figs.filter(g => !g.on).slice(0, 2), 'J', 1.4, eta + 1.2 + i * 0.12, 0.1)); ring(null, 0, eta + 0.4); }
          break;
        case 'druck': // Druck von oben: Ansage am Pult, die Menschen wenden sich ab
          showProp('pult', V3(0, 0.08, -6), 0, D); eta = walk(f, V3(0, 0.3, -5.6), null, stay, Math.PI); ring(null, 1, eta + 0.4); ring(null, 1, eta + 1.2);
          after(eta + 0.9, () => ops.forEach(g => { if (!g.path.length) { g.lookYaw = g.homeYaw + Math.PI; g.lookUntil = time + D - eta - 1.4; } })); tmp(ops.filter((g, i) => i % 3 === 0), 'A', D - eta - 1.8, eta + 1.2, 0.02);
          break;
        case 'stop': // Einspruch: Stoppschild, alle Leitungen blinken rot
          showProp('stop', V3(0, 0.08, -7.6), 0, D); eta = walk(f, V3(1.3, 0.1, -7.2), null, stay, Math.PI); W.flashUntil = time + D; ring(null, 1, 0.5);
          break;
        case 'schutz': // Leitung stellt sich vor die Gruppe und macht dicht
          if (Zf && !Zf.stab) { capPos = V3(Zf.front.x, 4.4, Zf.front.z); showProp('schranke', Zf.L(0, 7.6), Zf.yaw, D); stepTo(f, Zf.L(0, 6.7), D - 1.3, 0.05, Zf.yaw); tmp(Zf.figs.filter(g => g !== f).slice(0, 4), 'A', 1.6, 1.2, 0.15); ring(Zf, 1, 0.5); }
          break;
        case 'flur': // Flurfunk: jemand geht hinüber, ein paar stecken die Köpfe zusammen, es macht die Runde
          if (Zt) { eta = walk(f, Zt.L(0, 7.4), Zt, stay, Zt.yaw + Math.PI); const g3 = Zt.figs.slice(0, 3); g3.forEach((g, i) => stepTo(g, Zt.L((i - 1) * 1.4, 6.2), stay - 0.8, eta * 0.6)); tmp(g3, 'S', 0.9, eta + 0.6, 0.3); tmp(Zt.figs.slice(3), s.bad ? 'A' : 'J', 1.5, eta + 1.8, 0.14); ring(Zt, s.bad, eta + 1.6); }
          break;
        case 'melden': // Jemand geht zum Projektbüro und sagt offen, was los ist
          if (Zf && !Zf.stab) { const mp = pt(Zf.ang, 7.6); capPos = V3(mp.x, 4.6, mp.z); eta = walk(f, mp, null, stay, Zf.yaw); const st = X.STAB && W.zone[X.STAB]; if (st) { const h = st.figs.slice().sort((a, b) => Math.hypot(a.pos.x - mp.x, a.pos.z - mp.z) - Math.hypot(b.pos.x - mp.x, b.pos.z - mp.z))[0]; stepTo(h, pt(Zf.ang, 5.9), stay, 0.2, Zf.yaw + Math.PI); } tmp([f], 'S', 0.9, eta + 0.2); after(eta + 1.1, () => sayAt(f, s.quote, D - eta - 1.6)); }
          break;
        case 'pate': // Freiwillig melden: vortreten, die anderen schauen hin
          if (Zf && !Zf.stab) { capPos = V3(Zf.front.x, 4.4, Zf.front.z); stepTo(f, Zf.L(0, 6.6), D - 1.4, 0.05, Zf.yaw + Math.PI); hop([f], 1.4, 0.8); tmp([f], 'J', 1.6, 0.9); look(Zf.figs.filter(g => g !== f), Zf.L(0, 6.6), D - 1.4, 0.6); }
          break;
        case 'start': // Start: Datenpakete laufen vom Projektbüro zur Gruppe, die Geräte gehen nacheinander an
          if (Zt) { Zt.figs.filter(g => g.on).forEach((g, j) => fly('daten', hubTop, V3(g.pos.x, 1.6, g.pos.z), 0.2 + j * 0.14, 1)); look(Zt.figs, V3(0, 0, 0), 1.2, 0.2); hop(Zt.figs.filter(g => g.on), 1, 2.6); ring(Zt, 0, 0.3); ring(Zt, 0, 1.4); }
          break;
        case 'ueber': // Überrollt: Geräte werden verteilt, aber die Menschen wenden sich ab
          if (Zt) { Zt.figs.forEach((g, j) => fly('daten', hubTop, V3(g.pos.x, 1.6, g.pos.z), 0.2 + j * 0.08, 0.9)); after(1.4, () => Zt.figs.filter(g => !g.on).forEach(g => { g.lookYaw = g.homeYaw + Math.PI; g.lookUntil = time + D - 1.8; })); tmp(Zt.figs.filter(g => !g.on), 'A', D - 2.2, 1.6, 0.05); ring(Zt, 1, 0.3); ring(Zt, 1, 1.3); }
          break;
        default: eta = walk(f, Zt ? Zt.front.clone() : podium, Zt, stay); ring(Zt, s.bad, eta);
      }
      if (!focusId) { const Zc = Zt || (s.stay && Zf && !Zf.stab ? Zf : null); camGoal = Zc ? { t: V3(Zc.cx * 0.8, 1.5, Zc.cz * 0.8), r: 34, b: 1.02, a: Zc.ang + Math.PI + 0.3 } : { t: V3(0, 1, -2), r: Math.min(HOME.r, 56), b: 0.92, a: -Math.PI / 2 - 0.25 }; W.camBack = true; }
      W.cap.innerHTML = '<b>' + s.i + ' ' + esc(s.txt) + '</b>' + (s.who ? '<span>' + esc(s.who) + '</span>' : ''); W.cap.className = 'w3d-cap' + (s.bad ? ' bad' : ''); W.cap.hidden = false; W.capUntil = time + D - 0.3;
      const li = document.createElement('div'); li.className = s.bad ? 'bad' : ''; li.innerHTML = s.i + ' ' + esc(s.txt) + (Zt && s.who ? ' <i>→ ' + esc(Zt.D.kurz) + '</i>' : ''); feedEl.appendChild(li); while (feedEl.children.length > 5) feedEl.firstChild.remove();
    }
    function banner(txt) { bannerEl.textContent = txt; bannerEl.hidden = false; bannerEl.classList.remove('on'); void bannerEl.offsetWidth; bannerEl.classList.add('on'); clearTimeout(banner.t); banner.t = setTimeout(() => { bannerEl.hidden = true; }, 6500); }
    function floatTxt(pos, txt, cls) { const d = document.createElement('div'); d.className = 'w3d-float ' + cls; d.textContent = txt; fxEl.appendChild(d); fxQ.push({ d, pos: pos.clone(), t: 0 }); }

    /* ------------------------------------------------------------ Beschriftung, Karte, Legende */
    const lvl = v => v >= 65 ? 'hi' : v >= 40 ? 'mid' : 'lo';
    function tagsUpdate() {
      if (!W || !W.S) return; const X = W.X, TX = X.TXT || {};
      X.OPS.forEach(id => {
        const Z = W.zone[id], t = W.tags[id], d = Z.d; if (!d) return;
        t.innerHTML = '<b>' + Z.D.icon + ' ' + esc(Z.D.kurz) + '</b><span>' + d.users + ' von ' + Z.D.n + (d.live ? ' · ' + esc(TX.live || 'gestartet') : '') + '</span>';
        t.classList.toggle('live', !!d.live); t.classList.toggle('over', Z.over);
        t.setAttribute('aria-label', Z.D.name + ': ' + d.users + ' von ' + Z.D.n + (d.live ? ', ' + (TX.live || 'gestartet') : ''));
      });
      W.tags._hub.innerHTML = '<b>' + esc(TX.team || 'Team') + '</b><span>' + esc(TX.Q || 'Qualität') + ' ' + W.S.Q + '</span>';
      if (W.me) { W.meTag.hidden = false; W.meTag.textContent = 'Du · ' + W.me.r.person.split(',')[0]; } else W.meTag.hidden = true;
    }
    function card(id) {
      const Z = W && W.zone[id]; if (!Z || !Z.d || Z.stab) { cardEl.hidden = true; return; }
      const X = W.X, d = Z.d, TX = X.TXT || {};
      const shown = BK.filter(b => Z.vis[b]), top = shown.slice().sort((a, b) => d.b[b] - d.b[a])[0];
      const rows = shown.map(b => '<div class="r"><span><i class="dot" style="background:' + BUB[b].c + '"></i>' + BN[b] + '</span><span class="bar"><i class="' + lvl(d.b[b]) + '" style="width:' + d.b[b] + '%"></i></span><span>' + (reveal ? d.b[b] : (d.b[b] >= 65 ? 'hoch' : d.b[b] >= 40 ? 'mittel' : 'niedrig')) + '</span></div>').join('');
      const ppl = Object.keys(W.cast).map(pid => W.cast[pid]).filter(c => c.r.dept === id).slice(0, 6).map(c => '<li>' + esc(c.r.person.split(',')[0]) + ' <span>' + esc(c.r.titel) + '</span></li>').join('');
      cardEl.innerHTML = '<button type="button" class="x" data-w="close" aria-label="Schließen">×</button><h4>' + Z.D.icon + ' ' + esc(Z.D.name) + '</h4><p>' + d.users + ' von ' + Z.D.n + ' ' + esc(TX.usersShort || 'machen mit') + '. ' + (d.live ? esc(TX.liveVerb || 'Gestartet') + '.' : 'Noch ' + esc(TX.notLive || 'nicht gestartet') + '.') + (Z.over ? ' <b class="hi">Überrollt.</b>' : '') + '</p>' +
        (rows ? '<div class="rows">' + rows + '</div>' + (top && d.b[top] >= 40 && X.QUOTES[id] ? '<p class="q">' + esc(X.QUOTES[id][top]) + '</p>' : '') : '<p class="m">Was die Menschen hier bremst, weiß das Team noch nicht. Fragen und zuhören bringt es ans Licht.</p>') +
        (ppl ? '<ul class="ppl">' + ppl + '</ul>' : '');
      cardEl.hidden = false;
    }
    function legend() {
      const TX = (W && W.X.TXT) || {}, b = k => '<li><i class="sw" style="background:' + BUB[k].c + '"></i>„' + BUB[k].t + '“: ' + (k === 'X' ? 'etwas bremst, Ursache noch unbekannt' : BN[k]) + '</li>';
      legendEl.innerHTML = '<b>So liest du das Lagebild</b><ul><li><i class="sw" style="background:' + W.pal.accent + ';box-shadow:0 0 6px ' + W.pal.accent + '"></i>Leuchtendes Gerät: ' + esc(TX.usersShort || 'macht mit') + '</li>' + b('X') + b('W') + b('K') + b('O') + b('D') +
        '<li><i class="sw" style="background:' + W.pal.accent + ';height:4px;margin-bottom:4px"></i>Leuchtende Leitung: ' + esc(TX.einheit || 'Gruppe') + ' ' + esc(TX.live || 'gestartet') + ' (rot: überrollt)</li><li><i class="sw" style="background:#35c46f"></i>Ampel am Projektbüro: ' + esc(TX.Q || 'Qualität') + '</li></ul><p>Nach jeder Runde siehst du, wer was getan hat: Die Person geht hin, darüber steht die Maßnahme.</p>';
    }

    /* ------------------------------------------------------------ Bedienung */
    function focus(id) {
      focusId = id;
      if (!id || !W.zone[id] || W.zone[id].stab) { camGoal = { t: V3(0, 1, 0), r: HOME.r, b: HOME.b }; cardEl.hidden = true; focusId = null; return; }
      const Z = W.zone[id]; camGoal = { t: V3(Z.cx * 0.95, 1.6, Z.cz * 0.95), r: 26, b: 1.08, a: Z.ang + Math.PI + 0.35 }; card(id);
    }
    scene.onPointerObservable.add(pi => {
      if (pi.type !== B.PointerEventTypes.POINTERTAP) return;
      const p = scene.pick(scene.pointerX, scene.pointerY, m => m.isPickable && m.metadata), md = p && p.pickedMesh && p.pickedMesh.metadata;
      if (md && md.dept) focus(md.dept); else if (md && md.ground) focus(null);
    });
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-w],[data-dept]'); if (!b) return;
      if (b.dataset.dept) { focus(b.dataset.dept); return; }
      const a = b.dataset.w;
      if (a === 'close' || a === 'home') focus(null);
      if (a === 'legend') { legendEl.hidden = !legendEl.hidden; b.setAttribute('aria-pressed', String(!legendEl.hidden)); }
      if (a === 'spin') { const on = !camera.useAutoRotationBehavior; camera.useAutoRotationBehavior = on; if (on) tuneSpin(); b.setAttribute('aria-pressed', String(on)); }
      if (a === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen().catch(() => {}); }
    });
    document.addEventListener('fullscreenchange', () => setTimeout(resize, 60));
    canvas.addEventListener('keydown', e => {
      if (!W) return; const ids = W.X.OPS, i = ids.indexOf(focusId);
      if (e.key === 'ArrowRight') { focus(ids[(i + 1) % ids.length]); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { focus(ids[(i - 1 + ids.length) % ids.length]); e.preventDefault(); }
      else if (e.key === 'Escape') focus(null);
    });

    /* ------------------------------------------------------------ Bild für Bild */
    function frame() {
      if (!W) return;
      const dt = Math.min(0.05, engine.getDeltaTime() / 1000); time += dt;
      const P = W.P;
      scenes.forEach(s => { if (!s.done && time >= s.at) { s.done = true; startScene(s); } });
      if (W.resDelta && !W.resShown && time >= W.resAt) { W.resShown = true; if (W.camBack && !focusId) camGoal = { t: V3(0, 1, 0), r: HOME.r, b: HOME.b, a: -Math.PI / 2 - 0.3 }; W.camBack = false; Object.keys(W.resDelta).forEach(id => { const dd = W.resDelta[id].d, Z = W.zone[id]; if (dd && Z) floatTxt(Z.stab ? V3(0, 4, 0) : V3(Z.cx, Z.h + 1.5, Z.cz), (dd > 0 ? '+' : '') + dd, dd > 0 ? 'up' : 'down'); }); }
      if (!W.cap.hidden && time > W.capUntil) W.cap.hidden = true;
      if (!W.say.hidden && time > W.sayUntil) W.say.hidden = true;
      for (let i = W.timers.length - 1; i >= 0; i--) if (time >= W.timers[i].at) { const t = W.timers.splice(i, 1)[0]; try { t.fn(); } catch (e) { console.error(e); } }
      Object.keys(W.props).forEach(k => { const p = W.props[k]; if (!p.n.isEnabled()) return; if (time > p.until) { p.n.setEnabled(false); return; } const sc = Math.min(1, (time - p.t0) / 0.25, (p.until - time) / 0.25); p.n.scaling.setAll(Math.max(0.01, sc)); if (p.follow && time < p.followUntil) { const g = p.follow; p.n.position.set(g.pos.x + Math.sin(g.yaw) * 0.75, 0.75, g.pos.z + Math.cos(g.yaw) * 0.75); p.n.rotation.y = g.yaw; } else if (p.follow) { p.follow = null; p.n.position.copyFrom(p.rest); } if (k === 'zahnrad') p.n.rotation.z = time * 2.2; });
      if (W.flying.length || W.flyDirty) {
        for (let i = W.flying.length - 1; i >= 0; i--) if (time > W.flying[i].t0 + W.flying[i].dur) W.flying.splice(i, 1);
        for (let i = 0; i < 96; i++) { const it = W.flying[i]; if (!it || time < it.t0) { setInst(W.fly, i, 0, -20, 0, 0, 0); continue; } const u = (time - it.t0) / it.dur, e = u * u * (3 - 2 * u); setInst(W.fly, i, lerp(it.from.x, it.to.x, e), lerp(it.from.y, it.to.y, e) + Math.sin(Math.PI * u) * 4.5, lerp(it.from.z, it.to.z, e), 2.6, u * 9 + i); setCol(W.fly, i, it.c); }
        W.fly.thinInstanceBufferUpdated('matrix'); W.fly.thinInstanceBufferUpdated('color'); W.flyDirty = W.flying.length > 0;
      }
      if (time < W.flashUntil !== !!W.flashOn) { W.flashOn = time < W.flashUntil; peopleDirty = true; }
      W.X.OPS.forEach(id => { const Z = W.zone[id]; if (!Z.d) return; const fl = W.flashOn && Math.sin(time * 10) > 0, c = fl || Z.over ? C3('#e2483d') : W.accent, on = Z.d.live || fl; Z.cableMat.emissiveColor = on ? c.scale(0.9) : B.Color3.BlackReadOnly; Z.cableMat.diffuseColor = on ? c : C3('#6f7780'); });
      pulses.forEach(p => { if (p.t > 1.8) { p.d.isVisible = false; return; } p.t += dt; const u = p.t / 1.8, s = 1 + (p.R - 1) * (1 - Math.pow(1 - u, 2)); p.d.scaling.set(s, s, s); p.m.alpha = 0.32 * (1 - u); });
      // Menschen
      const bs = clamp(camera.radius / 30, 0.8, 2.4); if (Math.abs(bs - (W.bs || 0)) > 0.02) { W.bs = bs; peopleDirty = true; W.figs.forEach(f => { f.sprite.width = 1.7 * bs; f.sprite.height = 0.85 * bs; }); }
      let moving = false;
      W.figs.forEach(f => {
        if (!f.path.length) return; moving = true; const st = f.path[0];
        if (st.wait != null) { st.wait -= dt; if (st.wait <= 0) f.path.shift(); return; }
        if (st.yaw != null) { f.yaw = st.yaw; f.path.shift(); return; }
        const dx = st.p.x - f.pos.x, dz = st.p.z - f.pos.z, dist = Math.sqrt(dx * dx + dz * dz), step = dt * 13;
        if (dist <= step) { f.pos.x = st.p.x; f.pos.z = st.p.z; f.path.shift(); } else { f.pos.x += dx / dist * step; f.pos.z += dz / dist * step; f.yaw = Math.atan2(dx, dz); }
      });
      if (moving || peopleDirty || time < W.busyUntil) {
        W.figs.forEach(f => {
          const walk = f.path.length && f.path[0].p, yaw = !walk && f.lookUntil > time ? f.lookYaw : f.yaw, y = f.pos.y + (walk ? Math.abs(Math.sin(time * 14 + f.i)) * 0.07 : 0) + (f.hopUntil > time ? Math.abs(Math.sin(time * 9 + f.i)) * 0.35 : 0);
          const dev = (f.on && time >= (f.devAt || 0)) || f.forceDev > time;
          setInst(P.top, f.i, f.pos.x, y, f.pos.z, f.h, yaw); setInst(P.legs, f.i, f.pos.x, y, f.pos.z, f.h, yaw); setInst(P.head, f.i, f.pos.x, y, f.pos.z, f.h, yaw); setInst(P.hair, f.i, f.pos.x, y, f.pos.z, f.h, yaw);
          setInst(P.dev, f.i, f.pos.x, y, f.pos.z, dev ? f.h : 0, yaw); setInst(P.ring, f.i, f.pos.x, 0.14, f.pos.z, dev ? 1.5 : 0, 0);
          const cell = f.tmpUntil > time ? f.tmpBub : (f.path.length ? -1 : f.bub), sp = f.sprite, show = cell >= 0; sp.isVisible = show; if (show) { sp.cellIndex = cell; sp.position.set(f.pos.x, f.pos.y + 1.8 * f.h + 0.55 * bs, f.pos.z); }
        });
        ['top', 'legs', 'head', 'hair', 'dev', 'ring'].forEach(n => P[n].thinInstanceBufferUpdated('matrix')); peopleDirty = false;
      }
      // Leitungen
      let di = 0;
      W.X.OPS.forEach(id => { const Z = W.zone[id]; for (let j = 0; j < 3; j++) { const u = (time * (Z.over ? 0.09 : 0.22) + j / 3) % 1, on = Z.d && Z.d.live && !(Z.over && Math.sin(time * 9 + j) > 0.2), rr = 8.4 + u * (W.ring - 8.9); setInst(W.dots, di++, Math.cos(Z.ang) * rr, 0.3, Math.sin(Z.ang) * rr, on ? 1 : 0, 0); } });
      W.dots.thinInstanceBufferUpdated('matrix');
      // Kamera
      if (camGoal) { const k = 1 - Math.exp(-dt * 2.4); camera.target = B.Vector3.Lerp(camera.target, camGoal.t, k); camera.radius = lerp(camera.radius, camGoal.r, k); camera.beta = lerp(camera.beta, camGoal.b, k); if (camGoal.a != null) { let d = camGoal.a - camera.alpha; d -= Math.round(d / 6.2832) * 6.2832; camera.alpha += d * k; } if (B.Vector3.Distance(camera.target, camGoal.t) < 0.05 && Math.abs(camera.radius - camGoal.r) < 0.1) camGoal = null; }
      // Beschriftungen an ihre Stelle im Bild setzen
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return;
      const vp = camera.viewport.toGlobal(w, h), tm = scene.getTransformMatrix(), id4 = B.Matrix.IdentityReadOnly;
      const put = (node, p, anchor) => { const s = B.Vector3.Project(p, id4, tm, vp), vis = s.z > 0 && s.z < 1; node.style.transform = 'translate(' + Math.round(s.x) + 'px,' + Math.round(s.y) + 'px) translate(-50%,' + (anchor || '-100%') + ')'; node.style.opacity = vis ? '' : '0'; };
      Object.keys(W.tags).forEach(id => { put(W.tags[id], id === '_hub' ? V3(0, 5.6, 0.8) : W.zone[id].tagPos); if (id !== '_hub') W.tags[id].style.visibility = id === focusId ? 'hidden' : ''; });
      if (!W.say.hidden && W.sayFig) put(W.say, V3(W.sayFig.pos.x, W.sayFig.pos.y + 3.1, W.sayFig.pos.z));
      if (W.me) { const f = W.me.fig, y = f.pos.y + 2.5 + Math.sin(time * 3) * 0.12; W.meCone.isVisible = true; W.meCone.position.set(f.pos.x, y, f.pos.z); W.meCone.rotation.y = time * 1.5; put(W.meTag, V3(f.pos.x, y + 0.45, f.pos.z)); } else W.meCone.isVisible = false;
      for (let i = fxQ.length - 1; i >= 0; i--) { const f = fxQ[i]; f.t += dt; put(f.d, f.pos.add(V3(0, 1 + f.t * 1.4, 0)), '-50%'); f.d.style.opacity = String(Math.max(0, 1 - f.t / 2.6)); if (f.t > 2.6) { f.d.remove(); fxQ.splice(i, 1); } }
    }
    scene.onBeforeRenderObservable.add(frame);

    let running = true, visible = true;
    engine.runRenderLoop(() => { if (running && visible && !document.hidden) scene.render(); });
    const io = root.IntersectionObserver ? new IntersectionObserver(es => { visible = es[0].isIntersecting; }) : null; if (io) io.observe(el);
    function resize() { engine.resize(); const a = canvas.clientWidth / Math.max(1, canvas.clientHeight); HOME.r = 72 * Math.max(1, 1.3 / a); if (!focusId && !camGoal) camera.radius = HOME.r; }
    const ro = root.ResizeObserver ? new ResizeObserver(() => resize()) : null; if (ro) ro.observe(el);
    root.addEventListener('resize', resize);

    return {
      el, scene, engine, camera, update, resize, focus,
      renderOnce() { scene.render(); },
      pause(v) { running = !v; },
      dispose() { running = false; if (io) io.disconnect(); if (ro) ro.disconnect(); root.removeEventListener('resize', resize); engine.stopRenderLoop(); scene.dispose(); engine.dispose(); el.remove(); }
    };
  }

  root.World3D = { load, supported, create, VERSION };
})(typeof window !== 'undefined' ? window : this);
