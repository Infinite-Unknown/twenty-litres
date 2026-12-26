import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const header = 'Entity,Code,Year,wat_ns_pop__residence_total,wat_unimp_pop__residence_total,wat_lim_pop__residence_total,wat_bas_pop__residence_total,wat_sm_pop__residence_total';

it.each(['\n', '\r\n'])('keeps missing estimates distinct from zero with %j line endings', (eol) => {
  const root = mkdtempSync(join(tmpdir(), 'twenty-litres-'));
  try {
    for (const dir of ['scripts', 'data-raw', 'src/data']) mkdirSync(join(root, dir), { recursive: true });
    const script = join(root, 'scripts/build-data.mjs');
    copyFileSync('scripts/build-data.mjs', script);
    const csv = [header, 'Example,XXX,2000,0, ,2,3,', 'Example,XXX,2001,1,2,3,4,5', ''].join(eol);
    writeFileSync(join(root, 'data-raw/jmp-water.csv'), csv);
    execFileSync(process.execPath, [script]);
    const { entities } = JSON.parse(readFileSync(join(root, 'src/data/water.json'), 'utf8'));
    expect(entities[0].levels.map((level: (number | null)[]) => level.slice(0, 2))).toEqual([
      [0, 1], [null, 2], [2, 3], [3, 4], [null, 5],
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
