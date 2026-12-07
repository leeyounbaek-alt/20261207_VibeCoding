// window.claude.use('sample')을 흉내 내는 로컬 목 — 발행 없이 분석→카드→복사 흐름을 로컬에서 검증

(function (root) {
  // window.__MOCK_MODE 로 분기 테스트: 'ok'(기본) | 'empty' | 'not_granted' | 'rate_limited'
  function makeSample() {
    return {
      json: function (/* prompt, opts */) {
        var mode = root.__MOCK_MODE || 'ok';
        if (mode === 'not_granted') return Promise.reject({ code: 'not_granted' });
        if (mode === 'rate_limited') return Promise.reject({ code: 'rate_limited' });
        if (mode === 'empty') return Promise.resolve({ candidates: [] });
        return Promise.resolve({
          candidates: [
            {
              title: '정기모임 일정 공지',
              reason: '날짜·장소가 확정되어 공유가 필요함',
              quotes: ['11월 8일 토요일 오후 3시 동아리방'],
              draft: '📢 이번 정기모임은 11월 8일(토) 오후 3시, 동아리방에서 진행합니다. 많은 참여 부탁드려요 🙌'
            },
            {
              title: '회비 납부 안내',
              reason: '마감일과 금액이 반복 질문됨',
              quotes: ['회비는 11월 15일까지 2만원입니다'],
              draft: '💰 회비(2만원) 납부 마감은 11월 15일입니다. 기한 내 입금 부탁드립니다.'
            }
          ]
        });
      }
    };
  }
  root.claude = {
    use: function (name) { return Promise.resolve(name === 'sample' ? makeSample() : null); }
  };
})(typeof window !== 'undefined' ? window : this);
