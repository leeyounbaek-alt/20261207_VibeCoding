# dev/ — 발행 없이 앱을 로컬에서 검증하는 도구

프로덕션 `index.html` / `parser.js`는 **한 줄도 수정하지 않는다.** 여기 도구들은 바깥에서 `window.claude`만 흉내 내 분석 흐름을 로컬에서 돌린다.

- `mock-claude.js` — `window.claude.use('sample')` 목. 기본은 공지 후보 2건을 돌려주고, `window.__MOCK_MODE`로 `empty` / `not_granted` / `rate_limited` 분기도 테스트.
- `serve.mjs` — 프로젝트 루트를 `http://localhost:8123` 로 서빙하는 무의존 정적 서버. (localhost는 secure context라 `navigator.clipboard` 복사까지 동작)
- `preview.html` — 프로덕션 `index.html`을 `fetch`로 그대로 불러와 목만 주입해 보여주는 래퍼(srcdoc). 발행본을 항상 그대로 미러.

## 사람이 눈으로 보기
```bash
node dev/serve.mjs
# 브라우저로 http://localhost:8123/dev/preview.html 열기
# → fixtures/sample-kakao.csv 업로드 → "공지 거리 찾기" → 목 카드 2건 + 복사 확인
```

## 에이전트(브라우저 자동화) 스모크 테스트
Playwright/chrome-devtools MCP는 `file://`를 막으므로 **서버가 필요**하다.
1. `node dev/serve.mjs` (백그라운드)
2. `browser_navigate` → `http://localhost:8123/index.html`
3. `browser_evaluate` → `dev/mock-claude.js` 내용을 주입(페이지에 `window.claude` 설치)
4. `fixtures/sample-kakao.csv` 업로드(파일 input 클릭 → `browser_file_upload`)
5. 기본 기간(최근 30일)이면 12건 전부 선택됨 → "공지 거리 찾기" 클릭
6. 단언: 카드 2건 렌더(`정기모임 일정 공지`, `회비 납부 안내`), 복사 버튼 클릭 시 `복사됨 ✓`
7. 분기: `window.__MOCK_MODE` 바꿔 빈 결과·에러 메시지도 확인

> 목 계약(사용부 일치)·preview 변환은 서버 없이도 node로 회귀 검증된다 — `node run-tests.mjs`가 커버하는 파서 외에, 목은 `dev/` 스크립트로 수동 점검.
