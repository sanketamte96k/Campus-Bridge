import { Download, X } from 'lucide-react';
import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { Button } from './Button';

interface PdfPreviewModalProps {
  isOpen: boolean;
  fileName: string;
  previewUrl: string | null;
  onDownload?: () => void;
  onClose: () => void;
}

export function PdfPreviewModal({
  isOpen,
  fileName,
  previewUrl,
  onDownload,
  onClose,
}: PdfPreviewModalProps): ReactElement | null {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !previewUrl) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-preview-title"
    >
      <div className="flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-line bg-white shadow-lg">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h2
              id="pdf-preview-title"
              className="truncate text-sm font-bold text-ink sm:text-base"
            >
              {fileName}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onDownload && (
              <Button
                variant="secondary"
                onClick={onDownload}
                className="gap-1.5 px-3 py-1.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </Button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="rounded-md p-1.5 text-ink/70 hover:bg-paper hover:text-ink focus:outline-none focus:ring-2 focus:ring-brand/30"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-paper/50 p-2 sm:p-4">
          <iframe
            src={previewUrl}
            title={`Resume preview: ${fileName}`}
            className="h-full w-full rounded border border-line bg-white"
          />
        </div>
      </div>
    </div>
  );
}
