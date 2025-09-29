// Ensure PDF.js worker is set (using the same CDN)
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.8.162/pdf.worker.min.js';

const pdfInput = document.getElementById('pdf-upload');
const pdfCanvas = document.getElementById('pdf-canvas');
const overlayLayer = document.getElementById('overlay-layer');
const downloadBtn = document.getElementById('download-pdf');
const savedList = document.getElementById('saved-list');
const useSavedSignBtn = document.getElementById('use-saved-sign');
const openSignPadBtn = document.getElementById('open-sign-pad');
const sigModal = document.getElementById('sig-modal');
const sigCanvas = document.getElementById('sig-canvas');
const sigCtx = sigCanvas.getContext('2d');
const saveSignBtn = document.getElementById('save-sign');
const useSignBtn = document.getElementById('use-sign');
const clearSignBtn = document.getElementById('clear-signature');
const closeSigModal = document.getElementById('close-sig-modal');
const addTextBtn = document.getElementById('add-text');
const addCheckBtn = document.getElementById('add-check');
const clearOverlaysBtn = document.getElementById('clear-overlays');
const exportSigsBtn = document.getElementById('export-sigs');
const importSigsBtn = document.getElementById('import-sigs');
const importFileInput = document.getElementById('import-file');

const prevPageBtn = document.getElementById('prev-page');
const nextPageBtn = document.getElementById('next-page');
const pageInfo = document.getElementById('page-info');
const scaleRange = document.getElementById('scale-range');

let pdfDoc = null;
let currentPage = 1;
let scale = parseFloat(scaleRange.value || 1.5);
let loadedPdfBytes = null;
let pageViewport = null; // to map overlays
let overlays = []; // {el, type, data}
let savedSignatures = loadSignatures();

// initialize saved signatures UI
renderSavedSignatures();

function setDownloadEnabled(v) {
  downloadBtn.disabled = !v;
}

// read uploaded PDF and render
pdfInput.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file || file.type !== 'application/pdf') return alert('Please choose a PDF file.');
  const arrBuf = await file.arrayBuffer();
  loadedPdfBytes = new Uint8Array(arrBuf);
  await loadPdfFromBytes(loadedPdfBytes);
});

scaleRange.addEventListener('input', () => {
  scale = parseFloat(scaleRange.value);
  if (pdfDoc) renderPage(currentPage);
});

// page navigation
prevPageBtn.addEventListener('click', () => {
  if (!pdfDoc) return;
  if (currentPage <= 1) return;
  currentPage--;
  renderPage(currentPage);
});
nextPageBtn.addEventListener('click', () => {
  if (!pdfDoc) return;
  if (currentPage >= pdfDoc.numPages) return;
  currentPage++;
  renderPage(currentPage);
});

async function loadPdfFromBytes(bytes) {
  pdfDoc = await pdfjsLib.getDocument({ data: bytes }).promise;
  currentPage = 1;
  renderPage(currentPage);
  setDownloadEnabled(true);
}

async function renderPage(pageNum) {
  const page = await pdfDoc.getPage(pageNum);
  const viewport = page.getViewport({ scale });
  pageViewport = viewport;

  // adjust canvas pixel size to viewport
  pdfCanvas.width = viewport.width;
  pdfCanvas.height = viewport.height;

  // render onto canvas
  const renderContext = { canvasContext: pdfCanvas.getContext('2d'), viewport };
  await page.render(renderContext).promise;

  // position overlay layer to match canvas size
  const containerRect = pdfCanvas.getBoundingClientRect();
  overlayLayer.style.width = viewport.width + 'px';
  overlayLayer.style.height = viewport.height + 'px';
  overlayLayer.style.left = pdfCanvas.offsetLeft + 'px';
  overlayLayer.style.top = pdfCanvas.offsetTop + 'px';

  // reposition/scale existing overlay elements if necessary
  updateAllOverlaysForNewViewport();

  pageInfo.textContent = `Page ${currentPage} / ${pdfDoc.numPages}`;
}

