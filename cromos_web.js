// (23 dic, Ethan: «anima los cromos y todas las pantallas de carga») Pinta la pantalla de carga en un Worker con su
// propio lienzo encima del juego. Mientras Godot monta una zona no dibuja ni un fotograma (la web va en un solo hilo);
// este lienzo sigue animado. Los sombreadores se los manda el juego (scripts/ui/cromo_vivo.gd): una sola fuente.
(function () {
  const guion = document.currentScript;
  const V = guion.dataset.v ? '?v=' + guion.dataset.v : '';
  const BASE = new URL('carga/', document.baseURI).href;
  const lienzo = document.getElementById('cromo');
  let obrero = null, listo = false, quitando = 0;

  // ------------------------------------------------------------------------------------------ iPhone, iPad y Safari
  // (24 dic, Ethan: «según le doy a continuar se crashea») En WebKit NO se usa el Worker con su lienzo: arranca justo cuando el
  // juego se bloquea montando la zona y la página se cerraba. Aquí la pantalla de carga son imágenes con animaciones de
  // transform/opacity, que mueve el compositor del sistema aunque la página esté ocupada. `?cromo=css|obrero` lo fuerza.
  const ua = navigator.userAgent, pide = new URLSearchParams(location.search).get('cromo');
  const webkit = /iPhone|iPad|iPod/.test(ua) || (/AppleWebKit/.test(ua) && !/Chrome|Chromium|Android/.test(ua));
  if (pide === 'css' || (webkit && pide !== 'obrero')) {
    lienzo.remove();
    const caja = document.createElement('div'); caja.id = 'cromo'; caja.style.overflow = 'hidden';
    document.body.appendChild(caja);
    const est = document.createElement('style');
    est.textContent = `
      #cromo * { position: absolute; pointer-events: none; }
      #cromo i { will-change: transform, opacity; animation: 6s linear infinite; }
      @keyframes cr-sube { 0% { transform: translate3d(0,0,0) scale(.5); opacity: 0 } 12% { opacity: 1 } 80% { opacity: .8 } 100% { transform: translate3d(var(--x),calc(-1*var(--h)),0) scale(1); opacity: 0 } }
      @keyframes cr-cae { 0% { transform: translate3d(0,0,0) rotate(0); opacity: 0 } 10% { opacity: .95 } 88% { opacity: .9 } 100% { transform: translate3d(var(--x),var(--h),0) rotate(var(--g)); opacity: 0 } }
      @keyframes cr-late { 0%,100% { opacity: .12 } 50% { opacity: .6 } }
      @keyframes cr-rayo { 0%,61%,66%,71%,100% { opacity: 0 } 63% { opacity: .75 } 68% { opacity: .5 } }
      @keyframes cr-brilla { 0%,55% { transform: translate3d(-120%,0,0) skewX(-18deg) } 100% { transform: translate3d(420%,0,0) skewX(-18deg) } }
      @keyframes cr-llena { 0% { transform: translate3d(1%,0,0) } 33.3% { transform: translate3d(92%,0,0) } 60% { transform: translate3d(97%,0,0) } 100% { transform: translate3d(99.4%,0,0) } }
      @keyframes cr-corre { from { transform: translate3d(-50%,0,0) } to { transform: translate3d(0,0,0) } }`;
    document.head.appendChild(est);
    const COL = ['#ff7a1e', '#8fd0ff', '#ffe15a', '#b6d46a', '#d8fff0', '#ffffff', '#ff3fd0'];
    const LUZ = ['255,110,20', '60,150,255', '255,220,70', '120,190,60', '170,240,220', '150,215,255', '255,40,190'];
    const az = (a, b) => a + Math.random() * (b - a);
    const nodo = (en, estilo, tag = 'div') => { const d = document.createElement(tag); Object.assign(d.style, estilo); en.appendChild(d); return d; };
    let relleno = null, ido = 0, vez = 0;
    for (const f of ['portada_v_arriba.jpg', 'portada_v_abajo.jpg', 'portada_dibujo.jpg', 'logo_tinta.png']) new Image().src = BASE + f + V;   // las de la primera carga, ya bajadas
    function motas(en, tipo, w, h, n) {
      const H = h * 0.95;
      nodo(en, { inset: 0, background: `radial-gradient(ellipse at 50% ${tipo === 4 || tipo === 1 ? 20 : 85}%, rgba(${LUZ[tipo]},.55), rgba(${LUZ[tipo]},0) 65%)`, animation: `cr-late ${az(2.6, 3.8)}s ease-in-out infinite` }, 'i');
      if (tipo === 2) nodo(en, { inset: 0, background: 'linear-gradient(rgba(255,245,190,.8), rgba(255,225,90,0) 75%)', animation: 'cr-rayo 4.3s linear infinite' }, 'i');
      for (let k = 0; k < n; k++) {
        const sube = tipo === 0 || tipo === 2 || tipo === 6, t = tipo === 1 ? az(0.7, 1.1) : sube ? az(2.5, 5) : az(4, 8), p = Math.max(2, w / 390 * az(3, 7));
        const s = { left: az(0, 100) + '%', background: COL[tipo], animation: `${sube ? 'cr-sube' : 'cr-cae'} ${t}s linear ${-az(0, t)}s infinite`, width: p + 'px', height: p + 'px' };
        if (sube) { s.top = az(75, 100) + '%'; s.borderRadius = '50%'; s.boxShadow = `0 0 ${p * 1.6}px ${COL[tipo]}`; }
        else { s.top = '-3%'; if (tipo === 1) { s.width = '1.5px'; s.height = p * 4 + 'px'; } else if (tipo === 5) s.borderRadius = '50%'; else s.borderRadius = '80% 0 80% 0'; }
        if (tipo === 4 && k % 2) s.background = '#ffc4dc';
        const e = nodo(en, s, 'i');
        e.style.setProperty('--h', H + 'px'); e.style.setProperty('--x', (tipo === 4 ? az(0.3, 0.8) * w : tipo === 1 ? -w * 0.06 : az(-0.12, 0.12) * w) + 'px'); e.style.setProperty('--g', az(200, 700) + 'deg');
      }
    }
    // LA BARRA AVANZA CON EL TIEMPO QUE QUEDA (24 dic, Ethan: «si la cargas desde el principio la gente pensará que se ha quedado
    // bug porque no avanza»): se guarda lo que tarda cada carga en ESTE móvil y la barra va a paso constante hasta el 92 % en ese tiempo;
    // si esta vez tarda más, sigue despacito (nunca se para). El color está quieto y lo que se mueve es la tapa oscura.
    const CLAVE_T = 'ninja_cargas2';
    // (29 dic, Endika: «a veces se queda cargando y ni avanza») con el móvil bloqueado o en otra app a mitad de una carga se aprendían
    // minutos, y las siguientes barras apenas se movían. Esas no cuentan, y lo aprendido nunca pasa de un tope.
    const TOPE = { primera: 60, zona: 30 };
    let tapada = false;
    document.addEventListener('visibilitychange', () => { tapada = true; });
    let tiempos = {}, desde = 0, primera = true, llave = '';
    try { tiempos = JSON.parse(localStorage.getItem(CLAVE_T) || '{}'); } catch (e) {}
    function empezarBarra() {
      if (!relleno) return;
      llave = (primera ? 'primera|' : '') + (window.ninjaDestino || '');
      const seg = tiempos[llave] || tiempos[primera ? 'primera' : 'zona'] || (primera ? 15 : 8);
      relleno.style.animation = `cr-llena ${(Math.min(seg, TOPE[primera ? 'primera' : 'zona']) * 3).toFixed(1)}s linear forwards`;
      desde = Date.now(); tapada = document.hidden;
    }
    function acabarBarra() {
      if (desde) {
        const s = Math.min(TOPE[primera ? 'primera' : 'zona'], Math.max(1, (Date.now() - desde) / 1000)), g = primera ? 'primera' : 'zona';
        if (!tapada) {
        tiempos[llave] = tiempos[llave] ? tiempos[llave] * 0.4 + s * 0.6 : s;
        tiempos[g] = tiempos[g] ? tiempos[g] * 0.6 + s * 0.4 : s;
        try { localStorage.setItem(CLAVE_T, JSON.stringify(tiempos)); } catch (e) {}
        }
        primera = false; desde = 0;
      }
      if (relleno) { relleno.style.transform = getComputedStyle(relleno).transform; relleno.style.animation = 'none'; relleno.offsetWidth; relleno.style.transition = 'transform .25s ease-out'; relleno.style.transform = 'translate3d(101%,0,0)'; }
    }
    window.ninjaCromo = {
      puede: () => true, sombreador: () => {}, cuenta: () => {},
      valor: () => {},
      poner: (json) => {
        const m = JSON.parse(json), W = innerWidth, H = innerHeight; clearTimeout(ido);
        caja.textContent = ''; relleno = null; caja.style.height = m.hasta * 100 + '%'; caja.style.background = '#08070a'; caja.style.transition = 'none'; caja.style.opacity = 0; const turno = ++vez;
        const cromos = m.capas.filter(c => c.tipo === 'cromo');
        for (const c of m.capas) {
          const w = c.r[2] * W, h = c.r[3] * H, lugar = { left: c.r[0] * W + 'px', top: c.r[1] * H + 'px', width: w + 'px', height: h + 'px' };
          if (c.tipo === 'cromo') {
            const una = /maestro_|aldea_|companero_/.test(c.img);
            if (una) nodo(caja, { inset: 0, background: `url(${BASE + c.img.replace('.jpg', '_fondo.jpg')}) center / cover` });
            const im = nodo(caja, lugar, 'img'); im.decoding = 'sync'; im.src = BASE + c.img + V;
            const tipos = c.u.tipos.enteros, col = Math.max(1, (c.u.columnas && c.u.columnas.entero) || 1), f = c.u.marco || [0.03, 0.04, 0.97, 0.83];
            for (let k = 0; k < col; k++) {
              const mw = (f[2] - f[0]) * w / col, mh = (f[3] - f[1]) * h;
              motas(nodo(caja, { left: c.r[0] * W + f[0] * w + k * mw + 'px', top: c.r[1] * H + f[1] * h + 'px', width: mw + 'px', height: mh + 'px', overflow: 'hidden' }), tipos[k], mw, mh, una ? 16 : 6);
            }
          } else if (c.tipo === 'sombra') nodo(caja, { ...lugar, background: `linear-gradient(rgba(0,0,0,0), rgba(0,0,0,${c.u.oscuro}))` });
          else if (c.tipo === 'logo') { const l = nodo(caja, lugar, 'img'); l.src = BASE + c.img + V; }
          else if (c.tipo === 'barra') {
            const a = h * 0.5, arco = c.u.arco && c.u.arco.entero, k = (c.u.color || [1, .7, .3]).map(x => Math.round(x * 255)).join();
            const b = nodo(caja, { left: c.r[0] * W + w * 0.01 + 'px', top: c.r[1] * H + (h - a) / 2 + 'px', width: w * 0.98 + 'px', height: a + 'px', boxSizing: 'border-box', border: Math.max(2, a * 0.13) + 'px solid #c9933d', borderRadius: '3px', overflow: 'hidden', background: '#0d0c0f', boxShadow: `0 0 ${a}px rgba(${k},.45), 0 0 0 1px #0a0706` });
            const lleno = nodo(b, { inset: 0, overflow: 'hidden', background: arco ? 'linear-gradient(90deg,#ff4a12,#1a86ff 17%,#ffc81c 34%,#84e0ff 50%,#4cc040 67%,#c0f0ea 83%,#b320f0)' : `rgb(${k})` });
            nodo(lleno, { left: 0, top: 0, width: '200%', height: '100%', background: 'repeating-linear-gradient(100deg, rgba(255,255,255,.0) 0 6%, rgba(255,255,255,.38) 9%, rgba(255,255,255,0) 12.5%)', animation: 'cr-corre 2.4s linear infinite' }, 'i');
            nodo(lleno, { inset: 0, background: 'linear-gradient(rgba(255,255,255,.4), rgba(255,255,255,0) 45%, rgba(0,0,0,.3))' });
            relleno = nodo(b, { left: 0, top: 0, width: '101%', height: '100%', background: '#0d0c0f', boxShadow: `-2px 0 ${a * 0.4}px 1px #fff`, transform: 'translate3d(0,0,0)' });
          }
        }
        empezarBarra();
        // se enseña cuando sus dibujos están listos; si no llegan antes de que el juego se bloquee, se ve el de Godot
        Promise.all([...caja.querySelectorAll('img')].map(i => i.decode())).then(() => {
          if (turno !== vez) return;
          caja.style.opacity = 1; caja.offsetWidth; caja.style.transition = '';
        }, () => {});
      },
      quitar: () => { vez++; acabarBarra(); caja.style.opacity = 0; ido = setTimeout(() => { caja.textContent = ''; caja.style.background = ''; relleno = null; }, 450); },
    };
    return;
  }

  function trabajo() {
    let gl = null, lienzo = null, capas = [], vivo = false, corre = false, t0 = 0, turno = 0;
    let valor = 0, visto = 0, tValor = 0;
    const progs = {}, fuentes = {}, texturas = {}, BASE = '__BASE__', V = '__V__';
    const VERT = '#version 300 es\nin vec2 a; out vec2 vUV; uniform vec4 R;\nvoid main(){ vUV = a; vec2 p = R.xy + a * R.zw; gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0); }';
    fuentes.sombra = 'uniform float oscuro;\nvoid fragment() { COLOR = vec4(0.0, 0.0, 0.0, oscuro * UV.y); }';
    function traducir(s) {      // del sombreador de Godot a WebGL 2
      s = s.replace(/shader_type[^;]*;/g, '').replace(/render_mode[^;]*;/g, '')
        .replace(/^\s*uniform\s+([^;=:]+?)\s*(:[^;=]*)?(=[^;]*)?;/gm, 'uniform $1;')
        .replace(/void\s+fragment\s*\(\s*\)/, 'void pinta()');
      return '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\nin vec2 vUV; out vec4 SALE;\nuniform sampler2D TEXTURE; uniform float TIME;\n#define UV vUV\nvec4 COLOR;\n' + s + '\nvoid main() { COLOR = vec4(1.0); pinta(); SALE = COLOR; }';
    }
    function programa(tipo) {
      if (progs[tipo]) return progs[tipo];
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, traducir(fuentes[tipo])]]) {
        const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(tipo + ': ' + gl.getShaderInfoLog(o));
        gl.attachShader(p, o);
      }
      gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(tipo + ': ' + gl.getProgramInfoLog(p));
      const u = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const a = gl.getActiveUniform(p, i), n = a.name.replace('[0]', '');
        u[n] = { l: gl.getUniformLocation(p, a.name), t: a.type };
      }
      return (progs[tipo] = { p, u });
    }
    async function textura(ruta) {
      if (texturas[ruta]) return texturas[ruta];
      const r = await fetch(BASE + ruta + V); if (!r.ok) throw new Error(ruta + ' ' + r.status);
      const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close();
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return (texturas[ruta] = t);
    }
    function soltar(menos) {
      for (const k in texturas) if (!menos.includes(k)) { gl.deleteTexture(texturas[k]); delete texturas[k]; }
    }
    function uniforme(q, n, v) {
      const o = q.u[n]; if (!o) return;
      if (v && v.enteros) gl.uniform1iv(o.l, v.enteros);
      else if (v && v.entero !== undefined) gl.uniform1i(o.l, v.entero);
      else if (Array.isArray(v)) gl['uniform' + v.length + 'fv'](o.l, v);
      else if (o.t === gl.INT || o.t === gl.BOOL) gl.uniform1i(o.l, v);
      else gl.uniform1f(o.l, v);
    }
    let cuenta = 0, valla = null, tDibujo = 0, lento = 0, bajado = false;
    function fotograma() {
      if (!vivo) { corre = false; valla = null; return; }
      const ms = performance.now();
      // EL JUEGO, PRIMERO: la gráfica es de los dos. Nunca se pide un dibujo sin haber acabado el anterior y, tras cada uno,
      // se descansa varias veces lo que ha costado (sin este freno, en un equipo lento la carga no terminaba nunca)
      if (valla) {
        if (gl.getSyncParameter(valla, gl.SYNC_STATUS) !== gl.SIGNALED) { setTimeout(fotograma, 12); return; }
        gl.deleteSync(valla); valla = null;
        const costo = ms - tDibujo;
        lento = lento ? lento * 0.7 + costo * 0.3 : costo;
        if (lento > 150 && !bajado) {      // equipo muy lento: algo menos de resolución, una sola vez (si no, sale pixelado)
          bajado = true;
          lienzo.width = Math.round(lienzo.width * 0.75); lienzo.height = Math.round(lienzo.height * 0.75); lento *= 0.6;
        }
        const pausa = Math.min(700, Math.max(33 - costo, lento > 22 ? lento * 4 : 0));
        if (pausa > 1) { setTimeout(fotograma, pausa); return; }
      }
      const ahora = ms / 1000, T = ahora - t0;
      tDibujo = ms;
      // mientras el juego está ocupado nadie mueve la barra: sigue sola, cada vez más despacio, sin llegar al final
      const solo = Math.max(0, ahora - tValor - 0.4);
      const meta = valor >= 1 ? 1 : valor + (0.985 - valor) * (1 - Math.exp(-solo / 18)) * (valor > 0.02 ? 1 : 0.3);
      visto += (Math.max(meta, visto) - visto) * 0.2;
      gl.viewport(0, 0, lienzo.width, lienzo.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      for (const c of capas) {
        const q = programa(c.tipo); gl.useProgram(q.p);
        gl.uniform4f(gl.getUniformLocation(q.p, 'R'), c.r[0], c.r[1] / c.hasta, c.r[2], c.r[3] / c.hasta);
        for (const n in c.u) uniforme(q, n, c.u[n]);
        uniforme(q, 'TIME', T);
        if (c.tipo === 'barra') uniforme(q, 'valor', visto);
        if (c.t) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, c.t); if (q.u.TEXTURE) gl.uniform1i(q.u.TEXTURE.l, 0); }
        if (c.m) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, c.m); if (q.u.mapa) gl.uniform1i(q.u.mapa.l, 1); gl.activeTexture(gl.TEXTURE0); }
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      cuenta++;
      valla = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
      setTimeout(fotograma, 12);
    }
    async function poner(m) {
      const mio = ++turno;
      const rutas = [];
      for (const c of m.capas) {
        c.hasta = m.hasta;
        if (c.img) { rutas.push(c.img); }
        if (c.mapa) { rutas.push(c.mapa); }
      }
      await Promise.all(rutas.map(textura));
      if (mio !== turno) return;
      for (const c of m.capas) { c.t = c.img && texturas[c.img]; c.m = c.mapa && texturas[c.mapa]; programa(c.tipo); }
      soltar(rutas);
      lienzo.width = m.w; lienzo.height = m.h; bajado = false;
      capas = m.capas; if (!vivo) { vivo = true; }
      if (!corre) { corre = true; t0 = t0 || performance.now() / 1000 - 5; fotograma(); }
      postMessage('listo');
    }
    onmessage = (e) => {
      const m = e.data;
      if (m.lienzo) {
        lienzo = m.lienzo;
        gl = lienzo.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
        if (!gl) { postMessage('no'); return; }
        const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        lienzo.addEventListener('webglcontextlost', () => { vivo = false; postMessage('no'); });
      } else if (m.sombreador) fuentes[m.sombreador] = m.fuente;
      else if (m.capas && gl) { if (m.nueva) { visto = 0; valor = 0; tValor = performance.now() / 1000; } poner(m).catch(x => { postMessage('no: ' + x.message); }); }
      else if (m.valor !== undefined) { if (m.valor !== valor) { valor = m.valor; tValor = performance.now() / 1000; } }
      else if (m.quitar) { turno++; vivo = false; soltar([]); capas = []; if (gl) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } }
      else if (m.calienta) { for (const r of m.calienta) fetch(BASE + r + V).then(x => x.arrayBuffer()).catch(() => {}); }
      else if (m.cuenta) postMessage({ cuenta });
    };
  }

  function arrancar() {
    if (obrero !== null) return !!obrero;
    obrero = false;
    try {
      if (!window.Worker || !lienzo.transferControlToOffscreen) return false;
      const codigo = '(' + trabajo.toString().replace('__BASE__', BASE).replace('__V__', V) + ')()';
      obrero = new Worker(URL.createObjectURL(new Blob([codigo], { type: 'text/javascript' })));
      const off = lienzo.transferControlToOffscreen();
      obrero.postMessage({ lienzo: off }, [off]);
      obrero.onmessage = (e) => {
        if (e.data === 'listo') return;
        if (typeof e.data === 'string') { console.warn('Cromo animado: ' + e.data); lienzo.style.opacity = 0; }
        else window.__cromoCuenta = e.data.cuenta;
      };
    } catch (x) { console.warn('Cromo animado: ' + x.message); obrero = false; }
    return !!obrero;
  }

  window.ninjaCromo = {
    puede: arrancar,
    sombreador: (n, fuente) => obrero.postMessage({ sombreador: n, fuente }),
    valor: (v) => obrero.postMessage({ valor: v }),
    poner: (json) => {
      const m = JSON.parse(json);
      clearTimeout(quitando);
      const w = innerWidth, h = innerHeight * m.hasta, k = Math.min(devicePixelRatio || 1, 1300 / Math.max(w, h));
      lienzo.style.height = (m.hasta * 100) + '%';
      // (se enseña ya, aún transparente: cuando el Worker termine de prepararse, la página puede estar bloqueada)
      lienzo.style.opacity = 1;
      m.w = Math.round(w * k); m.h = Math.round(h * k); m.nueva = !listo; listo = true;
      obrero.postMessage(m);
    },
    quitar: () => {      // se funde a la vez que la pantalla de carga del juego y suelta sus texturas
      listo = false; lienzo.style.opacity = 0;
      quitando = setTimeout(() => obrero.postMessage({ quitar: true }), 450);
    },
    cuenta: () => obrero.postMessage({ cuenta: true }),
  };

  // El Worker nace con la página y baja ya la portada (la primera carga es la más larga)
  if (arrancar()) {
    const c = innerHeight > innerWidth ? ['portada_v_arriba', 'portada_v_abajo'] : ['portada_dibujo'];
    obrero.postMessage({ calienta: ['logo_tinta.png'].concat(...c.map(n => [n + '.jpg', 'vivo/' + n + '.png'])) });
  }
})();
