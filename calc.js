/* FERS pension estimator — pure calculation logic (no DOM). */
(function (root) {
  'use strict';

  var CBPO_EFFECTIVE = { y: 2008, m: 7, d: 6 }; // P.L. 110-161, CBPO enhanced coverage
  var SICK_HOURS_PER_MONTH = 2087 / 12;         // OPM: 2087 hours = 1 year

  function parseDate(s) {
    if (!s) return null;
    var p = String(s).split('-').map(Number);
    if (p.length !== 3 || p.some(isNaN)) return null;
    return { y: p[0], m: p[1], d: p[2] };
  }

  function cmp(a, b) { return (a.y - b.y) || (a.m - b.m) || (a.d - b.d); }

  // Whole months from a to b (OPM-style: years/months/days, leftover days dropped).
  function diffMonths(a, b) {
    if (cmp(b, a) <= 0) return 0;
    var y = b.y - a.y, m = b.m - a.m, d = b.d - a.d;
    if (d < 0) m -= 1;
    if (m < 0) { y -= 1; m += 12; }
    return Math.max(0, y * 12 + m);
  }

  // FERS Minimum Retirement Age, in months.
  function mraMonths(birthYear) {
    if (birthYear < 1948) return 55 * 12;
    if (birthYear <= 1952) return 55 * 12 + (birthYear - 1947) * 2;
    if (birthYear <= 1964) return 56 * 12;
    if (birthYear <= 1969) return 56 * 12 + (birthYear - 1964) * 2;
    return 57 * 12;
  }

  function seg(key, months, rate, high3) {
    return { key: key, months: months, rate: rate, amount: high3 * (rate / 100) * (months / 12) };
  }

  /**
   * input: { category: 'regular'|'leo'|'cbpo', start, end, birth (YYYY-MM-DD),
   *          high3, otherMonths, sickHours, optOut, survivor: 'none'|'partial'|'full' }
   */
  function calculate(input) {
    var errors = [];
    var start = parseDate(input.start), end = parseDate(input.end), birth = parseDate(input.birth);
    var high3 = Number(input.high3) || 0;
    if (!start) errors.push('start');
    if (!end) errors.push('end');
    if (!birth) errors.push('birth');
    if (!(high3 > 0)) errors.push('high3');
    if (start && end && cmp(end, start) <= 0) errors.push('order');
    if (errors.length) return { ok: false, errors: errors };

    var category = input.category || 'regular';
    var otherMonths = Math.max(0, Math.floor(Number(input.otherMonths) || 0));
    var sickMonths = Math.max(0, Math.floor((Number(input.sickHours) || 0) / SICK_HOURS_PER_MONTH));

    var svcMonths = diffMonths(start, end);          // main career span
    var eligSvc = svcMonths + otherMonths;           // sick leave never counts toward eligibility
    var age = diffMonths(birth, end);
    var mra = mraMonths(birth.y);

    var special = category === 'leo' || (category === 'cbpo' && !input.optOut);
    var specialEligible = special && ((age >= 600 && svcMonths >= 240) || svcMonths >= 300);

    var segments = [], elig = {}, reductionPct = 0;

    if (specialEligible) {
      elig.code = 'special';
      if (category === 'cbpo') {
        var pre = cmp(start, CBPO_EFFECTIVE) < 0 ? Math.min(diffMonths(start, CBPO_EFFECTIVE), svcMonths) : 0;
        var post = svcMonths - pre;
        var regRate = (age >= 744 && eligSvc >= 240) ? 1.1 : 1.0;
        if (pre) segments.push(seg('pre2008', pre, regRate, high3));
        segments.push(seg('lead17', Math.min(post, 240), 1.7, high3));
        if (post > 240) segments.push(seg('over20', post - 240, 1.0, high3));
        if (otherMonths + sickMonths) segments.push(seg('extra', otherMonths + sickMonths, regRate, high3));
      } else {
        segments.push(seg('lead17', Math.min(svcMonths, 240), 1.7, high3));
        if (svcMonths > 240) segments.push(seg('over20', svcMonths - 240, 1.0, high3));
        if (otherMonths + sickMonths) segments.push(seg('extra', otherMonths + sickMonths, 1.0, high3));
      }
    } else {
      elig.specialFailed = special;
      var rate = 1.0;
      if (age >= 744 && eligSvc >= 60) {
        elig.code = 'reg62';
        if (eligSvc >= 240) rate = 1.1;
      } else if (age >= 720 && eligSvc >= 240) {
        elig.code = 'reg60';
      } else if (age >= mra && eligSvc >= 360) {
        elig.code = 'regMRA30';
      } else if (age >= mra && eligSvc >= 120) {
        elig.code = 'regMRA10';
        reductionPct = (744 - age) * 5 / 12;
      } else if (eligSvc >= 60) {
        elig.code = 'deferred';
      } else {
        elig.code = 'none';
      }
      segments.push(seg('regular', svcMonths, rate, high3));
      if (otherMonths + sickMonths) segments.push(seg('extra', otherMonths + sickMonths, rate, high3));
    }

    var basic = segments.reduce(function (s, x) { return s + x.amount; }, 0);
    if (elig.code === 'none') basic = 0;
    var reduction = basic * reductionPct / 100;
    var afterReduction = basic - reduction;
    var survivorPct = input.survivor === 'full' ? 10 : input.survivor === 'partial' ? 5 : 0;
    var survivorCut = afterReduction * survivorPct / 100;
    var annual = afterReduction - survivorCut;

    return {
      ok: true,
      category: category,
      ageMonths: age,
      mraMonths: mra,
      serviceMonths: svcMonths,
      otherMonths: otherMonths,
      sickMonths: sickMonths,
      totalMonths: svcMonths + otherMonths + sickMonths,
      eligibility: elig,
      segments: segments,
      basic: basic,
      reductionPct: reductionPct,
      reduction: reduction,
      survivorPct: survivorPct,
      survivorCut: survivorCut,
      annual: annual,
      monthly: annual / 12,
      pctOfHigh3: high3 ? (annual / high3) * 100 : 0
    };
  }

  var api = { calculate: calculate, diffMonths: diffMonths, mraMonths: mraMonths, parseDate: parseDate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FersCalc = api;
})(this);
