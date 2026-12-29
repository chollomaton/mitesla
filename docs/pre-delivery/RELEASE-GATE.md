# Mi Tesla 2.0 Pre-Delivery — informe de cierre técnico

> **Estado vigente desde 29/12/2026: congelación 2.14 Studio.** [Consultar punto único de reanudación y gates actuales](FROZEN.md). Este documento conserva el historial previo.
Fecha: 25/12/2026. Rama independiente: pre-delivery-v2.
Base de producción registrada en Git: 9c5762a0479bbd45a2774b22650fa3af9058edc8.
Candidato evaluado: 2.7 — 392d3e2a7fd810b0ad157f8bf627b84f95672287.
Estado de publicación: NO-GO hasta completar y revisar los gates. No se toca producción.

## Matriz de alcance
El listado literal original de las 15 áreas no estaba disponible. Se reconstruyó en PLAN.md; no equivale a demostrar que cada mejora originalmente descrita está implementada.

| Área | Implementación | Evidencia y límite |
|---|---|---|
| Identidad | PNG 180/192/512, rayo rojo y fondo blanco; marca en app | Dimensiones y color comprobados localmente; sistema instalado puede retener icono viejo. |
| Perfil | Configuración de compra del Model Y Premium AWD, 19 pulgadas, gris oscuro, interior gris zen | Solo referencia de planificación; no se infieren VIN, capacidad, consumo ni versión de software. |
| Entrega | 11 preparativos, progreso, persistencia, recuperación | Sin datos de vehículo; checklist no sustituye inspección real. |
| Autonomía | Capacidad y consumo manuales, sensibilidad, reserva | Estimaciones matemáticas, no autonomía oficial ni garantía. |
| Carga doméstica | Energía red/batería, tiempo, ventana y dos franjas | No configura hardware ni programa carga. |
| Carga pública | Tarifas, cuota, umbral y comparación | Sin precios en vivo, ubicación ni contrato. |
| Viajes | Energía, SOC, paradas mínimas ideales, margen y reserva | No navegación ni ubicaciones, curva de carga o tiempo de carretera. |
| Economía | Coste anual mixto, gasolina, gastos fijos, neumáticos, primer año | No compra, depreciación, financiación ni gastos desconocidos inventados. |
| Batería | Capacidad retenida hipotética; contraste independiente de viaje/carga | No diagnóstico de salud ni dato real. |
| Mantenimiento | Preparativos y documentación de entrega | Intervalos reales pendientes de unidad entregada. |
| Seguridad | Planificación aislada, allowlist JSON, bloqueo de datos ilegibles, conflictos detectables | No transacción global multi-tab, no protección contra scripts maliciosos de mismo origen. |
| Multidispositivo | Desktop/móvil, comparación y archivos locales | No sincronización automática, iPhone físico pendiente. |
| PWA/offline | Shell y assets conocidos, caché propia, versión coordinada; otras apps excluidas | Chromium real; Safari instalado/Tesla físico pendientes. |
| Diagnóstico | Etiquetas estimadas, estado de guardado y errores explícitos; red aislada en CI | Telemetría real no activada. |
| Validación | Pruebas unitarias/VM, regresión, Chromium real, seguridad, backup, benchmarks | Resultados por SHA exacto. No confundir viewport Tesla con navegador físico. |

## Protección
- Main remoto comprobado en el SHA de base; comparación Git de datos.json, backend, worker.js, d1, telemetry-bridge y tools/backup sin diferencias.
- No se ha usado token de vehículo, OAuth Tesla, comandos, servicios de pago nuevos, lectura/escritura D1 ni credenciales de producción.
- Los tests corren en loopback, con perfiles efímeros y datos/teselas sintéticos. No se atribuye a los mocks una validación de los proveedores.
- Seguridad certificada: 28/28 local; 16 pins, nueve comparaciones de migración/backup y SQL D1 PASS. Bridge puro y 32/32 recuperación PASS.

## Validación reproducible
- `npm run test:pre-delivery`: 79 comprobaciones, 1.000 escenarios deterministas por familias de cálculo; benchmarks Node 100.000 iteraciones y 10.000 comparaciones.
- `npm run test:pre-delivery:browser`: servidor local, Chromium real, dos viewports; recuperación offline, dos pestañas, import/export, cachés ajenas y benchmark DOM.
- `npm test`: scripts de regresión; no omitir fallos ambientales.
- `npm run test:backup` y `npm run test:backup:remote-contract`: sin D1 remota.
- `cd telemetry-bridge && npm test`: lógica y persistencia sintéticas, sin MQTT/hardware.
- CI anterior (2.6.1), run 51785772912: 53/53 regresiones, navegador específico 2/2, backup 19/19, contrato remoto simulado 12/12. Candidato 2.7 exige su propia evidencia.

## Gates para publicación
1. Resultados exactos del candidato 2.7 y revisión de diffs.
2. Inspección visual real de escritorio, móvil y Tesla emulado; verificar icono instalado cuando esté disponible.
3. Respetar separación de producción y planificación. No publicar si hay fallos, ni tocar backend/D1. Si se autoriza una futura publicación de solo frontend, comprobar nuevamente main, Pages y triggers externos; no hacer despliegue de Worker.
4. Safari iPhone físico y navegador Tesla aparcado: instalar/actualizar, persistencia entre aperturas, modo offline, legibilidad y navegación. No conectar Tesla.
5. Conexión del vehículo cuando exista y sea expresamente autorizada: último gate independiente. Primero solo lectura, contrastar unidades y procedencia, no enviar comandos. Mantener separación entre estimaciones y datos confirmados.

