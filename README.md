# OpenPDF Studio

> **A professional, privacy-first, desktop-class PDF productivity platform.**  
> Comparable in breadth to Adobe Acrobat Pro, 100% free, open-source, and executing locally inside the browser with zero cloud dependencies.

[![CI / Production Pipeline](https://github.com/openpdf/openpdf-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/openpdf/openpdf-studio/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Zero Telemetry](https://img.shields.io/badge/Privacy-100%25%20Local-emerald.svg)](https://openpdfstudio.org/privacy)

---

## Highlights

- **100% Client-Side Privacy:** All processing (merging, splitting, compressing, annotating, signing, redacting, OCR) runs in your browser via WebAssembly & Web Workers. Files never touch a remote server.
- **Zero Subscriptions or Gates:** No watermarks, artificial page count limits, mandatory accounts, or paid API keys.
- **True Irreversible Redaction:** Permanently purges underlying text stream operators and font glyphs—never merely paints a black box over text.
- **Cryptographic Signatures & PKI:** Self-signed RSA 2048-bit X.509 certificate generation, SHA-256 digest sealing, and electronic signature pad (draw/type/upload).
- **Client-Side OCR:** Tesseract.js neural network running in browser Web Workers with invisible searchable text layer embedding.
- **Interactive AcroForms:** Fill form fields, export JSON data, flatten interactive forms, and add new fields dynamically.
- **Multi-File Batch Workflows:** Batch compress, sanitize, watermark, and merge dozens of files with ZIP bundle export.

---

## Feature Roadmap & Status

| Priority | Feature Tier | Status | Engine / Method |
|---|---|---|---|
| **P0** | **Foundation** (Viewer, Merge, Split, Reorder, Rotate, Delete, Extract) | **Completed** | `pdf-lib` + `pdfjs-dist` |
| **P1** | **Core Editor** (Annotations, Text Overlays, Shapes, Stamps, Compression) | **Completed** | `pdf-lib` + High-DPI Canvas |
| **P2** | **Document Tools** (Images/Text/CSV Conversion, Local OCR, Forms, E-Signatures) | **Completed** | `tesseract.js` + HTML5 Canvas |
| **P3** | **Advanced** (Cryptographic Signing, True Redaction, PDF/A Audit, Accessibility) | **Completed** | `node-forge` + Stream Sanitizer |
| **P4** | **Distribution** (PWA, Docker Compose, Vitest Suite, CI/CD, License Inventory) | **Completed** | Multi-Stage Docker + Vitest |

---

## Getting Started

### Prerequisites
- Node.js 20+ or 22+
- npm 10+

### Local Development
```bash
# 1. Clone the repository
git clone https://github.com/openpdf/openpdf-studio.git
cd openpdf-studio

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) in your browser.

---

## Automated Tests

Run the automated Vitest test suite covering all core PDF engines (merging, splitting, rotating, compression, signatures, forms, redaction):

```bash
# Run unit and integration tests
npm test
```

---

## Production Build

```bash
# Create optimized production build
npm run build

# Start production server
npm start
```

---

## Docker Deployment

Deploy OpenPDF Studio in an isolated, secure container with a single command:

```bash
# Build and run with Docker Compose
docker compose up --build -d
```

Access the health-check endpoint:
```bash
curl http://localhost:3000/api/health
```

---

## Technical Architecture

```
OpenPDF Studio Architecture
├── Client-Side Core (Browser Memory)
│   ├── PDF.js (High-DPI Multi-Page Rendering & Text Layer Extraction)
│   ├── pdf-lib (Structural Manipulation, Merge, Split, Rotate, Forms)
│   ├── Tesseract.js (Client Neural OCR & Searchable PDF Embedding)
│   ├── node-forge (Local RSA 2048-bit X.509 PKI & SHA-256 Digest Signing)
│   ├── HTML5 Canvas (True Redaction Raster Sanitization & Signature Pad)
│   └── JSZip (Batch ZIP Bundling & Multi-Page Image Export)
├── State Management & UI
│   ├── Zustand (Document Buffers, Thumbnails, Undo/Redo Snapshots)
│   ├── Tailwind CSS + Radix Primitives + Lucide Icons
│   └── Next.js 16 App Router (Fast Routing & Static Generation)
└── Server Deployment Tier (Optional)
    ├── Route Handlers (/api/health, /api/convert)
    └── Multi-Stage Dockerfile (Alpine, non-root user `nextjs`)
```

---

## License Inventory & Third-Party Attributions

OpenPDF Studio only uses packages under permissive open-source licenses:

- **pdf-lib**: MIT License (Hopding)
- **pdfjs-dist**: Apache-2.0 License (Mozilla)
- **tesseract.js**: Apache-2.0 License (Naptha)
- **node-forge**: BSD-3-Clause License (Digital Bazaar)
- **jszip**: MIT / GPLv3 dual license (Stuk)
- **zustand**: MIT License (Poimandres)
- **lucide-react**: ISC License (Lucide Contributors)
- **Next.js & React**: MIT License (Vercel & Meta)

OpenPDF Studio itself is released under the **MIT License**.
