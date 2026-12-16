import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';
import { engine } from './config.mts';
import type { TestRoom } from './contracts.mts';

// Proves the second command waits on the first transaction, not merely runs later.
export async function removalOverlap(room: TestRoom, first: string, second: string) {
  const children: ReturnType<typeof execFile>[] = [];
  function start(body: string, hold: boolean) {
    let output = '',
      error = '';
    const child = execFile(
      engine,
      [
        'exec',
        '-i',
        room.name,
        'psql',
        '-X',
        '-qAt',
        '-U',
        'postgres',
        '-d',
        'postgres',
        '-v',
        'ON_ERROR_STOP=1',
      ],
      { timeout: 20000 },
    );
    children.push(child);
    const done = new Promise<string>((resolve, reject) => {
      child.on('error', reject);
      child.on('close', (code) => (code === 0 ? resolve(output) : reject(Error(error))));
    });
    child.stdout!.on('data', (chunk) => {
      output += String(chunk);
    });
    child.stderr!.on('data', (chunk) => {
      error += String(chunk);
    });
    child.stdin!.write(`begin;set local statement_timeout='12s';${body}\n`);
    if (hold) child.stdin!.write('\\echo LOCK_HELD\n');
    else child.stdin!.end('commit;');
    return { child, done, output: () => output };
  }
  try {
    room.inspect();
    const a = start(first, true);
    for (let n = 0; n < 100 && !a.output().includes('LOCK_HELD'); n++) await delay(40);
    assert.match(a.output(), /LOCK_HELD/);
    const tag = 'removal_race_' + randomUUID().replaceAll('-', '');
    const b = start(`set local application_name='${tag}';${second}`, false);
    let waiting = false;
    for (let n = 0; n < 50; n++) {
      waiting =
        room.sql(
          `select exists(select 1 from pg_stat_activity where application_name='${tag}' and wait_event_type='Lock')`,
        ) === 't';
      if (waiting) break;
      await delay(40);
    }
    assert.ok(waiting, 'Second transaction must actually block on the row or idempotency lock');
    a.child.stdin!.end('commit;');
    await a.done;
    return JSON.parse((await b.done).trim()) as { ok: boolean; result?: unknown };
  } finally {
    for (const child of children) if (child.exitCode === null) child.kill();
  }
}
