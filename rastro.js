// CAJA NEGRA (24 dic 2026, Ethan: «dices que lo has arreglado pero nunca va»). El iPhone cierra la página sin decir por qué: el juego
// va apuntando por dónde va (`ninjaPaso`, lo llama `CromoVivo.paso`) y, si la vez anterior se cerró de golpe, al volver a entrar
// se enseña el último paso, los segundos y la memoria, y se arranca en modo ligero (menos resolución). Tocar = quitarlo.
(function () {
  const CLAVE = 'ninja_rastro', t0 = Date.now();
  let r = null, antes = null;
  try { antes = JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch (e) {}
  const guarda = () => { try { localStorage.setItem(CLAVE, JSON.stringify(r)); } catch (e) {} };
  const mb = () => { try { return Math.round(window.ninjaMemoria.buffer.byteLength / 1048576); } catch (e) { return 0; } };
  r = { fin: 0, pasos: [], golpes: 0 };
  window.ninjaPaso = function (txt) {
    if (txt.startsWith('carga ')) window.ninjaDestino = txt.slice(6);
    r.pasos.push(((Date.now() - t0) / 1000).toFixed(1) + ' ' + txt); if (r.pasos.length > 7) r.pasos.shift();
    r.wasm = mb(); r.fin = 0; guarda();
  };
  addEventListener('pagehide', () => { r.fin = 1; guarda(); });
  document.addEventListener('visibilitychange', () => { r.fin = document.hidden ? 1 : 0; guarda(); });
  const golpe = antes && !antes.fin && antes.pasos && antes.pasos.length;
  r.golpes = golpe ? (antes.golpes || 0) + 1 : 0;
  if (golpe) {
    const real = window.devicePixelRatio || 1, tope = r.golpes > 1 ? 1.25 : 1.75;
    if (real > tope) try { Object.defineProperty(window, 'devicePixelRatio', { get: () => tope, configurable: true }); } catch (e) {}
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:8px;right:8px;top:max(8px,env(safe-area-inset-top));z-index:9;background:rgba(10,8,12,.94);color:#f1ece4;border:1px solid #c08a35;padding:10px 12px;font:12px/1.45 ui-monospace,Menlo,monospace;white-space:pre-wrap';
    d.textContent = 'La última vez el juego se cerró solo. Haz una captura de esto y toca para quitarlo:\n' + antes.pasos.join('\n') + '\nmem ' + (antes.wasm || 0) + ' MB · veces ' + r.golpes + ' · ' + screen.width + '×' + screen.height + '@' + real + ' · ' + (navigator.userAgent.match(/OS [\d_]+|Version\/[\d.]+|CriOS\/[\d.]+/g) || []).join(' ') + ' · v' + (document.currentScript.dataset.v || '');
    d.onclick = () => d.remove();
    addEventListener('DOMContentLoaded', () => document.body.appendChild(d));
  }
})();
