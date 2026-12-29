# Checkpoint pre-delivery — 24/12/2026

> **Estado vigente desde 29/12/2026: congelación 2.14 Studio.** [Consultar punto único de reanudación y gates actuales](FROZEN.md). Este documento conserva el historial previo.

**NO-GO para producción.** Implementación inicial de la matriz reconstruida, no certificación integral.
- Base: 9c5762a0479bbd45a2774b22650fa3af9058edc8.
- Planning: nuevo módulo sin dependencias, sin red, sin credenciales y con almacenamiento propio `mitesla-pre-delivery-v1`; exportación planificada, validación de rango, cero legítimo, ausencia desconocida, persistencia por campo y aviso si falla el almacenamiento. No se toca DATOS ni la fuente canónica.
- Icono: rayo rojo/fondo blanco en 180/192/512 PNG y marca de cabecera. Los tres archivos conservan las dimensiones previas. Instalaciones existentes pueden conservar iconos anteriores por política del sistema.
- Service Worker: corrige borrado indiscriminado de Cache Storage compartida; solo familia Mi Tesla, shell con JS y Leaflet explícitos, versión coordinada, navegación a shell coherente por versión, otras aplicaciones y rutas de negocio excluidas. Notificaciones enfocan la ruta propia.
- Modo coche: se conserva la navegación simplificada existente; formulario de planificación oculto por defecto en ese modo para evitar distracción.
- Sin cambios en datos.json, backend, worker.js, d1, telemetry-bridge, herramientas de backup ni su configuración. Sin acceso a Tesla o D1, sin deploy. 0 servicios nuevos.
- El README histórico no es prueba de arquitectura remota; este cambio no altera el contrato de producción.

## Validación
- Unit/VM del módulo y SW: 17 PASS (evidence/unit.log).
- Benchmark puro Node: 100000 iteraciones; resultado medido en el log. No representa LCP/INP ni tiempo de navegador.
- Regresión: 14 scripts PASS, 39 BLOCKED_ENV, 0 omisiones; todos los 39 fallan al lanzar Chromium antes de assertions de negocio. Exit global 1. No presentar esto como suite verde.
- Backup 19/19 PASS, contrato remoto simulado 12/12 PASS.
- Browser específico (HTTP local, browser real, escritorio/móvil, descarga, recarga offline): preparado; intento exit 1 por ejecutable ausente. El navegador del sistema apunta a binario inexistente; instalador Playwright devolvió HTTP 403. No se han certificado visuales, SW real, Safari/iPhone físico ni navegador Tesla.
- Cuenta, datos, credenciales y recursos de producción no examinados ni escritos en esta fase. Los pins certificados y migraciones despliegue/backup pasan.
- Pruebas pendientes: ejecutar tests/test_pre_delivery_browser.cjs y npm test en Chromium disponible, revisar startup/offline/actualización/contraste, repetir benchmark de navegador con comparación baseline, confirmar pruebas físicas cuando llegue el coche. No activar OAuth ni introducir token real; último paso independiente.

## Riesgos y decisiones
- Los quince rubros del plan son reconstruidos porque no se recuperó su listado literal; no se afirma equivalencia ni cierre integral.
- Supuestos de cálculo exclusivamente manuales: no se fija capacidad de batería, consumo, tarifa, SOC ni potencia reales. No existe predicción de autonomía real ni curva de recarga. Presupuesto anual solo energía doméstica.
- Exportación no constituye backup de negocio ni sincronización entre dispositivos; cambios simultáneos de pestañas no tienen una transacción global.
- Las limitaciones del entorno impiden publicar. Mantener main y producción intactos.

## 25/12/2026 — segundo checkpoint (pre-delivery 2.1)

- Presupuesto anual mixto casa/carga pública, con porcentaje explícito. No supone una tarifa ni un reparto cuando faltan datos; admite 0/100% y precio cero. Las dos referencias anteriores (solo casa y gasolina) siguen disponibles.
- Importación JSON local con formato y tamaño acotados, lista cerrada de campos, vista previa, confirmación y cancelación. No sobrescribe planes ilegibles ni admite archivos de negocio. Rechaza cambios observados entre la selección y la aplicación; no promete transacción global frente a escrituras simultáneas. Fallos de escritura preservan el plan anterior.
- Versiones app/SW coordinadas. Sin cambios en datos.json, backend, D1, telemetría ni backup.
- 27 comprobaciones PASS (incluidas seis del flujo de importación con DOM simulado); 28/28 seguridad, 16 pins y 9 comparaciones migración/backup PASS, test de migraciones D1 PASS. Benchmark Node y salida: evidence/unit-2026-12-25.log. No repetida la suite completa.
- Navegador real: BLOCKED_ENV, ejecutable Chromium ausente; ampliado el harness con prueba de importación y cancelación. evidence/browser-2026-12-25.log. No certificar la experiencia visual/offline real ni publicar todavía.

