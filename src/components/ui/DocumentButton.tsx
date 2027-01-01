import { Download, FileText, Loader2 } from "lucide-react";
import type { HomeworkDocument } from "../../types/school";
import { formatFileSize } from "../../lib/utils";

interface DocumentButtonProps {
  doc: HomeworkDocument;
  downloading: boolean;
  disabled?: boolean;
  onDownload: () => void;
}

/** Pièce jointe téléchargeable (cahier de textes, contenu de séance). */
export function DocumentButton({ doc, downloading, disabled = false, onDownload }: DocumentButtonProps) {
  return (
    <button
      type="button"
      onClick={onDownload}
      disabled={disabled}
      className="inline-flex max-w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12px] font-semibold text-slate-600 transition-colors hover:border-brand-200 hover:text-brand-700 disabled:opacity-60"
      title={`Télécharger ${doc.libelle}`}
    >
      <FileText className="h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden="true" />
      <span className="max-w-[220px] truncate">{doc.libelle}</span>
      {doc.taille ? (
        <span className="hidden text-[10.5px] font-medium text-slate-400 sm:inline">{formatFileSize(doc.taille)}</span>
      ) : null}
      {downloading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <Download className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
      )}
    </button>
  );
}
