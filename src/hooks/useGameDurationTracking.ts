import { useEffect, useMemo, useRef } from 'react';
import { HOST_ADDRESS } from '../config';
import { useAuthStore } from '../store/useAuthStore';
import { useDailyTaskStore } from '../store/dailyTaskStore';
import { trackingApi } from '../api/statistics/trackingApi';
import { acquireGameDurationTracking } from '../lib/durationTrackingGate';

const REPORT_INTERVAL_SECONDS = 60;
const MAX_TASK_SECONDS = 1800; // 30分钟

const postGameDurationWithKeepalive = async (
    durationSeconds: number,
    gameFileId: string,
    token?: string,
): Promise<void> => {
    const response = await fetch(`${HOST_ADDRESS}/api/analytics/session/duration`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
            durationSeconds,
            gameFileId,
        }),
        keepalive: true,
    });
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
};

export const useGameDurationTracking = (gameFileId?: string) => {
    const { user } = useAuthStore();
    const isVisibleRef = useRef(!document.hidden);
    const gameId = String(gameFileId || '').trim();
    const token = user?.token;
    const tracking = useMemo(() => ({ pending: 0, reporting: false, active: false }), [gameId, token]);

    // 有有效 gameFileId 时占用门闩，让平台心跳暂停
    useEffect(() => {
        if (!gameId) return undefined;
        return acquireGameDurationTracking();
    }, [gameId]);

    const syncPending = (nextValue: number) => {
        tracking.pending = Math.max(0, Math.floor(nextValue));
        if (tracking.active) useDailyTaskStore.getState().setPendingSeconds('game', tracking.pending);
    };

    const addPending = (deltaSeconds: number) => {
        const safeDelta = Math.max(0, Math.floor(deltaSeconds));
        if (!safeDelta) return;
        syncPending(tracking.pending + safeDelta);
    };

    const flush = async (isPageUnload = false) => {
        if (tracking.reporting) return;
        const secondsToReport = Math.min(tracking.pending, REPORT_INTERVAL_SECONDS);
        if (!gameId || secondsToReport < 1) return;

        tracking.reporting = true;
        useDailyTaskStore.getState().markFlushStarted();
        syncPending(tracking.pending - secondsToReport);

        let reported = false;
        try {
            if (isPageUnload) {
                await postGameDurationWithKeepalive(secondsToReport, gameId, token);
            } else {
                const response = await trackingApi.analyticsEnd({
                    durationSeconds: secondsToReport,
                    gameFileId: gameId,
                });
                if (tracking.active) useDailyTaskStore.getState().syncFromPayload(response.data.data);
            }
            reported = true;
        } catch {
            addPending(secondsToReport);
        } finally {
            useDailyTaskStore.getState().markFlushSettled();
            tracking.reporting = false;
            if (reported && !tracking.active && tracking.pending > 0) void flush(true);
        }
    };

    useEffect(() => {
        if (!gameId) return;
        tracking.active = true;
        const tick = () => {
            if (!isVisibleRef.current) return;

            if (tracking.pending < MAX_TASK_SECONDS) addPending(1);
            if (tracking.pending >= REPORT_INTERVAL_SECONDS) {
                void flush(false);
            }
        };

        const timer = window.setInterval(tick, 1000);

        return () => {
            window.clearInterval(timer);
            void flush(true);
            tracking.active = false;
            useDailyTaskStore.getState().setPendingSeconds('game', 0);
        };
    }, [tracking]);

    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.hidden) {
                isVisibleRef.current = false;
                void flush(false);
                return;
            }
            isVisibleRef.current = true;
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [tracking]);

    useEffect(() => {
        const handleBeforeUnload = () => {
            void flush(true);
        };
        const handlePageHide = () => {
            void flush(true);
        };

        window.addEventListener('beforeunload', handleBeforeUnload);
        window.addEventListener('pagehide', handlePageHide);
        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
            window.removeEventListener('pagehide', handlePageHide);
        };
    }, [tracking]);
};
