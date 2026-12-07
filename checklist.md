# 체크리스트 — 공지거리 찾기 MVP

## 파서
- [x] `parser.js` 작성 (브라우저/노드 공용)
- [x] 샘플 CSV로 `node`에서 검증 — ALL PASS (3806건, 멀티라인 병합, 시스템/구분선 제외, 첨부 태그, 30일 필터 81건)
- [x] 이식 가능 유닛 테스트 추가 (`parser.unit.test.js`) — 합성 픽스처, 비공개 CSV 불필요, 30건 ALL PASS (attachmentTag 전 케이스 / 오전·오후 경계 / 줄 분류 / toTranscript 포맷 / 엣지 케이스)

## 화면 (index.html)
- [x] ① 파일 업로드 → 전체 메시지 수·기간 표시
- [x] ② 기간 선택 (기본 최근 30일, 직접 조정) → 건수·글자수 실시간 표시
- [x] ③ "공지 거리 찾기" 버튼 → 결과 카드
- [x] 카드: 제목 + 근거(인용) + 복사용 초안 + 복사 버튼
- [x] 렌더링 전부 textContent (보안)

## AI 호출
- [x] `sample` capability로 호출, `sample.json` 구조화 출력
- [x] 로딩 / 빈 결과 / not_granted / rate_limited 처리
- [x] 용량 가드 (임계 초과 시 경고)

## 발행
- [x] publish_files로 index.html + parser.js 발행
- [x] declare_capabilities `{ sample: {} }` (contract 0.2.103)

## 검증
- [x] 파서 node 검증 통과
- [x] 발행된 아티팩트 로드 확인 (UI 정상, 콘솔 오류 없음)
- [ ] 업로드→분석→카드→복사: 사용자가 직접 클릭 필요 (파일 선택창·첫 AI 동의는 사용자 액션, 아티팩트 iframe은 샌드박스라 자동화 불가)

## 개발 가드레일 (Probity)
- [x] `@nizos/probity` v1.10.1 전역 설치 (`npm install -g`)
- [x] `probity.config.mjs` 작성 — 6개 정책 → 내장 규칙 5종 매핑
- [x] `.claude/settings.json` PreToolUse 훅 추가 (레포 커밋, 수동 설치)
- [x] 정책2·3·4·5 결정론적 검증 — 15/15 통과 (block/pass 양방향)
- [x] 정책1(TDD) 설정 로드·범위 제한 확인 (AI 검증은 세션에서 발화)
- [x] 충돌 방지 확인 — 전역/프로젝트에 기존 훅 없음, 플러그인 미설치(이중 실행 방지)
- [x] `docs/probity-policy.md` 문서화

## 에이전트 효율화 도구 (전부 구현)
- [x] ② `run-tests.mjs` — 유닛·픽스처 항상, 통합은 CSV 있을 때만(SKIP 확인 완료)
- [x] ② `parser.test.js` graceful skip 가드 (ENOENT 크래시 제거, 실데이터 이동 테스트로 확인)
- [x] ③ `fixtures/sample-kakao.csv` 합성 픽스처 + `parser.fixture.test.js` — 16건 ALL PASS
- [x] ① `dev/mock-claude.js` 목 + 분기모드 — node로 계약 검증(사용부 일치 + 분기 4종)
- [x] ① `dev/serve.mjs` 무의존 정적 서버, `dev/preview.html` srcdoc 미러 + `dev/README.md`
- [x] ④ `docs/publish-runbook.md` 발행 순서 고정
- [x] ⑤ `CLAUDE.md`에 러너·발행 런북·Probity fail-closed 복구 노트 반영
- [x] ① 라이브 브라우저 스모크 테스트 — 서버 승인 후 Playwright로 통과: 목 주입 → fixtures/sample-kakao.csv 업로드 → 파싱 12개·기간 11.3~11.30·376자 → "공지 거리 찾기" → 카드 2건(제목·근거·인용·초안, textContent) 렌더 확인. 콘솔 에러는 favicon 404뿐. (복사 버튼 클릭은 동작, OS clipboard read는 권한 프롬프트라 미확인 — 비필수)
