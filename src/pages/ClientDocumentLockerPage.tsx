import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Folder,
  HardDrive,
  LayoutGrid,
  List,
  Loader2,
  RefreshCw,
  Search,
  X
} from 'lucide-react';
import { api } from '../services/api';

interface BreadcrumbNode {
  id: string | null;
  name: string;
}

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const ClientDocumentLockerPage: React.FC = () => {
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [search, setSearch] = useState('');
  const [folderStack, setFolderStack] = useState<BreadcrumbNode[]>([{ id: null, name: 'All Documents' }]);
  const [previewItem, setPreviewItem] = useState<any | null>(null);
  const [frameKey, setFrameKey] = useState(0);

  const activeFolderId = folderStack[folderStack.length - 1]?.id || null;

  const lockerQuery = useQuery({
    queryKey: ['clientDocumentLocker', activeFolderId],
    queryFn: async () => {
      const qs = activeFolderId ? `?folderId=${encodeURIComponent(activeFolderId)}` : '';
      return (await api.get(`/client/document-locker${qs}`)).data.data;
    }
  });

  const data = lockerQuery.data;
  const items: any[] = data?.items || [];

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => String(item.name || '').toLowerCase().includes(q));
  }, [items, search]);

  if (lockerQuery.isLoading) {
    return (
      <div className="p-16 text-center bg-white border border-slate-200">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600 mx-auto mb-2" />
        <p className="text-xs text-slate-500">Loading your Document Locker...</p>
      </div>
    );
  }

  if (lockerQuery.isError) {
    return (
      <div className="bg-white border border-rose-200 p-8 text-center space-y-3 text-xs">
        <p className="font-bold text-rose-700">Unable to load Document Locker.</p>
        <button
          onClick={() => lockerQuery.refetch()}
          className="px-3 py-1.5 border border-slate-300 bg-white text-slate-700 font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data?.configured) {
    return (
      <div className="bg-white border border-slate-200 p-12 text-center space-y-2.5">
        <HardDrive className="w-10 h-10 text-slate-300 mx-auto" />
        <h2 className="text-sm font-bold text-slate-900">Document Locker Not Linked Yet</h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          No Google Drive folder link has been added to your account yet. Please contact your Administrator to link your shared Google Drive folder.
        </p>
      </div>
    );
  }

  const embedUrl =
    data.kind === 'FILE'
      ? data.previewUrl
      : viewMode === 'grid'
        ? data.embedGridUrl
        : data.embedListUrl;

  const handleOpenFolder = (folder: any) => {
    setSearch('');
    setFolderStack((prev) => [...prev, { id: folder.id, name: folder.name }]);
  };

  const handleCrumbClick = (idx: number) => {
    setSearch('');
    setFolderStack((prev) => prev.slice(0, idx + 1));
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
            <HardDrive className="w-3.5 h-3.5" />
            <span>Google Drive Connected</span>
          </span>

          {data.mode === 'API' && (
            <div className="flex flex-wrap items-center gap-1 text-xs">
              {folderStack.map((node, idx) => (
                <React.Fragment key={`${node.id || 'root'}-${idx}`}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                  <button
                    onClick={() => handleCrumbClick(idx)}
                    className={`px-2 py-0.5 border text-[11px] font-semibold ${
                      idx === folderStack.length - 1
                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {node.name}
                  </button>
                </React.Fragment>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.mode === 'API' && (
            <div className="relative min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search files..."
                className="w-full pl-8 pr-3 py-1.5 border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
              />
            </div>
          )}

          {data.kind !== 'FILE' && (
            <div className="inline-flex border border-slate-200 bg-slate-50">
              <button
                onClick={() => setViewMode('list')}
                className={`px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 ${
                  viewMode === 'list' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
                title="List View"
              >
                <List className="w-3.5 h-3.5" />
                <span>List</span>
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1 ${
                  viewMode === 'grid' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
                title="Grid View"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Grid</span>
              </button>
            </div>
          )}

          <button
            onClick={() => {
              setFrameKey((k) => k + 1);
              lockerQuery.refetch();
            }}
            className="px-2.5 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1"
            title="Refresh Files"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${lockerQuery.isFetching ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {data.openUrl && (
            <a
              href={data.openUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <span>Open in Google Drive</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>

      {/* Mode 1: Native API List/Grid when GOOGLE_DRIVE_API_KEY is configured */}
      {data.mode === 'API' ? (
        filteredItems.length === 0 ? (
          <div className="bg-white border border-slate-200 p-10 text-center text-xs text-slate-500">
            {items.length === 0
              ? 'This Google Drive folder is currently empty.'
              : 'No files or folders match your search.'}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {filteredItems.map((item: any) => (
              <div
                key={item.id}
                onClick={() => (item.isFolder ? handleOpenFolder(item) : setPreviewItem(item))}
                className="bg-white border border-slate-200 hover:border-blue-400 p-3.5 cursor-pointer transition-colors flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-2.5">
                  {item.isFolder ? (
                    <Folder className="w-7 h-7 text-amber-500 shrink-0" />
                  ) : item.iconLink ? (
                    <img src={item.iconLink} alt="" className="w-6 h-6 shrink-0 mt-0.5" />
                  ) : (
                    <FileText className="w-6 h-6 text-blue-600 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 break-words line-clamp-2">{item.name}</p>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {item.isFolder ? 'Folder' : formatBytes(item.size)}
                      {item.modifiedTime
                        ? ` • ${new Date(item.modifiedTime).toLocaleDateString('en-IN')}`
                        : ''}
                    </p>
                  </div>
                </div>

                {!item.isFolder && (
                  <div
                    className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2 text-[11px]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {item.previewUrl && (
                      <button
                        onClick={() => setPreviewItem(item)}
                        className="px-2 py-1 border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold flex items-center gap-1"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Preview</span>
                      </button>
                    )}
                    {item.webContentLink && (
                      <a
                        href={item.webContentLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1 bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 font-semibold flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" />
                        <span>Download</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Size</th>
                  <th className="py-2.5 px-3">Last Modified</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item: any) => (
                  <tr
                    key={item.id}
                    onClick={() => (item.isFolder ? handleOpenFolder(item) : setPreviewItem(item))}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2 font-semibold text-slate-900">
                        {item.isFolder ? (
                          <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                        ) : item.iconLink ? (
                          <img src={item.iconLink} alt="" className="w-4 h-4 shrink-0" />
                        ) : (
                          <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                        )}
                        <span>{item.name}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-500">
                      {item.isFolder ? 'Folder' : formatBytes(item.size)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500">
                      {item.modifiedTime
                        ? new Date(item.modifiedTime).toLocaleDateString('en-IN')
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5">
                        {item.isFolder ? (
                          <button
                            onClick={() => handleOpenFolder(item)}
                            className="px-2 py-1 border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-blue-700"
                          >
                            Open Folder
                          </button>
                        ) : (
                          <>
                            {item.previewUrl && (
                              <button
                                onClick={() => setPreviewItem(item)}
                                className="px-2 py-1 border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1"
                              >
                                <Eye className="w-3 h-3" />
                                <span>Preview</span>
                              </button>
                            )}
                            {item.webContentLink && (
                              <a
                                href={item.webContentLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2 py-1 border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[11px] font-semibold text-blue-700 inline-flex items-center gap-1"
                              >
                                <Download className="w-3 h-3" />
                                <span>Download</span>
                              </a>
                            )}
                            {item.webViewLink && (
                              <a
                                href={item.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2 py-1 border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-600 inline-flex items-center gap-1"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        /* Mode 2: Official Embedded Google Drive Folder / File View (works with zero API key) */
        <div className="bg-white border border-slate-200 overflow-hidden">
          {embedUrl ? (
            <iframe
              key={`${embedUrl}-${frameKey}`}
              src={embedUrl}
              title="Client Document Locker"
              className="w-full h-[620px] border-0 bg-white"
            />
          ) : (
            <div className="p-10 text-center text-xs text-slate-500">
              Preview unavailable inline. Use <strong>Open in Google Drive</strong> above.
            </div>
          )}
          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              Files are synced directly from your linked Google Drive. Folder access must be shared as{' '}
              <strong>Anyone with the link (Viewer)</strong> for inline display.
            </span>
            {data.openUrl && (
              <a
                href={data.openUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-blue-700 hover:underline"
              >
                Having trouble viewing? Open in Google Drive →
              </a>
            )}
          </div>
        </div>
      )}

      {/* Inline File Preview Modal (API mode) */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="bg-white w-full max-w-4xl border border-slate-300 shadow-2xl flex flex-col h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 truncate">{previewItem.name}</span>
              <div className="flex items-center gap-2">
                {previewItem.webViewLink && (
                  <a
                    href={previewItem.webViewLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 border border-slate-200 bg-white text-[11px] font-semibold text-blue-700 flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Open Tab</span>
                  </a>
                )}
                <button
                  onClick={() => setPreviewItem(null)}
                  className="p-1 text-slate-500 hover:text-slate-900"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <iframe
              src={previewItem.previewUrl}
              title={previewItem.name}
              className="w-full flex-1 border-0"
            />
          </div>
        </div>
      )}
    </div>
  );
};
