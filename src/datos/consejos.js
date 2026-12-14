// Banco propio de consejos: uno al día, sin repetir hasta dar la vuelta. "cuando" permite elegirlos según el día.
export const CONSEJOS = [
  // comida
  { z: 'comida', t: 'Las legumbres se ablandan más rápido si las dejas remojando desde la noche anterior y cambias el agua antes de cocinar.', cuando: 'legumbres' },
  { z: 'comida', t: 'Cocinar el doble y guardar la mitad en el refrigerador te ahorra una noche entera de cocina y loza.' },
  { z: 'comida', t: 'La comida cocinada dura 3 a 4 días en el refrigerador. Si no la vas a comer en ese plazo, congélala en porciones.' },
  { z: 'comida', t: 'La proteína repartida en el día te deja más satisfecho que comerla toda en una comida.' },
  { z: 'comida', t: 'Lo que dejas a la vista es lo que comes: pon la fruta adelante y lo menos sano al fondo del mueble.' },
  { z: 'comida', t: 'Comprar en la feria al final de la mañana suele salir más barato: muchos puestos bajan precios para no volver con mercadería.' },
  { z: 'comida', t: 'El huevo es de las proteínas más baratas por gramo. Cocer varios de una vez deja colaciones listas para la semana.' },
  { z: 'comida', t: 'Las verduras congeladas tienen casi los mismos nutrientes que las frescas y no se echan a perder.' },
  { z: 'comida', t: 'Si el pollo se descongela en el refrigerador desde la noche anterior, queda más jugoso y más seguro que a temperatura ambiente.' },
  { z: 'comida', t: 'Comer despacio ayuda: la sensación de saciedad tarda unos 20 minutos en llegar.' },
  { z: 'comida', t: 'Un vaso de agua antes de comer ayuda a distinguir hambre de sed.' },
  { z: 'comida', t: 'La lista de compras es tu mejor herramienta de ahorro: lo que no está en la lista, no entra al carro.' },
  { z: 'comida', t: 'Las Guías Alimentarias chilenas recomiendan legumbres dos veces por semana y pescado dos veces por semana.' },
  { z: 'comida', t: 'El jurel en lata tiene casi la misma proteína que el atún y cuesta bastante menos.' },
  { z: 'comida', t: 'La soya texturizada hidratada en caldo toma el sabor de lo que la acompañe y rinde mucho por peso.' },
  { z: 'comida', t: 'Si un día comes fuera del plan, no compenses saltándote la comida siguiente: sigue con el menú y listo.' },
  { z: 'comida', t: 'Las especias suman sabor sin calorías: comino, merkén y orégano cambian por completo un plato repetido.' },
  { z: 'comida', t: 'Los platos de temporada salen más baratos y más ricos. Por eso el menú los guarda para sus meses.' },
  { z: 'comida', t: 'Antes de comprar, revisa qué te sobró. Marcarlo en "tengo en casa" lo saca de la lista.' },
  { z: 'comida', t: 'Una olla a presión cocina porotos en menos de una hora, sin remojo largo.' },
  // ejercicio
  { z: 'ejercicio', t: 'Para ganar músculo importa más ser constante y subir poco a poco el peso que entrenar hasta no poder.' },
  { z: 'ejercicio', t: 'Caminar 30 minutos al día cuenta como actividad física moderada. Bajarse un paradero antes suma.' },
  { z: 'ejercicio', t: 'Dormir bien es parte del entrenamiento: el músculo se recupera mientras duermes.' },
  { z: 'ejercicio', t: 'Si no tienes tiempo para una rutina completa, 15 minutos bien hechos valen más que una sesión que no haces.' },
  { z: 'ejercicio', t: 'Anotar lo que entrenas te deja ver el avance que el espejo todavía no muestra.' },
  { z: 'ejercicio', t: 'La creatina funciona por acumulación: lo que cuenta es tomarla todos los días, no la hora.', cuando: 'creatina' },
  { z: 'ejercicio', t: 'Estirar después de entrenar, con el cuerpo tibio, es más cómodo y más efectivo que en frío.' },
  { z: 'ejercicio', t: 'Un día de descanso entre sesiones del mismo músculo ayuda a recuperarlo.' },
  { z: 'ejercicio', t: 'Si tu peso no baja una semana, mira el promedio de varias semanas: el agua y la sal mueven 1 a 2 kg de un día a otro.' },
  { z: 'ejercicio', t: 'Pésate en ayunas y después del baño: siempre en las mismas condiciones, para comparar de verdad.' },
  { z: 'ejercicio', t: 'Subir escaleras en vez del ascensor es ejercicio gratis varias veces al día.' },
  { z: 'ejercicio', t: 'Entrenar con alguien o a la misma hora cada día hace más fácil no saltarse sesiones.' },
  { z: 'ejercicio', t: 'Las sentadillas, flexiones y planchas se pueden hacer en la casa, sin equipo.' },
  { z: 'ejercicio', t: 'Si te duele una articulación (no el músculo), para y cambia el ejercicio. El dolor articular no es parte del progreso.' },
  // sueño
  { z: 'sueno', t: 'Acostarte a una hora parecida todos los días ayuda más al sueño que dormir mucho el fin de semana.', cuando: 'sueno' },
  { z: 'sueno', t: 'Cenar dos a tres horas antes de acostarte suele ayudar a dormir mejor.', cuando: 'sueno' },
  { z: 'sueno', t: 'La luz de la mañana ayuda a ordenar el reloj del cuerpo: abre la cortina apenas despiertes.' },
  { z: 'sueno', t: 'El café de la tarde puede seguir haciendo efecto a la hora de dormir. Prueba dejarlo antes de las 15:00.', cuando: 'sueno' },
  { z: 'sueno', t: 'Una pieza oscura, fresca y silenciosa ayuda a dormir más profundo.' },
  { z: 'sueno', t: 'Si no te puedes dormir en unos 20 minutos, levántate a hacer algo tranquilo con poca luz y vuelve cuando tengas sueño.', cuando: 'sueno' },
  { z: 'sueno', t: 'Dejar el celular fuera de la cama hace más fácil soltarlo.', cuando: 'sueno' },
  { z: 'sueno', t: 'Una siesta corta, de unos 20 minutos y antes de las 16:00, descansa sin quitarte el sueño de la noche.' },
  { z: 'sueno', t: 'El alcohol da sueño al principio pero hace el sueño más liviano en la segunda mitad de la noche.' },
  { z: 'sueno', t: 'Anotar lo pendiente antes de acostarte ayuda a que la cabeza no siga dándole vueltas.' },
  // plata
  { z: 'plata', t: 'Separar el ahorro apenas llega la plata funciona mejor que ahorrar lo que sobra al final.' },
  { z: 'plata', t: 'Un colchón para imprevistos evita que un gasto inesperado se coma el ahorro.' },
  { z: 'plata', t: 'Antes de una compra que no tenías planeada, espera 24 horas. Si mañana todavía la quieres, cómprala.' },
  { z: 'plata', t: 'Anotar cada gasto, aunque sea chico, es lo que más ayuda a saber en qué se va la plata.', cuando: 'finanzas' },
  { z: 'plata', t: 'Los gastos hormiga (café, snack, delivery) suelen sumar más de lo que uno cree. Míralos una semana completa.', cuando: 'finanzas' },
  { z: 'plata', t: 'Revisa tus suscripciones una vez al mes: las que no usas son plata que se va sola.' },
  { z: 'plata', t: 'Comprar el envase grande solo ahorra si lo alcanzas a usar antes de que se eche a perder.' },
  { z: 'plata', t: 'Pagar las cuentas apenas llegan evita intereses y recargos por atraso.' },
  { z: 'plata', t: 'Ponerle nombre a una meta de ahorro (viaje, emergencias, notebook) hace más fácil no tocarla.' },
  { z: 'plata', t: 'Un fondo de emergencia de tres meses de gastos es la meta que recomiendan casi todos los asesores financieros.' },
  { z: 'plata', t: 'Las cuotas sin interés igual comprometen la plata de los meses que vienen. Súmalas a tus gastos fijos.' },
  { z: 'plata', t: 'Si te pasaste esta semana, no pasa nada: ajusta la próxima y sigue anotando.', cuando: 'finanzas' },
  // libros (idea en dos líneas, con por qué sirve)
  { z: 'libros', t: '"Hábitos atómicos", de James Clear: los cambios chicos y repetidos ganan a los grandes propósitos. Sirve para armar rutinas que duren.' },
  { z: 'libros', t: '"Por qué dormimos", de Matthew Walker: el sueño afecta la memoria, el apetito y el ánimo. Sirve para tomarse en serio la hora de dormir.' },
  { z: 'libros', t: '"La psicología del dinero", de Morgan Housel: con la plata pesa más el comportamiento que la inteligencia. Sirve para ahorrar sin agobio.' },
  { z: 'libros', t: '"El poder de los hábitos", de Charles Duhigg: cada hábito tiene una señal, una rutina y una recompensa. Sirve para cambiar uno sin pelear con la fuerza de voluntad.' },
  { z: 'libros', t: '"Trabajo profundo", de Cal Newport: concentrarse sin interrupciones es una habilidad que se entrena. Sirve para estudiar o trabajar mejor en menos tiempo.' },
  { z: 'libros', t: '"Padre rico, padre pobre", de Robert Kiyosaki: distinguir lo que te da plata de lo que te la quita. Sirve como primera mirada a las finanzas, con espíritu crítico.' },
  { z: 'libros', t: '"Los 4 acuerdos", de Miguel Ruiz: no tomarse las cosas personales y hacer lo mejor posible cada día. Sirve para los días en que nada resulta.' },
  { z: 'libros', t: '"El hombre en busca de sentido", de Viktor Frankl: incluso en lo difícil se puede elegir la actitud. Sirve para poner perspectiva.' },
  { z: 'libros', t: '"Mindset", de Carol Dweck: las capacidades se desarrollan con práctica. Sirve para no rendirse cuando algo cuesta al principio.' },
  { z: 'libros', t: '"Ikigai", de Héctor García y Francesc Miralles: tener algo que hacer cada mañana se asocia a vivir mejor. Sirve para pensar en tus prioridades.' },
  { z: 'libros', t: '"Esencialismo", de Greg McKeown: hacer menos cosas pero mejor. Sirve cuando la lista de pendientes no se acaba nunca.' }
];

export function consejoDelDia(fecha, contexto = {}) {
  const n = Math.floor(new Date(fecha + 'T12:00:00').getTime() / 86400000);
  const dirigidos = CONSEJOS.filter(c => c.cuando && contexto[c.cuando]);
  if (dirigidos.length && n % 2 === 0) return dirigidos[n % dirigidos.length].t;
  return CONSEJOS[(n * 7) % CONSEJOS.length].t;
}
