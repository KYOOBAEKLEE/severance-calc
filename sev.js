// 퇴직금 계산 (브라우저와 node 공용). 날짜는 'YYYY-MM-DD', 퇴직일 = 마지막 근무일 다음 날
var DAY = 86400000;
function d(s) { var p = s.split('-'); return Date.UTC(+p[0], p[1] - 1, +p[2]); }
function minus3Months(t) {
  var x = new Date(t), y = x.getUTCFullYear(), m = x.getUTCMonth() - 3, day = x.getUTCDate();
  var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); // 해당 월 말일로 맞춤
  return Date.UTC(y, m, Math.min(day, last));
}
function calcSeverance(o) { // o: join, leave, monthPay, bonus(연간), leavePay(연간 연차수당)
  var j = d(o.join), l = d(o.leave);
  var serviceDays = (l - j) / DAY;
  var periodDays = (l - minus3Months(l)) / DAY;
  var wages3m = o.monthPay * 3 + (o.bonus || 0) * 3 / 12 + (o.leavePay || 0) * 3 / 12;
  var avgDaily = wages3m / periodDays;
  return {
    eligible: serviceDays >= 365,
    serviceDays: serviceDays,
    periodDays: periodDays,
    wages3m: wages3m,
    avgDaily: avgDaily,
    severance: Math.floor(avgDaily * 30 * serviceDays / 365)
  };
}
if (typeof module !== 'undefined') module.exports = { calcSeverance: calcSeverance, minus3Months: minus3Months, d: d };

// 검증: node sev.js
if (typeof require !== 'undefined' && require.main === module) {
  var a = require('assert');
  var r = calcSeverance({ join: '2024-01-01', leave: '2027-01-01', monthPay: 3000000 });
  a.strictEqual(r.serviceDays, 1096); a.strictEqual(r.periodDays, 92);
  a.strictEqual(r.severance, Math.floor(9000000 / 92 * 30 * 1096 / 365));
  a.strictEqual(r.severance, 8812388);
  // 정확히 1년 = 30일분
  r = calcSeverance({ join: '2026-03-01', leave: '2027-03-01', monthPay: 3000000 });
  a.ok(r.eligible); a.strictEqual(r.periodDays, 90); a.strictEqual(r.severance, Math.floor(9000000 / 90 * 30));
  // 1년 미만 → 대상 아님
  a.ok(!calcSeverance({ join: '2026-06-01', leave: '2027-05-31', monthPay: 2000000 }).eligible);
  // 상여 600만, 연차수당 120만 → 3개월분 150만+30만 가산
  r = calcSeverance({ join: '2020-01-01', leave: '2026-01-01', monthPay: 4000000, bonus: 6000000, leavePay: 1200000 });
  a.strictEqual(r.wages3m, 13800000); a.strictEqual(r.periodDays, 92);
  // 말일 보정: 5/31 퇴직 → 2/28부터
  a.strictEqual(new Date(minus3Months(d('2027-05-31'))).toISOString().slice(0, 10), '2027-02-28');
  // 2월이 낀 기간은 92일보다 짧다
  a.strictEqual(calcSeverance({ join: '2020-01-01', leave: '2027-04-01', monthPay: 1 }).periodDays, 90);
  a.strictEqual(calcSeverance({ join: '2020-01-01', leave: '2027-03-31', monthPay: 1 }).periodDays, 90);
  // 본문 사례·표 (plan 99, 2026-12-23)
  r = calcSeverance({ join: '2023-03-02', leave: '2027-01-01', monthPay: 3200000, bonus: 4000000, leavePay: 480000 });
  a.deepStrictEqual([r.serviceDays, r.periodDays, r.wages3m, r.avgDaily.toFixed(2), r.severance], [1401, 92, 10720000, '116521.74', 13417558]);
  var r0 = calcSeverance({ join: '2023-03-02', leave: '2027-01-01', monthPay: 3200000 });
  a.deepStrictEqual([r0.severance, r.severance - r0.severance], [12015723, 1401835]);
  var when = [['2027-01-01', 92, 2934782], ['2027-02-01', 92, 2934782], ['2027-03-01', 90, 3000000], ['2027-04-01', 90, 3000000], ['2027-05-01', 89, 3033707], ['2027-07-01', 91, 2967032]];
  when.forEach(function (w) { var x = calcSeverance({ join: '2020-01-01', leave: w[0], monthPay: 3000000 }); a.strictEqual(x.periodDays, w[1]); a.strictEqual(Math.floor(x.avgDaily * 30), w[2]); });
  a.strictEqual(3033707 - 2934782, 98925);
  a.strictEqual(calcSeverance({ join: '2026-12-01', leave: '2027-12-01', monthPay: 10700 * 209 }).severance, 2211725);
  var y = calcSeverance({ join: '2026-12-01', leave: '2027-12-01', monthPay: 834600 }); a.deepStrictEqual([y.serviceDays, y.periodDays, y.severance], [365, 91, 825428]);
  var html = require('fs').readFileSync(require('path').join(__dirname, 'index.html'), 'utf8');
  ['1,401일', '10,720,000', '116,521.74', '13,417,558', '12,015,723', '1,401,835', '97,826.09', '101,123.60', '98,901.10', '2,934,782', '3,033,707', '2,967,032', '98,925', '2,211,725', '825,428']
    .forEach(function (n) { a.ok(html.indexOf(n) >= 0, '본문 숫자 ' + n); });
  console.log('ok 퇴직금 검증 통과');
}
