
/* ========================================
   UVAN COBERTURA V1.0
   Motor de mapas y cobertura geográfica
======================================== */

'use strict';

const CONFIG = {
    whatsapp: '525615855066',
    center: [19.4100, -99.0150],
    zoom: 10,
    minZoom: 8,
    maxZoom: 19,
    geojson: './cobertura.geojson'
};

/* ZONAS DE SERVICIO */

const ZONES = {
    '09003': {
        name: 'Coyoacán',
        state: 'Ciudad de México',
        center: [19.3500, -99.1610]
    },
    '09017': {
        name: 'Venustiano Carranza',
        state: 'Ciudad de México',
        center: [19.4300, -99.1000]
    },
    '09007': {
        name: 'Iztapalapa',
        state: 'Ciudad de México',
        center: [19.3550, -99.0670]
    },
    '09006': {
        name: 'Iztacalco',
        state: 'Ciudad de México',
        center: [19.3950, -99.0970]
    },
    '09005': {
        name: 'Gustavo A. Madero',
        state: 'Ciudad de México',
        center: [19.4850, -99.1130]
    },
    '09011': {
        name: 'Tláhuac',
        state: 'Ciudad de México',
        center: [19.2700, -99.0050]
    },
    '09015': {
        name: 'Cuauhtémoc',
        state: 'Ciudad de México',
        center: [19.4350, -99.1500]
    },
    '15039': {
        name: 'Ixtapaluca',
        state: 'Estado de México',
        center: [19.3160, -98.8830]
    },
    '15099': {
        name: 'Texcoco',
        state: 'Estado de México',
        center: [19.5110, -98.8820]
    },
    '15031': {
        name: 'Chimalhuacán',
        state: 'Estado de México',
        center: [19.4200, -98.9500]
    },
    '15070': {
        name: 'La Paz',
        state: 'Estado de México',
        center: [19.3600, -98.9800]
    },
    '15058': {
        name: 'Nezahualcóyotl',
        state: 'Estado de México',
        center: [19.4000, -99.0250]
    },
    '15029': {
        name: 'Chicoloapan',
        state: 'Estado de México',
        center: [19.4160, -98.9000]
    }
};

/* VARIABLES GLOBALES */

let map;
let coverageLayer;
let referenceLayer;
let locationMarker;
let accuracyCircle;
let coverageFeatures = [];
let zoneLayers = {};
let deferredPrompt = null;
let lastSearch = 0;

const searchCache = new Map();

/* ELEMENTOS DE INTERFAZ */

const elements = {
    searchForm: document.getElementById('searchForm'),
    searchInput: document.getElementById('searchInput'),
    searchBtn: document.getElementById('searchBtn'),
    searchResults: document.getElementById('searchResults'),
    locationBtn: document.getElementById('locationBtn'),
    resetMapBtn: document.getElementById('resetMapBtn'),
    coverageResult: document.getElementById('coverageResult'),
    resultIcon: document.getElementById('resultIcon'),
    resultTitle: document.getElementById('resultTitle'),
    resultDescription: document.getElementById('resultDescription'),
    whatsappBtn: document.getElementById('whatsappBtn'),
    installBtn: document.getElementById('installBtn')
};

/* INICIALIZAR MAPA */

function initializeMap() {

    map = L.map('map', {
        center: CONFIG.center,
        zoom: CONFIG.zoom,
        minZoom: CONFIG.minZoom,
        maxZoom: CONFIG.maxZoom,
        zoomControl: false
    });

    L.tileLayer(
        'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
        {
            maxZoom: 19,
            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }
    ).addTo(map);

    L.control.zoom({
        position: 'topright'
    }).addTo(map);

    L.control.scale({
        imperial: false,
        position: 'bottomleft'
    }).addTo(map);

    map.on('click', event => {

        selectLocation(
            event.latlng.lat,
            event.latlng.lng,
            'Ubicación seleccionada',
            false
        );

    });

    loadCoverage();

}

/* ESTILOS GEOGRÁFICOS */

