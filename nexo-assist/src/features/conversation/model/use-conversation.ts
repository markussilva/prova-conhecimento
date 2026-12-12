import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createConversation,
  deliverWrite,
  getConversation,
  handoffConversation,
  listConversations,
  makeWrite,
  type Conversation,
  type ConversationCommand,
  type ConversationSnapshot,
  type Message,
  type PendingWrite,
} from '@/entities/conversation';
import { ApiError } from '@/shared/api/request';
export function useConversation(token: string, active: boolean) {
  const [selected, setSelected] = useState<string | null>(null);
  const selectedRef = useRef<string | null>(null);
  const [snapshot, setSnapshot] = useState<ConversationSnapshot | null>(null);
  const [history, setHistory] = useState<Conversation[]>([]);
  const [historyError, setHistoryError] = useState('');
  const [historyMore, setHistoryMore] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const writing = useRef(false);
  const pending = useRef<PendingWrite | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const [writeError, setWriteError] = useState('');
  const [readError, setReadError] = useState('');
  const [unauthorized, setUnauthorized] = useState(false);
  const [awaiting, setAwaiting] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [older, setOlder] = useState<Message[]>([]);
  const [olderCursor, setOlderCursor] = useState<string | null | undefined>(
    undefined,
  );
  const [olderLoading, setOlderLoading] = useState(false);
  const alive = useRef(true);
  const mutation = useRef<AbortController | null>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      mutation.current?.abort();
    };
  }, []);
  const errorMessage = (cause: unknown) =>
    cause instanceof Error
      ? cause.message
      : 'Não foi possível concluir a operação.';
  const identifyError = useCallback((cause: unknown) => {
    if (cause instanceof ApiError && cause.status === 401)
      setUnauthorized(true);
  }, []);
  const loadHistory = useCallback(
    async (before?: string) => {
      try {
        const entries = await listConversations(token, before);
        if (!alive.current) return;
        setHistory((current) =>
          before
            ? [
                ...current,
                ...entries.filter(
                  (entry) => !current.some((item) => item.id === entry.id),
                ),
              ]
            : entries,
        );
        setHistoryMore(entries.length === 20);
        setHistoryError('');
      } catch (cause) {
        if (alive.current) {
          setHistoryError(errorMessage(cause));
          identifyError(cause);
        }
      } finally {
        if (alive.current) setHistoryLoading(false);
      }
    },
    [token, identifyError],
  );
  useEffect(() => {
    if (!active || !selected || unauthorized) return;
    const controller = new AbortController();
    let timer: number | undefined;
    async function poll() {
      try {
        const latest = await getConversation(
          token,
          selected!,
          undefined,
          controller.signal,
        );
        if (controller.signal.aborted || selectedRef.current !== selected)
          return;
        setSnapshot(latest);
        setReadError('');
        setAwaiting((current) =>
          current &&
          latest.conversation.state === 'agent' &&
          !latest.messages.some((message) => message.reply_to === current)
            ? current
            : null,
        );
      } catch (cause) {
        if (!controller.signal.aborted) {
          setReadError(errorMessage(cause));
          identifyError(cause);
        }
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(poll, 2000);
      }
    }
    void poll();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [active, selected, token, revision, identifyError, unauthorized]);
  function refreshHistory(before?: string) {
    setHistoryLoading(true);
    return loadHistory(before);
  }
  function choose(id: string | null) {
    if (writing.current || pending.current) return;
    selectedRef.current = id;
    setSelected(id);
    setSnapshot(null);
    setAwaiting(null);
    setOlder([]);
    setOlderCursor(undefined);
    setInput('');
    setWriteError('');
    setReadError('');
  }
  async function ensureConversation(signal: AbortSignal) {
    if (selectedRef.current) return selectedRef.current;
    const conversation = await createConversation(token, signal);
    if (!alive.current) throw new Error('Operação interrompida.');
    selectedRef.current = conversation.id;
    setSelected(conversation.id);
    setSnapshot({ conversation, messages: [] });
    void refreshHistory();
    return conversation.id;
  }
  async function deliver(operation: PendingWrite, signal: AbortSignal) {
    try {
      const acknowledged = await deliverWrite(token, operation, signal);
      if (!alive.current || signal.aborted) return;
      pending.current = null;
      setUncertain(false);
      setWriteError('');
      setInput('');
      if (
        operation.path.endsWith('/messages') ||
        operation.path.endsWith('/commands')
      )
        setAwaiting(acknowledged.id);
      // An accepted send is kept even if refreshing the snapshot fails.
      setSnapshot((current) =>
        current && current.conversation.id === operation.conversationId
          ? {
              ...current,
              messages: current.messages.some(
                (message) => message.id === acknowledged.id,
              )
                ? current.messages
                : [...current.messages, acknowledged],
            }
          : current,
      );
      setRevision((value) => value + 1);
    } catch (cause) {
      if (!alive.current || signal.aborted) return;
      identifyError(cause);
      setWriteError(errorMessage(cause));
      if (cause instanceof ApiError && !cause.uncertain) {
        pending.current = null;
        setUncertain(false);
        setRevision((value) => value + 1);
      } else setUncertain(true);
    }
  }
  async function send(
    payload?: { content: string } | { command: ConversationCommand },
  ) {
    if (writing.current || pending.current || unauthorized || awaiting) return;
    const content = payload && 'content' in payload ? payload.content : input;
    if (!payload || 'content' in payload) {
      if (!content.trim() || content.length > 4000) return;
      payload = { content: content.trim() };
    }
    if (snapshot?.conversation.state === 'closed') return;
    writing.current = true;
    setBusy(true);
    setWriteError('');
    const controller = new AbortController();
    mutation.current = controller;
    try {
      const id = await ensureConversation(controller.signal);
      if (!alive.current || controller.signal.aborted) return;
      const operation = makeWrite(
        id,
        snapshot?.conversation.state ?? 'agent',
        payload,
        crypto.randomUUID(),
      );
      pending.current = operation;
      await deliver(operation, controller.signal);
    } catch (cause) {
      if (alive.current && !controller.signal.aborted) {
        setWriteError(
          `${errorMessage(cause)} Confira o histórico antes de tentar novamente.`,
        );
        identifyError(cause);
        void refreshHistory();
      }
    } finally {
      writing.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function retrySend() {
    if (writing.current || !pending.current || unauthorized) return;
    writing.current = true;
    setBusy(true);
    const controller = new AbortController();
    mutation.current = controller;
    try {
      await deliver(pending.current, controller.signal);
    } finally {
      writing.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function handoff() {
    if (writing.current || pending.current || unauthorized) return;
    writing.current = true;
    setBusy(true);
    setWriteError('');
    const controller = new AbortController();
    mutation.current = controller;
    try {
      const id = await ensureConversation(controller.signal);
      const conversation = await handoffConversation(
        token,
        id,
        controller.signal,
      );
      if (!alive.current || controller.signal.aborted) return;
      setSnapshot((current) =>
        current ? { ...current, conversation } : { conversation, messages: [] },
      );
      setAwaiting(null);
      setRevision((value) => value + 1);
      void refreshHistory();
    } catch (cause) {
      if (alive.current && !controller.signal.aborted) {
        setWriteError(errorMessage(cause));
        identifyError(cause);
        setRevision((value) => value + 1);
      }
    } finally {
      writing.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function loadOlder() {
    const cursor =
      olderCursor === undefined
        ? snapshot?.messagesPage?.nextBefore
        : olderCursor;
    if (!selected || !cursor || olderLoading) return;
    setOlderLoading(true);
    try {
      const result = await getConversation(token, selected, cursor);
      if (!alive.current || selectedRef.current !== selected) return;
      setOlder((current) => [...result.messages, ...current]);
      setOlderCursor(result.messagesPage?.nextBefore ?? null);
    } catch (cause) {
      if (alive.current) {
        setReadError(errorMessage(cause));
        identifyError(cause);
      }
    } finally {
      if (alive.current) setOlderLoading(false);
    }
  }
  const messages = [
    ...new Map(
      [...older, ...(snapshot?.messages ?? [])].map((message) => [
        message.id,
        message,
      ]),
    ).values(),
  ];
  return {
    selected,
    snapshot,
    messages,
    history,
    historyError,
    historyMore,
    historyLoading,
    input,
    setInput,
    busy,
    uncertain,
    writeError,
    readError,
    unauthorized,
    awaiting,
    olderLoading,
    hasOlder: Boolean(
      olderCursor === undefined
        ? snapshot?.messagesPage?.nextBefore
        : olderCursor,
    ),
    send,
    retrySend,
    handoff,
    loadOlder,
    choose,
    refresh: () => setRevision((value) => value + 1),
    refreshHistory,
  };
}
export type ConversationController = ReturnType<typeof useConversation>;
