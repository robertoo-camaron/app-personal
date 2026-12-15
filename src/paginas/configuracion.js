// Configuración inicial (y edición de cada paso desde Ajustes: configuracion.html#paso=id).
// Todo lo que se elige aquí queda en perfiles.config y mueve el menú, el recetario, finanzas, avisos y sueño.
import { arrancar, guardarPerfil, $, fmt, esc, aviso, volver, hoyISO, lunesDe } from '../comun.js';
import { db } from '../almacen.js';
import { PERFIL_BASE, completarPerfil, calcularMetas, OBJETIVOS, ACTIVIDAD, ALERGIAS, DIETAS, NO_ME_GUSTA, ESTILOS, EQUIPO, CANALES,
  SUPERMERCADOS, DESPENSA, porcionesHogar, presupuestoComida, repartoSemana } from '../perfil.js';
import { FRECUENCIAS, textoFrecuencia, momentoSugerido, zonaSugerida } from '../habitos.js';
import { semana, firmaMenu } from '../semana.js';
import { activarAvisos, avisosDisponibles } from '../avisos.js';

const { usuario: U, perfil: existente } = await arrancar({ necesitaPerfil: false });
const P = existente || completarPerfil({});
const firmaAntes = firmaMenu(P);
const editarPaso = new URLSearchParams(location.hash.slice(1)).get('paso');
const Z = { fitness: 'var(--fitness)', rec: 'var(--recordatorios)', fin: 'var(--finanzas)', sueno: 'var(--sueno)' };

// ---------------------------------------------------------------- acceso por ruta ("comida.canal")
const leer = r => r.split('.').reduce((o, k) => o?.[k], P);
function escribir(r, v) { const ks = r.split('.'); const ult = ks.pop(); ks.reduce((o, k) => o[k] ??= {}, P)[ult] = v; }
const pres = b => `aria-pressed="${b}"`;
const op = (ruta, v, t, s) => `<button class="op" data-uno="${ruta}" data-v='${JSON.stringify(v)}' ${pres(leer(ruta) === v)}><span>${t}</span>${s ? `<small>${s}</small>` : ''}</button>`;
const opVarios = (ruta, v, t, s) => `<button class="op" data-varios="${ruta}" data-v='${JSON.stringify(v)}' ${pres((leer(ruta) || []).includes(v))}><span>${t}</span>${s ? `<small>${s}</small>` : ''}</button>`;
const chip = (ruta, v, t, clase = '') => `<button class="chip ${clase}" data-varios="${ruta}" data-v='${JSON.stringify(v)}' ${pres((leer(ruta) || []).includes(v))}>${t}</button>`;
const campoNum = (ruta, label, unidad, modo = 'numeric') => `<div class="campo"><label for="${ruta}">${label}</label><span><input id="${ruta}" data-ruta="${ruta}" data-tipo="num" type="text" inputmode="${modo}" placeholder="—" value="${leer(ruta) ?? ''}"> <span class="unidad">${unidad}</span></span></div>`;

// ---------------------------------------------------------------- hábitos (catálogo amplio, nada elegido)
const CATALOGO = {
  'Más comunes': ['Hacer la cama', 'Tomar agua', 'Lavar la loza', 'Sacar la basura', 'Barrer', 'Limpiar el baño', 'Lavar ropa', 'Cambiar sábanas', 'Hacer ejercicio', 'Tomar medicamentos', 'Leer', 'Regar plantas'],
  'Casa': ['Hacer la cama', 'Lavar la loza', 'Sacar la basura', 'Barrer', 'Trapear', 'Aspirar', 'Limpiar el baño', 'Limpiar la cocina', 'Limpiar superficies', 'Limpiar el refrigerador', 'Limpiar el horno o microondas', 'Lavar ropa', 'Guardar la ropa', 'Planchar', 'Ordenar el clóset', 'Cambiar sábanas', 'Limpiar vidrios', 'Hacer las compras', 'Revisar la despensa'],
  'Cuidado personal': ['Lavarse los dientes', 'Usar hilo dental', 'Ducharse', 'Cuidado de la piel', 'Cortarse las uñas', 'Cortarse el pelo', 'Afeitarse', 'Acostarse a la misma hora'],
  'Salud': ['Tomar agua', 'Tomar medicamentos', 'Tomar vitaminas o suplementos', 'Tomar creatina', 'Hacer ejercicio', 'Caminar', 'Estirar', 'Meditar', 'Pesarse', 'Control médico'],
  'Mascotas y plantas': ['Dar comida a la mascota', 'Cambiar el agua de la mascota', 'Limpiar el arenero', 'Pasear al perro', 'Bañar a la mascota', 'Desparasitar', 'Regar plantas', 'Abonar plantas'],
  'Estudio y trabajo': ['Estudiar', 'Leer', 'Revisar el correo', 'Planificar el día', 'Planificar la semana', 'Practicar un idioma', 'Ordenar el escritorio'],
  'Dinero': ['Anotar los gastos del día', 'Revisar el presupuesto', 'Pagar cuentas', 'Separar ahorro', 'Revisar la cuenta del banco']
};
const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], DOW = [1, 2, 3, 4, 5, 6, 0];
let tabActual = 'Más comunes', abierto = null, busqueda = '';
const habitos = new Map((P.habitos || []).map(h => [h.nombre, h]));
const SUGERENCIAS_GASTO = ['Transporte', 'Bencina', 'Celular', 'Internet', 'Salidas', 'Delivery', 'Café', 'Suscripciones', 'Gimnasio', 'Mascota', 'Cigarrillos', 'Cuotas', 'Colegio', 'Remedios', 'Regalos', 'Arriendo', 'Cuentas de la casa'];

