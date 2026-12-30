import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  MessageSquare,
  Square,
  Trash2,
  Copy,
  Check,
  BookOpen,
  Clock,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
} from 'lucide-react';
import { queryRagStandard, queryRagStream } from '../utils/api';

const INITIAL_MESSAGE = {
  role: 'assistant',
  content:
    'Ready for grounded Q&A. Upload a PDF on the left, then ask questions across your indexed vector & full-text knowledge base.',
};

const QUICK_PROMPTS = [
  'Summarize the key points in the uploaded document.',
  'What dates, amounts, or entities are mentioned?',
  'List any action items or technical requirements.',
];

export default function RagChatPanel({ backendUrl }) {
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [inputQuery, setInputQuery] = useState('');
  const [mode, setMode] = useState('stream'); // 'stream' | 'citations'
  const [topK, setTopK] = useState(4);
  const [isLoading, setIsLoading] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [copiedIdx, setCopiedIdx] = useState(null);
  const [expandedCitations, setExpandedCitations] = useState({});

  const abortControllerRef = useRef(null);
  const chatBottomRef = useRef(null);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleStop = () => {
    abortControllerRef.current?.abort();
  };

  const handleCopyMessage = async (text, idx) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const toggleCitations = (idx) => {
    setExpandedCitations((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const submitQuery = async (rawQuery) => {
    const trimmed = rawQuery.trim();
    if (!trimmed || isLoading) return;

    if (trimmed.length < 3) {
      setValidationError('Query must be at least 3 characters long.');
      return;
    }

    setValidationError('');
    setInputQuery('');
    setIsLoading(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setMessages((prev) => [
      ...prev,
      { role: 'user', content: trimmed },
      { role: 'assistant', content: '', citations: null, latencyMs: null, isError: false },
    ]);

    try {
      if (mode === 'stream') {
        await queryRagStream(
          backendUrl,
          { query: trimmed, top_k: topK },
          {
            signal: controller.signal,
            onToken: (text) => {
              setMessages((prev) => {
                const updated = [...prev];
                updated[updated.length - 1] = {
                  ...updated[updated.length - 1],
                  content: text,
                };
                return updated;
              });
            },
          }
        );
      } else {
        const result = await queryRagStandard(
          backendUrl,
          { query: trimmed, top_k: topK },
          controller.signal
        );
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            role: 'assistant',
            content: result.answer || '(Empty answer returned)',
            citations: result.citations || [],
            latencyMs: result.latency_ms ?? null,
            isError: false,
          };
          return updated;
        });
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          updated[updated.length - 1] = {
            ...last,
            content: last.content ? `${last.content}\n\n[Generation stopped]` : '[Generation stopped]',
          };
          return updated;
        });
      } else {
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            role: 'assistant',
            content: err.message,
            isError: true,
          };
          return updated;
        });
      }
    } finally {
      abortControllerRef.current = null;
      setIsLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitQuery(inputQuery);
  };

  return (
    <section className="flex flex-col rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm h-[680px]">
      {/* Chat Header */}
      <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-yellow-400/20 dark:bg-yellow-400/15 text-yellow-700 dark:text-yellow-400">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              Enterprise RAG Query Console
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Endpoint:{' '}
              <code className="text-yellow-700 dark:text-yellow-400 font-mono">
                {mode === 'stream' ? '/api/v1/rag/query/stream' : '/api/v1/rag/query'}
              </code>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Stream vs Citations toggle */}
          <div className="inline-flex rounded-xl p-1 bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs">
            <button
              type="button"
              onClick={() => setMode('stream')}
              disabled={isLoading}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                mode === 'stream'
                  ? 'bg-yellow-400 text-zinc-950 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
              }`}
            >
              Stream
            </button>
            <button
              type="button"
              onClick={() => setMode('citations')}
              disabled={isLoading}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                mode === 'citations'
                  ? 'bg-yellow-400 text-zinc-950 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
              }`}
            >
              With Citations
            </button>
          </div>

          {/* Top-K selector */}
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-700 dark:text-zinc-300">
            <SlidersHorizontal className="w-3.5 h-3.5 text-yellow-700 dark:text-yellow-400" />
            <span>Top K:</span>
            <select
              value={topK}
              onChange={(e) => setTopK(Number(e.target.value))}
              disabled={isLoading}
              className="bg-transparent font-semibold text-zinc-950 dark:text-zinc-50 focus:outline-none cursor-pointer"
            >
              {[2, 4, 6, 8, 10, 15, 20].map((k) => (
                <option key={k} value={k} className="bg-white dark:bg-zinc-900">
                  {k}
                </option>
              ))}
            </select>
          </label>

          {/* Clear Chat */}
          <button
            type="button"
            onClick={() => {
              if (!isLoading) {
                setMessages([INITIAL_MESSAGE]);
                setExpandedCitations({});
              }
            }}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-45 cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-zinc-50/60 dark:bg-zinc-950/40">
        {messages.map((msg, idx) => {
          const isUser = msg.role === 'user';
          const hasCitations = Array.isArray(msg.citations) && msg.citations.length > 0;
          const citationsOpen = !!expandedCitations[idx];

          return (
            <div key={idx} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  isUser
                    ? 'bg-yellow-400 text-zinc-950 font-medium rounded-br-sm shadow-sm'
                    : msg.isError
                      ? 'bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-800 dark:text-red-300 rounded-bl-sm'
                      : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 rounded-bl-sm shadow-2xs'
                }`}
              >
                {msg.content ? (
                  <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                ) : (
                  <div className="flex items-center gap-2 py-1 text-yellow-700 dark:text-yellow-400">
                    <span className="w-2 h-2 rounded-full bg-yellow-500 dark:bg-yellow-400 animate-bounce" />
                    <span className="w-2 h-2 rounded-full bg-yellow-500 dark:bg-yellow-400 animate-bounce [animation-delay:0.15s]" />
                    <span className="w-2 h-2 rounded-full bg-yellow-500 dark:bg-yellow-400 animate-bounce [animation-delay:0.3s]" />
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 ml-1">
                      Retrieving &amp; generating...
                    </span>
                  </div>
                )}

                {/* Assistant metadata bar */}
                {!isUser && msg.content && !msg.isError && idx > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <div className="flex items-center gap-3">
                      {msg.latencyMs !== null && msg.latencyMs !== undefined && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-yellow-600 dark:text-yellow-400" />
                          {msg.latencyMs} ms
                        </span>
                      )}
                      {hasCitations && (
                        <button
                          type="button"
                          onClick={() => toggleCitations(idx)}
                          className="inline-flex items-center gap-1 font-medium text-yellow-700 dark:text-yellow-400 hover:underline cursor-pointer"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>{msg.citations.length} Citations</span>
                          {citationsOpen ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyMessage(msg.content, idx)}
                      className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      {copiedIdx === idx ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-500" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Expanded Citations */}
                {hasCitations && citationsOpen && (
                  <div className="mt-3 space-y-2">
                    {msg.citations.map((c, cIdx) => (
                      <div
                        key={cIdx}
                        className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-semibold text-yellow-700 dark:text-yellow-400">
                            Page {c.page_number + 1}
                          </span>
                          <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                            Doc: {c.document_number}
                          </span>
                        </div>
                        <p className="text-zinc-600 dark:text-zinc-300 leading-relaxed line-clamp-4">
                          {c.content_snippet}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {messages.length === 1 && (
          <div className="pt-2 flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => submitQuery(prompt)}
                className="text-xs px-3 py-1.5 rounded-full border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-yellow-400 text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        <div ref={chatBottomRef} />
      </div>

      {/* Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="p-4 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 rounded-b-2xl space-y-2"
      >
        {validationError && (
          <p className="text-xs text-red-600 dark:text-red-400 px-1">{validationError}</p>
        )}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={inputQuery}
            onChange={(e) => {
              setInputQuery(e.target.value);
              if (validationError) setValidationError('');
            }}
            placeholder={
              isLoading
                ? 'Generating grounded response...'
                : 'Ask a question about your uploaded PDFs (min 3 characters)...'
            }
            disabled={isLoading}
            className="flex-1 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 px-4 py-2.5 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-yellow-500 dark:focus:border-yellow-400 disabled:opacity-50"
          />

          {isLoading ? (
            <button
              type="button"
              onClick={handleStop}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-zinc-900 dark:bg-zinc-800 hover:bg-zinc-800 dark:hover:bg-zinc-700 text-white border border-zinc-700 flex items-center gap-2 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current text-yellow-400" />
              <span className="hidden sm:inline">Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!inputQuery.trim()}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold bg-yellow-400 hover:bg-yellow-300 active:bg-yellow-500 disabled:opacity-45 disabled:cursor-not-allowed text-zinc-950 shadow-sm transition-colors flex items-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
