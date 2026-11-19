'use client';

import { useState } from 'react';

import type { Dictionary } from '@/lib/i18n';

type Status = 'idle' | 'sending' | 'sent' | 'stored' | 'error' | 'invalid' | 'limit';

export function ContactForm({ dict }: { dict: Dictionary }) {
  const [status, setStatus] = useState<Status>('idle');
  const [startedAt] = useState(() => Date.now());
  const c = dict.contact;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setStatus('sending');

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.get('name'),
          email: data.get('email'),
          phone: data.get('phone'),
          message: data.get('message'),
          website: data.get('website'),
          startedAt,
        }),
      });
      if (res.ok) {
        const payload = (await res.json().catch(() => null)) as
          | { emailed?: boolean }
          | null;
        form.reset();
        // Stored but not emailed is not the same as delivered. Say so instead
        // of showing a success message the server did not achieve.
        setStatus(payload?.emailed === false ? 'stored' : 'sent');
      } else if (res.status === 429) {
        setStatus('limit');
      } else {
        setStatus(res.status === 400 ? 'invalid' : 'error');
      }
    } catch {
      setStatus('error');
    }
  }

  return (
    <form className="panel contact-form" onSubmit={onSubmit} noValidate={false}>
      {/* Honeypot: hidden from people, filled in by most bots. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
        <label>
          Website
          <input name="website" type="text" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="field">
        <label htmlFor="contact-name">{c.name}</label>
        <input id="contact-name" name="name" type="text" required maxLength={100} autoComplete="name" />
      </div>

      <div className="field">
        <label htmlFor="contact-email">{c.email}</label>
        <input id="contact-email" name="email" type="email" required maxLength={200} autoComplete="email" dir="ltr" />
      </div>

      <div className="field">
        <label htmlFor="contact-phone">{c.phone}</label>
        <input
          id="contact-phone"
          name="phone"
          type="tel"
          maxLength={20}
          autoComplete="tel"
          placeholder={c.phoneHint}
          dir="ltr"
        />
      </div>

      <div className="field">
        <label htmlFor="contact-message">{c.message}</label>
        <textarea id="contact-message" name="message" required maxLength={2000} rows={5} />
      </div>

      <button className="btn btn--primary" type="submit" disabled={status === 'sending'}>
        {status === 'sending' ? c.sending : c.submit}
      </button>

      <p className="small" role="status" aria-live="polite" style={{ marginTop: '1rem', minHeight: '1.25rem' }}>
        {status === 'sent' && c.success}
        {status === 'stored' && c.stored}
        {status === 'error' && c.error}
        {status === 'invalid' && c.invalid}
        {status === 'limit' && c.limit}
      </p>
    </form>
  );
}
