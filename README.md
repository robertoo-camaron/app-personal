# App personal

Comida, finanzas, recordatorios y sueño en una app instalable (PWA) para iPhone y Android. Cada persona tiene su
cuenta y su configuración (cuerpo, objetivo, personas en la casa, equipo de cocina, estilo, alergias, gustos,
despensa, presupuesto, temporada), y el menú, la lista de compras y el recetario se adaptan a eso.

- Sitio: https://robertoo-camaron.github.io/app-personal/
- Datos: Supabase (proyecto `app-personal`, región São Paulo, plan gratis). Cada tabla tiene reglas RLS por `user_id`.
- Sin framework: Vite multipágina + JavaScript + supabase-js.

## Partes

| Carpeta | Qué hay |
| --- | --- |
| `*.html` + `src/paginas/` | Una página por pantalla (entrar, configuración, inicio, fitness, menú, recetario, finanzas, recordatorios, sueño, ajustes). |
| `src/almacen.js` | Lectura y escritura. Si `VITE_SUPABASE_URL` está vacío funciona en "modo local" (localStorage) para probar. |
| `src/perfil.js` | Perfil base, cálculo de metas, opciones de la configuración, miembros del hogar. |
| `src/semana.js` | Menú de la semana: precios (propios > ODEPA > estimados), generación, cambios, lista de compras. |
| `src/lib/` | Generador de menú y adaptación de recetas (copiados desde la carpeta del proyecto con `npm run sincronizar`). |
| `src/datos/` | Recetario (59 recetas) y consejos. |
| `public/sw.js` | Service worker: funciona sin conexión y recibe avisos. |
| `supabase/esquema.sql` | Todo el esquema (tablas, RLS, funciones, tareas programadas). |
| `supabase/functions/precios-odepa` | Trae los precios al consumidor de ODEPA (datos.odepa.gob.cl) martes y viernes. |
| `supabase/functions/avisos` | Manda los avisos al teléfono cada 10 minutos (cena, cierre de cocina, hábitos con hora). |

## Desarrollo

```
npm install
npm run dev                                         # con Supabase
VITE_SUPABASE_URL= VITE_SUPABASE_KEY= npm run dev   # modo local, sin cuenta
npm run sincronizar                                 # recopia recetario y generador desde /mnt/project-files
```

Publicar: cada push a `main` construye y publica en GitHub Pages (`.github/workflows/publicar.yml`).

## Secretos

Ninguno está en el repositorio. `.env` solo tiene valores públicos (URL, clave publishable y clave VAPID pública).
El token de las tareas programadas y la clave VAPID privada están en Supabase Vault y solo los lee la clave de servicio.
