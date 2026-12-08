/* Affiche les erreurs dans l'écran de chargement + alerte si le chargement est trop long */
(function () {
  var loader = document.getElementById('loader');
  var errored = false;

  function show(msg) {
    if (!loader) return;
    loader.classList.remove('hide');
    var p = loader.querySelector('p');
    if (p) {
      p.style.textTransform = 'none';
      p.style.letterSpacing = '0';
      p.style.maxWidth = '80vw';
      p.style.textAlign = 'center';
      p.style.lineHeight = '1.6';
      p.textContent = msg;
    }
  }

  window.addEventListener('error', function (e) {
    var t = e.target;
    /* Erreur de chargement d'une ressource (script, police, image…) */
    if (t && t !== window && t.tagName) {
      if (t.tagName === 'SCRIPT' && t.src) {
        /* three.min.js local absent : le CDN prend le relais, on ignore */
        if (/\/js\/three\.min\.js/.test(t.src)) return;
        errored = true;
        show('Impossible de charger : ' + t.src);
      }
      return;
    }
    /* Erreur JavaScript */
    errored = true;
    show('Erreur JavaScript : ' + e.message + ' (' + String(e.filename || '').split('/').pop() + ':' + e.lineno + ')');
  }, true);

  window.addEventListener('unhandledrejection', function (e) {
    errored = true;
    show('Erreur : ' + (e.reason && e.reason.message ? e.reason.message : e.reason));
  });

  setTimeout(function () {
    if (loader && !loader.classList.contains('hide') && !errored) {
      show("Le chargement est lent. Vérifiez votre connexion, ou ouvrez la console (F12) pour voir l'erreur.");
    }
  }, 10000);
})();