// ---------------------------------------------------------------- pasos
const metasHTML = () => {
  const c = calcularMetas(P.cuerpo);
  if (!P.metas.manual && c) Object.assign(P.metas, c);
  if (!P.metas.kcal) return `<p class="nota-campo">Con edad, estatura, peso y objetivo calculamos tus calorías y tu proteína.</p>`;
  return `<p class="sub-titulo">Tu meta diaria ${P.metas.manual ? '(la pusiste tú)' : '(calculada)'}</p>
    <div class="metas"><div><small>Calorías</small><input data-meta="kcal" inputmode="numeric" value="${P.metas.kcal}" aria-label="Calorías al día"></div>
    <div><small>Proteína, g</small><input data-meta="prot" inputmode="numeric" value="${P.metas.prot}" aria-label="Proteína al día en gramos"></div></div>
    <p class="nota-campo">Si un nutricionista te dio otros números, cámbialos aquí. ${P.metas.manual ? '<button class="omitir" data-recalcular style="padding:0">Volver a calcular</button>' : ''}</p>`;
};
const pasos = [
  { id: 'cuerpo', zona: 'fitness', nombre: 'Tu cuerpo', req: true, titulo: 'Partamos por ti',
    ayuda: 'Con esto calculamos tus calorías y tu proteína diaria.',
    valido: () => P.nombre && P.cuerpo.edad && P.cuerpo.estatura && P.cuerpo.peso && P.cuerpo.objetivo,
    html: () => `
      <div class="campo"><label for="nombre">Tu nombre</label><input class="texto" id="nombre" data-ruta="nombre" placeholder="Cómo te saludamos" value="${esc(P.nombre)}"></div>
      ${campoNum('cuerpo.edad', 'Edad', 'años')}${campoNum('cuerpo.estatura', 'Estatura', 'cm', 'decimal')}${campoNum('cuerpo.peso', 'Peso', 'kg', 'decimal')}
      <p class="sub-titulo">Sexo, para la fórmula de calorías</p>
      <div class="grilla">${op('cuerpo.sexo', 'hombre', 'Hombre')}${op('cuerpo.sexo', 'mujer', 'Mujer')}</div>
      <p class="sub-titulo">Tu objetivo</p>
      <div class="lista">${Object.entries(OBJETIVOS).map(([k, o]) => op('cuerpo.objetivo', k, o.t)).join('')}</div>
      <p class="sub-titulo">Tu actividad</p>
      <div class="lista">${Object.entries(ACTIVIDAD).map(([k, a]) => op('cuerpo.actividad', k, a[0], a[1])).join('')}</div>
      <div data-metas>${metasHTML()}</div>` },

  { id: 'compras', zona: 'fitness', nombre: 'Comida', req: true, titulo: '¿Dónde compras?', ayuda: 'Así usamos los precios de cada lugar.',
    valido: () => !!P.comida.canal,
    html: () => `<div class="lista">${CANALES.map(([k, t, s]) => op('comida.canal', k, t, s)).join('')}</div>
      <p class="sub-titulo">Si usas súper, ¿cuál?</p>
      <div class="chips">${SUPERMERCADOS.map(s => chip('comida.supermercados', s, s, 'positivo')).join('')}</div>` },

  { id: 'personas', zona: 'fitness', nombre: 'Comida', req: true, titulo: '¿Quiénes comen?', ayuda: 'Cada receta se ajusta sola al número de porciones.',
    valido: () => P.comida.adultos >= 1,
    html: () => `
      <div class="persona"><div><p>Adultos, contándote</p><small>Porción de adulto</small></div>
        <div class="paso-num"><button data-menos="comida.adultos" aria-label="Menos adultos">−</button><output>${P.comida.adultos}</output><button data-mas="comida.adultos" aria-label="Más adultos">+</button></div></div>
      <div class="persona"><div><p>Niños</p><small>Porción de niño, sin picante en la olla</small></div>
        <div class="paso-num"><button data-menos="comida.ninos" aria-label="Menos niños">−</button><output>${P.comida.ninos}</output><button data-mas="comida.ninos" aria-label="Más niños">+</button></div></div>
      <p class="nota-campo">Cada persona que use la app tiene su propia cuenta, su menú y su lista. Aquí cuentas a quienes comen de tu olla sin usar la app.</p>` },

  { id: 'comidas', zona: 'fitness', nombre: 'Comida', req: true, titulo: '¿Qué comidas planificamos?', ayuda: 'Solo armamos las que marques.',
    valido: () => P.comida.comidas.length > 0,
    html: () => `<div class="lista">${opVarios('comida.comidas', 'desayuno', 'Desayuno', 'Rápido y repetible')}${opVarios('comida.comidas', 'almuerzo', 'Almuerzo', 'Plato de fondo, distinto a la cena del día')}${opVarios('comida.comidas', 'once', 'Once', 'Más liviana que el desayuno')}${opVarios('comida.comidas', 'cena', 'Cena', 'La comida principal del día; si almuerzas en casa, sirve igual')}</div>
      <div class="persona" style="margin-top:14px"><div><p>Colaciones al día</p><small>Algo chico entre comidas, sin cocinar o casi</small></div>
        <div class="paso-num"><button data-menos="comida.colaciones" aria-label="Menos colaciones">−</button><output>${P.comida.colaciones || 0}</output><button data-mas="comida.colaciones" aria-label="Más colaciones">+</button></div></div>
      <div class="campo" style="margin-top:14px"><label for="cenaAntes">Cenar antes de las</label><input id="cenaAntes" type="time" data-ruta="comida.cenaAntes" value="${P.comida.cenaAntes}" style="width:110px;font-size:20px"></div>
      <p class="nota-campo">Tu meta del día se reparte entre las comidas que marques: mientras más veces comas, más chico es cada plato. Las que no marques, se asume que las comes fuera.</p>` },

  { id: 'cocina', zona: 'fitness', nombre: 'Comida', req: false, titulo: '¿Qué días cocinas?', ayuda: 'Los otros días comes lo que dejaste preparado.',
    aviso: 'Sin tus días de cocina, el menú asume que cocinas todos los días.',
    html: () => `<div class="dias">${DIAS.map((d, k) => `<button class="dia" data-varios="comida.diasCocina" data-v="${DOW[k]}" ${pres(P.comida.diasCocina.includes(DOW[k]))} aria-label="${['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'][k]}">${d}</button>`).join('')}</div>
      <p class="nota-campo">Una cena cocinada alcanza para ese día y el siguiente (nunca tres noches seguidas).</p>` },

  { id: 'equipo', zona: 'fitness', nombre: 'Comida', req: false, titulo: '¿Qué hay en tu cocina?', ayuda: 'Solo te proponemos recetas que puedas hacer.',
    aviso: 'Sin esto, algunas recetas pueden pedir algo que no tienes.',
    antes: () => { if (!P.comida.equipo) P.comida.equipo = []; },
    html: () => `<div class="grilla">${EQUIPO.map(([k, t]) => opVarios('comida.equipo', k, t)).join('')}</div>` },

  { id: 'estilo', zona: 'fitness', nombre: 'Comida', req: false, titulo: '¿Qué estilo de comida?', ayuda: 'Puedes marcar varios. Esos platos salen más seguido.',
    aviso: 'Sin un estilo, el menú mezcla de todo un poco.',
    html: () => `<div class="grilla">${ESTILOS.map(([k, t, s]) => opVarios('comida.estilos', k, t, s)).join('')}</div>` },

  { id: 'alergias', zona: 'fitness', nombre: 'Comida', req: true, titulo: '¿Alguna alergia o dieta?', ayuda: 'Esto nunca entra a tu menú. Si no tienes, marca "Ninguna".',
    valido: () => P.comida.alergias.length > 0 || P.comida._sinAlergias || P.comida.dietas.length > 0,
    html: () => `<div class="chips"><button class="chip positivo" data-ninguna="comida.alergias" ${pres(!!P.comida._sinAlergias && !P.comida.alergias.length)}>Ninguna</button>${ALERGIAS.map(([k, t]) => chip('comida.alergias', k, t)).join('')}</div>
      <p class="sub-titulo">Dieta</p><div class="chips">${DIETAS.map(([k, t]) => chip('comida.dietas', k, t, 'positivo')).join('')}</div>
      <p class="nota-campo">Si una receta trae algo que no puedes comer, la cambiamos por un reemplazo con la misma proteína; solo sale si ese ingrediente es el corazón del plato.</p>` },

  { id: 'gustos', zona: 'fitness', nombre: 'Comida', req: false, titulo: '¿Qué no te gusta?', ayuda: 'Lo dejamos fuera de todos los planes.',
    aviso: 'Sin esto, puede aparecer algo que no te gusta. Lo puedes cambiar después.',
    html: () => `<div class="chips">${NO_ME_GUSTA.map(([k, t]) => chip('comida.noMeGusta', k, t)).join('')}</div>` },

  { id: 'despensa', zona: 'fitness', nombre: 'Comida', req: false, titulo: '¿Qué tienes en casa?', ayuda: 'Eso no entra a la lista de compras esta semana.',
    aviso: 'Sin esto, la lista puede incluir algo que ya tienes.',
    antes: () => { if (P.comida.despensa?.semana !== lunesDe(hoyISO())) P.comida.despensa = { semana: lunesDe(hoyISO()), items: [] }; },
    html: () => `<div class="chips">${Object.keys(DESPENSA).map(k => chip('comida.despensa.items', k, k, 'positivo')).join('')}</div>` },

  { id: 'habitos', zona: 'rec', nombre: 'Recordatorios', req: false, tipo: 'habitos', titulo: 'Tus hábitos y tareas',
    ayuda: 'Elige de la lista lo que haces y dinos cada cuánto. Si no está, escríbelo.',
    aviso: 'Sin hábitos, la zona de recordatorios queda vacía hasta que agregues alguno.' },

  { id: 'presupuesto', zona: 'fin', nombre: 'Finanzas', req: true, tipo: 'presupuesto', titulo: 'Tu plata de la semana',
    ayuda: 'Lo que tienes cada semana para comida, transporte y lo demás. Puedes escribirlo o mover la barra.',
    valido: () => P.finanzas.presupuesto >= 1000,
    html: () => `
      <div class="monto"><span>$</span><input id="montoInput" inputmode="numeric" aria-label="Plata de la semana" value="${(P.finanzas.presupuesto || '').toLocaleString('es-CL')}" placeholder="0"></div>
      <p class="por-semana">por semana</p>
      <input type="range" id="rango" min="20000" max="1000000" step="5000" value="${P.finanzas.presupuesto || 70000}" aria-label="Plata de la semana">
      <div class="rango"><span>$20.000</span><span>$1.000.000 o más</span></div>
      <p class="sub-titulo">¿Cuánto quieres separar apenas te llegue?</p>
      <div class="grilla">${[5, 10, 15, 0].map(v => op('finanzas.ahorroPct', v, v ? v + '%' : 'Nada por ahora')).join('')}</div>` },

  { id: 'comida-plata', zona: 'fitness', nombre: 'Finanzas', req: true, tipo: 'comida', titulo: '¿Cuánto para comida?',
    ayuda: 'El menú se arma para caber aquí. Si no alcanza para tu meta de proteína, te mostramos opciones; nunca la bajamos sin preguntarte.',
    valido: () => P.comida.presupuesto >= 5000,
    antes: () => { if (!P.comida.presupuesto) P.comida.presupuesto = presupuestoComida(P); },
    html: () => `
      <div class="monto"><span>$</span><input id="comidaInput" inputmode="numeric" aria-label="Comida por semana" value="${(P.comida.presupuesto || '').toLocaleString('es-CL')}"></div>
      <p class="por-semana">por semana, para ${porcionesHogar(P) <= 1 ? 'ti' : porcionesHogar(P).toLocaleString('es-CL') + ' porciones'}</p>
      <input type="range" id="rangoComida" min="10000" max="300000" step="1000" value="${P.comida.presupuesto}" aria-label="Comida por semana">
      <p class="nota-campo">Con precios de diciembre 2026, un menú con 160 g de proteína al día para una persona sale cerca de $34.000 a la semana; más plata da más variedad.</p>` },

  { id: 'gastos', zona: 'fin', nombre: 'Finanzas', req: false, tipo: 'gastos', titulo: '¿En qué más se va tu semana?',
    ayuda: 'Agrega lo que gastas cada semana fuera de la comida, con un monto aproximado. Solo tú lo ves.',
    aviso: 'Sin esto, no sabremos cuánto te queda libre de verdad.' },

  { id: 'sueno', zona: 'sueno', nombre: 'Sueño', req: false, titulo: '¿Cómo es tu día?', ayuda: 'Para que los avisos lleguen cuando estás despierto.',
    aviso: 'Sin tu horario, los avisos usan uno genérico y el análisis de sueño no es personalizado.',
    html: () => `
      <div class="campo"><label for="ocup">A qué te dedicas</label><input id="ocup" class="texto" data-ruta="sueno.ocupacion" placeholder="Escribe aquí" value="${esc(P.sueno.ocupacion)}" style="font-size:16px"></div>
      <div class="campo"><label for="dormir">Te acuestas, más o menos</label><input id="dormir" type="time" data-ruta="sueno.acostarse" value="${P.sueno.acostarse}" style="width:110px"></div>
      <div class="campo"><label for="desp">Despiertas, más o menos</label><input id="desp" type="time" data-ruta="sueno.despertar" value="${P.sueno.despertar}" style="width:110px"></div>
      <div class="interruptor"><div><p>Usar el modo Dormir del iPhone</p><small>Al apagar la alarma, un atajo manda tus horas en cama. Se instala después desde Ajustes</small></div>
        <button class="switch" data-sw="sueno.modoDormir" ${pres(P.sueno.modoDormir)} aria-label="Usar el modo Dormir del iPhone"></button></div>
      <div class="interruptor" style="margin-top:0;border-top:none"><div><p>Zona de sueño</p><small>Apágala si no la vas a usar; el inicio la oculta</small></div>
        <button class="switch" data-sw="sueno.activo" ${pres(P.sueno.activo)} aria-label="Zona de sueño activa"></button></div>` },

  { id: 'listo', zona: 'fitness', nombre: 'Listo', tipo: 'carga', titulo: 'Armando tu semana', ayuda: 'Esto toma unos segundos.' }
];

