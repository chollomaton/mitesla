# Comprobación física sin conectar el Tesla

Solo después de tener una versión candidata accesible con los assets verificados. No se debe usar esta guía para activar OAuth, insertar una clave ni consultar el vehículo.

## iPhone (Safari)
1. Abrir la versión candidata en Safari. Ajustes → Tu pantalla → Automática.
2. Verificar que se ve la bienvenida sin vehículo, que se abre el planificador y que el rayo del icono es rojo con fondo blanco.
3. En una instalación de pruebas con datos ficticios, marcar un preparativo y comprobar que el progreso aumenta. Recargar, cerrar y abrir: debe mantenerse. No cambiar una planificación que el propietario quiera conservar.
4. Si la PWA está instalada, comprobar apertura desde pantalla de inicio y que la versión corresponde a la candidata. iOS puede conservar un icono anterior; no desinstalar una PWA con datos sin una copia verificada y autorización.
5. Con la app ya abierta e instalada, desconectar la red temporalmente y comprobar que se recupera la pantalla guardada sin errores ni datos nuevos. Restaurar red al acabar.
6. Comprobar Ajustes → Tu pantalla, botones y contraste; repetir en oscuro y con tamaño de texto ampliado.
7. Con planificación sintética, abrir los cuatro accesos del resumen y verificar que el teclado/foco llega al apartado. En Costes, probar una semana de 200 km durante 48 semanas y 12 viajes adicionales de 900 km completos: 20.400 km/año. El presupuesto anterior debe seguir intacto hasta pulsar el botón de aplicación. Exportar y restaurar el archivo de prueba; comprobar que no se modifica ningún historial.

## Navegador Tesla (siempre aparcado)
1. Abrir la URL de la versión candidata; no vincular vehículo ni iniciar OAuth.
2. Ajustes → Tu pantalla → Navegador Tesla. Comprobar navegación inferior, controles grandes, aviso sin vehículo y ausencia del formulario de planificación en la pantalla simplificada.
3. Abrir viajes, cargas y ajustes, volver a inicio. No iniciar ninguna operación sobre el vehículo.
4. Comprobar que se conserva la presentación al recargar y se puede regresar a Automática.
5. Si el navegador no soporta PWA u offline, registrar la limitación; no asumir que es un error de la app.

## Resultado
En Ajustes → Tu pantalla → Comprobar esta pantalla, pulsa Comprobar ahora y Descargar resultado. El JSON contiene exclusivamente indicadores técnicos locales. No demuestra por sí solo instalación, escritura, funcionamiento offline, ni conexión con el Tesla.

Registrar pantalla/dispositivo, versión exacta probada, cada caso PASS/FAIL/NO DISPONIBLE, y cualquier limitación. No adjuntar credenciales, número de bastidor, matrícula, ubicaciones ni capturas con información personal. El resultado acredita únicamente ese navegador y ese entorno; no certifica OAuth ni lectura del Tesla.

## Comparativa de uso 2.12 (fixture sintética)
En la versión candidata aislada, usar los supuestos de 15.000 km/año, 15 kWh/100 km, 90% eficiencia, 25% carga pública, 0,20 €/kWh casa y 0,40 €/kWh pública. Confirmar 2.500 kWh de red, 1.875 en casa y 625 públicos, 625 € de electricidad total. Para el Puma, 6 l/100 km y 1,60 €/l → 1.440 € de gasolina. Cargar gastos sintéticos como en test_pre_delivery_browser.cjs; la comparación debe producir 1.835 € frente a 2.675 €, diferencia 840 € al año. Borrar un importe sin guardar cero debe volver incompleto el presupuesto correspondiente. Exportar TXT y comprobar unidades y valores. No utilizar estos números como estimación de la unidad entregada ni sobrescribir una planificación real.