function coverageStyle(feature) {

    const status = feature.properties?.status;

    if (status === 'confirmed') {

        return {
            color: '#16a34a',
            weight: 2,
            fillColor: '#22c55e',
            fillOpacity: 0.28
        };

    }

    return {
        color: '#ca8a04',
        weight: 2,
        fillColor: '#eab308',
        fillOpacity: 0.22,
        dashArray: '5 4'
    };

}

/* IDENTIFICADOR GEOGRÁFICO */

function getZoneCode(feature) {

    const properties = feature.properties || {};

    return String(
        properties.code ||
        properties.CVEGEO ||
        properties.cvegeo ||
        ''
    ).padStart(5, '0');

}

/* CARGAR POLÍGONOS DE COBERTURA */

async function loadCoverage() {

    try {

        const response = await fetch(CONFIG.geojson);

        if (!response.ok) {
            throw new Error('Archivo geográfico no disponible');
        }

        const data = await response.json();

        if (
            data.type !== 'FeatureCollection' ||
            !Array.isArray(data.features)
        ) {
            throw new Error('Formato GeoJSON incorrecto');
        }

        coverageFeatures = data.features.filter(feature => {

            const code = getZoneCode(feature);

            return Boolean(
                ZONES[code] &&
                feature.geometry &&
                ['Polygon', 'MultiPolygon'].includes(
                    feature.geometry.type
                )
            );

        });

        if (!coverageFeatures.length) {
            throw new Error('No existen polígonos válidos');
        }

        coverageLayer = L.geoJSON(
            coverageFeatures,
            {
                style: coverageStyle,

                onEachFeature: (feature, layer) => {

                    const code = getZoneCode(feature);
                    const zone = ZONES[code];

                    if (!zoneLayers[code]) {
                        zoneLayers[code] = L.featureGroup();
                    }

                    zoneLayers[code].addLayer(layer);

                    const confirmed =
                        feature.properties.status === 'confirmed';

                    layer.bindTooltip(zone.name, {
                        sticky: true
                    });

                    layer.bindPopup(`
                        <h3>${zone.name}</h3>
                        <p>${zone.state}</p>
                        <p>
                            ${confirmed
                                ? 'Cobertura confirmada'
                                : 'Cobertura por confirmar'}
                        </p>
                        <small>
                            Sujeto a disponibilidad y condiciones de acceso.
                        </small>
                    `);

                }
            }
        ).addTo(map);

        resetMap();

    } catch (error) {

        console.warn(
            'UVAN: No se pudieron cargar los polígonos.',
            error
        );

        coverageFeatures = [];
        loadReferenceMarkers();

    }

}

/* MARCADORES PROVISIONALES */

function loadReferenceMarkers() {

    referenceLayer = L.featureGroup();

    Object.entries(ZONES).forEach(([code, zone]) => {

        const marker = L.circleMarker(zone.center, {
            radius: 8,
            color: '#ca8a04',
            weight: 2,
            fillColor: '#eab308',
            fillOpacity: 0.85
        });

        marker.bindTooltip(zone.name);

        marker.bindPopup(`
            <h3>${zone.name}</h3>
            <p>${zone.state}</p>
            <p>Zona habitual de servicio.</p>
            <small>
                Marcador de referencia, no límite de cobertura.
            </small>
        `);

        marker.on('click', () => {
            selectZone(code);
        });

        referenceLayer.addLayer(marker);

    });

    referenceLayer.addTo(map);

    resetMap();

}

/* VALIDACIÓN PUNTO DENTRO DE POLÍGONO */

function pointInRing(point, ring) {

    const [x, y] = point;
    let inside = false;

    for (
        let i = 0, j = ring.length - 1;
        i < ring.length;
        j = i++
    ) {

        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];

        const intersects =
            ((yi > y) !== (yj > y)) &&
            (
                x <
                (xj - xi) * (y - yi) /
                (yj - yi) + xi
            );

        if (intersects) {
            inside = !inside;
        }

    }

    return inside;

}

