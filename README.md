# Pollos Hermanos

Libreta familiar por voz en español. Vite, JavaScript y Supabase. Sin API de IA de pago.

## Primer uso

Abrir en el navegador del teléfono, esperar a que cargue y añadir a inicio. Usar un único navegador o la app instalada. El reconocimiento depende del navegador, los permisos de micrófono y, en algunos casos, de internet y del servicio de dictado del proveedor. La app no almacena audios. La interfaz y el registro manual funcionan sin conexión después de cargar el caché.

En un libro nuevo, tocar **Empezar** y después **Responder** en cada pregunta. La app pregunta por pollos vivos, pago total de pollitos, alimento que queda (sacos o kilos), pago de alimento y otros gastos acumulados. «No sé» y «no me acuerdo» dejan el dato pendiente. Tocar un dato del resumen para corregirlo y confirmar una sola vez. El borrador queda en ese dispositivo. Se requiere conexión para guardar el inicio en la cuenta. El alimento guardado es una referencia inicial, sin descuento diario automático. No volver a registrar las compras incluidas.

Si se elige **Más tarde**, se puede volver con **Empezar con voz** mientras el libro esté vacío. Una vez que haya movimientos, continuar con las anotaciones habituales.

- Para arrancar sin costos previos, decir «tengo treinta pollos». Para una compra nueva, «compré treinta pollitos por veinte mil». No anotar dos veces el mismo grupo.
- Decir una operación de hoy a la vez, revisar cantidades y total, guardar o cancelar. Para usar la voz en la confirmación, tocar Responder por voz y decir «sí» o «no».
- Probar «vendí tres pollos de quince kilos por treinta mil», «se murieron dos», «gasté ocho mil en alimento», «cuántos pollos tengo» o «deshaz lo último».
- Bolívares (VES) sin conversión. Solo contado. El saldo refleja entradas menos pagos anotados, sin margen ni estimación de ganancias. Un solo grupo de aves. Las ventas descuentan aves. La compra de alimento por ave divide el gasto acumulado por el conteo inicial más compras, sin medir el consumo.
- Tocar una anotación para anularla y volver a cargarla. Las anulaciones conservan el historial.

## Datos

Al abrir por primera vez, crear cuenta por correo, confirmar y entrar con internet. La sesión persiste en el navegador o PWA. Instalar primero y entrar desde el icono. La app mantiene una copia por usuario para trabajar sin conexión con una sesión vigente. Usar dispositivos de confianza. Cerrar sesión no borra el almacenamiento local. Descargar el JSON periódicamente en Ajustes. No hay restauración desde la interfaz.

Cada usuario de Supabase tiene un libro separado. Para consultar el mismo libro en dos dispositivos, usar la misma cuenta en ambos. Ambos pueden modificarlo. Un único operador debe anotar para evitar conflictos de inventario al trabajar sin conexión. Si hay notas de la versión sin sesión, comprobar la cuenta y usar «Copiar notas anteriores a esta cuenta» en ese dispositivo. No se copian automáticamente.

El estado bajo el título muestra si hay conexión y si se guardaron los movimientos en Supabase. Las notas pendientes se envían al reconectar, volver al primer plano o cada 15 segundos con la app visible. Esperar a que diga «Sincronizado» antes de cerrar sesión.

## Desarrollo

Node 22.12+ y npm. Ejecutar `npm ci`, `npm run dev`, `npm test` y `npm run build`. Las pruebas de navegador escriben movimientos ficticios en Supabase. Usar exclusivamente cuentas temporales confirmadas con dominio example.invalid. Ejecutar `npx vite preview --port 4187` y configurar QA_EMAIL y QA_PASS para la primera cuenta y QA_SECOND y QA_OTHER_PASS para la segunda (vacía). Ejecutar `node tests/mobile.js http://127.0.0.1:4187` para voz simulada y `node tests/sync.js` para dos perfiles y cambio de cuenta. Si se repite la segunda prueba, indicar el conteo anterior en QA_SECOND_COUNT.

El SQL de supabase/migrations ya se aplicó en el panel del proyecto original. No repetirlo allí. Para un proyecto nuevo aplicar el SQL, ajustar la URL y la clave publicable en storage.js y el dominio permitido en vercel.json. Configurar la URL del sitio de Auth. Nunca incluir claves privadas. Las políticas limitan lectura e inserción al usuario autenticado propietario. El libro añade movimientos con UUID, incluidos los de anulación.


## Voz en el teléfono

En iPhone, iPad y navegadores sin dictado integrado, elegir «Preparar voz» o «Seguir sin descargar» al abrir por primera vez, antes de iniciar sesión. En las aperturas posteriores se carga la opción guardada sin interrumpir las preguntas. También se puede cambiar desde Mi cuenta. La elección se guarda en ese navegador. La barra mide el nivel del audio, sin enviar las grabaciones al servidor. El micrófono se detiene después de una pausa o al tocar Terminé. El modelo se descarga al activar esta opción y puede descargarse otra vez si el sistema elimina la caché.

Usa [Vosk Browser](https://github.com/ccoreilly/vosk-browser) 0.0.8 y [vosk-model-small-es-0.42](https://alphacephei.com/vosk/models) de AC Technologies LLC bajo [Apache 2.0](public/LICENSE-vosk.txt). Se reempaquetó el directorio original como model/ en public/es-042.tar.gz sin cambiar los pesos. SHA-256 del ZIP original 09b239888f633ef2f0b4e09736e3d9936acfd810bc65d53fad45261762c6511f. El empaquetado de Vite separa el worker de Vosk para limitar a ese archivo los permisos necesarios para ejecutar WebAssembly.

Para probar sin cuenta real, ejecutar `node tests/voz.js` y `node tests/voz-local.js` con la vista previa en el puerto 4187. La segunda prueba requiere pistas WAV en /tmp con unos 750 ms de silencio inicial y 4 s al final. Usar ph42 («tengo cuarenta y dos pollos»), ph5000 («pagué cinco mil bolívares»), phstock («me quedan dos sacos»), phfood («ocho mil bolívares») y phunknown («no me acuerdo»). Para WebKit, definir WEBKIT=1.
