import React, { useState, useEffect, useCallback } from 'react';
import {
  Brain,
  Sun,
  Moon,
  RefreshCw,
  MessageSquare,
  Braces,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  getInitialBackendUrl,
  checkBackendHealth,
} from './utils/api';
import DocumentIngestionPanel from './components/DocumentIngestionPanel';
import RagChatPanel from './components/RagChatPanel';
import ExtractionPanel from './components/ExtractionPanel';

export default function App() {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('rag_theme');
    return saved === 'light' || saved === 'dark' ? saved : 'dark';
  });

  const [activeView, setActiveView] = useState('rag'); // 'rag' | 'extract'
  const backendUrl = getInitialBackendUrl();

  const [healthState, setHealthState] = useState({
    status: 'checking', // 'checking' | 'online' | 'offline'
    system: '',
    error: '',
  });

  const [documents, setDocuments] = useState(() => {
    try {
      const saved = localStorage.getItem('rag_session_documents');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [extractionDocId, setExtractionDocId] = useState('');

  // Sync dark/light class onto <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('rag_theme', theme);
  }, [theme]);

  // Persist session documents
  useEffect(() => {
    try {
      localStorage.setItem('rag_session_documents', JSON.stringify(documents));
    } catch {
      // Ignore storage quota issues
    }
  }, [documents]);

  const verifyHealth = useCallback(async (targetUrl) => {
    setHealthState((prev) => ({ ...prev, status: 'checking', error: '' }));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const data = await checkBackendHealth(targetUrl, controller.signal);
      if (!controller.signal.aborted) {
        setHealthState({
          status: data?.status === 'online' ? 'online' : 'offline',
          system: data?.system || 'FastAPI RAG Backend',
          error: '',
        });
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setHealthState({
          status: 'offline',
          system: '',
          error: err.name === 'AbortError' ? 'Connection timed out' : err.message,
        });
      }
    } finally {
      clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    checkBackendHealth(backendUrl, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setHealthState({
            status: data?.status === 'online' ? 'online' : 'offline',
            system: data?.system || 'FastAPI RAG Backend',
            error: '',
          });
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setHealthState({
            status: 'offline',
            system: '',
            error: err.name === 'AbortError' ? 'Connection timed out' : err.message,
          });
        }
      })
      .finally(() => clearTimeout(timer));

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [backendUrl]);

  const handleDocumentUploaded = (doc) => {
    setDocuments((prev) => [doc, ...prev.filter((d) => d.ID !== doc.ID)]);
  };

  const handleSelectForExtraction = (docId) => {
    setExtractionDocId(docId);
    setActiveView('extract');
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 transition-colors selection:bg-yellow-400 selection:text-zinc-950">
      {/* Header */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-white/90 dark:bg-zinc-950/90 border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-yellow-400 text-zinc-950 shadow-sm shrink-0">
              <Brain className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-base sm:text-lg tracking-tight text-zinc-950 dark:text-white truncate">
                Enterprise RAG <span className="text-yellow-600 dark:text-yellow-400">&amp; IDP</span>
              </h1>
              <p className="hidden sm:block text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {healthState.system || 'Hybrid Vector Search & Document Intelligence'}
              </p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setActiveView('rag')}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors inline-flex items-center gap-2 cursor-pointer ${
                activeView === 'rag'
                  ? 'bg-yellow-400 text-zinc-950 font-semibold shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>RAG Workspace</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('extract')}
              className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors inline-flex items-center gap-2 cursor-pointer ${
                activeView === 'extract'
                  ? 'bg-yellow-400 text-zinc-950 font-semibold shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
              }`}
            >
              <Braces className="w-4 h-4" />
              <span>Structured Extraction</span>
            </button>
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {/* Live Health Pill */}
            <button
              type="button"
              onClick={() => verifyHealth(backendUrl)}
              title={
                healthState.status === 'online'
                  ? `Connected to ${backendUrl} (click to re-check)`
                  : healthState.error || `Cannot reach ${backendUrl} (click to retry)`
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                healthState.status === 'online'
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/25'
                  : healthState.status === 'checking'
                    ? 'bg-yellow-50 dark:bg-yellow-400/10 text-yellow-800 dark:text-yellow-300 border-yellow-300 dark:border-yellow-400/25'
                    : 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 border-red-200 dark:border-red-500/25'
              }`}
            >
              {healthState.status === 'online' && (
                <>
                  <Wifi className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Online</span>
                </>
              )}
              {healthState.status === 'checking' && (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span className="hidden sm:inline">Checking</span>
                </>
              )}
              {healthState.status === 'offline' && (
                <>
                  <WifiOff className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Offline</span>
                </>
              )}
            </button>

            {/* Theme Toggle (Dark / White only) */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to white theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to White Theme' : 'Switch to Dark Theme'}
              className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-yellow-400 hover:border-yellow-400 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Bar */}
        <div className="md:hidden flex border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60">
          <button
            type="button"
            onClick={() => setActiveView('rag')}
            className={`flex-1 py-2.5 text-xs font-semibold border-b-2 flex items-center justify-center gap-1.5 ${
              activeView === 'rag'
                ? 'border-yellow-500 text-yellow-700 dark:text-yellow-400'
                : 'border-transparent text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>RAG Workspace</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('extract')}
            className={`flex-1 py-2.5 text-xs font-semibold border-b-2 flex items-center justify-center gap-1.5 ${
              activeView === 'extract'
                ? 'border-yellow-500 text-yellow-700 dark:text-yellow-400'
                : 'border-transparent text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <Braces className="w-3.5 h-3.5" />
            <span>Extraction</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {activeView === 'rag' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4">
              <DocumentIngestionPanel
                backendUrl={backendUrl}
                documents={documents}
                onDocumentUploaded={handleDocumentUploaded}
                onClearDocuments={() => setDocuments([])}
                onSelectForExtraction={handleSelectForExtraction}
              />
            </div>
            <div className="lg:col-span-8">
              <RagChatPanel backendUrl={backendUrl} />
            </div>
          </div>
        ) : (
          <ExtractionPanel
            backendUrl={backendUrl}
            documents={documents}
            documentId={extractionDocId}
            onDocumentIdChange={setExtractionDocId}
          />
        )}
      </main>

      {/* Minimal Product Footer */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800 py-4 bg-white dark:bg-zinc-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-center text-xs text-zinc-500 dark:text-zinc-400">
          <span>Enterprise RAG &amp; Intelligent Document Processing</span>
        </div>
      </footer>
    </div>
  );
}
