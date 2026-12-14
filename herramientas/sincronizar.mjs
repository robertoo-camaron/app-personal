// Copia el recetario y el generador desde la carpeta del proyecto (los mantiene otro hilo) y vuelve a aplicar
// los dos ajustes de la app. Uso: npm run sincronizar [carpeta]   (por defecto /mnt/project-files)
import { readFileSync, writeFileSync } from 'node:fs';
const base = (process.argv[2] || '/mnt/project-files').replace(/\/$/, '');
const leer = p => readFileSync(`${base}/${p}`, 'utf8');

writeFileSync('src/datos/recetas.json', leer('recetario/recetas.json'));
writeFileSync('src/lib/adaptar-recetas.js', leer('recetario/adaptar-recetas.js'));

let g = leer('menu-adaptable/generador-menu.js');
g = g.replace("from '../recetario/adaptar-recetas.js'", "from './adaptar-recetas.js'");
const viejo = "const metaProteina = ctx => ctx.hogar.miembros.reduce((t, x) => t + x.metaProt, 0);";
if (g.includes(viejo)) g = g.replace(viejo, `// Si alguien no come alguna de las comidas planificadas, su meta del menú es solo la parte de esas comidas.
const partePlanificada = x => Math.min(1, (x.comidas || ['desayuno', 'cena']).reduce((t, c) => t + (AJUSTES.repartoComidas[c] || 0), 0)) || 1;
const metaProteina = ctx => ctx.hogar.miembros.reduce((t, x) => t + x.metaProt * partePlanificada(x), 0);`);
else if (!g.includes('partePlanificada')) console.warn('Ojo: no encontré metaProteina para ajustar; revisa el generador a mano.');
writeFileSync('src/lib/generador-menu.js', g);

// nombres de recetas para la función de avisos
const { recetas } = JSON.parse(readFileSync('src/datos/recetas.json', 'utf8'));
writeFileSync('supabase/functions/avisos/nombres.json', JSON.stringify(Object.fromEntries(recetas.map(r => [r.id, r.nombre]))));
console.log(`Listo: ${recetas.length} recetas. Si cambiaron nombres, vuelve a desplegar la función avisos.`);
