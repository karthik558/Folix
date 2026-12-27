<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/folix-logo-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="./public/folix-logo-light.png">
    <img src="./public/folix-logo-light.png" alt="Folix" width="220">
  </picture>
</p>

<p align="center">
  <strong>Private PDF, Office, OCR, and image tools that run right in your browser.</strong><br>
  Your files stay on your device — nothing is uploaded to a remote server.
</p>

<p align="center">
  <a href="https://github.com/karthik558/Folix">GitHub Repository</a> ·
  <a href="https://github.com/karthik558/Folix/issues">Report an Issue</a> ·
  <a href="https://karthiklal.in">Website</a>
</p>

<p align="center">
  <img src="./docs/screenshots/workspace.png" alt="Folix Workspace showing quick actions and recent files" width="100%">
</p>

---

## How to Use Folix

1. **Open or create a file** — On the **Home** workspace, click **+ New PDF** to start with a blank document or **Open file** to select a PDF, Word (`.docx`/`.doc`), Excel (`.xlsx`/`.xls`/`.csv`), PowerPoint (`.pptx`/`.ppt`), or image file. You can also drag and drop files anywhere in the app.
2. **Pick a tool** — Use **Quick actions** on the workspace, browse the sidebar, open **All tools** to search by name or task, or press `⌘K` (`Ctrl+K`) to jump straight to any tool or recent file.
3. **Preview recent files** — Click the eye icon on any file row (or hover and press `Space`) to open Quick Look preview, star favorites, or reopen them with one click.
4. **Edit and export** — Make your changes directly in the browser, then download or export the updated file to your device.
5. **Switch theme anytime** — Use the theme toggle in the top-right corner to switch between light and dark mode.

---

## Screenshots

### PDF Editor
Click existing text to revise it, add new text, highlight, draw, place shapes, insert links and notes, add signatures, insert images, or mark sensitive areas for redaction.

![Folix PDF Editor](./docs/screenshots/editor.png)

### All Tools
Browse and filter every PDF, conversion, security, batch, and image tool from one organized directory.

![Folix All Tools](./docs/screenshots/tools.png)

### Convert Files
Switch between Word, Excel, PowerPoint, images, and plain text conversions without leaving the browser.

![Folix Convert Files](./docs/screenshots/convert.png)

---

## Available Features

| Area | What you can do |
| --- | --- |
| **Edit & Annotate** | Edit text, add new text, insert images, draw freehand, highlight, add comments/notes, add clickable links, draw shapes, add watermarks, add page numbers, and compare two PDFs side by side |
| **Organize Pages** | Merge PDFs and images, split by range or page, drag-and-drop reorder, rotate (90°/180°/270°), extract pages, delete pages, and crop margins |
| **Convert & Create** | PDF ↔ Word (`.docx` / legacy `.doc`), PDF ↔ Excel (`.xlsx` / `.csv`), PDF ↔ PowerPoint (`.pptx`), PDF ↔ Images (PNG ZIP), Images → PDF, and PDF ↔ Plain Text |
| **Scan & OCR** | Extract text from scanned PDFs or images and create searchable PDFs across 8 languages (English, Spanish, French, German, Italian, Portuguese, Simplified Chinese, and Japanese) |
| **Sign, Forms & Security** | Draw, type, or upload signatures, generate local self-signed X.509 certificates, fill interactive AcroForms (with JSON/CSV import and export), flatten fields, password-protect PDFs, unlock with the current password, redact sensitive regions, and remove metadata |
| **Optimize & Batch** | Compress PDFs (`light`, `balanced`, or `extreme`), inspect document structure and fonts, and batch-process multiple files at once (compress, remove metadata, watermark, rotate, protect, merge, or extract text) exported as a ZIP |
| **Office Editors** | Open and work with Word documents, Excel/CSV spreadsheets, and PowerPoint presentations right from the sidebar |
| **Image Studio** | Compress, resize, crop (including preset aspect ratios), convert formats (WebP, PNG, JPEG), rotate/flip, and watermark single or multiple images |

---

## Conversion and Editing Limits

Folix processes everything locally inside your browser so your documents remain private. Because of that, a few practical limits apply:

- **Office to PDF conversion (Word, Excel, PowerPoint):** Powered by LibreOffice WebAssembly, which loads on demand (about 236 MiB before transfer compression) and may require substantial memory—especially on phones. If you self-host Folix, serve it over HTTPS or `localhost`, keep the Cross-Origin Opener/Embedder (`COOP`/`COEP`) headers enabled, and serve engine assets from the same origin.
- **PDF to Word & PowerPoint:** PDF to Word reconstructs text and layout as `.docx` by default (with a legacy `.doc` option); complex layouts and tables may shift. For scanned documents, run **Scan & OCR** first. PDF to PowerPoint exports each PDF page as one slide image.
- **Editing text in PDFs:** Standard text replacement covers the existing line and places a new layer on top. Clicking a text section does not change the file until you edit it. Edited lines may fall back to standard fonts, and custom fonts or unsupported characters are rendered as images on export. Because the original text may still be extractable underneath, **always use Redact for sensitive information**.
- **Redaction:** Exporting a redacted PDF rasterizes marked pages—removing selectable text and interactive fields on those pages. Review the exported file before sharing.
- **Compression:** The **extreme** preset may flatten pages into JPEG images to reduce file size. If compression does not make the file smaller, Folix keeps and returns the original file.
- **Digital signatures & inspection:** Self-signed certificates created in the browser confirm file integrity after signing, not verified legal identity. Document inspection results are heuristic and do not certify accessibility or PDF/A conformance.

---

## Docker Deployment

Deploy Folix in an isolated container with a single command:

```bash
# Build and run with Docker Compose
docker compose up --build -d
```

Once running, open [http://localhost:3000](http://localhost:3000) in your browser.

To verify the container health check:

```bash
curl http://localhost:3000/api/health
```

---

## Author & Contact

Folix is built and maintained by **Karthik Lal**.

If you find Folix useful, consider giving the repository a star or opening an issue with feedback and feature ideas.

- **GitHub Repository:** [github.com/karthik558/Folix](https://github.com/karthik558/Folix)
- **GitHub Profile:** [@karthik558](https://github.com/karthik558)
- **Website:** [karthiklal.in](https://karthiklal.in)
- **Email:** [dev@karthiklal.in](mailto:dev@karthiklal.in)
- **Issues & Feedback:** [github.com/karthik558/Folix/issues](https://github.com/karthik558/Folix/issues)

---

<p align="center">
  Made by <a href="https://karthiklal.in"><strong>Karthik Lal</strong></a> · © 2026 Folix. All rights reserved.
</p>
