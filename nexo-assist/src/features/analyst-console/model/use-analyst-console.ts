import { useEffect, useRef, useState } from 'react';
import {
  listConversations,
  getConversation,
  type Conversation,
  type ConversationState,
  type ConversationSnapshot,
  type AnalystTransition,
  transitionAttendance,
  sendAnalystReply,
} from '@/entities/conversation';
import { ApiError } from '@/shared/api/request';

export type ConsoleFilters = {
  state: ConversationState | '';
  assignment: 'all' | 'mine';
};
type Failure = { message: string; unauthorized: boolean };
type PendingOperation =
  | { kind: 'transition'; id: string; action: AnalystTransition }
  | { kind: 'reply'; id: string; body: { requestId: string; content: string } };
function failure(cause: unknown): Failure {
  return {
    message:
      cause instanceof ApiError
        ? cause.message
        : 'Não foi possível carregar o console.',
    unauthorized: cause instanceof ApiError && cause.status === 401,
  };
}
export function useAnalystConsole(token: string, analystId: string) {
  const [filters, setFilters] = useState<ConsoleFilters>({
    state: 'waiting',
    assignment: 'all',
  });
  const [listQuery, setListQuery] = useState<{
    before?: string;
    revision: number;
  }>({ revision: 0 });
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<Failure | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [detailQuery, setDetailQuery] = useState<{
    id: string;
    before?: string;
    revision: number;
  } | null>(null);
  const [snapshot, setSnapshot] = useState<ConversationSnapshot | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<Failure | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState<PendingOperation | null>(null);
  const [actionError, setActionError] = useState<Failure | null>(null);
  const [notice, setNotice] = useState('');
  const writing = useRef(false);
  const pending = useRef<PendingOperation | null>(null);
  const mutation = useRef<AbortController | null>(null);
  const listRead = useRef<AbortController | null>(null);
  const detailRead = useRef<AbortController | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      mutation.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!busy && !uncertain) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy, uncertain]);

  useEffect(() => {
    const controller = new AbortController();
    listRead.current = controller;
    listConversations(token, listQuery.before, controller.signal, {
      state: filters.state || undefined,
      analystId: filters.assignment === 'mine' ? analystId : undefined,
    })
      .then((page) => {
        if (controller.signal.aborted) return;
        setConversations((previous) =>
          listQuery.before
            ? [
                ...new Map(
                  [...previous, ...page].map((item) => [item.id, item]),
                ).values(),
              ]
            : page,
        );
        setHasMore(page.length === 20);
        setListError(null);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setListError(failure(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setListLoading(false);
      });
    return () => controller.abort();
  }, [token, analystId, filters, listQuery]);

  useEffect(() => {
    if (!detailQuery) return;
    const controller = new AbortController();
    detailRead.current = controller;
    getConversation(
      token,
      detailQuery.id,
      detailQuery.before,
      controller.signal,
    )
      .then((next) => {
        if (controller.signal.aborted) return;
        setSnapshot((previous) =>
          detailQuery.before &&
          previous?.conversation.id === next.conversation.id
            ? {
                ...next,
                messages: [
                  ...new Map(
                    [...next.messages, ...previous.messages].map((message) => [
                      message.id,
                      message,
                    ]),
                  ).values(),
                ],
              }
            : next,
        );
        setDetailError(null);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setDetailError(failure(cause));
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });
    return () => controller.abort();
  }, [token, detailQuery]);

  function select(id: string | null) {
    if (writing.current || pending.current) return;
    setSnapshot(null);
    setDetailError(null);
    setDetailLoading(id !== null);
    setDetailQuery(id ? { id, revision: 0 } : null);
    setInput('');
    setActionError(null);
    setNotice('');
  }
  function changeFilters(next: ConsoleFilters) {
    if (writing.current || pending.current) return;
    setFilters(next);
    setConversations([]);
    setHasMore(false);
    setListError(null);
    setListLoading(true);
    setListQuery((query) => ({ revision: query.revision + 1 }));
    select(null);
  }
  function loadList(before?: string) {
    if (writing.current || pending.current) return;
    setListLoading(true);
    setListError(null);
    setListQuery((query) => ({ before, revision: query.revision + 1 }));
  }
  function loadDetail(before?: string) {
    if (!detailQuery || writing.current || pending.current) return;
    setDetailLoading(true);
    setDetailError(null);
    setDetailQuery({
      id: detailQuery.id,
      before,
      revision: detailQuery.revision + 1,
    });
  }
  function canAct(
    action: AnalystTransition,
    conversation = snapshot?.conversation,
  ) {
    if (!conversation) return false;
    if (conversation.state === 'waiting')
      return action === 'claim' || action === 'close';
    return (
      conversation.state === 'human' &&
      conversation.analyst_id === analystId &&
      action !== 'claim'
    );
  }
  function canReply(conversation = snapshot?.conversation) {
    return (
      conversation?.state === 'human' && conversation.analyst_id === analystId
    );
  }
  function syncConversation(conversation: Conversation) {
    setSnapshot((current) =>
      current?.conversation.id === conversation.id
        ? { ...current, conversation }
        : current,
    );
    setConversations((current) =>
      current.flatMap((item) => {
        if (item.id !== conversation.id) return [item];
        if (
          (filters.state && conversation.state !== filters.state) ||
          (filters.assignment === 'mine' &&
            conversation.analyst_id !== analystId)
        )
          return [];
        return [conversation];
      }),
    );
  }
  async function readAfter(id: string, signal: AbortSignal) {
    try {
      const next = await getConversation(token, id, undefined, signal);
      if (!alive.current || signal.aborted) return null;
      setSnapshot(next);
      syncConversation(next.conversation);
      setDetailError(null);
      return next;
    } catch (cause) {
      if (alive.current && !signal.aborted) setDetailError(failure(cause));
      return null;
    }
  }
  function startMutation() {
    writing.current = true;
    setBusy(true);
    setActionError(null);
    setNotice('');
    detailRead.current?.abort();
    listRead.current?.abort();
    setDetailLoading(false);
    setListLoading(false);
    const controller = new AbortController();
    mutation.current = controller;
    return controller;
  }
  function finishMutation() {
    writing.current = false;
    if (alive.current) setBusy(false);
  }
  async function deliver(operation: PendingOperation, signal: AbortSignal) {
    pending.current = operation;
    try {
      if (operation.kind === 'transition') {
        const conversation = await transitionAttendance(
          token,
          operation.id,
          operation.action,
          signal,
        );
        if (
          operation.action === 'claim' &&
          conversation.analyst_id !== analystId
        )
          throw new ApiError(
            'Não foi possível confirmar sua atribuição. Verifique o estado atual.',
          );
        if (!alive.current || signal.aborted) return;
        syncConversation(conversation);
        setNotice(
          {
            claim: 'Atendimento assumido.',
            release: 'Conversa devolvida ao assistente.',
            close: 'Conversa encerrada.',
          }[operation.action],
        );
      } else {
        const message = await sendAnalystReply(
          token,
          operation.id,
          operation.body,
          signal,
        );
        if (!alive.current || signal.aborted) return;
        setSnapshot((current) =>
          current
            ? {
                ...current,
                messages: [
                  ...new Map(
                    [...current.messages, message].map((item) => [
                      item.id,
                      item,
                    ]),
                  ).values(),
                ],
              }
            : current,
        );
        setInput('');
        setNotice('Resposta enviada.');
      }
      pending.current = null;
      setUncertain(null);
      // A confirmed mutation remains confirmed if this follow-up read fails.
      await readAfter(operation.id, signal);
    } catch (cause) {
      if (!alive.current || signal.aborted) return;
      setActionError(failure(cause));
      if (cause instanceof ApiError && !cause.uncertain) {
        pending.current = null;
        setUncertain(null);
        if (cause.status !== 401) await readAfter(operation.id, signal);
      } else setUncertain(operation);
    }
  }
  async function transition(action: AnalystTransition) {
    if (
      writing.current ||
      pending.current ||
      detailLoading ||
      detailError ||
      actionError?.unauthorized ||
      !canAct(action) ||
      !snapshot
    )
      return;
    const controller = startMutation();
    try {
      await deliver(
        { kind: 'transition', id: snapshot.conversation.id, action },
        controller.signal,
      );
    } finally {
      finishMutation();
    }
  }
  async function sendReply() {
    if (
      writing.current ||
      pending.current ||
      detailLoading ||
      detailError ||
      actionError?.unauthorized ||
      !canReply() ||
      !snapshot ||
      !input.trim() ||
      input.length > 4000
    )
      return;
    const controller = startMutation();
    try {
      await deliver(
        {
          kind: 'reply',
          id: snapshot.conversation.id,
          body: { requestId: crypto.randomUUID(), content: input.trim() },
        },
        controller.signal,
      );
    } finally {
      finishMutation();
    }
  }
  async function verifyPending(retryReply = false) {
    const operation = pending.current;
    if (writing.current || !operation || actionError?.unauthorized) return;
    const controller = startMutation();
    try {
      const next = await readAfter(operation.id, controller.signal);
      if (!next) return;
      if (operation.kind === 'transition') {
        pending.current = null;
        setUncertain(null);
        setNotice(
          'Estado consultado. Confira a situação atual antes de realizar outra ação.',
        );
      } else {
        const saved = next.messages.find(
          (message) =>
            message.request_id === operation.body.requestId &&
            message.role === 'analyst' &&
            message.content === operation.body.content &&
            (!message.sender_id || message.sender_id === analystId),
        );
        if (saved) {
          pending.current = null;
          setUncertain(null);
          setInput('');
          setNotice('Resposta confirmada no histórico.');
        } else if (retryReply && canReply(next.conversation)) {
          await deliver(operation, controller.signal);
        } else
          setActionError({
            message:
              'O envio ainda não foi confirmado. Verifique o histórico antes de tentar novamente.',
            unauthorized: false,
          });
      }
    } finally {
      finishMutation();
    }
  }
  function stopRetry() {
    if (writing.current || pending.current?.kind !== 'reply') return;
    pending.current = null;
    setUncertain(null);
    setInput('');
    setActionError(null);
    setNotice(
      'Tentativa encerrada somente nesta tela. Uma resposta já recebida pelo servidor continua no histórico.',
    );
  }
  return {
    input,
    setInput,
    busy,
    uncertain,
    actionError,
    notice,
    locked: busy || !!uncertain,
    canClaim: canAct('claim'),
    canRelease: canAct('release'),
    canClose: canAct('close'),
    canReply: canReply(),
    transition,
    sendReply,
    verifyPending: () => verifyPending(),
    retryReply: () => verifyPending(true),
    stopRetry,
    filters,
    changeFilters,
    conversations,
    listLoading,
    listError,
    hasMore,
    refresh: () => {
      if (writing.current || pending.current) return;
      setConversations([]);
      setHasMore(false);
      loadList();
    },
    retryList: () => loadList(listQuery.before),
    loadMore: () => {
      if (!listLoading && hasMore) loadList(conversations.at(-1)?.id);
    },
    selected: detailQuery?.id,
    select,
    snapshot,
    detailLoading,
    detailError,
    refreshDetail: () => loadDetail(),
    retryDetail: () => loadDetail(detailQuery?.before),
    loadOlder: () => {
      if (!detailLoading && snapshot?.messagesPage?.nextBefore)
        loadDetail(snapshot.messagesPage.nextBefore);
    },
  };
}
