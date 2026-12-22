import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, MessageCircle, Send } from 'lucide-react';
import { api, type Conversation, type Message } from '../lib/api';
import { formatPriceLabel, formatShortDate } from '../lib/formatters';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { AccessGate } from '../components/features/auth/AccessGate';
import { Alert } from '../components/ui/Alert';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { ButtonLink, IconButton } from '../components/ui/Button';
import { EmptyState, ErrorState, PageLoader } from '../components/ui/StateViews';
import { cn } from '../lib/cn';

function dayKey(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10);
}

export function MessagesPage() {
  const { id: activeConvoId } = useParams();
  const navigate = useNavigate();
  const { lang, t } = useLanguage();
  const { session, userId, isVerified, loading: authLoading, setUnreadCount, subscribeToMessages } = useAuth();
  const { toast } = useToast();
  useDocumentTitle(t.messages.title);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const activeConvoIdRef = useRef<string | undefined>(activeConvoId);
  activeConvoIdRef.current = activeConvoId;
  const convoReqIdRef = useRef(0);

  const loadConversations = async () => {
    const reqId = ++convoReqIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const list = await api.getConversations();
      if (reqId !== convoReqIdRef.current) return;
      setConversations(list);
    } catch (err) {
      if (reqId !== convoReqIdRef.current) return;
      setError(err instanceof Error ? err.message : t.common.errorDesc);
    } finally {
      if (reqId === convoReqIdRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (!session) return;
    void loadConversations();
    return () => {
      convoReqIdRef.current += 1;
    };
  }, [session?.user.id]);

  useEffect(() => {
    setSendError(null);
    if (!session || !activeConvoId) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    void api
      .getMessages(activeConvoId)
      .then((msgs) => {
        if (cancelled) return;
        setMessages(msgs);
        return api.markConversationRead(activeConvoId);
      })
      .then((unread) => {
        if (cancelled || unread === undefined) return;
        setUnreadCount(unread);
        setConversations((prev) =>
          prev.map((c) => (c.id === activeConvoId ? { ...c, unread_count: 0 } : c))
        );
      })
      .catch((err) => {
        if (!cancelled) setSendError(err instanceof Error ? err.message : t.common.errorDesc);
      });
    return () => {
      cancelled = true;
    };
  }, [session, activeConvoId, setUnreadCount, t.common.errorDesc]);

  // Centralized realtime subscription from AuthContext
  useEffect(() => {
    if (!session) return;
    const unsub = subscribeToMessages((msg) => {
      const currentConvoId = activeConvoIdRef.current;
      if (msg.conversation_id === currentConvoId) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        if (msg.sender_id !== userId && currentConvoId) {
          void api.markConversationRead(currentConvoId).then(setUnreadCount);
        }
      }
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === msg.conversation_id);
        if (!exists) {
          void api.getConversations().then(setConversations);
          return prev;
        }
        return prev
          .map((c) =>
            c.id === msg.conversation_id
              ? {
                  ...c,
                  last_message: msg,
                  unread_count:
                    msg.conversation_id !== currentConvoId && msg.sender_id !== userId
                      ? c.unread_count + 1
                      : c.unread_count,
                }
              : c
          )
          .sort((a, b) =>
            (b.last_message?.created_at || b.created_at).localeCompare(
              a.last_message?.created_at || a.created_at
            )
          );
      });
    });
    return unsub;
  }, [session, userId, setUnreadCount, subscribeToMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (authLoading) return <PageLoader />;
  if (!session) {
    return (
      <AccessGate
        icon={<MessageCircle className="w-7 h-7" aria-hidden="true" />}
        title={t.messages.title}
        description={t.listing.loginToMessage}
        actionLabel={t.nav.login}
        actionTo="/auth?next=%2Fmessages"
        actionVariant="brand"
      />
    );
  }

  const activeConvo = conversations.find((c) => c.id === activeConvoId) ?? null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !activeConvoId || !isVerified || sending) return;
    setSending(true);
    setSendError(null);
    setDraft('');
    try {
      const sent = await api.sendMessage(activeConvoId, text);
      setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.messages.sendFailed;
      setSendError(msg);
      toast.error(msg);
      setDraft(text);
    } finally {
      setSending(false);
    }
  };

  const formatDividerLabel = (iso: string) => {
    const today = dayKey(new Date().toISOString());
    const yday = dayKey(new Date(Date.now() - 86400 * 1000).toISOString());
    const k = dayKey(iso);
    if (k === today) return t.messages.today;
    if (k === yday) return t.messages.yesterday;
    return formatShortDate(iso, lang);
  };

  if (loading) return <PageLoader />;
  if (error && conversations.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10">
        <ErrorState message={error} onRetry={loadConversations} />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6">
      <h1 className="text-2xl font-bold font-heading text-[var(--text-primary)] mb-4">
        {t.messages.title}
      </h1>

      {conversations.length === 0 ? (
        <EmptyState
          as="h2"
          title={t.messages.emptyTitle}
          description={t.messages.emptyDesc}
          action={
            <ButtonLink to="/listings" variant="brand">
              {t.nav.listings}
            </ButtonLink>
          }
        />
      ) : (
        <div className="um-card overflow-hidden grid grid-cols-1 md:grid-cols-[260px_1fr] lg:grid-cols-[320px_1fr] h-[calc(100dvh-13.5rem)] md:h-[68vh] min-h-[380px]">
          {/* Conversation list */}
          <aside
            className={cn(
              'border-r border-[var(--border-default)] overflow-y-auto h-full',
              activeConvoId ? 'hidden md:block' : 'block'
            )}
          >
            {conversations.map((c) => {
              const selected = c.id === activeConvoId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => navigate(`/messages/${c.id}`)}
                  className={cn(
                    'w-full text-left p-3.5 flex items-center gap-3 border-b border-[var(--border-default)] transition-colors cursor-pointer min-h-[68px]',
                    selected ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--bg-subtle)]'
                  )}
                >
                  {c.listing?.image_url ? (
                    <img
                      src={c.listing.image_url}
                      alt={c.listing.title}
                      width={48}
                      height={48}
                      loading="lazy"
                      decoding="async"
                      className="w-12 h-12 rounded-xl object-cover bg-[var(--bg-inset)] shrink-0"
                    />
                  ) : (
                    <Avatar name={c.other_user?.first_name || 'U'} size="lg" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-[var(--text-primary)] truncate inline-flex items-center gap-1">
                        {c.other_user?.first_name}
                        {c.other_user?.is_verified && (
                          <BadgeCheck
                            className="w-3.5 h-3.5 text-[var(--status-verified)] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                      {c.unread_count > 0 && (
                        <Badge variant="counter">{c.unread_count}</Badge>
                      )}
                    </div>
                    <div className="text-xs font-medium text-[var(--accent-primary)] truncate">
                      {c.listing?.title}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                      {c.last_message?.body || '—'}
                    </div>
                  </div>
                </button>
              );
            })}
          </aside>

          {/* Chat panel */}
          <section
            className={cn(
              'flex flex-col min-w-0 h-full overflow-hidden',
              activeConvoId ? 'flex' : 'hidden md:flex'
            )}
          >
            {!activeConvo ? (
              <div className="flex-1 flex items-center justify-center text-sm text-[var(--text-muted)] p-6 text-center">
                {t.messages.selectConversation}
              </div>
            ) : (
              <>
                <div className="p-3 border-b border-[var(--border-default)] flex items-center justify-between gap-3 bg-[var(--bg-surface)] shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <IconButton
                      label={t.messages.back}
                      size="md"
                      onClick={() => navigate('/messages')}
                      className="md:hidden"
                    >
                      <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                    </IconButton>
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[var(--text-primary)] truncate flex items-center gap-1">
                        {activeConvo.other_user?.first_name}
                        {activeConvo.other_user?.is_verified && (
                          <BadgeCheck
                            className="w-3.5 h-3.5 text-[var(--status-verified)]"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      {activeConvo.listing && (
                        <div className="text-xs text-[var(--text-muted)] truncate tabular-nums">
                          {activeConvo.listing.title} · {formatPriceLabel(activeConvo.listing, t)}
                        </div>
                      )}
                    </div>
                  </div>
                  {activeConvo.listing && (
                    <ButtonLink
                      to={`/listings/${activeConvo.listing.id}`}
                      variant="secondary"
                      size="sm"
                      className="shrink-0"
                    >
                      {t.messages.openListing}
                    </ButtonLink>
                  )}
                </div>

                <div
                  role="log"
                  aria-live="polite"
                  className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-[var(--bg-canvas)]"
                >
                  {messages.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] text-center py-8">
                      {t.messages.emptyThread}
                    </p>
                  ) : (
                    messages.map((m, idx) => {
                      const isMine = m.sender_id === userId;
                      const prevDay = idx > 0 ? dayKey(messages[idx - 1].created_at) : null;
                      const curDay = dayKey(m.created_at);
                      const showDivider = curDay !== prevDay;
                      return (
                        <React.Fragment key={m.id}>
                          {showDivider && (
                            <div className="flex justify-center py-1">
                              <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[11px] font-medium text-[var(--text-muted)]">
                                {formatDividerLabel(m.created_at)}
                              </span>
                            </div>
                          )}
                          <div className={cn('flex', isMine ? 'justify-end' : 'justify-start')}>
                            <div
                              className={cn(
                                'max-w-[82%] rounded-2xl px-3.5 py-2 text-sm shadow-[var(--shadow-xs)] break-words',
                                isMine
                                  ? 'bg-[var(--brand-action)] text-white rounded-br-md'
                                  : 'bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-bl-md border border-[var(--border-default)]'
                              )}
                            >
                              <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                              <div
                                className={cn(
                                  'text-[10px] mt-1 tabular-nums',
                                  isMine ? 'text-white/70 text-right' : 'text-[var(--text-muted)]'
                                )}
                              >
                                {new Date(m.created_at).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            </div>
                          </div>
                        </React.Fragment>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                {sendError && (
                  <div className="px-3 pt-2 bg-[var(--bg-surface)] shrink-0">
                    <Alert tone="danger">{sendError}</Alert>
                  </div>
                )}

                {!isVerified ? (
                  <div className="p-3 bg-[var(--status-warning-bg)] text-xs font-semibold text-[var(--status-warning)] text-center shrink-0">
                    {t.messages.verifyNotice}{' '}
                    <Link to="/verify" className="underline text-[var(--accent-primary)]">
                      {t.sell.startVerify}
                    </Link>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSend}
                    className="p-3 bg-[var(--bg-surface)] border-t border-[var(--border-default)] flex items-center gap-2 shrink-0"
                  >
                    <label htmlFor="chat-input" className="sr-only">
                      {t.messages.typePlaceholder}
                    </label>
                    <input
                      id="chat-input"
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={t.messages.typePlaceholder}
                      maxLength={2000}
                      className="flex-1 min-w-0 h-11 rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:bg-[var(--bg-surface)] focus:border-[var(--focus-ring)]"
                    />
                    <IconButton
                      type="submit"
                      label={t.messages.send}
                      variant="primary"
                      size="lg"
                      loading={sending}
                      disabled={!draft.trim()}
                    >
                      <Send className="w-4 h-4" aria-hidden="true" />
                    </IconButton>
                  </form>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
