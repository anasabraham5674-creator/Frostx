import { NextResponse } from 'next/server';

import { hashIp, MAX_SUBMISSIONS_PER_CUSTOMER, saveIfUnderLimit } from '@/lib/contact/store';

export const dynamic = 'force-dynamic';

const MAX = { name: 100, email: 200, phone: 20, message: 2000 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9 ()-]{6,20}$/;
// A person needs a few seconds to fill the form; bots submit almost instantly.
const MIN_FILL_MS = 3000;

function clean(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  return forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }

  // Bot checks: a filled honeypot, or a form submitted too fast, is dropped silently.
  const startedAt = Number(body.startedAt);
  const tooFast = !Number.isFinite(startedAt) || Date.now() - startedAt < MIN_FILL_MS;
  if (clean(body.website, 200) !== '' || tooFast) {
    return NextResponse.json({ ok: true });
  }

  const name = clean(body.name, MAX.name);
  const email = clean(body.email, MAX.email);
  const phone = clean(body.phone, MAX.phone);
  const message = clean(body.message, MAX.message);

  if (!name || !EMAIL_RE.test(email) || !message) {
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }
  if (phone && !PHONE_RE.test(phone)) {
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }

  const saved = await saveIfUnderLimit({
    name,
    email,
    phone,
    message,
    ipHash: hashIp(clientIp(request)),
  });
  if (saved === 'limit') {
    return NextResponse.json(
      { error: 'limit', max: MAX_SUBMISSIONS_PER_CUSTOMER },
      { status: 429 },
    );
  }

  // The submission is already stored, so a failed email does not lose it.
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  const from = process.env.CONTACT_FROM_EMAIL;
  if (!apiKey || !to || !from) {
    console.error('Contact form: RESEND_API_KEY, CONTACT_TO_EMAIL or CONTACT_FROM_EMAIL is not set');
    return NextResponse.json({ ok: true, emailed: false, warning: 'email-not-configured' });
  }

  const text = [`Name: ${name}`, `Email: ${email}`, `Phone: ${phone || '—'}`, '', message].join('\n');

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: email,
      subject: `FrostX contact: ${name}`,
      text,
    }),
  });

  if (!res.ok) {
    console.error('Contact form: email provider responded', res.status);
    return NextResponse.json({ ok: true, emailed: false, warning: 'email-provider-failed' });
  }

  return NextResponse.json({ ok: true, emailed: true });
}
