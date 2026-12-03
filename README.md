# App Móvil de Recetas y Nutrición (Ionic) · Versión 2.0

Aplicación móvil hecha con **Ionic + Angular + TypeScript + Capacitor** que consume una API REST en **PHP + MySQL** (XAMPP). Permite consultar recetas, escanear alimentos con la cámara, ver gráficas de consumo, administrar usuarios y seguir funcionando sin conexión con los datos guardados. Además, adapta su comportamiento al contexto del usuario: conexión, ubicación y hora del día.

- **Autor:** [Tu nombre]
- **Grupo / materia:** [Tu grupo y materia]
- **Repositorio:** [URL de tu repositorio]
- **APK / demostración:** [enlace al APK y al video]

## Funcionalidades

| Requisito de la actividad | Cómo se cumple |
|---|---|
| Ionic + Angular + TypeScript | Componentes standalone de Angular con Ionic; corre en navegador (`ionic serve`) y en Android con Capacitor |
| Navegación | Pestañas (Inicio, Escaneo, Recetas, Usuarios, Galería), login con guard de sesión, detalle de receta, perfil, gráficas, geolocalización y sensor de movimiento |
| Persistencia local | Sesión (`localStorage`), caché de respuestas de la API (`@capacitor/preferences`), notas por receta (`@ionic/storage-angular`), fotos (`@capacitor/filesystem`) y servidor configurado |
| CRUD | **Usuarios:** crear, listar, buscar por ID, editar y eliminar vía API. **Notas por receta:** crear, leer, editar y eliminar de forma local. **Fotos:** tomar, listar y eliminar |
| Arquitectura Cliente-Servidor | App Ionic (cliente) → API REST en PHP (Apache) → base de datos MySQL |
| API REST | Endpoints `Login.php`, `Usuarios.php`, `Categorias.php`, `Recetas.php` y `Graficas.php` con respuesta JSON uniforme `{ success, message, data }` |
| Base de datos remota | MySQL/MariaDB (`app_mobile_ionic`) en la laptop, accesible desde el celular por la red local |
| Trabajo offline | `@capacitor/network` detecta la red; estrategia "red primero, caché de respaldo" para categorías, recetas y detalle |
| Recuperación de conexión | Al volver la red se muestra el aviso "Conexión restablecida" y las pantallas de recetas se recargan solas |
| Multimedia | Cámara (`@capacitor/camera`) en Escaneo, foto de perfil con lectura de metadatos EXIF y galería de fotos guardadas en el teléfono |
| Geolocalización | `@capacitor/geolocation`: posición actual, seguimiento en tiempo real, mapa con Leaflet/OpenStreetMap y distancia a una zona de referencia |
| Sensor | Acelerómetro (`devicemotion`): valores X/Y/Z, inclinación, burbuja de nivel, detección de sacudidas y de cambio de posición, con vibración (`@capacitor/haptics`) |
| Comportamiento dependiente del contexto | Motor de reglas (conexión + ubicación + hora), ver sección más abajo |
| Manejo de permisos | Cámara, ubicación y movimiento (iOS) se solicitan al usarse; si se rechazan, se muestra un mensaje claro y un acceso a los ajustes de la app |
| Manejo de errores | Clasificación (sin red, servidor inalcanzable, tiempo agotado, 4xx, 5xx) con mensajes claros y botón Reintentar |
| Repositorio Git con historial | [URL del repositorio] |
| Documentación | Este README, documentación de endpoints, diagrama de arquitectura y bitácora de IA en `docs/` |

## Estructura del repositorio

```
src/app/
  inicio/ escaneo/ recetas/ receta.detalle/ perfil/ graficas/   Pantallas principales
  geolocalizacion/         Ubicación, mapa y distancia a la zona
  movimiento/              Sensor de movimiento (acelerómetro)
  tab1/ tab2/              Usuarios (CRUD) y galería de fotos
  login/ guards/           Inicio de sesión y protección de rutas
  aviso-estado/            Componente de avisos de conexión y error
  services/
    api-config.service.ts      Servidor (IP) configurado en el login y timeout
    api-error.service.ts       Clasificación de errores de red
    auth / usuarios / recetas / graficas .service.ts   Acceso a la API (axios)
    conexion.service.ts        Estado de la red
    cache.service.ts           Caché de respuestas para uso sin conexión
    notas.service.ts           Notas locales por receta
    escaneo-foto / perfil-foto / photo .service.ts   Fotos en el teléfono
    contexto.service.ts        Reúne conexión, ubicación y hora
    contexto.reglas.ts         Reglas de decisión (lógica pura)
backend/App_Mobile_Ionic/  API en PHP (Login, Usuarios, Recetas, Categorias, Graficas, db.php)
database/database.sql      Script de la base de datos
docs/                      Endpoints, diagrama de arquitectura, pruebas y bitácora de IA
android/                   Proyecto nativo de Capacitor
```

## Requisitos

- Node.js y npm
- Ionic CLI: `npm install -g @ionic/cli`
- XAMPP (Apache y MySQL)
- Android Studio y el SDK de Android (para generar o ejecutar la app en Android)

## Puesta en marcha

### 1. Backend (XAMPP)

1. Copia la carpeta `backend/App_Mobile_Ionic` a `C:\xampp\htdocs\`.
2. Inicia **Apache** y **MySQL** desde el panel de XAMPP.
3. En phpMyAdmin, crea la base `app_mobile_ionic` e importa `database/database.sql`.
4. Revisa `db.php`: usuario `root`, contraseña vacía y **puerto de MySQL** (por defecto `3306`; cámbialo si tu instalación usa otro).
5. Comprueba que responda: `http://localhost/App_Mobile_Ionic/Categorias.php` debe devolver JSON.

### 2. App en el navegador

