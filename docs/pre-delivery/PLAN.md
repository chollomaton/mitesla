# Mi Tesla 2.0 — Pre-delivery
Base auditada: 9c5762a0479bbd45a2774b22650fa3af9058edc8 (main remoto y copia local, 24/12/2026). Rama pre-delivery-v2.
La recuperación del historial no devolvió el listado literal de las quince áreas; esta matriz es una reconstrucción conservadora a partir del historial, no una cita del plan anterior.
Restricciones: ningún token Tesla, OAuth, consulta al vehículo, comando, coste recurrente, D1 real, backend o datos.json. Publicación solo con validación integral.

| Área | Alcance |
|---|---|
| 1 Identidad | Rayo rojo, fondo blanco, iconos PWA coherentes. |
| 2 Perfil | Configuración de compra (Model Y Premium AWD, Crossflow 19, gris oscuro, interior gris zen); solo planificación. |
| 3 Entrega | Checklist local y progreso. |
| 4 Autonomía | Estimar autonomía a partir de capacidad y consumo introducidos, no valores del coche. |
| 5 Carga doméstica | Energía de batería vs red, pérdidas, tiempo y coste. |
| 6 Carga pública | Comparación de escenarios por tarifa. |
| 7 Viajes | Estimar energía y SOC final, reserva, necesidad de recarga; sin navegación real. |
| 8 Economía | Coste anual/kilómetro y comparación gasolina. |
| 9 Batería | Estimaciones transparentes, desconocido no equivale a cero. |
| 10 Mantenimiento | Checklist entrega (sin prescribir intervalos no verificados). |
| 11 Seguridad | Ninguna llamada del módulo, separación estricta del canon, validar entradas. |
| 12 Multidispositivo | Vistas adaptativas, almacenamiento local explícito y exportación de planificación; no sincronización automática. |
| 13 PWA/offline | App shell autocontenido, caché propia sin tocar otras apps, versionado coherente. |
| 14 Diagnóstico | Etiquetas estimado/planificado, errores de almacenamiento explícitos y sin secreto. |
| 15 Validación | Regresión, pruebas de navegador y benchmark reproducible; conexión física pendiente. |

Aprendizajes recuperados: Discoteca (cache acotada, pruebas de layout y móvil, DOM seguro), MCI PRO (ACK/single-flight, fuente canónica, no inventar datos, pruebas reproducibles), Mi Energía (planificado separado de real, kW/kWh y costes transparentes). No copiar código sin comprobar compatibilidad.