let i = 0;
if (editarPaso) { const k = pasos.findIndex(p => p.id === editarPaso); if (k >= 0) i = k; }
const modoEdicion = !!editarPaso || !!existente?.configurado;

// ---------------------------------------------------------------- hábitos
function htmlHabitos() {
  const elegidos = [...habitos.values()];
  const lista = elegidos.length
    ? elegidos.map(h => `<div class="hab-elegido"><div><p>${esc(h.nombre)}</p><small>${textoFrecuencia(h.frecuencia)}</small></div>${h.id ? '' : `<button class="quitar" data-quitar="${esc(h.nombre)}">Quitar</button>`}</div>`).join('')
    : `<p class="vacio">Todavía no has elegido ninguno.</p>`;
  const fuente = busqueda ? [...new Set(Object.values(CATALOGO).flat())].filter(h => h.toLowerCase().includes(busqueda.toLowerCase())) : CATALOGO[tabActual];
  const filas = fuente.map(h => `<div class="hab-fila">
      <button class="hab-boton ${habitos.has(h) ? 'agregado' : ''}" data-hab="${esc(h)}"><span>${h}</span><span class="mas">${habitos.has(h) ? 'Agregado' : '+'}</span></button>
      ${abierto === h ? htmlFrecuencia(h) : ''}</div>`).join('');
  const propio = busqueda && !fuente.some(h => h.toLowerCase() === busqueda.toLowerCase())
    ? `<button class="agregar-propio" data-hab="${esc(busqueda)}">Agregar "${esc(busqueda)}"</button>${abierto === busqueda ? htmlFrecuencia(busqueda) : ''}` : '';
  return `<div class="tus-habitos">${lista}</div>
    ${modoEdicion ? '<p class="nota-campo" style="margin-bottom:12px">Para cambiar o quitar los que ya tienes, usa la zona de recordatorios.</p>' : ''}
    <input class="buscar" id="buscarHab" placeholder="Busca o escribe un hábito" value="${esc(busqueda)}">
    <div class="tabs ${busqueda ? 'oculto' : ''}" role="tablist">${Object.keys(CATALOGO).map(t => `<button class="tab" role="tab" aria-selected="${t === tabActual}" data-tab="${t}">${t}</button>`).join('')}</div>
    <div class="catalogo">${filas}</div>${propio}`;
}
function htmlFrecuencia(h) {
  return `<div class="frecuencias" data-para="${esc(h)}"><p>¿Cada cuánto?</p>
    <div class="chips">${FRECUENCIAS.map(([k, t]) => `<button class="chip positivo" data-frec="${k}" aria-pressed="false">${t}</button>`).join('')}</div>
    <div class="dias oculto" data-dias>${DIAS.map((d, k) => `<button class="dia" data-diasel="${DOW[k]}" aria-pressed="false">${d}</button>`).join('')}</div>
    <div class="cada-n oculto" data-cadan>Cada <input type="number" min="2" max="60" value="3"> días</div>
    <div class="cada-n oculto" data-veces><input type="number" min="2" max="20" value="8"> veces al día</div>
    <div class="cada-n oculto" data-fecha><input type="date" value="${hoyISO()}" style="width:auto"></div>
    <button class="confirmar oculto" data-confirmar>Agregar</button></div>`;
}
const pintarHabitos = () => {
  const c = $('cuerpo').querySelector('[data-zona-hab]'); if (!c) return;
  const foco = document.activeElement?.id === 'buscarHab';
  c.innerHTML = htmlHabitos();
  if (foco) { const b = $('buscarHab'); b.focus(); b.setSelectionRange(b.value.length, b.value.length); }
};
function agregarHabito(nombre, frecuencia) {
  habitos.set(nombre, { nombre, frecuencia, momento: momentoSugerido(nombre), zona: zonaSugerida(nombre) });
  abierto = null; busqueda = ''; pintarHabitos();
}

