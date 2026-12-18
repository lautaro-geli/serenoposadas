// Mi posada con cuentas de verdad: login y datos desde Supabase, sin librerías (API REST de Supabase).
// Convierte las tablas al mismo formato que usa ejemplo.js, así el resto de la página no cambia.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const configurado = !SUPABASE_URL.startsWith('PEGAR');
const DIA = 864e5, GUARDA = 'mi-posada-sesion';
let posadaId = null;

/* ---------- sesión ---------- */
const leer = () => { try { return JSON.parse(localStorage.getItem(GUARDA)); } catch { return null; } };
const guardar = s => { try { s ? localStorage.setItem(GUARDA, JSON.stringify(s)) : localStorage.removeItem(GUARDA); } catch {} };
const deRespuesta = d => ({ access_token: d.access_token, refresh_token: d.refresh_token, vence: Date.now() + (d.expires_in || 3600) * 1000 });

async function auth(ruta, cuerpo, token) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/${ruta}`, {
    method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(cuerpo || {}),
  });
  const d = await r.json().catch(() => ({}));
  return { ok: r.ok, d };
}
async function token() {
  let s = leer();
  if (!s) return null;
  if (Date.now() > s.vence - 60e3) {
    const { ok, d } = await auth('token?grant_type=refresh_token', { refresh_token: s.refresh_token });
    if (!ok) { guardar(null); return null; }
    s = deRespuesta(d); guardar(s);
  }
  return s.access_token;
}
export async function haySesion() { return configurado && !!(await token().catch(() => null)); }
export async function entrar(mail, clave) {
  if (!configurado) throw Error('Todavía no está conectada la base de datos.');
  const { ok, d } = await auth('token?grant_type=password', { email: mail.trim(), password: clave });
  if (!ok) throw Error(/invalid/i.test(d.error_description || d.msg || d.error || '') ? 'Ese mail o esa clave no coinciden.' : 'No se pudo entrar. Probá de nuevo en un minuto.');
  guardar(deRespuesta(d));
}
export async function salir() {
  const t = leer()?.access_token; posadaId = null; guardar(null);
  if (t) await auth('logout', {}, t).catch(() => {});
}

/* ---------- tablas ---------- */
async function rest(metodo, ruta, cuerpo, uno = false) {
  const t = await token();
  if (!t) throw Object.assign(Error('Se cerró la sesión. Entrá de nuevo.'), { codigo: 'sesion' });
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${ruta}`, {
    method: metodo,
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json',
      Accept: uno ? 'application/vnd.pgrst.object+json' : 'application/json', ...(metodo !== 'GET' && { Prefer: 'return=minimal' }) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  if (!r.ok) throw Error(r.status === 401 ? 'Se cerró la sesión. Entrá de nuevo.' : 'No se pudo. Probá de nuevo en un minuto.');
  return metodo === 'GET' ? r.json() : null;
}
const q = encodeURIComponent;

async function datos() {
  const mias = await rest('GET', 'miembros?select=posada_id&limit=1');
  if (!mias.length) throw Object.assign(Error('Tu cuenta todavía no tiene una posada asignada. Escribinos y lo arreglamos.'), { codigo: 'sin-posada' });
  posadaId = mias[0].posada_id;
  const ahora = Date.now(), desde = new Date(ahora - 45 * DIA).toISOString(), hace30 = new Date(ahora - 30 * DIA).toISOString().slice(0, 10);
  const id = `posada_id=eq.${posadaId}`;
  const [p, h, c, r] = await Promise.all([
    rest('GET', `posadas?select=nombre,duena,fuente,prendido,precios,sabe&id=eq.${posadaId}`, null, true),
    rest('GET', `habitaciones?select=tipo,cantidad&${id}`),
    rest('GET', `consultas?select=id,inicio,nombre,telefono,tipo_consulta,resumen,respondida&${id}&inicio=gte.${q(desde)}&order=inicio.desc&limit=500`),
    rest('GET', `reservas?select=id,consulta_id,tipo,nombre,telefono,personas,desde,hasta,estado,vence,total,sena,nota_sena,avisado,cambiada,origen&${id}&hasta=gte.${hace30}&order=desde`),
  ]);
  const tel = t => (t || '').replace(/\D/g, '');
  const hoy = new Date().toLocaleDateString('en-CA'); // fecha local, no UTC
  const reserva = x => ({
    id: x.id, tipo: x.tipo, nombre: x.nombre, desde: x.desde, hasta: x.hasta, estado: x.estado, tel: tel(x.telefono), personas: x.personas,
    vence: x.vence ? Date.parse(x.vence) : null, consulta: x.consulta_id, origen: x.origen, total: x.total, seña: x.sena, sena: x.nota_sena,
    avisar: !x.avisado && x.consulta_id && x.estado !== 'pre' ? x.estado : null,
    hecha: x.avisado && x.cambiada?.slice(0, 10) === hoy ? (x.estado === 'confirmada' ? 'Confirmada y avisada.' : 'Habitación liberada y avisada.') : null,
  });
  return {
    posada: p.nombre, duena: p.duena || '', fuente: p.fuente, prendido: p.prendido, precios: p.precios || [], sabe: p.sabe || [],
    cuartos: h.length ? Object.fromEntries(h.map(x => [x.tipo, x.cantidad])) : null, ahora, historia: [],
    consultas: c.map(x => ({ id: x.id, inicio: Date.parse(x.inicio), nombre: x.nombre, tel: tel(x.telefono), tipo: x.tipo_consulta || 'resuelta', resumen: x.resumen || '', contestada: x.respondida })),
    reservas: r.filter(x => x.estado !== 'liberada').map(reserva),
    liberadas: r.filter(x => x.estado === 'liberada' && (!x.avisado || x.cambiada?.slice(0, 10) === hoy)).map(reserva),
  };
}

// Mismas acciones que el Apps Script del panel viejo.
export async function pedir(accion, extra = {}) {
  if (!configurado) throw Error('Todavía no está conectada la base de datos.');
  const ahora = new Date().toISOString(), cambiar = (tabla, v) => rest('PATCH', `${tabla}?id=eq.${q(extra.id)}`, v);
  switch (accion) {
    case 'datos': return datos();
    case 'charla': return { charla: (await rest('GET', `consultas?select=charla&id=eq.${q(extra.id)}`, null, true)).charla || [] };
    case 'confirmar': return cambiar('reservas', { estado: 'confirmada', cambiada: ahora });
    case 'liberar': return cambiar('reservas', { estado: 'liberada', cambiada: ahora });
    case 'avisado': return cambiar('reservas', { avisado: true });
    case 'contestada': return cambiar('consultas', { respondida: !!extra.si });
    case 'cargar': return rest('POST', 'reservas', { posada_id: posadaId, tipo: extra.tipo, nombre: extra.nombre, telefono: extra.tel || null, desde: extra.desde, hasta: extra.hasta, estado: 'confirmada', origen: extra.origen });
    case 'pedido': return rest('POST', 'pedidos', { posada_id: posadaId, texto: extra.texto });
    default: throw Error('Acción desconocida.');
  }
}
