# ZUNO AI VIDEO

Proyecto personal para animar una fotografía y generar un clip MP4 real a partir de una descripción.

## Cómo funciona

- Sitio estático publicado en GitHub Pages.
- Modelo Wan 2.2 alojado en un Hugging Face Space público.
- Cloudflare Worker gratuito como puente entre el sitio y Hugging Face (evita problemas CORS).
- No se necesita una API key de Hugging Face en el navegador.

## Importante: límites del modo gratuito

La GPU del Space es compartida. Puede haber cola, arranque en frío, interrupciones o límites de uso; el servicio público puede cambiar o dejar de estar disponible. La configuración actual limita la duración a 4,5 segundos. No hay garantía de disponibilidad ni de generación ilimitada. El alojamiento del sitio y el Worker tienen planes gratuitos, sujetos a sus límites. El modelo anima la foto de referencia, pero no garantiza conservar cada rasgo facial perfectamente ni obedecer cualquier escena compleja. El repositorio y GitHub Pages son públicos: cualquiera que tenga la URL puede abrir la web; esta primera versión no tiene inicio de sesión.

La imagen seleccionada se envía al Space público de Hugging Face para procesar el video. No subas fotografías de otras personas sin su permiso.

## Publicar la web

El workflow `.github/workflows/pages.yml` publica automáticamente la raíz del repositorio en GitHub Pages cada vez que se actualiza `main` e intenta habilitar Pages desde Actions. Si GitHub rechaza la primera activación, entrá una vez en Settings → Pages y seleccioná GitHub Actions como fuente.

URL esperada: https://manu2030suarez-hub.github.io/ZunoAIVideo/

## Activar la generación real (una sola vez)

1. Entrá en Cloudflare → Workers & Pages → Create application → Create Worker.
2. Poné como nombre `zuno-ai-video` y crealo.
3. Abrí Edit code y reemplazá el contenido por el archivo `worker/index.js` de este repositorio. Guardá y desplegá.
4. En Settings → Variables and Secrets → Variables, agregá:
   - `ALLOWED_ORIGINS` = `https://manu2030suarez-hub.github.io`
   - `HF_SPACE_BASE` = `https://cbensimon-wan2-2-fp8da-aoti-preview2.hf.space`
   - `HF_FN_NAME` = `generate_video`
5. Copiá la URL `workers.dev` que Cloudflare asignó al Worker.
6. Abrí `config.js` en GitHub y reemplazá la cadena vacía por esa URL, por ejemplo: `window.ZUNO_WORKER_URL = "https://zuno-ai-video.tu-cuenta.workers.dev";`
7. Guardá el cambio. GitHub Pages volverá a publicar la web automáticamente.
8. Comprobá que la dirección del Worker terminada en `/health` devuelva `{"ok":true,...}`.

## Controles

El Worker acepta únicamente imágenes JPG, PNG o WEBP de hasta 8 MB, limita la descripción a 1200 caracteres y valida el origen del sitio para CORS. No almacena imágenes ni videos en una base de datos.

## Créditos

La integración de proxy está adaptada del proyecto [NiftyVid](https://github.com/IgorCSIS/nifty-vid), distribuido bajo licencia MIT. La generación usa el Space público [Wan 2.2 Fast Preview](https://huggingface.co/spaces/cbensimon/wan2-2-fp8da-aoti-preview2).
