// Lo comido en un día según el menú y lo marcado (menus.estado.comido[fecha][comida]).
export function comidasDelDia(sem, P, fecha) {
  const dia = sem.dias.find(d => d.fecha === fecha);
  const marcado = sem.estado.comido[fecha] || {};
  const out = [];
  for (const p of dia?.platos || []) {
    const r = sem.receta(p.id); if (!r) continue;
    const por = sem.porcion(r, p.tipo), m = marcado[p.clave];
    out.push({ tipo: p.tipo, clave: p.clave, etiqueta: p.nombre, sobra: p.sobra, dia, receta: r, kcal: m?.otra ? m.otra.kcal : por.kcal, prot: m?.otra ? m.otra.prot : por.prot, costo: m?.otra ? 0 : por.costo,
      nombre: m?.otra ? m.otra.nombre : r.nombre, hecha: !!m, hora: m?.hora, otra: !!m?.otra });
  }
  return out;
}
export function kcalDelDia(sem, P, fecha) {
  const xs = comidasDelDia(sem, P, fecha).filter(c => c.hecha);
  return { kcal: xs.reduce((t, c) => t + c.kcal, 0), prot: xs.reduce((t, c) => t + c.prot, 0) };
}

// Ajuste de calorías según el promedio semanal de peso (ver decisiones: sin ajuste las primeras 3 semanas;
// ritmo buscado 0,25 a 0,75 kg por semana al bajar; ±150 kcal sugerido, la proteína no se toca, nunca bajo 2.000 sin revisar).
export function analizarPeso(pesos, objetivo) {
  const porSemana = {};
  for (const p of pesos) {
    const d = new Date(p.fecha + 'T12:00:00'); const l = new Date(d); l.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const k = l.toISOString().slice(0, 10); (porSemana[k] ??= []).push(+p.kg);
  }
  const semanas = Object.entries(porSemana).sort().map(([s, v]) => ({ semana: s, prom: v.reduce((a, b) => a + b) / v.length, n: v.length }));
  const res = { semanas, pendiente: 0, sugerencia: null, texto: '' };
  if (semanas.length < 2) { res.texto = semanas.length ? 'Con dos semanas de pesajes ya se ve la tendencia.' : 'Anota tu peso en ayunas, idealmente 3 veces por semana.'; return res; }
  const xs = semanas.map((_, i) => i), ys = semanas.map(s => s.prom), m = xs.length;
  const mx = xs.reduce((a, b) => a + b) / m, my = ys.reduce((a, b) => a + b) / m;
  res.pendiente = xs.reduce((t, x, i) => t + (x - mx) * (ys[i] - my), 0) / xs.reduce((t, x) => t + (x - mx) ** 2, 0) || 0;
  res.mx = mx; res.my = my;
  const pocos = semanas.slice(-3).every(s => s.n < 2);
  const minimo = pocos ? 4 : 3; // con un solo pesaje por semana se espera más
  const baja = -res.pendiente;
  const quiereBajar = objetivo === 'bajar' || objetivo === 'musculo';
  if (semanas.length < minimo) { res.texto = `Faltan ${minimo - semanas.length} ${minimo - semanas.length === 1 ? 'semana' : 'semanas'} de pesajes antes de sugerir cambios: al principio se pierde agua y el dato engaña.`; return res; }
  if (quiereBajar) {
    if (baja < 0.25) { res.sugerencia = -150; res.texto = 'Vas más lento que el ritmo buscado (0,25 a 0,75 kg por semana). Te sugerimos <b>bajar 150 kcal</b> de grasa o carbohidrato, sin tocar la proteína.'; }
    else if (baja > 1) { res.sugerencia = +150; res.texto = 'Vas más rápido de lo buscado. Te sugerimos <b>subir 150 kcal</b> para no perder músculo.'; }
    else res.texto = 'Vas <b>dentro del ritmo buscado</b>. No hay que cambiar nada.';
  } else if (objetivo === 'subir') {
    if (res.pendiente < 0.1) { res.sugerencia = +150; res.texto = 'Tu peso casi no sube. Te sugerimos <b>subir 150 kcal</b>.'; }
    else if (res.pendiente > 0.5) { res.sugerencia = -150; res.texto = 'Estás subiendo rápido. Te sugerimos <b>bajar 150 kcal</b>.'; }
    else res.texto = 'Vas <b>dentro del ritmo buscado</b>.';
  } else {
    if (Math.abs(res.pendiente) > 0.3) { res.sugerencia = res.pendiente > 0 ? -150 : +150; res.texto = `Tu peso ${res.pendiente > 0 ? 'sube' : 'baja'} más de lo esperado para mantener. Te sugerimos <b>${res.pendiente > 0 ? 'bajar' : 'subir'} 150 kcal</b>.`; }
    else res.texto = 'Tu peso se mantiene. No hay que cambiar nada.';
  }
  return res;
}
