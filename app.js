const input=document.getElementById('photoInput');
const zone=document.getElementById('dropZone');
const preview=document.getElementById('photoPreview');
const empty=document.getElementById('uploadEmpty');
const remove=document.getElementById('removePhoto');
const promptBox=document.getElementById('prompt');
const count=document.getElementById('charCount');
const toast=document.getElementById('toast');
let photoUrl='';
let toastTimer;
function notify(message){toast.textContent=message;toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),3600)}
function loadPhoto(file){if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)){notify('Elegí una imagen JPG, PNG o WEBP.');return}if(file.size>12*1024*1024){notify('La imagen supera el límite de 12 MB.');return}if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl=URL.createObjectURL(file);preview.src=photoUrl;preview.hidden=false;empty.hidden=true;remove.hidden=false}
input.addEventListener('change',()=>loadPhoto(input.files[0]));
remove.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl='';input.value='';preview.removeAttribute('src');preview.hidden=true;empty.hidden=false;remove.hidden=true});
['dragenter','dragover'].forEach(type=>zone.addEventListener(type,e=>{e.preventDefault();zone.classList.add('drag')}));
['dragleave','drop'].forEach(type=>zone.addEventListener(type,e=>{e.preventDefault();zone.classList.remove('drag')}));
zone.addEventListener('drop',e=>loadPhoto(e.dataTransfer.files[0]));
promptBox.addEventListener('input',()=>count.textContent=promptBox.value.length);
document.querySelectorAll('[data-prompt]').forEach(button=>button.addEventListener('click',()=>{promptBox.value=button.dataset.prompt;count.textContent=promptBox.value.length;promptBox.focus()}));
document.getElementById('generateBtn').addEventListener('click',()=>{if(!input.files.length){notify('Primero subí una fotografía.');return}if(!promptBox.value.trim()){notify('Describí qué querés que suceda en el video.');return}notify('La interfaz está lista, pero falta conectar un motor real de generación de video. No se creó ningún video todavía.')});
