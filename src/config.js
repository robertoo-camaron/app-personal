// Datos públicos del proyecto de Supabase. La clave "anon" (o "publishable") es pública por diseño:
// la seguridad la dan las reglas RLS de supabase/esquema.sql. NUNCA poner aquí la clave service_role.
// Vacío = modo local: la app guarda todo en este teléfono (sirve para probar sin Supabase).
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || '';
// Clave pública VAPID para los avisos (web push). La privada vive solo en los secretos de GitHub.
export const VAPID_PUBLICA = import.meta.env.VITE_VAPID_PUBLICA || '';
