import { GlobalWorkerOptions, getDocument, type PDFDocumentProxy } from "pdfjs-dist";
import workerSrc from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { useEffect, useRef, useState } from "react";

GlobalWorkerOptions.workerSrc = workerSrc;

/**
 * Draws every page of a PDF as images, so an uploaded lab report reads the
 * same on a phone (where browsers won't show a PDF inside a page) as on a
 * desktop. Loaded only when a report without pre-rendered pages is opened.
 */
export default function PdfPages({ url, alt }: { url: string; alt: string }) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setDoc(null);
    setFailed(false);
    const task = getDocument({ url });
    let alive = true;
    task.promise.then(
      d => alive && setDoc(d),
      err => {
        if (!alive) return;
        console.error("[pdf] could not open", err);
        setFailed(true);
      }
    );
    return () => {
      alive = false;
      void task.destroy();
    };
  }, [url]);

  if (failed) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
        <p className="font-display text-4xl">Can't preview this one here.</p>
        <a href={url} target="_blank" rel="noopener" className="btn btn-spray">
          Open the PDF
        </a>
      </div>
    );
  }
  if (!doc) return <div className="w-full animate-pulse bg-white/10" style={{ aspectRatio: "8.5 / 11" }} />;

  return (
    <>
      {Array.from({ length: doc.numPages }, (_, i) => (
        <figure key={i}>
          <PdfPage doc={doc} n={i + 1} alt={`${alt}, page ${i + 1} of ${doc.numPages}`} />
          <figcaption className="label mt-2 text-center text-[0.6rem] text-smoke">
            Page {i + 1} of {doc.numPages}
          </figcaption>
        </figure>
      ))}
    </>
  );
}

function PdfPage({ doc, n, alt }: { doc: PDFDocumentProxy; n: number; alt: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState(11 / 8.5);

  useEffect(() => {
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    void doc.getPage(n).then(page => {
      const canvas = ref.current;
      if (cancelled || !canvas) return;
      const base = page.getViewport({ scale: 1 });
      setRatio(base.height / base.width);
      // Sharp on retina without drawing enormous bitmaps on a phone.
      const width = Math.min(1600, (canvas.parentElement?.clientWidth || 800) * Math.min(window.devicePixelRatio || 1, 2));
      const viewport = page.getViewport({ scale: width / base.width });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      task = page.render({ canvas, viewport });
      task.promise.catch(() => undefined);
    });
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, n]);

  return (
    <div className="relative w-full bg-white" style={{ aspectRatio: `1 / ${ratio}` }}>
      <canvas ref={ref} role="img" aria-label={alt} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
