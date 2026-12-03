import { useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCw, Download, ChevronLeft, ChevronRight } from 'lucide-react';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ErrorNotice } from './UI';
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
export default function ScanViewer({ documentId, version }) {
  const [zoom, setZoom] = useState(1),
    [rotation, setRotation] = useState(0),
    [page, setPage] = useState(1),
    [count, setCount] = useState(1),
    [pdf, setPdf] = useState(null),
    [error, setError] = useState('');
  const canvas = useRef();
  const url = '/api/documents/' + documentId + '/file/' + version._id;
  const isPdf = version.mime === 'application/pdf';
  useEffect(() => {
    setPage(1);
    setCount(1);
    setPdf(null);
    setError('');
    if (!isPdf) {
      if (version.mime === 'image/tiff')
        fetch(url + '?info=true')
          .then((r) => r.json())
          .then((r) => setCount(r.pages || 1))
          .catch(() => {});
      return;
    }
    let cancelled = false;
    const task = pdfjs.getDocument({ url, withCredentials: true });
    task.promise
      .then((doc) => {
        if (cancelled) return;
        setPdf(doc);
        setCount(doc.numPages);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
      task.destroy();
    };
  }, [url, isPdf]);
  useEffect(() => {
    if (!pdf || !canvas.current) return;
    let render,
      cancelled = false;
    pdf
      .getPage(page)
      .then((p) => {
        if (cancelled) return;
        const viewport = p.getViewport({ scale: 1.15 * zoom, rotation });
        const target = canvas.current;
        if (!target) return;
        target.width = viewport.width;
        target.height = viewport.height;
        render = p.render({ canvasContext: target.getContext('2d'), viewport });
        return render.promise;
      })
      .catch((e) => {
        if (e.name !== 'RenderingCancelledException') setError(e.message);
      });
    return () => {
      cancelled = true;
      render?.cancel();
    };
  }, [pdf, page, zoom, rotation]);
  return (
    <section className="scan-panel">
      <div className="scan-tools">
        <div className="actions">
          <button
            className="icon-button"
            aria-label="Zoom out"
            onClick={() => setZoom(Math.max(0.4, zoom - 0.2))}
          >
            <ZoomOut size={18} />
          </button>
          <span className="mono">{Math.round(zoom * 100)}%</span>
          <button
            className="icon-button"
            aria-label="Zoom in"
            onClick={() => setZoom(Math.min(3, zoom + 0.2))}
          >
            <ZoomIn size={18} />
          </button>
          <button
            className="icon-button"
            aria-label="Rotate scan"
            onClick={() => setRotation((rotation + 90) % 360)}
          >
            <RotateCw size={18} />
          </button>
        </div>
        <a
          className="button icon-button"
          title="Download original"
          aria-label="Download original"
          href={url + '?download=true'}
        >
          <Download size={18} />
        </a>
      </div>
      <ErrorNotice message={error} />
      <div className="scan-canvas">
        {isPdf ? (
          <canvas ref={canvas} aria-label={'Scan page ' + page} />
        ) : (
          <img
            src={url + (version.mime === 'image/tiff' ? '?preview=true&page=' + (page - 1) : '')}
            alt={version.filename}
            style={{
              transform: 'rotate(' + rotation + 'deg)',
              width: Math.round(zoom * 100) + '%',
            }}
            onError={() =>
              setError('Preview unavailable. Download the original to inspect this file.')
            }
          />
        )}
      </div>
      <div className="scan-pagination">
        <button
          className="icon-button"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeft size={18} />
        </button>
        <span>
          Page {page}
          {' of ' + count}
        </span>
        <button
          className="icon-button"
          aria-label="Next page"
          disabled={page >= count}
          onClick={() => setPage(page + 1)}
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </section>
  );
}
