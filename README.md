# Pollos Hermanos

Libreta familiar por voz en español. Vite, JavaScript y Supabase. Sin API de IA de pago.

## Primer uso

Abrir en el navegador del teléfono, esperar a que cargue y añadir a inicio. Usar un único navegador o la app instalada. El reconocimiento depende del navegador, los permisos de micrófono y, en algunos casos, de internet y del servicio de dictado del proveedor. La app no almacena audios. La interfaz y el registro manual funcionan sin conexión después de cargar el caché.

- Para arrancar sin costos previos, decir «tengo treinta pollos». Para una compra nueva, «compré treinta pollitos por veinte mil». No anotar dos veces el mismo grupo.
- Decir una operación de hoy a la vez, revisar cantidades y total, guardar o cancelar. Para usar la voz en la confirmación, tocar Responder por voz y decir «sí» o «no».
- Probar «vendí tres pollos de quince kilos por treinta mil», «se murieron dos», «gasté ocho mil en alimento», «cuántos pollos tengo» o «deshaz lo último».
- Bolívares (VES) sin conversión. Solo contado. El saldo refleja entradas menos pagos anotados, sin margen ni estimación de ganancias. Un solo grupo de aves. Las ventas descuentan aves. La compra de alimento por ave divide el gasto acumulado por el conteo inicial más compras, sin medir el consumo.
- Tocar una anotación para anularla y volver a cargarla. Las anulaciones conservan el historial.

## Datos

Sin sesión, las notas están únicamente en el almacenamiento local del navegador. No borrar los datos. Descargar el JSON periódicamente en Ajustes. No hay restauración desde la interfaz.

Para sincronizar, crear cuenta por correo, confirmar y entrar en Ajustes. Si ya se anotaron movimientos sin sesión, usar «Copiar notas locales a mi cuenta» en ese mismo dispositivo una vez. El libro sin sesión permanece separado. Para consultar desde otro dispositivo, entrar en la misma cuenta privada. Usar dispositivos de confianza. Un único operador debe anotar para evitar conflictos de inventario al trabajar sin conexión. Las notas locales pendientes se envían al reconectar, volver al primer plano o cada 15 segundos con la app visible. Verificar que diga «Cuentas sincronizadas» antes de salir.

## Desarrollo

Node 22.12+ y npm. Ejecutar `npm ci`, `npm run dev`, `npm test` y `npm run build`. Para la prueba móvil con Chrome local, ejecutar `npx vite preview --port 4186` y en otra terminal `node tests/mobile.js`. La voz se simula en esa prueba.

El SQL de supabase/migrations ya se aplicó en el panel del proyecto original. No repetirlo allí. Para un proyecto nuevo aplicar el SQL, ajustar la URL y la clave publicable en storage.js y el dominio permitido en vercel.json. Configurar la URL del sitio de Auth. Nunca incluir claves privadas. Las políticas limitan lectura e inserción al usuario autenticado propietario. El libro añade movimientos con UUID, incluidos los de anulación.

