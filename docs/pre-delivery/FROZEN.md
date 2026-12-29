# MI TESLA 2.14 STUDIO — congelada hasta la entrega
Fecha de cierre: 29/12/2026.
Estado: **FROZEN_WAITING_FOR_VEHICLE**. Preparación pre-entrega estimada: 97 %, valoración orientativa y no métrica de cobertura ni autorización de producción.

## Punto único de reanudación
- Repositorio `chollomaton/mitesla`, rama **`pre-delivery-studio`**. Identidad exacta del runtime certificado: `721581b32cae03f405116af9e4f134a3435b01a8`; árbol `ba4b15f94e8e7e4d70a24df7f7016c659f13d8a0`.
- Checkpoint previo de documentación: `1abc4d8f49f251e41c2cbbe3ff679fb087300bb7`; árbol `b77043f0e6801dc7c957537a15667aec3d3fe05b`. La revisión de congelación solo añade documentación y herramienta de custodia, sin alterar los bytes del runtime.
- Main remoto comprobado en `9c5762a0479bbd45a2774b22650fa3af9058edc8`. No promover main, no activar triggers de despliegue, no desplegar Worker ni modificar D1, datos, credenciales u OAuth.
- Modelo de referencia: Model Y Premium Dual Motor AWD, gris oscuro, Crossflow 19, interior gris zen. Se esperan las especificaciones físicas de la unidad y no se inventan capacidad útil, VIN, fecha ni estadísticas.
- Mantener esta rama intacta. Reabrir solo por entrega del coche, defecto reproducible relevante o instrucción explícita de Carlos. No hay trabajo programado ni automatización de reanudación.

## Qué queda cerrado
La matriz reconstruida de 15 áreas de [PLAN.md](PLAN.md) está cubierta dentro de su alcance pre-entrega; no se recuperó la lista literal original. El planificador local, comparativa con el Puma, autonomía, carga, coste, viajes, batería, checklist, exportación, restauración de planificación, PWA offline, diagnóstico, vistas web/iPhone/Tesla y rayo rojo/fondo blanco están implementados. El acabado 2.14 se documenta en [V2.14-STUDIO.md](V2.14-STUDIO.md), con capturas reales de Chromium de [web](evidence/v2.14/desktop-start.jpg), [móvil](evidence/v2.14/mobile-start.jpg) y [Tesla emulado](evidence/v2.14/tesla-light.jpg).

### Evidencia vigente
- [CI exacta 52590967086](https://github.com/chollomaton/mitesla/actions/runs/52590967086): todas las fases SUCCESS; 53/53 regresión, 2/2 funcionales con Chromium real, 10/10 combinaciones visuales, 10/10 diagnósticos. El desbordamiento de Viajes a 320 px de la primera pasada quedó corregido.
- [Certificación 2.14](evidence/v2.14/certification.json): 12 capturas verificadas por SHA-256, benchmarks sintéticos, cero llamadas Tesla.
- Reejecución del cierre: 107/107 planificación local, 28/28 seguridad, 16 pins, 9 migraciones comparadas byte a byte, backup 19/19, contrato remoto simulado 12/12, suite bridge y recuperación 32/32. No se repite CI gráfica porque el runtime sigue byte-idéntico y el run exacto se acreditó de nuevo; seguirán siendo necesarias las pruebas físicas.
- [Inventario congelado](FROZEN-MANIFEST.json): hashes y tamaños de los archivos declarados, excluyendo el propio manifiesto. Para comprobar un checkout o copia descargada, ejecutar desde su raíz `python3 tools/pre-delivery/verify-frozen.py`. No instala dependencias, no escribe, no abre red. Una discrepancia es STOP; no sustituir hashes automáticamente. El verificador no acredita archivos adicionales no declarados, origen, credenciales ni estado de producción; el manifiesto se ancla mediante el commit Git de congelación.

## Cuando llegue el coche: secuencia de cierre con STOP explícito
| Fase | Acción | Aceptación y límite |
|---|---|---|
| 0 Custodia | Recuperar esta rama y comprobar inventario, SHA y estado actual de main/Pages/Cloudflare en solo lectura autorizada. | No usar el antiguo baseline como evidencia fresca. No tocar datos, D1 ni secretos. Cualquier drift se analiza antes de avanzar. |
| 1 Entorno | Preparar versión exacta accesible desde ambos dispositivos mediante un origen HTTPS de pruebas separado, aislado de producción y sin credenciales reales. | Solo previa autorización; reproducir hashes, cero destinos Tesla/producción desde las pruebas. No se crea ahora un sitio de staging. |
| 2 iPhone | Completar [PHYSICAL-CHECK.md](PHYSICAL-CHECK.md), Safari y PWA instalada, persistencia, icono, offline y recuperación. | PASS de los casos aplicables; informar limitaciones. No eliminar la app instalada si puede contener datos. |
| 3 Tesla | Navegador del coche aparcado, controles grandes, navegación, modo, recarga, legibilidad; descargar diagnóstico técnico. | PASS físico; no usar la app conduciendo. Una emulación no sustituye esta fase. |
| 4 Conexión real | Solo cuando se autorice por separado, validar configuración y permisos de solo lectura y vinculación. Token/secret por flujo seguro, nunca en chat, Git, logs ni almacenamiento persistente del navegador. | Sesión propia válida, OAuth real con scopes mínimos y revisión de coste/cuotas antes de activar; si falla, STOP. No comandos del vehículo. |
| 5 Datos reales | Confirmar vehículo elegido; comparar ubicación, batería, odómetro, autonomía y timestamps con referencia física. Observar viajes/cargas y recuperación; distinguir desconocido y cero. | Sin lecturas inventadas, sin replay demo ni pérdida de registros; pruebas físicas reales y backend autorizado. |
| 6 Release | Reejecutar gates exactos, revisar regresión, seguridad, backup, diffs, despliegue y rollback; solicitar autorización de publicación. | Publicar solo con todas las validaciones aprobadas y comprobar hashes servidos, smoke y conservación de datos. No activar comandos ni nuevas funciones sin autorización. |

**Deuda no cerrable sin hardware/credenciales:** Safari/iPhone real, PWA instalada, navegador físico Tesla, autenticación y datos reales, precisión de detección de viajes/cargas, verificación previa a publicación. Limitaciones conocidas: estimaciones no oficiales, persistencia de planificación local sin sincronización automática, no transacción global multi-tab, cuota/precio y política API por verificar cuando proceda. No hay token del coche disponible ni se necesita para esta congelación.

**Publicación:** NO-GO hasta superar los gates de puesta en marcha. Producción y staging no se han consultado ni modificado en contenido; solo se acreditaron refs y CI del repositorio. Sin Tesla, comandos, servicios de pago, OAuth ni cambios de credenciales.
