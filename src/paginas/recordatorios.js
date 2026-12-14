import { arrancar, guardarPerfil, $, esc, aviso, intentar, hoyISO, lunesDe, sumarDias, fechaLarga, fechaCorta, rangoSemana, diasEntre, horaAhora, aMin, hhmm } from '../comun.js';
import { db } from '../almacen.js';
import { MOMENTOS, FRECUENCIAS, textoFrecuencia, toca, vecesMeta, momentoSugerido, zonaSugerida } from '../habitos.js';
import { semana } from '../semana.js';
import { activarAvisos, desactivarAvisos, estadoAvisos, avisosDisponibles, instalada, esIphone } from '../avisos.js';

const { usuario: U, perfil: P } = await arrancar();
const hoy = hoyISO(), lunes = lunesDe(hoy), HOYI = diasEntre(lunes, hoy);
$('sub').textContent = `${fechaLarga(hoy)}. Lo que no alcances sigue en la lista mañana, sin drama.`;
$('rangoSem').textContent = rangoSemana(lunes);
const COLOR_ZONA = { Fitness: '#8ea3b0', Finanzas: '#9aae95', Sueño: '#d9d2c3' };
let habitos = [], hechos = [], editando = null, nuevaFrec = 'diario';

async function cargar() {
  [habitos, hechos] = await Promise.all([
    db.listar('habitos', { eq: { activo: true }, orden: 'orden' }),
    db.listar('habitos_hechos', { gte: { fecha: sumarDias(lunes, -62) } })
  ]);
}
const hechoEn = (h, f) => hechos.find(x => x.habito_id === h.id && x.fecha === f);
const ultimoAntes = (h, f) => hechos.filter(x => x.habito_id === h.id && x.fecha < f).map(x => x.fecha).sort().pop() || null;
const tocaEn = (h, f) => toca(h.frecuencia, f, hechoEn(h, f) ? f : ultimoAntes(h, f));
const esTarea = h => h.frecuencia?.tipo === 'una_vez';
const deHoy = () => habitos.filter(h => tocaEn(h, hoy) || (esTarea(h) && h.frecuencia.fecha < hoy && !hechos.some(x => x.habito_id === h.id)));
const estado = h => { const r = hechoEn(h, hoy), meta = vecesMeta(h.frecuencia); return { veces: r?.veces || 0, meta, ok: (r?.veces || 0) >= meta, r }; };

