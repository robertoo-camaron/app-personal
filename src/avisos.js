// Avisos (web push). En iPhone solo funcionan con la app agregada a la pantalla de inicio (iOS 16.4 o más nuevo),
// y el permiso se pide al tocar un botón. La suscripción se guarda en push_suscripciones; los envía la función
// "avisos" de Supabase cada 10 minutos.
import { db, modoLocal } from './almacen.js';
import { VAPID_PUBLICA } from './config.js';

export const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const esIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
export const avisosDisponibles = () => !modoLocal && !!VAPID_PUBLICA && 'serviceWorker' in navigator;

function claveBytes(b64) {
  const p = '='.repeat((4 - b64.length % 4) % 4), s = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}
export async function activarAvisos() {
  if (!avisosDisponibles()) throw new Error('Los avisos no están disponibles en esta versión.');
  if (esIphone() && !instalada()) throw new Error('En iPhone primero agrega la app a la pantalla de inicio (Compartir → Agregar a inicio) y ábrela desde ahí.');
  if (!('PushManager' in window) || !('Notification' in window)) throw new Error('Este navegador no permite avisos. En iPhone necesitas iOS 16.4 o más nuevo.');
  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') throw new Error(esIphone() ? 'Rechazaste el permiso. En iPhone solo se puede volver a pedir borrando la app de la pantalla de inicio y agregándola de nuevo.' : 'Rechazaste el permiso. Puedes darlo en los ajustes del navegador para este sitio.');
  const reg = await navigator.serviceWorker.register('sw.js');
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveBytes(VAPID_PUBLICA) });
  const j = sub.toJSON();
  await db.guardar('push_suscripciones', { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, dispositivo: navigator.userAgent.slice(0, 120), fallos: 0 }, ['endpoint']);
  return true;
}
export async function estadoAvisos() {
  if (!avisosDisponibles() || !('PushManager' in window)) return 'no';
  if (Notification.permission === 'denied') return 'rechazado';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg && await reg.pushManager.getSubscription();
  return sub ? 'activo' : 'apagado';
}
export async function desactivarAvisos() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg && await reg.pushManager.getSubscription();
  if (sub) { await db.borrar('push_suscripciones', { endpoint: sub.endpoint }); await sub.unsubscribe(); }
}
