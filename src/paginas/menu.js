import { arrancar, guardarPerfil, $, num, fmt, esc, mayus, aviso, intentar, hoyISO, lunesDe, sumarDias, aFecha, fechaCorta, DIAS_CORTO, DIAS_LARGO } from '../comun.js';
import { db } from '../almacen.js';
import { semana, guardarEstado, listaActual } from '../semana.js';

const { usuario: U, perfil: P } = await arrancar();
const hoy = hoyISO(), lunes = lunesDe(hoy);
let sem = await semana(P);
let dia = Math.max(0, sem.dias.findIndex(d => d.fecha === hoy));
let cambiando = null, corrigiendo = null;
$('sub').textContent = `${num(P.metas.kcal)} kcal y ${P.metas.prot} g de proteína al día${P.comida.adultos + P.comida.ninos > 1 ? `, para ${P.comida.adultos + P.comida.ninos} personas` : ''}`;

function cant(n, g) {
  if (n === 'huevo') return Math.ceil(g / 55) + ' unidades';
  if (/^leche (descremada|sin lactosa)|bebida de soya/.test(n)) return (g / 1000).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + ' L';
  if (g >= 1000) return (g / 1000).toLocaleString('es-CL', { maximumFractionDigits: 1 }) + ' kg';
  return Math.max(10, Math.round(g / 10) * 10) + ' g';
}
const recalcular = () => Object.assign(sem, listaActual(sem, P));

