// parser.js를 합성 픽스처로 검증하는 이식 가능 유닛 테스트 (비공개 CSV 불필요)

var { parseKakao, toTranscript, attachmentTag } = require('./parser.js');

var fails = 0;
function check(name, cond, extra) {
  var ok = !!cond;
  if (!ok) fails++;
  console.log((ok ? 'PASS' : 'FAIL') + ' - ' + name + (extra ? '  (' + extra + ')' : ''));
}
function eq(name, actual, expected) {
  check(name, actual === expected, 'expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
}

// 1. attachmentTag — export된 순수 함수 직접 검증
eq('attachmentTag: 사진', attachmentTag('사진'), '[사진]');
eq('attachmentTag: 사진 3장', attachmentTag('사진 3장'), '[사진 3장]');
eq('attachmentTag: 이모티콘', attachmentTag('이모티콘'), '[이모티콘]');
eq('attachmentTag: 동영상', attachmentTag('동영상'), '[동영상]');
eq('attachmentTag: 음성메시지', attachmentTag('음성메시지'), '[음성메시지]');
eq('attachmentTag: 파일', attachmentTag('파일: report.pdf'), '[파일] report.pdf');
eq('attachmentTag: 일반 텍스트는 null', attachmentTag('안녕하세요'), null);
eq('attachmentTag: 앞뒤 공백 trim', attachmentTag('  사진  '), '[사진]');

// 2. 오전/오후 → 24시간 변환 (to24h는 비공개이므로 parseKakao 결과로 간접 검증)
var times = parseKakao([
  '시간방 카카오톡 대화',
  '2023년 1월 1일 오전 12:00, A : 자정',
  '2023년 1월 1일 오후 12:00, A : 정오',
  '2023년 1월 1일 오후 1:30, A : 오후1',
  '2023년 1월 1일 오전 9:05, A : 오전9'
].join('\n')).messages;
eq('오전 12시 → 0시(자정)', times[0].date.getHours(), 0);
eq('오후 12시 → 12시(정오)', times[1].date.getHours(), 12);
eq('오후 1:30 → 13시', times[2].date.getHours(), 13);
eq('오후 1:30 → 30분', times[2].date.getMinutes(), 30);
eq('오전 9:05 → 9시', times[3].date.getHours(), 9);
eq('오전 9:05 → 5분', times[3].date.getMinutes(), 5);

// 3. 줄 분류 — 메시지 / 날짜구분선 / 시스템 / 멀티라인 병합
var cls = parseKakao([
  '테스트방 카카오톡 대화',
  '2023년 7월 7일 오후 2:58',                      // 날짜 구분선 → 스킵
  '2023년 7월 7일 오후 2:59, 김철수 : 첫 메시지',    // 메시지
  '2023년 7월 7일 오후 3:00, 이영희님을 초대했습니다.', // 시스템 → 스킵
  '2023년 7월 7일 오후 3:01, 박민수 : 둘째',         // 메시지
  '추가 줄입니다'                                   // 멀티라인 → 직전에 병합
].join('\n')).messages;
eq('분류: 메시지 2건만 남음', cls.length, 2);
eq('분류: 첫 메시지 보낸사람', cls[0].sender, '김철수');
eq('분류: 첫 메시지 내용', cls[0].text, '첫 메시지');
eq('분류: 둘째 메시지 보낸사람', cls[1].sender, '박민수');
eq('분류: 멀티라인 병합됨', cls[1].text, '둘째\n추가 줄입니다');

// 4. toTranscript 포맷 — "MM-DD HH:MM 보낸사람: 내용" (제로패딩)
var tMsgs = [
  { date: new Date(2023, 6, 7, 14, 5), sender: '홍길동', text: '안녕' },
  { date: new Date(2023, 11, 4, 9, 46), sender: '성진솔', text: '전달드립니다' }
];
eq('toTranscript: 포맷+제로패딩',
  toTranscript(tMsgs),
  '07-07 14:05 홍길동: 안녕\n12-04 09:46 성진솔: 전달드립니다');

// 5. 엣지 케이스 / 동작 고정
var empty = parseKakao('');
eq('빈 입력: 메시지 0건', empty.messages.length, 0);
eq('빈 입력: firstDate null', empty.firstDate, null);
eq('빈 입력: lastDate null', empty.lastDate, null);

eq('방 이름: "카카오톡 대화" 접미사 제거',
  parseKakao('내 방 카카오톡 대화\n').roomName, '내 방');

var saved = parseKakao([
  '방 카카오톡 대화',
  '저장한 날짜 : 2023. 7. 7. 15:00',
  '2023년 7월 7일 오후 2:59, A : 안녕'
].join('\n'));
eq('저장 날짜 헤더: 메시지 1건만', saved.messages.length, 1);
check('저장 날짜 헤더: 메시지 text에 미포함',
  saved.messages.every(function (m) { return m.text.indexOf('저장한 날짜') === -1; }));

var colon = parseKakao('방 카카오톡 대화\n2023년 7월 7일 오후 2:59, A : B : C').messages[0];
eq('내용에 " : " 또 있음: sender는 첫 구분에서 분리', colon.sender, 'A');
eq('내용에 " : " 또 있음: text는 나머지 전부', colon.text, 'B : C');

var merged = parseKakao('방 카카오톡 대화\n2023년 7월 7일 오후 2:59, A : 사진\n추가설명').messages[0];
check('첨부×멀티라인: 최종 text가 "사진"이 아니면 치환 안 함',
  merged.isAttachment === false && merged.text === '사진\n추가설명');
var pure = parseKakao('방 카카오톡 대화\n2023년 7월 7일 오후 2:59, A : 사진').messages[0];
check('첨부: 순수 "사진"은 [사진]으로 치환',
  pure.isAttachment === true && pure.text === '[사진]');

console.log('\n=== ' + (fails === 0 ? 'ALL PASS' : fails + ' FAILED') + ' ===');
process.exit(fails === 0 ? 0 : 1);
