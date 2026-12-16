const WORKER_URL=(window.ZUNO_WORKER_URL||"").replace(/\/$/,"");
const HF_SPACE_BASE="https://cbensimon-wan2-2-fp8da-aoti-preview2.hf.space";
const input=document.getElementById("photoInput");
const zone=document.getElementById("dropZone");
const preview=document.getElementById("photoPreview");
const empty=document.getElementById("uploadEmpty");
const remove=document.getElementById("removePhoto");
const promptBox=document.getElementById("prompt");
const count=document.getElementById("charCount");
const toast=document.getElementById("toast");
const status=document.getElementById("generationStatus");
const generate=document.getElementById("generateBtn");
const emptyResult=document.getElementById("emptyResult");
const videoResult=document.getElementById("videoResult");
const resultVideo=document.getElementById("resultVideo");
const downloadVideo=document.getElementById("downloadVideo");
const resultState=document.getElementById("resultState");
const progressWrap=document.getElementById("progressWrap");
const progressLabel=document.getElementById("progressLabel");
const progressPercent=document.getElementById("progressPercent");
const progressTrack=document.getElementById("progressTrack");
const progressFill=document.getElementById("progressFill");
const progressHint=document.getElementById("progressHint");
let photoUrl="";
let toastTimer;
let busy=false;
function notify(message){toast.textContent=message;toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),4000)}
function setStatus(message,tone="info"){status.textContent=message;status.dataset.tone=tone}
function setProgress(value,label,hint,indeterminate=false){
 progressWrap.hidden=false;
 if(label)progressLabel.textContent=label;
 if(hint)progressHint.textContent=hint;
 if(indeterminate){progressPercent.textContent="…";progressTrack.removeAttribute("aria-valuenow");progressFill.classList.add("indeterminate");}
 else{const n=Math.max(0,Math.min(100,Math.round(value)));progressPercent.textContent=n+"%";progressTrack.setAttribute("aria-valuenow",String(n));progressFill.classList.remove("indeterminate");progressFill.style.width=n+"%";}
}
function findProgress(value){
 if(!value||typeof value!=="object")return null;
 for(const key of ["progress","percentage","percent"]){const n=Number(value[key]);if(Number.isFinite(n)&&n>=0&&n<=100)return n<=1?n*100:n;}
 for(const child of Object.values(value)){if(child&&typeof child==="object"){const found=findProgress(child);if(found!==null)return found;}}
 return null;
}
function loadPhoto(file){
 if(!file)return;
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)){notify("Elegí una imagen JPG, PNG o WEBP.");return}
 if(file.size>8*1024*1024){notify("La imagen supera el límite de 8 MB.");return}
 if(photoUrl)URL.revokeObjectURL(photoUrl);
 photoUrl=URL.createObjectURL(file);preview.src=photoUrl;preview.hidden=false;empty.hidden=true;remove.hidden=false;
}
input.addEventListener("change",()=>loadPhoto(input.files[0]));
remove.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl="";input.value="";preview.removeAttribute("src");preview.hidden=true;empty.hidden=false;remove.hidden=true});
["dragenter","dragover"].forEach(type=>zone.addEventListener(type,e=>{e.preventDefault();zone.classList.add("drag")}));
["dragleave","drop"].forEach(type=>zone.addEventListener(type,e=>{e.preventDefault();zone.classList.remove("drag")}));
zone.addEventListener("drop",e=>loadPhoto(e.dataTransfer.files[0]));
promptBox.addEventListener("input",()=>count.textContent=promptBox.value.length);
document.querySelectorAll("[data-prompt]").forEach(button=>button.addEventListener("click",()=>{promptBox.value=button.dataset.prompt;count.textContent=promptBox.value.length;promptBox.focus()}));
function extractVideoUrl(value){
 if(typeof value==="string")return value.startsWith("http")?value:HF_SPACE_BASE+"/gradio_api/file="+value;
 if(value&&typeof value==="object"){
  if(typeof value.url==="string")return value.url;
  if(typeof value.path==="string")return HF_SPACE_BASE+"/gradio_api/file="+value.path;
 }
 return "";
}
function parseEvent(raw){
 let name="message";const lines=[];
 for(const line of raw.split("\n")){if(line.startsWith("event:"))name=line.slice(6).trim();else if(line.startsWith("data:"))lines.push(line.slice(5).trim())}
 return lines.length?{name,data:lines.join("\n")}:null;
}
async function consumeStream(stream){
 const reader=stream.getReader();const decoder=new TextDecoder();let buffer="";
 while(true){
  const {value,done}=await reader.read();if(done)break;
  buffer+=decoder.decode(value,{stream:true});
  const chunks=buffer.split(/\r?\n\r?\n/);buffer=chunks.pop()||"";
  for(const chunk of chunks){
   const event=parseEvent(chunk);if(!event)continue;
   if(event.name==="progress"||event.name==="generating"||event.name==="status"){
    let payload;try{payload=JSON.parse(event.data)}catch{payload=null}
    const pct=findProgress(payload);
    if(pct!==null)setProgress(pct,"Generando video…","Porcentaje informado directamente por el motor Wan 2.2.");
    else if(event.name==="generating")setProgress(0,"La IA está generando…","El motor está trabajando; todavía no informó un porcentaje.",true);
    else if(event.name==="status")setProgress(0,"Procesando…",typeof payload==="string"?payload:"El motor está procesando tu solicitud.",true);
   }
   if(event.name==="error"){
    let message=event.data;try{const parsed=JSON.parse(event.data);if(typeof parsed==="string")message=parsed}catch{}
    throw new Error(message||"El motor informó un error.");
   }
   if(event.name==="complete"){
    let result;try{result=JSON.parse(event.data)}catch{throw new Error("El motor devolvió un resultado ilegible.")}
    const url=extractVideoUrl(Array.isArray(result)?result[0]:result);
    if(!url)throw new Error("La generación terminó, pero no llegó el archivo de video.");
    setProgress(100,"¡Video listo!","Generación completada.");
    return url;
   }
  }
 }
 throw new Error("La conexión terminó antes de recibir el video. Probá otra vez con una escena más sencilla.");
}
function setBusy(value){busy=value;generate.disabled=value;generate.innerHTML=value?"<span>◌</span> Generando video…":"<span>✧</span> Generar mi video <b>→</b>"}
async function generateVideo(){
 if(busy)return;
 if(musicEnabled.checked){notify("El selector de música ya permite elegir y escuchar el fragmento. La sincronización de labios todavía está en integración; por ahora desactivá «Cantar con música» para generar un video normal.");setStatus("La generación con música todavía no está conectada al motor de sincronización labial.","error");return;}
 if(!input.files.length){notify("Primero subí una fotografía.");return}
 if(!promptBox.value.trim()){notify("Describí qué querés que suceda en el video.");return}
 if(!WORKER_URL){notify("Falta configurar la dirección del motor. Revisá config.js y los pasos de instalación.");setStatus("El sitio está listo, pero todavía hay que publicar el Worker gratuito de Cloudflare y pegar su URL en config.js.","error");return}
 setBusy(true);setStatus("Preparando tu imagen y enviándola al modelo Wan 2.2…");setProgress(3,"Preparando…","Validando la foto y enviando la solicitud.");
 emptyResult.hidden=true;videoResult.hidden=true;resultState.textContent="Generando…";
 let loadingIndex=0;
 const messages=["Subiendo tu fotografía…","Esperando un espacio libre en la GPU…","La IA está animando la escena…","Procesando los fotogramas…","Preparando el MP4…"];
 const timer=setInterval(()=>{loadingIndex=Math.min(loadingIndex+1,messages.length-1);setStatus(messages[loadingIndex])},10000);
 try{
  const form=new FormData();form.append("image",input.files[0]);
  const userAction=promptBox.value.trim();
  const identityGuidance="Use the uploaded photo as the exact identity reference and exact first frame. It is the same real person throughout the entire clip. Preserve the person's recognizable face, facial proportions, eyes, nose, mouth, jawline, skin tone, age, hairstyle and hair color. Do not beautify, reinterpret, replace or redesign the face. Keep clothing and background unchanged unless the user's instruction explicitly asks to change them. Perform only the main action requested by the user, clearly and naturally. Use one continuous shot. Keep the camera fixed unless camera movement is explicitly requested. Natural subtle motion; realistic anatomy; stable facial details in every frame.";
  const finalPrompt=userAction+". "+identityGuidance;
  form.append("params",JSON.stringify({prompt:finalPrompt,duration_seconds:Number(document.getElementById("duration").value)}));
  const response=await fetch(WORKER_URL+"/generate",{method:"POST",body:form});
  if(!response.ok||!response.body){let message="Error HTTP "+response.status;try{const data=await response.json();if(data.error)message=data.error}catch{}throw new Error(message)}
  setProgress(12,"Solicitud recibida…","Conectado con el motor. Esperando la cola y los eventos de generación.",true);
  const videoUrl=await consumeStream(response.body);
  resultVideo.src=videoUrl;downloadVideo.href=WORKER_URL+"/download?url="+encodeURIComponent(videoUrl);downloadVideo.removeAttribute("target");downloadVideo.removeAttribute("rel");videoResult.hidden=false;emptyResult.hidden=true;resultState.textContent="Video listo";setStatus("¡Tu video está generado! Podés reproducirlo y descargarlo.","success");
  resultVideo.load();
 }catch(error){
  emptyResult.hidden=false;videoResult.hidden=true;resultState.textContent="No se pudo generar";
  setStatus((error instanceof Error?error.message:String(error))+" Si el espacio está ocupado, esperá un momento y reintentá.","error");progressWrap.hidden=false;setProgress(0,"Generación interrumpida","No se completó el video. Corregí el problema y volvé a intentarlo.",true);
 }finally{clearInterval(timer);setBusy(false)}
}
generate.addEventListener("click",generateVideo);

