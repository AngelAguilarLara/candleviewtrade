// Tema y paleta guardados antes del primer pintado (evita un destello del tema equivocado).
// Va en un archivo aparte (no en línea) porque la CSP del build solo permite scripts de 'self'.
try {
  var s = JSON.parse(localStorage.getItem('cvt:settings') || '{}').state || {};
  if (s.theme === 'dark' || s.theme === 'light') document.documentElement.setAttribute('data-theme', s.theme);
  if (s.palette === 'azul-naranja' || s.palette === 'turquesa-magenta')
    document.documentElement.setAttribute('data-palette', s.palette);
} catch (e) {}
