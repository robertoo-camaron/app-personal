import { arrancar, guardarPerfil, $, num, fmt, coma, esc, aviso, intentar, hoyISO, horaAhora, lunesDe, sumarDias, fechaLarga, fechaCorta, rangoSemana, diaSemana, DIAS_CORTO, DIAS_LARGO, aMin, hhmm } from '../comun.js';
import { db } from '../almacen.js';
import { semana, guardarEstado, comidasPlanificadas } from '../semana.js';
import { comidasDelDia, analizarPeso } from './fitness-calc.js';

const { usuario: U, perfil: P } = await arrancar();
const hoy = hoyISO(), lunes = lunesDe(hoy);
const META = { kcal: P.metas.kcal, prot: P.metas.prot };
const PLAN = comidasPlanificadas(P);
const lista = xs => xs.length > 1 ? xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1] : xs[0] || '';
const comidasTxt = 'en ' + lista([...new Set(PLAN.map(c => c.tipo === 'colacion' ? (P.comida.colaciones > 1 ? P.comida.colaciones + ' colaciones' : 'una colación') : c.nombre.toLowerCase()))]);
$('sub').textContent = `${fechaLarga(hoy)}, ${horaAhora()}. Meta de ${num(META.kcal)} kcal y ${META.prot} g de proteína ${comidasTxt}.`;
$('protMeta').textContent = `de ${META.prot} g`;
$('rangoSem').textContent = rangoSemana(lunes);

let sem = await semana(P);
let comidas = comidasDelDia(sem, P, hoy);
$('nRecetas').textContent = sem.recetas.length + ' recetas';
const totalLista = (sem.resultado.lista || []).reduce((t, x) => t + x.precio, 0);
$('totalLista').textContent = fmt(totalLista);