const musicEnabled=document.getElementById("musicEnabled"),musicEditor=document.getElementById("musicEditor"),audioInput=document.getElementById("audioInput"),audioPlayer=document.getElementById("audioPlayer"),audioStart=document.getElementById("audioStart"),audioControls=document.getElementById("audioControls"),audioWaveform=document.getElementById("audioWaveform"),audioFileName=document.getElementById("audioFileName"),trimRangeLabel=document.getElementById("trimRangeLabel"),audioEndLabel=document.getElementById("audioEndLabel"),audioDurationLabel=document.getElementById("audioDurationLabel"),previewAudio=document.getElementById("previewAudio");
let audioObjectUrl="",audioLength=0,previewStopper=null,audioContext=null;
function fmtTime(seconds){const s=Math.max(0,Math.floor(seconds||0));return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")}
function clipDuration(){return Number(document.getElementById("duration").value)||4}
function updateTrim(){const length=clipDuration(),start=Number(audioStart.value)||0;trimRangeLabel.textContent=fmtTime(start)+" – "+fmtTime(start+length);audioEndLabel.textContent=fmtTime(audioLength);audioStart.max=String(Math.max(0,audioLength-length));if(!audioPlayer.paused)playSelectedSegment()}
function drawWaveform(buffer){const canvas=audioWaveform,ctx=canvas.getContext("2d"),data=buffer.getChannelData(0);ctx.clearRect(0,0,canvas.width,canvas.height);const bars=180,step=Math.max(1,Math.floor(data.length/bars)),mid=canvas.height/2;for(let i=0;i<bars;i++){let peak=0;for(let j=0;j<step&&i*step+j<data.length;j++)peak=Math.max(peak,Math.abs(data[i*step+j]));const height=Math.max(3,peak*canvas.height*.88);ctx.fillStyle="#9d7aff";ctx.globalAlpha=.48+peak*.52;ctx.fillRect(i*(canvas.width/bars)+1,mid-height/2,Math.max(1,canvas.width/bars-2),height)}ctx.globalAlpha=1}
musicEnabled.addEventListener("change",()=>{musicEditor.hidden=!musicEnabled.checked;if(musicEnabled.checked&&!audioInput.files.length)audioInput.click()});
audioInput.addEventListener("change",async()=>{const file=audioInput.files[0];if(!file)return;if(file.size>20*1024*1024){notify("La canción supera el límite de 20 MB.");audioInput.value="";return}if(!file.type.startsWith("audio/")&&!/\.(mp3|wav|m4a|ogg)$/i.test(file.name)){notify("Elegí un archivo MP3, WAV, M4A u OGG.");audioInput.value="";return}if(audioObjectUrl)URL.revokeObjectURL(audioObjectUrl);audioObjectUrl=URL.createObjectURL(file);audioPlayer.src=audioObjectUrl;audioFileName.textContent=file.name;try{await new Promise((resolve,reject)=>{audioPlayer.onloadedmetadata=resolve;audioPlayer.onerror=reject});audioLength=audioPlayer.duration;if(!Number.isFinite(audioLength)||audioLength<clipDuration())throw new Error("La canción es más corta que el video elegido.");audioStart.min="0";audioStart.max=String(Math.max(0,audioLength-clipDuration()));audioStart.value="0";audioDurationLabel.textContent="Duración de la canción: "+fmtTime(audioLength);audioControls.hidden=false;updateTrim();if(!audioContext)audioContext=new(window.AudioContext||window.webkitAudioContext)();const decoded=await audioContext.decodeAudioData(await file.arrayBuffer());drawWaveform(decoded)}catch(error){notify(error.message||"No se pudo leer este archivo de audio.");audioControls.hidden=true}});
audioStart.addEventListener("input",updateTrim);
document.getElementById("duration").addEventListener("change",()=>{if(audioLength&&audioLength<clipDuration()){notify("La canción es más corta que la duración elegida. Elegí otra canción o un video más corto.");return}if(audioLength)updateTrim()});
function playSelectedSegment(){if(!audioLength)return;clearInterval(previewStopper);const start=Number(audioStart.value)||0;audioPlayer.currentTime=start;audioPlayer.play().then(()=>{previewAudio.textContent="Ⅱ Reproduciendo fragmento";previewStopper=setInterval(()=>{if(audioPlayer.currentTime>=start+clipDuration()){audioPlayer.pause();clearInterval(previewStopper);previewAudio.textContent="▶ Escuchar fragmento"}},80)}).catch(()=>notify("El navegador no pudo reproducir el audio."))}
previewAudio.addEventListener("click",()=>{if(!audioPlayer.paused){audioPlayer.pause();clearInterval(previewStopper);previewAudio.textContent="▶ Escuchar fragmento"}else playSelectedSegment()});
audioPlayer.addEventListener("ended",()=>{clearInterval(previewStopper);previewAudio.textContent="▶ Escuchar fragmento"});