// map overlays: if overlays were created while page was a different size, keep them proportional
function updateAllOverlaysForNewViewport() {
  // each overlay stores coordinates relative to canvas at creation time (stored as fraction)
  overlays.forEach(o => {
    const el = o.el;
    // expected fields in o: page, xPct, yPct, wPct, hPct
    if (o.page !== currentPage) {
      el.style.display = 'none';
      return;
    }
    el.style.display = 'flex';
    const W = pageViewport.width;
    const H = pageViewport.height;
    el.style.left = (o.xPct * W) + 'px';
    el.style.top = (o.yPct * H) + 'px';
    el.style.width = (o.wPct * W) + 'px';
    el.style.height = (o.hPct * H) + 'px';
  });
}

// ---------- Overlay creation & interactions ----------

function createOverlayElement({type, page=currentPage, x=20, y=20, w=120, h=60, data=null}) {
  const wrapper = document.createElement('div');
  wrapper.className = 'overlay';
  wrapper.setAttribute('data-type', type);

  // content inside overlay
  if (type === 'signature') {
    const img = document.createElement('img');
    img.className = 'sig-img';
    img.src = data; // dataURL
    wrapper.appendChild(img);
  } else if (type === 'text') {
    const tf = document.createElement('div');
    tf.contentEditable = true;
    tf.className = 'text-field';
    tf.textContent = data || 'Editable text';
    wrapper.appendChild(tf);
  } else if (type === 'check') {
    const ck = document.createElement('div');
    ck.className = 'checkmark';
    ck.textContent = '✔';
    wrapper.appendChild(ck);
  }

  // resize handle
  const handle = document.createElement('div');
  handle.className = 'resize-handle';
  wrapper.appendChild(handle);

  // positioning relative to page viewport using percentage (so resizing and zoom works)
  const W = pageViewport ? pageViewport.width : 800;
  const H = pageViewport ? pageViewport.height : 1000;

  // initial px
  wrapper.style.left = x + 'px';
  wrapper.style.top = y + 'px';
  wrapper.style.width = w + 'px';
  wrapper.style.height = h + 'px';

  overlayLayer.appendChild(wrapper);

  // store overlay metadata
  const overlayObj = {
    el: wrapper,
    type,
    page,
    // store positions as percentages of current page dims (for consistent scaling)
    xPct: x / W,
    yPct: y / H,
    wPct: w / W,
    hPct: h / H,
    data
  };
  overlays.push(overlayObj);

  // attach interactions: drag and resize
  makeDraggable(wrapper, overlayObj);
  makeResizable(handle, wrapper, overlayObj);

  // clicking an overlay selects it (visual hint)
  wrapper.addEventListener('mousedown', (ev) => {
    overlays.forEach(o => o.el.style.boxShadow = 'none');
    wrapper.style.boxShadow = '0 6px 18px rgba(16,24,40,0.12)';
  });

  return overlayObj;
}

// drag (simple)
function makeDraggable(el, overlayObj) {
  let isDown = false, startX, startY, origX, origY;
  el.addEventListener('pointerdown', (ev) => {
    // if clicking resize handle, ignore
    if (ev.target.classList.contains('resize-handle')) return;
    isDown = true;
    el.setPointerCapture(ev.pointerId);
    startX = ev.clientX;
    startY = ev.clientY;
    origX = parseFloat(el.style.left);
    origY = parseFloat(el.style.top);
  });
  window.addEventListener('pointermove', (ev) => {
    if (!isDown) return;
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    const nx = Math.max(0, origX + dx);
    const ny = Math.max(0, origY + dy);
    el.style.left = nx + 'px';
    el.style.top = ny + 'px';
  });
  window.addEventListener('pointerup', (ev) => {
    if (!isDown) return;
    isDown = false;
    // update stored percentages for overlayObj
    const W = pageViewport.width, H = pageViewport.height;
    overlayObj.xPct = parseFloat(el.style.left) / W;
    overlayObj.yPct = parseFloat(el.style.top) / H;
    overlayObj.wPct = parseFloat(el.style.width) / W;
    overlayObj.hPct = parseFloat(el.style.height) / H;
  });
}