function pintarPresupuesto() {
  const r = sem.resultado, B = sem.fila.presupuesto, costo = sem.costo;
  const pct = Math.min(100, costo / B * 100), pasado = costo > B, resto = B - costo;
  const dec = sem.fila.decision;
  const origen = sem.precios.odepaSemana ? `Precios ODEPA de la semana del ${fechaCorta(sem.precios.odepaSemana)} y los que corregiste.` : 'Precios estimados de diciembre 2026 mientras llegan los de ODEPA.';
  $('presupuesto').innerHTML = `
    <div class="fila"><span>Comida de la semana</span><b>${fmt(costo)} <span style="font-size:13px;color:var(--apagado)">de ${fmt(B)}</span></b></div>
    <div class="barra"><i class="${pasado ? 'pasado' : ''}" style="width:${pct}%"></i></div>
    <p>${pasado ? 'Este menú se pasa por ' + fmt(-resto) + (dec?.tipo === 'pasarse' ? ', como elegiste.' : '.') : 'Te quedan ' + fmt(resto) + '. El menú más barato que cumple tu meta cuesta ' + fmt(r.costoMinimo) + '; lo que sobra se usa en platos que te gustan más.'}</p>
    ${(r.avisos || []).map(a => `<p class="aviso">${esc(a)}</p>`).join('')}
    ${dec?.tipo === 'bajar_proteina' ? `<p class="aviso">Esta semana la proteína baja a unos ${dec.protDia} g al día, como elegiste. La meta no cambia.</p>` : ''}
    <p style="font-size:12px;color:var(--apagado);margin-top:8px">${origen}</p>`;
  $('alerta').innerHTML = r.modo === 'sin_recetas' ? `<section class="alerta"><h3>No alcanzan las recetas</h3><p>${esc(r.avisos[0] || '')}</p></section>`
    : r.modo !== 'sin_alcance' || (dec && dec.tipo !== 'minimo') ? '' : `
    <section class="alerta">
      <h3>Con ${fmt(B)} no alcanza para tu meta esta semana</h3>
      <p>El menú más barato con ${P.metas.prot} g de proteína al día cuesta ${fmt(r.costoMinimo)}. Elige cómo seguir; puedes cambiarlo cuando quieras.</p>
      ${(r.salidas || []).map((s, k) => `<button class="salida" data-salida="${k}" ${s.tipo === 'minimo' ? 'disabled' : ''}>${esc(s.texto)}<small>${{ subir: 'Se ajusta tu presupuesto de comida', bajar_proteina: 'Solo esta semana. La meta no cambia', minimo: 'Te lo mostramos para que decidas', pasarse: 'Finanzas lo verá como gasto de comida mayor' }[s.tipo]}</small></button>`).join('')}
    </section>`;
}
function pintarDias() {
  $('dias').innerHTML = sem.dias.map((s, k) => {
    const f = aFecha(s.fecha);
    return `<button class="dia ${s.cocina && !s.sobra || s.cambiada ? 'cocina' : ''} ${s.fecha === hoy ? 'hoy' : ''}" aria-selected="${k === dia}" data-dia="${k}"><small>${s.fecha === hoy ? 'hoy' : DIAS_CORTO[f.getDay()]}</small><b>${f.getDate()}</b><i></i></button>`;
  }).join('');
}
const POOL = { desayuno: 'desayuno', once: 'desayuno', almuerzo: 'cena', cena: 'cena', colacion: 'colacion' };
const platoDe = (s, clave) => s.platos.find(p => p.clave === clave);
function opciones(clave, s) {
  const mes = aFecha(s.fecha).getMonth() + 1;
  const noMas = new Set(sem.prefs?.noMas || []);
  const pl = platoDe(s, clave), actual = sem.receta(pl.id);
  const base = sem.porcion(actual, pl.tipo).costo;
  return sem.recetas.filter(r => r.comida === POOL[pl.tipo] && r.meses.includes(mes) && r.id !== actual.id && !noMas.has(r.id))
    .map(r => ({ r, p: sem.porcion(r, pl.tipo) })).sort((a, b) => a.p.costo - b.p.costo).slice(0, 12)
    .map(({ r, p }) => `<button data-elegir="${r.id}"><span>${esc(r.nombre)}</span><small>${p.costo - base >= 0 ? '+' : '-'}${fmt(Math.abs(p.costo - base))}</small></button>`).join('');
}
function tarjeta(pl, s, k) {
  const { clave, tipo, id } = pl;
  const r = sem.receta(id), p = sem.porcion(r, tipo);
  const sobra = pl.sobra;
  const ayer = k > 0 ? DIAS_LARGO[aFecha(sem.dias[k - 1].fecha).getDay()] : '';
  const sp = sem.dias[k + 1] && platoDe(sem.dias[k + 1], clave);
  const etiqueta = sobra ? `<span class="etiqueta">Lo que cocinaste el ${ayer}. Solo calentar</span>`
    : (sp && sp.sobra && sp.id === id ? `<span class="etiqueta">Cocina doble: alcanza para mañana</span>` : '');
  const adaptada = r.adaptada ? `<span class="etiqueta" style="color:var(--apagado)">Adaptada a lo que no comes</span>` : '';
  return `<article class="comida">
    <div class="tipo"><span>${tipo === 'cena' ? 'Cena, antes de las ' + P.comida.cenaAntes.replace(/^0/, '').replace(':00', '') : pl.nombre}</span><span>${sobra ? '5 min' : r.minutos + ' min'}</span></div>
    <h2>${esc(r.nombre)}</h2>${etiqueta}${adaptada}
    <div class="datos"><span><b>${num(p.kcal)}</b> kcal</span><span><b>${p.prot} g</b> proteína</span><span><b>${fmt(p.costo)}</b> la porción</span></div>
    <div class="acciones"><a href="recetario.html#${id}">Ver receta</a><button data-cambiar="${clave}">${cambiando === clave ? 'Cerrar' : 'Cambiar'}</button></div>
    ${cambiando === clave ? `<div class="opciones">${opciones(clave, s)}</div>` : ''}
  </article>`;
}
function pintarDia() {
  const s = sem.dias[dia]; if (!s) return;
  const xs = s.platos.map(p => sem.porcion(sem.receta(p.id), p.tipo));
  const kcal = xs.reduce((t, x) => t + x.kcal, 0), prot = xs.reduce((t, x) => t + x.prot, 0), costo = xs.reduce((t, x) => t + x.costo, 0);
  $('totales').innerHTML = `
    <div><small>Calorías</small><p>${num(kcal)} <span>/ ${num(P.metas.kcal)}</span></p></div>
    <div><small>Proteína</small><p>${prot} <span>/ ${P.metas.prot} g</span></p></div>
    <div><small>Costo del día</small><p>${fmt(costo)}</p></div>`;
  $('comidas').innerHTML = s.platos.map(p => tarjeta(p, s, dia)).join('') || '<p class="nota">No planificas comidas este día.</p>';
}
function pintarLista() {
  const L = sem.lista, sum = a => a.reduce((t, x) => t + precioDe(x), 0);
  const C = sem.estado.compras;
  const grupos = { 'En la feria': L.filter(x => x.canal === 'feria'), 'En el súper': L.filter(x => x.canal !== 'feria') };
  const f = sum(grupos['En la feria']), s = sum(grupos['En el súper']);
  const marcadosSinAnotar = L.filter(x => C[x.nombre]?.ok && !C[x.nombre]?.anotado);
  const tienda = P.comida.supermercados?.length ? ` (${P.comida.supermercados.join(', ')})` : '';
  $('vista-lista').innerHTML = `
    <div class="resumen-compra">
      <div><small>Total de la lista</small><p>${fmt(f + s)}</p></div>
      ${f ? `<div><small>De eso, en la feria</small><p>${fmt(f)}</p><p class="ahorro-feria">Unos ${fmt(f * 0.25)} menos que en el súper</p></div>` : ''}
    </div>
    ${Object.entries(grupos).filter(([, it]) => it.length).map(([g, items]) => `
      <div class="grupo"><h3><span>${g}${g === 'En el súper' ? esc(tienda) : ''}</span><span>${fmt(sum(items))}</span></h3>
        ${items.map(x => {
          const c = C[x.nombre] || {}, ok = !!c.ok;
          return `<div class="item ${ok ? 'ok' : ''}" data-item="${esc(x.nombre)}" role="checkbox" aria-checked="${ok}" tabindex="0"><span class="caja"></span><span><span class="nom">${esc(mayus(x.nombre))}</span> <span class="cant">${cant(x.nombre, x.comprar)}</span>${x.enCasa ? `<span class="fecha">${cant(x.nombre, x.enCasa)} ya en casa</span>` : ''}${c.precio ? '<span class="fecha">lo pagaste</span>' : ''}</span><span class="precio"><button data-corregir="${esc(x.nombre)}" aria-label="Corregir precio de ${esc(x.nombre)}">${fmt(precioDe(x))}</button></span></div>
            ${corrigiendo === x.nombre ? `<div class="corregir">Lo pagué a $<input id="precioReal" inputmode="numeric" value="${precioDe(x)}"><button data-guardarprecio="${esc(x.nombre)}">Guardar</button></div>` : ''}`;
        }).join('')}
      </div>`).join('')}
    ${marcadosSinAnotar.length ? `<button class="boton-lista lleno" id="anotarCompra">Anotar ${fmt(marcadosSinAnotar.reduce((t, x) => t + precioDe(x), 0))} en finanzas</button>` : ''}
    <p class="nota">Cantidades justas para el menú; en el súper compras el envase que corresponda. Condimentos aparte (${fmt(sem.condimentos)}). Toca un precio para corregirlo con lo que pagaste: se usa para tus próximos menús.</p>`;
}
const precioDe = x => sem.estado.compras[x.nombre]?.precio ?? x.precio;
function todo() { recalcular(); pintarPresupuesto(); pintarDias(); pintarDia(); pintarLista(); }

