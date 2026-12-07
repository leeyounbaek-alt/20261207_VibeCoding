# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트 정체

"공지거리 찾기" — 카카오톡 '대화 내보내기' 파일을 올리면 방장이 공지로 올릴 만한 거리를 AI가 뽑아 주는 **단일 페이지 앱**이다. 서버·빌드·번들러가 없다.

**중요: 이것은 Next.js 프로젝트가 아니다.** `.env.example`과 `.gitignore`는 Next.js 보일러플레이트가 남은 것일 뿐 실제로 쓰이지 않는다. `package.json`도 없다. 실제 앱은 `index.html` + `parser.js` 두 파일이 전부이며, **Claude 아티팩트(artifact)로 발행되어 그 안에서 실행**된다.

## 파일 구조 (핵심 3개)

- `parser.js` — 카카오톡 텍스트 → 메시지 배열 파서. **UMD 모듈**이라 같은 파일이 노드(테스트)와 브라우저(`<script>`)에서 모두 동작한다. `window.KakaoParser` 또는 `module.exports`로 `parseKakao` / `toTranscript` / `attachmentTag` 노출.
- `index.html` — UI + 화면 흐름 + AI 호출이 한 파일에 들어 있다. `<script src="parser.js">`로 파서를 불러 쓴다.
- `parser.test.js` — 실제 샘플 CSV로 파서를 검증하는 노드 통합 테스트.

진행 상태는 `checklist.md`(할 일 체크박스)와 `context-notes.md`(결정·이유 로그)에 남는다. 작업하며 계속 갱신한다.

## 명령어

```bash
node run-tests.mjs          # 전체 테스트 한 방 — 유닛·픽스처 항상, 통합은 CSV 있을 때만(없으면 SKIP)
node parser.unit.test.js    # 파서 유닛 테스트 — 합성 픽스처, 비공개 CSV 불필요(어디서나 실행)
node parser.fixture.test.js # 파서 픽스처 테스트 — fixtures/sample-kakao.csv(합성, 커밋됨)로 검증
node parser.test.js         # 파서 통합 테스트 — 실제 KakaoTalkChats.csv 필요, 없으면 SKIP 후 exit 0
node dev/serve.mjs          # 로컬 미리보기 서버 → http://localhost:8123/dev/preview.html (발행 없이 목으로 확인)
```

- Probity 커밋 게이트는 `node parser.unit.test.js`(또는 `node parser.test.js`)를 **직접** 실행한 뒤에만 커밋을 허용한다(`run-tests.mjs` 경유는 인식 못 함).
- 발행 없이 앱 배선(업로드·기간·렌더·복사·에러분기)을 로컬에서 검증하는 법은 `dev/README.md`.

- 테스트는 프로젝트 루트의 `KakaoTalkChats.csv`를 **실제로 읽어** 검증한다. 이 파일은 실명·업무 내용이 들어 있어 `.gitignore`로 제외되므로, 새로 클론한 환경에는 없다 → 테스트하려면 샘플 CSV가 먼저 있어야 한다.
- 앱 실행은 `index.html`을 로컬에서 그냥 열어도 UI는 뜨지만 **AI 분석은 안 된다**(`window.claude` 미존재). AI까지 확인하려면 claude-artifacts MCP로 발행한 뒤 발행본에서 확인해야 한다.

## 데이터 흐름

파일 업로드 → `parseKakao(raw)` → 기간 필터(기본: 마지막 메시지 기준 최근 30일) → `toTranscript(msgs)`로 압축(`MM-DD HH:MM 보낸사람: 내용`) → `window.claude.use('sample')` 획득 → `sample.json(prompt, { modelTier: 'complex' })` → `{candidates:[...]}` → 카드 렌더.

## 파서 파싱 규칙 (parser.js)

입력은 표준 CSV가 아니라 **줄 기반 텍스트**다. 한 줄씩 분류한다.

- 메시지 줄: `YYYY년 M월 D일 오전|오후 H:MM, 보낸사람 : 내용` → 메시지로 저장
- 쉼표 없는 순수 타임스탬프 줄 = 날짜 구분선 → 스킵
- 타임스탬프+쉼표인데 ` : ` 없는 줄 = 시스템 메시지(초대/방장 등) → 스킵
- 위 어디에도 안 맞는 줄 = 직전 메시지의 멀티라인 연속 → 이어붙임
- 멀티라인 병합이 **끝난 뒤** 첨부(`사진`/`사진 N장`/`이모티콘`/`동영상`/`파일: ...`)를 짧은 태그(`[사진]` 등)로 치환해 토큰을 아낀다.
- 오전/오후 12시간 → 24시간 변환 후 `Date` 생성.

파서 규칙을 바꾸면 반드시 `node parser.test.js`로 회귀를 확인한다.

## 지켜야 할 제약

- **AI 출력·파일 내용은 전부 `textContent`로만 렌더한다**(절대 `innerHTML` 금지). 외부/모델이 만든 문자열이 DOM에 섞이므로 XSS 방지가 핵심이다. `renderResults`가 이 규칙을 따르니 손대지 말 것.
- `CHAR_LIMIT`(80000자) 초과 구간은 경고 후 **최근 대화 우선**으로 잘라서 보낸다. 전체(약 761KB)를 한 번에 넣지 않는다.
- 아티팩트 발행 시 `declare_capabilities { sample: {} }` 를 선언해야 `window.claude.use('sample')`이 동작한다. 발행은 claude-artifacts MCP의 `publish_files`로 `index.html` + `parser.js`를 함께 올린다.
- `not_granted` / `rate_limited` 에러 코드는 사용자용 한국어 메시지로 처리되어 있다(`runAnalysis`).

## 발행 (Claude 아티팩트)

claude-artifacts MCP 사용. `index.html`(엔트리)과 `parser.js`를 `publish_files`로 올리고, `sample` capability를 선언한다. 발행 후에는 발행본을 로드해 콘솔 오류 없이 UI가 뜨는지 확인한다. (파일 선택창·첫 AI 동의는 사용자 액션이고 아티팩트 iframe은 샌드박스라 업로드→분석 전 과정은 자동화로 끝까지 확인할 수 없다.)

**정확한 발행 순서(declare_capabilities 누락 주의)는 `docs/publish-runbook.md`를 그대로 따른다.**

## 개발 가드레일 (Probity)

`.claude/settings.json`의 PreToolUse 훅이 모든 Bash/Write/Edit를 `@nizos/probity`로 통과시킨다. **fail-closed**라 루트에 `probity.config.*`가 없거나 깨지면 **모든 쓰기·명령이 차단**된다. 끌 때는 설정 파일을 지우지 말고 `.claude/settings.json`의 훅 엔트리를 제거한다. 정책 설계·검증 내역은 `docs/probity-policy.md`, `context-notes.md` 참고.
