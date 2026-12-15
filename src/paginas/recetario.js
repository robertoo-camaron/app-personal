import { arrancar, $, num, fmt, esc, mayus, intentar, volver, hoyISO, aFecha } from '../comun.js';
import { db } from '../almacen.js';
import { datosRecetario, recetarioPersonal, porcionDe, precios } from '../semana.js';

const { perfil: P } = await arrancar();
const datos = await datosRecetario();
const { recetas: R, excluidas } = recetarioPersonal(P, datos);
const pr = await precios(P, datos).catch(() => ({ manual: {} }));
const MES = aFecha(hoyISO()).getMonth() + 1;
const deTemporada = r => r.meses.includes(MES);
const porc = {}; const por = r => porc[r.id] ??= porcionDe(r, P, datos, pr.manual);
const cs = P.comida.comidas || [];
const TAB = { desayuno: cs.includes('once') ? 'Desayunos y onces' : 'Desayunos', cena: cs.includes('almuerzo') ? 'Almuerzos y cenas' : 'Cenas', colacion: 'Colaciones' };
const TIPO_TXT = { desayuno: TAB.desayuno.replace(/s( |$)/g, '$1').replace('Desayuno y once', 'Desayuno u once'), cena: TAB.cena === 'Cenas' ? 'Cena' : 'Almuerzo o cena', colacion: 'Colación' };
document.querySelectorAll('.pestana[data-comida]').forEach(b => b.textContent = TAB[b.dataset.comida]);

let estado = { comida: 'cena', filtro: 'todas', texto: '' };
const gusto = {};
for (const x of await db.listar('preferencias').catch(() => [])) gusto[x.receta_id] = { tipo: x.tipo === 'encanta' ? 'si' : 'no', id: x.id };

const FILTROS = [['todas', 'Todas'], ['temporada', 'De temporada'], ['rapidas', 'En 20 minutos'], ['lote', 'Para dos días'], ['baratas', 'Más baratas'],
  ['Pollo', 'Pollo'], ['Vacuno', 'Vacuno'], ['Huevo', 'Huevo'], ['Legumbres', 'Legumbres'], ['Pescado', 'Pescado'], ['Lácteos', 'Lácteos']];
const pintarFiltros = () => { $('filtros').innerHTML = FILTROS.map(([k, t]) => `<button class="filtro" data-filtro="${k}" aria-pressed="${estado.filtro === k}">${t}</button>`).join(''); };
function filtrar() {
  const q = estado.texto.trim().toLowerCase(), f = estado.filtro;
  let xs = R.filter(r => r.comida === estado.comida);
  if (f === 'temporada') xs = xs.filter(deTemporada);
  else if (f === 'rapidas') xs = xs.filter(r => r.minutos <= 20);
  else if (f === 'lote') xs = xs.filter(r => r.lote);
  else if (f === 'baratas') xs = [...xs].sort((a, b) => por(a).costo - por(b).costo).slice(0, 8);
  else if (f !== 'todas') xs = xs.filter(r => r.piezas.grupo_proteina === f);
  if (q) xs = xs.filter(r => r.nombre.toLowerCase().includes(q) || r.ingredientes.some(i => i.nombre.includes(q)));
  return xs;
}
function pintarLista() {
  const xs = filtrar();
  $('cuenta').textContent = xs.length === 1 ? '1 receta' : xs.length + ' recetas';
  const fila = r => { const p = por(r); return `
    <button class="fila${deTemporada(r) ? '' : ' fuera'}" data-id="${r.id}">
      <h3>${esc(r.nombre)}</h3>
      <div class="meta"><span><b>${num(p.kcal)}</b> kcal</span><span><b>${p.prot} g</b> proteína</span><span><b>${fmt(p.costo)}</b></span><span>${r.minutos} min</span>${deTemporada(r) ? '' : `<span>${esc(r.temporada_texto)}</span>`}${gusto[r.id]?.tipo === 'si' ? '<span class="marca">Me encantó</span>' : gusto[r.id]?.tipo === 'no' ? '<span class="marca no">No más</span>' : ''}</div>
    </button>`; };
  const dentro = xs.filter(deTemporada), fuera = xs.filter(r => !deTemporada(r));
  $('lista').innerHTML = !xs.length ? '<p class="vacio">No hay recetas con ese filtro. Prueba con otro o borra la búsqueda.</p>'
    : dentro.map(fila).join('') + (fuera.length ? `<p class="separador">Fuera de temporada. No entran al menú hasta sus meses.</p>` + fuera.map(fila).join('') : '');
}