// ---------------------------------------------------------------- gastos fijos
function htmlGastos() {
  const gs = P.finanzas.gastos;
  const lista = gs.length
    ? gs.map((g, k) => `<div class="gasto"><p>${esc(g.n)}</p><span class="pesos">$</span><input data-monto="${k}" inputmode="numeric" placeholder="0" value="${g.monto ? g.monto.toLocaleString('es-CL') : ''}" aria-label="Monto semanal de ${esc(g.n)}"><button class="quitar" data-quitargasto="${k}">Quitar</button></div>`).join('')
    : `<p class="vacio" style="font-size:14px;color:var(--apagado);padding:14px 0;border-top:1px solid var(--linea);border-bottom:1px solid var(--linea)">Todavía no has agregado gastos.</p>`;
  const sug = SUGERENCIAS_GASTO.filter(s => !gs.some(g => g.n === s));
  const r = repartoSemana(P);
  return `<div>${lista}</div>
    <p class="nota-campo">${r.libre >= 0 ? `Te quedan libres unos <b>${fmt(r.libre)}</b> a la semana.` : `Te faltan <b>${fmt(-r.libre)}</b> para cuadrar la semana.`}</p>
    <p class="sub-titulo">Ideas comunes</p>
    <div class="chips">${sug.map(s => `<button class="chip positivo" data-sumargasto="${s}" aria-pressed="false">+ ${s}</button>`).join('')}</div>
    <div class="otro-gasto"><input class="buscar" id="otroGasto" placeholder="Escribe otro gasto"><button data-otrogasto>Agregar</button></div>`;
}
const pintarGastos = foco => {
  const c = $('cuerpo').querySelector('[data-zona-gastos]'); if (!c) return;
  c.innerHTML = htmlGastos();
  if (foco != null) c.querySelector(`[data-monto="${foco}"]`)?.focus();
};

