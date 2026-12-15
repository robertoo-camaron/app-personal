// Agrega colaciones al recetario. Uso: node herramientas/colaciones.mjs src/datos/recetas.json. Porción de referencia = 1/7 del día de 2.250 kcal y 160 g.
import { readFileSync, writeFileSync } from 'node:fs';
const ruta = process.argv[2];
const d = JSON.parse(readFileSync(ruta, 'utf8'));
const TODO = [1,2,3,4,5,6,7,8,9,10,11,12];
const C = [
 { id: 'col-yogur-avena', nombre: 'Yogur con avena y plátano', base: 'Avena', prot: 'Lácteos', tec: 'Sin cocción', min: 3, ing: [
   ['yogur natural', 250, '1 pote grande', 'principal'], ['leche en polvo descremada', 25, '3 cucharadas', 'refuerzo'], ['avena', 20, '2 cucharadas', 'base'], ['plátano', 50, 'medio plátano', 'verdura']],
   pasos: ['Revuelve la leche en polvo con el yogur hasta que no queden grumos.', 'Agrega la avena y el plátano en rodajas.'], estilos: ['rapida', 'alta_proteina', 'economica'] },
 { id: 'col-huevos-tomate', nombre: 'Huevos duros con tomate, quesillo y pan integral', base: 'Pan', prot: 'Huevo', tec: 'Olla', min: 12, equipo: ['cocina'], ing: [
   ['huevo', 110, '2 unidades', 'principal'], ['quesillo', 30, '1 lámina gruesa', 'acompanamiento'], ['pan integral', 40, '1 rebanada', 'base'], ['tomate', 100, '1 chico', 'verdura']],
   pasos: ['Cuece los huevos 9 minutos desde que hierve el agua y pásalos a agua fría. Puedes dejar varios cocidos para la semana.', 'Sirve con el tomate en rodajas con sal, el quesillo y el pan.'], estilos: ['alta_proteina', 'economica'] },
 { id: 'col-sandwich-pavo', nombre: 'Sándwich de pavo y quesillo en pan integral', base: 'Pan', prot: 'Ave', tec: 'Sin cocción', min: 4, ing: [
   ['pan integral', 60, '2 rebanadas', 'base'], ['jamón de pavo', 60, '3 láminas', 'principal'], ['quesillo', 50, '2 láminas', 'acompanamiento'], ['tomate', 50, 'unas rodajas', 'verdura']],
   pasos: ['Arma el sándwich con el pavo, el quesillo y el tomate.', 'Si lo llevas fuera de casa, pon el tomate aparte para que el pan no se moje.'], estilos: ['rapida', 'alta_proteina'] },
 { id: 'col-quesillo-frutillas', nombre: 'Quesillo con frutillas, avena y miel', base: 'Avena', prot: 'Lácteos', tec: 'Sin cocción', min: 4, meses: [10,11,12,1,2], temporada: 'primavera y verano', ing: [
   ['quesillo', 120, 'un cuarto de quesillo', 'principal'], ['frutilla', 150, '1 taza', 'verdura'], ['avena', 15, '1 cucharada colmada', 'base'], ['miel', 10, '1 cucharadita', 'sabor']],
   pasos: ['Pica el quesillo en cubos y las frutillas en mitades.', 'Mezcla, espolvorea la avena y termina con la miel.'], estilos: ['rapida', 'alta_proteina', 'liviana'] },
 { id: 'col-harina-tostada', nombre: 'Leche con harina tostada', base: 'Harina tostada', prot: 'Lácteos', tec: 'Sin cocción', min: 2, ing: [
   ['leche descremada', 300, '1 vaso grande', 'estructural'], ['leche en polvo descremada', 20, '2 cucharadas', 'refuerzo'], ['harina tostada', 35, '3 cucharadas', 'base']],
   pasos: ['Bate la leche en polvo en la leche fría.', 'Agrega la harina tostada de a poco, revolviendo. Si te gusta más espesa, ponle una cucharada más.'], estilos: ['rapida', 'economica', 'casera_chilena'] },
 { id: 'col-manzana-mani', nombre: 'Manzana con mantequilla de maní y un vaso de leche', base: 'Fruta', prot: 'Lácteos', tec: 'Sin cocción', min: 3, ing: [
   ['manzana', 150, '1 mediana', 'verdura'], ['mantequilla de maní', 20, '1 cucharada', 'acompanamiento'], ['leche descremada', 250, '1 vaso', 'estructural'], ['leche en polvo descremada', 15, '2 cucharadas', 'refuerzo']],
   pasos: ['Corta la manzana en gajos y úntalos en la mantequilla de maní.', 'Acompaña con la leche, con la leche en polvo batida adentro.'], estilos: ['rapida', 'economica'] },
 { id: 'col-batido-cacao', nombre: 'Batido de leche, plátano y cacao', base: 'Fruta', prot: 'Lácteos', tec: 'Juguera', min: 3, equipo: ['juguera'], ing: [
   ['leche descremada', 300, '1 vaso grande', 'estructural'], ['leche en polvo descremada', 25, '3 cucharadas', 'refuerzo'], ['plátano', 100, '1 chico', 'verdura'], ['cacao amargo', 5, '1 cucharadita', 'sabor']],
   pasos: ['Pon todo en la juguera y bate 30 segundos.', 'Con el plátano congelado queda más espeso y frío.'], estilos: ['rapida', 'alta_proteina', 'economica'] },
 { id: 'col-atun-marraqueta', nombre: 'Media marraqueta con atún, tomate y limón', base: 'Pan', prot: 'Pescado', tec: 'Sin cocción', min: 5, ing: [
   ['atún al agua', 80, '1 lata chica escurrida', 'principal'], ['marraqueta', 50, 'media', 'base'], ['tomate', 60, 'medio', 'verdura'], ['limón', 10, 'unas gotas', 'sabor']],
   pasos: ['Escurre el atún y aliña con limón y sal.', 'Ponlo en la marraqueta con el tomate en rodajas.'], estilos: ['rapida', 'alta_proteina'] },
 { id: 'col-yogur-durazno', nombre: 'Yogur con durazno y avena', base: 'Avena', prot: 'Lácteos', tec: 'Sin cocción', min: 3, meses: [12,1,2,3], temporada: 'verano', ing: [
   ['yogur natural', 200, '1 pote grande', 'principal'], ['leche en polvo descremada', 20, '2 cucharadas', 'refuerzo'], ['durazno', 150, '1 grande', 'verdura'], ['avena', 20, '2 cucharadas', 'base']],
   pasos: ['Revuelve la leche en polvo en el yogur.', 'Agrega el durazno picado y la avena.'], estilos: ['rapida', 'liviana', 'economica'] },
];
const TXT = { 'todo el año': 'todo el año', 'verano': 'de diciembre a marzo', 'primavera y verano': 'de octubre a febrero' };
const ALERG = new Set(Object.keys(d.restricciones.alergias));
d.recetas = d.recetas.filter(r => r.comida !== 'colacion');
for (const c of C) {
  let kcal = 0, prot = 0, costo = 0;
  const ingredientes = c.ing.map(([nombre, g, medida, rol]) => {
    const p = d.precios[nombre]; if (!p) throw new Error('sin precio ' + nombre);
    const i = { nombre, g, medida, kcal: Math.round(g * p.kcal_100g / 100), prot: Math.round(g * p.prot_100g / 10) / 10, costo: Math.round(g * p.clp_kg / 1000 / 10) * 10, canal: p.canal, rol };
    kcal += i.kcal; prot += g * p.prot_100g / 100; costo += g * p.clp_kg / 1000; return i;
  });
  const contiene = [...new Set(c.ing.flatMap(([n]) => d.etiquetas_ingredientes[n] || []))].sort();
  const temporada = c.temporada || 'todo el año';
  d.recetas.push({ id: c.id, nombre: c.nombre, comida: 'colacion',
    piezas: { proteina: c.prot, tecnica: c.tec, base: c.base, sabor: '', grupo_proteina: c.prot, grupo_tecnica: c.tec, grupo_base: c.base },
    temporada, minutos: c.min, lote: false, kcal: Math.round(kcal), prot: Math.round(prot), costo: Math.round(costo / 10) * 10,
    ingredientes, pasos: c.pasos, variantes: [], inspiracion: null, meses: c.meses || TODO, temporada_texto: TXT[temporada],
    alergenos: contiene.filter(t => ALERG.has(t)), contiene, equipo: c.equipo || [], equipo_alternativo: {}, estilos: c.estilos, comidas: ['colacion'] });
}
writeFileSync(ruta, JSON.stringify(d, null, 1));
for (const r of d.recetas.filter(r => r.comida === 'colacion')) console.log(r.id, r.kcal, r.prot, r.costo, r.contiene.join(','));
