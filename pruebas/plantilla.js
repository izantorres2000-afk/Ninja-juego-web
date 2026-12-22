// Bot de Discord de SEVENTH GATE (Cloudflare Worker). Unico secreto: DISCORD_TOKEN
const PREGUNTAS = __PREGUNTAS__;
const ALDEAS = __ALDEAS__;
const APODOS = __APODOS__;
const BIOS = __BIOS__;
const ORDEN = ["hielo", "viento", "rayo", "tierra", "fuego", "agua"];
const INFO = {
  hielo: { n: "Hielo", e: "❄️", c: 0x8cd9ff }, viento: { n: "Viento", e: "🍃", c: 0x73d98c },
  rayo: { n: "Rayo", e: "⚡", c: 0xfad933 }, tierra: { n: "Tierra", e: "⛰️", c: 0xd98c40 },
  fuego: { n: "Fuego", e: "🔥", c: 0xf24d1f }, agua: { n: "Agua", e: "🌊", c: 0x338cf2 },
};
const HISTORIA = {
  hielo: "**El tabú**\nTras una guerra antigua solo quedó ceniza. Para sobrevivir, los fundadores cometieron lo prohibido y así nacieron las Cumbres del Norte.\n\n**Su gente**\nErmitaños, disciplinados y calculadores. No congelan: ralentizan. Nunca alzan la voz, porque aquí una emoción demasiado intensa puede despertar a quien duerme bajo el hielo.",
  viento: "**El destierro**\nLos arrojaron a gargantas donde el aire colapsaba los pulmones. No murieron: aprendieron a respirar de otra manera.\n\n**Su gente**\nNómadas, veloces y amantes de la libertad. Manipulan la presión del aire y pueden vaciar los pulmones de un rival a distancia.",
  rayo: "**Los pararrayos humanos**\nLa región era una fosa cuya energía amenazaba con destruir el continente. Alguien tenía que soportarla, y ellos se ofrecieron.\n\n**Su gente**\nAgresivos, competitivos y de reflejos implacables. El voltaje no los deja dormir y los mantiene siempre alerta.",
  tierra: "**El pacto con el bosque**\nEl Bosque Viejo abarca todo el sur y está vivo. Dio refugio a quienes huían, y a cambio creció dentro de ellos.\n\n**Su gente**\nProtectores de la naturaleza, sólidos y tradicionales. Los antepasados nunca se van: son las murallas que protegen la aldea.",
  fuego: "**La purificación**\nLos monjes guerreros quemaron todo lo vivo para detener la plaga. Hoy sus herederos guardan las cenizas del viejo mundo.\n\n**Su gente**\nApasionados, destructivos y de disciplina militar. Para ellos, quemar un territorio es purificarlo.",
  agua: "**La noche del hundimiento**\nAtlántis flotaba sobre el océano con motores de chakra colosales. Quiso más, y el mar cobró vida.\n\n**Su gente**\nEstrategas del mar, adaptables y supervivientes. Bucean en los abismos del oeste en busca de reliquias y del Coral de Chakra.",
};
const ICONO = "__ICONO__";
const API = "https://discord.com/api/v10";
const VER = 1n << 10n, ENVIAR = 1n << 11n, ENLACES = 1n << 14n, LEER = 1n << 16n, CONECTAR = 1n << 20n, HABLAR = 1n << 21n;
const HILOS = (1n << 35n) | (1n << 36n) | (1n << 38n);
const PERMISOS = (1n << 4n) | (1n << 5n) | (1n << 28n) | VER | ENVIAR | ENLACES | LEER | CONECTAR | HABLAR | HILOS;
const EXAMEN = "examen-de-la-aldea", DONACIONES = "donaciones";
const minus = (s) => s.toLowerCase();
const nombreCat = (e) => `${INFO[e].e} ${ALDEAS[e]}`;

