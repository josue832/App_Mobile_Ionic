import { Component, OnDestroy, signal } from '@angular/core';
import {
  IonContent, IonHeader, IonToolbar, IonTitle, IonButton, IonIcon, IonButtons, IonBackButton,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { locateOutline, navigateOutline, settingsOutline } from 'ionicons/icons';
import { Geolocation, Position } from '@capacitor/geolocation';
import { Capacitor } from '@capacitor/core';
import * as L from 'leaflet';
import { ZONA_REFERENCIA } from '../services/contexto.reglas';

type Estado = 'inicial' | 'cargando' | 'ok' | 'denegado' | 'error';

@Component({
  selector: 'app-geolocalizacion',
  templateUrl: './geolocalizacion.page.html',
  styleUrls: ['./geolocalizacion.page.scss'],
  imports: [IonContent, IonHeader, IonToolbar, IonTitle, IonButton, IonIcon, IonButtons, IonBackButton],
})
export class GeolocalizacionPage implements OnDestroy {

  // Punto de referencia: es la misma zona que usan las reglas de contexto (services/contexto.reglas.ts).
  readonly referencia = ZONA_REFERENCIA;

  estado = signal<Estado>('inicial');
  mensaje = signal('');
  lat = signal<number | null>(null);
  lng = signal<number | null>(null);
  precision = signal<number | null>(null);
  distanciaKm = signal<number | null>(null);

  private mapa?: L.Map;
  private marcadorUsuario?: L.Marker;
  private circuloPrecision?: L.Circle;
  private watchId?: string;

  constructor() {
    addIcons({ locateOutline, navigateOutline, settingsOutline });
  }

  ionViewDidEnter() {
    this.iniciarMapa();
  }

  ngOnDestroy() {
    this.detenerSeguimiento();
    this.mapa?.remove();
  }

  // ---------- 1. PERMISOS ----------
  async obtenerUbicacion() {
    this.estado.set('cargando');
    this.mensaje.set('');

    try {
      // En web (navegador) requestPermissions no está implementado; el navegador pide el permiso solo.
      if (Capacitor.isNativePlatform()) {
        let permisos = await Geolocation.checkPermissions();
        if (permisos.location !== 'granted') {
          permisos = await Geolocation.requestPermissions({ permissions: ['location'] });
        }
        if (permisos.location !== 'granted') {
          this.estado.set('denegado');
          this.mensaje.set('Rechazaste el permiso de ubicación. Actívalo en los ajustes de la app para continuar.');
          return;
        }
      }

      // ---------- 2. LATITUD Y LONGITUD ----------
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 15000,
      });
      this.mostrarPosicion(pos);
    } catch (e: any) {
      this.manejarError(e);
    }
  }

  // Seguimiento en tiempo real (extra)
  async iniciarSeguimiento() {
    if (this.watchId) return;
    try {
      this.watchId = await Geolocation.watchPosition(
        { enableHighAccuracy: true, timeout: 15000 },
        (pos, err) => {
          if (err) { this.manejarError(err); return; }
          if (pos) this.mostrarPosicion(pos);
        },
      );
    } catch (e) {
      this.manejarError(e);
    }
  }

  async detenerSeguimiento() {
    if (this.watchId) {
      await Geolocation.clearWatch({ id: this.watchId });
      this.watchId = undefined;
    }
  }

  // ---------- 3. VISUALIZACIÓN DE COORDENADAS + 4. FUNCIÓN BASADA EN UBICACIÓN ----------
  private mostrarPosicion(pos: Position) {
    const { latitude, longitude, accuracy } = pos.coords;
    this.lat.set(latitude);
    this.lng.set(longitude);
    this.precision.set(accuracy);
    // Función basada en ubicación: distancia a un punto de referencia
    this.distanciaKm.set(this.distanciaHaversine(latitude, longitude, this.referencia.lat, this.referencia.lng));
    this.estado.set('ok');
    this.mensaje.set('');
    this.dibujarEnMapa(latitude, longitude, accuracy);
  }

  private iniciarMapa() {
    if (this.mapa) { setTimeout(() => this.mapa!.invalidateSize(), 200); return; }

    this.mapa = L.map('mapa-geo').setView([this.referencia.lat, this.referencia.lng], 13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(this.mapa);

    // Marcador del punto de referencia
    L.marker([this.referencia.lat, this.referencia.lng], { icon: this.icono() })
      .addTo(this.mapa)
      .bindPopup(this.referencia.nombre);

    setTimeout(() => this.mapa!.invalidateSize(), 300);
  }

  private dibujarEnMapa(lat: number, lng: number, precision: number) {
    if (!this.mapa) return;
    const punto: L.LatLngExpression = [lat, lng];

    if (!this.marcadorUsuario) {
      this.marcadorUsuario = L.marker(punto, { icon: this.icono() }).addTo(this.mapa).bindPopup('Estás aquí');
      this.circuloPrecision = L.circle(punto, { radius: precision }).addTo(this.mapa);
    } else {
      this.marcadorUsuario.setLatLng(punto);
      this.circuloPrecision?.setLatLng(punto).setRadius(precision);
    }
    this.mapa.setView(punto, 16);
    this.marcadorUsuario.openPopup();
  }

  // Los íconos por defecto de Leaflet se rompen con bundlers; se indican explícitamente
  private icono() {
    return L.icon({
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      shadowSize: [41, 41],
    });
  }

  // Distancia entre dos coordenadas (fórmula de Haversine), en km
  private distanciaHaversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const rad = (g: number) => (g * Math.PI) / 180;
    const dLat = rad(lat2 - lat1);
    const dLon = rad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  // ---------- 5. MANEJO DE ERRORES / PERMISOS RECHAZADOS ----------
  private manejarError(e: any) {
    const texto = String(e?.message ?? e ?? '').toLowerCase();
    if (texto.includes('denied') || texto.includes('permission') || e?.code === 1) {
      this.estado.set('denegado');
      this.mensaje.set('Permiso de ubicación denegado. Actívalo en los ajustes para usar esta función.');
    } else if (texto.includes('disabled') || texto.includes('location services')) {
      this.estado.set('error');
      this.mensaje.set('El GPS está desactivado. Enciende la ubicación del dispositivo e inténtalo de nuevo.');
    } else if (texto.includes('timeout') || e?.code === 3) {
      this.estado.set('error');
      this.mensaje.set('Se agotó el tiempo esperando la ubicación. Sal a un lugar abierto e inténtalo otra vez.');
    } else {
      this.estado.set('error');
      this.mensaje.set('No se pudo obtener la ubicación: ' + (e?.message ?? 'error desconocido'));
    }
  }

  async abrirAjustes() {
    // Abre la pantalla de ajustes de la app (Android/iOS) vía el plugin App si está disponible
    try {
      const { App } = await import('@capacitor/app');
      await (App as any).openSettings?.();
    } catch { /* sin acción en web */ }
  }
}