// resize (SE handle)
function makeResizable(handle, el, overlayObj) {
  let isRes = false, startX, startY, startW, startH;
  handle.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation();
    isRes = true;
    handle.setPointerCapture(ev.pointerId);
    startX = ev.clientX; startY = ev.clientY;
    startW = parseFloat(el.style.width); startH = parseFloat(el.style.height);
  });
  window.addEventListener('pointermove', (ev) => {
    if (!isRes) return;
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    const nw = Math.max(30, startW + dx);
    const nh = Math.max(20, startH + dy);
    el.style.width = nw + 'px';
    el.style.height = nh + 'px';
  });
  window.addEventListener('pointerup', () => {
    if (!isRes) return;
    isRes = false;
    // update stored percentages
    const W = pageViewport.width, H = pageViewport.height;
    overlayObj.wPct = parseFloat(el.style.width) / W;
    overlayObj.hPct = parseFloat(el.style.height) / H;
  });
}

// ---------- Signature pad ----------

let drawing = false;
let last = {x:0,y:0};

function clearSigCanvas(){
  sigCtx.clearRect(0,0,sigCanvas.width,sigCanvas.height);
  sigCtx.beginPath();
}

function getPointerPosOnSig(e){
  const rect = sigCanvas.getBoundingClientRect();
  const x = (e.clientX || e.touches?.[0]?.clientX) - rect.left;
  const y = (e.clientY || e.touches?.[0]?.clientY) - rect.top;
  return {x,y};
}

sigCanvas.addEventListener('pointerdown', (e)=>{
  drawing=true;
  const p = getPointerPosOnSig(e);
  last.x = p.x; last.y = p.y;
  sigCtx.beginPath();
  sigCtx.moveTo(last.x, last.y);
});
sigCanvas.addEventListener('pointermove', (e)=>{
  if(!drawing) return;
  const p = getPointerPosOnSig(e);
  sigCtx.lineWidth = 2.5; sigCtx.lineCap = 'round'; sigCtx.strokeStyle = '#000';
  sigCtx.lineTo(p.x, p.y);
  sigCtx.stroke();
  sigCtx.beginPath();
  sigCtx.moveTo(p.x, p.y);
  last.x = p.x; last.y = p.y;
});
sigCanvas.addEventListener('pointerup', ()=> drawing=false);
sigCanvas.addEventListener('pointerleave', ()=> drawing=false);

openSignPadBtn.addEventListener('click', ()=>{
  sigModal.classList.remove('hidden');
});

closeSigModal.addEventListener('click', ()=>{
  sigModal.classList.add('hidden');
});

clearSignBtn.addEventListener('click', ()=>{
  clearSigCanvas();
});

// Save signature to localStorage
saveSignBtn.addEventListener('click', ()=>{
  const data = sigCanvas.toDataURL('image/png');
  if (!data || data.length < 50) return alert('Draw something first.');
  const name = prompt('Name this signature (for saved list):','My signature');
  if (!name) return;
  savedSignatures.push({name, data});
  localStorage.setItem('savedSignatures', JSON.stringify(savedSignatures));
  renderSavedSignatures();
  sigModal.classList.add('hidden');
});

// Use without saving: add as overlay
useSignBtn.addEventListener('click', ()=>{
  const data = sigCanvas.toDataURL('image/png');
  if (!data || data.length < 50) return alert('Draw something first.');
  // default size: scale down a bit
  const overlay = createOverlayElement({type:'signature', data});
  sigModal.classList.add('hidden');
});

