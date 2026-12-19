import { useCallback, useEffect, useRef, useState } from 'react';

export const SESSION_EXPIRED = 'session-expired';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

const unreachable = () => new ApiError(0, 'UNREACHABLE', "We can't reach the server. Check your connection and try again.");

export const toApiError = (error: unknown) => (error instanceof ApiError ? error : new ApiError(0, 'UNKNOWN', 'Something went wrong. Please try again.'));

export async function api<T = void>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response;
  let text: string;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    text = await response.text();
  } catch {
    throw unreachable();
  }
  let data;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    throw unreachable(); // the proxy answers in plain text when the API is down
  }
  if (response.ok) return data as T;
  if (!data?.error) throw unreachable();
  if (data.error.code === 'UNAUTHENTICATED') window.dispatchEvent(new Event(SESSION_EXPIRED));
  throw new ApiError(response.status, data.error.code, data.error.message, data.error.fields);
}

/**
 * Loads a GET endpoint. Pass a null path to wait. With `pollWhile`, refreshes every
 * few seconds while it returns true and the tab is visible.
 */
export function useApi<T>(path: string | null, pollWhile?: (data: T) => boolean) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: ApiError }>({ path: null });
  const latestRequest = useRef(0);
  const shouldPoll = useRef(false);

  const reload = useCallback(async () => {
    if (!path) return;
    const request = ++latestRequest.current;
    try {
      const data = await api<T>(path);
      if (request === latestRequest.current) setState({ path, data });
    } catch (error) {
      if (request === latestRequest.current) {
        setState((previous) => ({ path, data: previous.path === path ? previous.data : undefined, error: toApiError(error) }));
      }
    }
  }, [path]);

  /** Replaces the data locally and ignores any request already in flight. */
  const setData = useCallback(
    (data: T) => {
      latestRequest.current++;
      setState({ path, data });
    },
    [path],
  );

  const current = state.path === path ? state : { data: undefined, error: undefined };

  useEffect(() => {
    shouldPoll.current = Boolean(pollWhile && current.data !== undefined && pollWhile(current.data));
  });

  useEffect(() => {
    void reload();
    const timer = setInterval(() => {
      if (shouldPoll.current && !document.hidden) void reload();
    }, 4000);
    return () => {
      latestRequest.current++;
      clearInterval(timer);
    };
  }, [reload]);

  return { data: current.data, error: current.error, reload, setData };
}

/** Tracks one form or button submission. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(toApiError(caught));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}
