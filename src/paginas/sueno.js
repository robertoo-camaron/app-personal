import { arrancar, $, coma, esc, intentar, hoyISO, sumarDias, fechaLarga, diaSemana, DIAS_CORTO, DIAS_LARGO, aMin, hhmm, horaAhora, mayus } from '../comun.js';
import { db } from '../almacen.js';

const { perfil: P } = await arrancar();
const hoy = hoyISO(), ayer = sumarDias(hoy, -1);
$('sub').textContent = `Del ${DIAS_LARGO[diaSemana(ayer)]} ${+ayer.slice(8)} al ${DIAS_LARGO[diaSemana(hoy)]} ${+hoy.slice(8)}. Horas en cama${P.sueno.modoDormir ? ' según el modo Dormir del iPhone' : ''}.`;
let noches = [];
const HAB = [aMin(P.sueno.acostarse), aMin(P.sueno.despertar)];
const horas = (a, b) => ((b - a + 1440) % 1440) / 60;
const nocheHoy = () => noches.find(n => n.fecha === hoy);

async function cargar() { noches = await db.listar('sueno', { gte: { fecha: sumarDias(hoy, -27) }, orden: 'fecha' }); }

function pintarAnoche() {
  const n = nocheHoy();
  if (n?.horas_cama) {
    $('horasAnoche').innerHTML = `${coma(n.horas_cama)}<small> h</small>`;
    $('horasTxt').innerHTML = n.acostarse ? `Te acostaste <b>${n.acostarse}</b><br>Te levantaste <b>${n.levantarse}</b>` : '';
    $('fuenteTxt').textContent = n.origen === 'atajo' ? `Llegó hoy desde el atajo.` : 'Anotado a mano.';
  } else {
    $('horasAnoche').innerHTML = '–'; $('horasTxt').textContent = 'Sin datos de anoche';
    $('fuenteTxt').textContent = P.sueno.modoDormir ? 'Todavía no llega el dato de hoy.' : 'Anota a qué hora te acostaste y te levantaste.';
  }
  const sem = noches.filter(x => x.fecha > sumarDias(hoy, -7) && x.horas_cama);
  $('comparar').innerHTML = sem.length > 1 ? `Tu promedio de la semana es <b>${coma(sem.reduce((t, x) => t + +x.horas_cama, 0) / sem.length)} h</b> en cama. Sin reloj, el teléfono sabe cuándo te acostaste y te levantaste, no cuánto dormiste de verdad.` : '';
}
const ESCALA = ['Muy mal', 'Mal', 'Normal', 'Bien', 'Muy bien'];
function pintarEscala() {
  const n = nocheHoy(), animo = n?.nota ? n.nota - 1 : null;
  $('escala').innerHTML = ESCALA.map((t, i) => `<button data-animo="${i}" aria-pressed="${animo === i}"><i style="height:${6 + i * 4}px"></i>${t}</button>`).join('');
  $('escalaTxt').textContent = animo === null ? 'Un toque y listo. Puedes cambiarlo durante el día.' : `Anotado: ${ESCALA[animo].toLowerCase()}. Puedes cambiarlo durante el día.`;
}
function pintarSemana() {
  const dias = Array.from({ length: 7 }, (_, k) => sumarDias(hoy, k - 6));
  const W = 342, H = 196, L = 38, R = 64, T = 18, B = 22;
  const lista = dias.map(f => noches.find(n => n.fecha === f));
  const acs = lista.filter(n => n?.acostarse).map(n => { const m = aMin(n.acostarse); return m > 720 ? m - 1440 : m; });
  const lvs = lista.filter(n => n?.levantarse).map(n => aMin(n.levantarse));
  const habA = HAB[0] > 720 ? HAB[0] - 1440 : HAB[0];
  const A0 = Math.floor((Math.min(habA, ...acs) - 30) / 60) * 60, A1 = Math.ceil((Math.max(HAB[1], ...lvs) + 30) / 60) * 60;
  const x = m => L + (W - L - R) * (m - A0) / (A1 - A0);
  const fila = (H - T - B) / 7;
  let g = `<rect x="${x(habA)}" y="${T - 6}" width="${x(HAB[1]) - x(habA)}" height="${H - T - B + 6}" fill="#d9d2c3" fill-opacity=".05"/>`;
  g += `<text x="${x(habA)}" y="${T - 9}" font-size="10" fill="#7c786f">habitual ${hhmm(HAB[0])} a ${hhmm(HAB[1])}</text><text x="${W}" y="${T - 9}" text-anchor="end" font-size="10" fill="#7c786f">nota</text>`;
  const pasoH = (A1 - A0) > 720 ? 240 : 180;
  for (let m = Math.ceil(A0 / pasoH) * pasoH; m <= A1; m += pasoH) g += `<line x1="${x(m)}" x2="${x(m)}" y1="${T}" y2="${H - B}" stroke="#34322d"/><text x="${x(m)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="#7c786f">${hhmm(m)}</text>`;
  dias.forEach((f, i) => {
    const n = lista[i], y = T + fila * i + fila / 2, ult = i === 6;
    g += `<text x="0" y="${y + 4}" font-size="11" fill="${ult ? '#e8e4dc' : '#7c786f'}">${DIAS_CORTO[diaSemana(f)]} ${+f.slice(8)}</text>`;
    if (n?.acostarse && n?.levantarse) {
      let a = aMin(n.acostarse); if (a > 720) a -= 1440;
      g += `<rect x="${x(a)}" y="${y - 5}" width="${Math.max(2, x(aMin(n.levantarse)) - x(a))}" height="10" fill="#d9d2c3" fill-opacity="${ult ? 1 : 0.55}"/>`;
    }
    if (n?.horas_cama) g += `<text x="${W - 28}" y="${y + 4}" text-anchor="end" font-size="11" fill="${n.horas_cama >= 7 ? '#e8e4dc' : '#7c786f'}">${coma(n.horas_cama)} h</text>`;
    for (let k = 0; k < 5; k++) g += `<rect x="${W - 22 + k * 4.6}" y="${y - 4}" width="3" height="8" fill="${n?.nota && k < n.nota ? '#d9d2c3' : '#34322d'}"/>`;
  });
  $('semana').innerHTML = g;
  const conNota = noches.filter(n => n.nota && n.horas_cama);
  const largo = conNota.filter(n => n.horas_cama >= 7), corto = conNota.filter(n => n.horas_cama < 7);
  const prom = xs => xs.length ? coma(xs.reduce((t, n) => t + n.nota, 0) / xs.length) : '–';
  $('dos').innerHTML = conNota.length >= 3 ? `
    <div><small>Noches de 7 h o más</small><p>${prom(largo)}<span> de nota</span></p><em>en promedio, ${largo.length} ${largo.length === 1 ? 'noche' : 'noches'}</em></div>
    <div><small>Noches de menos de 7 h</small><p>${prom(corto)}<span> de nota</span></p><em>en promedio, ${corto.length} ${corto.length === 1 ? 'noche' : 'noches'}</em></div>` : '';
  if (acs.length >= 2) {
    const dif = Math.max(...acs) - Math.min(...acs);
    $('notaSemana').textContent = `La franja clara es tu horario habitual. Te acostaste entre las ${hhmm(Math.min(...acs))} y las ${hhmm(Math.max(...acs))}: ${Math.floor(dif / 60)} h ${dif % 60} min de diferencia. Mientras más parecida la hora, más fácil se duerme.`;
  } else $('notaSemana').textContent = 'La franja clara es tu horario habitual, el que pusiste al configurar la app.';
}
async function pintarCruces() {
  const out = [];
  try {
    const menus = await db.listar('menus', { gte: { semana: sumarDias(hoy, -13) } });
    const cena = menus.map(m => m.estado?.comido?.[ayer]?.cena).find(Boolean);
    const n = nocheHoy();
    if (cena?.hora && n?.acostarse) {
      const d = (aMin(n.acostarse) - aMin(cena.hora) + 1440) % 1440;
      out.push(`<div class="cruce"><i class="marca" style="background:var(--fitness)"></i><div style="flex:1">Cenaste a las ${cena.hora}<small>${Math.floor(d / 60)} horas antes de acostarte. Cenar dos a tres horas antes suele ayudar.</small></div><b>${Math.floor(d / 60)} h ${String(d % 60).padStart(2, '0')}</b></div>`);
    }
    const ej = await db.listar('ejercicios', { gte: { fecha: sumarDias(hoy, -28) } });
    const tras = noches.filter(x => x.nota && ej.some(e => e.fecha === sumarDias(x.fecha, -1)));
    if (tras.length >= 3) {
      const p = tras.reduce((t, x) => t + x.nota, 0) / tras.length;
      out.push(`<div class="cruce"><i class="marca" style="background:var(--fitness)"></i><div style="flex:1">Después de los días que entrenas<small>Tu nota de la mañana promedia ${coma(p)} (${tras.length} noches).</small></div><b>${coma(p)}</b></div>`);
    }
  } catch (e) { console.error(e); }
  $('cruces').innerHTML = out.join('');
  $('secCruces').classList.toggle('oculto', !out.length);
}

