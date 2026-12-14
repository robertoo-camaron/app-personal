// avisos: corre cada 10 minutos con pg_cron. Para cada persona con avisos activados mira su hora local (Chile),
// su menú de hoy y sus hábitos con hora, y manda web push: cena (2 h antes de "cenar antes de"), cierre de cocina
// (15 min antes) y hábitos con aviso. Respeta horario de silencio, máximo diario y no repite (avisos_enviados).
// ?configurar crea las claves VAPID en Vault si no existen y devuelve la pública (va en VITE_VAPID_PUBLICA).
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { toca, vecesMeta } from "./habitos.js";
import NOMBRES from "./nombres.json" with { type: "json" };

const ZONA = "America/Santiago";
const VENTANA = 30; // minutos: si el cron se atrasa, el aviso igual sale dentro de esta ventana
const SITIO = "https://robertoo-camaron.github.io/app-personal/";

function ahoraLocal() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}
const aMin = (h: string) => { const [a, b] = String(h || "0:0").split(":").map(Number); return a * 60 + (b || 0); };
const hhmm = (m: number) => `${String(Math.floor(((m % 1440) + 1440) % 1440 / 60)).padStart(2, "0")}:${String(((m % 60) + 60) % 60).padStart(2, "0")}`;
function lunesDe(fecha: string) { const d = new Date(fecha + "T12:00:00Z"); const w = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - w); return d.toISOString().slice(0, 10); }
function enSilencio(min: number, [ini, fin]: string[]) { const a = aMin(ini), b = aMin(fin); return a <= b ? min >= a && min < b : min >= a || min < b; }

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: token } = await db.rpc("secreto", { nombre: "cron_token" });
  if (!token || req.headers.get("x-cron") !== token) return new Response("no autorizado", { status: 401 });
  const url = new URL(req.url);

  let { data: pub } = await db.rpc("secreto", { nombre: "vapid_publica" });
  let { data: priv } = await db.rpc("secreto", { nombre: "vapid_privada" });
  if (!pub || !priv) {
    if (!url.searchParams.has("configurar")) return Response.json({ ok: false, log: ["faltan claves VAPID: llamar con ?configurar"] });
    const k = webpush.generateVAPIDKeys();
    await db.rpc("guardar_secreto", { nombre: "vapid_publica", valor: k.publicKey });
    await db.rpc("guardar_secreto", { nombre: "vapid_privada", valor: k.privateKey });
    pub = k.publicKey; priv = k.privateKey;
  }
  if (url.searchParams.has("configurar")) return Response.json({ ok: true, vapid_publica: pub });
  webpush.setVapidDetails(SITIO, pub, priv);

  const log: string[] = [];
  try {
    const { fecha, min } = ahoraLocal();
    const { data: subs } = await db.from("push_suscripciones").select("*");
    if (!subs?.length) return Response.json({ ok: true, log: ["sin suscripciones"] });
    const ids = [...new Set(subs.map(s => s.user_id))];
    const desde = new Date(Date.parse(fecha) - 40 * 86400000).toISOString().slice(0, 10);
    const [{ data: perfiles }, { data: menus }, { data: habitos }, { data: hechos }, { data: enviados }] = await Promise.all([
      db.from("perfiles").select("user_id,config").in("user_id", ids),
      db.from("menus").select("user_id,resultado,estado").in("user_id", ids).eq("semana", lunesDe(fecha)),
      db.from("habitos").select("*").in("user_id", ids).eq("activo", true).eq("aviso", true),
      db.from("habitos_hechos").select("user_id,habito_id,fecha,veces").in("user_id", ids).gte("fecha", desde),
      db.from("avisos_enviados").select("user_id,clave").in("user_id", ids).eq("fecha", fecha)
    ]);
    for (const uid of ids) {
      const P = perfiles?.find(p => p.user_id === uid)?.config || {};
      const av = { max: 3, silencio: ["23:00", "09:00"], cena: true, cierreCocina: true, ...(P.avisos || {}) };
      if (enSilencio(min, av.silencio)) continue;
      const yaHoy = (enviados || []).filter(e => e.user_id === uid);
      if (yaHoy.length >= av.max) continue;
      const pend: { clave: string; hora: number; titulo: string; cuerpo: string; url: string }[] = [];
      const comidas = P.comida?.comidas || ["desayuno", "cena"], antes = aMin(P.comida?.cenaAntes || "20:00");
      if (comidas.includes("cena")) {
        const m = menus?.find(x => x.user_id === uid);
        const d = m?.resultado?.dias?.find((x: any) => x.fecha === fecha);
        const id = m?.estado?.cambios?.[fecha + "|cena"] || d?.cena;
        const comida = m?.estado?.comido?.[fecha]?.cena;
        if (av.cena && id) pend.push({ clave: "cena", hora: antes - 120, titulo: d?.sobra && !m?.estado?.cambios?.[fecha + "|cena"] ? "Hoy hay sobra" : "Hoy toca cocinar",
          cuerpo: `${NOMBRES[id] || "La cena de hoy"}. Para cenar antes de las ${hhmm(antes)}.`, url: "fitness.html" });
        if (av.cierreCocina && !comida) pend.push({ clave: "cierre", hora: antes - 15, titulo: "Cierre de cocina", cuerpo: `Último llamado para cenar antes de las ${hhmm(antes)}.`, url: "fitness.html" });
      }
      for (const h of (habitos || []).filter(h => h.user_id === uid && h.hora)) {
        const hs = (hechos || []).filter(x => x.habito_id === h.id).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
        const ultimo = hs[0]?.fecha || null;
        if (!toca(h.frecuencia, fecha, ultimo)) continue;
        const hoy = hs.filter(x => x.fecha === fecha).reduce((t, x) => t + (x.veces || 1), 0);
        if (hoy >= vecesMeta(h.frecuencia)) continue;
        pend.push({ clave: "habito:" + h.id, hora: aMin(h.hora), titulo: h.nombre, cuerpo: "Toca ahora. Márcalo en recordatorios cuando esté listo.", url: "recordatorios.html" });
      }
      let cupo = av.max - yaHoy.length;
      for (const a of pend.sort((x, y) => x.hora - y.hora)) {
        if (cupo <= 0) break;
        if (min < a.hora || min >= a.hora + VENTANA || yaHoy.some(e => e.clave === a.clave)) continue;
        const { error } = await db.from("avisos_enviados").insert({ user_id: uid, fecha, clave: a.clave });
        if (error) { log.push(`no registré ${a.clave}: ${error.message}`); continue; }
        cupo--;
        for (const s of subs.filter(s => s.user_id === uid)) {
          try {
            await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ titulo: a.titulo, cuerpo: a.cuerpo, url: a.url, clave: a.clave }), { TTL: 1800 });
            if (s.fallos) await db.from("push_suscripciones").update({ fallos: 0 }).eq("id", s.id);
          } catch (e: any) {
            if (e.statusCode === 404 || e.statusCode === 410 || (s.fallos || 0) >= 9) await db.from("push_suscripciones").delete().eq("id", s.id);
            else await db.from("push_suscripciones").update({ fallos: (s.fallos || 0) + 1 }).eq("id", s.id);
            log.push(`falló envío ${a.clave}: ${e.statusCode || e.message}`);
          }
        }
        log.push(`enviado ${a.clave}`);
      }
    }
    return Response.json({ ok: true, fecha, hora: hhmm(min), log });
  } catch (e) {
    log.push("error: " + (e as Error).message);
    console.error(log.join("\n"));
    return Response.json({ ok: false, log });
  }
});
