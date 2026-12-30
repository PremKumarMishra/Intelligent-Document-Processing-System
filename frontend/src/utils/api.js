const DEFAULT_BACKEND_URL = 'http://localhost:8000';

/**
 * Resolve and normalize the FastAPI backend base URL without a trailing slash.
 */
export function getInitialBackendUrl() {
  const envUrl = import.meta.env.VITE_BACKEND_URL;
  if (envUrl && envUrl.trim() && envUrl.trim() !== 'YOUR_URL') {
    return normalizeBackendUrl(envUrl);
  }
  return DEFAULT_BACKEND_URL;
}

export function normalizeBackendUrl(url) {
  const trimmed = (url || '').trim();
  if (!trimmed) return DEFAULT_BACKEND_URL;
  return trimmed.replace(/\/+$/, '');
}

/**
 * Extract a human-readable error message from FastAPI JSON or text error responses.
 */
export async function extractErrorMessage(response, fallback) {
  try {
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await response.json();
      if (typeof data?.detail === 'string') return data.detail;
      if (Array.isArray(data?.detail)) {
        return data.detail
          .map((item) => item?.msg || JSON.stringify(item))
          .join('; ');
      }
      if (typeof data?.message === 'string') return data.message;
    } else {
      const text = await response.text();
      if (text.trim()) return text.trim();
    }
  } catch {
    // Fall back to HTTP status description below
  }
  return fallback || `Request failed with status ${response.status}`;
}

export async function checkBackendHealth(backendUrl, signal) {
  const base = normalizeBackendUrl(backendUrl);
  const response = await fetch(`${base}/health`, { method: 'GET', signal });
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, `Health check failed (${response.status})`));
  }
  return response.json();
}

export async function uploadDocument(backendUrl, file) {
  const base = normalizeBackendUrl(backendUrl);
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${base}/api/v1/documents/upload`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, `Upload failed (${response.status})`));
  }

  return response.json();
}

export async function queryRagStandard(backendUrl, { query, top_k = 4 }, signal) {
  const base = normalizeBackendUrl(backendUrl);
  const response = await fetch(`${base}/api/v1/rag/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, top_k }),
    signal,
  });

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, `Query failed (${response.status})`));
  }

  return response.json();
}

/**
 * Stream tokens from /api/v1/rag/query/stream.
 * Handles both raw token chunks (preserving whitespace/newlines) and SSE `data:` framing.
 */
export async function queryRagStream(backendUrl, { query, top_k = 4 }, { signal, onToken }) {
  const base = normalizeBackendUrl(backendUrl);
  const response = await fetch(`${base}/api/v1/rag/query/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, top_k }),
    signal,
  });

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, `Streaming query failed (${response.status})`));
  }

  if (!response.body) {
    throw new Error('Streaming response body is unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let accumulated = '';
  let detectedSseMode = null;
  let sseBuffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value, { stream: true });
    if (!chunk) continue;

    if (detectedSseMode === null) {
      detectedSseMode = chunk.startsWith('data:');
    }

    if (!detectedSseMode) {
      accumulated += chunk;
      onToken(accumulated);
      continue;
    }

    sseBuffer += chunk;
    const lines = sseBuffer.split('\n');
    sseBuffer = lines.pop() ?? '';

    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload);
        if (typeof parsed?.answer === 'string') {
          accumulated += parsed.answer;
        } else if (typeof parsed?.token === 'string') {
          accumulated += parsed.token;
        } else if (typeof parsed === 'string') {
          accumulated += parsed;
        }
      } catch {
        accumulated += payload;
      }
    }
    onToken(accumulated);
  }

  const tail = decoder.decode();
  if (tail) {
    accumulated += tail;
    onToken(accumulated);
  }

  return accumulated;
}

export async function extractStructuredData(backendUrl, { document_id, fields_to_extract }) {
  const base = normalizeBackendUrl(backendUrl);
  const body = {
    document_id,
    fields_to_extract: fields_to_extract && fields_to_extract.length > 0 ? fields_to_extract : null,
  };

  const response = await fetch(`${base}/api/v1/idp/extract`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, `Extraction failed (${response.status})`));
  }

  return response.json();
}
