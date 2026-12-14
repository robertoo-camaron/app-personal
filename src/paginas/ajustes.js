import { arrancar, $, fmt, num, esc, aviso, intentar } from '../comun.js';
import { db, salir, modoLocal, supa } from '../almacen.js';
import { OBJETIVOS, ALERGIAS, DIETAS, NO_ME_GUSTA, ESTILOS, EQUIPO, CANALES, presupuestoComida } from '../perfil.js';
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js';

const { usuario: U, perfil: P } = await arrancar();
$('cuenta').textContent = modoLocal ? 'Modo de prueba en este teléfono.' : `Entraste como ${U.email}. Cada cosa que cambies aquí mueve tu menú, tu lista y tus avisos.`;
const nombres = (xs, tabla) => xs?.length ? xs.map(x => (tabla.find(t => t[0] === x) || [x, x])[1]).join(', ') : 'Nada';
const fila = (paso, t, v) => `<a class="enlace-a" href="configuracion.html#paso=${paso}"><span>${t}</span><small>${esc(v)}</small></a>`;
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

$('secCuerpo').innerHTML = fila('cuerpo', 'Datos y objetivo', `${P.cuerpo.peso || '–'} kg, ${(OBJETIVOS[P.cuerpo.objetivo]?.t || '–').toLowerCase()}`)
  + fila('cuerpo', 'Meta diaria', `${num(P.metas.kcal)} kcal, ${P.metas.prot} g proteína`);
$('secComida').innerHTML = fila('compras', 'Dónde compras', (CANALES.find(c => c[0] === P.comida.canal) || [])[1] || '–')
  + fila('personas', 'Quiénes comen', `${P.comida.adultos} ${P.comida.adultos === 1 ? 'adulto' : 'adultos'}${P.comida.ninos ? `, ${P.comida.ninos} ${P.comida.ninos === 1 ? 'niño' : 'niños'}` : ''}`)
  + fila('comidas', 'Comidas y hora de cena', `${P.comida.comidas.join(' y ')}, antes de las ${P.comida.cenaAntes}`)
  + fila('cocina', 'Días que cocinas', [1, 2, 3, 4, 5, 6, 0].filter(d => P.comida.diasCocina.includes(d)).map(d => DIAS[d]).join(', ') || 'Todos')
  + fila('equipo', 'Tu cocina', P.comida.equipo ? nombres(P.comida.equipo, EQUIPO) : 'Sin especificar')
  + fila('estilo', 'Estilo', nombres(P.comida.estilos, ESTILOS))
  + fila('alergias', 'Alergias y dieta', [nombres(P.comida.alergias, ALERGIAS), P.comida.dietas.length ? nombres(P.comida.dietas, DIETAS) : ''].filter(x => x && x !== 'Nada').join('; ') || 'Ninguna')
  + fila('gustos', 'Lo que no te gusta', nombres(P.comida.noMeGusta, NO_ME_GUSTA))
  + fila('despensa', 'Tengo en casa esta semana', P.comida.despensa?.items?.join(', ') || 'Nada')
  + fila('comida-plata', 'Plata para comida', fmt(presupuestoComida(P)) + ' a la semana');
$('secPlata').innerHTML = fila('presupuesto', 'Plata de la semana y ahorro', `${fmt(P.finanzas.presupuesto || 0)}, ahorro ${P.finanzas.ahorroPct}%`)
  + fila('gastos', 'Gastos de cada semana', P.finanzas.gastos.length ? P.finanzas.gastos.map(g => g.n).join(', ') : 'Ninguno');
$('secOtros').innerHTML = fila('habitos', 'Agregar hábitos del catálogo', '')
  + `<a class="enlace-a" href="recordatorios.html"><span>Avisos y horario</span><small>en recordatorios</small></a>`
  + fila('sueno', 'Tu horario y la zona de sueño', `${P.sueno.acostarse} a ${P.sueno.despertar}${P.sueno.activo ? '' : ', zona apagada'}`);

