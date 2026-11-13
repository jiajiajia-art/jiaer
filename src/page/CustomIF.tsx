import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { HOST_ADDRESS } from '../config';
import { authFetch } from '../api/base';
import { HostedBridge } from '../custom/hostedBridge';
import { HostedError, hostedError, isolatedEntryUrl, readHostedResponse, readHostedRuntime } from '../custom/hostedTypes';
import type { HostedRuntime } from '../custom/hostedTypes';
import { useAuthStore } from '../store/useAuthStore';
import { useTrackingStore } from '../store/trackingStore';
import { useGameDurationTracking } from '../hooks/useGameDurationTracking';
import { trackingApi } from '../api/statistics/trackingApi';
import { useDailyTaskStore } from '../store/dailyTaskStore';
import { useHostedGameActions } from '../custom/useHostedGameActions';

interface HostedSession {
  entryUrl: string;
  requiresSdk: boolean;
  runtime: HostedRuntime;
}

const CustomIF: React.FC = () => {
  const { appId } = useParams();
  const [searchParams] = useSearchParams();
  const creatorTest = searchParams.get('testMode') === 'creator';
  const userId = useAuthStore(state => state.user?.user.userId || '');
  const [session, setSession] = useState<HostedSession | null>(null);
  const [entryUrl, setEntryUrl] = useState('');
  const [error, setError] = useState<HostedError | null>(null);
  const [loading, setLoading] = useState(true);
  const [, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const bridgeRef = useRef<HostedBridge | null>(null);
  const startedAtRef = useRef('');
  const { setStartedAt } = useTrackingStore();
  const syncDailyTaskPayload = useDailyTaskStore(state => state.syncFromPayload);
  useGameDurationTracking(appId || undefined);
  const actions = useHostedGameActions(session?.runtime || null);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const ownerToken = useAuthStore.getState().user?.token;
    let created: HostedSession | null = null;
    setLoading(true);
    setReady(false);
    setError(null);
    setSession(null);
    setEntryUrl('');

    if (!userId) {
      setError(new HostedError('AUTH_REQUIRED', 'Sign in to Funloom before playing this game.'));
      setLoading(false);
      return () => controller.abort();
    }
    if (!appId) {
      setError(new HostedError('INVALID_REQUEST', 'The game ID is missing.'));
      setLoading(false);
      return () => controller.abort();
    }

    void (async () => {
      try {
        const response = await authFetch(`${HOST_ADDRESS}/api/hosted/games/${encodeURIComponent(appId)}/sessions`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: creatorTest ? 'creator_test' : 'published' }),
          signal: controller.signal,
        });
        const data = await readHostedResponse(response);
        if (!data || typeof data !== 'object') throw new HostedError('INVALID_RESPONSE', 'Invalid hosted session response.');
        const raw = data as HostedSession;
        if (typeof raw.entryUrl !== 'string') throw new HostedError('INVALID_RESPONSE', 'The game resource URL is missing.');
        const runtime = readHostedRuntime(raw.runtime);
        if (runtime.gameId !== appId || runtime.mode !== (creatorTest ? 'creator_test' : 'published') || String(runtime.user.id) !== userId) {
          throw new HostedError('INVALID_RESPONSE', 'The hosted session does not match this game.');
        }
        const hostUrl = isolatedEntryUrl(raw.entryUrl, window.location.origin, appId, HOST_ADDRESS);
        created = { entryUrl: hostUrl, requiresSdk: raw.requiresSdk !== false, runtime };
        if (cancelled) {
          if (ownerToken) void fetch(`${HOST_ADDRESS}/api/hosted/games/${encodeURIComponent(appId)}/sessions/${encodeURIComponent(runtime.sessionId)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${ownerToken}` }, keepalive: true }).catch(() => {});
          return;
        }
        setSession(created);
        setEntryUrl(hostUrl);
        startedAtRef.current = new Date().toISOString();
        setStartedAt(startedAtRef.current);
        trackingApi.reportGameEntry({ gameFileId: appId, source: 'game_detail' })
          .then(entryResponse => syncDailyTaskPayload(entryResponse.data.data))
          .catch(() => {});
      } catch (cause) {
        if (!cancelled && !controller.signal.aborted) setError(hostedError(cause));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
      bridgeRef.current?.dispose();
      bridgeRef.current = null;
      if (created && ownerToken && appId) {
        void fetch(`${HOST_ADDRESS}/api/hosted/games/${encodeURIComponent(appId)}/sessions/${encodeURIComponent(created.runtime.sessionId)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${ownerToken}` }, keepalive: true }).catch(() => {});
      }
    };
  }, [appId, creatorTest, userId, attempt, setStartedAt, syncDailyTaskPayload]);

  useLayoutEffect(() => {
    const iframe = iframeRef.current;
    if (!session || !entryUrl || !iframe) return;
    let current = true;
    if (!session.requiresSdk) {
      iframe.src = entryUrl;
      return () => {
        iframe.removeAttribute('src');
      };
    }
    const bridge = new HostedBridge(iframe, {
      entryUrl,
      runtime: session.runtime,
      isCurrent: () => current && useAuthStore.getState().user?.user.userId === userId,
      authorize: async (signal, method) => {
        try {
          const response = await authFetch(`${HOST_ADDRESS}/api/hosted/games/${encodeURIComponent(session.runtime.gameId)}/sessions/${encodeURIComponent(session.runtime.sessionId)}`, { signal });
          return readHostedRuntime(await readHostedResponse(response));
        } catch (error) {
          if (!signal.aborted && current && useAuthStore.getState().user?.user.userId === userId
              && method?.startsWith('save.') && error instanceof TypeError) return session.runtime;
          throw error;
        }
      },
      call: actions.execute,
      onReady: () => setReady(true),
      onLoading: () => setReady(false),
      onError: value => { setReady(false); setError(value); },
    });
    bridgeRef.current = bridge;
    bridge.attach();
    iframe.src = entryUrl;
    return () => {
      current = false;
      bridge.dispose();
      if (bridgeRef.current === bridge) bridgeRef.current = null;
      iframe.removeAttribute('src');
    };
  }, [session, entryUrl, actions.execute, userId]);

  const retry = () => setAttempt(value => value + 1);
  if (loading) return <div role="status" style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', color: '#fff', background: '#111' }}>Loading game…</div>;
  if (error) return <main style={{ display: 'grid', placeContent: 'center', gap: 12, minHeight: '100vh', padding: 24, color: '#fff', background: '#111', textAlign: 'center' }}>
    <p role="alert">{error.message}</p>
    {error.retryable && <button type="button" onClick={retry}>Retry</button>}
  </main>;
  if (!session || String(session.runtime.user.id) !== userId || session.runtime.gameId !== appId
      || session.runtime.mode !== (creatorTest ? 'creator_test' : 'published')) return <div role="status">Loading game session…</div>;

  return <div style={{ position: 'fixed', inset: 0, background: '#000' }}>
    <iframe
      ref={iframeRef}
      title="Funloom hosted game"
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      allow="camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'"
      style={{ display: 'block', width: '100%', height: '100%', border: 0, background: '#000' }}
    />
    {actions.ui}
  </div>;
};

export default CustomIF;
