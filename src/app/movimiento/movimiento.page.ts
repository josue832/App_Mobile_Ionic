import { Component, OnDestroy, signal } from '@angular/core';
import {
  IonContent, IonHeader, IonToolbar, IonTitle, IonButton, IonIcon, IonButtons, IonBackButton,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { playOutline, stopOutline, refreshOutline, phonePortraitOutline } from 'ionicons/icons';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

type Estado = 'inactivo' | 'activo' | 'denegado' | 'no-disponible';

interface EventoMovimiento {
  id: number;
  hora: string;
  texto: string;
}

// Gravedad terrestre en m/s². Un teléfono quieto mide ~9.81 en total.
const G = 9.81;
// Fuerza (sin gravedad) a partir de la cual consideramos que hubo una sacudida.
const UMBRAL_SACUDIDA = 13;
// Tiempo mínimo entre una sacudida y la siguiente para no contar la misma dos veces.
const ESPERA_SACUDIDA_MS = 700;
// El sensor manda ~60 datos por segundo; refrescamos la pantalla ~16 veces por segundo.
const REFRESCO_PANTALLA_MS = 60;

@Component({
  selector: 'app-movimiento',
  templateUrl: './movimiento.page.html',
  styleUrls: ['./movimiento.page.scss'],
  imports: [IonContent, IonHeader, IonToolbar, IonTitle, IonButton, IonIcon, IonButtons, IonBackButton],
})
export class MovimientoPage implements OnDestroy {

  readonly umbral = UMBRAL_SACUDIDA;

  estado = signal<Estado>('inactivo');
  mensaje = signal('');

  // Aceleración medida (m/s²) incluyendo la gravedad, ya suavizada
  x = signal(0);
  y = signal(0);
  z = signal(0);
  // Fuerza total que mide el sensor: ~9.81 en reposo, más si lo mueves
  magnitud = signal(0);
  // Ángulo entre la pantalla y la horizontal: 0° = plano boca arriba, 90° = vertical
  inclinacion = signal(0);
  posicion = signal('—');
  // Posición de la burbuja del nivel, en % dentro del círculo (50 = centro)
  burbujaX = signal(50);
  burbujaY = signal(50);

  sacudidas = signal(0);
  ultimaFuerza = signal<number | null>(null);
  registro = signal<EventoMovimiento[]>([]);

  private escuchando = false;
  private recibioDatos = false;
  private temporizadorSinDatos?: ReturnType<typeof setTimeout>;
  private ultimoRefresco = 0;
  private ultimaSacudida = 0;
  private idEvento = 0;
  private hayMuestraPrevia = false;
  private fx = 0;
  private fy = 0;
  private fz = 0;
  private posicionActual = '';

  constructor() {
    addIcons({ playOutline, stopOutline, refreshOutline, phonePortraitOutline });
  }

  // Se llama al salir de la pantalla (Ionic mantiene la página viva en la pila)
  ionViewWillLeave() {
    this.detener();
  }

  ngOnDestroy() {
    this.detener();
  }

  // ---------- 1. PERMISOS Y ARRANQUE ----------
  async iniciar() {
    if (this.escuchando) return;
    this.mensaje.set('');

    if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
      this.estado.set('no-disponible');
      this.mensaje.set('Este dispositivo no tiene acelerómetro o no es accesible desde la app.');
      return;
    }

    // iOS 13+ exige pedir permiso explícito (y dentro de un toque del usuario).
    // En Android no hace falta ningún permiso para el acelerómetro.
    const pedirPermiso = (DeviceMotionEvent as any).requestPermission;
    if (typeof pedirPermiso === 'function') {
      try {
        const respuesta = await pedirPermiso.call(DeviceMotionEvent);
        if (respuesta !== 'granted') {
          this.estado.set('denegado');
          this.mensaje.set('Rechazaste el permiso de movimiento. Actívalo en Ajustes → la app para usar esta función.');
          return;
        }
      } catch {
        this.estado.set('denegado');
        this.mensaje.set('No se pudo obtener el permiso de movimiento.');
        return;
      }
    }

    // ---------- 2. LECTURA DEL SENSOR ----------
    this.hayMuestraPrevia = false;
    this.recibioDatos = false;
    window.addEventListener('devicemotion', this.alMoverse);
    this.escuchando = true;
    this.estado.set('activo');
    this.agregarEvento('Sensor iniciado: escuchando el acelerómetro');

    // Si en 2 segundos no llega ningún dato, el sensor no está disponible
    // (por ejemplo, emulador o navegador de escritorio).
    this.temporizadorSinDatos = setTimeout(() => {
      if (!this.recibioDatos) {
        this.detener();
        this.estado.set('no-disponible');
        this.mensaje.set('No llegan datos del acelerómetro. Prueba en un teléfono real (los emuladores y las PC no lo tienen).');
      }
    }, 2000);
  }

  detener() {
    clearTimeout(this.temporizadorSinDatos);
    if (this.escuchando) {
      window.removeEventListener('devicemotion', this.alMoverse);
      this.escuchando = false;
      if (this.estado() === 'activo') {
        this.estado.set('inactivo');
        this.agregarEvento('Sensor detenido');
      }
    }
  }

  reiniciarContador() {
    this.sacudidas.set(0);
    this.ultimaFuerza.set(null);
    this.registro.set([]);
  }

  // ---------- 3. PROCESAMIENTO DE CADA LECTURA ----------
  // Función flecha para poder quitar el mismo listener después con removeEventListener
  private alMoverse = (e: DeviceMotionEvent) => {
    const g = e.accelerationIncludingGravity;
    if (!g || g.x == null || g.y == null || g.z == null) return;
    this.recibioDatos = true;

    // iOS reporta los ejes con el signo invertido respecto a Android; lo normalizamos
    const signo = Capacitor.getPlatform() === 'ios' ? -1 : 1;
    const x = g.x * signo;
    const y = g.y * signo;
    const z = g.z * signo;

    // EVENTO: sacudida. Usamos la aceleración "lineal" (sin gravedad) si el equipo
    // la entrega; si no, restamos la gravedad a la magnitud total.
    const l = e.acceleration;
    const fuerza = l && l.x != null && l.y != null && l.z != null
      ? Math.hypot(l.x, l.y, l.z)
      : Math.abs(Math.hypot(x, y, z) - G);
    const ahora = Date.now();
    if (fuerza > UMBRAL_SACUDIDA && ahora - this.ultimaSacudida > ESPERA_SACUDIDA_MS) {
      this.ultimaSacudida = ahora;
      this.alSacudir(fuerza);
    }

    // Filtro paso-bajo: suaviza el temblor natural de la mano
    if (!this.hayMuestraPrevia) {
      this.fx = x; this.fy = y; this.fz = z;
      this.hayMuestraPrevia = true;
    } else {
      this.fx += 0.25 * (x - this.fx);
      this.fy += 0.25 * (y - this.fy);
      this.fz += 0.25 * (z - this.fz);
    }

    if (ahora - this.ultimoRefresco < REFRESCO_PANTALLA_MS) return;
    this.ultimoRefresco = ahora;
    this.actualizarPantalla();
  };

  private actualizarPantalla() {
    const { fx, fy, fz } = this;
    const total = Math.hypot(fx, fy, fz);

    this.x.set(fx);
    this.y.set(fy);
    this.z.set(fz);
    this.magnitud.set(total);

    // Inclinación: ángulo entre el eje Z (saliendo de la pantalla) y la vertical
    const cos = total > 0 ? Math.min(1, Math.max(-1, fz / total)) : 1;
    this.inclinacion.set((Math.acos(cos) * 180) / Math.PI);

    // Burbuja de nivel: se va hacia el lado más alto del teléfono
    const limitar = (v: number) => Math.min(1, Math.max(-1, v));
    this.burbujaX.set(50 + limitar(fx / G) * 40);
    this.burbujaY.set(50 + limitar(-fy / G) * 40);

    this.detectarPosicion(fx, fy, fz);
  }

  // EVENTO: cambio de posición del teléfono (boca arriba, vertical, de lado...)
  private detectarPosicion(x: number, y: number, z: number) {
    const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
    const mayor = Math.max(ax, ay, az);
    if (mayor < 7) { // entre posiciones: se mantiene la anterior
      if (!this.posicionActual) this.posicion.set('Inclinado');
      return;
    }

    let nueva: string;
    if (mayor === az) nueva = z > 0 ? 'Plano, boca arriba' : 'Plano, boca abajo';
    else if (mayor === ay) nueva = y > 0 ? 'Vertical, derecho' : 'Vertical, de cabeza';
    else nueva = x > 0 ? 'De lado (izquierda abajo)' : 'De lado (derecha abajo)';

    if (nueva !== this.posicionActual) {
      if (this.posicionActual) this.agregarEvento(`Cambio de posición: ${nueva}`);
      this.posicionActual = nueva;
      this.posicion.set(nueva);
    }
  }

  private async alSacudir(fuerza: number) {
    this.sacudidas.update((n) => n + 1);
    this.ultimaFuerza.set(fuerza);
    this.agregarEvento(`¡Sacudida! Fuerza ${fuerza.toFixed(1)} m/s² (≈ ${(fuerza / G).toFixed(1)} g)`);

    // Respuesta física: el teléfono vibra al detectar la sacudida
    try {
      await Haptics.impact({ style: ImpactStyle.Heavy });
    } catch { /* sin vibrador (web/emulador): se ignora */ }
  }

  private agregarEvento(texto: string) {
    const hora = new Date().toLocaleTimeString('es-MX', { hour12: false });
    this.registro.update((lista) => [{ id: ++this.idEvento, hora, texto }, ...lista].slice(0, 6));
  }

  // Ancho de barra en % para cada eje (la escala llega hasta ±2 g)
  barra(valor: number): number {
    return Math.min(100, (Math.abs(valor) / (2 * G)) * 100);
  }
}
