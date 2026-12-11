"use client";

import { useEffect } from "react";
import { useOverlayScrollbars } from "overlayscrollbars-react";

/**
 * Inicializa OverlayScrollbars en document.body para lograr scrollbars flotantes (0px de ancho).
 * Resultado:
 * - En pantallas cortas NO aparece ninguna barra vacía.
 * - Al cambiar entre rutas cortas y largas NO existe salto horizontal de layout.
 * - Respeta scroll nativo, rueda del mouse, touch y navegación por teclado.
 */
export function SmoothScrollProvider() {
  const [initialize] = useOverlayScrollbars({
    defer: true,
    options: {
      scrollbars: {
        theme: "os-theme-unaj",
        autoHide: "scroll",
        autoHideDelay: 650,
        clickScroll: true,
      },
      overflow: {
        x: "hidden",
      },
    },
  });

  useEffect(() => {
    initialize(document.body);
  }, [initialize]);

  return null;
}