function editor(h) {
  return `<div class="editor">
    <label>Momento del día</label><div class="chips">${MOMENTOS.map(m => `<button class="chip" data-momento="${m}" aria-pressed="${h.momento === m}">${m}</button>`).join('')}</div>
    <label>Aviso a esta hora (opcional)</label><input type="time" data-hora value="${h.hora || ''}">
    <div class="fila-botones"><button class="boton lleno" data-guardarhab="${h.id}">Guardar</button><button class="boton" data-quitarhab="${h.id}">Quitar hábito</button></div>
    <p class="nota">${textoFrecuencia(h.frecuencia)}. Para cambiar la frecuencia, quítalo y agrégalo de nuevo.</p></div>`;
}
function pintarLista() {
  const xs = deHoy();
  let html = '';
  MOMENTOS.forEach(m => {
    const hs = xs.filter(h => (h.momento || 'Durante el día') === m);
    if (!hs.length) return;
    html += `<p class="momento"><span>${m}</span><span>${hs.filter(h => estado(h).ok).length} de ${hs.length}</span></p>`;
    for (const h of hs) {
      const e = estado(h);
      const zona = h.zona ? ` <span class="enlace-zona" style="color:${COLOR_ZONA[h.zona] || 'inherit'}">${h.zona}</span>` : '';
      const atrasada = esTarea(h) && h.frecuencia.fecha < hoy ? `, era para el ${fechaCorta(h.frecuencia.fecha)}` : '';
      const hora = h.hora && h.aviso ? `, aviso ${h.hora}` : '';
      if (e.meta > 1) {
        html += `<div class="item ${e.ok ? 'ok' : ''}" data-varias="${h.id}">
          <span class="caja"></span>
          <div class="cuerpo"><div class="nom">${esc(h.nombre)}</div><small>${e.veces} de ${e.meta}${hora}${zona ? ',' : ''}${zona}</small>
            <div class="vasos">${Array.from({ length: e.meta }, (_, i) => `<i class="${i < e.veces ? 'lleno' : ''}"></i>`).join('')}</div></div>
          <button class="mas" data-una="${h.id}" aria-label="Sumar una vez">Una más</button><button class="editar-btn" data-editar="${h.id}">Editar</button></div>`;
      } else {
        html += `<div class="item ${e.ok ? 'ok' : ''}" data-hab="${h.id}" role="checkbox" aria-checked="${e.ok}" tabindex="0">
          <span class="caja"></span><div class="cuerpo"><div class="nom">${esc(h.nombre)}</div><small>${textoFrecuencia(h.frecuencia)}${atrasada}${hora}${zona ? ',' : ''}${zona}</small></div><button class="editar-btn" data-editar="${h.id}">Editar</button></div>`;
      }
      if (editando === h.id) html += editor(h);
    }
  });
  $('lista').innerHTML = html || '<p class="nota">Nada para hoy. Agrega un hábito abajo o desde la configuración.</p>';
  const total = xs.length, listos = xs.filter(h => estado(h).ok).length, faltan = total - listos;
  $('faltan').textContent = faltan;
  $('faltanTxt').textContent = !total ? 'nada para hoy' : faltan === 0 ? 'Listo por hoy' : faltan === 1 ? 'te falta hoy' : 'te faltan hoy';
  $('tira').style.setProperty('--n', Math.min(total, 16));
  $('tira').innerHTML = Array.from({ length: Math.min(total, 16) }, (_, i) => `<i class="${i < listos ? 'hecho' : ''}"></i>`).join('');
  $('tiraTxt').textContent = total ? `${listos} de ${total} hechos` : '';
  pintarConstancia();
}
function pintarTareas() {
  const xs = habitos.filter(h => esTarea(h) && h.frecuencia.fecha > hoy).sort((a, b) => a.frecuencia.fecha < b.frecuencia.fecha ? -1 : 1);
  $('tareas').innerHTML = xs.map(h => `<div class="item tarea ${diasEntre(hoy, h.frecuencia.fecha) <= 2 ? 'pronto' : ''}">
    <span class="caja" style="visibility:hidden"></span><div class="cuerpo"><div class="nom">${esc(h.nombre)}</div></div><span class="fecha">${fechaLarga(h.frecuencia.fecha)}</span><button class="editar-btn" data-quitarhab="${h.id}">Quitar</button></div>`).join('')
    || '<p class="nota">Sin tareas con fecha. Escribe una arriba y elige "Una sola vez, con fecha".</p>';
}
function pintarConstancia() {
  const dias = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  const xs = habitos.filter(h => !esTarea(h));
  let html = `<tr><th>Hábito</th>${dias.map((d, i) => `<th class="${i === HOYI ? 'hoy' : ''}">${d}</th>`).join('')}<th></th></tr>`;
  for (const h of xs) {
    let si = 0, tocaN = 0;
    const celdas = dias.map((_, i) => {
      const f = sumarDias(lunes, i);
      if (f > hoy) return '<td><i class="p futuro"></i></td>';
      const t = tocaEn(h, f), r = hechoEn(h, f), ok = r && r.veces >= vecesMeta(h.frecuencia);
      if (f === hoy && !ok) return `<td><i class="p ${t ? 'futuro' : 'nada'}"></i></td>`;
      if (t) { tocaN++; if (ok) si++; }
      return `<td><i class="p ${ok ? 'si' : t ? 'no' : 'nada'}"></i></td>`;
    }).join('');
    const corto = h.nombre.length > 16 ? h.nombre.slice(0, 15) + '…' : h.nombre;
    html += `<tr><td>${esc(corto)}</td>${celdas}<td>${si}/${tocaN}</td></tr>`;
  }
  $('constancia').innerHTML = xs.length ? html : '';
}

