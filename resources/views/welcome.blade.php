<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content">
    <meta name="theme-color" content="#be185d">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <meta name="apple-mobile-web-app-title" content="Jardín Carla">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="referrer" content="strict-origin-when-cross-origin">
    <meta name="description" content="Un jardín digital para explorar historias, recuerdos y lugares especiales.">
    <link rel="manifest" href="/manifest.json">
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
    <title>El Jardín de Carla Lorena</title>
    @vite(['resources/css/app.css', 'resources/js/app.js'])
</head>
<body data-theme="{{ auth()->check() ? (auth()->user()->preferences['theme'] ?? 'rose') : 'rose' }}">
    {{-- Tarjetas Modernas de Alerta & Notificaciones (Tailwind CSS) --}}
    @include('partials.alerts')
    {{-- Splash Romántico de Bienvenida --}}
    @include('partials.splash')

    {{-- Navegación y Cabecera Principal --}}
    @include('partials.header')

    {{-- Canvas Global Botánico Interactivo: DESACTIVADO --}}
    {{-- <canvas id="global-garden-interactive-canvas" class="global-garden-interactive-canvas" aria-hidden="true"></canvas> --}}

    {{-- Canvas de Transición Cinemática de Pétalos: DESACTIVADO --}}
    {{-- <canvas id="page-petal-transition-canvas" class="page-petal-transition-canvas" aria-hidden="true"></canvas> --}}

    <main id="main">
        @include('screens.inicio')
        @include('screens.mapa')
        @include('screens.familia')
        @include('screens.amigos')
        @include('screens.jardin')
        @include('screens.galeria')
        @include('screens.biblioteca')
        @include('screens.entretenimiento')
        @include('screens.capsula')
        @include('screens.destinos')
        @include('screens.blog')
        @include('screens.diario')
        @include('screens.juegos')
        @include('screens.aventura-sultana')
        @include('screens.jardines-liria')
        @include('screens.sultana-plataformas')
        @include('screens.conociendo-carla')
        @include('screens.tesoro')
        @include('screens.historias')
        @include('screens.preferencias')
        @include('screens.rompecabezas')
        @include('screens.bingo-amable')
        @include('screens.adivina-escena')
        @include('screens.dedicatoria')
        @include('screens.carla')
        @include('screens.albumes')
        @include('screens.favoritos')
        @include('screens.ajustes')
        @include('screens.admin')
    </main>

    {{-- Diálogos Modales, Efectos y Toasts --}}
        <script>
        window.__GARDEN_POEMS__ = @json($gardenPoems ?? []);
    </script>
    @include('partials.modals')
</body>
</html>