async function guardar() { await intentar(() => guardarEstado(sem)); }

document.addEventListener('click', async e => {
  const t = e.target.closest('[data-p]');
  if (t) {
    document.querySelectorAll('.pestana').forEach(x => x.setAttribute('aria-selected', String(x === t)));
    $('vista-menu').classList.toggle('oculto', t.dataset.p !== 'menu');
    $('vista-lista').classList.toggle('oculto', t.dataset.p !== 'lista');
    history.replaceState(null, '', t.dataset.p === 'lista' ? '#lista' : location.pathname + location.search);
    return;
  }
  const d = e.target.closest('[data-dia]');
  if (d) { dia = +d.dataset.dia; cambiando = null; pintarDias(); pintarDia(); return; }
  const c = e.target.closest('[data-cambiar]');
  if (c) { cambiando = cambiando === c.dataset.cambiar ? null : c.dataset.cambiar; pintarDia(); return; }
  const el = e.target.closest('[data-elegir]');
  if (el) {
    const s = sem.dias[dia], id = el.dataset.elegir, clave = cambiando;
    const pl = platoDe(s, clave);
    sem.estado.cambios[s.fecha + '|' + clave] = id;
    // si era el día de cocinar y mañana tocaba la sobra, mañana también cambia
    const sig = sem.dias[dia + 1], sp = sig && platoDe(sig, clave);
    if (sp?.sobra && sp.id === pl.id) { sem.estado.cambios[sig.fecha + '|' + clave] = id; Object.assign(sp, { id, sobra: false, cambiada: true }); sig[clave] = id; }
    Object.assign(pl, { id, sobra: false, cambiada: true });
    s[clave] = id; s.cambiada = true; if (clave === 'cena') s.sobra = false;
    cambiando = null; todo(); await guardar(); return;
  }
  const sal = e.target.closest('[data-salida]');
  if (sal) {
    const s = sem.resultado.salidas[+sal.dataset.salida];
    sal.textContent = 'Rehaciendo…';
    if (s.tipo === 'subir') { P.comida.presupuesto = s.monto; await intentar(() => guardarPerfil(U, P)); }
    sem = await intentar(() => semana(P, { forzar: true, decision: s }));
    todo(); return;
  }
  if (e.target.closest('#rehacer')) {
    e.target.textContent = 'Rehaciendo…';
    const estado = sem.estado;
    sem = await intentar(() => semana(P, { forzar: true }));
    sem.estado.cambios = {}; sem.estado.comido = estado.comido; sem.estado.compras = estado.compras;
    await guardar(); sem = await semana(P); todo();
    e.target.textContent = 'Rehacer el menú de esta semana'; aviso('Menú rehecho'); return;
  }
  const cor = e.target.closest('[data-corregir]');
  if (cor) { e.stopPropagation(); corrigiendo = corrigiendo === cor.dataset.corregir ? null : cor.dataset.corregir; pintarLista(); $('precioReal')?.focus(); return; }
  const gp = e.target.closest('[data-guardarprecio]');
  if (gp) {
    const n = gp.dataset.guardarprecio, x = sem.lista.find(y => y.nombre === n);
    const v = parseInt($('precioReal').value.replace(/\D/g, ''), 10);
    if (!v) return;
    (sem.estado.compras[n] ??= {}).precio = v;
    const clpKg = Math.round(v / (x.comprar / 1000));
    const odepa = sem.precios.origen[n]?.tipo === 'odepa' ? sem.precios.manual[n] : null;
    corrigiendo = null;
    await intentar(() => db.insertar('precios_usuario', { ingrediente: n, clp_kg: clpKg, fecha: hoy, odepa_al_corregir: odepa, origen: 'compra' }), 'Precio guardado para tus próximos menús');
    await guardar(); pintarLista(); pintarPresupuesto(); return;
  }
  if (e.target.closest('#anotarCompra')) {
    const xs = sem.lista.filter(x => sem.estado.compras[x.nombre]?.ok && !sem.estado.compras[x.nombre]?.anotado);
    const monto = xs.reduce((t, x) => t + precioDe(x), 0);
    await intentar(() => db.insertar('movimientos', { fecha: hoy, tipo: 'gasto', monto, categoria: 'comida', nota: `Compra de la lista (${xs.length} productos)`, origen: 'lista' }), `Anotado ${fmt(monto)} en comida`);
    xs.forEach(x => sem.estado.compras[x.nombre].anotado = true);
    await guardar(); pintarLista(); return;
  }
  const it = e.target.closest('[data-item]');
  if (it) {
    const n = it.dataset.item, c = (sem.estado.compras[n] ??= {});
    c.ok = !c.ok; pintarLista(); await guardar();
  }
});
document.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && e.target.matches('[data-item]')) { e.preventDefault(); e.target.click(); } });

sem.prefs = { noMas: (await db.listar('preferencias', { eq: { tipo: 'no_mas' } })).map(x => x.receta_id) };
todo();
if (location.hash === '#lista') document.querySelector('[data-p="lista"]').click();
