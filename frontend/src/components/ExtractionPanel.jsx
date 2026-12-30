import React, { useState } from 'react';
import {
  Braces,
  Plus,
  X,
  Play,
  RefreshCw,
  AlertCircle,
  Copy,
  Check,
  Clock,
  FileCode2,
} from 'lucide-react';
import { extractStructuredData } from '../utils/api';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PRESET_FIELDS = ['invoice_number', 'date', 'vendor_name', 'total_amount', 'summary'];

export default function ExtractionPanel({
  backendUrl,
  documents,
  documentId,
  onDocumentIdChange,
}) {
  const [fieldInput, setFieldInput] = useState('');
  const [fields, setFields] = useState(['invoice_number', 'date', 'total_amount']);
  const [isExtracting, setIsExtracting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState(null);
  const [copiedJson, setCopiedJson] = useState(false);

  const addField = (raw) => {
    const cleaned = raw.trim();
    if (!cleaned) return;
    const parts = cleaned
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    setFields((prev) => Array.from(new Set([...prev, ...parts])));
    setFieldInput('');
  };

  const removeField = (target) => {
    setFields((prev) => prev.filter((f) => f !== target));
  };

  const handleExtract = async (e) => {
    e.preventDefault();
    const trimmedId = documentId.trim();
    if (!UUID_REGEX.test(trimmedId)) {
      setErrorMsg('Please enter a valid Document UUID (e.g. from an uploaded PDF).');
      return;
    }

    setErrorMsg('');
    setIsExtracting(true);
    setResult(null);

    try {
      const data = await extractStructuredData(backendUrl, {
        document_id: trimmedId,
        fields_to_extract: fields,
      });
      setResult(data);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsExtracting(false);
    }
  };

  const handleCopyJson = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(result.extracted_data, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Extraction Form */}
      <section className="lg:col-span-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-sm space-y-5">
        <div>
          <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-yellow-400/20 dark:bg-yellow-400/15 text-yellow-700 dark:text-yellow-400">
              <Braces className="w-4 h-4" />
            </span>
            Structured IDP Extraction
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Extract structured JSON fields from an indexed document via{' '}
            <code className="text-yellow-700 dark:text-yellow-400 font-mono">/api/v1/idp/extract</code>.
          </p>
        </div>

        <form onSubmit={handleExtract} className="space-y-4">
          {/* Quick select from session uploads */}
          {documents.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                Quick Select Uploaded Document
              </label>
              <select
                value={documents.some((d) => d.ID === documentId) ? documentId : ''}
                onChange={(e) => onDocumentIdChange(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-yellow-500 dark:focus:border-yellow-400"
              >
                <option value="">-- Choose from session uploads --</option>
                {documents.map((doc) => (
                  <option key={doc.ID} value={doc.ID}>
                    {doc.file_name} ({doc.ID.slice(0, 8)}...)
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Manual UUID input */}
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
              Document UUID
            </label>
            <input
              type="text"
              value={documentId}
              onChange={(e) => {
                onDocumentIdChange(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="00000000-0000-0000-0000-000000000000"
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-xs font-mono text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-yellow-500 dark:focus:border-yellow-400"
            />
          </div>

          {/* Fields to extract */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Target Fields <span className="text-zinc-400">(leave empty for auto-extract)</span>
              </label>
              {fields.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFields([])}
                  className="text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            <div className="flex gap-2 mb-2.5">
              <input
                type="text"
                value={fieldInput}
                onChange={(e) => setFieldInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addField(fieldInput);
                  }
                }}
                placeholder="Add field (e.g. due_date, tax_id)"
                className="flex-1 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-yellow-500 dark:focus:border-yellow-400"
              />
              <button
                type="button"
                onClick={() => addField(fieldInput)}
                className="px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 hover:border-yellow-400 text-zinc-800 dark:text-zinc-200 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 mb-3">
              {fields.map((field) => (
                <span
                  key={field}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-yellow-100 dark:bg-yellow-400/15 text-yellow-900 dark:text-yellow-300 border border-yellow-300 dark:border-yellow-400/30"
                >
                  <span>{field}</span>
                  <button
                    type="button"
                    onClick={() => removeField(field)}
                    className="hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                    aria-label={`Remove ${field}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-zinc-400">Presets:</span>
              {PRESET_FIELDS.filter((p) => !fields.includes(p)).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => addField(preset)}
                  className="text-[11px] px-2 py-0.5 rounded-md border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:border-yellow-400 hover:text-yellow-700 dark:hover:text-yellow-300 cursor-pointer"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={!documentId.trim() || isExtracting}
            className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold bg-yellow-400 hover:bg-yellow-300 active:bg-yellow-500 disabled:opacity-45 disabled:cursor-not-allowed text-zinc-950 shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {isExtracting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Extracting JSON...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>Run Extraction</span>
              </>
            )}
          </button>
        </form>

        {errorMsg && (
          <div className="p-3.5 rounded-xl border bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/25 text-red-800 dark:text-red-300 text-xs flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="break-words leading-relaxed">{errorMsg}</span>
          </div>
        )}
      </section>

      {/* Output Viewer */}
      <section className="lg:col-span-7 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm flex flex-col min-h-[460px]">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileCode2 className="w-4 h-4 text-yellow-700 dark:text-yellow-400" />
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Extracted JSON Output
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {result?.latency_ms !== undefined && (
              <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                <Clock className="w-3.5 h-3.5 text-yellow-600 dark:text-yellow-400" />
                {result.latency_ms} ms
              </span>
            )}
            {result && (
              <button
                type="button"
                onClick={handleCopyJson}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-yellow-400 cursor-pointer"
              >
                {copiedJson ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy JSON</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 p-5 overflow-auto bg-zinc-50/60 dark:bg-zinc-950/60 rounded-b-2xl">
          {result ? (
            <pre className="text-xs font-mono leading-relaxed text-zinc-900 dark:text-yellow-100 whitespace-pre-wrap break-words">
              {JSON.stringify(result.extracted_data, null, 2)}
            </pre>
          ) : (
            <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center px-6">
              <div className="w-11 h-11 rounded-2xl bg-yellow-400/15 text-yellow-700 dark:text-yellow-400 flex items-center justify-center mb-3">
                <Braces className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                No extraction output yet
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-sm">
                Select an uploaded document UUID, specify the target fields, and run extraction to inspect structured JSON results.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