## Resultado definitivo de esta pasada
**LOCAL_AND_ISOLATED_BROWSER_CERTIFIED** para el candidato exacto 392d3e2a7fd810b0ad157f8bf627b84f95672287. Run 51786307849 SUCCESS: regresión 53/53 (cero fallos), navegador específico 2/2, backup 19/19, contrato 12/12. Evidencia: evidence/ci-51786307849.json. Apertura planificador móvil 509 ms / escritorio 479 ms; recuperación offline 530/498 ms. p95 de cambio sintético DOM y layout (30 muestras) 3,6/2,9 ms; no INP. Estos resultados no constituyen una revisión visual humana de capturas ni certificación física. Main remoto sigue en 9c5762a. Las diferencias de este checkpoint final respecto al candidato son exclusivamente documentación y evidencias.

## Candidato actualizado 2.9.2 — 25/12/2026
**LOCAL_AND_ISOLATED_BROWSER_CERTIFIED**, commit 83732c9df6cccf83f5033be1fc72756be5b25ce6, tree a01b3e89ead7f9e4898e1fdb6ea16d6a3c5ab588. Run 51840627127 SUCCESS. 83 comprobaciones locales, 53/53 scripts de regresión, 10/10 casos de visualización (cinco tamaños, claro/oscuro), 10/10 diagnósticos, 2/2 funcionales con SW y offline real, 28/28 seguridad, 16 pins, nueve comparaciones de migración, backup 19/19 y contrato simulado 12/12. Rayo rojo sobre blanco, botón planificador oculto en modo coche y restauración de modo automático, cabeceras/aviso offline sin superposición en los casos probados. Cuatro capturas sintéticas con hashes registrados. Evidencia: evidence/ci-51840627127.json. No se ha certificado físicamente Safari iOS, PWA instalada ni navegador Tesla. No se ha publicado ni conectado al coche. La matriz de quince áreas fue reconstruida, no recuperada literalmente.

## Candidato actualizado 2.10 — 25/12/2026
**LOCAL_AND_ISOLATED_BROWSER_CERTIFIED**, commit 9f9733ef9242c5756174687843fa0febe3d2918c, tree a7441dbd5828173f56a9af07224286e48ecf7cc8. Run 51841402667 SUCCESS, 90 comprobaciones locales, 53/53 scripts, 10/10 visual, 10/10 diagnóstico, 2/2 navegador, backup 19/19, contrato simulado 12/12. Previsualización exacta de sustitución, cancelación de importación stale y exportación confirmada certificadas. Persistencia sigue local; no garantiza una transacción global multi-tab. Main remoto comprobado en 9c5762a. No publicado.

## Candidato actualizado 2.11 — 25/12/2026
**LOCAL_AND_ISOLATED_BROWSER_CERTIFIED**, commit 4b17dfb9a5915f80c2f6942df631d55f622ad471, tree 9e0718a74cd389ce2bf909eae60ef336838dc70f. Run 51850206161 SUCCESS, 97 comprobaciones locales, 5.000 escenarios generativos de rutina, 53/53 scripts, 10/10 visual, 10/10 diagnóstico, 2/2 navegador, 28 seguridad, backup 19/19, contrato simulado 12/12. Candidata activa únicamente en rama independiente. Resumen y rutina no consultan el coche ni convierten hipótesis en datos reales. Dos capturas sintéticas revisadas y guardadas en evidence/v2.11. El informe y las capturas no modifican el runtime certificado. Pendientes físicos y gate de publicación se mantienen.

## Candidato actualizado 2.12 — 26/12/2026
**LOCAL_AND_ISOLATED_BROWSER_CERTIFIED**, commit 205928fd37a74ecf600b4263b32ced9f32341ef0, tree 3443c7a78a5e9263b0e1ffd3d115f16c2b14a9be. Run 51922978115 SUCCESS, 105 comprobaciones locales, 53/53 regresión, 10/10 visual, 10/10 diagnóstico, 2/2 navegador, 28 seguridad, backup 19/19, contrato simulado 12/12 y recuperación bridge 32/32 local. En navegador: apertura 513 ms móvil / 441 ms escritorio; p95 de cambio DOM+render+layout 5,1 / 4,2 ms en 30 muestras, no INP. Comparativa Tesla/Puma con 10 filas, 1.000 escenarios generativos adicionales y exportación fresca. Sin datos reales ni costes supuestos de compra. Evidencia: evidence/ci-51922978115.json. Main remoto preservado.

**Cierre pre-delivery previo a pruebas físicas:** matriz de 15 áreas implementada en su alcance reconstruido; no es una equivalencia contractual con el listado original ausente. Estimación de preparación sin vehículo: 97%, orientativa, no métrica de cobertura ni aprobación de producción. Pendientes: Safari/iPhone físico (instalación, renovación de SW, icono, persistencia y offline), navegador Tesla aparcado y, tras autorización independiente, OAuth y lectura real. Ninguna llamada Tesla, D1 o Cloudflare de producción. No habilitar funciones reales ni promover main sin cumplir los gates.
