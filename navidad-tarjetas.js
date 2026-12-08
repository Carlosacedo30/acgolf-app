/* © 2026 Carlos Acedo Domínguez. Todos los derechos reservados. Ver LICENSE. */
/* NAVIDAD en las tarjetas (solo PRUEBAS, 8-dic-2026): a cada tarjeta (.lm-card, .ip-card, #inLiga) le toca al azar uno de 4 adornos.
   El azar se guarda en el móvil para que cada tarjeta mantenga su adorno mientras se usa la app (no parpadea). Solo estilo. */
(function(){
  'use strict';
  const q = (location.search.match(/[?&]navidad=(\d)/) || [])[1];
  const h = new Date(), epoca = h.getMonth() === 11 || (h.getMonth() === 0 && h.getDate() <= 6);
  if(q === '0' || (q !== '1' && !epoca)) return;
  const MODELOS = ['A', 'B', 'C', 'D'];
  let semilla = 0; try { semilla = +sessionStorage.getItem('nvSemilla') || 0; if(!semilla){ semilla = 1 + Math.floor(Math.random() * 99999); sessionStorage.setItem('nvSemilla', semilla); } } catch(e){ semilla = 7; }
  let cuenta = 0;
  function eleccion(el){
    const clave = (el.id || (el.className + '').replace(/nv-m-\w|\s+/g, '')) + '#' + (el.parentElement ? [].indexOf.call(el.parentElement.children, el) : 0);
    let n = semilla; for(let i = 0; i < clave.length; i++) n = (n * 31 + clave.charCodeAt(i)) >>> 0;
    return MODELOS[n % 4];
  }
  function pintar(){
    document.querySelectorAll('.lm-card, .ip-card, #inLiga').forEach(el => {
      if(/\bnv-m-[ABCD]\b/.test(el.className)) return;
      el.classList.add('nv-m-' + eleccion(el));
    });
  }
  function empezar(){ pintar(); new MutationObserver(() => pintar()).observe(document.body, { childList: true, subtree: true }); }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', empezar); else empezar();
})();