## 25/12/2026 — tercer checkpoint (pre-delivery 2.2)

- Escenario de viaje con margen de consumo explícito (0–100%), reserva mínima en cada parada, SOC máximo de recarga y potencia media hipotética hacia la batería. Conserva el plan base y no presupone capacidad, consumo ni tarifa reales.
- Calcula energía de viaje, alcance teórico del primer tramo y siguientes, energía adicional, número mínimo ideal de paradas, minutos de carga energética y coste con eficiencia y tarifa pública. Distingue salida inferior a reserva, recarga imposible por límite de SOC, directos y datos incompletos.
- No consulta mapas ni cargadores, no planifica ubicaciones/horarios, no considera curva real ni desvíos, esperas, clima o restricciones del vehículo. No es una garantía de alcance ni plan de navegación.
- 36 comprobaciones PASS; incluye 1.000 escenarios deterministas con balance y minimalidad, caso sintético de 455 km, exactitud de bordes y ausencia de valores. Integridad 16 pins / 9 migraciones y seguridad 28/28 PASS. Benchmark conjunto de cálculo y escenario (100.000 iteraciones): 753,72 ms Node, no navegador. Evidencia: evidence/unit-2026-12-25-v2.2.log.
- Harness de Chromium ampliado. Real browser BLOCKED_ENV por ejecutable ausente (evidence/browser-2026-12-25-v2.2.log). Suite completa no repetida. Sin publicar ni tocar producción, backend, credenciales, D1, datos.json o Tesla.

## 25/12/2026 — cuarto checkpoint (pre-delivery 2.3)

- Ventana doméstica: horas disponibles y de tarifa reducida, energía de red necesaria y alcanzable, SOC resultante, energía pendiente y coste. Asigna primero la franja más económica; no supone que una tarifa desconocida sea gratuita. Potencia constante hipotética; no controla cargador, horarios ni instalación.
- Comparador de cuota pública: kWh facturados mensuales manuales o derivados de presupuesto anual, tarifas introducidas por el usuario, cuota, umbral de empate y diferencia mensual/anual. Sin precios de proveedor, contratación, recomendaciones vinculantes ni costes externos.
- 48 comprobaciones PASS, con 1.000 escenarios deterministas combinados de ventana/cuota adicionales a los 1.000 de ruta. Benchmark conjunto cálculo/ruta/ventana/cuota: 100.000 iteraciones, 2.442,37 ms Node (no navegador). 28/28 seguridad, 16 pins, 9 comparaciones migración/backup y SQL D1 PASS. Sintaxis y diff de rutas protegidas PASS.
- Harness real ampliado para ambos cálculos; BLOCKED_ENV por ejecutable Chromium ausente. Suite completa no repetida. Evidencias unit-2026-12-25-v2.3.log y browser-2026-12-25-v2.3.log.
- Sin publicar: main y producción preservados. Sin cambios en datos.json, backend, worker.js, d1, telemetry-bridge ni backup; sin Tesla real ni servicios nuevos.

## 25/12/2026 — quinto checkpoint (pre-delivery 2.4)

