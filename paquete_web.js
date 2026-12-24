// (24 dic 2026, Ethan: «no se tiene que crashear en ningún momento») El paquete del juego (index.pck, ~250 MB) FUERA de la memoria.
// Se baja a trozos, cada uno se guarda en el disco del navegador (IndexedDB) y el motor lo lee de ahí por bloques, con
// una caché pequeña. La segunda vez que entras ya no se descarga nada. Si el disco no se puede usar (navegación
// privada), los trozos se quedan como Blob; y si alguna lectura falla, el bloque se pide a la web.
(function () {
  const BLOQUE = 512 * 1024, EN_CACHE = 32;
  const pide = (r) => new Promise((ok, mal) => { r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });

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
    const url = (i) => 'juego/' + P.v + '_' + i + '.bin';
    const mide = (i) => Math.min(P.trozo, P.total - i * P.trozo);
    const trozos = new Array(P.n);
    let db = await abrir(), hecho = 0;
    if (db) {
      try {      // fuera las versiones viejas
        const s = db.transaction('trozos', 'readwrite').objectStore('trozos');
        for (const k of await pide(s.getAllKeys())) if (!String(k).startsWith(P.v + '_')) s.delete(k);
      } catch (e) { db = null; }
    }
    async function baja(i) {
      for (let intento = 0; ; intento++) {
        try {
          const r = await fetch(url(i));
          if (!r.ok) throw new Error('HTTP ' + r.status);
          const b = await r.blob();
          if (b.size !== mide(i)) throw new Error('trozo incompleto');
          return b;
        } catch (e) {
          if (intento >= 3) throw new Error('No se pudo descargar el juego. Comprueba la conexión y recarga la página.');
          await new Promise(ok => setTimeout(ok, 800 * (intento + 1)));
        }
      }
    }
    async function trozo(i) {
      const k = P.v + '_' + i;
      if (db) {
        try {
          const b = await pide(db.transaction('trozos').objectStore('trozos').get(k));
          if (b && b.size === mide(i)) { trozos[i] = b; return; }
        } catch (e) {}
      }
      const b = await baja(i);
      trozos[i] = b;
      if (!db) return;
      try {      // guardado y vuelto a leer: el que se queda es el del disco, no el de la memoria
        await pide(db.transaction('trozos', 'readwrite').objectStore('trozos').put(b, k));
        const d = await pide(db.transaction('trozos').objectStore('trozos').get(k));
        if (d && d.size === mide(i)) trozos[i] = d;
      } catch (e) { console.warn('Paquete: sin sitio en el disco (' + e + ')'); }
    }
    let sig = 0;
    await Promise.all([0, 1, 2, 3].map(async () => {
      while (sig < P.n) { await trozo(sig++); avance(++hecho / P.n); }
    }));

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
    function bloque(n) {
      let u = cache.get(n);
      if (u) { cache.delete(n); cache.set(n, u); return u; }
      const ini = n * BLOQUE, i = Math.floor(ini / P.trozo), a = ini - i * P.trozo, b = Math.min(a + BLOQUE, mide(i));
      lecturas++;
      let dir = null;
      try {
        dir = URL.createObjectURL(trozos[i].slice(a, b));
        u = lee(dir, 0, b - a, false);
      } catch (e) {
        deRed++;
        console.warn('Paquete: bloque ' + n + ' de la web (' + e.message + ')');
        for (let k = 0; ; k++) { try { u = lee(url(i), a, b, true); break; } catch (f) { if (k >= 4) throw f; } }
      } finally { if (dir) URL.revokeObjectURL(dir); }
      cache.set(n, u);
      if (cache.size > EN_CACHE) cache.delete(cache.keys().next().value);
      return u;
    }
    return {
      length: P.total,
      leer(destino, en, desde, cuanto) {
        while (cuanto > 0) {
          const n = Math.floor(desde / BLOQUE), a = desde - n * BLOQUE, u = bloque(n), c = Math.min(cuanto, u.length - a);
          destino.set(c === u.length ? u : u.subarray(a, a + c), en);
          en += c; desde += c; cuanto -= c;
        }
      },
      estado: () => ({ lecturas, deRed, enCache: cache.size }),
    };
  };
})();