let porciones = 1, actual = null, desdeEnlace = false;
const base = () => Math.max(1, P.comida.adultos + P.comida.ninos * 0.5);
function abrir(id) {
  actual = R.find(r => r.id === id); porciones = 1;
  $('vista-lista').classList.add('oculto'); $('vista-detalle').classList.remove('oculto');
  pintarDetalle(); window.scrollTo(0, 0);
}
function pintarDetalle() {
  const r = actual, p = r.piezas, pp = por(r);
  // gramos para la porción de esta persona: la receta está escrita para 2.250 kcal al día
  const f = P.metas.kcal / 2250;
  const g = n => n >= 1000 ? (n / 1000).toLocaleString('es-CL', { maximumFractionDigits: 2 }) + ' kg' : Math.round(n) + ' g';
  const temp = deTemporada(r) ? r.temporada_texto : r.temporada_texto + ', ahora fuera de temporada';
  $('vista-detalle').innerHTML = `
    <div class="cabeza"><button class="volver" id="cerrar" aria-label="Volver al recetario">‹</button><span class="zona">Recetario</span></div>
    <h1>${esc(r.nombre)}</h1>
    <p class="sub">${TIPO_TXT[r.comida]}, ${r.minutos} minutos, ${esc(temp)}</p>
    <div class="etiquetas">
      <span class="etiqueta">${esc(p.proteina)}</span><span class="etiqueta">${esc(p.tecnica)}</span><span class="etiqueta">${esc(p.base)}</span><span class="etiqueta">${esc(p.sabor)}</span>
      ${r.lote ? '<span class="etiqueta gris">Sirve para dos días</span>' : ''}${r.adaptada ? '<span class="etiqueta gris">Adaptada a lo que no comes</span>' : ''}
    </div>
    <div class="totales">
      <div><small>Calorías</small><p>${num(pp.kcal)}</p></div>
      <div><small>Proteína</small><p>${pp.prot} <span>g</span></p></div>
      <div><small>Costo</small><p>${fmt(pp.costo)}</p></div>
    </div>
    <div class="porciones">
      <span>Porciones</span>
      <div class="ctrl"><button id="menos" aria-label="Una porción menos">−</button><output id="np">${porciones}</output><button id="mas" aria-label="Una porción más">+</button></div>
    </div>
    <p class="costo-total">Calorías, proteína y costo de tu porción (${num(P.metas.kcal)} kcal al día). En total: ${fmt(pp.costo * porciones)} para ${porciones} ${porciones === 1 ? 'porción' : 'porciones'}.</p>
    <h2>Ingredientes</h2>
    <ul class="ing">${r.ingredientes.map(i => `<li><span class="n">${esc(mayus(i.nombre))}<span class="m">${i.nombre === 'condimentos' || (porciones === 1 && Math.abs(f - 1) < 0.05) ? esc(i.medida || '') : ''}</span></span><span class="g">${i.nombre === 'condimentos' ? '' : i.nombre === 'huevo' ? Math.max(1, Math.round(i.g * f * porciones / 55)) + ' u' : g(i.g * f * porciones)}</span><span class="c">${esc(i.canal || '')}</span></li>`).join('')}</ul>
    <h2>Preparación</h2>
    <ol class="pasos">${r.pasos.map(t => `<li>${esc(t)}</li>`).join('')}</ol>
    ${r.variantes?.length ? `<h2>Para variar</h2>${r.variantes.map(v => `<p class="nota">${esc(v)}</p>`).join('')}` : ''}
    ${r.inspiracion ? `<h2>De dónde viene</h2><p class="nota apagada">${esc(r.inspiracion)}</p>` : ''}
    <div class="acciones">
      <button class="si" data-gusto="si" aria-pressed="${gusto[r.id]?.tipo === 'si'}">Me encantó</button>
      <button class="no" data-gusto="no" aria-pressed="${gusto[r.id]?.tipo === 'no'}">No más</button>
    </div>
    <p class="nota apagada" style="border:none;margin-top:10px">Con "No más" la receta no vuelve a tu menú semanal; con "Me encantó" aparece más seguido. Los cambios se notan desde el próximo menú.</p>`;
}

document.addEventListener('click', async e => {
  const t = e.target.closest('[data-comida]');
  if (t) { estado.comida = t.dataset.comida; document.querySelectorAll('.pestana').forEach(x => x.setAttribute('aria-selected', String(x === t))); pintarLista(); return; }
  const f = e.target.closest('[data-filtro]');
  if (f) { estado.filtro = f.dataset.filtro; pintarFiltros(); pintarLista(); return; }
  const fila = e.target.closest('.fila');
  if (fila) { abrir(fila.dataset.id); return; }
  if (e.target.closest('#cerrar')) { if (desdeEnlace) { volver('fitness.html'); return; } $('vista-detalle').classList.add('oculto'); $('vista-lista').classList.remove('oculto'); pintarLista(); return; }
  if (e.target.closest('#mas')) { porciones = Math.min(12, porciones + 1); pintarDetalle(); return; }
  if (e.target.closest('#menos')) { porciones = Math.max(1, porciones - 1); pintarDetalle(); return; }
  const gb = e.target.closest('[data-gusto]');
  if (gb) {
    const v = gb.dataset.gusto, id = actual.id, antes = gusto[id];
    if (antes) await intentar(() => db.borrar('preferencias', { receta_id: id }));
    if (antes?.tipo === v) delete gusto[id];
    else { await intentar(() => db.guardar('preferencias', { receta_id: id, tipo: v === 'si' ? 'encanta' : 'no_mas' }, ['user_id', 'receta_id'])); gusto[id] = { tipo: v }; }
    pintarDetalle();
  }
});
$('buscar').addEventListener('input', e => { estado.texto = e.target.value; pintarLista(); });

const nD = R.filter(r => r.comida === 'desayuno').length, nC = R.filter(r => r.comida === 'cena').length, nK = R.filter(r => r.comida === 'colacion').length;
$('resumen').textContent = `${R.length} recetas para ti: ${nD} ${TAB.desayuno.toLowerCase()}, ${nC} ${TAB.cena.toLowerCase()} y ${nK} colaciones, con gramos, calorías, proteína y costo de tu porción.${excluidas.length ? ` ${excluidas.length} quedaron fuera por lo que no comes.` : ''}`;
pintarFiltros(); pintarLista();
const pedida = decodeURIComponent(location.hash.slice(1));
if (pedida && R.some(r => r.id === pedida)) {
  desdeEnlace = true;
  const r = R.find(x => x.id === pedida);
  estado.comida = r.comida;
  document.querySelectorAll('.pestana').forEach(x => x.setAttribute('aria-selected', String(x.dataset.comida === r.comida)));
  pintarLista(); abrir(pedida);
}
