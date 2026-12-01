import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../environments/environment';

@Injectable({ providedIn: 'root' })
export class GotifyService {
  private http = inject(HttpClient);

  enviar(titulo: string, mensaje: string, prioridad = 5) {
    return this.http.post(
      `${environment.gotifyUrl}/message?token=${environment.gotifyToken}`,
      { title: titulo, message: mensaje, priority: prioridad }
    );
  }
}