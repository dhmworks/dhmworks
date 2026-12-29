// 만세력 계산 엔진. 간지 번호는 0=甲子, 천간 0=甲, 지지 0=子. 시각은 모두 UTC 분 단위.
const Manse = (() => {
  const D = typeof MS_DATA !== 'undefined' ? MS_DATA : require('./data.js');
  const STEM = [...'甲乙丙丁戊己庚辛壬癸'], BR = [...'子丑寅卯辰巳午未申酉戌亥'];
  const STEM_K = [...'갑을병정무기경신임계'], BR_K = [...'자축인묘진사오미신유술해'];
  const EL = ['목', '화', '토', '금', '수'];
  const BR_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  const TERM = ['소한', '대한', '입춘', '우수', '경칩', '춘분', '청명', '곡우', '입하', '소만', '망종', '하지', '소서', '대서', '입추', '처서', '백로', '추분', '한로', '상강', '입동', '소설', '대설', '동지'];
  const mod = (a, n) => ((a % n) + n) % n;
  const s = c => STEM.indexOf(c), b = c => BR.indexOf(c);

  // ── 날짜
  const jdn = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5 + 2440588;
  const fromJdn = j => { const g = new Date((j - 2440588) * 864e5); return { y: g.getUTCFullYear(), m: g.getUTCMonth() + 1, d: g.getUTCDate() }; };
  const parts = min => { const g = new Date(min * 6e4); return { y: g.getUTCFullYear(), m: g.getUTCMonth() + 1, d: g.getUTCDate(), h: g.getUTCHours(), mi: g.getUTCMinutes() }; };
  const validDate = (y, m, d) => { const g = new Date(Date.UTC(y, m - 1, d)); return g.getUTCFullYear() === y && g.getUTCMonth() === m - 1 && g.getUTCDate() === d; };

  // ── 절기
  const STEP = 365.2422 * 1440 / 24, NT = D.terms.length / 3;
  const termAt = i => Math.round(D.base + i * STEP) + parseInt(D.terms.substr(i * 3, 3), 36) - 8000;
  const term = (y, k) => termAt((y - D.y0) * 24 + k);
  const lastTerm = t => { let i = Math.min(NT - 1, Math.max(0, Math.floor((t - D.base) / STEP) + 2)); while (i > 0 && termAt(i) > t) i--; return i; };

  // ── 음력
  const LY = []; { let j = D.lunarJd; for (let i = 0; i * 5 < D.lunar.length; i++) {
    const leap = parseInt(D.lunar[i * 5], 16), bits = parseInt(D.lunar.substr(i * 5 + 1, 4), 16), ms = [];
    for (let q = 0; q < (leap ? 13 : 12); q++) { const isL = leap > 0 && q === leap, len = bits >> q & 1 ? 30 : 29;
      ms.push({ m: leap && q >= leap ? q : q + 1, leap: isL, len, j }); j += len; }
    LY.push({ y: D.y0 + i, leap, ms, end: j }); } }
  const toLunar = j => { const Y = LY.find(v => j >= v.ms[0].j && j < v.end); if (!Y) return null;
    const M = Y.ms.find(v => j < v.j + v.len); return { y: Y.y, m: M.m, leap: M.leap, d: j - M.j + 1, len: M.len }; };
  const fromLunar = (y, m, d, leap) => { const M = LY.find(v => v.y === y)?.ms.find(v => v.m === m && v.leap === !!leap);
    return M && d >= 1 && d <= M.len ? fromJdn(M.j + d - 1) : null; };
  const leapMonth = y => LY.find(v => v.y === y)?.leap || 0;

  // ── 표준시
  const offAt = t => { let o = D.tz[0][1]; for (const [h, v] of D.tz) if (t >= h) o = v; return o; };
  const toUtc = (y, m, d, h, mi) => { const w = Date.UTC(y, m - 1, d, h, mi) / 6e4; let t = w - offAt(w - 540); return w - offAt(t); };
  const stdOff = o => o === 600 ? 540 : o === 570 ? 510 : o;

  // ── 간지
  const gz = (st, br) => { for (let i = 0; i < 60; i++) if (i % 10 === st && i % 12 === br) return i; };
  const dayGz = j => mod(j + 49, 60);
  const yearGz = y => mod(y - 4, 60);
  const yearMonth = t => { let i = lastTerm(t); if (i % 2) i--; const n = (i % 24) / 2, ty = D.y0 + Math.floor(i / 24), y = n === 0 ? ty - 1 : ty;
    return { y, year: yearGz(y), month: monthGz(y, n === 0 ? 11 : n - 1), jie: i }; };
  // mi: 0=인월 … 11=축월
  const monthGz = (y, mi) => gz((yearGz(y) % 5 * 2 + 2 + mi) % 10, (mi + 2) % 12);

  // ── 명리 표
  const HID = { 子: [['壬', 10], ['癸', 20]], 丑: [['癸', 9], ['辛', 3], ['己', 18]], 寅: [['戊', 7], ['丙', 7], ['甲', 16]], 卯: [['甲', 10], ['乙', 20]], 辰: [['乙', 9], ['癸', 3], ['戊', 18]], 巳: [['戊', 7], ['庚', 7], ['丙', 16]], 午: [['丙', 10], ['己', 9], ['丁', 11]], 未: [['丁', 9], ['乙', 3], ['己', 18]], 申: [['戊', 7], ['壬', 7], ['庚', 16]], 酉: [['庚', 10], ['辛', 20]], 戌: [['辛', 9], ['丁', 3], ['戊', 18]], 亥: [['戊', 7], ['甲', 7], ['壬', 16]] };
  const hidden = br => HID[BR[br]].map(([c, d]) => ({ s: s(c), d }));
  const mainStem = br => hidden(br).at(-1).s;
  const GOD = ['비견', '겁재', '식신', '상관', '편재', '정재', '편관', '정관', '편인', '정인'];
  const god = (me, st) => GOD[mod((st >> 1) - (me >> 1), 5) * 2 + (me % 2 === st % 2 ? 0 : 1)];
  const STAGE = ['장생', '목욕', '관대', '건록', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'];
  const BIRTH = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3];
  const stage = (st, br) => STAGE[mod(st % 2 ? BIRTH[st] - br : br - BIRTH[st], 12)];
  const SAL = ['겁살', '재살', '천살', '지살', '연살', '월살', '망신살', '장성살', '반안살', '역마살', '육해살', '화개살'];
  const sal12 = (base, br) => SAL[mod(br - [5, 2, 11, 8][base % 4], 12)];
  const voids = g => { const x = g - g % 10; return [(x + 10) % 12, (x + 11) % 12]; };
  const NAYIN = ['해중금', '노중화', '대림목', '노방토', '검봉금', '산두화', '간하수', '성두토', '백랍금', '양류목', '천중수', '옥상토', '벽력화', '송백목', '장류수', '사중금', '산하화', '평지목', '벽상토', '금박금', '복등화', '천하수', '대역토', '차천금', '상자목', '대계수', '사중토', '천상화', '석류목', '대해수'];
  const nayin = g => NAYIN[g >> 1];

  const byStem = { 천을귀인: ['丑未', '子申', '亥酉', '亥酉', '丑未', '子申', '丑未', '寅午', '巳卯', '巳卯'], 태극귀인: ['子午', '子午', '卯酉', '卯酉', '辰戌丑未', '辰戌丑未', '寅亥', '寅亥', '巳申', '巳申'],
    문창귀인: [...'巳午申酉申酉亥子寅卯'], 문곡귀인: [...'亥子寅卯寅卯巳午申酉'], 학당귀인: [...'亥午寅酉寅酉巳子申卯'], 금여성: [...'辰巳未申未申戌亥丑寅'], 암록: [...'亥戌申未申未巳辰寅丑'], 건록: [...'寅卯巳午巳午申酉亥子'],
    양인살: [...'卯辰午未午未酉戌子丑'], 홍염살: [...'午午寅未辰辰戌酉子申'] };
  const CHEONDEOK = [...'巳庚丁申壬辛亥甲癸寅丙乙'], WOLDEOK = [...'壬庚丙甲'];
  const PILLAR = { 괴강살: '庚辰 庚戌 壬辰 壬戌 戊戌', 백호살: '甲辰 乙未 丙戌 丁丑 戊辰 壬戌 癸丑' };
  const GORAN = '甲寅 乙巳 丁巳 戊申 辛亥';
  const GOOD = new Set(['천을귀인', '태극귀인', '문창귀인', '문곡귀인', '학당귀인', '금여성', '암록', '건록', '천덕귀인', '월덕귀인', '천의성']);

  // 각 기둥의 천간/지지에 붙는 신살. P = [년,월,일,시] 간지 번호(시는 null 가능), i=-1 이면 외부 간지(운)
  const stars = (P, g, i) => {
    const me = P[2] % 10, mb = P[1] % 12, st = STEM[g % 10], br = BR[g % 12], S = [], B = [];
    if (CHEONDEOK[mb] === st) S.push('천덕귀인'); if (WOLDEOK[mb % 4] === st) S.push('월덕귀인');
    if ('甲辛'.includes(st)) S.push('현침살');
    for (const k in byStem) if (byStem[k][me].includes(br)) B.push(k);
    if (CHEONDEOK[mb] === br) B.push('천덕귀인');
    if (mod(mb - 1, 12) === g % 12) B.push('천의성');
    if ('卯午申'.includes(br)) B.push('현침살');
    for (const [n, k] of [['도화살', '연살'], ['역마살', '역마살'], ['화개살', '화개살']])
      if ((i !== 0 && sal12(P[0] % 12, g % 12) === k) || (i !== 2 && sal12(P[2] % 12, g % 12) === k)) B.push(n);
    for (const k in PILLAR) if (PILLAR[k].split(' ').includes(st + br)) B.push(k);
    if (i === 2 && GORAN.split(' ').includes(st + br)) B.push('고란살');
    if (i !== 2 && voids(P[2]).includes(g % 12)) B.push('공망');
    return { s: S, b: B };
  };

  // ── 합충형파해
  const has = (list, x, y) => list.split(' ').some(p => (p[0] === x && p[1] === y) || (p[0] === y && p[1] === x));
  const pairRel = (a, c) => { const r = [], x = STEM[a % 10], y = STEM[c % 10], p = BR[a % 12], q = BR[c % 12];
    const add = (kind, pos, chars, el) => r.push({ kind, pos, chars, el });
    const H = { 甲己: '토', 乙庚: '금', 丙辛: '수', 丁壬: '목', 戊癸: '화' }, H6 = { 子丑: '토', 寅亥: '목', 卯戌: '화', 辰酉: '금', 巳申: '수', 午未: '화' };
    for (const k in H) if (has(k, x, y)) add('천간합', 's', k, H[k]);
    if (has('甲庚 乙辛 丙壬 丁癸', x, y)) add('천간충', 's', x + y);
    for (const k in H6) if (has(k, p, q)) add('육합', 'b', k, H6[k]);
    const T = { 申子辰: '수', 寅午戌: '화', 巳酉丑: '금', 亥卯未: '목' };
    for (const k in T) if (p !== q && k.includes(p) && k.includes(q) && (p === k[1] || q === k[1])) add('반합', 'b', p + q, T[k]);
    if (has('子午 丑未 寅申 卯酉 辰戌 巳亥', p, q)) add('충', 'b', p + q);
    if (has('寅巳 巳申 寅申 丑戌 戌未 丑未 子卯', p, q)) add('형', 'b', p + q);
    if (p === q && '辰午酉亥'.includes(p)) add('자형', 'b', p + q);
    if (has('子酉 丑辰 寅亥 卯午 巳申 戌未', p, q)) add('파', 'b', p + q);
    if (has('子未 丑午 寅巳 卯辰 申亥 酉戌', p, q)) add('해', 'b', p + q);
    if (has('子未 丑午 寅酉 卯申 辰亥 巳戌', p, q)) add('원진', 'b', p + q);
    if (has('子酉 丑午 寅未 卯申 辰亥 巳戌', p, q)) add('귀문관', 'b', p + q);
    return r; };
  const tripleRel = brs => { const t = brs.map(x => BR[x]), r = []; const all = k => [...k].every(c => t.includes(c));
    for (const [k, e] of [['申子辰', '수'], ['寅午戌', '화'], ['巳酉丑', '금'], ['亥卯未', '목']]) if (all(k)) r.push({ kind: '삼합', chars: k, el: e });
    for (const [k, e] of [['寅卯辰', '목'], ['巳午未', '화'], ['申酉戌', '금'], ['亥子丑', '수']]) if (all(k)) r.push({ kind: '방합', chars: k, el: e });
    for (const k of ['寅巳申', '丑戌未']) if (all(k)) r.push({ kind: '삼형', chars: k });
    return r; };

  // ── 오행 세력과 신강약 (월지 30, 일지·시지 15, 나머지 10)
  const WS = [10, 10, 10, 10], WB = [10, 30, 15, 15];
  const balance = P => { const me = P[2] % 10 >> 1, score = [0, 0, 0, 0, 0], count = [0, 0, 0, 0, 0]; let help = 0, tot = 0;
    P.forEach((g, i) => { if (g === null) return; const a = g % 10 >> 1, c = BR_EL[g % 12]; count[a]++; count[c]++; score[a] += WS[i]; score[c] += WB[i];
      for (const [e, w] of [...(i === 2 ? [] : [[a, WS[i]]]), [c, WB[i]]]) { tot += w; if (e === me || e === mod(me - 1, 5)) help += w; } });
    const all = score.reduce((x, y) => x + y), pct = score.map(x => x / all * 100), strength = Math.round(help / tot * 100);
    const lv = ['극약', '태약', '신약', '중화신약', '중화신강', '신강', '태강', '극왕'][[12, 25, 38, 50, 62, 75, 88].filter(x => strength >= x).length];
    const G = d => score[mod(me + d, 5)] - (d === 0 ? 10 : 0); let y;
    if (strength >= 50) y = G(0) >= G(4) ? 3 : 2; else y = G(2) > G(1) && G(2) > G(3) ? 0 : 4;
    const mb = P[1] % 12, johu = [11, 0, 1].includes(mb) ? 1 : [5, 6, 7].includes(mb) ? 4 : null;
    return { count, pct, strength, level: lv, eokbu: mod(me + y, 5), johu }; };

  // ── 사주 계산
  // o: {y,m,d,h,mi,noTime,sex:'m'|'f',lon:경도|null,zi:'split'|'23'}
  const chart = o => {
    const h = o.noTime ? 12 : o.h, mi = o.noTime ? 0 : o.mi;
    const utc = toUtc(o.y, o.m, o.d, h, mi), off = offAt(utc), std = stdOff(off);
    const local = o.noTime ? utc + off : utc + (o.lon == null ? std : Math.round(o.lon * 4));
    const ym = yearMonth(utc), L = parts(local); let j = jdn(L.y, L.m, L.d);
    if (!o.noTime && o.zi === '23' && L.h === 23) j++;
    const day = dayGz(j), hb = Math.floor((L.h + 1) / 2) % 12;
    const hs = ((L.h === 23 && o.zi !== '23' ? day + 1 : day) % 5 * 2 + hb) % 10;
    const P = [ym.year, ym.month, day, o.noTime ? null : gz(hs, hb)];
    // 대운
    const fwd = (P[0] % 2 === 0) === (o.sex === 'm'), edge = termAt(fwd ? ym.jie + 2 : ym.jie), days = Math.abs(edge - utc) / 1440;
    const num = Math.max(1, Math.round(days / 3)), startMin = utc + days / 3 * 365.2422 * 1440;
    const luck = Array.from({ length: 10 }, (_, i) => ({ g: mod(P[1] + (fwd ? i + 1 : -i - 1), 60), age: num + i * 10, y: parts(startMin + 540).y + i * 10, t: startMin + i * 10 * 365.2422 * 1440 }));
    let warn = null;
    if (o.noTime) { const a = toUtc(o.y, o.m, o.d, 0, 0), z = toUtc(o.y, o.m, o.d, 23, 59); if (yearMonth(a).jie !== yearMonth(z).jie) { const t = yearMonth(z).jie, q = parts(termAt(t) + offAt(termAt(t))); warn = `태어난 날 ${q.h}시 ${q.mi}분에 ${TERM[t % 24]}이(가) 들어 시각에 따라 월주${t % 24 === 2 ? '와 연주' : ''}가 달라집니다.`; } }
    return { P, o, utc, off, dst: off - std, local: L, shift: local - (utc + off), jie: ym.jie, sajuYear: ym.y, lunar: toLunar(jdn(o.y, o.m, o.d)), fwd, num, startAt: parts(startMin + 540), luck, warn, bal: balance(P) };
  };
  const now = (d = new Date()) => { const t = Math.floor(d.getTime() / 6e4), ym = yearMonth(t), p = parts(t + 540); return { ...p, year: ym.year, month: ym.month, sajuYear: ym.y, day: dayGz(jdn(p.y, p.m, p.d)) }; };

  return { STEM, BR, STEM_K, BR_K, EL, BR_EL, TERM, GOOD, mod, jdn, fromJdn, parts, validDate, term, termAt, lastTerm, toLunar, fromLunar, leapMonth, offAt, toUtc, yearMonth, dayGz, yearGz, monthGz, hidden, mainStem, god, stage, sal12, voids, nayin, stars, pairRel, tripleRel, chart, now };
})();
if (typeof module !== 'undefined') module.exports = Manse;
