// precios-odepa: trae los precios al consumidor de ODEPA (datos abiertos, CKAN de datos.odepa.gob.cl) de la última
// semana publicada y los guarda en precios_fuente por ingrediente del recetario. Corre con pg_cron viernes y martes.
// Si ODEPA falla o cambia el formato, no borra nada: la app sigue con los últimos precios y, si no hay, con los estimados.
import { createClient } from "npm:@supabase/supabase-js@2";

const CKAN = "https://datos.odepa.gob.cl/api/3/action";
const DATASET = "precios-consumidor";
const REGIONES: Record<string, string> = { "13": "Metropolitana" };

// ingrediente del recetario → [producto ODEPA (empieza con), unidad ODEPA (empieza con), kilos que trae esa unidad]
const MAPA: Record<string, [string, string, number][]> = {
  "avena": [],
  "leche descremada": [["Leche Fluida Descremada", "$/Caja de 1 Litro", 1.03]],
  "leche en polvo descremada": [["Leche en Polvo Descremada", "$/bolsa 800 grs", 0.8]],
  "yogur natural": [["Yoghurt", "$/bolsa 1 kilo", 1]],
  "huevo": [["Huevo blanco grande (primera)", "$/bandeja 30 unidades", 1.65], ["Huevo color grande (primera)", "$/bandeja 30 unidades", 1.65], ["Huevo blanco grande (primera)", "$/bandeja 12 unidades", 0.66]],
  "plátano": [["Plátano|Sin especificar|Primera", "$/kilo", 1]],
  "manzana": [["Manzana|Fuji royal|Primera", "$/kilo", 1], ["Manzana|Granny Smith|Primera", "$/kilo", 1]],
  "frutilla": [["Frutilla|Sin especificar|Primera", "$/kilo", 1]],
  "pechuga de pollo": [["Pollo Pechuga", "$/kilo", 1]],
  "trutro entero": [["Pollo Trutro Entero", "$/kilo", 1]],
  "posta": [["Posta Rosada", "$/kilo", 1], ["Posta Negra", "$/kilo", 1]],
  "pulpa de cerdo": [["Cerdo Pulpa s/hueso", "$/kilo", 1]],
  "queso mantecoso": [["Queso Mantecoso", "$/envase 1 kilo", 1]],
  "arroz": [["Arroz grano largo delgado grado 2", "$/kilo", 1], ["Arroz grano ancho grado 2", "$/kilo", 1]],
  "tallarines": [["Spaghetti N°5", "$/envase 400 gramos", 0.4]],
  "lentejas": [["Lentejas 6 mm", "$/kilo", 1], ["Lentejas 6mm", "$/kilo (en envase de 1 kilo)", 1]],
  "porotos": [["Poroto Hallado", "$/kilo", 1], ["Poroto Tórtola", "$/kilo", 1], ["Poroto Hallado", "$/kilo (en envase de 1 kilo)", 1]],
  "garbanzos": [["Garbanzos sin piel", "$/kilo", 1], ["Garbanzos sin piel", "$/kilo (en envase de 1 kilo)", 1]],
  "porotos granados": [["Poroto granado|Sin especificar|Primera", "$/kilo", 1]],
  "marraqueta": [["Marraqueta", "$/kilo", 1]],
  "harina": [["Harina sin polvos de hornear", "$/kilo", 1]],
  "papa": [["Papa|Asterix|Primera", "$/kilo", 1]],
  "zapallo": [["Zapallo|Camote|1a", "$/kilo", 1], ["Zapallo|Paine|1a", "$/kilo", 1]],
  "choclo": [["Choclo|Choclero|Primera", "$/unidad", 0.25]],
  "cebolla": [["Cebolla|Sin especificar|1a (guarda)", "$/kilo", 1], ["Cebolla|Sin especificar|1a nueva", "$/kilo", 1]],
  "tomate": [["Tomate|Larga vida|Primera", "$/kilo", 1]],
  "zanahoria": [["Zanahoria|Sin especificar|Primera", "$/kilo", 1]],
  "zapallo italiano": [["Zapallo italiano|Sin especificar|Primera", "$/unidad", 0.3]],
  "pimentón": [["Pimiento|Zafiro rojo|Primera", "$/unidad", 0.2], ["Pimiento|Cuatro cascos verde|Primera", "$/unidad", 0.2]],
  "ajo": [["Ajo|Chino|Primera", "$/unidad", 0.05]],
  "lechuga": [["Lechuga|Escarola|Primera", "$/unidad", 0.4], ["Lechuga|Conconina", "$/unidad", 0.4]],
  "espinaca": [["Espinaca|Sin especificar|Primera", "$/kilo", 1]],
  "porotos verdes": [["Poroto verde|Sin especificar|Primera", "$/kilo", 1], ["Poroto verde|Magnum|Primera", "$/kilo", 1]],
  "arvejas": [["Arveja Verde|Sin especificar|Primera", "$/kilo", 1]],
  "brócoli": [["Brócoli|Sin especificar|Primera", "$/unidad", 0.5]],
  "repollo": [["Repollo|Crespo record|Primera", "$/unidad", 1.5]],
  "pepino": [["Pepino ensalada|Sin especificar|Primera", "$/unidad", 0.35]],
  "palta": [["Palta|Hass|Primera", "$/kilo", 1]],
  "limón": [["Limón|Sin especificar|1a amarillo", "$/kilo", 1]],
  "aceite": [["Aceite vegetal", "$/botella 900 ml", 0.83], ["Aceite maravilla", "$/botella 900 ml", 0.83]],
  "aceite de oliva": [["Aceite de oliva", "$/litro", 0.92]],
  "miel": [["Miel", "$/envase 1 kilo", 1]]
};
const FUENTE: Record<string, string> = { "Supermercado": "odepa_super", "Feria libre": "odepa_feria" };
const num = (s: string) => Number(String(s ?? "").replace(/\./g, "").replace(",", "."));

