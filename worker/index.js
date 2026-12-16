// ZUNO AI VIDEO — free image-to-video proxy
// Uses the public Wan 2.2 Hugging Face Space. GPU is shared and availability is not guaranteed.
// Adapted from the MIT-licensed NiftyVid project: https://github.com/IgorCSIS/nifty-vid
const DEFAULT_NEGATIVE_PROMPT = "色调艳丽, 过曝, 静态, 细节模糊不清, 字幕, 风格, 作品, 画作, 画面, 静止, 整体发灰, 最差质量, 低质量, JPEG压缩残留, 丑陋的, 残缺的, 多余的手指, 画得不好的手部, 画得不好的脸部, 畸形的, 毁容的, 形态畸形的肢体, 手指融合, 静止不动的画面, 杂乱的背景, 三条腿, 背景人很多, 倒着走, different person, different identity, face swap, altered face, changed facial features, different eyes, different nose, different mouth, different jawline, changed skin tone, changed age, changed hairstyle, face distortion, deformed face, asymmetrical face, melted face, duplicate face, blurry face, flickering face, inconsistent facial identity, unwanted camera movement, unwanted scene change";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return cors(new Response(null, {status:204}), origin, env);
    if (request.method === "GET" && url.pathname === "/health") {
      return cors(json({ok:true, provider:"Hugging Face Space / Wan 2.2"}), origin, env);
    }
    if (request.method === "GET" && (url.pathname === "/download" || url.pathname === "/download-animate")) {
      try {
        const target = new URL(url.searchParams.get("url") || "");
        const allowedBases = [env.HF_SPACE_BASE || "https://cbensimon-wan2-2-fp8da-aoti-preview2.hf.space", "https://alexnasa-wan2-2-animate-zerogpu.hf.space"].map(value => new URL(value));
        if (!allowedBases.some(base => target.origin === base.origin) || !target.pathname.startsWith("/gradio_api/file=")) {
          return cors(json({error:"URL de descarga no permitida."},400),origin,env);
        }
        const upstream = await fetch(target.toString());
        if (!upstream.ok || !upstream.body) return cors(json({error:"No se pudo recuperar el MP4 ("+upstream.status+")."},502),origin,env);
        const headers = new Headers();
        headers.set("Content-Type",upstream.headers.get("Content-Type") || "video/mp4");
        headers.set("Content-Disposition",'attachment; filename="zuno-ai-video.mp4"');
        headers.set("Cache-Control","private, no-store");
        return cors(new Response(upstream.body,{status:200,headers}),origin,env);
      } catch {
        return cors(json({error:"Enlace de descarga inválido."},400),origin,env);
      }
    }

    if (request.method === "POST" && url.pathname === "/animate") {
      try {
        const form = await request.formData();
        const image = form.get("image");
        const video = form.get("video");
        const duration = Math.min(20, Math.max(2, Math.round(Number(form.get("duration_seconds")) || 4)));
        if (!(image instanceof File) || !(video instanceof File)) return cors(json({error:"Faltan la foto o el vídeo de referencia."},400),origin,env);
        if (!["image/jpeg","image/png","image/webp"].includes(image.type)) return cors(json({error:"La foto debe ser JPG, PNG o WEBP."},400),origin,env);
        if (image.size > 8*1024*1024) return cors(json({error:"La foto debe pesar 8 MB o menos."},413),origin,env);
        if (video.size > 50*1024*1024) return cors(json({error:"El vídeo debe pesar 50 MB o menos."},413),origin,env);
        if (!["video/mp4","video/quicktime","video/webm"].includes(video.type)) return cors(json({error:"El vídeo debe ser MP4, MOV o WEBM."},400),origin,env);
        const base = "https://alexnasa-wan2-2-animate-zerogpu.hf.space";
        const upload = new FormData();
        upload.append("files",video,video.name || "zuno-motion.mp4");
        upload.append("files",image,image.name || "zuno-reference.png");
        const up = await fetch(base+"/gradio_api/upload",{method:"POST",body:upload});
        if(!up.ok) throw new Error("No se pudieron subir las referencias a Wan Animate ("+up.status+").");
        const paths = await up.json();
        if(!Array.isArray(paths) || paths.length < 2) throw new Error("Wan Animate no recibió correctamente los dos archivos.");
        const makeFileData = (path,file) => ({path,url:base+"/gradio_api/file="+path,orig_name:file.name || "zuno-upload",size:file.size,mime_type:file.type,meta:{_type:"gradio.FileData"}});
        const data = [makeFileData(paths[0],video),duration,makeFileData(paths[1],image),"Pose Retarget","Medium Res",null];
        const job = await fetch(base+"/gradio_api/call/animate_scene",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({data})});
        if(!job.ok) {
          const detail = await job.text();
          throw new Error("No se pudo iniciar Wan Animate ("+job.status+"). "+detail.slice(0,260));
        }
        const jobBody = await job.json();
        if(!jobBody.event_id) throw new Error("Wan Animate no devolvió el identificador de la tarea.");
        const stream = await fetch(base+"/gradio_api/call/animate_scene/"+jobBody.event_id,{headers:{Accept:"text/event-stream"}});
        if(!stream.ok || !stream.body) throw new Error("No se pudo recibir la animación ("+stream.status+").");
        return cors(new Response(stream.body,{status:200,headers:{"Content-Type":"text/event-stream; charset=utf-8","Cache-Control":"no-cache, no-transform","X-Accel-Buffering":"no"}}),origin,env);
      } catch(error) {
        return cors(json({error:error instanceof Error?error.message:"Error inesperado al animar."},500),origin,env);
      }
    }
    if (request.method !== "POST" || url.pathname !== "/generate") {
      return cors(json({error:"Ruta no encontrada"} ,404), origin, env);
    }
    try {
      const form = await request.formData();
      const image = form.get("image");
      const raw = form.get("params");
      if (!(image instanceof File)) return cors(json({error:"Falta la fotografía."},400),origin,env);
      if (!["image/jpeg","image/png","image/webp"].includes(image.type)) return cors(json({error:"Usá JPG, PNG o WEBP."},400),origin,env);
      if (image.size > 8*1024*1024) return cors(json({error:"La foto debe pesar 8 MB o menos."},413),origin,env);
      let params = {};
      try { const parsed = JSON.parse(typeof raw === "string" ? raw : "{}"); if(parsed && typeof parsed==="object") params=parsed; } catch {}
      const prompt = typeof params.prompt === "string" ? params.prompt.trim().slice(0,1200) : "";
      if (!prompt) return cors(json({error:"Escribí una descripción para el video."},400),origin,env);
      const base = env.HF_SPACE_BASE || "https://cbensimon-wan2-2-fp8da-aoti-preview2.hf.space";
      const fn = env.HF_FN_NAME || "generate_video";
      const upload = new FormData();
      upload.append("files",image,image.name || "zuno-photo.png");
      const up = await fetch(base+"/gradio_api/upload",{method:"POST",body:upload});
      if(!up.ok) throw new Error("No se pudo subir la foto al motor de IA ("+up.status+"). Probá de nuevo en unos minutos.");
      const paths = await up.json();
      if(!Array.isArray(paths)||!paths[0]) throw new Error("El motor devolvió una respuesta de subida inesperada.");
      const path=paths[0];
      const fileData={path,url:base+"/gradio_api/file="+path,orig_name:image.name||"zuno-photo.png",size:null,mime_type:image.type,meta:{_type:"gradio.FileData"}};
      const data=[fileData,null,prompt,6,DEFAULT_NEGATIVE_PROMPT,Math.min(4.5,Math.max(0.5,Number(params.duration_seconds)||4)),1,1,42,true,6,"UniPCMultistep",3.0,16,false,true];
      const job=await fetch(base+"/gradio_api/call/"+fn,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({data})});
      if(!job.ok) throw new Error("No se pudo iniciar la generación ("+job.status+"). El servicio puede estar ocupado.");
      const jobBody=await job.json();
      if(!jobBody.event_id) throw new Error("El motor no devolvió un identificador de generación.");
      const stream=await fetch(base+"/gradio_api/call/"+fn+"/"+jobBody.event_id,{headers:{Accept:"text/event-stream"}});
      if(!stream.ok||!stream.body) throw new Error("No se pudo abrir el resultado del motor ("+stream.status+").");
      return cors(new Response(stream.body,{status:200,headers:{"Content-Type":"text/event-stream; charset=utf-8","Cache-Control":"no-cache, no-transform","X-Accel-Buffering":"no"}}),origin,env);
    } catch(error) {
      return cors(json({error:error instanceof Error?error.message:"Error inesperado al generar."},500),origin,env);
    }
  }
};
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json"}})}
function cors(response,origin,env){
  const allowed=(env.ALLOWED_ORIGINS||"https://manu2030suarez-hub.github.io").split(",").map(x=>x.trim());
  const headers=new Headers(response.headers);
  if(origin && allowed.includes(origin)){headers.set("Access-Control-Allow-Origin",origin);headers.set("Vary","Origin");}
  headers.set("Access-Control-Allow-Methods","GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers","Content-Type");
  headers.set("Access-Control-Max-Age","86400");
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
