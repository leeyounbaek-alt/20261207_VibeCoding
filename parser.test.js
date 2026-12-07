// parser.js를 실제 샘플 CSV로 검증하는 노드 스크립트

var fs = require('fs');
var path = require('path');
var { parseKakao, toTranscript } = require('./parser.js');

var csvPath = path.join(__dirname, 'KakaoTalkChats.csv');
if (!fs.existsSync(csvPath)) {
  console.log('SKIP - KakaoTalkChats.csv 없음 (비공개 실데이터). 유닛/픽스처 테스트로 대체. → node parser.unit.test.js, node parser.fixture.test.js');
  process.exit(0);
}
var raw = fs.readFileSync(csvPath, 'utf8');
var result = parseKakao(raw);

var fails = 0;
function check(name, cond, extra) {
  var ok = !!cond;
  if (!ok) fails++;
  console.log((ok ? 'PASS' : 'FAIL') + ' - ' + name + (extra ? '  (' + extra + ')' : ''));
}

console.log('방 이름:', result.roomName);
console.log('메시지 수:', result.messages.length);
console.log('첫 메시지:', result.firstDate && result.firstDate.toISOString());
console.log('마지막 메시지:', result.lastDate && result.lastDate.toISOString());
console.log('---');

check('메시지가 1000개 이상 파싱됨', result.messages.length > 1000, result.messages.length + '개');
check('방 이름에 "카카오톡 대화"가 안 남아있음', !/카카오톡 대화/.test(result.roomName));
check('첫 메시지 = 2023-07-07', result.firstDate && result.firstDate.getFullYear() === 2023 && result.firstDate.getMonth() === 6 && result.firstDate.getDate() === 7);
check('모든 메시지에 보낸사람 있음', result.messages.every(function (m) { return m.sender && m.sender.length > 0; }));
check('시스템 줄 미포함 (초대/방장 문구 없음)', result.messages.every(function (m) { return !/님이 .*초대했습니다|방장이 되어/.test(m.sender + m.text); }));

// 여러 줄 병합 확인: "[위로보틱스 상표출원계획]" 메시지가 뒤의 "1. 회사 로고"를 포함해야 함
var planMsg = result.messages.find(function (m) { return m.text.indexOf('위로보틱스 상표출원계획') !== -1; });
check('여러 줄 메시지 병합됨', planMsg && planMsg.text.indexOf('회사 로고') !== -1 && planMsg.text.indexOf('지정상품') !== -1);

// 첨부 태그
var photoCount = result.messages.filter(function (m) { return m.isAttachment && /^\[사진/.test(m.text); }).length;
check('"사진" 메시지가 [사진] 태그로 치환됨', photoCount > 0, photoCount + '건');
var fileCount = result.messages.filter(function (m) { return m.isAttachment && /^\[파일\]/.test(m.text); }).length;
check('"파일:" 메시지가 [파일] 태그로 치환됨', fileCount > 0, fileCount + '건');

// 최근 30일 필터가 비어있지 않은지 (데이터 끝 2026-12-04 기준)
var last = result.lastDate;
var from = new Date(last.getTime() - 30 * 24 * 60 * 60 * 1000);
var recent = result.messages.filter(function (m) { return m.date >= from && m.date <= last; });
check('마지막 30일 구간에 메시지 존재', recent.length > 0, recent.length + '건');

console.log('---');
console.log('최근 30일 transcript 미리보기 (앞 5줄):');
console.log(toTranscript(recent).split('\n').slice(0, 5).join('\n'));
console.log('최근 30일 글자수:', toTranscript(recent).length);

console.log('\n=== ' + (fails === 0 ? 'ALL PASS' : fails + ' FAILED') + ' ===');
process.exit(fails === 0 ? 0 : 1);