function pointInPolygon(point, polygon) {

    if (!polygon.length) {
        return false;
    }

    if (!pointInRing(point, polygon[0])) {
        return false;
    }

    for (let i = 1; i < polygon.length; i++) {

        if (pointInRing(point, polygon[i])) {
            return false;
        }

    }

    return true;

}

function pointInGeometry(point, geometry) {

    if (!geometry) {
        return false;
    }

    if (geometry.type === 'Polygon') {

        return pointInPolygon(
            point,
            geometry.coordinates
        );

    }

    if (geometry.type === 'MultiPolygon') {

        return geometry.coordinates.some(
            polygon => pointInPolygon(point, polygon)
        );

    }

    return false;

}

/* COMPROBAR COBERTURA */

function checkCoverage(lat, lng) {

    if (!coverageFeatures.length) {

        return {
            status: 'warning',
            title: 'Cobertura por confirmar',
            description:
                'Los límites geográficos todavía no están disponibles. Consulta con nuestro equipo.'
        };

    }

    const matches = coverageFeatures.filter(feature =>

        pointInGeometry(
            [lng, lat],
            feature.geometry
        )

    );

    const matched =
        matches.find(
            feature => feature.properties.status === 'confirmed'
        ) || matches[0];

    if (matched) {

        const code = getZoneCode(matched);
        const zone = ZONES[code];

        if (matched.properties.status === 'confirmed') {

            return {
                status: 'success',
                title: '¡Contamos con cobertura!',
                description:
                    `${zone.name}, ${zone.state}. Servicio sujeto a disponibilidad y condiciones de acceso.`
            };

        }

        return {
            status: 'warning',
            title: 'Cobertura por confirmar',
            description:
                `${zone.name}, ${zone.state}. Atendemos gran parte de esta zona. Confirma tu colonia con nuestro equipo.`
        };

    }

    if (new Set(coverageFeatures.map(getZoneCode)).size < 13) {

        return {
            status: 'warning',
            title: 'Cobertura por confirmar',
            description:
                'La información geográfica aún está incompleta. Consulta con nuestro equipo.'
        };

    }

    return {
        status: 'danger',
        title: 'Fuera de cobertura habitual',
        description:
            'Esta ubicación no está dentro de nuestras zonas registradas. Consulta si podemos realizar un servicio especial.'
    };

}

/* MOSTRAR RESULTADOS */

function showResult(status, title, description) {

    elements.coverageResult.hidden = false;

    elements.coverageResult.className =
        `coverage-result ${status}`;

    elements.resultTitle.textContent = title;

    elements.resultDescription.textContent =
        description;

    const icons = {
        success: 'bi-check-circle-fill',
        warning: 'bi-exclamation-triangle-fill',
        danger: 'bi-geo-alt-fill'
    };

    elements.resultIcon.innerHTML =
        `<i class="bi ${icons[status] || 'bi-info-circle'}"></i>`;

}

/* ACTUALIZAR WHATSAPP */

function updateWhatsApp(label, lat, lng) {

    let message =
        'Hola, me gustaría confirmar la cobertura del servicio a domicilio de UVAN BATTERY.';

    if (label) {
        message += `\n\nUbicación: ${label}`;
    }

    if (
        Number.isFinite(lat) &&
        Number.isFinite(lng)
    ) {

        message +=
            `\nhttps://www.google.com/maps?q=${lat},${lng}`;

    }

    elements.whatsappBtn.href =
        `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(message)}`;

}

/* SELECCIONAR UBICACIÓN */

function selectLocation(
    lat,
    lng,
    label = 'Ubicación seleccionada',
    zoom = true
) {

    if (locationMarker) {
        map.removeLayer(locationMarker);
    }

    if (accuracyCircle) {
        map.removeLayer(accuracyCircle);
        accuracyCircle = null;
    }

    locationMarker = L.marker([lat, lng]).addTo(map);

    const popup = document.createElement('div');
    const heading = document.createElement('strong');

    heading.textContent = label;
    popup.appendChild(heading);

    locationMarker.bindPopup(popup).openPopup();

    if (zoom) {
        map.setView([lat, lng], 15);
    }

    const result = checkCoverage(lat, lng);

    showResult(
        result.status,
        result.title,
        result.description
    );

    updateWhatsApp(label, lat, lng);

}