async function dc(env, metodo, ruta, cuerpo) {
  for (let i = 0; ; i++) {
    const r = await fetch(API + ruta, {
      method: metodo,
      headers: { Authorization: "Bot " + env.DISCORD_TOKEN, "Content-Type": "application/json", "User-Agent": "DiscordBot (https://seventhgate.local, 1.0)" },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    if (r.status === 429 && i < 3) {
      const espera = Number((await r.json()).retry_after || 1);
      if (espera > 8) throw new Error("Discord pide esperar " + Math.ceil(espera) + " s. Vuelve a pulsar el botón después.");
      await new Promise((ok) => setTimeout(ok, espera * 1000 + 100));
      continue;
    }
    const t = await r.text();
    if (!r.ok) throw new Error(`Discord ${r.status} en ${metodo} ${ruta.replace(/\/webhooks\/.*/, "/webhooks/…")}: ${t.slice(0, 250)}`);
    return t ? JSON.parse(t) : null;
  }
}

let app = null;
const laApp = async (env) => (app ||= await dc(env, "GET", "/applications/@me"));
const hex = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
async function firmaBuena(env, req, cuerpo) {
  const f = req.headers.get("x-signature-ed25519"), t = req.headers.get("x-signature-timestamp");
  if (!f || !t || !/^[0-9a-f]{128}$/i.test(f)) return false;
  const k = await crypto.subtle.importKey("raw", hex((await laApp(env)).verify_key), { name: "Ed25519" }, false, ["verify"]);
  return crypto.subtle.verify({ name: "Ed25519" }, k, hex(f), new TextEncoder().encode(t + cuerpo));
}

// ---------- Examen ----------
const boton = (texto, id, estilo = 2, emoji) => ({ type: 2, style: estilo, label: texto, custom_id: id, ...(emoji ? { emoji: { name: emoji } } : {}) });
const filas = (bs, n) => { const r = []; for (let i = 0; i < bs.length; i += n) r.push({ type: 1, components: bs.slice(i, i + n) }); return r; };
function pregunta(resp) {
  const i = resp.length, [q, ops] = PREGUNTAS[i];
  return {
    embeds: [{ color: 0xff29c7, title: q, footer: { text: `Examen de la aldea · Pregunta ${i + 1} de ${PREGUNTAS.length}` } }],
    components: filas(ops.map((o, k) => boton(o[0], "q:" + resp + k)), 2),
  };
}
function ganadora(resp) {
  const p = Object.fromEntries(ORDEN.map((e) => [e, 0]));
  [...resp].forEach((k, i) => { for (const [e, v] of Object.entries(PREGUNTAS[i][1][+k][1])) p[e] += v; });
  const m = Math.max(...Object.values(p)), l = ORDEN.filter((e) => p[e] === m);
  return l[Math.floor(Math.random() * l.length)];
}
const ficha = (e, antes, pie) => ({ color: INFO[e].c, author: { name: antes }, title: `${INFO[e].e} ${ALDEAS[e]} · Aldea de${{ fuego: "l Fuego", agua: "l Agua", rayo: "l Rayo", tierra: " la Tierra", viento: "l Viento", hielo: "l Hielo" }[e]}`, description: `*«${APODOS[e]}»*\n\n${BIOS[e]}`, footer: { text: pie } });
const resultado = (e) => ({
  embeds: [ficha(e, "Tu aldea es…", `Solo podrás usar jutsus de ${INFO[e].n.toLowerCase()}.`)],
  components: filas([boton("Unirme a esta aldea", "unir:" + e, 3), boton("Prefiero elegir yo", `ver:${e}:${e}`)], 2),
});
const elegir = (ganada, e) => ({
  embeds: [ficha(e, "Elige tu aldea", "Toca otra aldea para leer su historia.")],
  components: [
    ...filas(ORDEN.map((x) => ({ ...boton(ALDEAS[x], `ver:${ganada}:${x}`, x === e ? 1 : 2, INFO[x].e), disabled: x === e })), 3),
    ...filas([boton("Unirme a esta aldea", "unir:" + e, 3), boton("Volver", "res:" + ganada)], 2),
  ],
});
const aviso = (t) => ({ content: t, embeds: [], components: [] });
const roles = (env, g) => dc(env, "GET", `/guilds/${g}/roles`);
async function suAldea(env, i) {
  const rs = await roles(env, i.guild_id);
  return { rs, e: ORDEN.find((e) => rs.some((r) => r.name === ALDEAS[e] && i.member.roles.includes(r.id))) };
}
async function unirse(env, i, e) {
  const { rs, e: ya } = await suAldea(env, i);
  if (ya) return aviso(`Ya perteneces a **${ALDEAS[ya]}** ${INFO[ya].e}`);
  const rol = rs.find((r) => r.name === ALDEAS[e]);
  if (!rol) return aviso("Esa aldea todavía no está montada. Avisa al administrador.");
  await dc(env, "PUT", `/guilds/${i.guild_id}/members/${i.member.user.id}/roles/${rol.id}`);
  const canal = (await dc(env, "GET", `/guilds/${i.guild_id}/channels`)).find((c) => c.name === "general-" + minus(ALDEAS[e]));
  return { content: "", embeds: [{ color: INFO[e].c, title: `${INFO[e].e} Bienvenido a ${ALDEAS[e]}`, description: "Ya puedes entrar en los canales de tu aldea." + (canal ? `\nEmpieza por <#${canal.id}>` : "") }], components: [] };
}

// ---------- Montaje (solo administradores) ----------
const PASOS = [["base"], ["hielo", "viento"], ["rayo", "tierra"], ["fuego", "agua"]];
const ow = (id, type, allow, deny = 0n) => ({ id, type, allow: String(allow), deny: String(deny) });
async function montar(env, g, paso) {
  const yo = await dc(env, "GET", "/users/@me");
  const canales = await dc(env, "GET", `/guilds/${g}/channels`);
  const rs = await roles(env, g);
  const canal = async (name, type, padre, permisos, extra = {}) => {
    const hay = canales.find((c) => c.name === name && c.type === type && (c.parent_id || null) === (padre || null));
    if (hay) return [hay, false];
    const c = await dc(env, "POST", `/guilds/${g}/channels`, { name, type, parent_id: padre || undefined, permission_overwrites: permisos, ...extra });
    canales.push(c);
    return [c, true];
  };
  // Publica el mensaje fijo solo si el bot aun no lo ha puesto (asi se puede repetir un paso cortado)
  const publicar = async (c, nuevo, msg) => {
    if (!nuevo && (await dc(env, "GET", `/channels/${c.id}/messages?limit=20`)).some((m) => m.author.id === yo.id)) return;
    await dc(env, "POST", `/channels/${c.id}/messages`, msg);
  };
  const mio = ow(yo.id, 1, VER | ENVIAR | ENLACES | LEER | CONECTAR);
  const soloLeer = [ow(g, 0, VER | LEER, ENVIAR | HILOS), mio];
  for (const e of PASOS[paso]) {
    if (e === "base") {
      await dc(env, "PATCH", `/guilds/${g}`, { name: "Seventh Gate", icon: ICONO });
      const [ex, n1] = await canal(EXAMEN, 0, null, soloLeer, { topic: "Haz el examen y descubre a qué aldea perteneces", position: 0 });
      await publicar(ex, n1, {
        embeds: [{ color: 0xff29c7, title: "Examen de la aldea", description: `Seis preguntas deciden a qué aldea perteneces.\nAl final podrás aceptar la que te ha tocado o elegir otra.\n\n${ORDEN.map((x) => `${INFO[x].e} **${ALDEAS[x]}** · ${INFO[x].n}`).join("\n")}` }],
        components: filas([boton("Empezar el examen", "empezar", 1)], 1),
      });
      const [dn, n2] = await canal(DONACIONES, 0, null, soloLeer, { position: 1 });
      await publicar(dn, n2, { embeds: [{ color: 0xff29c7, title: "Coming soon" }] });
      continue;
    }
    const n = ALDEAS[e], m = minus(n);
    const rol = rs.find((r) => r.name === n) || (await dc(env, "POST", `/guilds/${g}/roles`, { name: n, color: INFO[e].c, hoist: true, permissions: "0" }));
    const dentro = [ow(g, 0, 0n, VER | CONECTAR), ow(rol.id, 0, VER | LEER | ENVIAR | CONECTAR | HABLAR), mio];
    const [cat] = await canal(nombreCat(e), 4, null, dentro);
    const [h, nh] = await canal("historia-" + m, 0, cat.id, [ow(g, 0, 0n, VER | CONECTAR), ow(rol.id, 0, VER | LEER, ENVIAR | HILOS), mio]);
    await publicar(h, nh, { embeds: [{ color: INFO[e].c, title: `${INFO[e].e} ${n} · «${APODOS[e]}»`, description: `${BIOS[e]}\n\n${HISTORIA[e]}` }] });
    await canal("general-" + m, 0, cat.id, dentro);
    for (let k = 1; k <= 4; k++) await canal(`${n} ${k}`, 2, cat.id, dentro);
  }
}
function sobran(canales) {
  const cats = canales.filter((c) => c.type === 4 && ORDEN.some((e) => nombreCat(e) === c.name));
  const nuevos = new Set(cats.map((c) => c.id));
  return canales.filter((c) => !nuevos.has(c.id) && !nuevos.has(c.parent_id) && !(c.type === 0 && !c.parent_id && [EXAMEN, DONACIONES].includes(c.name)));
}
async function listaBorrar(env, g) {
  const l = sobran(await dc(env, "GET", `/guilds/${g}/channels`));
  if (!l.length) return aviso("No queda ningún canal antiguo.");
  const t = l.map((c) => "• " + c.name).join("\n");
  return { content: `**Se van a borrar ${l.length} canales antiguos con todos sus mensajes. No se puede deshacer.**\n${t.length > 1600 ? t.slice(0, 1600) + "\n…" : t}`, components: filas([boton(`Borrar ${l.length} canales`, "borrar:" + l.length, 4), boton("Cancelar", "cancelar")], 2) };
}
async function borrar(env, g, esperados) {
  const l = sobran(await dc(env, "GET", `/guilds/${g}/channels`));
  if (l.length !== esperados) return listaBorrar(env, g); // la lista ha cambiado: se vuelve a confirmar
  const fallos = [];
  for (const c of l.slice(0, 35)) await dc(env, "DELETE", `/channels/${c.id}`).catch(() => fallos.push(c.name));
  if (l.length > 35) return listaBorrar(env, g);
  return aviso(fallos.length ? `Borrados ${l.length - fallos.length}. Discord no me ha dejado borrar: ${fallos.join(", ").slice(0, 1500)}` : `Listo: ${l.length} canales antiguos borrados.`);
}
const esAdmin = (i) => (BigInt(i.member?.permissions || 0) & ((1n << 3n) | (1n << 5n))) !== 0n;

// ---------- Entrada ----------
const json = (o) => new Response(JSON.stringify(o), { headers: { "Content-Type": "application/json" } });
async function interaccion(env, ctx, i) {
  if (i.type === 1) return json({ type: 1 });
  if (!i.guild_id) return json({ type: 4, data: { content: "Úsame dentro del servidor.", flags: 64 } });
  const sinPermiso = () => json({ type: 4, data: { content: "Solo para administradores.", flags: 64 } });
  // Trabajo largo: se responde ya y se edita el mensaje al acabar
  const despues = (tipo, f) => {
    ctx.waitUntil((async () => {
      let m;
      try { m = await f(); } catch (e) { m = { content: "Algo ha fallado: " + String(e.message).slice(0, 1500), embeds: [] }; }
      await dc(env, "PATCH", `/webhooks/${i.application_id}/${i.token}/messages/@original`, m);
    })());
    return json({ type: tipo, data: { flags: 64 } });
  };
  if (i.type === 2) {
    if (!esAdmin(i)) return sinPermiso();
    if (i.data.name === "montar") return json({ type: 4, data: { flags: 64, content: "Voy a cambiar el nombre y el logo del servidor a **Seventh Gate** y a crear el examen, donaciones y las seis aldeas. No borro nada.", components: filas([boton(`Montar (paso 1 de ${PASOS.length})`, "montar:0", 3)], 1) } });
    if (i.data.name === "borrar-antiguo") return despues(5, () => listaBorrar(env, i.guild_id));
  }
  if (i.type === 3) {
    const [a, b, c] = i.data.custom_id.split(":");
    if (a === "empezar") return despues(5, async () => { const { e } = await suAldea(env, i); return e ? aviso(`Ya perteneces a **${ALDEAS[e]}** ${INFO[e].e}`) : pregunta(""); });
    if (a === "q") return json({ type: 7, data: b.length < PREGUNTAS.length ? pregunta(b) : resultado(ganadora(b)) });
    if (a === "res") return json({ type: 7, data: resultado(b) });
    if (a === "ver") return json({ type: 7, data: elegir(b, c) });
    if (a === "unir") return despues(6, () => unirse(env, i, b));
    if (!esAdmin(i)) return sinPermiso();
    if (a === "cancelar") return json({ type: 7, data: aviso("No he borrado nada.") });
    if (a === "borrar") return despues(6, () => borrar(env, i.guild_id, +b));
    if (a === "montar") return despues(6, async () => {
      const p = +b;
      await montar(env, i.guild_id, p);
      if (p + 1 < PASOS.length) return { content: `Paso ${p + 1} de ${PASOS.length} hecho.`, components: filas([boton(`Seguir (paso ${p + 2} de ${PASOS.length})`, "montar:" + (p + 1), 3)], 1) };
      return aviso("**Seventh Gate está montado.** Para quitar los canales de Vendetta usa `/borrar-antiguo`.");
    });
  }
  return json({ type: 4, data: { content: "No conozco esa orden.", flags: 64 } });
}
export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (req.method === "POST") {
      const cuerpo = await req.text();
      if (!(await firmaBuena(env, req, cuerpo))) return new Response("Firma no válida", { status: 401 });
      return interaccion(env, ctx, JSON.parse(cuerpo));
    }
    if (u.pathname !== "/instalar") return new Response("Seventh Gate");
    try {
      if (!env.DISCORD_TOKEN) throw new Error("Falta el secreto DISCORD_TOKEN.");
      const a = await laApp(env);
      const cmd = (name, description) => ({ name, description, type: 1, default_member_permissions: "32", contexts: [0] });
      await dc(env, "PUT", `/applications/${a.id}/commands`, [cmd("montar", "Monta el servidor de Seventh Gate"), cmd("borrar-antiguo", "Borra los canales que no son de Seventh Gate")]);
      await dc(env, "PATCH", "/applications/@me", { interactions_endpoint_url: u.origin + "/" });
      const inv = `https://discord.com/oauth2/authorize?client_id=${a.id}&scope=bot+applications.commands&permissions=${PERMISOS}`;
      return new Response(`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><body style="background:#000;color:#fff;font:20px sans-serif;padding:2em"><h1>Bot listo</h1><p><a style="color:#ff29c7" href="${inv}">Añadirlo a mi servidor</a></p><p>Después escribe <b>/montar</b> en Discord.</p>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
    } catch (e) { return new Response("No se ha podido instalar: " + e.message, { status: 500 }); }
  },
};
