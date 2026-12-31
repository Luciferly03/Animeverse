(() => {
  const LIMIT=2*1024*1024;
  async function validate(file){
    if(!file||!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Choose a JPG, PNG, or WebP image.");
    if(file.size>LIMIT)throw new Error("Avatar must be 2 MB or smaller.");
    const b=new Uint8Array(await file.slice(0,12).arrayBuffer());
    const jpeg=b[0]===255&&b[1]===216&&b[2]===255;
    const png=[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v);
    const webp=String.fromCharCode(...b.slice(0,4))==="RIFF"&&String.fromCharCode(...b.slice(8,12))==="WEBP";
    if(!((file.type==="image/jpeg"&&jpeg)||(file.type==="image/png"&&png)||(file.type==="image/webp"&&webp)))throw new Error("The file contents do not match its image type.");
  }
  const toBlob=(canvas,type,quality)=>new Promise(resolve=>canvas.toBlob(resolve,type,quality));
  function open(file){return new Promise(async(resolve,reject)=>{
    try{
      await validate(file);const bitmap=await createImageBitmap(file),overlay=document.createElement("div");
      overlay.className="av-avatar-crop-overlay";
      overlay.innerHTML='<section class="av-avatar-crop" role="dialog" aria-modal="true" aria-labelledby="av-crop-title"><header><div><span>PROFILE PHOTO</span><h2 id="av-crop-title">Make it yours.</h2><p>Drag to reposition · zoom to frame</p></div><button type="button" data-crop-close aria-label="Close">×</button></header><div class="av-avatar-crop-stage"><canvas width="256" height="256"></canvas><div class="av-avatar-crop-circle"></div></div><label class="av-crop-zoom">Zoom <input type="range" min="1" max="3" step=".01" value="1"><output>1.0×</output></label><div class="av-avatar-crop-actions"><button type="button" data-crop-cancel>Cancel</button><button type="button" data-crop-save>Use photo</button></div><p class="av-crop-error" role="status"></p></section>';
      document.body.append(overlay);const canvas=overlay.querySelector("canvas"),ctx=canvas.getContext("2d"),zoom=overlay.querySelector("input"),out=overlay.querySelector("output");let z=1,x=0,y=0,drag=false,lx=0,ly=0,done=false;
      const draw=()=>{const k=Math.max(256/bitmap.width,256/bitmap.height)*z,w=bitmap.width*k,h=bitmap.height*k;const maxX=Math.max(0,(w-256)/2),maxY=Math.max(0,(h-256)/2);x=Math.min(maxX,Math.max(-maxX,x));y=Math.min(maxY,Math.max(-maxY,y));ctx.clearRect(0,0,256,256);ctx.drawImage(bitmap,(256-w)/2+x,(256-h)/2+y,w,h);};
      const close=v=>{if(done)return;done=true;bitmap.close?.();overlay.remove();resolve(v);};
      overlay.querySelector("[data-crop-close]").onclick=()=>close(null);overlay.querySelector("[data-crop-cancel]").onclick=()=>close(null);overlay.onclick=e=>{if(e.target===overlay)close(null);};
      zoom.oninput=()=>{z=Number(zoom.value);out.value=z.toFixed(1)+"×";draw();};
      canvas.onpointerdown=e=>{drag=true;lx=e.clientX;ly=e.clientY;canvas.setPointerCapture(e.pointerId);};
      canvas.onpointermove=e=>{if(!drag)return;x+=e.clientX-lx;y+=e.clientY-ly;lx=e.clientX;ly=e.clientY;draw();};
      canvas.onpointerup=canvas.onpointercancel=()=>drag=false;
      overlay.querySelector("[data-crop-save]").onclick=async e=>{const button=e.currentTarget;button.disabled=true;button.textContent="Preparing…";try{draw();let blob=await toBlob(canvas,"image/webp",.86);if(!blob||blob.type!=="image/webp")blob=await toBlob(canvas,"image/png");if(!blob)throw new Error("Could not export this photo.");if(blob.size>LIMIT)throw new Error("Cropped photo is still over 2 MB.");close(new File([blob],"avatar-"+Date.now()+(blob.type==="image/webp"?".webp":".png"),{type:blob.type}));}catch(err){overlay.querySelector(".av-crop-error").textContent=err.message;button.disabled=false;button.textContent="Use photo";}};
      draw();
    }catch(error){reject(error);}
  });}
  const setFile=(input,file)=>{const dt=new DataTransfer();dt.items.add(file);input.files=dt.files;input.dispatchEvent(new Event("change",{bubbles:true}));};
  document.addEventListener("dragover",e=>{const z=e.target.closest?.(".av-avatar-dropzone");if(z){e.preventDefault();z.classList.add("is-dragging");}});
  document.addEventListener("dragleave",e=>{const z=e.target.closest?.(".av-avatar-dropzone");if(z&&!z.contains(e.relatedTarget))z.classList.remove("is-dragging");});
  document.addEventListener("drop",e=>{const z=e.target.closest?.(".av-avatar-dropzone");if(!z)return;e.preventDefault();z.classList.remove("is-dragging");const f=e.dataTransfer?.files?.[0],i=z.querySelector('input[type="file"]');if(f&&i)setFile(i,f);});
  document.addEventListener("paste",e=>{const z=e.target.closest?.(".av-avatar-dropzone")||document.activeElement?.closest?.(".av-avatar-dropzone");if(!z)return;const i=z.querySelector('input[type="file"]'),item=[...(e.clipboardData?.items||[])].find(v=>v.type.startsWith("image/")),f=item?.getAsFile();if(i&&f){e.preventDefault();setFile(i,f);}});
  window.AVAvatarStudio={validate,open};
})();