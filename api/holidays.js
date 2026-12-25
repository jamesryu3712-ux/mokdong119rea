// 한국천문연구원 특일 정보 API(getRestDeInfo)에서 올해와 내년의 공휴일을 가져온다.
// 서비스키는 코드에 적지 않고 버셀 환경변수 HOLIDAY_API_KEY 에서 읽는다.
const URL_BASE = 'https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/getRestDeInfo';

async function fetchYear(year, key) {
  const query = new URLSearchParams({ solYear: String(year), numOfRows: '100', _type: 'json', ServiceKey: key });
  const res = await fetch(URL_BASE + '?' + query, { signal: AbortSignal.timeout(8000) });
  const data = await res.json(); // 키 오류는 XML로 와서 여기서 실패한다
  if (data.response.header.resultCode !== '00') throw new Error('api ' + data.response.header.resultCode);
  const items = data.response.body.items;
  return items && items.item ? [].concat(items.item) : [];
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*'); // 네트리파이에서도 부를 수 있게
  let key = (process.env.HOLIDAY_API_KEY || '').trim();
  if (!key) return res.status(503).json({ error: 'HOLIDAY_API_KEY 가 설정되지 않았습니다' });
  try {
    if (key.includes('%')) key = decodeURIComponent(key); // 인코딩 키를 넣어도 동작하게
    const year = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', year: 'numeric' }).format(new Date()));
    const lists = await Promise.all([fetchYear(year, key), fetchYear(year + 1, key)]);
    const holidays = {};
    lists.flat().forEach(function (x) {
      if (x.isHoliday === 'Y') holidays[String(x.locdate)] = x.dateName;
    });
    if (!Object.keys(holidays).length) throw new Error('empty');
    res.setHeader('Cache-Control', 's-maxage=43200, stale-while-revalidate=86400'); // 12시간 보관
    return res.status(200).json({ holidays: holidays });
  } catch (e) {
    // 주소에 키가 들어 있으므로 오류 내용은 그대로 내보내지 않는다
    return res.status(502).json({ error: '공휴일 정보를 가져오지 못했습니다' });
  }
};