// ---------------------------------------------------------------- avisos
async function pintarAvisos() {
  const est = await estadoAvisos();
  const conHora = habitos.filter(h => h.aviso && h.hora).length;
  const comida = (P.avisos.cena ? 1 : 0) + (P.avisos.cierreCocina ? 1 : 0);
  $('nAvisos').textContent = `hasta ${P.avisos.max} al día`;
  const antes = aMin(P.comida.cenaAntes);
  let menuTxt = 'Hoy toca: la cena del menú';
  try {
    const sem = await semana(P); const d = sem.dias.find(x => x.fecha === hoy);
    if (d?.cena) { const r = sem.receta(d.cena), plato = r.nombre.split(' con ')[0].toLowerCase(); menuTxt = d.sobra ? `Hoy toca: ${plato} de ayer` : `Hoy toca: ${plato}`; }
  } catch { }
  const sw = (k, on, label) => `<button class="interruptor" role="switch" aria-checked="${on}" aria-label="${label}" data-sw="${k}"></button>`;
  let estadoTxt;
  if (!avisosDisponibles()) estadoTxt = 'No disponibles en esta versión';
  else if (est === 'activo') estadoTxt = 'Activados en este teléfono';
  else if (est === 'rechazado') estadoTxt = esIphone() ? 'Rechazaste el permiso. En iPhone se vuelve a pedir borrando la app del inicio y agregándola de nuevo' : 'Rechazaste el permiso; dalo en los ajustes del navegador';
  else if (esIphone() && !instalada()) estadoTxt = 'En iPhone primero agrega la app a la pantalla de inicio (Compartir, Agregar a inicio)';
  else estadoTxt = 'Apagados en este teléfono';
  $('avisos').innerHTML = `
    <div class="aviso"><div>${esc(menuTxt)}<small>Para empezar a cocinar con calma</small></div>${sw('cena', P.avisos.cena, 'Aviso de la cena')}<b>${hhmm(antes - 120)}</b></div>
    <div class="aviso"><div>Cierre de cocina<small>Último llamado para cenar antes de las ${P.comida.cenaAntes}</small></div>${sw('cierreCocina', P.avisos.cierreCocina, 'Aviso de cierre de cocina')}<b>${hhmm(antes - 15)}</b></div>
    <div class="aviso"><div>Avisos en este teléfono<small>${estadoTxt}</small></div>${avisosDisponibles() && est !== 'rechazado' ? sw('push', est === 'activo', 'Avisos activados') : ''}</div>
    <div class="aviso"><div>Horario de silencio<small>Sin avisos de ${P.avisos.silencio[0]} a ${P.avisos.silencio[1]}</small></div><b style="font-size:15px">${+P.avisos.silencio[0].slice(0, 2)} a ${+P.avisos.silencio[1].slice(0, 2)}</b></div>
    <p class="nota">${comida + conHora} avisos programados${comida + conHora > P.avisos.max ? `; como el máximo es ${P.avisos.max}, llegan los primeros del día` : ''}.</p>`;
}