- Presupuesto anual de uso: energía mixta, seguro, impuestos, mantenimiento sin neumáticos, aparcamiento y otros gastos explícitos. Reserva teórica de neumáticos por kilómetros y precio de juego manuales. Separa gastos iniciales de instalación y extras; ofrece coste anual, mensual, por km y primer año. No incluye compra, financiación, depreciación ni gastos no introducidos; no estima desgaste ni prescribe intervalos.
- Campos desconocidos no se convierten en 0. No hay total completo sin todos los gastos recurrentes; primer año exige además los dos gastos iniciales. Sin division por cero; cuota de recarga no aplicada automáticamente (usar tarifa efectiva y cuota en gastos según corresponda).
- Checklist ampliado de 7 a 11 preparativos, añadiendo documentación/garantía, neumáticos, asistencia y verificación profesional de la instalación. Plan anterior sigue legible y exportable; ningún dato del vehículo inferido.
- 56 comprobaciones PASS, incluidas 1.000 combinaciones deterministas nuevas de presupuesto. Benchmark de cálculo/ruta/ventana/cuota/presupuesto: 100.000 iteraciones en 4.130,28 ms Node (medición, no umbral de rendimiento ni prueba de navegador). 28 seguridad, 16 pins, 9 comparaciones migración/backup y SQL D1 PASS; backup 19/19 y contrato remoto simulado 12/12 PASS. Sintaxis y rutas protegidas PASS.
- Regresión completa: 14 scripts PASS, 39 BLOCKED_ENV, 0 omitidos. Exit 1; los 39 muestran ejecutable Chromium ausente. Harness específico ampliado, también BLOCKED_ENV; /usr/bin/chromium apunta a binario inexistente. Evidencias unit/browser/regression-2026-12-25-v2.4.log. No se certifica navegador real, iPhone ni Tesla.
- Main y producción sin publicar; sin cambios en datos.json, backend, worker.js, d1, telemetry-bridge, backup ni credenciales. Cero conexión Tesla o servicios nuevos.

## 25/12/2026 — sexto checkpoint (pre-delivery 2.5)

- Planificador reorganizado en siete secciones desplegables nativas (entrega, autonomía/carga, viajes, costes, mantenimiento, comparación, archivos). Solo entrega abierta inicialmente; cada campo único permanece conectado al mismo modelo. Tabla comparativa compacta con cabeceras semánticas y controles táctiles; apariencia real aún no certificada.
- Referencia local de escenario: captura una copia de los supuestos confirmados sin tocar el plan actual ni checklist; edición del actual no altera referencia. Sustituir/eliminar referencia son acciones explícitas. Compara 11 magnitudes, con diferencias actual menos referencia y ausencia de resultados incompletos; 0 válido.
- Referencia opcional, estrictamente limitada a campos numéricos conocidos; export/import JSON incluye referencia; archivos anteriores sin referencia siguen válidos. Versiones anteriores a 2.5 rechazan un archivo con referencia (sin sobrescribir silenciosamente). Informe TXT de resultados con etiquetas constantes y sin credenciales; export JSON conserva todos los supuestos. No sincroniza por nube ni evalúa ofertas reales.
- Pruebas: 63/63 comprobaciones PASS; siete grupos hermanos e IDs únicos verificados estáticamente; 28/28 seguridad, 16 pins, 9 comparaciones migración/backup y SQL D1 PASS; backup 19/19, contrato remoto simulado 12/12. Benchmark Node, 100.000 iteraciones de cálculo/ruta/ventana/cuota/presupuesto 3.897,42 ms; 10.000 comparaciones de dos escenarios 824,69 ms (no umbrales de rendimiento ni prueba de navegador).
- Regresión completa: 14 scripts PASS, 39 BLOCKED_ENV por Chromium inexistente, 0 omitidos y exit 1. Harness navegador actualizado para abrir grupos, descargar TXT, verificar persistencia de referencia e importación; no ejecutado hasta assertions por falta de binario. Logs unit/browser/regression-2026-12-25-v2.5.log.
- Sin publicación, producción, Tesla, datos.json, credenciales, backend, worker, D1, telemetría o servicios nuevos. Pendiente navegador real y físicos.

## 25/12/2026 — séptimo checkpoint (pre-delivery 2.6)