```bash
npm install
ionic serve
```

> En el navegador la cámara usa el selector de archivos y el acelerómetro no está disponible; esas funciones se prueban en un teléfono real.

### 3. App en Android

```bash
ionic build
npx cap sync android
npx cap run android
```

Con el celular conectado por USB y la **depuración USB** activada, `cap run` instala y abre la app. También puedes usar `npx cap open android` y presionar **Run** en Android Studio. Para generar el APK: **Build → Build Bundle(s) / APK(s) → Build APK(s)**; queda en `android/app/build/outputs/apk/debug/app-debug.apk`.

> La app usa `http://` (no HTTPS), por eso `capacitor.config.ts` y `AndroidManifest.xml` permiten tráfico sin cifrar (`cleartext`).

## Cómo conectar la app a tu servidor

En la pantalla de **login** hay un campo **Servidor**: escribe la IP de la laptop donde corre XAMPP, por ejemplo `192.168.0.253`. El puerto es siempre el 80 y la app lo agrega sola. La IP se guarda para la próxima vez.

- Averigua la IP con `ipconfig` en la laptop (la app **no** la detecta sola; si cambias de red, cámbiala).
- Celular y laptop deben estar en la **misma red Wi-Fi**.
- Si no conecta, permite el puerto 80 de Apache en el firewall de Windows (red privada).

## API REST

Todas las respuestas tienen la forma `{ "success": true|false, "message": "...", "data": ... }`. Cada petición usa un tiempo máximo de 10 segundos.

| Endpoint | Métodos | Descripción |
|---|---|---|
| `Login.php` | POST | Inicio de sesión; devuelve token y datos del usuario |
| `Usuarios.php` | GET, POST, PUT, DELETE | CRUD de usuarios (`?id=` para uno solo) |
| `Categorias.php` | GET | Categorías de recetas |
| `Recetas.php` | GET | Lista de recetas, filtro `?categoria_id=` y detalle con ingredientes y pasos `?id=` |
| `Graficas.php` | GET | Datos de las gráficas (requiere `Authorization: Bearer <token>`) |

La documentación completa de cada endpoint (cuerpos, respuestas y errores) está en [`docs/`](docs/).

## Manejo de errores y modo sin conexión

| Situación | Qué hace la app |
|---|---|
| El dispositivo no tiene red | Aviso global "Sin conexión" y se muestran los datos guardados |
| Vuelve la red | Aviso "Conexión restablecida" y las pantallas de recetas se recargan solas |
| Hay red pero el servidor no responde (IP incorrecta, Apache apagado) | Mensaje claro, con datos guardados si existen, y botón Reintentar |
| Error 5xx del servidor (por ejemplo, MySQL apagado) | Mensaje genérico en pantalla; el detalle técnico queda solo en la consola |
| Error 4xx (credenciales, recurso no encontrado) | Muestra el mensaje de la API; no usa caché |
| Permiso rechazado (cámara, ubicación, movimiento) | Mensaje explicando cómo activarlo y acceso a los ajustes |
| GPS apagado o tiempo agotado al ubicar | Mensaje específico para cada caso |

Notas de diseño:

- **Usuarios no se guarda en caché**, por ser datos personales. Sin conexión, guardar y eliminar se bloquean con un aviso.
- El **detalle de una receta** está disponible sin conexión solo si ya se abrió antes con el servidor encendido.
- Las **notas por receta y las fotos** viven solo en el teléfono y funcionan siempre, con o sin red.
- Al cerrar sesión se borra la caché.

## Comportamiento dependiente del contexto

`ContextoService` reúne tres variables y `contexto.reglas.ts` (lógica pura, sin Angular) decide qué mostrar:

- **Conexión:** si hay internet.
- **Ubicación:** si el usuario está dentro o fuera de la zona de referencia (centro de Durango, radio de 10 km, ajustable en `contexto.reglas.ts`).
- **Hora:** hora local del dispositivo.

| Regla | Condición | Resultado |
|---|---|---|
| R1 | Sin internet | Se bloquean las Recetas con un mensaje explicativo |
| R2 | Dentro de la zona y con internet | Se habilita el "Modo zona" en Inicio |
| R3 | Franja horaria | Sugerencia de comida: desayuno (5–11 h), comida (11–18 h), cena (18–23 h) o algo ligero (madrugada) |

## Geolocalización

La pantalla pide el permiso de ubicación, obtiene latitud y longitud (con precisión), las muestra en un mapa y calcula la distancia en kilómetros a la zona de referencia con la fórmula de Haversine. Permite también seguimiento en tiempo real. Si el permiso se rechaza o el GPS está apagado, muestra el motivo y un botón para abrir los ajustes.

## Sensor de movimiento

Lee el acelerómetro del teléfono, muestra los ejes X, Y y Z, la inclinación y una burbuja de nivel, detecta sacudidas (con vibración del teléfono) y registra los cambios de posición (boca arriba, vertical, de lado). En iOS solicita el permiso de movimiento; en Android no hace falta. Si el equipo no entrega datos (emulador o PC), muestra un aviso.

## Pruebas

Las evidencias están en [`docs/`](docs/). Casos principales:

- CRUD de usuarios: crear, listar, buscar, editar y eliminar.
- Consulta de recetas con servidor encendido y apagado.
- Modo avión: aviso de sin conexión, recetas bloqueadas (R1) y datos guardados.
- Recuperación: al reactivar la red aparece "Conexión restablecida" y la lista se recarga.
- Permisos: rechazar y aceptar cámara y ubicación.
- Foto: tomar, ver en la galería, cerrar la app y comprobar que sigue guardada.
- Sensor: sacudir el teléfono y comprobar el contador y la vibración.
- Reglas de contexto: cambiar de red, ubicación y hora.

