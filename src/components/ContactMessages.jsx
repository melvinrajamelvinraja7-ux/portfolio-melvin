import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, Inbox, LoaderCircle, Mail, RefreshCw, Search, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { adminRequest } from '../services/api';
import { safeMailto } from '../utils/safeUrl';

function formatDate(value, includeTime = false) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  return new Intl.DateTimeFormat(undefined, includeTime
    ? { dateStyle: 'medium', timeStyle: 'short' }
    : { dateStyle: 'medium' }).format(date);
}

export default function ContactMessages() {
  const [messages, setMessages] = useState([]);
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState('');

  const loadMessages = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    try {
      const result = await adminRequest('/api/admin/contact');
      setMessages(Array.isArray(result.messages) ? result.messages : []);
      setError('');
    } catch (requestError) {
      setError(requestError.message || 'Unable to load messages.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadMessages();
    const interval = window.setInterval(() => loadMessages(true), 15000);
    const onFocus = () => loadMessages(true);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [loadMessages]);

  const ordered = useMemo(() => messages
    .filter((message) => filter === 'all' || (filter === 'unread' ? !message.read : message.read))
    .filter((message) => {
      const term = query.trim().toLowerCase();
      return !term || [message.name, message.email, message.subject, message.message].some((value) => String(value || '').toLowerCase().includes(term));
    })
    .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt)), [messages, filter, query]);

  const openMessage = async (message) => {
    setDetailLoading(true);
    setError('');
    try {
      const result = await adminRequest(`/api/admin/contact/${encodeURIComponent(message.id)}`);
      const fullMessage = result.message;
      setSelected(fullMessage);
      if (!fullMessage.read) {
        const updated = await adminRequest(`/api/admin/contact/${encodeURIComponent(message.id)}/read`, { method: 'PATCH' });
        const readMessage = updated.message || { ...fullMessage, read: true, readAt: new Date().toISOString() };
        setSelected(readMessage);
        setMessages((current) => current.map((item) => item.id === message.id ? readMessage : item));
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to open this message.');
    } finally {
      setDetailLoading(false);
    }
  };

  const deleteMessage = async (message) => {
    if (!window.confirm(`Delete the message from ${message.name}? This cannot be undone.`)) return;
    setDeletingId(message.id);
    setError('');
    try {
      await adminRequest(`/api/admin/contact/${encodeURIComponent(message.id)}`, { method: 'DELETE' });
      setMessages((current) => current.filter((item) => item.id !== message.id));
      if (selected?.id === message.id) setSelected(null);
    } catch (requestError) {
      setError(requestError.message || 'The message could not be deleted.');
    } finally {
      setDeletingId(null);
    }
  };

  const unreadCount = messages.filter((message) => !message.read).length;

  return (
    <section className="contact-messages" aria-labelledby="contact-messages-title">
      <header className="admin-page-heading contact-inbox-heading">
        <div><p className="eyebrow">MESSAGES FROM YOUR PORTFOLIO</p><h1 id="contact-messages-title">Contact<span>.</span></h1><p>Real submissions are stored by the local API. New messages refresh automatically.</p></div>
        <button className="inbox-refresh" type="button" onClick={() => loadMessages(true)} disabled={refreshing} aria-label="Refresh messages">
          <RefreshCw size={15} className={refreshing ? 'is-spinning' : ''} /> Refresh
        </button>
      </header>

      <div className="inbox-summary"><span><Inbox size={15} /> {messages.length} {messages.length === 1 ? 'message' : 'messages'}</span><span><i className="unread-indicator" /> {unreadCount} unread</span><span className="inbox-poll-note">AUTO-REFRESH · 15 SEC</span></div>

      {error && <div className="inbox-error" role="alert"><span>{error}</span><button type="button" onClick={() => loadMessages(true)}>Retry</button></div>}

      <AnimatePresence mode="wait" initial={false}>
        {selected ? (
          <motion.article className="message-detail-panel" key="message-detail" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.2 }}>
            <div className="message-detail-toolbar"><button className="message-back" type="button" onClick={() => setSelected(null)}><ArrowLeft size={15} /> Back to messages</button><button className="message-delete-button" type="button" onClick={() => deleteMessage(selected)} disabled={deletingId === selected.id}><Trash2 size={15} /> {deletingId === selected.id ? 'Deleting…' : 'Delete'}</button></div>
            {detailLoading && <div className="detail-loading"><LoaderCircle size={17} className="is-spinning" /> Loading message…</div>}
            <div className="message-detail-content">
              <div className="message-detail-state"><span className="message-read-badge"><Check size={12} /> Read</span><span>{formatDate(selected.createdAt, true)}</span></div>
              <h2>{selected.subject}</h2>
              <div className="message-sender"><span className="sender-avatar">{String(selected.name || '?').trim().slice(0, 1).toUpperCase()}</span><div><strong>{selected.name}</strong>{safeMailto(selected.email) ? <a href={safeMailto(selected.email)}>{selected.email} <ArrowUpRight size={12} /></a> : <span>{selected.email}</span>}</div></div>
              <div className="message-body">{selected.message}</div>
              {selected.readAt && <p className="read-time">Marked read {formatDate(selected.readAt, true)}</p>}
            </div>
          </motion.article>
        ) : (
          <motion.div className="message-list-panel" key="message-list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            <div className="message-list-controls"><label className="message-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, email, subject…" aria-label="Search contact messages" /></label><label className="message-filter"><span>SHOW</span><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">All messages</option><option value="unread">Unread</option><option value="read">Read</option></select></label></div>
            {loading ? <div className="inbox-state"><LoaderCircle size={22} className="is-spinning" /><span>Loading messages…</span></div> : ordered.length ? (
              <div className="message-list" role="list">{ordered.map((message) => (
                <article className={`message-row ${message.read ? 'is-read' : 'is-unread'}`} key={message.id} role="listitem">
                  <button className="message-row-open" type="button" onClick={() => openMessage(message)}>
                    <span className="message-row-status" aria-label={message.read ? 'Read' : 'Unread'} />
                    <span className="message-row-sender"><strong>{message.name}</strong><span>{message.email}</span></span>
                    <span className="message-row-copy"><strong>{message.subject}</strong><span>{String(message.message).replace(/\s+/gu, ' ').slice(0, 112)}{message.message.length > 112 ? '…' : ''}</span></span>
                    <time dateTime={message.createdAt}>{formatDate(message.createdAt)}</time>
                  </button>
                  <button className="message-row-delete" type="button" onClick={() => deleteMessage(message)} disabled={deletingId === message.id} aria-label={`Delete message from ${message.name}`}><Trash2 size={15} /></button>
                </article>
              ))}</div>
            ) : <div className="inbox-state inbox-empty"><span className="inbox-empty-icon"><Mail size={22} /></span><strong>{messages.length ? 'No matching messages' : 'Your inbox is quiet'}</strong><p>{messages.length ? 'Try a different search or filter.' : 'Messages sent through the portfolio contact form will appear here.'}</p></div>}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