/* SELECCIONAR MUNICIPIO O ALCALDÍA */

function selectZone(code) {

    const zone = ZONES[code];

    if (!zone) {
        return;
    }

    document.querySelectorAll('.zone-btn')
        .forEach(button => {

            button.classList.toggle(
                'active',
                button.dataset.zone === code
            );

        });

    if (zoneLayers[code]) {

        map.fitBounds(
            zoneLayers[code].getBounds(),
            {
                padding: [25, 25],
                maxZoom: 14
            }
        );

    } else {

        map.setView(zone.center, 13);

    }

    showResult(
        'warning',
        zone.name,
        `Zona habitual de servicio en ${zone.state}. Algunas colonias requieren confirmación.`
    );

    updateWhatsApp(
        `${zone.name}, ${zone.state}`
    );

    document.querySelector('.map-card')
        .scrollIntoView({
            behavior: 'smooth',
            block: 'center'
        });

}

/* RESTABLECER MAPA */

function resetMap() {

    if (coverageLayer) {

        map.fitBounds(
            coverageLayer.getBounds(),
            {
                padding: [25, 25],
                maxZoom: 12
            }
        );

    } else {

        const bounds = L.latLngBounds(
            Object.values(ZONES)
                .map(zone => zone.center)
        );

        map.fitBounds(bounds, {
            padding: [25, 25],
            maxZoom: 12
        });

    }

}

/* BUSCADOR DE DIRECCIONES */

function showSearchMessage(message) {

    elements.searchResults.hidden = false;

    elements.searchResults.replaceChildren();

    const item = document.createElement('div');

    item.className = 'search-message';
    item.textContent = message;

    elements.searchResults.appendChild(item);

}

async function searchAddress(event) {

    event.preventDefault();

    const query =
        elements.searchInput.value.trim();

    if (query.length < 3) {

        showSearchMessage(
            'Escribe al menos tres caracteres.'
        );

        return;

    }

    if (Date.now() - lastSearch < 1100) {
        return;
    }

    lastSearch = Date.now();

    elements.searchBtn.disabled = true;
    elements.searchBtn.textContent = 'Buscando...';

    showSearchMessage('Buscando ubicación...');

    try {

        const cacheKey = query.toLowerCase();

        let results = searchCache.get(cacheKey);

        if (!results) {

            const params = new URLSearchParams({
                q: query,
                format: 'jsonv2',
                countrycodes: 'mx',
                addressdetails: '1',
                limit: '6',
                viewbox: '-99.35,19.75,-98.55,19.05',
                bounded: '1',
                'accept-language': 'es'
            });

            const response = await fetch(
                `https://nominatim.openstreetmap.org/search?${params}`
            );

            if (!response.ok) {
                throw new Error('Error de búsqueda');
            }

            results = await response.json();

            searchCache.set(cacheKey, results);

        }

        if (!results.length) {

            showSearchMessage(
                'No encontramos esa ubicación. Intenta agregar el municipio o código postal.'
            );

            return;

        }

        renderSearchResults(results);

    } catch (error) {

        showSearchMessage(
            'No fue posible realizar la búsqueda. Intenta nuevamente más tarde.'
        );

    } finally {

        elements.searchBtn.disabled = false;
        elements.searchBtn.textContent = 'Buscar';

    }

}

/* MOSTRAR COINCIDENCIAS */

function renderSearchResults(results) {

    elements.searchResults.replaceChildren();

    elements.searchResults.hidden = false;

    results.forEach(result => {

        const button = document.createElement('button');

        button.type = 'button';
        button.className = 'search-result-item';

        const icon = document.createElement('i');

        icon.className = 'bi bi-geo-alt-fill';

        const label = document.createElement('span');

        label.textContent = result.display_name;

        button.append(icon, label);

        button.addEventListener('click', () => {

            elements.searchInput.value =
                result.display_name;

            elements.searchResults.hidden = true;

            selectLocation(
                Number(result.lat),
                Number(result.lon),
                result.display_name
            );

        });

        elements.searchResults.appendChild(button);

    });

}