// ---------------------------------------------------------------- pintar
function render() {
  const p = pasos[i];
  p.antes?.();
  document.documentElement.style.setProperty('--zona', Z[p.zona]);
  $('barra').style.width = ((i + 1) / pasos.length * 100) + '%';
  $('contador').textContent = editarPaso ? 'Ajustes' : `${i + 1} de ${pasos.length}`;
  $('volver').disabled = i === 0 && !modoEdicion;
  $('aviso').className = 'aviso';
  const req = p.tipo === 'carga' ? '' : `<p class="etiqueta-req">${p.req ? '<b>Necesario</b> para que la app funcione' : 'Opcional'}</p>`;
  const contenido = p.tipo === 'habitos' ? `<div data-zona-hab>${htmlHabitos()}</div>` : p.tipo === 'gastos' ? `<div data-zona-gastos>${htmlGastos()}</div>` : (p.html ? p.html() : '');
  $('cuerpo').innerHTML = `<p class="zona-nombre">${p.nombre}</p><h1>${p.titulo}</h1><p class="ayuda">${p.ayuda}</p>${req}<div style="margin-top:18px">${contenido}</div>`;
  $('pie').classList.toggle('oculto', p.tipo === 'carga');
  $('omitir').classList.toggle('oculto', !!p.req || !!editarPaso);
  $('siguiente').textContent = editarPaso ? 'Guardar' : i === pasos.length - 2 ? 'Armar mi semana' : 'Continuar';
  if (p.tipo === 'presupuesto') enlazarMonto('montoInput', 'rango', v => { P.finanzas.presupuesto = v; });
  if (p.tipo === 'comida') enlazarMonto('comidaInput', 'rangoComida', v => { P.comida.presupuesto = v; });
  if (p.tipo === 'carga') carga();
  window.scrollTo(0, 0);
}
function enlazarMonto(idM, idR, poner) {
  const r = $(idR), m = $(idM);
  r.addEventListener('input', () => { poner(+r.value); m.value = (+r.value).toLocaleString('es-CL'); });
  m.addEventListener('input', () => { const v = parseInt(m.value.replace(/\D/g, ''), 10) || 0; poner(v); r.value = v; });
  m.addEventListener('blur', () => { const v = parseInt(m.value.replace(/\D/g, ''), 10) || 0; m.value = v ? v.toLocaleString('es-CL') : ''; });
}

