// Chat de prueba de la página. Habla por texto con el agente de ElevenLabs "[Web] Posada Quebrada".
// La conexión se abre recién con el primer mensaje, para no gastar el tope diario de charlas.
(function () {
  "use strict";
  var AGENTE = "agent_9701m9646ccpfkt82yqryzmenn94";
  var URL_CHAT = window.CHAT_URL || "wss://api.elevenlabs.io/v1/convai/conversation?agent_id=" + AGENTE;
  var WHATSAPP = "https://wa.me/5491133599301?text=Hola%2C%20vi%20la%20p%C3%A1gina%20del%20asistente%20para%20posadas.";
  var MAX_MENSAJES = 12;      // por visita
  var ESPERA_CONEXION = 15000;
  var ESPERA_RESPUESTA = 45000;

  var form = document.getElementById("chat-form");
  var input = document.getElementById("chat-input");
  var boton = document.getElementById("chat-enviar");
  var log = document.getElementById("chat-mensajes");
  var ideas = document.getElementById("chat-ideas");
  if (!form || !("WebSocket" in window)) return;

  var ws = null, listo = false, pendiente = null, reloj = null, escribiendo = null, enviados = 0, ultimo = null;

  function agregar(clase, texto) {
    var p = document.createElement("p");
    p.className = clase;
    p.textContent = texto;
    log.appendChild(p);
    log.scrollTop = log.scrollHeight;
    return p;
  }

  // El agente marca con [[PAGO:90000]] dónde iría el link de pago. Acá se muestra un botón de demostración, que no cobra.
  function respuesta(p, texto) {
    var m = /\[\[\s*PAGO\s*:?([^\]]*)\]\]/i.exec(texto);
    p.textContent = texto.replace(/\[\[[^\]]*\]\]/g, "").trim();
    if (m) {
      var monto = parseInt(m[1].replace(/\D/g, ""), 10);
      var pesos = monto > 0 ? "$" + monto.toLocaleString("es-AR") : "";
      var b = document.createElement("button");
      b.type = "button";
      b.className = "pagar";
      b.textContent = "Pagar la seña con Mercado Pago";
      var chico = document.createElement("small");
      chico.textContent = (pesos ? pesos + ", " : "") + "link de demostración";
      b.appendChild(chico);
      b.addEventListener("click", function () { abrirPago(pesos); });
      p.appendChild(b);
    }
    log.scrollTop = log.scrollHeight;
  }

  var pago = document.getElementById("pago-demo");
  function abrirPago(pesos) {
    if (!pago || !pago.showModal) { aviso("Es una demostración: acá el huésped pagaría la seña. No se cobra nada."); return; }
    document.getElementById("pago-monto").textContent = pesos ? "los " + pesos + " de la seña" : "la seña";
    pago.showModal();
  }
  if (pago) pago.addEventListener("click", function (e) { if (e.target === pago) pago.close(); });

  function aviso(texto, conWhatsapp) {
    var p = agregar("aviso", texto);
    if (conWhatsapp) {
      var a = document.createElement("a");
      a.href = WHATSAPP;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "Escribirnos por WhatsApp";
      p.appendChild(document.createTextNode(" "));
      p.appendChild(a);
      log.scrollTop = log.scrollHeight;
    }
  }

  function esperar(si) {
    if (si && !escribiendo) {
      escribiendo = document.createElement("p");
      escribiendo.className = "msj agente escribiendo";
      escribiendo.innerHTML = '<span class="oculto">Está escribiendo</span><i></i><i></i><i></i>';
      log.appendChild(escribiendo);
      log.scrollTop = log.scrollHeight;
    } else if (!si && escribiendo) {
      escribiendo.remove();
      escribiendo = null;
    }
    boton.disabled = si || enviados >= MAX_MENSAJES;
  }

  function contar(ms) {
    clearTimeout(reloj);
    reloj = setTimeout(fallo, ms);
  }

  function soltar() {
    clearTimeout(reloj);
    var viejo = ws;
    ws = null;
    listo = false;
    pendiente = null;
    if (viejo) { try { viejo.close(1000); } catch (e) { /* ya estaba cerrada */ } }
  }

  function fallo() {
    soltar();
    esperar(false);
    aviso("El asistente no pudo contestar. Puede que ya se hayan usado las pruebas de hoy: probá mañana o escribinos.", true);
  }

  function mandar(texto) {
    ws.send(JSON.stringify({ type: "user_message", text: texto }));
    contar(ESPERA_RESPUESTA);
  }

  function conectar() {
    var este;
    contar(ESPERA_CONEXION);
    try { este = new WebSocket(URL_CHAT, ["convai"]); } catch (e) { fallo(); return; }
    ws = este;
    este.onopen = function () {
      este.send(JSON.stringify({ type: "conversation_initiation_client_data" }));
    };
    este.onmessage = function (ev) {
      if (este !== ws) return;
      var d;
      try { d = JSON.parse(ev.data); } catch (e) { return; }
      if (d.type === "ping") {
        este.send(JSON.stringify({ type: "pong", event_id: d.ping_event.event_id }));
      } else if (d.type === "conversation_initiation_metadata") {
        listo = true;
        if (pendiente) { var t = pendiente; pendiente = null; mandar(t); }
      } else if (d.type === "agent_response") {
        var r = (d.agent_response_event.agent_response || "").trim();
        if (!r) return;
        clearTimeout(reloj);
        esperar(false);
        ultimo = agregar("msj agente", "");
        respuesta(ultimo, r);
        if (enviados >= MAX_MENSAJES) cerrarPorTope();
      } else if (d.type === "agent_response_correction" && ultimo) {
        respuesta(ultimo, d.agent_response_correction_event.corrected_agent_response);
      }
    };
    este.onclose = function () {
      if (este !== ws) return;
      if (escribiendo) { fallo(); return; }
      soltar();
      aviso("La charla terminó. Si escribís de nuevo, empieza otra.");
    };
  }

  function cerrarPorTope() {
    soltar();
    input.disabled = true;
    boton.disabled = true;
    input.placeholder = "Fin de la prueba";
    aviso("Hasta acá llega la prueba. ¿Lo vemos con los datos de tu posada?", true);
  }

  function enviar(texto) {
    texto = texto.trim();
    if (!texto || escribiendo || enviados >= MAX_MENSAJES) return;
    enviados++;
    if (ideas) { ideas.remove(); ideas = null; }
    agregar("msj huesped", texto);
    input.value = "";
    esperar(true);
    if (ws && listo && ws.readyState === 1) { mandar(texto); return; }
    soltar();
    pendiente = texto;
    conectar();
  }

  form.addEventListener("submit", function (e) { e.preventDefault(); enviar(input.value); });

  // Pregunta de ejemplo con un fin de semana que todavía no pasó.
  var idea = document.getElementById("idea-fechas");
  if (idea) {
    var meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
    var a = new Date();
    a.setDate(a.getDate() + 8 + ((5 - a.getDay() + 6) % 7));
    var b = new Date(a);
    b.setDate(b.getDate() + 2);
    var desde = a.getDate() + (a.getMonth() === b.getMonth() ? "" : " de " + meses[a.getMonth()]);
    idea.textContent = "¿Hay lugar del " + desde + " al " + b.getDate() + " de " + meses[b.getMonth()] + "? Somos 2";
  }
  if (ideas) ideas.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (b) enviar(b.textContent);
  });
  document.querySelectorAll('a[href="#probar"]').forEach(function (l) {
    l.addEventListener("click", function () { setTimeout(function () { input.focus({ preventScroll: true }); }, 400); });
  });
  input.disabled = false;
  boton.disabled = false;
})();
