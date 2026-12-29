import {
  AlertTriangle,
  Download,
  Eye,
  FileText,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { DOCUMENT_CATEGORY_LABELS, UI_TEXT } from '../lib/i18n';
import { downloadDataUrl } from '../lib/receiptCanvas';
import {
  formatBytes,
  getStorageUsageInfo,
  processMultipleAttachmentFiles,
  STORAGE_WARN_BYTES,
} from '../lib/storage';
import type { DocumentCategory, Language, TenantDocument } from '../types/rent';
import { DocumentViewerModal } from './DocumentViewerModal';

interface TenantDocumentsSectionProps {
  documents: TenantDocument[];
  lang: Language;
  onAddDocuments: (docs: TenantDocument[]) => void;
  onDeleteDocument: (docId: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'error') => void;
}

const CATEGORIES: DocumentCategory[] = [
  'office_id',
  'agreement',
  'police_verification',
  'nid',
  'other',
];

function getUploadErrorMessage(
  code: '' | 'PDF_TOO_LARGE' | 'UNSUPPORTED_TYPE' | 'QUOTA_EXCEEDED' | 'READ_ERROR',
  t: (typeof UI_TEXT)[Language],
): string {
  if (code === 'PDF_TOO_LARGE') return t.docTooLargePdf;
  if (code === 'UNSUPPORTED_TYPE') return t.docUnsupported;
  if (code === 'QUOTA_EXCEEDED') return t.toastStorageFull;
  return t.toastImageTooLarge;
}

export function TenantDocumentsSection({
  documents,
  lang,
  onAddDocuments,
  onDeleteDocument,
  onNotify,
}: TenantDocumentsSectionProps) {
  const t = UI_TEXT[lang];
  const fileRef = useRef<HTMLInputElement>(null);

  const [category, setCategory] = useState<DocumentCategory>('office_id');
  const [docName, setDocName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [viewerDoc, setViewerDoc] = useState<TenantDocument | null>(null);

  const storageInfo = getStorageUsageInfo();

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    e.target.value = '';
    setError('');
    setUploading(true);
    try {
      const beforeBytes = getStorageUsageInfo().usedBytes;
      const result = await processMultipleAttachmentFiles(files, docName);
      if (result.added.length > 0) {
        const now = Date.now().toString(36);
        const nowIso = new Date().toISOString();
        const newDocs: TenantDocument[] = result.added.map((item, idx) => ({
          id: `doc_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
          name: item.name || DOCUMENT_CATEGORY_LABELS[category][lang],
          category,
          mimeType: item.mimeType,
          sizeBytes: item.sizeBytes,
          dataUrl: item.dataUrl,
          uploadedAt: nowIso,
        }));
        onAddDocuments(newDocs);
        setDocName('');
        const addedBytes = newDocs.reduce((acc, d) => acc + d.dataUrl.length + 300, 0);
        if (result.skippedCount === 0) {
          onNotify(
            newDocs.length === 1
              ? t.docAdded
              : `${newDocs.length} ${t.multiFilesAdded}`,
            'success',
          );
        }
        if (beforeBytes + addedBytes >= STORAGE_WARN_BYTES) {
          onNotify(t.toastStorageWarning, 'info');
        }
      }

      if (result.skippedCount > 0) {
        const detailMsg = getUploadErrorMessage(result.lastErrorCode, t);
        const msg =
          result.added.length > 0
            ? `${result.added.length} ${t.multiFilesAdded}, ${result.skippedCount} ${t.multiFilesSkipped}. ${detailMsg}`
            : `${result.skippedCount} ${t.multiFilesSkipped}. ${detailMsg}`;
        setError(msg);
        onNotify(msg, 'error');
      }
    } catch {
      setError(t.toastImageTooLarge);
      onNotify(t.toastImageTooLarge, 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-[#E5E7EB]">
        <h2 className="text-base font-bold text-[#111827]">{t.documentsTitle}</h2>
        <p className="text-xs text-[#5B6472] mt-0.5">{t.documentsHint}</p>
      </div>

      <div className="px-5 py-4 space-y-4">
        {storageInfo.isHigh && (
          <div className="flex items-start gap-2 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] px-3.5 py-2.5 text-xs text-[#92400E]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
            <span>
              {t.storageHighWarning} ({formatBytes(storageInfo.usedBytes)} / {storageInfo.percent}%)
            </span>
          </div>
        )}

        {/* Upload Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end bg-[#FAFAFB] border border-[#E5E7EB] rounded-lg p-3.5">
          <div className="sm:col-span-4">
            <label className="block text-[11px] font-semibold text-[#374151] mb-1">
              {t.docCategoryLabel}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as DocumentCategory)}
              className="w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#0F5C4D]"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {DOCUMENT_CATEGORY_LABELS[cat][lang]}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-5">
            <label className="block text-[11px] font-semibold text-[#374151] mb-1">
              {t.docNameLabel}
            </label>
            <input
              type="text"
              value={docName}
              onChange={(e) => setDocName(e.target.value)}
              placeholder={DOCUMENT_CATEGORY_LABELS[category][lang]}
              className="w-full rounded-md border border-[#D1D5DB] bg-white px-2.5 py-1.5 text-xs text-[#111827] focus:border-[#0F5C4D]"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-[#0F5C4D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0B463B] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? '...' : t.addDocument}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*,application/pdf,.pdf"
              multiple
              className="hidden"
              onChange={handleFilePick}
            />
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2 text-xs font-medium text-[#B91C1C]">
            {error}
          </div>
        )}

        {/* Attached Documents List */}
        {documents.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#E5E7EB] px-4 py-6 text-center text-xs text-[#6B7280]">
            {t.docEmpty}
          </div>
        ) : (
          <div className="divide-y divide-[#F3F4F6] border border-[#E5E7EB] rounded-lg overflow-hidden">
            {documents.map((doc) => {
              const isPdf = doc.mimeType === 'application/pdf';
              const ext = isPdf ? 'pdf' : 'jpg';
              const downloadName = `${doc.name.replace(/[^a-zA-Z0-9\u0980-\u09FF_-]+/g, '_')}.${ext}`;
              return (
                <div
                  key={doc.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#FAFAFB]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {isPdf ? (
                      <div className="w-10 h-10 rounded-md bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                    ) : (
                      <img
                        src={doc.dataUrl}
                        alt={doc.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-md object-cover border border-[#E5E7EB] shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#111827] truncate">
                        {doc.name}
                      </div>
                      <div className="text-[11px] text-[#6B7280] flex items-center gap-1.5 tabular-nums">
                        <span>{DOCUMENT_CATEGORY_LABELS[doc.category][lang]}</span>
                        <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
                        <span>{isPdf ? 'PDF' : lang === 'bn' ? 'ছবি' : 'Image'}</span>
                        <span aria-hidden="true" className="text-[#D1D5DB]">·</span>
                        <span>{formatBytes(doc.sizeBytes)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setViewerDoc(doc)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5E7EB] bg-white px-2 py-1 text-[11px] font-medium text-[#374151] hover:border-[#0F5C4D] hover:text-[#0F5C4D] cursor-pointer"
                      title={t.docPreview}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t.docPreview}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadDataUrl(doc.dataUrl, downloadName)}
                      className="rounded-md border border-[#E5E7EB] bg-white p-1.5 text-[#374151] hover:border-[#0F5C4D] hover:text-[#0F5C4D] cursor-pointer"
                      title={t.download}
                      aria-label={t.download}
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteDocument(doc.id);
                        onNotify(t.docDeleted, 'info');
                      }}
                      className="rounded-md border border-[#E5E7EB] bg-white p-1.5 text-[#B91C1C] hover:bg-[#FEF2F2] hover:border-[#FECACA] cursor-pointer"
                      title={t.delete}
                      aria-label={t.delete}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {viewerDoc && (
        <DocumentViewerModal
          doc={viewerDoc}
          lang={lang}
          onClose={() => setViewerDoc(null)}
        />
      )}
    </div>
  );
}
