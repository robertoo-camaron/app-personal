import { arrancar, $, num, coma, fechaLarga, hoyISO, horaAhora, sumarDias, aMin } from '../comun.js';
import { semana } from '../semana.js';
import { finanzasSemana, habitosDelDia, suenoReciente } from '../resumen.js';
import { consejoDelDia } from '../datos/consejos.js';
import { kcalDelDia } from './fitness-calc.js';

const { perfil: P } = await arrancar();
const hoy = hoyISO(), ahora = aMin(horaAhora());
$('fecha').textContent = `${fechaLarga(hoy)}, ${horaAhora()}`;
const saludo = ahora < 13 * 60 ? 'Buenos días' : ahora < 20 * 60 ? 'Buenas tardes' : 'Buenas noches';
$('saludo').textContent = `${saludo}${P.nombre ? ', ' + P.nombre.split(' ')[0] : ''}.`;
const ctx = {};

const tareas = [
  (async () => {
    const sem = await semana(P);
    const d = kcalDelDia(sem, P, hoy);
    const q = P.metas.kcal - d.kcal;
    $('cFitness').textContent = q >= 0 ? num(q) : '+' + num(-q);
    $('dFitness').textContent = q >= 0 ? 'Calorías que te quedan' : 'Calorías sobre la meta';
    const dia = sem.dias.find(x => x.fecha === hoy);
    const cena = dia?.cena && sem.receta(dia.cena);
    ctx.legumbres = cena?.piezas?.grupo_proteina === 'Legumbres';
  })(),
  (async () => {
    const hs = await habitosDelDia(hoy);
    const faltan = hs.filter(h => !h.hecho).length;
    $('cRec').textContent = hs.length ? faltan : '0';
    $('dRec').textContent = !hs.length ? 'Agrega tus hábitos' : faltan === 0 ? 'Listo por hoy' : faltan === 1 ? 'Tarea que falta hoy' : 'Tareas que faltan hoy';
    ctx.creatina = hs.some(h => /creatina/i.test(h.nombre) && !h.hecho);
  })(),
  (async () => {
    const f = await finanzasSemana(P);
    const q = f.queda;
    const mil = Math.abs(q) >= 1000;
    $('cFin').innerHTML = (q < 0 ? '-' : '') + (mil ? `${num(Math.abs(q) / 1000)}<small> mil</small>` : num(Math.abs(q)));
    $('dFin').textContent = q >= 0 ? 'Lo que te queda de la semana' : 'Pasado de la semana';
    ctx.finanzas = q < f.disponible * 0.2;
  })(),
  (async () => {
    if (!P.sueno.activo) { $('celdaSueno').classList.add('apagada'); $('cSueno').textContent = 'Apagada'; $('cSueno').classList.add('vacia'); $('dSueno').textContent = 'Actívala en ajustes'; $('celdaSueno').href = 'ajustes.html'; return; }
    const xs = await suenoReciente(2);
    const anoche = xs.find(x => x.fecha === hoy) || null;
    if (anoche?.horas_cama) { $('cSueno').innerHTML = `${coma(anoche.horas_cama)}<small> h</small>`; ctx.sueno = anoche.horas_cama < 7; }
    else { $('cSueno').textContent = 'Anotar'; $('cSueno').classList.add('vacia'); $('dSueno').textContent = 'Sin datos de anoche'; }
  })()
];
await Promise.allSettled(tareas).then(rs => rs.forEach(r => r.status === 'rejected' && console.error(r.reason)));
$('frase').textContent = consejoDelDia(hoy, ctx);
