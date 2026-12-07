# 체크리스트 — 공지거리 찾기 MVP

## 파서
- [x] `parser.js` 작성 (브라우저/노드 공용)
- [x] 샘플 CSV로 `node`에서 검증 — ALL PASS (3806건, 멀티라인 병합, 시스템/구분선 제외, 첨부 태그, 30일 필터 81건)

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