- Octava sección: batería y contraste energético. Retención de capacidad y variación simétrica del consumo introducidas manualmente; capacidad y autonomía hipotéticas, pérdida teórica, reserva y rango bajo/central/alto. Coste anual energético variable al consumo, independiente de la capacidad a igual consumo. Sin valor por defecto, modelo de envejecimiento, inferencia de salud, química, capacidad oficial ni previsión de avería.
- Ficha local para comprobar aritmética de dos muestras independientes (trayecto: distancia y energía de batería; sesión de carga: energía de red y almacenada). Rechaza denominador cero, cálculo no finito y energía almacenada superior a red; no diagnostica averías, no inserta muestras en historiales ni modifica el presupuesto. Todas las entradas se guardan como planificación local, no telemetría.
- Comparador ampliado de 11 a 15 indicadores; JSON permite campos nuevos y sigue leyendo planes anteriores. TXT incluye resultados del escenario de referencia y actual. Cero representa una hipótesis explícita, no lectura ausente.
- 73/73 comprobaciones PASS, con 1.000 escenarios adicionales de sensibilidad; 28/28 seguridad, 16 pins, 9 comparaciones migración/backup y SQL D1 PASS. Backup 19/19, contrato remoto simulado 12/12. Benchmark Node, 100.000 iteraciones de cálculo/ruta/ventana/cuota/presupuesto/batería/contraste: 6.719,22 ms; 10.000 comparaciones: 1.044,98 ms (no navegador ni umbral de rendimiento). Sintaxis y rutas protegidas PASS.
- Regresión completa local: 14 PASS, 39 BLOCKED_ENV por ejecutable Chromium ausente, 0 omitidos. Harness actualizado, no llega a assertions por el mismo bloqueo. Evidencias unit/browser/regression-2026-12-25-v2.6.log.
- Sin publicación, producción, Tesla, datos.json, credenciales, backend, worker, D1, telemetría, backup o servicios nuevos.

## 25/12/2026 — checkpoint 2.6.1
- Primer navegador Chromium real aislado conseguido en Actions (run 51759492349): harness específico PASS; 48/53 scripts de regresión PASS, 5 FAIL. Backup 19/19 y contrato 12/12 PASS. Detalles y correcciones en BROWSER-GATE.md.
- Corregida superposición del banner offline en modo Tesla; fixtures de teselas y sincronización legacy/canónica ajustadas a la red físicamente aislada. Nueva validación pendiente, no se declara suite verde.
- 73/73 comprobaciones locales PASS; versiones app/SW coordinadas. Sin cambios en backend, datos, credenciales, Tesla o producción.

## 25/12/2026 — checkpoint 2.7
- CI de 2.6.1: **SUCCESS**, 53/53 scripts de regresión, navegador real, backup 19/19, contrato remoto simulado 12/12. Run 51785772912; todas las correcciones anteriores comprobadas en Chromium aislado. No se publica producción.
- Edición multipestaña: los campos numéricos que están en edición conservan el borrador cuando llegan eventos storage. Si el mismo campo cambió desde focus, se rechaza el guardado y se muestra el confirmado, con aviso explícito. Cambios independientes se integran leyendo la última planificación. No constituye una transacción global frente a dos read-modify-write simultáneos o ABA.
- Almacenamiento ilegible: controles numéricos, checklist, importar, exportar y referencia se bloquean; se recuperan al detectar un valor válido. Un input numérico inválido del navegador no se interpreta como borrar. Aviso persistente cerca del comienzo del planificador.
- Service Worker: lista cerrada de assets, sin query strings ni extensiones arbitrarias; incorpora las cinco imágenes locales de Leaflet. Se amplía la prueba real para preservar cachés vecinas, comprobar conflictos entre pestañas y medir 30 ejecuciones de cambio DOM+render+layout (no INP), arranque y recuperación offline.
- **79/79 PASS local**, benchmark Node 100.000 iteraciones 6.955,35 ms, 10.000 comparaciones 1.136,26 ms. Evidencia unit-2026-12-25-v2.7.log. CI de este checkpoint pendiente de ejecución; el PASS de 2.6.1 no se transfiere automáticamente.
- Sin cambios en datos.json, backend, worker.js, d1, telemetry-bridge, backup, credenciales o producción. Sin llamadas Tesla reales.

## Resultado de certificación 2.7
**LOCAL_AND_ISOLATED_BROWSER_CERTIFIED**, no publicación. CI commit 392d3e2a7fd810b0ad157f8bf627b84f95672287, run 51786307849 SUCCESS: 53/53 scripts, 2/2 viewports específicos, backup 19/19 y contrato remoto simulado 12/12. Bridge puro y recuperación 32/32 PASS local. Main remoto verificado sin cambio. No se ha revisado una captura de pantalla físicamente ni se ha probado Safari iOS o navegador Tesla real. Informe consolidado en RELEASE-GATE.md.

