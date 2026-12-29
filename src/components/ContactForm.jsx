import { useState } from 'react';
import { ArrowRight, LoaderCircle } from 'lucide-react';

const emptyForm = { name: '', email: '', subject: '', message: '' };

export default function ContactForm() {
  const [form, setForm] = useState(emptyForm);
  const [status, setStatus] = useState('idle');
  const [feedback, setFeedback] = useState('');
  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    const cleanForm = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]));
    if (!cleanForm.name || cleanForm.name.length > 100) {
      setStatus('error');
      setFeedback('Enter your name (100 characters or fewer).');
      return;
    }
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/u.test(cleanForm.email) || cleanForm.email.length > 254) {
      setStatus('error');
      setFeedback('Enter a valid email address.');
      return;
    }
    if (!cleanForm.subject || cleanForm.subject.length > 200) {
      setStatus('error');
      setFeedback('Enter a subject (200 characters or fewer).');
      return;
    }
    if (cleanForm.message.length < 3 || cleanForm.message.length > 10000) {
      setStatus('error');
      setFeedback('Enter a message between 3 and 10,000 characters.');
      return;
    }
    setStatus('sending');
    setFeedback('Sending your message…');
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cleanForm),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Your message could not be sent. Please try again.');
      setStatus('success');
      setFeedback(result.message || 'Thanks for reaching out — your message has been received.');
      setForm(emptyForm);
    } catch (error) {
      setStatus('error');
      setFeedback(error.message || 'A network error occurred. Please try again.');
    }
  };

  return (
    <form className="contact-form" onSubmit={submit}>
      <label className="contact-field">
        <span>Your name</span>
        <input type="text" name="name" autoComplete="name" required maxLength={100} value={form.name} onChange={update('name')} placeholder="Your name" />
      </label>
      <label className="contact-field">
        <span>Email address</span>
        <input type="email" name="email" autoComplete="email" required maxLength={254} value={form.email} onChange={update('email')} placeholder="you@example.com" />
      </label>
      <label className="contact-field">
        <span>Subject</span>
        <input type="text" name="subject" required maxLength={200} value={form.subject} onChange={update('subject')} placeholder="What would you like to talk about?" />
      </label>
      <label className="contact-field">
        <span>Message</span>
        <textarea name="message" required minLength={3} maxLength={10000} rows={5} value={form.message} onChange={update('message')} placeholder="Tell me a little about what you have in mind…" />
      </label>
      <div className="contact-form-bottom">
        <p className={`contact-form-feedback ${status}`} aria-live={status === 'error' ? 'assertive' : 'polite'}>{feedback || 'Your message goes straight to my inbox.'}</p>
        <button className="button button-primary" type="submit" disabled={status === 'sending'}>
          {status === 'sending' ? <><LoaderCircle className="button-spinner" size={16} /> Sending…</> : <>Send message <ArrowRight size={16} /></>}
        </button>
      </div>
    </form>
  );
}