// show saved signature selection (small chooser)
useSavedSignBtn.addEventListener('click', ()=>{
  if (!savedSignatures.length) return alert('No saved signatures. Draw and save one first.');
  const sel = prompt('Enter index of signature to use:\n' + savedSignatures.map((s,i)=>`${i}: ${s.name}`).join('\n'));
  if (sel === null) return;
  const idx = parseInt(sel);
  if (Number.isNaN(idx) || !savedSignatures[idx]) return alert('Invalid selection');
  createOverlayElement({type:'signature', data: savedSignatures[idx].data});
});

// render saved signatures in sidebar
function renderSavedSignatures() {
  if (!savedSignatures.length) {
    savedList.innerHTML = '<div class="small-note">No saved signatures</div>';
    return;
  }
  savedList.innerHTML = '';
  savedSignatures.forEach((s, i) => {
    const row = document.createElement('div');
    row.style.display='flex'; row.style.alignItems='center'; row.style.gap='8px'; row.style.marginBottom='8px';

    const thumbnail = document.createElement('img');
    thumbnail.src = s.data; thumbnail.style.width='90px'; thumbnail.style.height='40px'; thumbnail.style.objectFit='contain';
    thumbnail.style.border='1px solid #e7e7e7'; thumbnail.style.background='#fff';
    row.appendChild(thumbnail);

    const meta = document.createElement('div');
    meta.style.flex='1';
    const title = document.createElement('div'); title.textContent = s.name;
    title.style.fontSize='13px'; title.style.marginBottom='6px';
    meta.appendChild(title);

    const btns = document.createElement('div');
    btns.style.display='flex'; btns.style.gap='6px';
    const useBtn = document.createElement('button'); useBtn.textContent='Use';
    const delBtn = document.createElement('button'); delBtn.textContent='Delete';
    useBtn.addEventListener('click', ()=> createOverlayElement({type:'signature', data:s.data}));
    delBtn.addEventListener('click', ()=>{
      if (!confirm('Delete this signature?')) return;
      savedSignatures.splice(i,1);
      localStorage.setItem('savedSignatures', JSON.stringify(savedSignatures));
      renderSavedSignatures();
    });
    btns.appendChild(useBtn); btns.appendChild(delBtn);
    meta.appendChild(btns);
    row.appendChild(meta);
    savedList.appendChild(row);
  });
}

// load signatures from localStorage
function loadSignatures(){
  try{
    const raw = localStorage.getItem('savedSignatures');
    if (!raw) return [];
    return JSON.parse(raw);
  }catch(e){ return []; }
}