// ---------------------------------------------------------------- eventos
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.monto != null) {
    const v = parseInt(t.value.replace(/\D/g, ''), 10) || 0;
    P.finanzas.gastos[+t.dataset.monto].monto = v; t.value = v ? v.toLocaleString('es-CL') : ''; return;
  }
  if (t.dataset.meta) { P.metas[t.dataset.meta] = parseInt(t.value.replace(/\D/g, ''), 10) || null; P.metas.manual = true; return; }
  if (t.dataset.ruta) {
    const v = t.dataset.tipo === 'num' ? (parseFloat(t.value.replace(',', '.')) || null) : t.value;
    escribir(t.dataset.ruta, v);
    if (t.dataset.ruta.startsWith('cuerpo.')) { const m = $('cuerpo').querySelector('[data-metas]'); if (m) m.innerHTML = metasHTML(); }
    return;
  }
  if (t.id === 'buscarHab') { busqueda = t.value.trim(); abierto = null; pintarHabitos(); }
});
document.addEventListener('focusout', e => { if (e.target.dataset?.monto != null) pintarGastos(); });

document.addEventListener('click', e => {
  if (!$('cuerpo').contains(e.target)) return;
  const t = e.target;
  // gastos
  const sg = t.closest('[data-sumargasto]');
  if (sg) { P.finanzas.gastos.push({ n: sg.dataset.sumargasto, monto: 0 }); pintarGastos(P.finanzas.gastos.length - 1); return; }
  const qg = t.closest('[data-quitargasto]');
  if (qg) { P.finanzas.gastos.splice(+qg.dataset.quitargasto, 1); pintarGastos(); return; }
  if (t.closest('[data-otrogasto]')) {
    const n = $('otroGasto').value.trim();
    if (n) { P.finanzas.gastos.push({ n: n.charAt(0).toUpperCase() + n.slice(1), monto: 0 }); pintarGastos(P.finanzas.gastos.length - 1); }
    return;
  }
  // hábitos
  const tab = t.closest('[data-tab]');
  if (tab) { tabActual = tab.dataset.tab; abierto = null; pintarHabitos(); return; }
  const quitar = t.closest('[data-quitar]');
  if (quitar) { habitos.delete(quitar.dataset.quitar); pintarHabitos(); return; }
  const hab = t.closest('[data-hab]');
  if (hab) { const n = hab.dataset.hab; if (habitos.get(n)?.id) return; abierto = abierto === n ? null : n; pintarHabitos(); return; }
  const frec = t.closest('[data-frec]');
  if (frec) {
    const panel = frec.closest('.frecuencias');
    panel.querySelectorAll('[data-frec]').forEach(x => x.setAttribute('aria-pressed', 'false'));
    frec.setAttribute('aria-pressed', 'true');
    const f = frec.dataset.frec;
    const extra = { dias: '[data-dias]', cada: '[data-cadan]', varias: '[data-veces]', una_vez: '[data-fecha]' };
    Object.values(extra).forEach(s => panel.querySelector(s).classList.add('oculto'));
    if (extra[f]) { panel.querySelector(extra[f]).classList.remove('oculto'); panel.querySelector('[data-confirmar]').classList.remove('oculto'); }
    else agregarHabito(panel.dataset.para, f === 'semanal' ? { tipo: 'semanal', dia: 6 } : f === 'mensual' ? { tipo: 'mensual', dia: new Date().getDate() } : { tipo: f });
    return;
  }
  const diaSel = t.closest('[data-diasel]');
  if (diaSel) { diaSel.setAttribute('aria-pressed', String(diaSel.getAttribute('aria-pressed') !== 'true')); return; }
  const conf = t.closest('[data-confirmar]');
  if (conf) {
    const panel = conf.closest('.frecuencias');
    const f = panel.querySelector('[data-frec][aria-pressed="true"]').dataset.frec;
    let fr;
    if (f === 'dias') { const d = [...panel.querySelectorAll('[data-diasel][aria-pressed="true"]')].map(b => +b.dataset.diasel); if (!d.length) return; fr = { tipo: 'dias', dias: d }; }
    else if (f === 'cada') fr = { tipo: 'cada', n: +panel.querySelector('[data-cadan] input').value || 3, desde: hoyISO() };
    else if (f === 'varias') fr = { tipo: 'varias', veces: +panel.querySelector('[data-veces] input').value || 8 };
    else fr = { tipo: 'una_vez', fecha: panel.querySelector('[data-fecha] input').value || hoyISO() };
    agregarHabito(panel.dataset.para, fr); return;
  }
  // números (personas)
  const n = t.closest('[data-mas],[data-menos]');
  if (n) {
    const ruta = n.dataset.mas || n.dataset.menos, d = n.hasAttribute('data-mas') ? 1 : -1;
    const min = ruta === 'comida.adultos' ? 1 : 0;
    escribir(ruta, Math.max(min, Math.min(ruta === 'comida.colaciones' ? 3 : 15, (leer(ruta) || 0) + d)));
    n.parentElement.querySelector('output').value = leer(ruta);
    return;
  }
  if (t.closest('[data-recalcular]')) { P.metas.manual = false; $('cuerpo').querySelector('[data-metas]').innerHTML = metasHTML(); return; }
  // opciones
  const uno = t.closest('[data-uno]');
  if (uno) {
    escribir(uno.dataset.uno, JSON.parse(uno.dataset.v));
    uno.parentElement.querySelectorAll('[data-uno]').forEach(x => x.setAttribute('aria-pressed', String(x === uno)));
    if (uno.dataset.uno.startsWith('cuerpo.')) $('cuerpo').querySelector('[data-metas]').innerHTML = metasHTML();
    return;
  }
  const varios = t.closest('[data-varios]');
  if (varios) {
    const ruta = varios.dataset.varios, v = JSON.parse(varios.dataset.v), xs = [...(leer(ruta) || [])];
    const k = xs.indexOf(v); if (k >= 0) xs.splice(k, 1); else xs.push(v);
    escribir(ruta, xs); varios.setAttribute('aria-pressed', String(k < 0));
    if (ruta === 'comida.alergias') { P.comida._sinAlergias = false; $('cuerpo').querySelector('[data-ninguna]')?.setAttribute('aria-pressed', 'false'); }
    return;
  }
  const ninguna = t.closest('[data-ninguna]');
  if (ninguna) {
    escribir(ninguna.dataset.ninguna, []); P.comida._sinAlergias = true;
    ninguna.parentElement.querySelectorAll('[data-varios]').forEach(x => x.setAttribute('aria-pressed', 'false'));
    ninguna.setAttribute('aria-pressed', 'true'); return;
  }
  const sw = t.closest('[data-sw]');
  if (sw) { const v = !leer(sw.dataset.sw); escribir(sw.dataset.sw, v); sw.setAttribute('aria-pressed', String(v)); }
});

