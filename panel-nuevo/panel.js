import { ejemplo, CUENTAS } from './ejemplo.js';
import { pedir as pedirSupabase, haySesion, entrar as entrarSupabase, salir as salirSupabase, configurado } from './datos.js';

const TIPOS = { matrimonial: 'Doble matrimonial', twin: 'Doble twin', triple: 'Triple', familiar: 'Familiar' };
const DIA = 864e5;
let D, real = false, corrida = 0, busca = '', lugar = null, instalar = null;

/* ---------- utilidades ---------- */
const $ = id => document.getElementById(id);
function el(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k === 'style' || k.includes('-') || k === 'for') e.setAttribute(k, v); else e[k] = v;
  e.append(...hijos.flat(3).filter(Boolean)); return e;
}
const boton = (t, f, className = '') => el('button', { type: 'button', textContent: t, onclick: f, className });
const pila = x => (x.nombre || 'el huésped').split(' ')[0];
const fecha = s => new Date(s + 'T12:00');
const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-');
const hoy = () => iso(new Date(D.ahora));
const mas = (s, n) => { const d = fecha(s); d.setDate(d.getDate() + n); return iso(d); };
const f = (d, o) => d.toLocaleDateString('es-AR', o);
const larga = s => f(fecha(s), { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
const reloj = ms => { const d = new Date(ms); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
const plata = n => '$' + Number(n).toLocaleString('es-AR');
const num = n => ['ninguna', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'][n] ?? String(n);
const mayus = s => s[0].toUpperCase() + s.slice(1);
const norma = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const estadia = r => `del ${r.desde.slice(0, 7) === r.hasta.slice(0, 7) ? f(fecha(r.desde), { weekday: 'long' }) + ' ' + fecha(r.desde).getDate() : larga(r.desde)} al ${larga(r.hasta)}`;
const etiqueta = t => el('span', { className: 'tipo', style: `--c:var(--${t})`, textContent: TIPOS[t] });
const sesion = { get: () => { try { return localStorage.getItem('panel-cuenta'); } catch { return null; } }, set: v => { try { v ? localStorage.setItem('panel-cuenta', v) : localStorage.removeItem('panel-cuenta'); } catch {} } };
let cuenta = sesion.get(), periodo = 30;

/* ---------- cómo se ve ---------- */
const COLORES = { violeta: ['Violeta', '#38347A'], verde: ['Verde', '#2F5D4C'], terracota: ['Terracota', '#9A3A22'], azul: ['Azul', '#1F4E79'] };
const aspecto = (() => { try { return JSON.parse(localStorage.getItem('mi-posada-aspecto')) || {}; } catch { return {}; } })();
const oscuroSistema = matchMedia('(prefers-color-scheme: dark)');
function aplicarAspecto() {
  const r = document.documentElement, oscuro = aspecto.tema === 'oscuro' || (aspecto.tema === 'sistema' && oscuroSistema.matches);
  r.dataset.tema = oscuro ? 'oscuro' : 'claro';
  aspecto.color && aspecto.color !== 'violeta' ? r.dataset.color = aspecto.color : delete r.dataset.color;
  aspecto.letra === 'grande' ? r.dataset.letra = 'grande' : delete r.dataset.letra;
  document.querySelector('meta[name=theme-color]').content = oscuro ? '#2B2236' : '#FFE3CF';
}
function cambiarAspecto(k, v) { aspecto[k] = v; try { localStorage.setItem('mi-posada-aspecto', JSON.stringify(aspecto)); } catch {} aplicarAspecto(); dibujar(); }
oscuroSistema.addEventListener('change', () => { if (aspecto.tema === 'sistema') aplicarAspecto(); });
aplicarAspecto();
function bloqueAspecto() {
  const grupo = (titulo, k, ops, actual) => [el('h3', { textContent: titulo }), el('div', { className: 'botones', role: 'group', ariaLabel: titulo },
    ops.map(([v, t, m]) => el('button', { type: 'button', ariaPressed: String(actual === v), onclick: () => cambiarAspecto(k, v) }, m && el('span', { className: 'muestra', style: `--m:${m}`, ariaHidden: 'true' }), t)))];
  return [el('h2', { textContent: 'Cómo se ve' }), el('div', { className: 'aspecto' },
    grupo('Colores', 'tema', [['claro', 'De día'], ['oscuro', 'De noche'], ['sistema', 'Como el celular']], aspecto.tema || 'claro'),
    grupo('Tamaño de la letra', 'letra', [['normal', 'Normal'], ['grande', 'Más grande']], aspecto.letra || 'normal'),
    grupo('Color de los botones', 'color', Object.entries(COLORES).map(([v, [t, m]]) => [v, t, m]), aspecto.color || 'violeta')),
    el('p', { className: 'quien', textContent: 'Queda guardado en este celular o esta compu.' })];
}

/* ---------- datos ---------- */
async function pedir(accion, extra = {}) {
  try { return await pedirSupabase(accion, extra); }
  catch (e) { throw e.codigo || !['AbortError', 'TypeError'].includes(e.name) ? e : Error('No hay conexión. Probá de nuevo en un minuto.'); }
}
const enSerio = (accion, extra) => real ? pedir(accion, extra) : Promise.resolve();

async function cargar() {
  if (await haySesion()) {
    afuera(false); $('aviso').className = ''; $('aviso').textContent = '';
    $('main').replaceChildren(el('p', { textContent: 'Buscando lo de anoche…' }));
    try { D = await pedir('datos'); real = true; }
    catch (e) {
      D = null; real = false;
      $('main').replaceChildren(el('h1', { textContent: 'No pudimos traer tus datos' }), el('p', { textContent: e.message }),
        el('div', { className: 'botones' }, boton('Reintentar', cargar, 'si'), boton('Salir', salir)));
      return;
    }
    return dibujar();
  }
  if (!CUENTAS[cuenta]) return pedirCuenta();
  D = ejemplo(cuenta); real = false; afuera(false); $('aviso').className = 'suave'; $('aviso').textContent = 'Esto es un ejemplo: la posada y los huéspedes son inventados.'; return dibujar();
}
function afuera(si) { document.body.classList.toggle('afuera', si); $('lado').hidden = si; }
function pedirCuenta(error) {
  D = null; afuera(true);
  $('aviso').className = 'suave'; $('aviso').textContent = configurado ? '' : 'Todavía no está conectada la base de datos: solo andan las posadas de ejemplo.';
  const u = el('input', { id: 'usuario', type: 'email', autocomplete: 'username', required: true, autocapitalize: 'none', spellcheck: false });
  const c = el('input', { id: 'clave', type: 'password', autocomplete: 'current-password', required: true });
  const entrar = id => { cuenta = id; sesion.set(id); if (!location.hash) history.replaceState(null, '', '#hoy'); cargar(); };
  $('main').replaceChildren(el('div', { className: 'entrar' },
    el('p', { className: 'marca-mp', textContent: 'Mi posada' }), el('h1', { textContent: 'Entrar a tu posada' }),
    el('p', { textContent: 'Lo que el asistente atendió, lo que te queda por decidir y cómo le fue.' }),
    error && el('p', { className: 'error', role: 'alert', textContent: error }),
    el('form', { onsubmit: async e => {
        e.preventDefault(); const boton = e.submitter; if (boton) { boton.disabled = true; boton.textContent = 'Entrando…'; }
        try { await entrarSupabase(u.value, c.value); if (!location.hash) history.replaceState(null, '', '#hoy'); cargar(); }
        catch (err) { pedirCuenta(err.message); } } },
      el('label', { for: 'usuario', textContent: 'Tu mail' }), u,
      el('label', { for: 'clave', textContent: 'Tu clave' }), c,
      el('div', { className: 'botones' }, el('button', { className: 'si', textContent: 'Entrar' }))),
    el('h2', { textContent: 'Probar con una posada de ejemplo' }),
    el('ul', { className: 'cuentas' }, Object.entries(CUENTAS).map(([id, x]) => el('li', {}, el('button', { type: 'button', onclick: () => entrar(id) }, el('b', { textContent: x.posada }), el('span', { textContent: `Entra ${x.duena}. ${x.lugar}.` }))))),
        el('p', {}, el('a', { href: '../', textContent: 'Volver a la página del asistente' }))));
}
async function salir() {
  if (real) { try { await salirSupabase(); } catch {} }
  sesion.set(null); cuenta = null; real = false; busca = ''; lugar = null; corrida = 0; D = null; pedirCuenta();
}
$('salir').onclick = salir;
/* ---------- hoy ---------- */
function falta(r) {
  const m = Math.round((r.vence - D.ahora) / 6e4);
  if (m <= 0) return `La pre-reserva venció ${hoy() === iso(new Date(r.vence)) ? 'hoy' : 'el ' + larga(iso(new Date(r.vence)))} a las ${reloj(r.vence)}.`;
  const h = Math.floor(m / 60), t = [h && `${h} ${h === 1 ? 'hora' : 'horas'}`, m % 60 && `${m % 60} ${m % 60 === 1 ? 'minuto' : 'minutos'}`].filter(Boolean).join(' y ');
  return `Guardada hasta las ${reloj(r.vence)}. Vence en ${t}.`;
}
const urge = r => r.vence - D.ahora < 2 * 36e5;
const noches = r => Math.round((fecha(r.hasta) - fecha(r.desde)) / DIA);
const cuanto = r => r.total ? `${noches(r)} ${noches(r) === 1 ? 'noche' : 'noches'}: ${plata(r.total)}.${r.seña ? ` Seña: ${plata(r.seña)}.` : ''}` : '';
const charlaDe = r => D.consultas.find(c => c.id === r.consulta);
const verCharla = c => c && Object.assign(boton('Ver la charla', () => abrirCharla(c), 'link'), { ariaLabel: `Ver la charla con ${c.nombre || 'sin nombre'}` });

function pendientes() {
  const avisar = [...D.reservas, ...(D.liberadas ??= [])].filter(r => r.avisar);
  return [...D.consultas.filter(c => c.tipo === 'responder' && !c.contestada), ...D.reservas.filter(r => r.estado === 'pre' && !r.avisar).sort((a, b) => a.vence - b.vence), ...avisar];
}
function filaPendiente(x) {
  const t = el('div'), b = el('div', { className: 'botones' });
  t.append(el('h3', { textContent: x.nombre || 'No dijo su nombre' }));
  if (x.avisar) {
    t.append(el('p', { className: 'fuerte', textContent: x.avisar === 'confirmada' ? 'Confirmada. Falta avisarle.' : 'Habitación liberada. Falta avisarle.' }), el('p', {}, etiqueta(x.tipo), ' ', mayus(estadia(x))));
    b.append(...[x.tel && boton('Avisarle por WhatsApp', () => escribir(x), 'si'), boton('Ya le avisé', () => avisado(x))].filter(Boolean));
  } else if (x.desde) {
    t.append(el('p', { className: 'que', textContent: x.vence <= D.ahora ? 'Venció la pre-reserva: sigue guardada hasta que la confirmes o la liberes' : 'Pre-reservó y espera que confirmes' }), el('p', {}, etiqueta(x.tipo), ` ${mayus(estadia(x))}${x.personas ? `, ${x.personas} ${x.personas == 1 ? 'persona' : 'personas'}` : ''}.`), cuanto(x) && el('p', { className: 'fuerte', textContent: cuanto(x) }), el('p', { textContent: x.sena || 'Antes de confirmar, fijate si entró la seña.' }), el('p', { className: 'vence' + (urge(x) ? ' urge' : ''), textContent: falta(x) }));
    b.append(...[boton('Confirmar', () => confirmar(x), 'si'), boton('Liberar la habitación', () => liberar(x)), verCharla(charlaDe(x))].filter(Boolean));
  } else {
    t.append(el('p', { className: 'que', textContent: `Te escribió a las ${reloj(x.inicio)} y espera que le contestes` }), el('p', { textContent: x.resumen }));
    b.append(...[x.tel && boton('Escribirle', () => escribir(x), 'si'), boton('Ya le contesté', () => contestada(x, true)), verCharla(x)].filter(Boolean));
  }
  for (const y of b.children) y.ariaLabel ??= `${y.textContent}, ${x.nombre || 'sin nombre'}`;
  return el('li', { className: 'fila pend ' + (x.avisar ? 'p-avisar' : x.desde ? 'p-pre' : 'p-resp'), style: x.tipo && TIPOS[x.tipo] ? `--c:var(--${x.tipo})` : '' }, t, b);
}
function vistaHoy() {
  const p = pendientes(), desde = D.ahora - 12 * 36e5, noche = D.consultas.filter(c => c.inicio >= desde), n = noche.length, k = p.length;
  const pres = D.reservas.filter(r => r.estado === 'pre' && r.consulta && noche.some(c => c.id === r.consulta)), plataPre = pres.reduce((s, r) => s + (r.total || 0), 0);
  const frase = [n === 0 ? 'Anoche no escribió nadie.' : n === 1 ? 'Anoche escribió una persona y el asistente la atendió.' : `Anoche escribieron ${num(n)} personas y el asistente las atendió a todas.`,
    pres.length ? `Dejó ${pres.length === 1 ? 'una habitación pre-reservada' : `${num(pres.length)} habitaciones pre-reservadas`}${plataPre ? ` por ${plata(plataPre)}` : ''}.` : '',
    k === 0 ? 'No queda nada por decidir.' : k === 1 ? 'Te queda una cosa para decidir.' : `Te quedan ${num(k)} cosas para decidir.`].filter(Boolean).join(' ');
  const gente = (titulo, campo, nada) => { const l = D.reservas.filter(r => r.estado === 'confirmada' && r.origen !== 'bloqueo' && r[campo] === hoy()); return [el('h2', { textContent: titulo }), l.length ? el('ul', { className: 'dos' }, l.map(r => el('li', {}, el('span', { className: 'fuerte', textContent: r.nombre + ' ' }), etiqueta(r.tipo)))) : el('p', { className: 'vacio', textContent: nada })]; };
  const hechas = [...D.consultas.filter(c => c.contestada), ...D.reservas.filter(r => r.hecha), ...(D.liberadas ?? []).filter(r => r.hecha)];
  const otras = noche.filter(c => c.tipo === 'resuelta');
  return [el('h1', { textContent: `${new Date(D.ahora).getHours() < 12 ? 'Buen día' : 'Hola'}, ${D.duena}` }), el('p', { className: 'frase', textContent: frase }),
    el('div', { className: 'hoy' }, el('div', {},
      el('h2', { textContent: 'Para decidir' }), k ? el('ul', {}, p.map(filaPendiente)) : el('p', { className: 'vacio', textContent: 'Está todo al día.' }),
      hechas.length && [el('h2', { textContent: 'Ya resolviste' }), el('ul', { className: 'dos' }, hechas.map(x => el('li', {}, el('span', { className: 'fuerte', textContent: (x.nombre || 'Sin nombre') + '. ' }), x.hecha || 'Ya le contestaste.', x.contestada && el('div', { className: 'botones' }, boton('Todavía no le contesté', () => contestada(x, false), 'link')))))],
      otras.length && [el('h2', { textContent: 'Ya les contestó el asistente' }), otras.map(botonConsulta)]),
    el('div', { className: 'lado-hoy' }, gente('Llegan hoy', 'desde', 'Hoy no llega nadie.'), gente('Se van hoy', 'hasta', 'Hoy no se va nadie.')))];
}

/* ---------- acciones ---------- */
function preguntar({ titulo, texto, cita, nota, botones }) {
  for (const [id, v] of [['dt', titulo], ['dp', texto], ['dq', cita], ['dn', nota]]) { $(id).textContent = v ?? ''; $(id).hidden = !v; }
  $('db').replaceChildren(...botones.map(b => b instanceof Node ? b : boton(b[0], () => { $('dialogo').close(); b[1]?.(); }, b[2])));
  if (!$('dialogo').open) $('dialogo').showModal();
}
let ocupado = false;
async function hacer(accion, extra, despues) {
  if (ocupado) return; ocupado = true; document.body.ariaBusy = 'true';
  try { await enSerio(accion, extra); despues(); dibujar(); $('main').focus({ preventScroll: true }); }
  catch (e) { preguntar({ titulo: 'No se pudo', texto: e.message, nota: 'Actualizá la página para ver cómo quedó.', botones: [['Entendido', null, 'si']] }); }
  finally { ocupado = false; document.body.ariaBusy = 'false'; }
}
const ids = r => ({ id: r.id, tipo: r.tipo });
const confirmar = r => preguntar({ titulo: `¿Confirmás a ${r.nombre}?`, texto: `${TIPOS[r.tipo]}, ${estadia(r)}. ${r.sena || 'Fijate antes si entró la seña.'}`, nota: 'Queda ocupada: el asistente ya no la ofrece. Después le avisás por WhatsApp.',
  botones: [['Confirmar', () => hacer('confirmar', ids(r), () => { r.estado = 'confirmada'; r.avisar = 'confirmada'; }), 'si'], ['Todavía no']] });
const liberar = r => preguntar({ titulo: `¿${pila(r)} ya pagó la seña?`, texto: 'Si liberás la habitación, el asistente la vuelve a ofrecer y no se puede deshacer. Si no sabés si pagó, fijate antes en tu cuenta.',
  botones: [['Ya pagó o no sé: dejarla guardada', null, 'si'], ['No pagó: liberar la habitación', () => hacer('liberar', ids(r), () => { D.reservas = D.reservas.filter(x => x !== r); r.avisar = 'liberada'; D.liberadas.push(r); })]] });
const avisado = r => hacer('avisado', { id: r.id }, () => { r.hecha = r.avisar === 'confirmada' ? 'Confirmada y avisada.' : 'Habitación liberada y avisada.'; r.avisar = null; });
const contestada = (c, si) => hacer('contestada', { id: c.id, si }, () => { c.contestada = si; });

function escribir(x) {
  const hola = `Hola ${pila(x)}, soy ${D.duena}, de ${D.posada}.`;
  const texto = x.avisar === 'confirmada' ? `${hola} Te confirmo la habitación ${TIPOS[x.tipo].toLowerCase()}, ${estadia(x)}. El ingreso es desde las 14. ¡Nos vemos!`
    : x.avisar ? `${hola} No pudimos mantener la pre-reserva ${estadia(x)}. Si todavía te interesa, escribime y vemos si hay lugar.` : `${hola} Vi tu consulta y te contesto yo.`;
  const fin = () => x.avisar ? avisado(x) : contestada(x, true);
  preguntar(real
    ? { titulo: `Mensaje para ${pila(x)}`, texto: 'Se abre WhatsApp con este mensaje. Lo podés cambiar antes de mandarlo.', cita: texto,
        botones: [el('a', { className: 'si', href: `https://wa.me/${x.tel}?text=${encodeURIComponent(texto)}`, target: '_blank', rel: 'noopener noreferrer', textContent: 'Abrir WhatsApp' }), ['Ya se lo mandé', fin], ['Volver']] }
    : { titulo: `Mensaje para ${pila(x)}`, texto: `En tu posada, acá se abre el WhatsApp de ${pila(x)} con este mensaje escrito. Lo podés cambiar antes de mandarlo.`, cita: texto, nota: 'Como esto es un ejemplo, no se manda nada.',
        botones: [['Hacer de cuenta que lo mandé', fin, 'si'], ['Volver']] });
}

/* ---------- charla ---------- */
async function abrirCharla(c) {
  $('quien').textContent = c.nombre || 'Sin nombre';
  const poner = ch => $('mensajes').replaceChildren(...(ch.length ? ch : [['a', 'La charla está vacía.']]).map(([de, t]) => {
    const m = /\[\[\s*PAGO\s*:?([^\]]*)\]\]/i.exec(t), monto = m && parseInt(m[1].replace(/\D/g, ''), 10);
    return el('li', { className: de }, el('b', { textContent: de === 'h' ? (c.nombre ? pila(c) : 'Huésped') : 'El asistente' }), t.replace(/\[\[[^\]]*\]\]/g, '').trim(),
      m && boton(`Pagar la seña con Mercado Pago${monto > 0 ? ` (${plata(monto)})` : ''}`, () => preguntar({ titulo: 'Acá el huésped paga la seña', texto: `En tu posada, este botón es un link de Mercado Pago: ${pila(c)} paga ${monto > 0 ? `los ${plata(monto)} de la seña` : 'la seña'} y la plata entra en tu cuenta. Cuando la ves, confirmás la reserva desde Hoy.`, nota: 'Esto es una demostración: no se cobra nada.', botones: [['Entendido', null, 'si']] }), 'pagar'));
  }));
  $('mensajes').replaceChildren(el('li', { textContent: 'Buscando la charla…' }));
  if (!$('charla').open) { $('charla').showModal(); history.pushState({ charla: 1 }, ''); }
  $('charla').scrollTop = 0;
  abrirCharla.id = c.id;
  try { if (!c.charla) c.charla = (await pedir('charla', { id: c.id })).charla; if (abrirCharla.id === c.id) poner(c.charla); }
  catch (e) { if (abrirCharla.id === c.id) $('mensajes').replaceChildren(el('li', { textContent: e.message })); }
}
$('cerrar').onclick = () => $('charla').close();
$('charla').addEventListener('close', () => { if (history.state?.charla) history.back(); });
$('charla').addEventListener('click', e => { if (e.target === $('charla')) $('charla').close(); });
addEventListener('popstate', () => { if ($('charla').open) $('charla').close(); });

/* ---------- consultas ---------- */
const botonConsulta = c => el('button', { type: 'button', className: 'consulta', onclick: () => abrirCharla(c) }, el('time', { textContent: reloj(c.inicio) }), el('b', { textContent: c.nombre || 'No dijo su nombre' }), el('span', { className: 'res', textContent: c.resumen }));
function vistaConsultas() {
  const lista = el('div');
  const llenar = () => {
    const q = norma(busca), l = D.consultas.filter(c => norma(`${c.nombre} ${c.resumen}`).includes(q)).sort((a, b) => b.inicio - a.inicio), g = new Map();
    for (const c of l) { const k = iso(new Date(c.inicio)); g.set(k, [...(g.get(k) ?? []), c]); }
    lista.replaceChildren(...(l.length ? [...g].flatMap(([k, cs]) => [el('h2', { textContent: k === hoy() ? 'Hoy' : k === mas(hoy(), -1) ? 'Ayer' : mayus(larga(k)) }), ...cs.map(botonConsulta)]) : [el('p', { className: 'vacio', textContent: busca ? `Nadie coincide con “${busca}”.` : 'Todavía no escribió nadie.' })]));
  };
  llenar();
  const i = el('input', { id: 'q', type: 'search', value: busca, oninput: e => { busca = e.target.value; llenar(); } });
  return [el('h1', { textContent: 'Consultas' }), el('p', { textContent: 'Todo lo que escribieron en los últimos 30 días.' }), el('div', { className: 'buscar' }, el('label', { for: 'q', textContent: 'Buscar por nombre o tema' }), i), lista];
}

/* ---------- ¿tengo lugar? ---------- */
function libres(desde, hasta) {
  const n = Math.max(1, Math.round((fecha(hasta) - fecha(desde)) / DIA)), noches = Array.from({ length: n }, (_, i) => mas(desde, i));
  return Object.keys(TIPOS).map(t => {
    const rs = D.reservas.filter(r => r.tipo === t && r.desde < hasta && r.hasta > desde);
    const usadas = Math.max(0, ...noches.map(d => rs.filter(r => r.desde <= d && r.hasta > d).length));
    return { t, rs, total: D.cuartos?.[t], usadas };
  });
}
function vistaLugar() {
  lugar ??= { desde: hoy(), hasta: mas(hoy(), 1) };
  const res = el('div', { className: 'lugar-res', role: 'status' });
  const llenar = () => {
    if (!(lugar.hasta > lugar.desde)) return res.replaceChildren(el('p', { className: 'vacio', textContent: 'La salida tiene que ser después de la llegada.' }));
    const n = Math.round((fecha(lugar.hasta) - fecha(lugar.desde)) / DIA), l = libres(lugar.desde, lugar.hasta);
    const cuenta = l.filter(x => x.total != null).reduce((s, x) => s + Math.max(0, x.total - x.usadas), 0);
    res.replaceChildren(
      el('p', { className: 'frase' }, `${mayus(estadia(lugar))}, ${n} ${n === 1 ? 'noche' : 'noches'}. `, D.cuartos ? el('b', { textContent: cuenta === 0 ? 'No te queda nada libre.' : cuenta === 1 ? 'Te queda una habitación libre.' : `Te quedan ${num(cuenta)} habitaciones libres.` }) : ''),
      el('ul', {}, l.map(x => {
        const quedan = x.total == null ? null : Math.max(0, x.total - x.usadas), pre = x.rs.filter(r => r.estado === 'pre').length;
        const que = quedan == null ? (x.rs.length ? `Ocupada por ${x.rs.length}` : 'Sin reservas') : quedan === 0 ? 'No hay' : quedan === 1 ? (x.total === 1 ? 'Libre' : 'Queda una') : `Quedan ${num(quedan)}`;
        return el('li', { className: 'tipo-lugar' + (quedan === 0 ? ' lleno' : '') },
          el('div', {}, etiqueta(x.t), el('span', { className: 'cuanto', textContent: que })),
          x.rs.length ? el('p', { className: 'quien', textContent: (quedan === 0 ? 'La tienen ' : 'Ya están ') + x.rs.map(r => r.nombre + (r.estado === 'pre' ? ' (sin confirmar)' : '')).join(', ') + '.' }) : '',
          quedan === 0 && pre ? el('p', { className: 'quien', textContent: 'Una pre-reserva vencida sigue ocupando hasta que la liberes.' }) : '');
      })),
      D.cuartos ? '' : el('p', { className: 'vacio', textContent: 'Para decirte cuántas quedan libres, pasanos cuántas habitaciones tenés de cada tipo.' }));
  };
  const campo = (id, txt, k) => el('div', {}, el('label', { for: id, textContent: txt }), el('input', { id, type: 'date', value: lugar[k], min: k === 'desde' ? hoy() : mas(hoy(), 1),
    onchange: e => { if (!e.target.value) return; lugar[k] = e.target.value; if (k === 'desde' && lugar.hasta <= lugar.desde) { lugar.hasta = mas(lugar.desde, 1); $('hasta').value = lugar.hasta; } llenar(); } }));
  const atajo = (t, a, b) => boton(t, () => { lugar = { desde: mas(hoy(), a), hasta: mas(hoy(), b) }; dibujar(); });
  const dow = new Date(D.ahora).getDay(), finde = dow === 6 ? ['Este sábado', 0, 1] : dow === 0 ? null : ['Este finde (viernes y sábado)', 5 - dow, 7 - dow];
  llenar();
  return [el('h1', { textContent: '¿Tengo lugar?' }), el('p', { textContent: 'Para cuando te llaman o te preguntan en persona.' }),
    el('div', { className: 'fechas' }, campo('desde', 'Llegan', 'desde'), campo('hasta', 'Se van', 'hasta')),
    el('div', { className: 'botones' }, atajo('Esta noche', 0, 1), atajo('Mañana', 1, 2), finde && atajo(finde[0], finde[1], finde[2])),
    res];
}

/* ---------- calendario ---------- */
function vistaCalendario() {
  const ini = mas(hoy(), corrida), dias = Array.from({ length: 14 }, (_, n) => mas(ini, n)), fin = mas(ini, 14);
  const rs = D.reservas.filter(r => r.hasta > ini && r.desde < fin).sort((a, b) => a.desde < b.desde ? -1 : 1);
  const pos = s => Math.round((fecha(s) - fecha(ini)) / DIA);
  const detalle = r => preguntar({ titulo: r.nombre, texto: `${TIPOS[r.tipo]}, ${estadia(r)}.`, nota: r.estado === 'pre' ? 'Está pre-reservada. La confirmás o la liberás desde Hoy.' : 'Está confirmada.', botones: [...(r.estado === 'pre' ? [['Ir a Hoy', () => { location.hash = 'hoy'; }, 'si']] : []), ['Cerrar']] });
  const grilla = el('div', { className: 'grilla' }, el('div', { className: 'reng cab' }, el('span'), dias.map(d => el('span', { className: d === hoy() ? 'hoyd' : '' }, d === hoy() ? 'Hoy' : mayus(f(fecha(d), { weekday: 'short' })), el('br'), fecha(d).getDate() + '/' + (fecha(d).getMonth() + 1)))),
    Object.keys(TIPOS).map(t => {
      const carriles = [];
      const barras = rs.filter(r => r.tipo === t).map(r => {
        let k = carriles.findIndex(h => h <= r.desde); if (k < 0) k = carriles.length; carriles[k] = r.hasta;
        const a = Math.max(0, pos(r.desde)), b = Math.min(14, pos(r.hasta));
        return el('button', { type: 'button', className: 'barra' + (r.estado === 'pre' ? ' pre' : ''), style: `--c:var(--${t});grid-column:${a + 2}/${b + 2};grid-row:${k + 1}`, textContent: r.nombre, title: r.nombre, ariaLabel: `${r.nombre}, ${estadia(r)}, ${r.estado === 'pre' ? 'pre-reservada' : 'confirmada'}`, onclick: () => detalle(r) });
      });
      return el('div', { className: 'reng cuarto' }, el('b', { textContent: TIPOS[t] }), barras);
    }));
  const agenda = el('div', { className: 'agenda' }, dias.map(d => {
    const l = [...rs.filter(r => r.desde === d).map(r => [r.origen === 'bloqueo' ? 'Se bloquea:' : 'Llega', r]), ...rs.filter(r => r.hasta === d).map(r => [r.origen === 'bloqueo' ? 'Se desbloquea:' : 'Se va', r])];
    return l.length && el('section', { className: 'dia' }, el('h3', { textContent: d === hoy() ? 'Hoy' : mayus(larga(d)) }), el('ul', {}, l.map(([q, r]) => el('li', {}, el('span', {}, q + ' ', el('b', { className: 'fuerte', textContent: r.nombre })), etiqueta(r.tipo), r.estado === 'pre' && el('span', { textContent: 'Sin confirmar' })))));
  }).filter(Boolean));
  if (!agenda.children.length) agenda.append(el('p', { className: 'vacio', textContent: 'No llega ni se va nadie en estos días.' }));
  const ir = n => () => { corrida += n; dibujar(); };
  const origen = D.fuente === 'sistema'
    ? 'Acá ves lo que hizo el asistente: sus pre-reservas y lo que confirmaste. Si una habitación está libre o no, lo sigue diciendo tu sistema de reservas.'
    : 'Como no usás un sistema de reservas, este es tu calendario: lo que pre-reservó el asistente, lo que confirmaste y lo que cargues vos.';
  return [el('h1', { textContent: 'Calendario' }), el('p', { className: 'origen', textContent: origen }),
    el('div', { className: 'botones' }, boton('Cargar una reserva', () => abrirCargar('a_mano'), 'si'), boton('Bloquear una habitación', () => abrirCargar('bloqueo'))), el('div', { className: 'paso' }, el('p', { textContent: `Del ${f(fecha(ini), { day: 'numeric', month: 'long' })} al ${f(fecha(mas(ini, 13)), { day: 'numeric', month: 'long' })}.` }),
    el('div', { className: 'botones' }, corrida > 0 && boton('Anteriores', ir(-14)), corrida < 84 && boton('Siguientes', ir(14)))), grilla, el('p', { className: 'grilla', textContent: 'Las de borde cortado están sin confirmar.' }), agenda];
}

/* ---------- cargar a mano o bloquear ---------- */
function abrirCargar(origen) {
  const bloqueo = origen === 'bloqueo', d = $('cargar'), err = el('p', { className: 'error', role: 'alert' });
  const desde = el('input', { id: 'c-desde', type: 'date', value: hoy(), min: mas(hoy(), -1), required: true });
  const hasta = el('input', { id: 'c-hasta', type: 'date', value: mas(hoy(), 1), min: hoy(), required: true });
  const tipo = el('select', { id: 'c-tipo' }, Object.entries(TIPOS).map(([v, t]) => el('option', { value: v, textContent: t })));
  const nombre = el('input', { id: 'c-nombre', type: 'text', required: !bloqueo, autocomplete: 'off', maxLength: 80 });
  const tel = el('input', { id: 'c-tel', type: 'tel', autocomplete: 'off', maxLength: 30 });
  let avisado = false;
  const form = el('form', { onsubmit: async e => {
    e.preventDefault(); err.textContent = '';
    if (!(hasta.value > desde.value)) { err.textContent = bloqueo ? 'El "hasta" tiene que ser después del "desde".' : 'La salida tiene que ser después de la llegada.'; return; }
    const x = libres(desde.value, hasta.value).find(y => y.t === tipo.value), quedan = x.total == null ? null : x.total - x.usadas;
    if (quedan !== null && quedan < 1 && !avisado) { avisado = true; err.textContent = `Según Mi posada no te queda ninguna ${TIPOS[tipo.value].toLowerCase()} libre esas noches. Si igual la querés cargar, tocá Guardar otra vez.`; return; }
    const r = { tipo: tipo.value, desde: desde.value, hasta: hasta.value, nombre: nombre.value.trim() || (bloqueo ? 'Bloqueada' : ''), tel: tel.value.replace(/\D/g, ''), estado: 'confirmada', origen };
    d.close();
    await hacer('cargar', r, () => { if (!real) D.reservas.push({ ...r, id: 'm' + Date.now() }); });
    if (real) cargar();
  } },
    el('h2', { textContent: bloqueo ? 'Bloquear una habitación' : 'Cargar una reserva' }),
    el('p', { textContent: bloqueo ? 'Para arreglos, uso propio o lo que sea: el asistente no la ofrece esas noches.' : 'Las que tomaste vos por teléfono, en persona o por otro lado. El asistente ya no ofrece esa habitación.' }),
    el('label', { for: 'c-tipo', textContent: 'Habitación' }), tipo,
    el('div', { className: 'fechas' }, el('div', {}, el('label', { for: 'c-desde', textContent: bloqueo ? 'Desde' : 'Llega' }), desde), el('div', {}, el('label', { for: 'c-hasta', textContent: bloqueo ? 'Hasta' : 'Se va' }), hasta)),
    el('label', { for: 'c-nombre', textContent: bloqueo ? 'Motivo (si querés)' : 'Nombre' }), nombre,
    !bloqueo && [el('label', { for: 'c-tel', textContent: 'Teléfono (si querés)' }), tel],
    err,
    el('div', { className: 'botones' }, el('button', { className: 'si', textContent: 'Guardar' }), boton('Cancelar', () => d.close())));
  d.replaceChildren(form);
  d.showModal(); tipo.focus();
}

/* ---------- números ---------- */
const deNoche = c => { const h = new Date(c.inicio).getHours(); return h >= 22 || h < 8; };
function barras(titulo, filas, nota) {
  // filas: [etiqueta, valor, ayuda]. Un solo color: el largo dice cuánto.
  const max = Math.max(1, ...filas.map(x => x[1])), total = filas.reduce((s, x) => s + x[1], 0);
  return [el('h2', { textContent: titulo }), nota && el('p', { className: 'quien', textContent: nota }),
    el('ul', { className: 'hbarras' }, filas.map(([t, v]) => el('li', {}, el('span', { className: 'et', textContent: t }),
      el('span', { className: 'pista' }, el('span', { className: 'b', style: `width:${(v / max) * 100}%` })),
      el('span', { className: 'val', textContent: `${v} (${Math.round((v / (total || 1)) * 100)}%)` }))))];
}
function columnas(titulo, nota, datos, marca, resumen) {
  // datos: [etiqueta corta, valor, texto para el tooltip]; marca(i) pinta el fondo de la franja de noche.
  const max = Math.max(1, ...datos.map(x => x[1]));
  const tabla = el('details', { className: 'tabla' }, el('summary', { textContent: 'Ver los números' }),
    el('table', {}, el('tbody', {}, datos.map(([, v, t]) => el('tr', {}, el('th', { scope: 'row', textContent: t }), el('td', { textContent: v }))))));
  return el('section', { className: 'grafico' }, el('h2', { textContent: titulo }), nota && el('p', { className: 'quien', textContent: nota }),
    el('div', { className: 'cols', role: 'img', ariaLabel: resumen, style: `--n:${datos.length}` }, datos.map(([e, v, t], i) =>
      el('div', { className: 'col' + (marca?.(i) ? ' noche' : ''), tabIndex: 0 },
        el('span', { className: 'b', style: `height:${(v / max) * 100}%` }), el('span', { className: 'tip', textContent: `${t}: ${v}` }), el('span', { className: 'e', textContent: e })))),
    tabla);
}
function vistaNumeros() {
  const desde = D.ahora - periodo * DIA;
  const todas = [...(D.historia ?? []), ...D.consultas.map(c => ({ ...c, total: D.reservas.find(r => r.consulta === c.id)?.total || 0 }))].filter(c => c.inicio >= desde && c.inicio <= D.ahora);
  const n = todas.length, noche = todas.filter(deNoche).length, pre = todas.filter(c => c.tipo === 'pre'), der = todas.filter(c => c.tipo === 'responder').length;
  const plataPre = pre.reduce((s, c) => s + (c.total || 0), 0), seg = todas.filter(c => c.segundos);
  const prom = seg.length ? Math.round(seg.reduce((s, c) => s + c.segundos, 0) / seg.length) : null;
  const elegir = d => el('button', { type: 'button', textContent: d === 7 ? 'Última semana' : 'Últimos 30 días', ariaPressed: String(periodo === d), className: periodo === d ? 'si' : '', onclick: () => { periodo = d; dibujar(); } });
  const frase = n === 0 ? 'En este tiempo no escribió nadie.'
    : `Atendió ${n} ${n === 1 ? 'charla' : 'charlas'}. ${noche} ${noche === 1 ? 'llegó' : 'llegaron'} entre las 22 y las 8, cuando no había nadie para contestar. `
      + `Dejó ${pre.length} ${pre.length === 1 ? 'pre-reserva' : 'pre-reservas'}${plataPre ? ` por ${plata(plataPre)} en total` : ''} y te pasó ${der} a vos.`;
  // charlas por día
  const dias = Array.from({ length: periodo }, (_, i) => mas(hoy(), i - periodo + 1));
  const porDia = dias.map(d => { const v = todas.filter(c => iso(new Date(c.inicio)) === d).length, x = fecha(d); return [periodo === 7 ? mayus(f(x, { weekday: 'short' })) : (x.getDate() % 5 === 0 || d === hoy() ? String(x.getDate()) : ''), v, mayus(larga(d))]; });
  const porHora = Array.from({ length: 24 }, (_, h) => [h % 3 === 0 ? String(h) : '', todas.filter(c => new Date(c.inicio).getHours() === h).length, `De ${h} a ${(h + 1) % 24} h`]);
  const cuenta = k => { const m = new Map(); for (const c of todas) if (c[k]) m.set(c[k], (m.get(c[k]) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
  const temas = cuenta('tema'), idiomas = cuenta('idioma');
  return [el('h1', { textContent: 'Cómo le fue al asistente' }),
    el('div', { className: 'botones', role: 'group', ariaLabel: 'Período' }, elegir(7), elegir(30)),
    el('p', { className: 'frase', textContent: frase }),
    prom && el('p', { className: 'frase', textContent: `Contesta en ${prom} segundos en promedio, de día y de noche.` }),
    el('div', { className: 'numeros' },
      columnas('Charlas por día', null, porDia, null, `Charlas por día: entre ${Math.min(...porDia.map(x => x[1]))} y ${Math.max(...porDia.map(x => x[1]))}.`),
      columnas('A qué hora escriben', 'La franja sombreada es de 22 a 8, cuando no hay nadie en la recepción.', porHora, h => h >= 22 || h < 8, `Charlas por hora del día. ${noche} de ${n} entre las 22 y las 8.`),
      el('section', {}, barras('Cómo terminó cada charla', [['Las resolvió solo', n - pre.length - der], ['Pre-reservó', pre.length], ['Te las pasó a vos', der]])),
      temas.length && el('section', {}, barras('De qué preguntan', temas)),
      idiomas.length && el('section', {}, barras('En qué idioma', idiomas))),
    !real && el('p', { className: 'quien', textContent: 'Los números de esta pantalla son de ejemplo.' })];
}

/* ---------- asistente ---------- */
function vistaAsistente() {
  const mes = D.consultas.filter(c => c.inicio > D.ahora - 30 * DIA), noche = mes.filter(c => { const h = new Date(c.inicio).getHours(); return h >= 22 || h < 8; }).length;
  const pre = D.reservas.filter(r => r.consulta).length + (D.liberadas ?? []).filter(r => r.consulta).length, der = mes.filter(c => c.tipo === 'responder').length;
  const pausa = real ? null : boton(D.prendido ? 'Pausarlo' : 'Prenderlo', () => D.prendido
    ? preguntar({ titulo: '¿Pausar el asistente?', texto: 'Deja de contestar hasta que lo prendas. Los mensajes te llegan igual a tu WhatsApp.', nota: 'Como esto es un ejemplo, no cambia nada de verdad.', botones: [['Pausarlo', () => { D.prendido = false; dibujar(); }, 'si'], ['Dejarlo prendido']] })
    : (D.prendido = true, dibujar()));
  let txt;
  const cambio = real && [el('h2', { textContent: 'Pedir un cambio' }), el('form', { onsubmit: e => { e.preventDefault(); const t = txt.value.trim(); if (t) hacer('pedido', { texto: t }, () => preguntar({ titulo: 'Pedido enviado', texto: 'Lo hacemos nosotros y te avisamos.', botones: [['Listo', null, 'si']] })); } },
    el('label', { for: 'ped', textContent: 'Qué querés cambiar: un precio, un horario, pausarlo' }), txt = el('input', { id: 'ped', maxLength: 500, required: true }), el('div', { className: 'botones' }, el('button', { className: 'si', textContent: 'Mandar el pedido' })))];
  const precio = (fila, k, nom) => real ? plata(fila[k]) : el('input', { inputMode: 'numeric', value: Number(fila[k]).toLocaleString('es-AR'), ariaLabel: `${fila[0]}, temporada ${nom}` });
  const filas = D.precios.map(p => ({ p, b: precio(p, 1, 'baja'), a: precio(p, 2, 'alta') }));
  const guardar = e => {
    e.preventDefault();
    const val = i => Number(i.value.replace(/\D/g, '')), malo = filas.flatMap(x => [x.b, x.a]).find(i => val(i) < 1000);
    if (malo) return preguntar({ titulo: 'Revisá los precios', texto: `Falta un precio o es muy bajo: ${malo.ariaLabel.toLowerCase()}.`, botones: [['Corregirlo', () => malo.focus(), 'si']] });
    for (const x of filas) { x.p[1] = val(x.b); x.p[2] = val(x.a); }
    dibujar(); preguntar({ titulo: 'Precios guardados', texto: 'En tu posada, el asistente empieza a pasar estos precios.', nota: 'Como esto es un ejemplo, no cambia nada de verdad.', botones: [['Listo', null, 'si']] });
  };
  return [el('h1', { textContent: D.prendido === false ? 'El asistente está pausado' : real ? 'El asistente' : 'El asistente está contestando' }), pausa && el('div', { className: 'botones' }, pausa),
    el('div', { className: 'asis' }, el('div', {},
      el('h2', { textContent: 'Los últimos 30 días' }), el('p', { textContent: `Contestó ${mes.length} ${mes.length === 1 ? 'consulta' : 'consultas'}. ${noche} llegaron entre las 22 y las 8.` }), el('p', { textContent: `Pre-reservas: ${pre}. Te pasó a vos: ${der}.` }),
      el('h2', { textContent: 'Precios por noche' }), el('form', { onsubmit: guardar }, el('table', {}, el('thead', {}, el('tr', {}, el('th', { textContent: 'Habitación' }), el('th', { textContent: 'Baja' }), el('th', { textContent: 'Alta' }))), el('tbody', {}, filas.map(x => el('tr', {}, el('th', { textContent: x.p[0], scope: 'row' }), el('td', {}, x.b), el('td', {}, x.a))))), !real && el('div', { className: 'botones' }, el('button', { className: 'si', textContent: 'Guardar precios' }))), cambio),
    el('div', {}, el('h2', { textContent: 'Qué le dice a la gente' }), el('dl', {}, D.sabe.map(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })])), bloqueApp(),
      bloqueAspecto(), el('h2', { textContent: 'Tu cuenta' }), el('p', { textContent: `${D.posada}. Entraste como ${D.duena}.` }), el('div', { className: 'botones' }, boton('Salir', salir))))];
}

/* ---------- navegación ---------- */
const VISTAS = { hoy: vistaHoy, lugar: vistaLugar, calendario: vistaCalendario, consultas: vistaConsultas, numeros: vistaNumeros, asistente: vistaAsistente };
function dibujar() {
  if (!D) return;
  const v = VISTAS[location.hash.slice(1)] ? location.hash.slice(1) : 'hoy';
  $('posada').textContent = D.posada;
  for (const a of document.querySelectorAll('nav a')) a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  $('main').replaceChildren(...[VISTAS[v]()].flat(4).filter(Boolean));
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalar = e; if (location.hash === '#asistente') dibujar(); });
$('instalar').hidden = !!(matchMedia('(display-mode: standalone)').matches || navigator.standalone);
$('instalar').onclick = async () => {
  if (instalar) { instalar.prompt(); await instalar.userChoice; instalar = null; return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  preguntar({ titulo: 'Tenerlo como una app', texto: ios ? 'En Safari, tocá el botón Compartir (el cuadrado con la flecha para arriba) y después "Agregar a inicio".' : 'En Chrome, tocá los tres puntos de arriba a la derecha y después "Agregar a la pantalla principal" o "Instalar app".', nota: 'Te queda un ícono en el celular, como WhatsApp, y se abre directo en el panel.', botones: [['Listo', null, 'si']] });
};
const comoApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
function bloqueApp() {
  if (comoApp()) return null;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return [el('h2', { textContent: 'Tenerlo en el celular como una app' }),
    instalar ? el('div', { className: 'botones' }, boton('Agregarlo a la pantalla de inicio', async () => { instalar.prompt(); await instalar.userChoice; instalar = null; dibujar(); }, 'si'))
      : el('p', { textContent: ios ? 'En Safari, tocá el botón Compartir (el cuadrado con la flecha) y después "Agregar a inicio".' : 'En Chrome, tocá los tres puntos de arriba y después "Agregar a la pantalla principal".' })];
}
addEventListener('hashchange', () => { dibujar(); scrollTo(0, 0); });
cargar();
