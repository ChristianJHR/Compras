// Service Worker de "La Despensa"
// Guarda una copia de la app (HTML, íconos, SDK de Firebase) para que se
// pueda abrir sin internet. Los DATOS siguen viviendo en Firebase.
//
// v2: las páginas se guardan SIEMPRE como "./index.html", sin importar si la
// URL trae "?hogar=CODIGO". Así el código secreto del hogar nunca queda
// guardado en la caché del navegador como parte de una dirección.

const CACHE_NAME = 'despensa-v2';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js'
];

// Al instalar: guarda una primera copia de todo lo necesario.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        APP_SHELL.map((url) =>
          cache.add(url).catch((err) => {
            console.log('No se pudo guardar en caché:', url, err);
          })
        )
      )
    )
  );
  self.skipWaiting();
});

// Al activar: borra copias de versiones anteriores.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Solo manejamos GET (las escrituras a Firebase usan otros métodos).
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Las conexiones de datos de Firebase siguen su camino normal.
  if (url.hostname.endsWith('firebaseio.com') ||
      url.hostname.endsWith('firebaseapp.com') ||
      url.hostname === 'identitytoolkit.googleapis.com' ||
      url.hostname === 'securetoken.googleapis.com') {
    return;
  }

  // Páginas (incluye abrir un enlace ?hogar=...): red primero, caché de respaldo.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Todo lo demás (fuentes, íconos, scripts): red primero, caché de respaldo.
  event.respondWith(
    fetch(req)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return response;
      })
      .catch(() => caches.match(req))
  );
});