$('siguiente').onclick = async () => {
  const p = pasos[i];
  if (p.req && p.valido && !p.valido()) {
    $('aviso').textContent = 'Este paso es necesario: sin él no podemos calcular tu menú ni tu presupuesto.';
    $('aviso').className = 'aviso visible'; return;
  }
  if (editarPaso) { await guardarYSalir(); return; }
  i = Math.min(i + 1, pasos.length - 1); render();
};
$('omitir').onclick = () => {
  const a = $('aviso');
  if (!a.classList.contains('visible')) {
    a.innerHTML = `${pasos[i].aviso}<br><span style="color:var(--apagado)">Toca de nuevo para omitir igual.</span>`;
    a.className = 'aviso visible'; return;
  }
  i++; render();
};
$('volver').onclick = () => { if (editarPaso) volver('ajustes.html'); else if (i > 0) { i--; render(); } else if (modoEdicion) volver('ajustes.html'); };

// ---------------------------------------------------------------- guardar
async function guardarHabitos() {
  const nuevos = [...habitos.values()].filter(h => !h.id);
  let orden = 0;
  for (const h of nuevos) {
    const fila = await db.insertar('habitos', { activo: true, aviso: false, nombre: h.nombre, frecuencia: h.frecuencia, momento: h.momento, zona: h.zona, orden: orden++ });
    h.id = fila.id;
  }
  P.habitos = [];
}
async function guardarTodo() {
  P.configurado = true;
  if (!P.creatina && [...habitos.keys()].some(n => /creatina/i.test(n))) P.creatina = true;
  await guardarHabitos();
  await guardarPerfil(U, P);
}
async function guardarYSalir() {
  $('siguiente').disabled = true;
  try {
    await guardarTodo();
    if (firmaMenu(P) !== firmaAntes) await semana(P, { forzar: true });
    aviso('Guardado');
    setTimeout(() => volver('ajustes.html'), 400);
  } catch (e) { console.error(e); aviso(e.message || 'No se pudo guardar'); $('siguiente').disabled = false; }
}