document.addEventListener('click', async e => {
  const a = e.target.closest('[data-animo]');
  if (a) {
    const nota = +a.dataset.animo + 1;
    const f = await intentar(() => db.guardar('sueno', { fecha: hoy, nota }, ['user_id', 'fecha']));
    noches = noches.filter(n => n.fecha !== hoy).concat({ ...(nocheHoy() || {}), ...f });
    pintarEscala(); pintarSemana(); return;
  }
  if (e.target.closest('#aMano')) {
    const n = nocheHoy();
    $('hAcoste').value = n?.acostarse || P.sueno.acostarse; $('hLevante').value = n?.levantarse || horaAhora();
    $('formMano').classList.toggle('oculto'); return;
  }
  if (e.target.closest('#guardarMano')) {
    const a = $('hAcoste').value, b = $('hLevante').value;
    if (!a || !b) return;
    const f = await intentar(() => db.guardar('sueno', { fecha: hoy, acostarse: a, levantarse: b, horas_cama: Math.round(horas(aMin(a), aMin(b)) * 100) / 100, origen: 'app' }, ['user_id', 'fecha']), 'Anotado');
    noches = noches.filter(n => n.fecha !== hoy).concat(f).sort((x, y) => x.fecha < y.fecha ? -1 : 1);
    $('formMano').classList.add('oculto'); pintarAnoche(); pintarSemana(); pintarCruces();
  }
});
if (!/iPhone|iPad/.test(navigator.userAgent) || !P.sueno.modoDormir) $('actualizar').classList.add('oculto');

await cargar();
pintarAnoche(); pintarEscala(); pintarSemana(); pintarCruces();