## 25/12/2026 — candidato 2.8
- Acceso directo al planificador desde el inicio sin vehículo, con foco de teclado y desplazamiento a su título; oculto en la vista simplificada del coche. Indicador nativo del progreso de los 11 preparativos, sin datos de negocio.
- Harness de revisión visual: 320/390/768/1440/1920 px, claro y oscuro; inputs y controles táctiles, contraste del estado de planificación, foco, overflow por sección, modo coche sin planificador. Tres capturas JPEG sintéticas limitadas y fragmentadas en el log de CI, sin artefactos remotos, almacenamiento real ni credenciales. Pendiente ejecución y revisión visual.
- 80/80 comprobaciones locales PASS; 16 pins, nueve comparaciones de migración/backup y 28/28 seguridad PASS; sintaxis y rutas protegidas sin diferencias. Versionado de app/SW coordinado. Aún no se traslada la certificación 2.7 al candidato.

## 25/12/2026 — candidato 2.9
- Ajustes → Tu pantalla → Comprobar esta pantalla: informe local descargable de capacidades (viewport CSS, modo de presentación, desbordamiento, contexto seguro, señal online, modo instalado, disponibilidad/control SW y estado legible/ausente/inválido del planificador). No escribe ni exporta el contenido de la planificación, no enumera datos de otras apps, no conserva identificadores, URLs ni credenciales. No acredita escritura, conexión Tesla, offline ni autenticidad del dispositivo.
- Guía PHYSICAL-CHECK.md para iPhone y navegador Tesla, sin DevTools ni OAuth. Diagnóstico disponible también en modo coche; ejecutar únicamente cuando esté aparcado.
- 82/82 comprobaciones locales PASS, 16 pins, nueve comparaciones de migración/backup y 28/28 seguridad PASS. Se añade descarga real en las 10 combinaciones a la prueba visual. No se transfieren resultados 2.8 a 2.9.

## 25/12/2026 — candidato 2.9.1, correcciones de revisión visual
- CI de 2.8 SUCCESS, run 51839485365, 53/53 regresión, diez combinaciones visuales PASS, browser específico 2/2, backup 19/19 y contrato simulado 12/12. Se recuperaron los tres JPEG del log, se verificaron sus SHA256 y se inspeccionaron. La revisión manual detectó título parcialmente tapado por la barra sticky, aviso offline encima de resultados y rayo invertido en el logotipo lateral. No se ocultaron estos defectos tras los PASS.
- Corrección: margen de desplazamiento de secciones y encabezado; un único aviso offline en flujo normal, distingue planificación local de operaciones online; logo lateral idéntico al de la cabecera. Pruebas geométricas explícitas y nueva captura de inicio móvil. No se modifica la lógica de sincronización, backend o vehículo.
- 83/83 comprobaciones locales PASS. 2.9 y 2.9.1 se acreditan de forma independiente.

## 25/12/2026 — checkpoint 2.9.2
- 2.9.1: regresión 53/53, browser funcional 2/2, backup 19/19 y contrato simulado 12/12 PASS (run 51840085065). Visual 8/10 antes de detenerse: la primera recarga Tesla no ocultó el acceso al planificador. No se certifica 2.9.1.
- 2.9.2 oculta explícitamente ese acceso en modo coche (atributo hidden y CSS) y comprueba la presentación persistida antes/después de recargar, además de volver a modo automático.
- 83/83 comprobaciones locales PASS, sintaxis y diff PASS, archivos protegidos sin cambios. Certificación del candidato en navegador pendiente.
- Certificación 2.9.2: **SUCCESS**, 53/53 regresiones, 10/10 visual, 10/10 diagnóstico, 2/2 browser específico, backup 19/19 y contrato simulado 12/12. Run 51840627127. Cuatro JPEG sintéticos reconstruidos y hashes verificados; revisión visual de modo Tesla claro, escritorio oscuro y móvil claro (inicio y formulario de la revisión anterior equivalente). El candidato exacto queda certificado en el ámbito Chromium aislado. No se publica a producción.

