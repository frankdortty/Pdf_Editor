# 📄 PDF Editor & Signer (HTML, CSS, JavaScript)

A lightweight, browser-based PDF editor built with **HTML, CSS, and JavaScript**.
This app allows users to upload PDF files, draw and save signatures, place them anywhere on the document, add text or checkmarks, and download the edited PDF.
All processing happens **in-browser** — no server required.

---

## ✨ Features

* 📂 **Upload & View PDF** — Render PDFs directly in the browser with [PDF.js](https://mozilla.github.io/pdf.js/).
* ✍ **Draw Signature** — Use the signature pad to create a digital signature.
* 🖼 **Drag & Drop Signature** — Place your saved signature anywhere on the PDF.
* 💾 **Save / Load Signatures** — Store signatures locally with `localStorage` for future use.
* 🔠 **Add Text Fields** — Insert and position custom text anywhere on the PDF.
* ☑ **Add Checkmarks** — Place checkmarks to fill out forms or validate documents.
* 📥 **Download Signed PDF** — Export your final PDF with embedded edits and signatures using [pdf-lib](https://pdf-lib.js.org/).

---

## 🛠️ Tech Stack

* **Frontend:** HTML5, CSS3, JavaScript (Vanilla)
* **Libraries:**

  * [PDF.js](https://mozilla.github.io/pdf.js/) → PDF rendering
  * [pdf-lib](https://pdf-lib.js.org/) → PDF editing/signing
* **Storage:** `localStorage` (for signature saving/loading)
* **No backend required** — runs fully in-browser

---

## 🚀 Getting Started

1. Clone the repository:

   ```bash
   git clone https://github.com/your-username/pdf-editor-signer.git
   cd pdf-editor-signer
   ```
2. Open `index.html` in your browser.
3. Upload a PDF, draw a signature, add text or checkmarks, and download the edited file.

---

## 📂 Project Structure

```
/pdf-editor-signer
│
├── index.html       # Main app
├── style.css        # Styles
├── script.js        # Core logic
├── pdf-lib.min.js   # PDF editing library
└── pdf.worker.js    # PDF.js worker
```

---

## 🔮 Future Improvements

* Multi-page editing
* Highlight/annotation tools
* Support for multiple signatures
* Cloud storage & sharing options

---

## 📜 License

MIT License © 2025
