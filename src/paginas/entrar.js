import { enviarCodigo, verificarCodigo, usuario, modoLocal } from '../almacen.js';
import { $ } from '../comun.js';

const error = t => { $('aviso').textContent = t; $('aviso').className = 'aviso visible'; };
const limpiar = () => { $('aviso').className = 'aviso'; };
const traducir = e => {
  const m = (e && e.message) || '';
  if (/not authorized/i.test(m)) return 'Todavía no se pueden crear cuentas nuevas con este correo: falta configurar el envío de correos de la app.';
  if (/rate|seconds|security purposes/i.test(m)) return 'Ya pediste un código hace poco. Espera un minuto y vuelve a intentarlo.';
  if (/expired|invalid|token/i.test(m)) return 'Ese código no sirve o ya venció. Revisa los números o pide uno nuevo.';
  if (/fetch|network/i.test(m)) return 'Sin conexión. Revisa tu internet e inténtalo de nuevo.';
  return 'No se pudo: ' + m;
};

if (modoLocal || await usuario()) location.replace('index.html');
let correo = localStorage.getItem('ap-correo') || '';
$('correo').value = correo;

$('enviar').onclick = async () => {
  limpiar();
  correo = $('correo').value.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) { error('Revisa el correo: parece que falta algo.'); return; }
  $('enviar').disabled = true; $('enviar').textContent = 'Mandando…';
  try {
    await enviarCodigo(correo);
    localStorage.setItem('ap-correo', correo);
    $('ayudaCodigo').textContent = `Te mandamos un código a ${correo}. Escríbelo aquí, sin salir de la app.`;
    $('paso-correo').classList.add('oculto'); $('paso-codigo').classList.remove('oculto'); $('codigo').focus();
  } catch (e) { error(traducir(e)); }
  $('enviar').disabled = false; $('enviar').textContent = 'Mandarme el código';
};
$('verificar').onclick = async () => {
  limpiar();
  const c = $('codigo').value.replace(/\D/g, '');
  if (c.length < 6) { error('El código tiene 6 dígitos.'); return; }
  $('verificar').disabled = true; $('verificar').textContent = 'Entrando…';
  try { await verificarCodigo(correo, c); location.replace('index.html'); }
  catch (e) { error(traducir(e)); $('verificar').disabled = false; $('verificar').textContent = 'Entrar'; }
};
$('codigo').addEventListener('input', e => { const v = e.target.value.replace(/\D/g, ''); e.target.value = v; if (v.length === 6) $('verificar').click(); });
$('correo').addEventListener('keydown', e => { if (e.key === 'Enter') $('enviar').click(); });
$('otroCorreo').onclick = () => { limpiar(); $('paso-codigo').classList.add('oculto'); $('paso-correo').classList.remove('oculto'); $('correo').focus(); };