## 25/12/2026 — checkpoint 2.10, custodia de planificación
- La recuperación JSON compara el escenario guardado frente al archivo campo a campo, incluidos referencia y preparativos. Muestra valores anteriores/nuevos con cero diferenciado de ausencia; no escribe un plan idéntico. Se cancela la vista previa si cambia el plan mientras se lee el archivo, por edición local o por evento de otra pestaña; la comprobación inmediata antes de aplicar sigue vigente.
- Exportación JSON y TXT releen la planificación confirmada desde almacenamiento antes de descargar; no incluyen borradores no guardados. Si es ilegible, bloquean exportación y escrituras. No se toca ninguna clave vecina. La lectura y escritura siguen sin transacción global multi-tab.
- 90/90 comprobaciones locales, 28/28 seguridad, 16 pins y 9 comparaciones migración/backup PASS. Pruebas nuevas en navegador y tamaños visuales; certificación CI pendiente. Sin publicación ni cambios de backend, datos, credenciales o vehículo.
- Certificación 2.10: run 51841402667 SUCCESS, 53/53 regresión, 10/10 visual, 10/10 diagnóstico, 2/2 funcional, backup 19/19, contrato simulado 12/12. Evidencia ci-51841402667.json; inspeccionada captura móvil de importación. Sin publicación.

## 25/12/2026 — checkpoint 2.11, rutina y resumen
- Cuatro entradas nuevas sin valores inventados: km por semana habitual, semanas/año, distancia completa de cada viaje adicional y número anual. Calcula kilometraje anual y mensual, energía de una semana habitual y tiempo/coste hipotético de recargarla en casa. No confunde viaje adicional con trayectos habituales, ni usa estas cifras sin confirmación.
- Aplicar el total actualiza exclusivamente annualKm del presupuesto, previa comprobación de los cuatro valores y del presupuesto confirmado. No modifica referencia, histórico, credenciales ni datos del coche. Los planes previos siguen legibles; un cliente 2.10 o anterior no comprende los campos nuevos y debe rechazar ese plan, no sobrescribirlo.
- Resumen navegable de preparativos, autonomía, paradas y presupuesto anual; teclado, ausencia de datos y cero explícitos. Sin copiar UI propietaria ni meter formularios en modo Tesla.
- 97 comprobaciones locales (incluido rechazo por conflicto, límite de 100.000 km/año y conservación de copia ante fallo); seguridad 28/28, pins 16 y comparaciones migración 9. Validación gráfica pendiente del candidato exacto.
- Certificación 2.11: run 51850206161 SUCCESS, 53/53 regresión, 10/10 visual, 10/10 diagnóstico, 2/2 funcional, backup 19/19, contrato simulado 12/12. 5.000 escenarios adicionales de rutina PASS. Siete capturas hashes correctos; inspección visual de los dos resúmenes guardados. Sin publicación ni mutaciones Cloudflare/Tesla.

## 26/12/2026 — candidato 2.12: coste de uso comparable
- Nuevo desglose anual de kWh de red, casa y carga pública, y coste separado de cada origen. La energía se conserva y un precio desconocido no se sustituye por cero.
- Comparativa Model Y / Ford Puma a los mismos kilómetros: energía/gasolina, seguro, impuestos, mantenimiento, aparcamiento, otros gastos y reserva teórica de neumáticos; total, media mensual y coste por km. Diferencia = Puma menos Tesla. Sin precio de compra, financiación, depreciación ni gastos iniciales. Todas las hipótesis son del usuario; nada se infiere de la compra ni del coche.
- Siete campos nuevos, incluida reserva de neumáticos del Puma; sección independiente y exportación TXT de valores confirmados, incluso si hay partidas incompletas. Sigue el mismo almacenamiento local, allowlist y reglas de importación; los clientes anteriores rechazan campos desconocidos. No cambia la referencia guardada automáticamente.
- 105 comprobaciones locales PASS, incluidas 1.000 combinaciones deterministas nuevas, cero, ausencia, límites, precisión, conservación del plan y exportación fresca. 28/28 seguridad, 16 pins, nueve comparaciones de migración/backup PASS. Benchmark local Node: 10.000 comparativas de uso en 310,94 ms (no navegador). Sintaxis y rutas protegidas PASS.
- Candidato pendiente de certificación Chromium reproducible y revisión visual. No publicar. Sin cambios en datos.json, backend, worker.js, d1, telemetry-bridge, backup, credenciales ni producción.
- Certificación 2.12: run 51922978115 SUCCESS. 53/53 regresión, 10/10 visual, 10/10 diagnóstico, 2/2 funcional (offline y multipestaña), backup 19/19 y contrato simulado 12/12. 9 capturas verificadas por SHA-256; revisión visual de la tabla nueva en móvil claro y escritorio oscuro. Main sigue en 9c5762a. No publicación.