async function ckan(accion: string, params: Record<string, string>) {
  const r = await fetch(`${CKAN}/${accion}?` + new URLSearchParams(params), { headers: { "User-Agent": "app-personal-precios" } });
  if (!r.ok) throw new Error(`ODEPA ${accion} respondió ${r.status}`);
  const j = await r.json();
  if (!j.success) throw new Error(`ODEPA ${accion} sin éxito`);
  return j.result;
}

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: token } = await db.rpc("secreto", { nombre: "cron_token" });
  if (!token || req.headers.get("x-cron") !== token) return new Response("no autorizado", { status: 401 });
  const log: string[] = [];
  try {
    const paquete = await ckan("package_show", { id: DATASET });
    const recursos = (paquete.resources || []).filter((r: any) => r.datastore_active !== false && /precio_consumidor_\d{4}\.csv/.test(r.url || ""));
    const anio = (r: any) => Number((String(r.url).match(/precio_consumidor_(\d{4})\.csv/) || [])[1] || 0);
    recursos.sort((a: any, b: any) => anio(b) - anio(a));
    const recurso = recursos[0];
    if (!recurso) throw new Error("No encontré el archivo del año");
    const ultimo = (await ckan("datastore_search", { resource_id: recurso.id, limit: "1", sort: "_id desc" })).records[0];
    const semana = ultimo["Fecha inicio"], nSemana = ultimo["Semana"];
    log.push(`recurso ${recurso.name}, semana ${nSemana} (${semana})`);
    const { data: ya } = await db.from("precios_fuente").select("id").eq("semana", semana).limit(1);
    if (ya?.length && !new URL(req.url).searchParams.has("forzar")) return Response.json({ ok: true, nada: "semana ya importada", log });
    const filas: any[] = [];
    for (const [idRegion, region] of Object.entries(REGIONES)) {
      const res = await ckan("datastore_search", { resource_id: recurso.id, limit: "5000", filters: JSON.stringify({ "ID region": idRegion, "Semana": nSemana }) });
      const recs = res.records.filter((r: any) => r["Fecha inicio"] === semana);
      log.push(`${region}: ${recs.length} registros`);
      for (const [ing, opciones] of Object.entries(MAPA)) {
        for (const [tipo, fuente] of Object.entries(FUENTE)) {
          for (const [prod, unidad, kg] of opciones) {
            const xs = recs.filter((r: any) => r["Tipo de punto monitoreo"] === tipo && String(r.Producto).startsWith(prod) && String(r.Unidad).startsWith(unidad));
            if (!xs.length) continue;
            const prom = xs.reduce((t: number, r: any) => t + num(r["Precio promedio"]), 0) / xs.length;
            const min = Math.min(...xs.map((r: any) => num(r["Precio minimo"]))), max = Math.max(...xs.map((r: any) => num(r["Precio maximo"])));
            if (!(prom > 0)) continue;
            filas.push({ ingrediente: ing, fuente, region, semana, clp_kg: Math.round(prom / kg), clp_min: Math.round(min / kg), clp_max: Math.round(max / kg), producto: `${xs[0].Producto} ${xs[0].Unidad}` });
            break;
          }
        }
      }
    }
    // control de cordura contra el precio anterior del mismo ingrediente: un salto de más de 2,5 veces suele ser un cambio de unidad
    const { data: previos } = await db.from("precios_fuente").select("ingrediente,fuente,region,clp_kg,semana").lt("semana", semana).order("semana", { ascending: false }).limit(2000);
    const buenas = filas.filter(f => {
      const p = previos?.find((x: any) => x.ingrediente === f.ingrediente && x.fuente === f.fuente && x.region === f.region);
      const ok = !p || (f.clp_kg < p.clp_kg * 2.5 && f.clp_kg > p.clp_kg / 2.5);
      if (!ok) log.push(`descartado ${f.ingrediente} ${f.fuente}: ${f.clp_kg} vs ${p.clp_kg}`);
      return ok;
    });
    if (buenas.length) {
      const { error } = await db.from("precios_fuente").upsert(buenas, { onConflict: "ingrediente,fuente,region,semana" });
      if (error) throw error;
    }
    log.push(`guardados ${buenas.length} precios`);
    return Response.json({ ok: true, semana, guardados: buenas.length, log });
  } catch (e) {
    log.push("error: " + (e as Error).message);
    console.error(log.join("\n"));
    return Response.json({ ok: false, log }, { status: 200 });
  }
});
