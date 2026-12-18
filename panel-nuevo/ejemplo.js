// Datos inventados. Precios y reglas iguales a los del agente de la demo.
// Las fechas se calculan desde hoy y el reloj queda fijo a las 8 de la mañana.
export const CUENTAS = {
  marta: { posada: 'Posada Quebrada', duena: 'Marta', lugar: 'Humahuaca, 7 habitaciones, sin sistema de reservas' },
  ramiro: { posada: 'Hostal del Cerro', duena: 'Ramiro', lugar: 'Tilcara, 10 habitaciones, con sistema de reservas' },
};

export function ejemplo(cuenta = 'marta') {
  const hoy = new Date(); hoy.setHours(8, 0, 0, 0);
  const dia = n => { const d = new Date(hoy); d.setDate(d.getDate() + n); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'); };
  const hora = (n, h, m) => { const d = new Date(hoy); d.setDate(d.getDate() + n); d.setHours(h, m); return +d; };
  const corta = n => new Date(dia(n) + 'T12:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'long' });
  const rango = (x, y) => `del ${dia(x).slice(0, 7) === dia(y).slice(0, 7) ? +dia(x).slice(8) : corta(x)} al ${corta(y)}`;
  const h = t => ['h', t], a = t => ['a', t];
  const r = (id, tipo, nombre, x, y, extra) => ({ id, tipo, nombre, desde: dia(x), hasta: dia(y), estado: 'confirmada', ...extra });
  const simple = (id, cuando, nombre, resumen, ...charla) => ({ id, inicio: cuando, nombre, resumen, tipo: 'resuelta', charla });
  if (cuenta === 'ramiro') return cerro({ hoy, dia, hora, rango, h, a, r, simple });
  return {
    cuenta, fuente: 'aca', historia: historia(hoy, 4, [120000, 150000, 180000], 7),
    posada: 'Posada Quebrada', duena: 'Marta', cuartos: { matrimonial: 3, twin: 2, triple: 1, familiar: 1 }, ahora: +hoy, prendido: true,
    reservas: [
      r('r1', 'matrimonial', 'Carolina Méndez', 11, 13, { estado: 'pre', tel: '0', personas: 2, vence: hora(0, 11, 40), consulta: 'carolina', total: 240000, seña: 72000, sena: 'El asistente le mandó el link de Mercado Pago por la seña.' }),
      r('r2', 'triple', 'Diego Sosa', 9, 12, { estado: 'pre', tel: '0', personas: 3, vence: hora(0, 13, 15), consulta: 'diego', total: 450000, seña: 135000, sena: 'Prefiere transferir: le faltan los datos de tu cuenta.' }),
      r('r3', 'matrimonial', 'Familia Ortiz', 0, 3), r('r4', 'matrimonial', 'Laura Pinto', -2, 0), r('r5', 'twin', 'Tomás y Nacho', 1, 4),
      r('r6', 'familiar', 'Los Aguirre', 0, 5), r('r7', 'triple', 'Silvia Rey', 4, 7), r('r8', 'matrimonial', 'Emma Dubois', 2, 6), r('r9', 'twin', 'Hermanas Vega', 8, 11), r('r10', 'familiar', 'Gustavo Lima', 9, 13),
    ],
    consultas: [
      { id: 'julia', inicio: hora(0, 6, 50), nombre: 'Julia Ferrari', tel: '0', tipo: 'responder',
        resumen: `Son siete personas, ${rango(16, 18)}. Pregunta si les hacen precio.`,
        charla: [h(`Buen día! somos 7 amigas, ${rango(16, 18)}. Nos hacen precio?`), a('¡Buen día! Para 7 personas hacen falta varias habitaciones, y los descuentos los ve el equipo. ¿Me decís tu nombre?'), h('Julia Ferrari'), a('Gracias, Julia. Le paso tu consulta al equipo y una persona te responde por este mismo chat a partir de las 8.')] },
      { id: 'diego', inicio: hora(0, 1, 15), nombre: 'Diego Sosa', tel: '0', tipo: 'pre', resumen: `Pre-reservó la triple ${rango(9, 12)}.`,
        charla: [h(`Hola, una triple ${rango(9, 12)} puede ser?`), a('¡Hola! Sí, hay lugar. Son 3 noches, $150.000 por noche con desayuno incluido. ¿Querés que te la pre-reserve?'), h('Sí dale. Diego Sosa'), a('Listo, Diego. La habitación quedó pre-reservada por 12 horas. ¿La seña del 30% preferís pagarla con Mercado Pago o por transferencia?'), h('transferencia'), a('Perfecto, el equipo te pasa los datos a partir de las 8 de la mañana.')] },
      simple('pablo', hora(0, 0, 25), 'Pablo Ruiz', 'Preguntó el precio de la familiar. Dijo que lo habla con la familia.', h(`Buenas, precio para 4 ${rango(20, 23)}?`), a('¡Hola! Tenemos la habitación familiar. Son 3 noches, $180.000 por noche con desayuno incluido. ¿Querés que te la pre-reserve?'), h('lo hablo con mi familia y te digo'), a('Dale, cualquier cosa escribime por acá.')),
      { id: 'carolina', inicio: hora(-1, 23, 40), nombre: 'Carolina Méndez', tel: '0', tipo: 'pre', resumen: `Pre-reservó la doble matrimonial ${rango(11, 13)}.`,
        charla: [h(`Hola! tienen lugar ${rango(11, 13)}? somos 2`), a('¡Hola! Sí, tenemos doble matrimonial y doble twin. Son 2 noches, $120.000 por noche con desayuno incluido. ¿Cuál preferís?'), h('la matrimonial'), a('Perfecto. ¿Me pasás tu nombre y apellido?'), h('Carolina Méndez'), a('Gracias, Carolina. La habitación quedó pre-reservada por 12 horas. ¿La seña del 30% preferís pagarla con Mercado Pago o por transferencia?'), h('mercado pago'), a('2 noches × $120.000 = $240.000; la seña del 30% es $72.000. Te dejo el link de pago. La reserva queda confirmada cuando el equipo verifica el pago. [[PAGO:72000]]')] },
      simple('anna', hora(-1, 22, 10), 'Anna Keller', 'Preguntó en inglés por el desayuno y el estacionamiento.', h('Hi! What time is breakfast? And do you have parking?'), a('Hi! Breakfast is included and served from 7:30 to 10:30. We have free outdoor parking, 6 spots, first come first served.'), h('Perfect, thank you')),
      simple('r6c', hora(-2, 23, 5), 'Vanina Aguirre', 'Preguntó a qué hora puede llegar.', h('Hola, llegamos tipo 12, se puede dejar el auto?'), a('¡Hola! El ingreso es desde las 14, pero pueden dejar el equipaje antes. El estacionamiento no tiene cargo y es por orden de llegada.'), h('genial gracias')),
      simple('marc', hora(-2, 21, 30), 'Marcelo Funes', 'Preguntó si aceptan mascotas.', h('Aceptan perros?'), a('Hola, no se admiten mascotas en la posada.'), h('uh bueno gracias igual')),
      simple('emma', hora(-3, 2, 20), 'Emma Dubois', 'Preguntó cómo llegar desde San Salvador de Jujuy.', h('Hola! como llego desde Jujuy capital?'), a('¡Hola! Son unos 84 km por la Ruta 9, alrededor de 1 h 30 en auto. También hay colectivos frecuentes desde la terminal de San Salvador de Jujuy.')),
      simple('rod', hora(-4, 0, 50), 'Rodrigo Paz', 'Preguntó si hay pileta.', h('tienen pileta?'), a('Hola, no tenemos pileta. Sí hay un patio con vista a los cerros.')),
      simple('silvia', hora(-5, 23, 15), 'Silvia Rey', 'Preguntó si tienen calefacción.', h('hola las habitaciones tienen calefaccion?'), a('¡Hola! Sí, todas tienen calefacción, baño privado y agua caliente.'), h('buenisimo')),
    ],
    precios: [['Doble', 85000, 120000], ['Triple', 105000, 150000], ['Familiar', 125000, 180000]],
    sabe: [['Temporada alta', 'Del 15 de diciembre al 28 de febrero, Semana Santa, julio y fines de semana largos. Mínimo dos noches.'], ['Ingreso y salida', 'Entran desde las 14:00 y salen hasta las 10:30.'], ['Desayuno', 'Incluido, de 7:30 a 10:30.'], ['Seña', '30% por Mercado Pago o transferencia.'], ['Cancelación', 'Sin cargo hasta 7 días antes. Después, la seña no se devuelve.'], ['Estacionamiento', 'Sin cargo, 6 lugares por orden de llegada.'], ['Mascotas', 'No se admiten.']],
  };
}

// Segunda posada inventada: usa un sistema de reservas, así que el calendario de acá es solo lo que hizo el asistente.
function cerro({ hoy, dia, hora, rango, h, a, r, simple }) {
  return {
    cuenta: 'ramiro', fuente: 'sistema', historia: historia(hoy, 6, [95000, 130000, 160000], 11),
    posada: 'Hostal del Cerro', duena: 'Ramiro', cuartos: { matrimonial: 4, twin: 3, triple: 2, familiar: 1 }, ahora: +hoy, prendido: true,
    reservas: [
      r('c1', 'twin', 'Lucas Ferreyra', 6, 8, { estado: 'pre', tel: '0', personas: 2, vence: hora(0, 10, 5), consulta: 'lucas', total: 190000, seña: 57000, sena: 'El asistente le mandó el link de Mercado Pago por la seña.' }),
      r('c2', 'matrimonial', 'Familia Gómez', 0, 2), r('c3', 'triple', 'Pedro y amigos', -1, 0), r('c4', 'matrimonial', 'Ana Ribeiro', 3, 6), r('c5', 'familiar', 'Los Benítez', 5, 9),
    ],
    consultas: [
      { id: 'sofia', inicio: hora(0, 7, 20), nombre: 'Sofía Herrera', tel: '0', tipo: 'responder',
        resumen: `Quiere saber si pueden hacer factura A para un grupo de trabajo, ${rango(12, 14)}.`,
        charla: [h(`Hola, somos 6 compañeros de trabajo ${rango(12, 14)}. Hacen factura A?`), a('¡Hola! Eso lo ve el equipo. ¿Me decís tu nombre?'), h('Sofía Herrera'), a('Gracias, Sofía. Le paso tu consulta al equipo y te responden por este mismo chat a partir de las 8.')] },
      { id: 'lucas', inicio: hora(0, 2, 40), nombre: 'Lucas Ferreyra', tel: '0', tipo: 'pre', resumen: `Pre-reservó la doble twin ${rango(6, 8)}.`,
        charla: [h(`Buenas! una twin ${rango(6, 8)}?`), a('¡Hola! Sí, hay lugar. Son 2 noches, $95.000 por noche con desayuno. ¿Querés que te la pre-reserve?'), h('Si. Lucas Ferreyra'), a('Listo, Lucas. Quedó pre-reservada por 12 horas. ¿La seña del 30% la pagás con Mercado Pago o por transferencia?'), h('mp'), a('2 noches × $95.000 = $190.000; la seña del 30% es $57.000. Te dejo el link de pago. [[PAGO:57000]]')] },
      simple('joao', hora(0, 0, 5), 'João Silva', 'Preguntó en portugués si hay excursiones a la Serranía de Hornocal.', h('Olá! Vocês organizam passeio ao Hornocal?'), a('Olá! Não organizamos, mas recomendamos agências em Humahuaca. O passeio leva umas 3 horas e o melhor horário é no fim da tarde.')),
      simple('mica', hora(-1, 23, 15), 'Micaela Ortiz', 'Preguntó si el desayuno tiene opciones sin TACC.', h('hola, el desayuno tiene cosas sin tacc?'), a('¡Hola! Sí, avisando antes preparamos opciones sin TACC.')),
      simple('kevin', hora(-2, 1, 30), 'Kevin Brown', 'Preguntó en inglés cómo llegar desde el aeropuerto.', h('Hi, how do I get there from the airport?'), a('Hi! From Jujuy airport it is about 2 hours by car on Route 9. You can take a taxi to the bus terminal and a bus to Tilcara.')),
    ],
    precios: [['Doble', 70000, 95000], ['Triple', 95000, 130000], ['Familiar', 120000, 160000]],
    sabe: [['Temporada alta', 'Del 15 de diciembre al 28 de febrero, Semana Santa y julio.'], ['Ingreso y salida', 'Entran desde las 13:00 y salen hasta las 10:00.'], ['Desayuno', 'Incluido, de 7:30 a 10:00. Con opciones sin TACC avisando antes.'], ['Seña', '30% por Mercado Pago o transferencia.'], ['Cancelación', 'Sin cargo hasta 10 días antes.'], ['Mascotas', 'Se admiten perros chicos.']],
  };
}

// Charlas inventadas de los 30 días anteriores, solo para la pantalla de números. Siempre salen iguales.
function historia(hoy, base, precios, semilla) {
  let x = semilla; const azar = () => (x = (x * 16807) % 2147483647) / 2147483647;
  const elegir = pesos => { let t = azar() * pesos.reduce((s, p) => s + p[1], 0); for (const [v, p] of pesos) if ((t -= p) <= 0) return v; return pesos[0][0]; };
  const HORAS = [...Array(24)].map((_, h) => [h, h >= 20 || h < 1 ? 9 : h < 7 ? 2 : h < 12 ? 4 : 5]);
  const out = [];
  for (let n = 30; n >= 1; n--) {
    const d = new Date(hoy); d.setDate(d.getDate() - n);
    const finde = [5, 6].includes(d.getDay()), k = Math.round(base * (finde ? 1.5 : 1) * (0.6 + azar() * 0.8));
    for (let i = 0; i < k; i++) {
      const t = new Date(d); t.setHours(elegir(HORAS), Math.floor(azar() * 60));
      const tipo = elegir([['resuelta', 70], ['pre', 16], ['responder', 14]]), noches = 1 + Math.floor(azar() * 3);
      out.push({ inicio: +t, tipo, idioma: elegir([['Castellano', 84], ['Inglés', 8], ['Portugués', 6], ['Francés', 2]]),
        tema: tipo === 'pre' ? 'Precio y lugar' : elegir([['Precio y lugar', 40], ['Servicios', 22], ['Paseos', 16], ['Cómo llegar', 12], ['Otra cosa', 10]]),
        segundos: Math.round(4 + azar() * 9), total: tipo === 'pre' ? noches * precios[Math.floor(azar() * 3)] : 0 });
    }
  }
  return out;
}
