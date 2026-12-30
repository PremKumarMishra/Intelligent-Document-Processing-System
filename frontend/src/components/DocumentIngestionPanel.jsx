import React, { useState, useRef } from 'react';
import {
  Upload,
  FileText,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Copy,
  Check,
  Trash2,
  Braces,
  X,
} from 'lucide-react';
import { uploadDocument } from '../utils/api';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** idx).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export default function DocumentIngestionPanel({
  backendUrl,
  documents,
  onDocumentUploaded,
  onClearDocuments,
  onSelectForExtraction,
}) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadStatus, setUploadStatus] = useState(null); // 'uploading' | 'success' | 'error'
  const [uploadMessage, setUploadMessage] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const fileInputRef = useRef(null);

  const validateAndSetFile = (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setSelectedFile(null);
      setUploadStatus('error');
      setUploadMessage('Only PDF files (.pdf) are supported by the ingestion endpoint.');
      return;
    }
    setSelectedFile(file);
    setUploadStatus(null);
    setUploadMessage('');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    validateAndSetFile(file);
  };

  const handleFileUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile || uploadStatus === 'uploading') return;

    setUploadStatus('uploading');
    setUploadMessage('Parsing pages, generating embeddings, and indexing into pgvector...');

    try {
      const doc = await uploadDocument(backendUrl, selectedFile);
      onDocumentUploaded(doc);
      setUploadStatus('success');
      setUploadMessage(`Indexed "${doc.file_name}" (ID: ${doc.ID})`);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setUploadStatus('error');
      setUploadMessage(err.message);
    }
  };

  const handleCopyId = async (id) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  return (
    <div className="space-y-5">
      {/* Upload Card */}
      <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-1.5">
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-yellow-400/20 dark:bg-yellow-400/15 text-yellow-700 dark:text-yellow-400">
              <Upload className="w-4 h-4" />
            </span>
            Document Ingestion
          </h2>
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-yellow-100 dark:bg-yellow-400/10 text-yellow-800 dark:text-yellow-300 border border-yellow-300/70 dark:border-yellow-400/25">
            PDF Only
          </span>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
          Upload PDF documents to chunk, embed, and index via{' '}
          <code className="text-yellow-700 dark:text-yellow-400 font-mono">/api/v1/documents/upload</code>.
        </p>

        <form onSubmit={handleFileUpload} className="space-y-3.5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
              isDragging
                ? 'border-yellow-500 bg-yellow-50 dark:bg-yellow-400/10'
                : 'border-zinc-300 dark:border-zinc-700 hover:border-yellow-500/80 dark:hover:border-yellow-400/60 bg-zinc-50 dark:bg-zinc-950/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => validateAndSetFile(e.target.files?.[0])}
              className="hidden"
            />
            <div className="w-10 h-10 mx-auto mb-2.5 rounded-xl bg-yellow-400/20 dark:bg-yellow-400/10 flex items-center justify-center text-yellow-700 dark:text-yellow-400">
              <FileText className="w-5 h-5" />
            </div>
            {selectedFile ? (
              <div className="space-y-1">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate px-2">
                  {selectedFile.name}
                </p>
                <div className="inline-flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span>{formatBytes(selectedFile.size)}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="inline-flex items-center gap-0.5 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                    title="Clear file"
                  >
                    <X className="w-3.5 h-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  <span className="text-yellow-700 dark:text-yellow-400 underline underline-offset-2">
                    Choose a PDF
                  </span>{' '}
                  or drag &amp; drop
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Text-extractable PDF documents
                </p>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={!selectedFile || uploadStatus === 'uploading'}
            className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold bg-yellow-400 hover:bg-yellow-300 active:bg-yellow-500 disabled:opacity-45 disabled:cursor-not-allowed text-zinc-950 shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {uploadStatus === 'uploading' ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Indexing Document...</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>Upload &amp; Index PDF</span>
              </>
            )}
          </button>
        </form>

        {uploadStatus && (
          <div
            className={`mt-4 p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
              uploadStatus === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/25 text-emerald-800 dark:text-emerald-300'
                : uploadStatus === 'error'
                  ? 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/25 text-red-800 dark:text-red-300'
                  : 'bg-yellow-50 dark:bg-yellow-400/10 border-yellow-200 dark:border-yellow-400/25 text-yellow-900 dark:text-yellow-200'
            }`}
          >
            {uploadStatus === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />}
            {uploadStatus === 'error' && <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
            {uploadStatus === 'uploading' && <RefreshCw className="w-4 h-4 shrink-0 animate-spin mt-0.5" />}
            <span className="break-words leading-relaxed">{uploadMessage}</span>
          </div>
        )}
      </section>

      {/* Indexed Documents History */}
      <section className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
            Session Documents ({documents.length})
          </h3>
          {documents.length > 0 && (
            <button
              type="button"
              onClick={onClearDocuments}
              className="text-xs text-zinc-500 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>

        {documents.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 py-3 text-center border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl">
            Uploaded PDFs will appear here with their Document UUIDs for quick extraction.
          </p>
        ) : (
          <ul className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {documents.map((doc) => (
              <li
                key={doc.ID}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/70 p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {doc.file_name}
                    </p>
                    <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                      {doc.ID}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyId(doc.ID)}
                    className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-yellow-400 hover:text-yellow-700 dark:hover:text-yellow-400 transition-colors shrink-0 cursor-pointer"
                    title="Copy Document UUID"
                  >
                    {copiedId === doc.ID ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectForExtraction(doc.ID)}
                  className="w-full py-1.5 px-2.5 rounded-lg text-xs font-medium bg-yellow-400/15 hover:bg-yellow-400/25 text-yellow-800 dark:text-yellow-300 border border-yellow-400/30 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Braces className="w-3.5 h-3.5" />
                  <span>Extract Structured Fields</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
