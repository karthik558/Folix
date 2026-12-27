# Folix

Folix runs PDF editing, OCR and file conversion in the browser. Use `/tools` to browse tools or `/convert` to select a format. The former upload stub at `POST /api/convert` returns HTTP 410. It never produced a converted file.

## Conversion and editing limits

- Word, Excel and PowerPoint conversion to PDF uses LibreOffice WebAssembly. Serve over HTTPS or localhost. Preserve the COOP and COEP headers in `next.config.ts` and serve `public/engines` from the same origin. The Office runtime is about 236 MiB before transfer compression and loads on demand. Conversions may need significant memory, especially on phones.
- PDF to Word reconstructs text and layout. DOCX is the default, with a legacy DOC option. Complex layouts and tables may change. Run OCR on scans first. PDF to PowerPoint produces one image per slide.
- In the PDF editor, ordinary text replacement covers existing text and adds a new layer. Clicking a text section leaves the underlying file unchanged until you edit. Compatible lines are grouped by position and style. Edited lines may use fallback fonts, and custom fonts and unsupported characters are rendered as images on export. The original may still be extracted. Use Redact for sensitive content. Export rasterizes marked pages, removing their selectable text and interactive fields. Inspect the result before sharing.
- Extreme compression may flatten pages to JPEG images. The original is returned if compression gives no size improvement.
- Signatures generated with a self-signed certificate can establish file integrity. Identity requires separate verification. Inspection results are heuristic and do not certify accessibility or PDF/A conformance.

## Getting Started

### Prerequisites
- Node.js 22.13 or newer in the Node 22 series
- npm 10+

### Local Development
```bash
# 1. Clone the repository
git clone https://github.com/openpdf/openpdf-studio.git
cd openpdf-studio

# 2. Install dependencies
npm ci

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

# With the app running and Chrome installed
npm run test:browser
# To run specific checks against a different local server
FOLIX_URL=http://127.0.0.1:3193 npm run test:browser -- word office editor workspace utilities routes
```

The development and build commands prepare version-matched PDF.js, OCR and Office assets automatically. Run `node scripts/prepare-assets.mjs` after changing packages if the development server is already running. Restart the server when changing Next.js or its headers.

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

Deploy Folix in an isolated, secure container with a single command:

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
Folix Architecture
├── Client-Side Core (Browser Memory)
│   ├── PDF.js (High-DPI Multi-Page Rendering & Text Layer Extraction)
│   ├── pdf-lib (Structural Manipulation, Merge, Split, Rotate, Forms)
│   ├── Tesseract.js (Client Neural OCR & Searchable PDF Embedding)
│   ├── node-forge (Local RSA 2048-bit X.509 PKI & SHA-256 Digest Signing)
│   ├── HTML5 Canvas (True Redaction Raster Sanitization & Signature Pad)
│   └── JSZip (Batch ZIP Bundling & Multi-Page Image Export)
├── State Management & UI
│   ├── Zustand (Document Buffers, Thumbnails, Undo/Redo Snapshots)
│   ├── Tailwind CSS + Lucide Icons
│   └── Next.js 16 App Router (Fast Routing & Static Generation)
└── Server Deployment Tier (Optional)
    ├── Route Handlers (/api/health, /api/convert)
    └── Multi-Stage Dockerfile (Alpine, non-root user `nextjs`)
```

---

## License Inventory & Third-Party Attributions

The following list is partial. See the installed packages and bundled LibreOffice distribution for applicable license terms and notices.

- **pdf-lib**: MIT License (Hopding)
- **pdfjs-dist**: Apache-2.0 License (Mozilla)
- **tesseract.js**: Apache-2.0 License (Naptha)
- **node-forge**: BSD-3-Clause License (Digital Bazaar)
- **jszip**: MIT / GPLv3 dual license (Stuk)
- **zustand**: MIT License (Poimandres)
- **lucide-react**: ISC License (Lucide Contributors)
- **Next.js & React**: MIT License (Vercel & Meta)

Folix itself is released under the **MIT License**.
