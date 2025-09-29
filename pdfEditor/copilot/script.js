// PDF Viewer
const pdfCanvas = document.getElementById('pdf-canvas');
const pdfUpload = document.getElementById('pdf-upload');

pdfUpload.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file.type !== 'application/pdf') return;

  const fileReader = new FileReader();
  fileReader.onload = function () {
    const typedArray = new Uint8Array(this.result);
    pdfjsLib.getDocument(typedArray).promise.then(pdf => {
      pdf.getPage(1).then(page => {
        const viewport = page.getViewport({ scale: 1.5 });
        pdfCanvas.height = viewport.height;
        pdfCanvas.width = viewport.width;
        const context = pdfCanvas.getContext('2d');
        page.render({ canvasContext: context, viewport: viewport });
      });
    });
  };
  fileReader.readAsArrayBuffer(file);
});

// Signature Pad
const signaturePad = document.getElementById('signature-pad');
const ctx = signaturePad.getContext('2d');
let drawing = false;

signaturePad.addEventListener('mousedown', () => drawing = true);
signaturePad.addEventListener('mouseup', () => drawing = false);
signaturePad.addEventListener('mousemove', draw);

function draw(e) {
  if (!drawing) return;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#000';
  ctx.lineTo(e.offsetX, e.offsetY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(e.offsetX, e.offsetY);
}

document.getElementById('clear-signature').onclick = () => {
  ctx.clearRect(0, 0, signaturePad.width, signaturePad.height);
};

document.getElementById('save-signature').onclick = () => {
  const dataURL = signaturePad.toDataURL();
  alert('Signature saved! You can now overlay it on the PDF.');
};
