/// <reference types="vite/client" />
// Loads pdf.js for the app window with NO internet: the worker file is bundled by Vite ("?url" import).
// This file is only used in the real app. Tests pass in their own pdf.js, so they never load this file.
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export async function loadPdfJs(): Promise<any> {
  const lib: any = await import('pdfjs-dist');
  lib.GlobalWorkerOptions.workerSrc = workerUrl;
  return lib;
}