// ---------------------------------------------------------------- eventos
async function poner(h, veces) {
  const r = hechoEn(h, hoy);
  if (veces <= 0) { if (r) { await intentar(() => db.borrar('habitos_hechos', { id: r.id })); hechos = hechos.filter(x => x !== r); } }
  else {
    const f = await intentar(() => db.guardar('habitos_hechos', { habito_id: h.id, fecha: hoy, veces, hora: horaAhora() }, ['habito_id', 'fecha']));
    hechos = hechos.filter(x => x !== r).concat(f);
  }
  pintarLista();
}
document.addEventListener('click', async e => {
  const t = e.target;
  const ed = t.closest('[data-editar]');
  if (ed) { e.stopPropagation(); editando = editando === ed.dataset.editar ? null : ed.dataset.editar; pintarLista(); return; }
  const mo = t.closest('[data-momento]');
  if (mo) { mo.parentElement.querySelectorAll('[data-momento]').forEach(x => x.setAttribute('aria-pressed', String(x === mo))); return; }
  const gh = t.closest('[data-guardarhab]');
  if (gh) {
    const h = habitos.find(x => x.id === gh.dataset.guardarhab), box = gh.closest('.editor');
    const momento = box.querySelector('[data-momento][aria-pressed="true"]')?.dataset.momento || h.momento;
    const hora = box.querySelector('[data-hora]').value || null;
    await intentar(() => db.actualizar('habitos', { id: h.id }, { momento, hora, aviso: !!hora }), 'Guardado');
    Object.assign(h, { momento, hora, aviso: !!hora }); editando = null; pintarLista(); pintarAvisos(); return;
  }
  const qh = t.closest('[data-quitarhab]');
  if (qh) {
    await intentar(() => db.actualizar('habitos', { id: qh.dataset.quitarhab }, { activo: false }), 'Quitado');
    habitos = habitos.filter(x => x.id !== qh.dataset.quitarhab); editando = null; pintarLista(); pintarTareas(); return;
  }
  const una = t.closest('[data-una]');
  if (una) { e.stopPropagation(); const h = habitos.find(x => x.id === una.dataset.una), s = estado(h); await poner(h, Math.min(s.meta, s.veces + 1)); return; }
  const va = t.closest('[data-varias]');
  if (va) { const h = habitos.find(x => x.id === va.dataset.varias), s = estado(h); await poner(h, s.ok ? s.meta - 1 : s.meta); return; }
  const hb = t.closest('[data-hab]');
  if (hb) { const h = habitos.find(x => x.id === hb.dataset.hab); await poner(h, estado(h).ok ? 0 : 1); return; }
  const sw = t.closest('[data-sw]');
  if (sw) {
    const k = sw.dataset.sw;
    if (k === 'push') {
      try { if (sw.getAttribute('aria-checked') === 'true') { await desactivarAvisos(); P.avisos.activos = false; } else { await activarAvisos(); P.avisos.activos = true; aviso('Avisos activados'); } }
      catch (err) { aviso(err.message, 6000); }
    } else P.avisos[k] = !P.avisos[k];
    await intentar(() => guardarPerfil(U, P)); pintarAvisos(); return;
  }
  const nf = t.closest('[data-nfrec]');
  if (nf) { nuevaFrec = nf.dataset.nfrec; pintarNuevo(); return; }
  if (t.closest('#nuevoBtn')) {
    const txt = $('nuevoTxt').value.trim();
    if (!txt) { $('nuevoTxt').focus(); return; }
    const hoyDow = new Date().getDay();
    const fr = { diario: { tipo: 'diario' }, semanal: { tipo: 'semanal', dia: hoyDow }, una_vez: { tipo: 'una_vez', fecha: $('nuevoFechaInp').value || hoy }, cada: { tipo: 'cada', n: 3, desde: hoy }, varias: { tipo: 'varias', veces: 8 }, mensual: { tipo: 'mensual', dia: new Date().getDate() }, dias: { tipo: 'dias', dias: [hoyDow] } }[nuevaFrec];
    const f = await intentar(() => db.insertar('habitos', { activo: true, aviso: false, nombre: txt.charAt(0).toUpperCase() + txt.slice(1), frecuencia: fr, momento: momentoSugerido(txt), zona: zonaSugerida(txt), orden: habitos.length }), 'Agregado');
    habitos.push(f); $('nuevoTxt').value = ''; $('nuevoOpc').classList.add('oculto'); nuevaFrec = 'diario'; pintarLista(); pintarTareas();
  }
});
function pintarNuevo() {
  $('nuevoFrec').innerHTML = FRECUENCIAS.filter(([k]) => ['diario', 'semanal', 'cada', 'varias', 'una_vez'].includes(k)).map(([k, t]) => `<button class="chip" data-nfrec="${k}" aria-pressed="${k === nuevaFrec}">${t}</button>`).join('');
  $('nuevoFecha').classList.toggle('oculto', nuevaFrec !== 'una_vez');
}
$('nuevoTxt').addEventListener('focus', () => { $('nuevoOpc').classList.remove('oculto'); $('nuevoFechaInp').value ||= sumarDias(hoy, 1); pintarNuevo(); });
document.addEventListener('keydown', e => {
  if ((e.key === ' ' || e.key === 'Enter') && e.target.matches('[role="checkbox"]')) { e.preventDefault(); e.target.click(); }
  if (e.key === 'Enter' && e.target.id === 'nuevoTxt') $('nuevoBtn').click();
});

await cargar();
pintarLista(); pintarTareas(); pintarAvisos();
