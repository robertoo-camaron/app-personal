// Trae el recetario desde la carpeta del proyecto (lo mantiene otro hilo) y le vuelve a agregar las colaciones.
// Uso: npm run sincronizar [carpeta]   (por defecto /mnt/project-files)
// Desde el 15 dic el generador (src/lib/generador-menu.js) y adaptar-recetas.js viven en este repo: ya no se copian,
// porque la app los amplió (almuerzo, once y colaciones). Si el otro hilo cambia la lógica, hay que portarla a mano.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const base = (process.argv[2] || '/mnt/project-files').replace(/\/$/, '');
writeFileSync('src/datos/recetas.json', readFileSync(`${base}/recetario/recetas.json`, 'utf8'));
execFileSync('node', ['herramientas/colaciones.mjs', 'src/datos/recetas.json'], { stdio: 'inherit' });
const { recetas } = JSON.parse(readFileSync('src/datos/recetas.json', 'utf8'));
writeFileSync('supabase/functions/avisos/nombres.json', JSON.stringify(Object.fromEntries(recetas.map(r => [r.id, r.nombre]))));
console.log(`Listo: ${recetas.length} recetas. Si cambiaron nombres, vuelve a desplegar la función avisos.`);
