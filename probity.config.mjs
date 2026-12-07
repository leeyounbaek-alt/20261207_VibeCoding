// Probity 정책 설정 — AI 코딩 에이전트의 파일 쓰기/명령 실행을 사전 차단하는 규칙 모음.
// 6개 개발 정책을 Probity 내장 규칙 5종에 매핑한다. 자세한 설명은 docs/probity-policy.md 참고.
import {
  defineConfig,
  enforceTdd,
  requireCommand,
  forbidContentPattern,
  forbidCommandPattern,
} from '@nizos/probity'

export default defineConfig({
  rules: [
    // ── 정책 1: TDD 원칙 강제 ───────────────────────────────
    // 실패하는 테스트가 먼저 관찰된 뒤에만 구현 쓰기를 허용(AI 검증).
    // JS 소스/테스트 파일에만 적용 — index.html(UI)·문서·설정은 제외해 불필요한 AI 호출/차단을 막는다.
    {
      files: ['parser.js', '**/*.test.js'],
      rules: [enforceTdd()],
    },

    // ── 정책 2: 테스트 실행 전 commit 제한 ──────────────────
    // `git commit`은 직전에 파서 테스트(node parser*.test.js)가 실행됐을 때만 통과.
    // after: write → 테스트 이후 새 파일 쓰기가 있으면 게이트 무효화(다시 테스트해야 함).
    requireCommand({
      before: { kind: 'command', match: /git\s+commit/ },
      command: /node\s+parser[\w.]*test\.js/,
      after: { kind: 'write' },
      reason:
        '커밋 전에 테스트를 돌려야 한다. `node parser.unit.test.js`(또는 node parser.test.js)를 먼저 실행하고, 그 뒤 코드 수정이 없을 때만 커밋하라.',
    }),

    // ── 정책 3: API Key·비밀번호 하드코딩 금지 ──────────────
    // 소스/마크업 파일에만 적용(문서 .md·.env*는 제외 — 문서는 패턴을 예시로 적어야 하고,
    // .env*.local은 비밀값이 들어가야 하는 올바른 위치이며 gitignore됨).
    {
      files: ['**/*.js', '**/*.mjs', '**/*.cjs', '**/*.ts', '**/*.tsx', '**/*.html'],
      rules: [
        forbidContentPattern({
          match:
            /(sk-[A-Za-z0-9]{16,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{30,}|xox[baprs]-[0-9A-Za-z-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:password|passwd|secret|api[_-]?key|access[_-]?token)\s*[:=]\s*['"][^'"]{6,}['"])/i,
          reason:
            'API 키·비밀번호·토큰을 코드에 하드코딩하지 마라. 환경변수(.env*.local, gitignore됨)나 런타임 주입을 써라.',
        }),
      ],
    },

    // ── 정책 4: 위험한 파일 삭제 명령 차단 ──────────────────
    // 재귀/강제 삭제(rm -rf, rmdir /s, del /s|/f, rd /s, Remove-Item -Recurse)를 막는다.
    forbidCommandPattern({
      match:
        /(\brm\s+-[a-z]*[rf][a-z]*|\brmdir\s+\/s|\bdel\s+\/[sfq]|\brd\s+\/s|Remove-Item\b[^|;\n]*-Recurse)/i,
      reason:
        '위험한 재귀/강제 삭제 명령은 차단된다. 지울 대상을 명시적 경로로 하나씩 지우거나 사용자 승인을 받아라.',
    }),

    // ── 정책 5: git force push 금지 ─────────────────────────
    // --force, --force-with-lease, -f 모두 차단(--force\b 는 --force-with-lease 도 포함).
    forbidCommandPattern({
      match: /git\s+push\b[^\n]*(--force\b|\s-f\b)/,
      reason:
        'force push는 금지다. 원격 히스토리를 덮어쓰지 말고, 일반 push 또는 새 커밋으로 해결하라. 꼭 필요하면 사용자 승인을 받아라.',
    }),
  ],
})
