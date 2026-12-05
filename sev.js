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
  console.log('ok 퇴직금 검증 통과');
}
