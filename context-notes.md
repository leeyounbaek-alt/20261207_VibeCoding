# 컨텍스트 노트 — 공지거리 찾기 MVP

작업 시작: 2026-12-07

## 핵심 결정과 이유
- **Claude 아티팩트 단일 페이지**로 구현. 서버·DB 없이 AI 분석을 하려면 `sample` capability가 유일하게 깔끔한 길.
- **입력은 카카오톡 '대화 내보내기' 텍스트** (`.csv`지만 실제론 줄 기반 텍스트). 표준 CSV 아님.
- **전체(761KB)를 한 번에 AI에 못 넣음** → 기간 필터(기본 최근 30일)로 구간만 분석.
- 목적은 **공지거리 찾기** → 결과는 공지 후보 카드(제목/근거/복사용 초안).

## 파서 사양 메모
- 메시지: `YYYY년 M월 D일 오전|오후 H:MM, 보낸사람 : 내용`
- 날짜만 있는 줄(쉼표 없음) = 섹션 구분선 → 스킵
- 타임스탬프+쉼표인데 ` : ` 없는 줄 = 시스템(초대/방장) → 스킵
- 접두사 없는 줄 = 직전 메시지 이어붙이기(멀티라인)
- 첨부(`사진`, `사진 N장`, `이모티콘`, `동영상`, `파일: ...`) → 짧은 태그로 치환(토큰 절약)
- 오전/오후 12시간 → 24시간 변환 후 Date

## 보안
- Claude 답변·파일 내용은 textContent로만 렌더(HTML 삽입 금지).

## 테스트 전략
- `parser.test.js`(통합) — 실제 `KakaoTalkChats.csv`를 읽는 스모크 테스트. 비공개 데이터 의존이라 **새 클론·CI에서는 못 돈다**. 로컬 실데이터 회귀 확인용으로 유지.
- `parser.unit.test.js`(유닛) — 합성 문자열 픽스처만 쓰는 이식 가능 테스트. 프레임워크·외부 파일 없이 어디서나 실행. "파서는 테스트로 지킨다"는 규칙이 흔한 환경에서도 작동하도록 보완. 파서 규칙을 바꾸면 이 파일로 먼저 회귀 확인.
- 이유: 통합 테스트 하나만으로는 이식성이 없고 실데이터 특정 문자열에 취약했음. 순수 함수(attachmentTag/parseKakao/toTranscript)를 합성 입력으로 고정해 공백(오전·오후 경계, 첨부 전 케이스, 줄 분류, 포맷, 엣지)을 메움.

## 개발 가드레일 결정 (Probity)
- **왜 전역 설치**: 이 레포는 의도적으로 `package.json`이 없음. 공식 문서가 non-Node 프로젝트에 `-g`를 권장 → 레포 구조 보존. 대가로 새 클론 환경엔 Probity가 없어 1회 전역 설치 필요.
- **왜 `.mjs` 설정**: TS 툴체인 없는 순수 JS 프로젝트라 `probity.config.mjs`(ESM)로 작성. 전역 설치여도 Probity가 설정을 자체 로딩해 `import '@nizos/probity'`가 정상 해석됨(실측 확인).
- **정책 범위 설계**: TDD는 `parser.js`·`**/*.test.js`에만(비용·오차 최소화). 비밀값 검사는 소스/마크업에만(문서 예시·.env*.local 오탐 방지). commit 게이트는 `after:write`로 테스트 후 코드수정 시에만 재테스트 요구.
- **충돌 방지**: 전역 `~/.claude/settings.json`에 훅 전무, 프로젝트 `.claude/` 없음 → 단일 PreToolUse 엔트리만 추가. Probity 플러그인은 미설치(수동 훅과 이중 실행 방지).
- **검증 방식**: 결정론 규칙(2·3·4·5)은 훅 payload를 CLI에 stdin으로 넣어 전수 검증(15/15). Write payload는 top-level `cwd`(string) 필수라는 점을 어댑터 소스에서 확인하고 반영. TDD(AI 검증)는 세션 발화 영역이라 오프라인 미검증 — 로드·범위만 확인.
- **fail-closed 주의**: 루트에 `probity.config.*`가 없으면 전부 차단됨. 끌 때는 설정 파일 삭제가 아니라 `.claude/settings.json`의 훅 엔트리를 제거.

## 에이전트 효율화 도구 결정 (2026-12-07)
- **왜 이 도구들**: 과거 작업의 최대 병목이 "발행 없이는 업로드 이후를 검증 못 함"(checklist의 유일한 미완 항목)과 "비공개 CSV에 묶인 통합 테스트"였음. 이 둘을 로컬 목 + 합성 픽스처로 끊음.
- **프로덕션 무수정 원칙**: `index.html`/`parser.js`는 손대지 않음(사용자 결정, surgical). 목은 바깥에서 `window.claude`만 주입. `dev/preview.html`은 `fetch`로 index.html을 그대로 불러와 `<base href="/">`+목을 문자열 치환으로 주입 → 발행본을 항상 미러.
- **왜 http 서버(`dev/serve.mjs`)**: Playwright/chrome-devtools MCP가 `file://`를 차단함(실측). 또 `navigator.clipboard`는 secure context에서만 동작 → localhost 서빙이 필요. 무의존(노드 http)로 작성해 package.json 부재 방침 유지.
- **왜 `run-tests.mjs`는 통합을 조건부 실행**: `parser.test.js`가 비공개 CSV를 읽어 새 환경에서 ENOENT로 크래시했음. `existsSync` 가드로 SKIP 후 exit 0. 러너는 유닛·픽스처 항상 + 통합 조건부.
- **Probity 커밋 게이트 실측**: 커밋은 `node parser.unit.test.js`/`node parser.test.js`를 **직접** 실행한 세션에서만 통과. `run-tests.mjs` 경유는 인식 못 해 차단됨 → 커밋 직전 직접 실행 필요(CLAUDE.md에 명시).
- **검증 범위**: 목 계약(use→json→{candidates}, 분기 4종)·preview 변환은 node로 PASS. **라이브 브라우저 스모크는 미완** — 로컬 서버 기동이 auto 모드 분류기에 "Undermining Oversight"로 차단됨. 서버 실행 권한을 받으면 Playwright로 끝단까지 돌릴 수 있음.

## 진행 로그
- 2026-12-07: Probity 설치·설정·검증·문서화 완료. 커밋 "agntic validation (test + Probity)".
- 2026-12-07: 효율화 도구 ①~⑤ 구현. 커밋 "테스트 러너 + 합성 픽스처 + graceful skip" 외.
- 2026-12-07: 서버 승인 후 ① 라이브 브라우저 스모크 통과(Playwright, http://localhost:8123). 업로드→파싱→기간→분석→카드 2건까지 발행 없이 자동 검증됨. clipboard readText는 브라우저 권한 프롬프트로 블로킹되니 자동 테스트에서 호출하지 말 것(복사 자체는 writeText라 동작).
