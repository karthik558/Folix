'use client';

import { useEffect, useRef } from 'react';
import { create } from 'zustand';

interface Request {
  message: string;
  action: string;
  initial?: string;
  notice?: boolean;
  resolve: (answer: string | null) => void;
}

const useQueue = create<{ requests: Request[] }>(() => ({ requests: [] }));

function enqueue(request: Omit<Request, 'resolve'>) {
  return new Promise<string | null>(resolve => {
    useQueue.setState(({ requests }) => ({ requests: [...requests, { ...request, resolve }] }));
  });
}

export function showNotice(message: string) {
  if (useQueue.getState().requests.some(item => item.notice && item.message === message)) return;
  void enqueue({ message, action: 'OK', notice: true });
}

export async function confirmAction(message: string, action: string) {
  return (await enqueue({ message, action })) !== null;
}

export function requestText(message: string, initial = '') {
  return enqueue({ message, action: 'Apply', initial });
}

export function AppDialog() {
  const current = useQueue(state => state.requests[0]);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!current || !element) return;
    element.showModal();
    if (input.current) {
      input.current.value = current.initial ?? '';
      input.current.focus();
      input.current.select();
    }
    return () => element.close();
  }, [current]);

  if (!current) return null;
  function finish(answer: string | null) {
    current.resolve(answer);
    useQueue.setState(({ requests }) => ({ requests: requests.filter(item => item !== current) }));
  }

  return (
    <dialog ref={dialog} aria-labelledby="folix-message"
      className="m-auto w-[min(26rem,90vw)] rounded-xl border border-border bg-card p-5 text-foreground shadow-xl backdrop:bg-black/45"
      onKeyDown={event => event.stopPropagation()}
      onCancel={event => { event.preventDefault(); finish(null); }}>
      <form onSubmit={event => { event.preventDefault(); finish(input.current?.value ?? ''); }}>
        <p id="folix-message" className="text-sm leading-relaxed wrap-anywhere">{current.message}</p>
        {current.initial !== undefined && (
          <input ref={input} aria-labelledby="folix-message"
            className="mt-3 w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
        )}
        <div className="mt-5 flex justify-end gap-2 text-sm font-medium">
          {!current.notice && (
            <button type="button" onClick={() => finish(null)} className="rounded-md px-3 py-2 hover:bg-secondary">Cancel</button>
          )}
          <button type="submit" className="rounded-md bg-primary px-4 py-2 text-primary-foreground">{current.action}</button>
        </div>
      </form>
    </dialog>
  );
}
