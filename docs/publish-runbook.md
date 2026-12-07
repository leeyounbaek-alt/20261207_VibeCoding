# 발행 런북 — 공지거리 찾기 (Claude 아티팩트)

발행은 매 세션 기억에서 복원하지 말고 이 순서를 그대로 따른다. 특히 `declare_capabilities`를 빠뜨리면 `window.claude.use('sample')`이 **조용히 실패**한다.

## 올리는 파일 (2개)
- `index.html` — 엔트리
- `parser.js` — `<script src="parser.js">`로 불림

`dev/` 폴더, `fixtures/`, 테스트 파일, `KakaoTalkChats.csv`는 **올리지 않는다**(앱 런타임에 불필요).

## 순서

1. **테스트 선행** — `node run-tests.mjs` 가 ALL SUITES PASS인지 확인한다.
2. **publish_files** (claude-artifacts MCP)
   - 신규: `slug` 생략, `title` "공지거리 찾기", `icon`은 "chat" 등 일반어.
   - 기존 갱신: `slug` + `base_version`(직전 발행본). 변경된 파일만 올려도 나머지는 유지됨.
   - `files`: `index.html`(as: `index.html`), `parser.js`(as: `parser.js`).
3. **declare_capabilities** — `{ sample: {} }` 선언. 이게 있어야 `window.claude.use('sample')`가 동작한다.
4. **contract** — 현재 `0.2.103` 기준. 바꾸라는 지시가 없으면 발행 시 contract 인자를 생략해 기존 값을 유지한다.
5. **발행 후 확인** — 발행본 URL을 로드해
   - UI(①업로드 ②기간 ③버튼)가 콘솔 오류 없이 뜨는지
   - (사용자 액션) 파일 선택·첫 AI 동의 후 분석→카드→복사가 되는지

## 자동화 한계
파일 선택창과 첫 AI 동의는 사용자 액션이고 아티팩트 iframe은 샌드박스라, 업로드→분석 전 과정을 발행본에서 끝까지 자동 확인할 수는 없다. 앱 배선(업로드·기간필터·렌더·복사·에러분기)의 자동 검증은 발행 전에 로컬 목으로 돌린다 → `dev/README.md`.

## 끌 때
비활성화는 설정 파일을 지우는 게 아니라 발행본을 내리는 것. 로컬 가드레일(Probity)은 `context-notes.md`의 fail-closed 주의 참고.
