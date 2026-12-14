// Frecuencias de hábitos y tareas. Sin dependencias: lo usan la app y el script de avisos (Node).
// f = { tipo: 'diario' } | { tipo: 'varias', veces: 8 } | { tipo: 'dias', dias: [1,4,6] } (0 = domingo)
//   | { tipo: 'semanal', dia: 1 } | { tipo: 'cada', n: 3, desde: '2026-12-14' } | { tipo: 'mensual', dia: 5 }
//   | { tipo: 'una_vez', fecha: '2026-12-18' }
export const FRECUENCIAS = [
  ['varias', 'Varias veces al día'], ['diario', 'Todos los días'], ['dias', 'Algunos días de la semana'],
  ['semanal', 'Una vez a la semana'], ['cada', 'Cada cierto número de días'], ['mensual', 'Una vez al mes'], ['una_vez', 'Una sola vez, con fecha']
];
export const MOMENTOS = ['Mañana', 'Durante el día', 'Tarde', 'Noche'];
const NOM = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const ORDEN = [1, 2, 3, 4, 5, 6, 0];
const dia = s => new Date(s + 'T12:00:00');

export function textoFrecuencia(f = { tipo: 'diario' }) {
  switch (f.tipo) {
    case 'varias': return `Varias veces al día, ${f.veces || 8} veces`;
    case 'dias': { const d = ORDEN.filter(x => (f.dias || []).includes(x)).map(x => NOM[x]); return d.length ? 'Algunos días: ' + (d.length > 1 ? d.slice(0, -1).join(', ') + ' y ' + d[d.length - 1] : d[0]) : 'Algunos días'; }
    case 'semanal': return 'Una vez a la semana' + (f.dia != null ? ', los ' + NOM[f.dia] : '');
    case 'cada': return `Cada ${f.n || 3} días`;
    case 'mensual': return 'Una vez al mes' + (f.dia ? `, el día ${f.dia}` : '');
    case 'una_vez': return f.fecha ? 'El ' + dia(f.fecha).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Una vez';
    default: return 'Todos los días';
  }
}

// ¿Toca este día? Para 'cada', 'semanal' sin día y 'mensual' sin día se mira cuándo se hizo por última vez.
export function toca(f = { tipo: 'diario' }, fecha, ultimoHecho = null) {
  const d = dia(fecha), dow = d.getDay();
  const entre = (a, b) => Math.round((dia(b) - dia(a)) / 86400000);
  switch (f.tipo) {
    case 'dias': return (f.dias || []).includes(dow);
    case 'semanal': return f.dia != null ? dow === f.dia : !ultimoHecho || entre(ultimoHecho, fecha) >= 7 || ultimoHecho === fecha;
    case 'cada': {
      if (ultimoHecho && ultimoHecho !== fecha) return entre(ultimoHecho, fecha) >= (f.n || 3);
      if (ultimoHecho === fecha) return true;
      return f.desde ? entre(f.desde, fecha) >= 0 && entre(f.desde, fecha) % (f.n || 3) === 0 : true;
    }
    case 'mensual': return f.dia ? d.getDate() === f.dia : !ultimoHecho || entre(ultimoHecho, fecha) >= 28 || ultimoHecho === fecha;
    case 'una_vez': return f.fecha === fecha;
    default: return true;
  }
}
export const vecesMeta = f => f?.tipo === 'varias' ? (f.veces || 8) : 1;

// Momento del día sugerido para hábitos comunes (se puede cambiar en recordatorios).
const MANANA = /cama|desayun|creatina|vitamina|suplement|planificar el día|regar/i;
const NOCHE = /dientes|hilo|acostar|loza|basura|gastos|cenar|leer|piel/i;
const TARDE = /ejercicio|caminar|estirar|pasear|arena|mascota|estudiar|idioma/i;
export const momentoSugerido = n => MANANA.test(n) ? 'Mañana' : NOCHE.test(n) ? 'Noche' : TARDE.test(n) ? 'Tarde' : 'Durante el día';
export const zonaSugerida = n => /creatina|ejercicio|caminar|estirar|pesarse|desayun|cenar|agua/i.test(n) ? 'Fitness' : /gasto|presupuesto|cuenta|ahorro|pagar/i.test(n) ? 'Finanzas' : /acostar|dormir/i.test(n) ? 'Sueño' : null;
