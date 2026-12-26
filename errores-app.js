/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
// Aviso de errores (Carlos, 25-dic-2026): si a un jugador le falla la app, se apunta para revisarlo (no sale nada en la app).
// Se guarda el fallo, la pantalla y el tipo de móvil. Nada de golpes, correos ni claves.
(function(){
  const COLA = 'acgolfErrores', vistos = new Set(); let enviados = 0;
  const limpio = t => String(t == null ? '' : t).replace(/(https?:\/\/[^\s?#]+)[?#][^\s:]*/g, '$1').replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '(correo)').slice(0, 300);
  const leer = () => { try { return JSON.parse(localStorage.getItem(COLA) || '[]'); } catch(e){ return []; } };
  const guardar = l => { try { localStorage.setItem(COLA, JSON.stringify(l.slice(-10))); } catch(e){} };
  // Sentry (Carlos, 26-dic-2026): el mismo aviso llega a Sentry con las líneas de código donde falló.
  // En acgolf.es y en la web de pruebas (Carlos, 26-dic). No se manda nombre, correo, golpes ni grupo, y no se carga ningún programa de fuera.
  const SENTRY = 'https://o4512668014346240.ingest.de.sentry.io/api/4512668045410384/envelope/?sentry_version=7&sentry_key=e0b1142e4bb72e158f19a96922bed9de';
  function aSentry(mensaje, donde, pila){
    const entorno = /\/pruebas\//.test(location.pathname) ? 'pruebas' : /(^|\.)acgolf\.es$/.test(location.hostname) ? 'real' : null;
    if(!entorno) return;
    try {
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
      const marcos = String(pila || '').split('\n').map(l => l.match(/(https?:\/\/[^\s)]+?):(\d+):(\d+)/)).filter(Boolean)
        .slice(0, 15).map(m => ({ filename: limpio(m[1]), lineno: +m[2], colno: +m[3] })).reverse();
      const ua = navigator.userAgent;
      const suceso = { event_id: id, timestamp: Date.now() / 1000, platform: 'javascript', level: 'error', environment: entorno,
        exception: { values: [{ type: 'Error', value: mensaje, stacktrace: marcos.length ? { frames: marcos } : undefined }] },
        tags: { pantalla: donde || 'sin pantalla', movil: /iPhone|iPad/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : 'Ordenador' } };
      fetch(SENTRY, { method: 'POST', keepalive: true, referrerPolicy: 'no-referrer',
        body: JSON.stringify({ event_id: id }) + '\n{"type":"event"}\n' + JSON.stringify(suceso) }).catch(() => {});
    } catch(e){ /* un aviso nunca puede estropear la app */ }
  }
  function apuntar(mensaje, donde, pila){
    const m = limpio(mensaje);
    // Sin cobertura o avisos sueltos del navegador no son fallos de la app
    if(!m || /^Script error|ResizeObserver|Failed to fetch|Load failed|NetworkError|AbortError|network connection/i.test(m)) return;
    if(vistos.has(m) || vistos.size >= 5) return;
    vistos.add(m);
    aSentry(m, limpio(donde), pila);
    const l = leer();
    l.push({ p_mensaje: m, p_donde: limpio(donde), p_version: (document.querySelector('script[src*="app-"]')?.getAttribute('src') || '').slice(0, 60), p_movil: navigator.userAgent.slice(0, 200) });
    guardar(l);
    setTimeout(enviar, 1500);
  }
  let enviando = false;
  async function enviar(){
    if(enviando || navigator.onLine === false || typeof initSupabase !== 'function') return;
    enviando = true;
    try {
      const c = initSupabase();
      let l = leer();
      while(c && l.length && enviados < 10){
        const { error } = await c.rpc('registrar_error', l[0]);
        if(error) break;
        enviados++; l = leer().slice(1); guardar(l);
      }
    } catch(e){ /* se queda guardado para la próxima vez */ }
    enviando = false;
  }
  const pantalla = () => { const s = document.querySelector('.screen.active'); return s ? 'pantalla ' + s.dataset.screen : ''; };
  window.addEventListener('error', ev => { if(ev && ev.message) apuntar(ev.message, pantalla() + ' · ' + String(ev.filename || '').split('/').pop() + ':' + (ev.lineno || 0), ev.error && ev.error.stack); });
  window.addEventListener('unhandledrejection', ev => { const r = ev && ev.reason; apuntar((r && (r.message || r.details)) || r, pantalla(), r && r.stack); });
  window.addEventListener('online', enviar);
  setTimeout(enviar, 8000);

  // Carlos (26-dic-2026): los fallos NO se enseñan en la app. Se guardan y se revisan por fuera (revisión de cada noche).
  // «Modo administrador»: solo lo ven los administradores
  function botonAdmin(){
    const b = document.getElementById('adminModeBtn');
    if(!b) return;
    const si = !!(window.miPerfil && (window.miPerfil.es_admin || window.miPerfil.es_super));
    b.classList.toggle('solo-admin-oculto', !si);
  }
  setInterval(botonAdmin, 500);
})();
