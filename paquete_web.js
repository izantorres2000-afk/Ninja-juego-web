// (24 dic 2026, Ethan: «no se tiene que crashear en ningún momento») El paquete del juego (index.pck, ~250 MB) FUERA de la memoria.
// Se baja a trozos, cada uno se guarda en el disco del navegador (IndexedDB) y el motor lo lee de ahí por bloques, con
// una caché pequeña. La segunda vez que entras ya no se descarga nada. Si el disco no se puede usar (navegación
// privada), los trozos se quedan como Blob; y si alguna lectura falla, el bloque se pide a la web.
// (29 dic 2026, Endika: «a veces se queda cargando y ni avanza») Nada espera para siempre: una descarga sin datos en `CORTE` ms se
// corta y se repite, el disco tiene `ESPERA_DISCO` para contestar y el avance va por bytes, no por trozos de 8 MB. Los trozos se
// llaman por su contenido (`montar_web.py`): al subir una versión nueva solo se baja lo que ha cambiado.
(function () {
  const BLOQUE = 512 * 1024, EN_CACHE = 32;
  const CORTE = 15000, ESPERA_DISCO = 10000, INTENTOS = 8;
  const pide = (r) => new Promise((ok, mal) => {
    const t = setTimeout(() => mal(new Error('el disco no contesta')), ESPERA_DISCO);
    r.onsuccess = () => { clearTimeout(t); ok(r.result); }; r.onerror = () => { clearTimeout(t); mal(r.error); };
  });
  const espera = (ms) => new Promise(ok => setTimeout(ok, ms));

  function abrir() {
    return new Promise((ok) => {
      try {
        const r = indexedDB.open('seventh_gate_paquete', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('trozos');
        r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); r.onblocked = () => ok(null);
        setTimeout(() => ok(null), 5000);
      } catch (e) { ok(null); }
    });
  }

  window.ninjaPaqueteWeb = async function (P, avance) {
    const N = P.trozos.length, INI = [];      // P.trozos = [[nombre, bytes], …]
    P.trozos.reduce((t, [, m]) => { INI.push(t); return t + m; }, 0);
    const url = (i) => 'juego/' + P.trozos[i][0] + '.bin', mide = (i) => P.trozos[i][1];
    const trozos = new Array(N), llevo = new Array(N).fill(0);
    const avisa = () => avance(llevo.reduce((a, b) => a + b, 0) / P.total);
    let db = await abrir();
    if (db) {
      try {      // fuera lo que esta versión ya no usa
        const s = db.transaction('trozos', 'readwrite').objectStore('trozos'), usa = new Set(P.trozos.map(t => t[0]));
        for (const k of await pide(s.getAllKeys())) if (!usa.has(String(k))) s.delete(k);
      } catch (e) { db = null; }
    }
    async function baja(i) {
      for (let intento = 0; ; intento++) {
        const corta = typeof AbortController === 'undefined' ? null : new AbortController();
        let reloj = 0;
        const vive = () => { clearTimeout(reloj); reloj = setTimeout(() => corta && corta.abort(), CORTE); };
        try {
          vive();
          // si lo guardado en la caché del navegador vino mal, a partir del segundo intento se pide de verdad
          const r = await fetch(url(i), { signal: corta ? corta.signal : undefined, cache: intento ? 'reload' : 'default' });
          if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { falta: r.status === 404 });
          const partes = [], lector = r.body.getReader();
          llevo[i] = 0;
          for (;;) {
            const { done, value } = await lector.read();
            if (done) break;
            vive(); partes.push(value); llevo[i] += value.length; avisa();
          }
          const b = new Blob(partes);
          if (b.size !== mide(i)) throw new Error('trozo incompleto');
          return b;
        } catch (e) {
          llevo[i] = 0;
          // 404: han subido otra versión y esta página es la vieja (index.html la recarga)
          if (e.falta || intento >= INTENTOS) throw new Error('No se pudo descargar el juego. Comprueba la conexión y toca Reintentar.');
          await espera(Math.min(800 * (intento + 1), 4000));
        } finally { clearTimeout(reloj); }
      }
    }
    const delDisco = async (i) => {
      const b = await pide(db.transaction('trozos').objectStore('trozos').get(P.trozos[i][0]));
      return b && b.size === mide(i) ? b : null;
    };
    async function trozo(i) {
      if (db) {
        try {
          const b = await delDisco(i);
          if (b) { trozos[i] = b; llevo[i] = mide(i); avisa(); return; }
        } catch (e) { db = null; }
      }
      const b = await baja(i);
      trozos[i] = b;
      if (!db) return;
      try {      // guardado y vuelto a leer: el que se queda es el del disco, no el de la memoria
        await pide(db.transaction('trozos', 'readwrite').objectStore('trozos').put(b, P.trozos[i][0]));
        trozos[i] = await delDisco(i) || b;
      } catch (e) { console.warn('Paquete: sin sitio en el disco (' + e + ')'); }
    }
    let sig = 0;
    await Promise.all([0, 1, 2, 3].map(async () => { while (sig < N) await trozo(sig++); }));

    // Con la página un rato en segundo plano, Safari puede dejar inservibles los trozos que ya tenía abiertos y cada lectura se iba
    // a la web (lentísimo: parecía que la carga no avanzaba). Al volver, o si uno falla, se vuelven a abrir del disco.
    let abriendo = false;
    async function reabrir() {
      if (abriendo) return;
      abriendo = true;
      try {
        try { if (!db) throw 0; await delDisco(0); } catch (e) { db = await abrir(); }
        if (db) for (let i = 0; i < N; i++) { const b = await delDisco(i); if (b) trozos[i] = b; }
      } catch (e) {}
      abriendo = false;
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reabrir(); });

    const cache = new Map();
    let lecturas = 0, deRed = 0;
    function lee(direccion, desde, hasta, rango) {      // lectura inmediata: el motor no puede esperar
      const x = new XMLHttpRequest();
      x.open('GET', direccion, false);
      x.overrideMimeType('text/plain; charset=x-user-defined');
      if (rango) x.setRequestHeader('Range', 'bytes=' + desde + '-' + (hasta - 1));
      x.send(null);
      let t = x.responseText;
      if (rango && x.status === 200) t = t.slice(desde, hasta);
      if (t.length !== hasta - desde) throw new Error('lectura corta (' + x.status + ')');
      const u = new Uint8Array(t.length);
      for (let k = 0; k < u.length; k++) u[k] = t.charCodeAt(k) & 255;
      return u;
    }
    // los trozos miden distinto: cada uno se corta en bloques de BLOQUE (el último, más corto)
    const PRIMERO = [], donde = [];
    for (let i = 0; i < N; i++) { PRIMERO.push(donde.length); for (let a = 0; a < mide(i); a += BLOQUE) donde.push(i); }
    function trozoDe(byte) { let a = 0, b = N - 1; while (a < b) { const m = (a + b + 1) >> 1; if (INI[m] <= byte) a = m; else b = m - 1; } return a; }
    function bloque(n) {
      let u = cache.get(n);
      if (u) { cache.delete(n); cache.set(n, u); return u; }
      const i = donde[n], a = (n - PRIMERO[i]) * BLOQUE, b = Math.min(a + BLOQUE, mide(i));
      lecturas++;
      let dir = null;
      try {
        dir = URL.createObjectURL(trozos[i].slice(a, b));
        u = lee(dir, 0, b - a, false);
      } catch (e) {
        deRed++;
        console.warn('Paquete: bloque ' + n + ' de la web (' + e.message + ')');
        reabrir();
        for (let k = 0; ; k++) {
          try { u = lee(url(i), a, b, true); break; } catch (f) { if (k >= 4) { if (window.ninjaSinDatos) window.ninjaSinDatos(); throw f; } }
        }
      } finally { if (dir) URL.revokeObjectURL(dir); }
      cache.set(n, u);
      if (cache.size > EN_CACHE) cache.delete(cache.keys().next().value);
      return u;
    }
    return {
      length: P.total,
      leer(destino, en, desde, cuanto) {
        while (cuanto > 0) {
          const i = trozoDe(desde), d = desde - INI[i], q = Math.floor(d / BLOQUE), a = d - q * BLOQUE;
          const u = bloque(PRIMERO[i] + q), c = Math.min(cuanto, u.length - a);
          destino.set(c === u.length ? u : u.subarray(a, a + c), en);
          en += c; desde += c; cuanto -= c;
        }
      },
      estado: () => ({ lecturas, deRed, enCache: cache.size }),
    };
  };
})();