// ---------------------------------------------------------------- atajos
async function pintarAtajos() {
  if (modoLocal) { $('atajos').innerHTML = '<p class="nota-campo">Disponibles cuando la app está conectada a la base de datos.</p>'; return; }
  let t = await db.uno('atajo_tokens', { user_id: U.id });
  const url = `${SUPABASE_URL}/rest/v1/rpc/atajo`;
  const comun = `<li>En <b>Obtener contenido de URL</b> pega esta dirección:<div class="codigo-atajo">${url}</div>Toca "Mostrar más": Método <b>POST</b>. En Encabezados agrega <b>apikey</b> con este valor:<div class="codigo-atajo">${SUPABASE_KEY}</div>y <b>Content-Type</b> con <b>application/json</b>. En Cuerpo de la solicitud elige <b>JSON</b>.</li>`;
  $('atajos').innerHTML = !t ? `<button class="boton sec" id="crearToken" style="margin-top:8px">Crear mi código personal</button>` : `
    <p class="nota-campo">Tu código personal (no lo compartas; si se filtra, renuévalo):</p>
    <div class="codigo-atajo">${t.token}</div>
    <div class="pie" style="margin-top:6px"><button class="boton sec" id="copiarToken">Copiar código</button><button class="omitir" id="renovarToken">Renovar código</button></div>
    <details><summary>Atajo "Anotar gasto"</summary><ol class="pasos-atajo">
      <li>Abre la app <b>Atajos</b>, toca <b>+</b> y ponle de nombre <b>Anotar gasto</b> (así se lo dices a Siri).</li>
      <li>Agrega <b>Solicitar entrada</b>: tipo Número, pregunta "¿Cuánto gastaste?".</li>
      <li>Agrega <b>Elegir del menú</b> con las opciones: ${['comida', ...P.finanzas.gastos.map(g => g.n.toLowerCase()), 'otros'].map(esc).join(', ')}. Dentro de cada opción agrega <b>Texto</b> con esa misma palabra. Después del menú, el resultado queda en "Resultado del menú".</li>
      ${comun}
      <li>En el cuerpo JSON agrega: <b>token</b> (Texto) = tu código; <b>tipo</b> (Texto) = gasto; <b>datos</b> (Diccionario) con <b>monto</b> = "Entrada proporcionada" y <b>categoria</b> = "Resultado del menú".</li>
      <li>Agrega <b>Mostrar resultado</b> con "Contenido de URL". Siri te dirá "Anotado: $…".</li></ol></details>
    <details><summary>Atajo "Anotar peso"</summary><ol class="pasos-atajo">
      <li>Nuevo atajo llamado <b>Anotar peso</b>. Agrega <b>Solicitar entrada</b>: tipo Número, "¿Cuánto pesas hoy?".</li>
      ${comun}
      <li>Cuerpo JSON: <b>token</b> = tu código; <b>tipo</b> = peso; <b>datos</b> (Diccionario) con <b>kg</b> = "Entrada proporcionada".</li>
      <li>Agrega <b>Mostrar resultado</b>.</li></ol></details>
    <details><summary>Atajo "Sueño app" (al apagar la alarma)</summary><ol class="pasos-atajo">
      <li>En la app Salud activa el <b>horario de sueño</b> (Explorar, Sueño). Así el iPhone registra el tiempo en cama.</li>
      <li>Nuevo atajo llamado <b>Sueño app</b>. Agrega <b>Buscar muestras de salud</b>: tipo <b>Análisis del sueño</b>, fecha de inicio "en las últimas 16 horas", ordenar por fecha de inicio, el más antiguo primero.</li>
      <li>Agrega <b>Obtener detalles de muestras de salud</b>: "Fecha de inicio" del primer elemento, y luego <b>Formatear fecha</b> con formato personalizado <b>HH:mm</b>. Haz lo mismo con la "Fecha de finalización" del último elemento.</li>
      <li>Opcional: <b>Buscar muestras de salud</b> de tipo Pasos de ayer, y <b>Calcular estadísticas</b> Suma.</li>
      ${comun}
      <li>Cuerpo JSON: <b>token</b> = tu código; <b>tipo</b> = sueno; <b>datos</b> (Diccionario) con <b>acostarse</b> = la primera hora formateada, <b>levantarse</b> = la segunda, y si quieres <b>pasos</b> = la suma.</li>
      <li>Ve a <b>Automatización</b>, <b>+</b>, <b>Alarma</b>, "Se detiene", elige tu alarma, <b>Ejecutar inmediatamente</b>, y que ejecute "Sueño app".</li>
      <li>Si un día no hay alarma, en la zona de sueño el botón "Actualizar" abre el mismo atajo.</li></ol></details>`;
  $('crearToken')?.addEventListener('click', async () => { await intentar(() => db.insertar('atajo_tokens', {})); pintarAtajos(); });
  $('copiarToken')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(t.token); aviso('Código copiado'); } catch { aviso('Mantén presionado el código para copiarlo'); } });
  $('renovarToken')?.addEventListener('click', async () => {
    if (!confirm('¿Renovar el código? Los atajos que ya armaste dejarán de funcionar hasta que pegues el nuevo.')) return;
    await intentar(() => db.borrar('atajo_tokens', { user_id: U.id })); await intentar(() => db.insertar('atajo_tokens', {})); pintarAtajos();
  });
}
pintarAtajos().catch(console.error);

$('salir').onclick = async () => { await salir(); location.replace(modoLocal ? 'configuracion.html' : 'entrar.html'); };
$('borrar').onclick = async () => {
  if (!confirm('Esto borra tu cuenta y todo lo que anotaste (menús, gastos, peso, sueño, hábitos). No se puede deshacer. ¿Seguir?')) return;
  if (!modoLocal) await intentar(() => db.rpc('borrar_mi_cuenta'));
  await salir(); location.replace(modoLocal ? 'configuracion.html' : 'entrar.html');
};