// ---------------------------------------------------------------- medidor
function arco(cx, cy, r, a0, a1) {
  const p = a => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
const A0 = Math.PI * 0.75, A1 = Math.PI * 2.25;
$('arcoFondo').setAttribute('d', arco(75, 68, 58, A0, A1));

function pintarHoy() {
  const hechas = comidas.filter(c => c.hecha);
  const kcal = hechas.reduce((t, c) => t + c.kcal, 0), prot = hechas.reduce((t, c) => t + c.prot, 0);
  const frac = Math.min(kcal / META.kcal, 1);
  $('arcoValor').setAttribute('d', frac > 0 ? arco(75, 68, 58, A0, A0 + (A1 - A0) * Math.max(frac, 0.001)) : '');
  const quedan = META.kcal - kcal;
  $('kcalQuedan').textContent = quedan >= 0 ? num(quedan) : '+' + num(-quedan);
  $('kcalQuedan').nextElementSibling.textContent = quedan >= 0 ? 'te quedan' : 'sobre la meta';
  $('kcalComidas').textContent = `Llevas ${num(kcal)} de ${num(META.kcal)}`;
  const cuadros = Math.ceil(META.prot / 10);
  $('bloques').innerHTML = Array.from({ length: cuadros }, (_, i) => `<i style="--h:${Math.max(0, Math.min(1, (prot - i * 10) / 10)) * 100}%"></i>`).join('');
  $('protHoy').textContent = num(prot);
  const pend = comidas.filter(c => !c.hecha);
  if (!comidas.length) $('cierre').textContent = 'Hoy no hay comidas planificadas.';
  else if (pend.length) {
    const k = kcal + pend.reduce((t, c) => t + c.kcal, 0), p = prot + pend.reduce((t, c) => t + c.prot, 0);
    $('cierre').innerHTML = `Si comes ${pend.length === 1 ? 'lo planificado' : 'lo que queda del menú'}, cierras el día con <b>${num(k)} kcal</b> y <b>${num(p)} g</b> de proteína.`;
  } else $('cierre').innerHTML = prot >= META.prot * 0.95 ? 'Día cerrado. Llegaste a la proteína de hoy.' : `Día cerrado. Te faltaron ${num(META.prot - prot)} g de proteína, sin drama, mañana sigue el menú.`;
}

let abiertaOtra = null;
function pintarComidas() {
  const dia = sem.dias.find(d => d.fecha === hoy), sig = sem.dias.find(d => d.fecha === sumarDias(hoy, 1));
  $('comidas').innerHTML = comidas.map(c => {
    const sobra = c.sobra;
    const sp = sig?.platos?.find(p => p.clave === c.clave);
    const doble = (c.tipo === 'cena' || c.tipo === 'almuerzo') && sp?.sobra && sp.id === c.receta.id;
    const estado = sobra ? 'Lo que cocinaste ayer. Solo calentar' : doble ? 'Cocina doble: alcanza para mañana' : '';
    const tipoTxt = c.tipo === 'cena' ? `Cena, antes de las ${P.comida.cenaAntes.replace(/^0/, '').replace(':00', '')}` : c.etiqueta;
    return `<article class="tarjeta comida ${c.hecha ? 'hecha' : ''}">
      <div class="tipo"><span>${tipoTxt}</span><span>${c.hecha ? (c.hora ? 'Comido a las ' + c.hora : 'Comida') : (sobra ? '5 min' : c.receta.minutos + ' min')}</span></div>
      <h3>${esc(c.nombre)}</h3>
      ${!c.hecha && estado ? `<span class="estado">${estado}</span>` : ''}
      <div class="datos"><span><b>${num(c.kcal)}</b> kcal</span><span><b>${num(c.prot)} g</b> proteína</span>${c.costo ? `<span><b>${fmt(c.costo)}</b> la porción</span>` : ''}</div>
      ${c.hecha
        ? `<div class="fila-botones"><button class="boton" data-deshacer="${c.clave}">Desmarcar</button></div>`
        : `<div class="fila-botones"><button class="boton lleno" data-comi="${c.clave}">Ya la comí</button><a class="boton" href="recetario.html#${c.receta.id}">Ver receta</a></div>
           <div class="fila-botones" style="margin-top:8px"><button class="boton" data-otra="${c.clave}">Comí otra cosa</button></div>
           <div class="otra ${abiertaOtra === c.clave ? '' : 'oculto'}">
             <label for="otraNom-${c.clave}">Qué comiste</label><input class="campo" id="otraNom-${c.clave}" placeholder="Completo y bebida">
             <div class="dos"><div><label for="otraK-${c.clave}">Calorías aprox.</label><input class="campo" id="otraK-${c.clave}" inputmode="numeric" placeholder="${c.tipo === 'colacion' ? 250 : 900}"></div>
             <div><label for="otraP-${c.clave}">Proteína aprox.</label><input class="campo" id="otraP-${c.clave}" inputmode="numeric" placeholder="${c.tipo === 'colacion' ? 15 : 30}"></div></div>
             <div class="fila-botones"><button class="boton lleno" data-guardarotra="${c.clave}">Guardar</button></div>
             <p class="nota">Si no sabes los números, deja vacío y la app usa un promedio.</p>
           </div>`}
    </article>`;
  }).join('') || '<p class="nota">No planificas comidas. Puedes activarlas en Ajustes.</p>';
}
// ---------------------------------------------------------------- semana de comida
const DIA3 = f => DIAS_LARGO[diaSemana(f)].slice(0, 3).replace(/^./, c => c.toUpperCase());
function pintarSemanaComida() {
  $('rangoSemComida').textContent = rangoSemana(lunes);
  $('scMetaTxt').textContent = `Meta ${META.prot} g`;
  const dias = sem.dias.map(d => ({ d, cs: comidasDelDia(sem, P, d.fecha) }));
  const tot = x => x.cs.reduce((t, c) => t + c.prot, 0);
  const maxEsc = Math.max(META.prot * 1.15, ...dias.map(tot)) || 1;
  const pct = g => (g / maxEsc * 100).toFixed(2) + '%';
  $('semanaComida').innerHTML = dias.map(({ d, cs }) => {
    const f = d.fecha, total = tot({ cs }), pasado = f < hoy;
    // con 2 comidas se ven las dos; con más, los platos de fondo y el resto en una línea
    const muchas = cs.length > 2, fondo = muchas ? cs.filter(c => c.tipo === 'almuerzo' || c.tipo === 'cena') : cs;
    const otras = muchas ? cs.filter(c => !fondo.includes(c)) : [];
    const nCol = otras.filter(c => c.tipo === 'colacion').length;
    const resto = [...otras.filter(c => c.tipo !== 'colacion').map(c => c.etiqueta.toLowerCase()), ...(nCol ? [nCol === 1 ? 'colación' : nCol + ' colaciones'] : [])];
    const nombres = fondo.map(c => {
      const sobra = c.sobra && !c.otra;
      return `<span class="${sobra ? 'sobra' : ''}">${muchas ? c.etiqueta + ': ' : ''}${sobra ? 'Sobra: ' : ''}${esc(c.nombre)}</span>`;
    }).join('') + (resto.length ? `<span>Y ${lista(resto)}</span>` : '') || '<span>–</span>';
    const detalle = cs.map(c => `${c.etiqueta}: ${c.nombre}, ${num(c.prot)} g, ${num(c.kcal)} kcal${c.hecha ? ' (comido)' : ''}`).join('. ');
    const barras = cs.map(c => `<i class="${c.hecha ? 'comido' : 'plan'}" style="width:${pct(c.prot)}"></i>`).join('');
    const etiqueta = `${DIAS_LARGO[diaSemana(f)]} ${+f.slice(8)}. ${detalle || 'Sin comidas planificadas'}. Total ${num(total)} g de proteína.`;
    return `<a class="sc-fila ${f === hoy ? 'hoy-f' : ''} ${pasado ? 'pasado' : ''}" href="menu.html" title="${esc(etiqueta)}" aria-label="${esc(etiqueta)}">
      <div class="sc-dia"><b>${DIA3(f)}</b>${+f.slice(8)}</div>
      <div><div class="sc-platos">${nombres}</div><div class="sc-barra">${barras}<em style="left:calc(${pct(META.prot)} - 1px)"></em></div></div>
      <div class="sc-num ${total < META.prot * 0.9 ? 'corto' : ''}">${num(total)}<small>g</small></div>
    </a>`;
  }).join('') || '<p class="nota">Todavía no hay menú para esta semana.</p>';
  const conComida = dias.filter(x => x.cs.length);
  const prom = conComida.length ? conComida.reduce((t, x) => t + tot(x), 0) / conComida.length : 0;
  const kcalProm = conComida.length ? conComida.reduce((t, x) => t + x.cs.reduce((a, c) => a + c.kcal, 0), 0) / conComida.length : 0;
  const comidos = dias.reduce((t, x) => t + x.cs.filter(c => c.hecha).length, 0), totalCom = dias.reduce((t, x) => t + x.cs.length, 0);
  const diasMeta = conComida.filter(x => tot(x) >= META.prot * 0.95).length;
  $('scProm').innerHTML = `${num(prom)}<small>g</small>`;
  $('scPromTxt').textContent = `proteína promedio al día, meta ${META.prot} g`;
  $('scResumen').innerHTML = `<div><b>${diasMeta} de ${conComida.length}</b>días en la meta</div><div><b>${num(kcalProm)}</b>kcal al día</div><div><b>${comidos} de ${totalCom}</b>comidas hechas</div>`;
}

async function marcar(tipo, valor) {
  const dia = (sem.estado.comido[hoy] ??= {});
  if (valor) dia[tipo] = valor; else delete dia[tipo];
  comidas = comidasDelDia(sem, P, hoy); pintarComidas(); pintarHoy(); pintarSemanaComida();
  await intentar(() => guardarEstado(sem));
}

// ---------------------------------------------------------------- creatina (el mismo hábito de recordatorios)
let habCreatina = null, hechoCreatina = null;
async function cargarCreatina() {
  const hs = await db.listar('habitos', { eq: { activo: true } });
  habCreatina = hs.find(h => /creatina/i.test(h.nombre));
  if (!habCreatina) return;
  $('secCreatina').classList.remove('oculto');
  hechoCreatina = (await db.listar('habitos_hechos', { eq: { habito_id: habCreatina.id, fecha: hoy } }))[0] || null;
  pintarCreatina();
}
function pintarCreatina() {
  const ok = !!hechoCreatina;
  $('creatina').classList.toggle('ok', ok); $('creatina').setAttribute('aria-checked', String(ok));
  $('creatinaHora').textContent = ok ? `Tomada${hechoCreatina.hora ? ' a las ' + hechoCreatina.hora : ''}` : 'Cuando puedas';
}

// ---------------------------------------------------------------- ejercicio
const TIPOS = ['Fuerza', 'Cardio', 'Caminata', 'Deporte', 'Otro'];
let tipoSel = null, ejercicios = [];
async function cargarEjercicio() {
  ejercicios = await db.listar('ejercicios', { gte: { fecha: lunes }, lte: { fecha: sumarDias(lunes, 6) }, orden: 'fecha' });
  const salud = await db.listar('salud_diaria', { eq: { fecha: sumarDias(hoy, -1) } });
  if (salud[0]?.pasos) { $('pasosBox').classList.remove('oculto'); $('pasos').textContent = num(salud[0].pasos); }
  pintarEjercicio();
}
function pintarEjercicio() {
  const dias = Array.from({ length: 7 }, (_, k) => sumarDias(lunes, k));
  $('semana').innerHTML = dias.map(f => `<div class="${ejercicios.some(e => e.fecha === f) ? 'hecho' : ''} ${f === hoy ? 'hoy-d' : ''}"><i></i><span>${DIAS_CORTO[diaSemana(f)]} ${+f.slice(8)}</span></div>`).join('');
  const n = new Set(ejercicios.map(e => e.fecha)).size;
  $('sesionesN').textContent = n;
  $('sesionesTxt').textContent = n === 1 ? 'día con ejercicio esta semana' : 'días con ejercicio esta semana';
  $('sesiones').innerHTML = ejercicios.map(e => `<div class="sesion"><span>${DIAS_LARGO[diaSemana(e.fecha)].replace(/^./, c => c.toUpperCase())}, ${esc(e.tipo.toLowerCase())}${e.nota ? ', ' + esc(e.nota) : ''}</span><span>${e.minutos} min <button class="boton" data-borrarej="${e.id}" style="padding:2px 8px;margin-left:6px" aria-label="Borrar">×</button></span></div>`).join('');
  $('tiposEj').innerHTML = TIPOS.map(t => `<button class="chip" data-tipo="${t}" aria-pressed="${t === tipoSel}">${t}</button>`).join('');
}

// ---------------------------------------------------------------- peso
let pesos = [];
async function cargarPeso() {
  pesos = await db.listar('pesos', { gte: { fecha: sumarDias(lunes, -7 * 11) }, orden: 'fecha' });
  pintarPeso();
}
function pintarPeso() {
  const a = analizarPeso(pesos, P.cuerpo.objetivo);
  const S = a.semanas;
  const W = 342, H = 150, L = 34, R = 22, T = 14, B = 26;
  if (!S.length) {
    $('grafPeso').innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-size="13" fill="#7c786f">Todavía no hay pesajes</text>`;
    $('pesoActual').innerHTML = P.cuerpo.peso ? `${coma(P.cuerpo.peso)}<small> kg</small>` : '–';
    $('pesajes').textContent = P.cuerpo.peso ? 'el de tu configuración' : '';
    $('pesoCambio').innerHTML = ''; $('ritmoPeso').innerHTML = a.texto; $('ajusteBox').classList.add('oculto'); return;
  }
  const vals = S.map(s => s.prom);
  const lo = Math.floor(Math.min(...vals) - 0.4), hi = Math.ceil(Math.max(...vals) + 0.4);
  const x = i => L + (W - L - R) * (S.length === 1 ? 0.5 : i / (S.length - 1));
  const y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  let g = '';
  const paso = Math.max(1, Math.ceil((hi - lo) / 4));
  for (let v = lo; v <= hi; v += paso) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#34322d"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="#7c786f">${v}</text>`;
  if (S.length > 1) g += `<line x1="${x(0)}" y1="${y(a.my - a.pendiente * a.mx)}" x2="${x(S.length - 1)}" y2="${y(a.my + a.pendiente * (S.length - 1 - a.mx))}" stroke="#7c786f" stroke-dasharray="3 4"/>`;
  g += `<polyline fill="none" stroke="#8ea3b0" stroke-width="1.5" points="${S.map((s, i) => `${x(i)},${y(s.prom)}`).join(' ')}"/>`;
  g += S.map((s, i) => `<rect x="${x(i) - 3}" y="${y(s.prom) - 3}" width="6" height="6" fill="${i === S.length - 1 ? '#8ea3b0' : '#1a1917'}" stroke="#8ea3b0" stroke-width="1.5"/>`).join('');
  const cada = Math.ceil(S.length / 6);
  g += S.map((s, i) => (i % cada === 0 || i === S.length - 1) ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="#7c786f">${fechaCorta(s.semana)}</text>` : '').join('');
  $('grafPeso').innerHTML = g;
  const ult = S[S.length - 1];
  $('pesoActual').innerHTML = `${coma(ult.prom)}<small> kg</small>`;
  $('pesajes').textContent = ult.semana === lunes ? `esta semana, ${ult.n} ${ult.n === 1 ? 'pesaje' : 'pesajes'}` : `semana del ${fechaCorta(ult.semana)}`;
  const dif = ult.prom - S[0].prom;
  $('pesoCambio').innerHTML = S.length > 1 ? `${dif <= 0 ? '' : '+'}${coma(dif)} kg en ${S.length - 1} ${S.length === 2 ? 'semana' : 'semanas'}<span>unos ${coma(Math.abs(a.pendiente), 2)} kg por semana</span>` : '';
  $('ritmoPeso').innerHTML = a.texto;
  const nueva = META.kcal + (a.sugerencia || 0);
  const ultimoAjuste = P.metas.ultimoAjuste && (new Date(hoy) - new Date(P.metas.ultimoAjuste)) / 86400000 < 14;
  if (a.sugerencia && !ultimoAjuste && !(a.sugerencia < 0 && nueva < 2000 && P.cuerpo.sexo !== 'mujer')) {
    $('ajusteBox').classList.remove('oculto');
    $('aplicarAjuste').textContent = `Cambiar mi meta a ${num(nueva)} kcal`;
    $('aplicarAjuste').onclick = async () => {
      P.metas.kcal = nueva; P.metas.manual = true; P.metas.ultimoAjuste = hoy;
      await intentar(() => guardarPerfil(U, P), 'Meta cambiada. El menú de la próxima semana usa las nuevas porciones.');
      $('ajusteBox').classList.add('oculto');
    };
  } else {
    $('ajusteBox').classList.add('oculto');
    if (a.sugerencia && nueva < 2000 && a.sugerencia < 0) $('ritmoPeso').innerHTML += ' Como quedaría bajo 2.000 kcal, conviene revisarlo con un profesional antes.';
  }
}

// ---------------------------------------------------------------- eventos
document.addEventListener('click', async e => {
  const t = e.target;
  const comi = t.closest('[data-comi]');
  if (comi) { abiertaOtra = null; await marcar(comi.dataset.comi, { hora: horaAhora() }); return; }
  const des = t.closest('[data-deshacer]');
  if (des) { await marcar(des.dataset.deshacer, null); return; }
  const ot = t.closest('[data-otra]');
  if (ot) { abiertaOtra = abiertaOtra === ot.dataset.otra ? null : ot.dataset.otra; pintarComidas(); if (abiertaOtra) $('otraNom-' + abiertaOtra).focus(); return; }
  const go = t.closest('[data-guardarotra]');
  if (go) {
    const k = go.dataset.guardarotra, plan = comidas.find(c => c.clave === k);
    const kcal = parseInt($('otraK-' + k).value, 10) || Math.round(plan.kcal * 0.9), prot = parseInt($('otraP-' + k).value, 10) || Math.round(plan.prot * 0.5);
    abiertaOtra = null;
    await marcar(k, { hora: horaAhora(), otra: { nombre: $('otraNom-' + k).value.trim() || 'Otra comida', kcal, prot } }); return;
  }
  if (t.closest('#creatina') && habCreatina) {
    if (hechoCreatina) { await intentar(() => db.borrar('habitos_hechos', { id: hechoCreatina.id })); hechoCreatina = null; }
    else hechoCreatina = await intentar(() => db.guardar('habitos_hechos', { habito_id: habCreatina.id, fecha: hoy, veces: 1, hora: horaAhora() }, ['habito_id', 'fecha']));
    pintarCreatina(); return;
  }
  if (t.closest('#abrirAnotar')) { $('anotar').classList.toggle('oculto'); return; }
  if (t.closest('#cancelarEj')) { $('anotar').classList.add('oculto'); return; }
  const tp = t.closest('[data-tipo]');
  if (tp) { tipoSel = tp.dataset.tipo; pintarEjercicio(); return; }
  if (t.closest('#guardarEj')) {
    const min = parseInt($('minEj').value, 10);
    if (!tipoSel) { aviso('Elige qué hiciste.'); return; }
    if (!min) { $('minEj').focus(); aviso('¿Cuántos minutos?'); return; }
    const f = await intentar(() => db.insertar('ejercicios', { fecha: hoy, tipo: tipoSel, minutos: min, nota: $('notaEj').value.trim() || null }), 'Entrenamiento anotado');
    ejercicios.push(f); tipoSel = null; $('minEj').value = ''; $('notaEj').value = '';
    $('anotar').classList.add('oculto'); pintarEjercicio(); return;
  }
  const be = t.closest('[data-borrarej]');
  if (be) { await intentar(() => db.borrar('ejercicios', { id: be.dataset.borrarej })); ejercicios = ejercicios.filter(x => x.id !== be.dataset.borrarej); pintarEjercicio(); return; }
  if (t.closest('#guardarPeso')) {
    const v = parseFloat($('nuevoPeso').value.replace(',', '.'));
    if (!(v > 25 && v < 300)) { aviso('Escribe tu peso en kilos, por ejemplo 88,5'); return; }
    const f = await intentar(() => db.guardar('pesos', { fecha: hoy, kg: v }, ['user_id', 'fecha']), 'Peso anotado');
    pesos = pesos.filter(p => p.fecha !== hoy).concat(f); $('nuevoPeso').value = ''; pintarPeso();
    if (Math.abs((P.cuerpo.peso || 0) - v) >= 1) { P.cuerpo.peso = v; guardarPerfil(U, P).catch(() => { }); }
  }
});
document.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && e.target.id === 'creatina') { e.preventDefault(); e.target.click(); } });

pintarHoy(); pintarComidas(); pintarSemanaComida();
await Promise.allSettled([cargarCreatina(), cargarEjercicio(), cargarPeso()]).then(rs => rs.forEach(r => r.status === 'rejected' && console.error(r.reason)));
