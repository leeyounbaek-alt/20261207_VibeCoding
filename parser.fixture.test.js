// parser.js를 커밋된 합성 픽스처(fixtures/sample-kakao.csv)로 검증하는 이식 가능 테스트

var fs = require('fs');
var path = require('path');
var { parseKakao, toTranscript } = require('./parser.js');

var csvPath = path.join(__dirname, 'fixtures', 'sample-kakao.csv');
var r = parseKakao(fs.readFileSync(csvPath, 'utf8'));

var fails = 0;
function check(name, cond, extra) {
  var ok = !!cond;
  if (!ok) fails++;
  console.log((ok ? 'PASS' : 'FAIL') + ' - ' + name + (extra ? '  (' + extra + ')' : ''));
}
function eq(name, actual, expected) {
  check(name, actual === expected, 'expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
}

// 방 이름 / 건수 / 기간
eq('방 이름에서 "카카오톡 대화" 접미사 제거', r.roomName, '동아리 공지방');
eq('메시지 12건 (시스템/구분선/저장날짜 제외)', r.messages.length, 12);
check('첫 메시지 = 2026-11-03 09:05',
  r.firstDate.getFullYear() === 2026 && r.firstDate.getMonth() === 10 &&
  r.firstDate.getDate() === 3 && r.firstDate.getHours() === 9 && r.firstDate.getMinutes() === 5);
check('마지막 메시지 = 2026-11-30 09:46',
  r.lastDate.getMonth() === 10 && r.lastDate.getDate() === 30 && r.lastDate.getHours() === 9);

// 저장 날짜 헤더가 메시지로 새지 않음
check('"저장한 날짜" 헤더 미포함',
  r.messages.every(function (m) { return (m.sender + m.text).indexOf('저장한 날짜') === -1; }));

// 시스템 줄(초대) 제외
check('시스템 줄(초대) 제외', !r.messages.some(function (m) { return /초대했습니다/.test(m.sender + m.text); }));

// 멀티라인 병합
var ml = r.messages.find(function (m) { return m.text.indexOf('동아리방') !== -1; });
check('멀티라인 병합됨', ml && ml.text.indexOf('참고해주세요') !== -1);

// 첨부 6종 태그 치환
var tags = r.messages.filter(function (m) { return m.isAttachment; }).map(function (m) { return m.text; });
eq('첨부 메시지 6건', tags.length, 6);
check('[사진] 치환', tags.indexOf('[사진]') !== -1);
check('[사진 3장] 치환', tags.indexOf('[사진 3장]') !== -1);
check('[이모티콘] 치환', tags.indexOf('[이모티콘]') !== -1);
check('[동영상] 치환', tags.indexOf('[동영상]') !== -1);
check('[음성메시지] 치환', tags.indexOf('[음성메시지]') !== -1);
check('[파일] 치환 + 파일명 유지', tags.indexOf('[파일] 회비내역.xlsx') !== -1);

// toTranscript 포맷
eq('toTranscript 첫 줄 포맷',
  toTranscript(r.messages).split('\n')[0],
  '11-03 09:05 김반장: 안녕하세요 이번 주 정기모임 공지합니다');

console.log('\n=== ' + (fails === 0 ? 'ALL PASS' : fails + ' FAILED') + ' ===');
process.exit(fails === 0 ? 0 : 1);