async function carga() {
  const pasosCarga = ['Guardando tu perfil', 'Revisando precios de la semana', 'Eligiendo recetas para tu meta', 'Calculando la compra', 'Armando tus recordatorios'];
  const cont = document.createElement('div');
  cont.className = 'carga';
  cont.innerHTML = pasosCarga.map(t => `<div><i></i>${t}</div>`).join('');
  $('cuerpo').appendChild(cont);
  const filas = cont.querySelectorAll('div');
  const marcar = k => filas[k]?.classList.add('listo');
  let menu = null;
  try {
    await guardarTodo(); marcar(0); marcar(1);
    menu = await semana(P, { forzar: firmaMenu(P) !== firmaAntes || !existente?.configurado });
    marcar(2); marcar(3); marcar(4);
  } catch (e) {
    console.error(e);
    const a = document.createElement('div'); a.className = 'aviso visible';
    a.textContent = 'No se pudo terminar: ' + (e.message || e) + '. Revisa tu conexión y toca "Armar mi semana" de nuevo.';
    $('cuerpo').appendChild(a); $('pie').classList.remove('oculto'); return;
  }
  const r = repartoSemana(P);
  const pres = r.ingresos;
  const filas2 = [
    ['Ahorro', r.ahorro, P.finanzas.ahorroPct ? `${P.finanzas.ahorroPct}% apenas llega la plata` : 'Elegiste no separar por ahora', 'var(--finanzas)'],
    ['Colchón para imprevistos', r.colchon, `${P.finanzas.colchonPct}% de la semana`, 'var(--sueno)'],
    ...r.partes.filter(x => x.id !== 'otros').map(x => [x.n, x.plan, x.id === 'comida' ? `El menú de esta semana cuesta ${fmt(menu.resultado.costo)}` : 'Gasto semanal que agregaste', x.id === 'comida' ? 'var(--fitness)' : 'var(--apagado)'])
  ];
  const pct = v => Math.max(0, Math.min(100, pres ? v / pres * 100 : 0));
  const nHab = (await db.listar('habitos', { eq: { activo: true } })).length;
  const d = document.createElement('div');
  d.innerHTML = `
    <p class="sub-titulo" style="margin-top:26px">Tu semana, peso a peso</p>
    <div class="desglose">
      <div class="fila-d total"><div class="top"><span>Plata de la semana</span><span>${fmt(pres)}</span></div></div>
      ${filas2.map(([n, v, nota, c]) => `<div class="fila-d" style="--c:${c}"><div class="top"><span>${esc(n)}</span><span>${fmt(v)}</span></div><small>${nota}</small><div class="riel"><div style="width:${pct(v)}%"></div></div></div>`).join('')}
      <div class="fila-d ${r.libre >= 0 ? 'libre' : 'falta'}"><div class="top"><span>${r.libre >= 0 ? 'Te queda libre' : 'Te faltan'}</span><span>${fmt(Math.abs(r.libre))}</span></div>
        <small>${r.libre >= 0 ? 'Para lo que surja durante la semana' : 'Ajusta algún gasto o el ahorro para cuadrar la semana'}</small></div>
    </div>
    ${menu.resultado.modo === 'sin_alcance' ? `<p class="aviso visible">Con ${fmt(P.comida.presupuesto)} no alcanza para tu meta esta semana. En el menú te mostramos las opciones.</p>` : ''}
    <p class="sub-titulo">${nHab} ${nHab === 1 ? 'recordatorio listo' : 'recordatorios listos'}</p>
    ${avisosDisponibles() ? `<div class="interruptor"><div><p>Avisos en este teléfono</p><small id="txtAvisos">Máximo 3 al día, nunca entre 23:00 y 9:00. En iPhone solo funcionan con la app agregada a la pantalla de inicio</small></div><button class="boton sec" id="activarAvisos" style="width:auto;padding:10px 14px;font-size:14px">Activar</button></div>` : ''}
    <button class="boton" style="margin-top:18px" id="verInicio">Ver mi inicio</button>`;
  $('cuerpo').appendChild(d);
  $('verInicio').onclick = () => location.replace('inicio.html');
  const b = $('activarAvisos');
  if (b) b.onclick = async () => {
    try { await activarAvisos(P); P.avisos.activos = true; await guardarPerfil(U, P); $('txtAvisos').textContent = 'Activados en este teléfono.'; b.remove(); }
    catch (e) { $('txtAvisos').textContent = e.message; }
  };
}

render();
