import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { IonHeader, IonToolbar, IonButtons, IonButton, IonTitle, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { calendarOutline, notificationsOutline, addOutline, createOutline, barChartOutline, personCircleOutline, locationOutline, timeOutline, lockClosedOutline } from 'ionicons/icons';
import { ContextoService } from '../services/contexto.service';

interface Comida {
  nombre: string;
  hora: string;
  kcal: number;
  porcentajeMeta: number;
  proteina: number;
  carbohidratos: number;
  grasa: number;
}

@Component({
  selector: 'app-inicio',
  templateUrl: './inicio.page.html',
  styleUrls: ['./inicio.page.scss'],
  imports: [IonHeader, IonToolbar, IonButtons, IonButton, IonTitle, IonContent, IonIcon],
})
export class InicioPage {

  fecha = '20 Ago';
  metaKcal = 2000;
  consumidoKcal = 1250;

  get porcentaje(): number {
    return Math.round((this.consumidoKcal / this.metaKcal) * 100);
  }

  // Datos de ejemplo — se conectarán a la API más adelante
  comidas: Comida[] = [
    { nombre: 'Almuerzo', hora: '02:30 PM', kcal: 693, porcentajeMeta: 35, proteina: 48, carbohidratos: 83, grasa: 25 },
    { nombre: 'Desayuno', hora: '11:30 AM', kcal: 500, porcentajeMeta: 25, proteina: 36, carbohidratos: 57, grasa: 14 },
  ];

  constructor(private router: Router, private contexto: ContextoService) {
    addIcons({ calendarOutline, notificationsOutline, addOutline, createOutline, barChartOutline, personCircleOutline, locationOutline, timeOutline, lockClosedOutline });
  }

  // Decisión de las reglas de contexto (R2 Modo zona, R3 sugerencia por hora)
  get decision() {
    return this.contexto.decision();
  }

  // Cada vez que se entra a Inicio se vuelve a leer la ubicación y la hora
  ionViewWillEnter() {
    this.contexto.refrescar();
  }

  irARecetas() {
    this.router.navigate(['/tabs/recetas']);
  }

  irAPerfil() {
    this.router.navigate(['/tabs/perfil']);
  }

  irAGeolocalizacion() {
    this.router.navigate(['/tabs/geolocalizacion']);
  }

  irAGraficas() {
    this.router.navigate(['/tabs/graficas']);
  }
}