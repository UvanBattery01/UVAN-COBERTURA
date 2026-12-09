
/* ========================================
   UVAN COBERTURA V1.0
   Service Worker - PWA
======================================== */

'use strict';

const CACHE_NAME = 'uvan-cobertura-v1.0.0';

const CORE_FILES = [
    './',
    './index.html',
    './styles.css',
    './app.js',
    './manifest.json',
    './cobertura.geojson'
];

const OPTIONAL_FILES = [
    './logo.png',
    './icon-192.png',
    './icon-512.png',
    './icon-maskable.png',
    'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
    'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
];

/* INSTALACIÓN */

self.addEventListener('install', event => {

    event.waitUntil(

        (async () => {

            const cache = await caches.open(CACHE_NAME);

            await cache.addAll(CORE_FILES);

            await Promise.allSettled(

                OPTIONAL_FILES.map(file => cache.add(file))

            );

            await self.skipWaiting();

            console.log('UVAN: Service Worker instalado');

        })()

    );

});

/* ACTIVACIÓN Y LIMPIEZA */

self.addEventListener('activate', event => {

    event.waitUntil(

        (async () => {

            const cacheNames = await caches.keys();

            await Promise.all(

                cacheNames
                    .filter(name =>
                        name.startsWith('uvan-cobertura-') &&
                        name !== CACHE_NAME
                    )
                    .map(name => caches.delete(name))

            );

            await self.clients.claim();

            console.log('UVAN: Service Worker activo');

        })()

    );

});

/* GESTIÓN DE SOLICITUDES */

self.addEventListener('fetch', event => {

    const request = event.request;
    const url = new URL(request.url);

    if (request.method !== 'GET') {
        return;
    }

    /* No almacenar mapas ni búsquedas externas */

    if (
        url.hostname === 'tile.openstreetmap.org' ||
        url.hostname === 'nominatim.openstreetmap.org'
    ) {
        return;
    }

    /* Navegación principal */

    if (request.mode === 'navigate') {

        event.respondWith(

            networkFirst(request, true)

        );

        return;

    }

    /* Archivos propios de la aplicación */

    if (
        url.origin === self.location.origin &&
        url.href.startsWith(self.registration.scope)
    ) {

        event.respondWith(

            networkFirst(request, false)

        );

        return;

    }

    /* Librería Leaflet */

    if (
        url.hostname === 'unpkg.com' &&
        url.pathname.startsWith('/leaflet@1.9.4/')
    ) {

        event.respondWith(

            cacheFirst(request)

        );

    }

});

/* PRIORIDAD A INTERNET */

async function networkFirst(request, navigation) {

    const cache = await caches.open(CACHE_NAME);

    try {

        const response = await fetch(request);

        if (response.ok) {

            await cache.put(
                request,
                response.clone()
            );

        }

        return response;

    } catch (error) {

        const cached = await cache.match(request);

        if (cached) {
            return cached;
        }

        if (navigation) {

            const fallback = await cache.match('./index.html');

            if (fallback) {
                return fallback;
            }

        }

        return new Response(
            'Contenido no disponible sin conexión.',
            {
                status: 503,
                headers: {
                    'Content-Type': 'text/plain; charset=utf-8'
                }
            }
        );

    }

}

/* PRIORIDAD A CACHÉ */

async function cacheFirst(request) {

    const cache = await caches.open(CACHE_NAME);

    const cached = await cache.match(request);

    if (cached) {
        return cached;
    }

    const response = await fetch(request);

    if (response.ok) {

        await cache.put(
            request,
            response.clone()
        );

    }

    return response;

}

/* ACTUALIZACIONES */

self.addEventListener('message', event => {

    if (event.data?.type === 'SKIP_WAITING') {

        self.skipWaiting();

    }

});

/* FIN DEL SERVICE WORKER */
