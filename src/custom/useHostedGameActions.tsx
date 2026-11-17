import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from 'antd';
import { ArrowRight, Coins, PackageOpen } from 'lucide-react';
import toast from 'react-hot-toast';
import RechargeModal from '../components/Purchase/RechargeModal';
import payApi from '../api/pay/payApi';
import { authFetch } from '../api/base';
import { HOST_ADDRESS } from '../config';
import { useAuthStore } from '../store/useAuthStore';
import { HostedError, hostedError, isRecord, readHostedResponse } from './hostedTypes';
import type { HostedRuntime } from './hostedTypes';
import { createHostedSaveCache } from './hostedSaveCache';
import styles from './HostedExchangeModal.module.css';

interface ExchangePrompt { name: string; units: number; amount: number; currency: string }

export function useHostedGameActions(runtime: HostedRuntime | null) {
  const [rechargeOpen, setRechargeOpen] = useState(false);
  const [exchange, setExchange] = useState<ExchangePrompt | null>(null);
  const pendingUi = useRef<{ resolve: (accepted: boolean) => void; reject: (error: unknown) => void } | null>(null);
  const alive = useRef(true);
  const rechargeGeneration = useRef(0);
  const isCurrent = useCallback(() => alive.current && !!runtime && String(useAuthStore.getState().user?.user.userId || '') === String(runtime.user.id), [runtime]);
  const call = useCallback(async (method: string, payload: unknown, requestId: string, signal: AbortSignal) => {
    if (!runtime || !isCurrent()) throw new HostedError('SESSION_EXPIRED', 'The active account or game changed.');
    try {
      const response = await authFetch(`${HOST_ADDRESS}/api/hosted/games/${encodeURIComponent(runtime.gameId)}/sessions/${encodeURIComponent(runtime.sessionId)}/call`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method, payload: payload ?? {}, requestId }), signal,
      });
      const result = await readHostedResponse(response);
      if (!isCurrent()) throw new HostedError('SESSION_EXPIRED', 'The active account or game changed.');
      return result;
    } catch (error) {
      if (signal.aborted) throw new HostedError('REQUEST_ABORTED', 'The game request was canceled.');
      throw hostedError(error);
    }
  }, [runtime, isCurrent]);
  const saveCall = useMemo(() => runtime ? createHostedSaveCache(runtime, call, isCurrent) : null, [runtime, call, isCurrent]);
  const requestUi = useCallback((signal: AbortSignal, show: () => void) => new Promise<boolean>((resolve, reject) => {
    if (pendingUi.current) { reject(new HostedError('HOST_BUSY', 'Another platform confirmation is already open.')); return; }
    if (signal.aborted) { reject(new HostedError('REQUEST_ABORTED', 'The request was canceled.')); return; }
    const clear = () => { rechargeGeneration.current++; signal.removeEventListener('abort', abort); pendingUi.current = null; setRechargeOpen(false); setExchange(null); };
    const abort = () => { clear(); reject(new HostedError('REQUEST_ABORTED', 'The platform dialog was closed.')); };
    pendingUi.current = { resolve: accepted => { clear(); resolve(accepted); }, reject: error => { clear(); reject(error); } };
    signal.addEventListener('abort', abort, { once: true });
    show();
  }), []);
  useEffect(() => {
    alive.current = true;
    const retry = () => { if (saveCall && isCurrent()) void saveCall('save.flush', {}, `online-${Date.now()}`, new AbortController().signal).catch(() => {}); };
    window.addEventListener('online', retry);
    return () => {
      alive.current = false;
      window.removeEventListener('online', retry);
      pendingUi.current?.reject(new HostedError('SESSION_EXPIRED', 'The game session ended.'));
    };
  }, [runtime, saveCall, isCurrent]);
  const execute = useCallback(async (method: string, payload: unknown, requestId: string, signal: AbortSignal) => {
    if (method.startsWith('save.') && saveCall) return saveCall(method, payload, requestId, signal);
    if (method === 'recharge.open') {
      await call(method, {}, requestId, signal);
      await requestUi(signal, () => { rechargeGeneration.current++; setRechargeOpen(true); });
      return { status: 'closed' };
    }
    if (method === 'items.exchange') {
      if (!isRecord(payload) || typeof payload.itemId !== 'string' || !Number.isInteger(payload.quantity) || Number(payload.quantity) <= 0) {
        throw new HostedError('INVALID_REQUEST', 'Select an item and a positive package quantity.');
      }
      const configuration = await call('configuration.get', {}, `quote-${Date.now()}-${Math.random().toString(36).slice(2)}`, signal);
      const item = isRecord(configuration) && Array.isArray(configuration.items)
        ? configuration.items.find((entry: unknown) => isRecord(entry) && entry.itemId === payload.itemId) : null;
      if (!isRecord(item) || typeof item.price !== 'number' || typeof item.quantity !== 'number' || typeof item.name !== 'string') throw new HostedError('CAPABILITY_DISABLED', 'This item is not available.');
      const accepted = await requestUi(signal, () => setExchange({ name: item.name as string,
        units: Number(payload.quantity) * Number(item.quantity), amount: Math.round(Number(item.price) * 100 * Number(payload.quantity)) / 100,
        currency: runtime?.mode === 'creator_test' ? '织梦豆' : 'KK币' }));
      if (!accepted) {
        toast.success('订单已取消', { duration: 3000 });
        throw new HostedError('EXCHANGE_CANCELED', 'Item exchange was canceled.');
      }
      return call(method, { ...payload, expectedPrice: item.price, expectedQuantity: item.quantity }, requestId, signal);
    }
    return call(method, payload, requestId, signal);
  }, [call, requestUi, runtime, saveCall]);
  const ui = <>
    <Modal
      title={(
        <div className={styles.modalTitle}>
          <div className={styles.titleIcon} aria-hidden="true">
            <Coins size={18} strokeWidth={2.2} />
          </div>
          <div>
            <span className={styles.titleEyebrow}>ITEM EXCHANGE</span>
            <span className={styles.titleText}>确认兑换</span>
          </div>
        </div>
      )}
      open={!!exchange}
      centered
      width={420}
      rootClassName={styles.exchangeModal}
      footer={exchange && (
        <div className={styles.modalFooter}>
          <button type="button" className={styles.cancelButton} onClick={() => pendingUi.current?.resolve(false)}>
            取消
          </button>
          <button type="button" className={styles.confirmButton} onClick={() => pendingUi.current?.resolve(true)}>
            确认兑换
          </button>
        </div>
      )}
      onCancel={() => pendingUi.current?.resolve(false)}
    >
      {exchange && (
        <div className={styles.exchangeBody}>
          <div className={styles.exchangeSummary} aria-label={`使用 ${exchange.amount} ${exchange.currency}，兑换 ${exchange.units} 个${exchange.name}`}>
            <div className={styles.exchangeSide}>
              <div className={styles.exchangeIcon} aria-hidden="true">
                <Coins size={20} strokeWidth={2.1} />
              </div>
              <span className={styles.exchangeLabel}>消耗</span>
              <strong>{exchange.amount}</strong>
              <span className={styles.exchangeUnit}>{exchange.currency}</span>
            </div>
            <ArrowRight className={styles.exchangeArrow} size={20} strokeWidth={1.8} aria-hidden="true" />
            <div className={styles.exchangeSide}>
              <div className={`${styles.exchangeIcon} ${styles.itemIcon}`} aria-hidden="true">
                <PackageOpen size={20} strokeWidth={2.1} />
              </div>
              <span className={styles.exchangeLabel}>获得</span>
              <strong>{exchange.units}</strong>
              <span className={styles.exchangeUnit}>{exchange.name}</span>
            </div>
          </div>
        </div>
      )}
    </Modal>
    <RechargeModal key={rechargeGeneration.current} isOpen={rechargeOpen} fixedTab="diamonds" constrainToGameViewport
      onClose={() => pendingUi.current?.resolve(true)} onRecharge={async order => {
        const generation = rechargeGeneration.current;
        const response = await payApi.getPayQrCode(order);
        if (!isCurrent() || generation !== rechargeGeneration.current || !pendingUi.current) return null;
        if (response.data.code === 200 && response.data.data) return response.data.data;
        throw new Error(response.data.message || 'Unable to create recharge order');
      }} />
  </>;
  return { execute, ui };
}
