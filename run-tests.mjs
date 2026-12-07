// 모든 파서 테스트를 한 번에 돌리는 러너 (유닛·픽스처는 항상, 통합은 실데이터 있을 때만)

import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

// 항상 도는 이식 가능 테스트 + (CSV 있을 때만) 실데이터 통합 테스트
const suites = [
  { file: 'parser.unit.test.js', always: true },
  { file: 'parser.fixture.test.js', always: true },
  { file: 'parser.test.js', always: false, needs: 'KakaoTalkChats.csv' },
];

let failed = 0;
for (const s of suites) {
  if (!s.always && !existsSync(join(here, s.needs))) {
    console.log(`\n### SKIP ${s.file} — ${s.needs} 없음 (비공개 실데이터)`);
    continue;
  }
  console.log(`\n### RUN ${s.file}`);
  const r = spawnSync(process.execPath, [join(here, s.file)], { stdio: 'inherit' });
  if (r.status !== 0) failed++;
}

console.log(`\n==== ${failed === 0 ? 'ALL SUITES PASS' : failed + ' SUITE(S) FAILED'} ====`);
process.exit(failed === 0 ? 0 : 1);
