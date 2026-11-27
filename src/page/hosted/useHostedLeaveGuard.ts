import { useCallback, useEffect, useRef } from 'react';

// 对接 Navbar.beforeLeaveAction，并沿用创作页的历史哨兵保护浏览器后退。
export function useHostedLeaveGuard(dirty: boolean, busy = false) {
  const state = useRef({ dirty, busy });
  state.current = { dirty, busy };
  const sentinel = useRef(false);
  const marker = useRef(`hosted-${Date.now()}-${Math.random()}`);
  const pending = useRef<(() => void) | null>(null);
  const removing = useRef(false);
  const allowLeave = useCallback(() => {
    if (state.current.busy) {
      window.alert('正在保存，请等待结果后再离开。');
      return false;
    }
    return !state.current.dirty || window.confirm('有尚未保存的修改。离开将丢弃这些修改，是否继续？');
  }, []);
  const beforeLeave = useCallback((action: () => void, completed = false) => {
    if (!completed && !allowLeave()) return;
    if (completed) state.current = { dirty: false, busy: false };
    if (removing.current) { pending.current = action; return; }
    if (sentinel.current) {
      pending.current = action;
      removing.current = true;
      sentinel.current = false;
      window.history.back();
    } else action();
  }, [allowLeave]);
  useEffect(() => {
    const unload = (event: BeforeUnloadEvent) => {
      if (!state.current.dirty && !state.current.busy) return;
      event.preventDefault(); event.returnValue = '';
    };
    const pop = (event: PopStateEvent) => {
      if (removing.current) {
        event.stopImmediatePropagation();
        removing.current = false;
        const action = pending.current; pending.current = null;
        if (action) action();
        else if (state.current.dirty || state.current.busy) {
          window.history.pushState({ ...window.history.state, hostedLeaveGuard: marker.current }, '', window.location.href);
          sentinel.current = true;
        }
        return;
      }
      if (!sentinel.current) return;
      event.stopImmediatePropagation();
      sentinel.current = false;
      if (allowLeave()) window.history.back();
      else {
        window.history.pushState({ ...window.history.state, hostedLeaveGuard: marker.current }, '', window.location.href);
        sentinel.current = true;
      }
    };
    window.addEventListener('beforeunload', unload);
    window.addEventListener('popstate', pop, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      window.removeEventListener('popstate', pop, true);
      if (sentinel.current && window.history.state?.hostedLeaveGuard === marker.current) {
        sentinel.current = false; window.history.back();
      }
    };
  }, [allowLeave]);
  useEffect(() => {
    if ((dirty || busy) && !sentinel.current && !removing.current) {
      window.history.pushState({ ...window.history.state, hostedLeaveGuard: marker.current }, '', window.location.href);
      sentinel.current = true;
    } else if (!dirty && !busy && sentinel.current) {
      sentinel.current = false; removing.current = true;
      window.history.back();
    }
  }, [dirty, busy]);
  return beforeLeave;
}
