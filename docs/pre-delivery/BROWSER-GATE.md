# Pre-delivery — gate de navegador real

## Vía GitHub Actions (solo rama de desarrollo)

Se propone un job limitado a `pre-delivery-v2` en un ejecutor estándar `ubuntu-24.04` del repositorio público `chollomaton/mitesla`. El repositorio se verificó como público el 25/12/2026. La [documentación de facturación](https://docs.github.com/en/actions/concepts/billing-and-usage) indica que el cómputo en ejecutores estándar de repositorios públicos es gratuito. El job además comprueba que la visibilidad siga siendo pública antes de ejecutarse. Sin ejecutores grandes, artefactos, caché remota, secretos, publicación, Pages ni operaciones Cloudflare/Tesla. Permisos del token de Actions solo contents:read; checkout sin persistir credenciales. Límite 20 minutos, cancelación de ejecuciones anteriores al entrar otro commit.

1. Instalar dependencias bloqueadas con `npm ci --ignore-scripts` y Chromium compatible con Playwright desde el paquete local. La descarga de dependencias es la única fase que requiere red externa, no ejecuta la app.
2. Cada prueba se ejecuta en un espacio de red Linux nuevo, con solo loopback y sin rutas externas. La app solo puede acceder al servidor local sintético. Se verifica el aislamiento antes de ejecutar; si `unshare`/sudo no están disponibles el paso falla sin lanzar pruebas. La ejecución vuelve al usuario no root y limpia variables de CI. Esta barrera complementa el filtro Playwright; no depende de la interceptación de peticiones del Service Worker.
3. Harness específico (móvil 390×844 y escritorio 1440×900, importación/exportación, persistencia, referencia, comparación, offline, no overflow/error inesperado) y regresión completa en Chromium; backup local y contrato simulado. No confundir un job skipped, en cola o fallido con una certificación. Revisar la evidencia de cada paso del commit exacto.
4. No mezclar ni publicar si falla cualquier paso. El job no tiene pasos de deploy ni permisos de escritura al repositorio.

## Pendiente físico

- Safari en el iPhone del propietario: instalar/abrir PWA, recarga y actualización, datos locales de planificación, acceso sin token del coche; usar pruebas sintéticas con un perfil separado si es posible.
- Navegador del Tesla, aparcado: legibilidad, navegación, tamaño de controles, ausencia de acciones de conducción y estado sin vehículo. No activar conexión hasta autorización futura.
- Vehículo: mantener el flujo de `docs/NO-CAR-READINESS.md` como pendiente. No ejecutar OAuth, lectura del coche ni comandos en Pre-delivery. Verificar de forma explícita las unidades y procedencia de lecturas reales cuando se autorice. La ficha de contraste manual no es un diagnóstico.

### Primer intento CI
Run `51759352030`, commit `8d85544395ba306a1edebda5da6e52c0ff059bee`: checkout/setup/npm ci ejecutados; instalación Chromium falló porque `ubuntu-latest` resolvió Ubuntu 26.04, no compatible con Playwright 1.56.0. No se ejecutó ninguna prueba de aplicación. Se fija runner estándar Ubuntu 24.04, manteniendo Playwright y dependencias bloqueadas, y se reintenta en la misma rama.

### Segundo intento CI — navegador real conseguido
Run `51759492349`, commit `6b7483b6eb3e566528522aaef3299a4dd1abb9a9`, job `160011089710`: instalación PASS; navegador específico PASS (móvil 597 ms, escritorio 1099 ms, offline/SW real, perfiles sintéticos); regresión 48/53 PASS, 5 FAIL; backup 19/19 y contrato remoto simulado 12/12 PASS. No se certifica integralmente ese commit. El espacio de red aislado se mantuvo.
- Corrección de producto 2.6.1: banner offline fuera del área de navegación Tesla; banner informativo no intercepta pulsaciones.
- Correcciones de fixtures: tres suites de mapas reciben teselas sintéticas por URL exacta y verifican peticiones; siguen rechazando errores inesperados. La prueba legacy de GitHub simula explícitamente LEGACY y una señal online, y añade el rechazo de PUT en CANONICAL. No se relajan guardas de producto. La prueba de modo coche verifica geometría y navegación offline; se simula la señal de restauración solo si la red física aislada no ofrece esa señal.
- Los resultados del commit anterior no certifican estas correcciones. Requieren nueva ejecución.

### Tercer intento — 2.6.1 certificado
Run [51785772912](https://github.com/chollomaton/mitesla/actions/runs/51785772912), job 160095428953, commit f2c09f64fcdf3364966a7b1515d7eaea7a881faf: **SUCCESS**, todos los pasos. 53/53 scripts PASS, 0 fallos/omisiones; backup 19/19 y contrato simulado 12/12. Chromium: móvil 390×844, apertura hasta planificador 528 ms; escritorio 1440×900, 482 ms. Offline y SW reales PASS; modo coche 1920×1080 emulado, no físico; teselas de mapa y red externa sintéticas. No certifica Safari ni el coche.

### Cuarto intento — 2.7 certificado
Run [51786307849](https://github.com/chollomaton/mitesla/actions/runs/51786307849), job 160097127265, commit 392d3e2a7fd810b0ad157f8bf627b84f95672287: **SUCCESS**. 53/53 regresión, cero fallos; backup 19/19, contrato simulado 12/12. Chromium móvil y escritorio: conflictos multi-tab, cachés ajenas, offline, zero Tesla PASS. Arranque hasta abrir planificación: 509/479 ms; recuperación offline hasta ver resultados: 530/498 ms. 30 muestras calientes por viewport, cambio sintético + DOM/render/layout: p50 2,3/2,0 ms, p95 3,6/2,9 ms. No son LCP/INP, medición física o comparación controlada con baseline. Evidencia seleccionada en evidence/ci-51786307849.json.

### 2.8–2.9.2: revisión visual y diagnóstico
- 2.8, run [51839485365](https://github.com/chollomaton/mitesla/actions/runs/51839485365): PASS, 53/53 regresiones, 10/10 visual, 2/2 browser específico, backup 19/19 y contrato simulado 12/12. Se inspeccionaron capturas JPEG sintéticas y se detectaron tres problemas de acabado: cabecera fija que cubría títulos al desplazar, aviso offline superpuesto y emblema lateral incoherente.
- 2.9, run [51839768987](https://github.com/chollomaton/mitesla/actions/runs/51839768987): PASS, 53/53 regresiones, 10/10 visual, 10/10 descargas de diagnóstico, 2/2 browser específico, backup 19/19 y contrato simulado 12/12. El diagnóstico no recoge credenciales ni datos del plan.
- 2.9.1, run [51840085065](https://github.com/chollomaton/mitesla/actions/runs/51840085065): reparación visual, regresión 53/53 y browser funcional PASS, backup PASS; visual falla en modo Tesla al recargar. Las capturas móvil verifican que el aviso no cubre contenido y que el formulario queda visible bajo la cabecera. No se certifica el candidato.
- 2.9.2, commit 83732c9df6cccf83f5033be1fc72756be5b25ce6: ocultación explícita del acceso a planificación en modo coche; persistencia y restauración probadas. Run [51840627127](https://github.com/chollomaton/mitesla/actions/runs/51840627127). Resultados finales únicamente tras finalizar el job.
- Resultado 2.9.2: SUCCESS, 53/53 regresión, 10/10 visual, 10/10 diagnóstico, 2/2 funcional; backup 19/19, contrato remoto simulado 12/12. Arranque 449/434 ms (móvil/escritorio), recuperación offline 539/550 ms; p95 3,7/4,1 ms para cambio sintético DOM y layout (30 muestras), no INP. Cuatro capturas verificadas SHA-256; revisión Tesla, escritorio y móvil. Evidencia evidence/ci-51840627127.json.

### 2.10: control de recuperación y exportación
- Candidato 9f9733ef9242c5756174687843fa0febe3d2918c, run 51841402667 SUCCESS. 53/53 regresiones, 10/10 visual, 10/10 diagnóstico, 2/2 funcional; backup 19/19, contrato simulado 12/12. Importación idéntica no escribe, cambios exactos, exportación relee almacenamiento. Inicio 539/529 ms (móvil/escritorio), offline 528/547 ms, p95 sintético DOM y layout 4,4/3,3 ms. Cinco JPEG sintéticos reconstruidos con SHA-256 verificado, incluida vista previa móvil. No iPhone ni Tesla físicos.

### 2.11: resumen y rutina
- Candidato 4b17dfb9a5915f80c2f6942df631d55f622ad471, run 51850206161 SUCCESS. 53/53 regresiones, 10/10 visual, 10/10 diagnóstico, 2/2 funcional; backup 19/19, contrato simulado 12/12. Teclado, navegación directa, cálculo de km, confirmación y conservación del presupuesto manual hasta aplicar, importación/exportación y offline reales en Chromium. Inicio móvil/escritorio 539/495 ms, offline 493/486 ms, p95 sintético 3,4/3,0 ms (30 muestras; no INP). Siete capturas de fixtures, SHA-256 verificado; inspección del resumen móvil y escritorio oscuro. 5.000 casos generativos adicionales locales (semilla y propiedades en JSON de evidencia).
