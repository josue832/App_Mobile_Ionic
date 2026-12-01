import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ContextoService } from '../services/contexto.service';

// Regla R1 aplicada a la navegación: sin internet no se abre el detalle de una receta;
// se regresa a la lista de Recetas, que muestra el mensaje de bloqueo.
export const recetasGuard: CanActivateFn = () => {
  const contexto = inject(ContextoService);
  const router = inject(Router);

  if (contexto.decision().recetas.permitido) {
    return true;
  }
  return router.createUrlTree(['/tabs/recetas']);
};