/* UBICACIÓN GPS */

function getCurrentLocation() {

    if (!navigator.geolocation) {

        showResult(
            'warning',
            'Ubicación no disponible',
            'Tu dispositivo no permite utilizar el GPS.'
        );

        return;

    }

    elements.locationBtn.disabled = true;

    elements.locationBtn.innerHTML =
        '<i class="bi bi-crosshair"></i> Localizando...';

    navigator.geolocation.getCurrentPosition(

        position => {

            const {
                latitude,
                longitude,
                accuracy
            } = position.coords;

            selectLocation(
                latitude,
                longitude,
                'Mi ubicación actual'
            );

            accuracyCircle = L.circle(
                [latitude, longitude],
                {
                    radius: accuracy,
                    color: '#2563eb',
                    fillColor: '#60a5fa',
                    fillOpacity: 0.15,
                    weight: 1,
                    interactive: false
                }
            ).addTo(map);

            if (accuracy > 100) {

                showResult(
                    'warning',
                    'Ubicación aproximada',
                    'La precisión del GPS es limitada. Confirma la dirección exacta antes de solicitar el servicio.'
                );

            }

            restoreLocationButton();

        },

        error => {

            let message =
                'No fue posible obtener tu ubicación.';

            if (error.code === 1) {

                message =
                    'Permite el acceso a tu ubicación desde los ajustes del navegador.';

            }

            showResult(
                'warning',
                'GPS no disponible',
                message
            );

            restoreLocationButton();

        },

        {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 30000
        }

    );

}

function restoreLocationButton() {

    elements.locationBtn.disabled = false;

    elements.locationBtn.innerHTML =
        '<i class="bi bi-crosshair"></i> Mi ubicación';

}

/* INSTALACIÓN PWA */

window.addEventListener(
    'beforeinstallprompt',
    event => {

        event.preventDefault();

        deferredPrompt = event;

        elements.installBtn.hidden = false;

    }
);

elements.installBtn.addEventListener(
    'click',
async () => {

        if (!deferredPrompt) {
            return;
        }

        await deferredPrompt.prompt();

        await deferredPrompt.userChoice;

        deferredPrompt = null;

        elements.installBtn.hidden = true;

    }
);

window.addEventListener(
    'appinstalled',
    () => {

        deferredPrompt = null;

        elements.installBtn.hidden = true;

    }
);

/* SERVICE WORKER */

function registerServiceWorker() {

    if ('serviceWorker' in navigator) {

        window.addEventListener('load', () => {

            navigator.serviceWorker
                .register('./sw.js')
                .then(registration => {

                    console.log(
                        'UVAN PWA registrada:',
                        registration.scope
                    );

                })
                .catch(error => {

                    console.warn(
                        'Service Worker pendiente:',
                        error
                    );

                });

        });

    }

}

/* EVENTOS */

elements.searchForm.addEventListener(
    'submit',
    searchAddress
);

elements.locationBtn.addEventListener(
    'click',
    getCurrentLocation
);

elements.resetMapBtn.addEventListener(
    'click',
    resetMap
);

document.querySelectorAll('.zone-btn')
    .forEach(button => {

        button.addEventListener('click', () => {

            selectZone(button.dataset.zone);

        });

    });

document.addEventListener('click', event => {

    if (!event.target.closest('.search-card')) {

        elements.searchResults.hidden = true;

    }

});

/* INICIAR APLICACIÓN */

if (typeof L !== 'undefined') {

    initializeMap();

} else {

    document.getElementById('map').textContent =
        'No fue posible cargar el mapa. Verifica tu conexión a internet.';

}

registerServiceWorker();

console.log('UVAN COBERTURA V1.0');

/* FIN DEL ARCHIVO */