import React, { useRef, useState } from 'react';
import {
  Paperclip,
  X,
  FileText,
  Image as ImageIcon,
  Download,
  ExternalLink,
  Trash2,
  Loader2,
  AlertCircle
} from 'lucide-react';
import {
  ACCEPTED_ATTACHMENT_TYPES,
  AttachmentMeta,
  SelectedAttachmentFile,
  MAX_ATTACHMENTS_PER_UPLOAD,
  formatFileSize,
  openOrDownloadAttachment,
  validateSelectedFiles
} from '../../utils/fileUpload';

interface AttachmentUploaderProps {
  files: SelectedAttachmentFile[];
  onChange: (next: SelectedAttachmentFile[]) => void;
  maxFiles?: number;
  label?: string;
  compact?: boolean;
  disabled?: boolean;
}

export const AttachmentUploader: React.FC<AttachmentUploaderProps> = ({
  files,
  onChange,
  maxFiles = MAX_ATTACHMENTS_PER_UPLOAD,
  label = 'Attach Documents',
  compact = false,
  disabled = false
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSelectFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files;
    if (!picked || picked.length === 0) return;
    setError(null);
    try {
      const parsed = validateSelectedFiles(picked, files.length, maxFiles);
      onChange([...files, ...parsed]);
    } catch (err: any) {
      setError(err?.message || 'Unable to attach selected file(s).');
    } finally {
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleRemove = (index: number) => {
    setError(null);
    onChange(files.filter((_, i) => i !== index));
  };

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!compact && (
          <label className="block font-bold text-slate-700 uppercase tracking-wider text-[10px]">
            <Paperclip className="w-3 h-3 inline mr-1 -mt-0.5 text-slate-400" />
            {label}
          </label>
        )}
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={ACCEPTED_ATTACHMENT_TYPES}
            disabled={disabled || files.length >= maxFiles}
            onChange={handleSelectFiles}
            className="hidden"
          />
          <button
            type="button"
            disabled={disabled || files.length >= maxFiles}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold disabled:opacity-50"
          >
            <Paperclip className="w-3 h-3 text-blue-600" />
            <span>{compact ? label : 'Choose Files'}</span>
            {files.length > 0 && (
              <span className="text-[10px] text-slate-400 font-mono">
                ({files.length}/{maxFiles})
              </span>
            )}
          </button>
          {!compact && (
            <span className="text-[10px] text-slate-400">
              Max {maxFiles} files, 5 MB each (PDF, Images, Docs, Excel)
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-rose-50 border border-rose-200 text-rose-700 text-[11px]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {files.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {files.map((file, idx) => (
            <div
              key={`${file.fileName}-${idx}`}
              className="inline-flex items-center gap-1.5 px-2 py-1 bg-blue-50/70 border border-blue-200 text-[11px] text-slate-800 max-w-full"
            >
              {file.mimeType.startsWith('image/') ? (
                <ImageIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              )}
              <span className="truncate max-w-[180px] font-medium" title={file.fileName}>
                {file.fileName}
              </span>
              <span className="text-[10px] text-slate-500 shrink-0">
                ({formatFileSize(file.fileSize)})
              </span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => handleRemove(idx)}
                className="text-slate-400 hover:text-rose-600 ml-0.5 shrink-0"
                title="Remove file"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface AttachmentListProps {
  attachments?: AttachmentMeta[] | null;
  getDownloadUrl: (att: AttachmentMeta) => string;
  canDelete?: (att: AttachmentMeta) => boolean;
  onDelete?: (att: AttachmentMeta) => void;
  deletingId?: string | null;
  compact?: boolean;
}

export const AttachmentList: React.FC<AttachmentListProps> = ({
  attachments,
  getDownloadUrl,
  canDelete,
  onDelete,
  deletingId = null,
  compact = false
}) => {
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!attachments || attachments.length === 0) return null;

  const handleOpen = async (att: AttachmentMeta, forceDownload: boolean) => {
    setError(null);
    setLoadingId(att.id);
    try {
      await openOrDownloadAttachment(getDownloadUrl(att), att.fileName, forceDownload);
    } catch (err: any) {
      setError(
        err?.response?.data?.message || err?.message || 'Unable to open document.'
      );
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
      {error && (
        <div className="flex items-center gap-1.5 px-2 py-1 bg-rose-50 border border-rose-200 text-rose-700 text-[10px]">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {attachments.map((att) => {
          const isLoading = loadingId === att.id;
          const isDeleting = deletingId === att.id;
          const isImage = att.mimeType?.startsWith('image/');
          const isPreviewable =
            isImage ||
            att.mimeType === 'application/pdf' ||
            att.mimeType === 'text/plain' ||
            att.mimeType === 'text/csv';

          return (
            <div
              key={att.id}
              className="inline-flex items-center gap-1.5 px-2 py-1 bg-white border border-slate-200 text-[11px] text-slate-700 shadow-2xs max-w-full"
            >
              {isImage ? (
                <ImageIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              )}
              <button
                type="button"
                disabled={isLoading}
                onClick={() => handleOpen(att, !isPreviewable)}
                className="font-medium text-slate-800 hover:text-blue-700 hover:underline truncate max-w-[180px] text-left"
                title={`${att.fileName} (${formatFileSize(att.fileSize)})`}
              >
                {att.fileName}
              </button>
              <span className="text-[10px] text-slate-400 shrink-0">
                {formatFileSize(att.fileSize)}
              </span>

              {isPreviewable && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleOpen(att, false)}
                  className="text-slate-400 hover:text-blue-600 shrink-0"
                  title="Open / Preview"
                >
                  {isLoading ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <ExternalLink className="w-3 h-3" />
                  )}
                </button>
              )}

              <button
                type="button"
                disabled={isLoading}
                onClick={() => handleOpen(att, true)}
                className="text-slate-400 hover:text-blue-600 shrink-0"
                title="Download"
              >
                {isLoading && !isPreviewable ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Download className="w-3 h-3" />
                )}
              </button>

              {onDelete && (!canDelete || canDelete(att)) && (
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => onDelete(att)}
                  className="text-slate-400 hover:text-rose-600 shrink-0 ml-0.5"
                  title="Remove Document"
                >
                  {isDeleting ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Trash2 className="w-3 h-3" />
                  )}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
