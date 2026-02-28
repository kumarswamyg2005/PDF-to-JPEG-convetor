import * as pdfjsLib from 'pdfjs-dist';

// We need to set the workerSrc explicitly for pdfjs to work in browsers properly.
// Vite can handle this URL import natively.
const workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url
).toString();

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

export { pdfjsLib };
