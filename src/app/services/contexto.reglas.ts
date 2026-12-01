// ============================================================================
//  MOTOR DE REGLAS DE CONTEXTO (lógica pura, sin Angular ni plugins)
//
//  Variables de contexto:
//    1. CONEXIÓN  -> ¿hay internet?                       (online: boolean)
//    2. UBICACIÓN -> ¿el usuario está dentro de la zona?  (zona: 'dentro' | 'fuera' | 'desconocida')
//    3. HORA      -> hora local del dispositivo           (hora: 0-23)
//
//  Reglas de decisión:
//    R1  SIN internet                    -> se bloquean las Recetas (planes de alimentación)
//    R2  DENTRO de la zona + internet    -> se habilita el "Modo zona" (recetas de la zona)
//    R3  Según la franja horaria         -> se sugiere qué comer (desayuno / comida / cena / ligero)
//
//  Está separado del servicio para poder probarlo con casos de prueba sin la app.
// ============================================================================

// Zona de referencia (centro de Durango). Cambia lat/lng/radioKm para usar tu escuela o tu casa.
export const ZONA_REFERENCIA = {
  nombre: 'Centro de Durango',
  lat: 24.0277,
  lng: -104.6532,
  radioKm: 10,
};

export type EstadoZona = 'dentro' | 'fuera' | 'desconocida';
export type Franja = 'madrugada' | 'manana' | 'tarde' | 'noche';

export interface Contexto {
  online: boolean;
  zona: EstadoZona;
  hora: number; // 0 - 23
}

export interface Decision {
  // R1
  recetas: { permitido: boolean; motivo: string };
  // R2
  modoZona: { habilitado: boolean; motivo: string };
  // R3
  sugerencia: { franja: Franja; titulo: string; texto: string };
  // Ids de las reglas que se activaron (útil para evidencia y depuración)
  reglasActivas: string[];
}

// Distancia entre dos coordenadas (fórmula de Haversine), en km
export function distanciaKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Convierte unas coordenadas en "dentro" o "fuera" de la zona de referencia
export function estadoZonaDesde(lat: number, lng: number): EstadoZona {
  const d = distanciaKm(lat, lng, ZONA_REFERENCIA.lat, ZONA_REFERENCIA.lng);
  return d <= ZONA_REFERENCIA.radioKm ? 'dentro' : 'fuera';
}

export function franjaDe(hora: number): Franja {
  if (hora >= 5 && hora < 11) return 'manana';
  if (hora >= 11 && hora < 18) return 'tarde';
  if (hora >= 18 && hora < 23) return 'noche';
  return 'madrugada';
}

export function evaluarReglas(ctx: Contexto): Decision {
  const reglasActivas: string[] = [];

  // ---- R1: sin internet no se pueden ver las recetas / planes de alimentación ----
  let recetas: Decision['recetas'] = { permitido: true, motivo: '' };
  if (!ctx.online) {
    recetas = {
      permitido: false,
      motivo: 'Sin conexión a Internet. Conéctate a una red Wi-Fi o a datos móviles para ver los planes de alimentación.',
    };
    reglasActivas.push('R1');
  }

  // ---- R2: dentro de la zona Y con internet -> se habilita el Modo zona ----
  let modoZona: Decision['modoZona'];
  if (ctx.zona === 'dentro' && ctx.online) {
    modoZona = {
      habilitado: true,
      motivo: `Estás en la zona (${ZONA_REFERENCIA.nombre}). Recetas de la zona disponibles.`,
    };
    reglasActivas.push('R2');
  } else if (!ctx.online) {
    modoZona = { habilitado: false, motivo: 'Bloqueado: necesitas conexión a Internet.' };
  } else if (ctx.zona === 'desconocida') {
    modoZona = { habilitado: false, motivo: 'Bloqueado: no se pudo conocer tu ubicación (revisa el permiso y el GPS).' };
  } else {
    modoZona = { habilitado: false, motivo: `Bloqueado: solo funciona a ${ZONA_REFERENCIA.radioKm} km de ${ZONA_REFERENCIA.nombre}.` };
  }

  // ---- R3: sugerencia según la hora del día ----
  const franja = franjaDe(ctx.hora);
  const textos: Record<Franja, { titulo: string; texto: string }> = {
    manana: { titulo: 'Hora de desayunar', texto: 'Un desayuno con proteína y fibra te da energía para la mañana.' },
    tarde: { titulo: 'Hora de la comida', texto: 'Es el momento de tu comida fuerte del día.' },
    noche: { titulo: 'Hora de cenar', texto: 'Prefiere una cena ligera para dormir mejor.' },
    madrugada: { titulo: 'Es muy tarde', texto: 'Evita comidas pesadas; si tienes hambre, elige algo ligero.' },
  };
  reglasActivas.push('R3');

  return { recetas, modoZona, sugerencia: { franja, ...textos[franja] }, reglasActivas };
}
