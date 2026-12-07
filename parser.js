// 카카오톡 '대화 내보내기' 텍스트를 메시지 배열로 파싱하는 공용 모듈 (브라우저/노드)

(function (root) {
  // 메시지 줄:  "2023년 7월 7일 오후 2:59, 이연백 : 내용..."
  var MSG_RE = /^(\d{4})년 (\d{1,2})월 (\d{1,2})일 (오전|오후) (\d{1,2}):(\d{2}), (.+?) : ([\s\S]*)$/;
  // 날짜 구분선: "2023년 7월 7일 오후 2:58"  (쉼표/내용 없음)
  var DATE_LINE_RE = /^(\d{4})년 (\d{1,2})월 (\d{1,2})일 (오전|오후) (\d{1,2}):(\d{2})$/;
  // 타임스탬프로 시작하는 시스템 줄 판별용: "...2:58, ..." (내용부에 ' : ' 없음)
  var TS_PREFIX_RE = /^(\d{4})년 (\d{1,2})월 (\d{1,2})일 (오전|오후) (\d{1,2}):(\d{2}), /;

  function to24h(ampm, h) {
    if (ampm === '오전') return h === 12 ? 0 : h;
    return h === 12 ? 12 : h + 12; // 오후
  }

  // 첨부/미디어 메시지를 짧은 태그로 치환 (토큰 절약). 치환했으면 태그, 아니면 null.
  function attachmentTag(text) {
    var t = text.trim();
    if (t === '사진') return '[사진]';
    var m = t.match(/^사진 (\d+)장$/);
    if (m) return '[사진 ' + m[1] + '장]';
    if (t === '이모티콘') return '[이모티콘]';
    if (t === '동영상') return '[동영상]';
    if (t === '음성메시지') return '[음성메시지]';
    if (/^파일: /.test(t)) return '[파일] ' + t.slice(4).trim();
    return null;
  }

  function parseKakao(raw) {
    var lines = String(raw).split(/\r?\n/);
    var roomName = '';
    if (lines.length > 0) {
      roomName = lines[0].replace(/ 카카오톡 대화\s*$/, '').trim();
    }

    var messages = [];
    var last = null;

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];

      // 저장 날짜 헤더
      if (i < 3 && /^저장한 날짜\s*:/.test(line)) { last = null; continue; }

      var m = line.match(MSG_RE);
      if (m) {
        var y = +m[1], mo = +m[2], d = +m[3], h = to24h(m[4], +m[5]), mi = +m[6];
        var sender = m[7];
        var content = m[8];
        var date = new Date(y, mo - 1, d, h, mi);
        last = {
          date: date,
          sender: sender,
          text: content,
          isAttachment: false
        };
        messages.push(last);
        continue;
      }

      // 날짜 구분선 (쉼표 없는 순수 타임스탬프)
      if (DATE_LINE_RE.test(line)) { last = null; continue; }

      // 타임스탬프로 시작하지만 메시지 형식이 아님 = 시스템 메시지(초대/방장 등)
      if (TS_PREFIX_RE.test(line)) { last = null; continue; }

      // 그 외 = 직전 메시지의 여러 줄 연속
      if (last) {
        last.text += '\n' + line;
      }
    }

    // 첨부 태그 치환 (멀티라인 병합이 끝난 뒤 최종 text 기준)
    for (var j = 0; j < messages.length; j++) {
      var tag = attachmentTag(messages[j].text);
      if (tag) {
        messages[j].text = tag;
        messages[j].isAttachment = true;
      }
    }

    return {
      roomName: roomName,
      messages: messages,
      firstDate: messages.length ? messages[0].date : null,
      lastDate: messages.length ? messages[messages.length - 1].date : null
    };
  }

  // 선택 구간을 AI 입력용 텍스트로 압축: "MM-DD HH:MM 보낸사람: 내용"
  function toTranscript(messages) {
    return messages.map(function (msg) {
      var dt = msg.date;
      var pad = function (n) { return (n < 10 ? '0' : '') + n; };
      var stamp = pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()) + ' ' + pad(dt.getHours()) + ':' + pad(dt.getMinutes());
      return stamp + ' ' + msg.sender + ': ' + msg.text;
    }).join('\n');
  }

  var api = { parseKakao: parseKakao, toTranscript: toTranscript, attachmentTag: attachmentTag };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KakaoParser = api;
})(typeof window !== 'undefined' ? window : this);
