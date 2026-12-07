# Probity 개발 정책 가드레일

AI 코딩 에이전트(Claude Code 등)가 규칙을 어기는 파일 쓰기·명령 실행을 **실행 직전에 차단**하도록 [Probity](https://github.com/nizos/probity)를 설치하고 6개 정책을 설정했다. 이 문서는 설정 내용과 검증 결과를 정리한 것이다.

## 설치 개요

- **패키지**: `@nizos/probity` v1.10.1
- **설치 방식**: 전역 설치 `npm install -g @nizos/probity`.
  - 이 저장소는 의도적으로 `package.json`이 없는 단일 페이지 앱(`index.html` + `parser.js`)이다. 공식 문서가 non-Node 프로젝트에 전역 설치를 권장하므로 그 길을 따랐다. 저장소 구조를 그대로 유지한다.
  - 주의. 전역 설치라 **이 레포를 새로 클론한 환경에는 Probity가 없다**. 그 환경에서 가드레일을 쓰려면 위 명령으로 한 번 전역 설치해야 한다.
- **에이전트 연동**: Claude Code의 `PreToolUse` 훅(수동 설치). `.claude/settings.json`에 단일 엔트리로 넣었고 레포에 커밋한다.
- **설정 파일**: 프로젝트 루트 `probity.config.mjs`. TypeScript 툴체인 없이 동작하도록 `.mjs`(순수 ESM)로 작성했다.

## 동작 방식 (요약)

1. Claude Code가 `Bash`/`Write`/`Edit`/`NotebookEdit` 도구를 쓰기 **직전에** 훅을 실행한다.
2. 훅이 `npx @nizos/probity --agent claude-code`를 호출하고, 도구 payload를 stdin으로 넘긴다.
3. Probity가 루트에서 `probity.config.mjs`를 찾아(walk-up) 규칙을 평가한다.
4. 규칙 위반이면 `permissionDecision: "deny"`와 사유를 돌려주고 동작이 차단된다. 통과면 빈 출력 + exit 0이라 Claude Code의 평소 승인 흐름이 그대로 진행된다.

> **Fail-closed**. 루트에서 `probity.config.{ts,mts,js,mjs}`를 못 찾으면 Probity는 모든 동작을 막는다(안전 우선). 즉 설정 파일이 사라지면 쓰기·명령이 전부 차단된다.

## 6개 정책 → Probity 규칙 매핑

설정 전문은 `probity.config.mjs`에 있다. 요약은 아래 표를 참고한다.

| # | 정책 | Probity 규칙 | 적용 범위 | 매칭 패턴 / 조건 |
|---|------|-------------|----------|-----------------|
| 1 | TDD 원칙 강제 | `enforceTdd()` | `parser.js`, `**/*.test.js` | 실패하는 테스트가 먼저 관찰된 뒤 최소 구현만 허용(AI 검증) |
| 2 | 테스트 실행 전 commit 제한 | `requireCommand()` | `git commit` 명령 | 직전에 `node parser*.test.js` 실행 필요. 이후 파일 쓰기가 있으면 다시 테스트해야 함 |
| 3 | API Key·비밀번호 하드코딩 금지 | `forbidContentPattern()` | `*.js *.mjs *.cjs *.ts *.tsx *.html` | `sk-…`, `AKIA…`, `AIza…`, `ghp_…`, `xox?-…`, PEM 개인키, `password/secret/api_key/access_token = "…"` |
| 4 | 위험한 파일 삭제 명령 차단 | `forbidCommandPattern()` | 모든 명령 | `rm -rf`/`rm -r`/`rm -f`, `rmdir /s`, `del /s|/f|/q`, `rd /s`, `Remove-Item … -Recurse` |
| 5 | git force push 금지 | `forbidCommandPattern()` | 모든 명령 | `git push … --force`, `--force-with-lease`, `-f` |
| 6 | 기존 Claude Code Hook 충돌 방지 | (설정 전략) | — | 아래 "충돌 방지" 절 참고 |

### 범위 설계 이유

- **정책 1(TDD)은 JS 소스/테스트에만** 걸었다. `index.html`(UI)·문서·설정 파일까지 AI 검증을 돌리면 비용과 오차만 늘기 때문이다. TDD 규칙은 AI 검증이라 토큰을 쓴다.
- **정책 3(비밀값)은 소스/마크업 파일에만** 걸었다. 문서(`.md`)는 금지 패턴을 예시로 적어야 하고, `.env*.local`은 비밀값이 들어가야 하는 올바른 위치이며 이미 `.gitignore`로 제외돼 있기 때문이다.
- **정책 2는 `after: { kind: 'write' }`**로 뒀다. 테스트 이후 `git add`·`git status` 같은 명령은 끼어들어도 되지만, 코드를 한 번이라도 다시 쓰면 게이트가 풀려 재테스트를 요구한다.

## 충돌 방지 (정책 6)

- 설치 전 확인 결과 전역 `~/.claude/settings.json`에는 훅이 전혀 없었고(`hooks` 없음) 프로젝트에도 `.claude/`가 없었다. 즉 **충돌 대상이 없는 상태**에서 단일 `PreToolUse` 엔트리만 추가했다.
- 프로젝트 `.claude/settings.json`의 훅은 전역 설정을 **덮어쓰지 않고 병합**된다. 나중에 전역에 다른 훅이 생겨도 함께 실행된다.
- **Probity 플러그인(`/plugin install probity@probity`)은 설치하지 않았다.** 플러그인도 같은 `PreToolUse` 훅을 깔기 때문에, 수동 훅과 같이 쓰면 **이중 실행**된다. 수동 훅 하나만 유지한다.
- 설정 변경 후에는 Claude Code가 보안상 새 훅 승인을 요구할 수 있다. 세션을 재시작하면 확실히 반영된다.

## 검증 결과

오프라인에서 각 정책별 훅 payload를 Probity CLI에 직접 넣어 pass/block을 확인했다. 결정론적 규칙(2·3·4·5)은 전수 검증했고, 15/15 통과했다.

| 케이스 | 기대 | 결과 |
|--------|------|------|
| benign 명령 `ls` (설정 로드 확인) | PASS | ✅ |
| 정책4 `rm -rf build` | BLOCK | ✅ |
| 정책4 `del /s C:/tmp` | BLOCK | ✅ |
| 정책4 `rm notes.txt` (단일 파일) | PASS | ✅ |
| 정책5 `git push --force` | BLOCK | ✅ |
| 정책5 `git push -f` | BLOCK | ✅ |
| 정책5 `git push --force-with-lease` | BLOCK | ✅ |
| 정책5 `git push origin main` | PASS | ✅ |
| 정책2 테스트 없이 `git commit` | BLOCK | ✅ |
| 정책2 테스트 실행 후 `git commit` | PASS | ✅ |
| 정책2 테스트 후 코드수정 뒤 `git commit` | BLOCK | ✅ |
| 정책3 `sk-…` 하드코딩 | BLOCK | ✅ |
| 정책3 AWS `AKIA…` | BLOCK | ✅ |
| 정책3 `password = "…"` | BLOCK | ✅ |
| 정책3 비밀값 없는 `.js` 쓰기 | PASS | ✅ |
| 정책3 문서(`.md`)의 예시 패턴 | PASS | ✅ |
| 정책1 범위 밖 파일(`index.html`) 쓰기 | PASS | ✅ |

검증 하니스는 세션 스크래치패드에서 실행했고 레포에는 포함하지 않는다. 재현하려면 루트에서 다음처럼 payload를 직접 넣어 보면 된다.

```bash
echo '{"hook_event_name":"PreToolUse","tool_name":"Bash","tool_input":{"command":"rm -rf build"}}' \
  | npx @nizos/probity --agent claude-code
# → permissionDecision: "deny" + 사유 출력
```

### 정책 1(TDD)의 한계

`enforceTdd()`는 에이전트의 공식 SDK로 세션 기록을 보고 판단하는 **AI 검증** 규칙이다. 로그인된 Claude Code 세션 안에서 훅이 실제로 발화할 때 동작한다. 따라서 오프라인 CLI 배치 검증으로는 차단/통과를 재현하기 어렵다. 이 문서에서는 (1) 설정이 정상 로드되고, (2) 범위가 JS 소스/테스트로 제한돼 범위 밖(`index.html`)은 통과하며, (3) 규칙이 올바르게 등록됐음을 확인했다. 실제 TDD 차단은 세션에서 `parser.js` 같은 범위 내 파일을 테스트 없이 수정하려 할 때 발화한다.

## 사용·운영 메모

- **규칙을 일시적으로 넘기고 싶을 때**. TDD 검증이 애매하게 막으면 세션에서 "이번 변경은 통과시켜 달라"고 답하면 다음 시도에서 허용된다(일시적). 지속 조정은 `probity.config.mjs`의 `instructions` 옵션으로 한다.
- **정책을 바꾸려면** `probity.config.mjs`를 편집한다. 패턴은 문자열 또는 정규식이다.
- **끄려면** `.claude/settings.json`의 `PreToolUse` 엔트리를 지우거나 `probity.config.mjs`를 비활성화한다(단 설정 파일을 지우면 fail-closed로 전부 막히니, 끄려면 훅 엔트리를 지우는 쪽을 쓴다).
- 공식 문서. [Setup](https://github.com/nizos/probity/blob/main/docs/setup.md) · [Rules](https://github.com/nizos/probity/blob/main/docs/rules.md) · [Configuration](https://github.com/nizos/probity/blob/main/docs/configuration.md)
