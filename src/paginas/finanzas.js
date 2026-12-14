import { arrancar, guardarPerfil, $, fmt, esc, aviso, intentar, hoyISO, lunesDe, sumarDias, diasEntre, rangoSemana, fechaLarga, DIAS_LARGO, diaSemana, MESES, aFecha } from '../comun.js';
import { db } from '../almacen.js';
import { finanzasSemana } from '../resumen.js';

const { usuario: U, perfil: P } = await arrancar();
const hoy = hoyISO(), lunes = lunesDe(hoy), HOY = diasEntre(lunes, hoy);
$('sub').textContent = `${rangoSemana(lunes).replace(/^l/, 'L')}. La meta es llegar al domingo con cada peso con su destino.`;
let F, pasada = [], metas = [], modo = 'gasto', catSel = 'comida';

async function cargar() {
  F = await finanzasSemana(P, lunes);
  const prev = await db.listar('movimientos', { gte: { fecha: sumarDias(lunes, -7) }, lte: { fecha: sumarDias(lunes, -1) }, eq: { tipo: 'gasto' } });
  let s = 0; pasada = Array.from({ length: 7 }, (_, d) => (s += prev.filter(m => m.fecha === sumarDias(lunes, d - 7)).reduce((t, m) => t + m.monto, 0)));
  if (!prev.length) pasada = null;
}
const partes = () => F.partes;
const catDe = m => partes().some(p => p.id === m.categoria) ? m.categoria : 'otros';

