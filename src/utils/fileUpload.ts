import { api } from '../services/api';

export interface SelectedAttachmentFile {
  file: File;
  fileName: string;
  mimeType: string;
  fileSize: number;
}

export type AttachmentPayload = SelectedAttachmentFile;

export interface AttachmentMeta {
  id: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  filePath?: string;
  storageProvider?: string;
  uploadedById?: string;
  commentId?: string | null;
  createdAt?: string;
  uploadedBy?: {
    id: string;
    firstName: string;
    lastName?: string | null;
    email?: string;
  } | null;
}

export const MAX_ATTACHMENTS_PER_UPLOAD = 5;
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
export const ACCEPTED_ATTACHMENT_TYPES =
  '.pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.xls,.xlsx,.csv,.txt';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'text/plain',
  'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
]);

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function inferMimeType(file: File): string {
  if (file.type && ALLOWED_MIME_TYPES.has(file.type)) {
    return file.type;
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.txt')) return 'text/plain';
  if (lower.endsWith('.csv')) return 'text/csv';
  if (lower.endsWith('.doc')) return 'application/msword';
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (lower.endsWith('.xls')) return 'application/vnd.ms-excel';
  if (lower.endsWith('.xlsx')) {
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }
  return file.type || 'application/octet-stream';
}

export function validateSelectedFiles(
  fileList: FileList | File[],
  existingCount = 0,
  maxCount = MAX_ATTACHMENTS_PER_UPLOAD
): SelectedAttachmentFile[] {
  const files = Array.from(fileList);
  if (files.length === 0) return [];

  if (existingCount + files.length > maxCount) {
    throw new Error(`Maximum ${maxCount} documents can be attached at a time.`);
  }

  const results: SelectedAttachmentFile[] = [];
  for (const file of files) {
    const mimeType = inferMimeType(file);
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new Error(
        `"${file.name}" has an unsupported format. Allowed: PDF, PNG, JPG, WEBP, GIF, DOC, DOCX, XLS, XLSX, CSV, TXT.`
      );
    }
    if (file.size === 0) {
      throw new Error(`"${file.name}" is empty.`);
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      throw new Error(`"${file.name}" exceeds the 5 MB file size limit.`);
    }
    results.push({
      file,
      fileName: file.name,
      mimeType,
      fileSize: file.size
    });
  }

  return results;
}

export function buildMultipartFormData(
  fields: Record<string, unknown>,
  files: SelectedAttachmentFile[]
): FormData {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value === undefined) return;
    if (value === null) {
      formData.append(key, '');
    } else if (typeof value === 'boolean') {
      formData.append(key, value ? 'true' : 'false');
    } else {
      formData.append(key, String(value));
    }
  });
  files.forEach((f) => {
    formData.append('files', f.file, f.fileName);
  });
  return formData;
}

export async function openOrDownloadAttachment(
  apiPath: string,
  fallbackFileName: string,
  forceDownload = false
): Promise<void> {
  const metaRes = await api.get(`${apiPath}${forceDownload ? '?download=1' : ''}`);
  const meta = metaRes.data?.data;
  const fileName = meta?.fileName || fallbackFileName || 'document';
  const mimeType = String(meta?.mimeType || '');

  const isPreviewable =
    mimeType.startsWith('image/') ||
    mimeType === 'application/pdf' ||
    mimeType === 'text/plain' ||
    mimeType === 'text/csv';

  // If R2 presigned URL is returned, open/download directly from Cloudflare R2 edge
  if (meta?.downloadUrl) {
    if (!forceDownload && isPreviewable) {
      const win = window.open(meta.downloadUrl, '_blank', 'noopener,noreferrer');
      if (win) return;
    }
    const link = document.createElement('a');
    link.href = meta.downloadUrl;
    link.download = fileName;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  // Fallback for local disk storage: authenticated stream via backend
  const rawRes = await api.get(`${apiPath}?raw=1${forceDownload ? '&download=1' : ''}`, {
    responseType: 'blob'
  });
  const blob =
    rawRes.data instanceof Blob
      ? rawRes.data
      : new Blob([rawRes.data], { type: mimeType || 'application/octet-stream' });
  const objectUrl = URL.createObjectURL(blob);

  if (!forceDownload && isPreviewable) {
    const win = window.open(objectUrl, '_blank', 'noopener,noreferrer');
    if (win) {
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
      return;
    }
  }

  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
}
