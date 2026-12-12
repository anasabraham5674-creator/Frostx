import { createHash, randomUUID } from 'node:crypto';
import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

export const MAX_SUBMISSIONS_PER_CUSTOMER = 2;
const MAX_TOTAL_RECORDS = 500;

// Vercel functions run on a read-only bundle; only the temp folder is writable.
const DATA_DIR = process.env.VERCEL
  ? path.join(tmpdir(), 'frostx-data')
  : path.join(process.cwd(), 'data');

const DATA_FILE = path.join(DATA_DIR, 'contact-submissions.jsonl');

export type ContactRecord = {
  id: string;
  createdAt: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  ipHash: string;
};

export function hashIp(ip: string): string {
  return createHash('sha256').update(ip).digest('hex');
}

async function readAll(): Promise<ContactRecord[]> {
  try {
    const raw = await readFile(DATA_FILE, 'utf8');
    return raw
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as ContactRecord);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

// Serialises check-then-save so two parallel requests cannot both pass the limit.
let queue: Promise<unknown> = Promise.resolve();

/**
 * Saves a submission unless this customer already reached the limit.
 * A customer is counted by hashed IP and by email; the higher count applies.
 */
export function saveIfUnderLimit(
  input: Omit<ContactRecord, 'id' | 'createdAt'>,
): Promise<'saved' | 'limit'> {
  const run = queue.then(async () => {
    const records = await readAll();
    if (records.length >= MAX_TOTAL_RECORDS) return 'limit' as const;
    const byIp = records.filter((r) => r.ipHash === input.ipHash).length;
    const byEmail = records.filter((r) => r.email.toLowerCase() === input.email.toLowerCase()).length;
    if (Math.max(byIp, byEmail) >= MAX_SUBMISSIONS_PER_CUSTOMER) return 'limit' as const;

    const record: ContactRecord = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      ...input,
    };
    await mkdir(DATA_DIR, { recursive: true });
    await appendFile(DATA_FILE, `${JSON.stringify(record)}\n`, 'utf8');
    return 'saved' as const;
  });
  queue = run.catch(() => undefined);
  return run;
}