function pintarPrincipal() {
  const q = F.queda, dr = 7 - HOY;
  $('queda').textContent = fmt(q);
  $('quedaTxt').innerHTML = q >= 0
    ? `Te quedan para gastar hasta el domingo, de <b>${fmt(F.disponible)}</b> de la semana. Son unos <b>${fmt(Math.floor(q / dr / 100) * 100)}</b> por día contando hoy.`
    : `Te pasaste por <b>${fmt(-q)}</b>. Puedes tomarlo del colchón o ajustar la próxima semana.`;
  $('entro').textContent = fmt(F.ingresos); $('gastado').textContent = fmt(F.gastado); $('separado').textContent = fmt(F.separado);
}
function pintarRitmo() {
  const W = 342, H = 170, L = 40, R = 12, T = 12, B = 24;
  const acum = []; let s = 0;
  for (let d = 0; d <= HOY; d++) { s += F.gastos.filter(m => m.fecha === sumarDias(lunes, d)).reduce((t, m) => t + m.monto, 0); acum.push(s); }
  const tope = Math.max(F.disponible, ...(pasada || [0]), ...acum, 1000) * 1.05;
  const x = i => L + (W - L - R) * (i + 1) / 7, y = v => T + (H - T - B) * (1 - v / tope);
  const paso = [5000, 10000, 20000, 50000, 100000, 200000, 500000].find(p => tope / p <= 4) || 1000000;
  let g = '';
  for (let v = 0; v <= tope; v += paso) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#34322d"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#7c786f">${v / 1000}${v ? ' mil' : ''}</text>`;
  g += `<line x1="${L}" x2="${W - R}" y1="${y(F.disponible)}" y2="${y(F.disponible)}" stroke="#9aae95" stroke-opacity=".45" stroke-dasharray="1 3"/>`;
  g += `<text x="${W - R}" y="${y(F.disponible) - 6}" text-anchor="end" font-size="11" fill="#9aae95">tope ${fmt(F.disponible)}</text>`;
  if (pasada) g += `<polyline fill="none" stroke="#7c786f" stroke-width="1.2" stroke-dasharray="4 4" points="${L},${y(0)} ${pasada.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/>`;
  g += `<polyline fill="none" stroke="#9aae95" stroke-width="2" points="${L},${y(0)} ${acum.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/>`;
  g += `<rect x="${x(HOY) - 3.5}" y="${y(acum[HOY]) - 3.5}" width="7" height="7" fill="#9aae95"/>`;
  g += ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="${i === HOY ? '#e8e4dc' : '#7c786f'}">${d}</text>`).join('');
  $('ritmo').innerHTML = g;
  if (!pasada) { $('fraseRitmo').textContent = 'La próxima semana vas a poder comparar con esta.'; return; }
  const dif = pasada[HOY] - acum[HOY];
  $('fraseRitmo').innerHTML = dif >= 0 ? `Vas <b>${fmt(dif)} menos</b> que la semana pasada a esta altura.` : `Vas ${fmt(-dif)} más que la semana pasada a esta altura. Todavía quedan ${7 - HOY} días para emparejar.`;
}
function pintarSobres() {
  $('sobres').innerHTML = partes().map(p => {
    const g = F.gastos.filter(m => catDe(m) === p.id).reduce((t, m) => t + m.monto, 0);
    const q = p.plan - g, pct = p.plan ? Math.min(g / p.plan, 1) * 100 : (g ? 100 : 0);
    return `<div class="sobre ${q < 0 ? 'pasado' : ''}">
      <div class="arriba"><span>${esc(p.n)}</span><span>${q >= 0 ? fmt(q) : 'Pasado por ' + fmt(-q)}</span></div>
      <div class="pista"><i class="anima" style="width:${pct}%"></i></div>
      <div class="abajo"><span>${fmt(g)} gastado de ${fmt(p.plan)}</span><span>${q >= 0 ? 'quedan' : ''}</span></div></div>`;
  }).join('');
}

// ---------------------------------------------------------------- metas de ahorro
async function cargarMetas() {
  metas = await db.listar('metas_ahorro', { orden: 'creado' });
  const principal = metas.find(m => m.principal) || metas[0];
  // el ahorro de la semana se suma a la meta principal una vez por semana
  if (principal && F.ahorro > 0 && P.finanzas.ultimoAporte !== lunes) {
    principal.ahorrado += F.ahorro + F.separadoExtra;
    P.finanzas.ultimoAporte = lunes;
    await intentar(() => db.actualizar('metas_ahorro', { id: principal.id }, { ahorrado: principal.ahorrado }));
    await guardarPerfil(U, P).catch(() => { });
    aviso(`Se sumaron ${fmt(F.ahorro + F.separadoExtra)} de esta semana a "${principal.nombre}"`);
  }
}
function pintarAhorro() {
  const principal = metas.find(m => m.principal) || metas[0];
  const aporte = F.ahorro;
  if (!principal) {
    $('ahorro').innerHTML = `<p class="nota">${aporte ? `Separas ${fmt(aporte)} a la semana. ` : ''}Crea una meta para ver cuánto te falta y cuándo llegas.</p>`;
  } else {
    const pct = Math.min(100, Math.round(principal.ahorrado / principal.objetivo * 100));
    const falta = Math.max(0, principal.objetivo - principal.ahorrado);
    const semanas = aporte ? Math.ceil(falta / aporte) : null;
    const llega = semanas != null ? aFecha(sumarDias(lunes, semanas * 7)) : null;
    const celdas = aporte ? Math.min(52, Math.max(1, Math.ceil(principal.objetivo / aporte))) : 30;
    const llenas = Math.floor(principal.ahorrado / principal.objetivo * celdas);
    $('ahorro').innerHTML = `<div class="ahorro">
      <div class="fila"><div class="pct">${pct}<small>%</small></div><p><b>${fmt(principal.ahorrado)}</b> de ${fmt(principal.objetivo)}<br>${esc(principal.nombre)}</p></div>
      <div class="escalera" style="grid-template-columns:repeat(${Math.min(celdas, 30)},1fr)" aria-hidden="true">${Array.from({ length: Math.min(celdas, 30) }, (_, i) => `<i class="${i < Math.round(llenas * Math.min(celdas, 30) / celdas) ? 'lleno' : ''}"></i>`).join('')}</div>
      <p class="nota">${falta === 0 ? '¡Llegaste a la meta!' : aporte ? `Cada cuadro es una semana de ${fmt(aporte)}, que se separa apenas llega la plata. A este ritmo llegas en ${MESES[llega.getMonth()]} de ${llega.getFullYear()}.` : 'Elige un porcentaje de ahorro en ajustes para ver cuándo llegas.'}</p>
    </div>`;
  }
  const otras = metas.filter(m => m !== principal);
  $('ahorro').innerHTML += otras.map(m => `<div class="meta-otra"><span>${esc(m.nombre)}<small style="display:block;font-size:12px;color:var(--apagado);margin-top:3px">${fmt(m.ahorrado)} de ${fmt(m.objetivo)}</small></span><span><button data-principal="${m.id}">Hacer principal</button> <button data-borrarmeta="${m.id}">Quitar</button></span></div>`).join('');
  $('colchon').innerHTML = `<span>Colchón para imprevistos</span><span>${fmt(F.colchon)} esta semana</span>`;
}

function pintarMovs() {
  const xs = [...F.movs].sort((a, b) => a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : (a.creado < b.creado ? 1 : -1));
  let html = '', diaAct = null;
  if (F.ingresos) html += `<p class="dia-mov">Lunes</p><div class="mov"><span>Plata de la semana<small>Automático, según tu configuración</small></span><span class="monto entra">+${fmt(P.finanzas.presupuesto || 0)}</span></div>`;
  for (const m of xs) {
    if (m.fecha !== diaAct) { diaAct = m.fecha; html += `<p class="dia-mov">${m.fecha === hoy ? 'Hoy' : fechaLarga(m.fecha)}</p>`; }
    const cat = m.tipo === 'ingreso' ? 'Ingreso' : partes().find(p => p.id === catDe(m))?.n || 'Otros';
    const origen = m.origen === 'lista' ? ', desde la lista de compras' : m.origen === 'atajo' ? ', con Siri' : '';
    html += `<div class="mov"><span>${esc(m.nota || (m.tipo === 'ingreso' ? 'Plata extra' : 'Gasto'))}<small>${esc(cat)}${origen}</small></span><span class="monto ${m.tipo === 'ingreso' ? 'entra' : ''}">${m.tipo === 'ingreso' ? '+' : ''}${fmt(m.monto)}<button class="borrar" data-borrarmov="${m.id}" aria-label="Borrar movimiento">Borrar</button></span></div>`;
  }
  $('movs').innerHTML = html || '<p class="nota">Todavía no hay movimientos esta semana.</p>';
  $('nMov').textContent = `${F.movs.length} esta semana`;
}
const pintarCats = () => { $('cats').innerHTML = partes().map(p => `<button class="chip" data-cat="${p.id}" aria-pressed="${p.id === catSel}">${esc(p.n)}</button>`).join(''); };
function todo() { pintarPrincipal(); pintarRitmo(); pintarSobres(); pintarAhorro(); pintarMovs(); pintarCats(); }
const monto = el => parseInt($(el).value.replace(/\D/g, ''), 10) || 0;

document.addEventListener('click', async e => {
  const ab = e.target.closest('[data-abrir]');
  if (ab) {
    modo = ab.dataset.abrir;
    $('form').classList.remove('oculto');
    $('fTitulo').textContent = modo === 'gasto' ? 'Cuánto gastaste' : 'Cuánto llegó';
    $('fCats').classList.toggle('oculto', modo !== 'gasto');
    $('fNota').placeholder = modo === 'gasto' ? 'Pan de la esquina' : 'Pega del fin de semana';
    $('fAyuda').textContent = modo === 'gasto' ? 'Monto, parte y listo; la fecha es hoy.' : `La plata extra se suma a la semana.${P.finanzas.ahorroPct ? ` El ${P.finanzas.ahorroPct}% se separa al ahorro, como el resto.` : ''}`;
    $('fMonto').focus(); return;
  }
  const c = e.target.closest('[data-cat]');
  if (c) { catSel = c.dataset.cat; pintarCats(); return; }
  if (e.target.closest('#fCancelar')) { $('form').classList.add('oculto'); return; }
  if (e.target.closest('#fGuardar')) {
    const v = monto('fMonto'); if (!v) { $('fMonto').focus(); return; }
    await intentar(() => db.insertar('movimientos', { fecha: hoy, tipo: modo, monto: v, categoria: modo === 'gasto' ? catSel : 'ingreso', nota: $('fNota').value.trim() || null }), 'Anotado');
    $('fMonto').value = ''; $('fNota').value = ''; $('form').classList.add('oculto');
    await cargar(); todo(); return;
  }
  const bm = e.target.closest('[data-borrarmov]');
  if (bm) { await intentar(() => db.borrar('movimientos', { id: bm.dataset.borrarmov }), 'Borrado'); await cargar(); todo(); return; }
  if (e.target.closest('#nuevaMeta')) { $('formMeta').classList.toggle('oculto'); $('mNombre').focus(); return; }
  if (e.target.closest('#mCancelar')) { $('formMeta').classList.add('oculto'); return; }
  if (e.target.closest('#mGuardar')) {
    const n = $('mNombre').value.trim(), obj = monto('mObjetivo');
    if (!n || !obj) { aviso('Falta el nombre o el monto.'); return; }
    const f = await intentar(() => db.insertar('metas_ahorro', { nombre: n, objetivo: obj, ahorrado: monto('mYa'), principal: !metas.length }), 'Meta creada');
    metas.push(f); $('formMeta').classList.add('oculto'); ['mNombre', 'mObjetivo', 'mYa'].forEach(id => $(id).value = ''); pintarAhorro(); return;
  }
  const pr = e.target.closest('[data-principal]');
  if (pr) {
    for (const m of metas) if (m.principal || m.id === pr.dataset.principal) { m.principal = m.id === pr.dataset.principal; await intentar(() => db.actualizar('metas_ahorro', { id: m.id }, { principal: m.principal })); }
    pintarAhorro(); return;
  }
  const bq = e.target.closest('[data-borrarmeta]');
  if (bq) { await intentar(() => db.borrar('metas_ahorro', { id: bq.dataset.borrarmeta })); metas = metas.filter(m => m.id !== bq.dataset.borrarmeta); pintarAhorro(); }
});
$('fMonto').addEventListener('input', e => { const v = parseInt(e.target.value.replace(/\D/g, ''), 10); e.target.value = v ? '$' + v.toLocaleString('es-CL') : ''; });
['mObjetivo', 'mYa'].forEach(id => $(id).addEventListener('input', e => { const v = parseInt(e.target.value.replace(/\D/g, ''), 10); e.target.value = v ? '$' + v.toLocaleString('es-CL') : ''; }));

await cargar();
await cargarMetas().catch(console.error);
todo();
