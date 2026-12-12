import { useEffect, useState } from 'react';
import {
  listConversations,
  getConversation,
  type Conversation,
  type ConversationState,
  type ConversationSnapshot,
} from '@/entities/conversation';
import { ApiError } from '@/shared/api/request';

export type ConsoleFilters = {
  state: ConversationState | '';
  assignment: 'all' | 'mine';
};
type Failure = { message: string; unauthorized: boolean };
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

  useEffect(() => {
    const controller = new AbortController();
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
    setSnapshot(null);
    setDetailError(null);
    setDetailLoading(id !== null);
    setDetailQuery(id ? { id, revision: 0 } : null);
  }
  function changeFilters(next: ConsoleFilters) {
    setFilters(next);
    setConversations([]);
    setHasMore(false);
    setListError(null);
    setListLoading(true);
    setListQuery((query) => ({ revision: query.revision + 1 }));
    select(null);
  }
  function loadList(before?: string) {
    setListLoading(true);
    setListError(null);
    setListQuery((query) => ({ before, revision: query.revision + 1 }));
  }
  function loadDetail(before?: string) {
    if (!detailQuery) return;
    setDetailLoading(true);
    setDetailError(null);
    setDetailQuery({
      id: detailQuery.id,
      before,
      revision: detailQuery.revision + 1,
    });
  }
  return {
    filters,
    changeFilters,
    conversations,
    listLoading,
    listError,
    hasMore,
    refresh: () => {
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
