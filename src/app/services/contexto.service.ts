import { Injectable, computed, inject, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { ConexionService } from './conexion.service';
import { EstadoZona, estadoZonaDesde, evaluarReglas } from './contexto.reglas';

// Reúne las variables de contexto (conexión, ubicación, hora) y expone la decisión
// que toman las reglas. Las pantallas solo leen `decision()` y reaccionan.
@Injectable({
  providedIn: 'root',
})
export class ContextoService {

  private conexion = inject(ConexionService);

  readonly zona = signal<EstadoZona>('desconocida');
  readonly hora = signal<number>(new Date().getHours());

  // Se recalcula sola cuando cambia internet, la zona o la hora
  readonly decision = computed(() =>
    evaluarReglas({ online: this.conexion.online(), zona: this.zona(), hora: this.hora() })
  );

  constructor() {
    // La hora se revisa cada minuto
    setInterval(() => this.hora.set(new Date().getHours()), 60_000);
    this.actualizarZona();
  }

  // Vuelve a leer hora y ubicación (se llama al entrar a Inicio)
  async refrescar(): Promise<void> {
    this.hora.set(new Date().getHours());
    await this.actualizarZona();
  }

  // Obtiene la posición y la convierte en dentro / fuera. Si no hay permiso, GPS apagado
  // o falla, la zona queda "desconocida" y el Modo zona simplemente permanece bloqueado.
  async actualizarZona(): Promise<void> {
    try {
      if (Capacitor.isNativePlatform()) {
        let permisos = await Geolocation.checkPermissions();
        if (permisos.location !== 'granted') {
          permisos = await Geolocation.requestPermissions({ permissions: ['location'] });
        }
        if (permisos.location !== 'granted') {
          this.zona.set('desconocida');
          return;
        }
      }
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 60000,
      });
      this.zona.set(estadoZonaDesde(pos.coords.latitude, pos.coords.longitude));
    } catch {
      this.zona.set('desconocida');
    }
  }
}
