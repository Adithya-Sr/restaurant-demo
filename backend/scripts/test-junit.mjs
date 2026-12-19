import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const report = process.env.REPORT;
if (!report) {
  console.error('Set REPORT to the path of the JUnit file to write.');
  process.exit(2);
}
mkdirSync(path.dirname(path.resolve(report)), { recursive: true });

const { status } = spawnSync(
  process.execPath,
  [
    '--import', 'tsx', '--test',
    '--test-reporter=spec', '--test-reporter-destination=stdout',
    '--test-reporter=junit', `--test-reporter-destination=${report}`,
    'test/**/*.test.ts',
  ],
  { stdio: 'inherit' },
);
process.exit(status ?? 1);
