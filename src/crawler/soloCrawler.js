const axios = require('axios');

const API_BASE = 'https://api3.letsdoro.com/api/soloraid';

function pickArray(x) {
  // 응답이 배열이면 그대로
  if (Array.isArray(x)) return x;

  // 흔한 케이스들 자동 대응
  if (x && Array.isArray(x.data)) return x.data;
  if (x && Array.isArray(x.items)) return x.items;
  if (x && Array.isArray(x.rankings)) return x.rankings;
  if (x && Array.isArray(x.results)) return x.results;

  return null;
}

async function fetchSolo() {
  // 1) 시즌 목록
  const seasonRes = await axios.get(`${API_BASE}/seasons`, { timeout: 20000 });
  const seasons = pickArray(seasonRes.data);
  if (!seasons || seasons.length === 0) throw new Error('No seasons found');

  // 최신 시즌 선택 (정렬이 보장 안 되면 id로 정렬)
  const sorted = [...seasons].sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
  const currentSeason = sorted[0];

  const seasonId = currentSeason.id;
  const seasonName = currentSeason.name || `Season ${seasonId}`;

  // 2) KR 랭킹
  const rankingRes = await axios.get(
    `${API_BASE}/seasons/${seasonId}/ranking?server=KR`,
    { timeout: 20000 }
  );

  const list = pickArray(rankingRes.data);
  if (!list) {
    // 디버그용(구조 확인)
    throw new Error(`Ranking response is not an array. Keys=${Object.keys(rankingRes.data || {})}`);
  }

  // 상위 5개만
  const top5 = list.slice(0, 5).map((r, index) => ({
    rank: r.rank ?? index + 1,
    score: r.score ?? r.totalScore ?? null,
    nickname: r.nickname ?? r.name ?? r.playerName ?? 'UNKNOWN',
    squad: r.squad ?? r.team ?? r.units ?? null,
  }));

  const seasonKey = `SOLO_${seasonId}`;

  return {
    seasonKey,
    payload: {
      seasonId,
      seasonName,
      server: 'KR',
      top5,
      fetchedAt: new Date().toISOString(),
    },
  };
}

module.exports = { fetchSolo };