// export/import signatures
exportSigsBtn.addEventListener('click', ()=>{
  const blob = new Blob([JSON.stringify(savedSignatures, null, 2)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'signatures.json';
  a.click();
});

importSigsBtn.addEventListener('click', ()=> importFileInput.click());
importFileInput.addEventListener('change', (ev)=>{
  const f = ev.target.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    try{
      const arr = JSON.parse(reader.result);
      if (!Array.isArray(arr)) throw new Error('Invalid format');
      // optionally validate items
      savedSignatures = savedSignatures.concat(arr.filter(a=>a.data && a.name));
      localStorage.setItem('savedSignatures', JSON.stringify(savedSignatures));
      renderSavedSignatures();
      alert('Imported.');
    }catch(err){ alert('Failed to import: ' + err.message); }
  };
  reader.readAsText(f);
});

// ---------- Add text/check ----------

addTextBtn.addEventListener('click', ()=>{
  createOverlayElement({type:'text'});
});
addCheckBtn.addEventListener('click', ()=>{
  createOverlayElement({type:'check', w:40, h:40});
});

clearOverlaysBtn.addEventListener('click', ()=>{
  if (!confirm('Clear all overlays?')) return;
  overlays.forEach(o => o.el.remove());
  overlays = [];
});

// ---------- Download and embed overlays into PDF using pdf-lib ----------

downloadBtn.addEventListener('click', async ()=>{
  if (!loadedPdfBytes) return alert('Load a PDF first.');
  // load pdf-lib doc
  const pdfDocLib = await PDFLib.PDFDocument.load(loadedPdfBytes);
  // we will work on the current page only or support multiple pages?
  // We'll embed elements placed on their designated page(s).
  // Loop through overlays and draw them onto correct pages.
  const pages = pdfDocLib.getPages();

  for (const o of overlays) {
    if (!o.el || o.page < 1 || o.page > pages.length) continue;
    const page = pages[o.page - 1];
    const { width: pageW, height: pageH } = page.getSize();

    // overlay pixel dims relative to the displayed viewport:
    // our overlay stored xPct,yPct,wPct,hPct relative to pageViewport.width/height at creation.
    // But overlays may have been created on a different viewport size; we stored percentages so use them.
    const x = o.xPct * pageViewport.width;
    const y = o.yPct * pageViewport.height;
    const w = o.wPct * pageViewport.width;
    const h = o.hPct * pageViewport.height;

    // Map to PDF points:
    // PDF page coordinate system: origin at bottom-left.
    // Our overlay origin is top-left of the page canvas.
    // ratio between pdf page points and canvas viewport pixels:
    const xRatio = pageW / pageViewport.width;
    const yRatio = pageH / pageViewport.height;

    const pdfX = x * xRatio;
    // compute pdfY from bottom-left
    const pdfY = pageH - ((y + h) * yRatio);

    if (o.type === 'signature') {
      // we have data URL in o.data
      try {
        const pngImageBytes = dataURLtoUint8Array(o.data);
        const embeddedPng = await pdfDocLib.embedPng(pngImageBytes);
        const pngDims = embeddedPng.scale(1);
        // adjust scale to fit overlay width/height in PDF points
        const drawW = w * xRatio;
        const drawH = h * yRatio;
        page.drawImage(embeddedPng, {
          x: pdfX,
          y: pdfY,
          width: drawW,
          height: drawH
        });
      } catch(err) {
        console.error('Failed to embed signature:', err);
      }
    } else if (o.type === 'text') {
      // get text from contentEditable
      const tf = o.el.querySelector('.text-field');
      const text = tf ? tf.textContent || '' : '';
      // Choose default font size scaled to overlay height
      const fontSize = Math.max(8, (h * yRatio) * 0.5);
      page.drawText(text, {
        x: pdfX + 2,
        y: pdfY + drawPadding(yRatio),
        size: fontSize,
        color: PDFLib.rgb(0,0,0)
      });
    } else if (o.type === 'check') {
      // draw check as text
      const fontSize = Math.max(8, (h * yRatio) * 0.9);
      page.drawText('✔', {
        x: pdfX + 1,
        y: pdfY + drawPadding(yRatio),
        size: fontSize,
        color: PDFLib.rgb(0,0,0)
      });
    }
  }

  // Save PDF bytes
  const modifiedBytes = await pdfDocLib.save();
  const blob = new Blob([modifiedBytes], { type: 'application/pdf' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'signed_document.pdf';
  a.click();
});

// small helper to convert dataURL to Uint8Array
function dataURLtoUint8Array(dataurl) {
  const arr = dataurl.split(',');
  const mime = arr[0].match(/:(.*?);/)[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while(n--){
    u8arr[n] = bstr.charCodeAt(n);
  }
  return u8arr;
}

// small helper for slight top padding when drawing text
function drawPadding(yRatio){
  return 2 * yRatio;
}

// ---------- initialization: clear signature canvas and make sure overlay layer sizes match ----------
clearSigCanvas();
setDownloadEnabled(false);

// Make overlay layer positioned relative to canvas when window resizes
window.addEventListener('resize', () => {
  if (pdfDoc && pageViewport) {
    // recompute overlay layer position
    overlayLayer.style.left = pdfCanvas.offsetLeft + 'px';
    overlayLayer.style.top = pdfCanvas.offsetTop + 'px';
    updateAllOverlaysForNewViewport();
  }
});

// Optional: a small UX improvement: when user clicks outside overlays, deselect all
overlayLayer.addEventListener('pointerdown', ()=>{
  overlays.forEach(o => o.el.style.boxShadow = 'none');
});
