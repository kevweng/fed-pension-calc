const assert = require('assert');
const { calculate, mraMonths } = require('./calc.js');
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.01, `${msg}: got ${a}, want ${b}`);

// 1) CBPO hired before 2008-07-06, 25 years, age 51
let r = calculate({ category: 'cbpo', start: '2005-03-01', end: '2030-03-01', birth: '1978-05-10', high3: 120000 });
assert.strictEqual(r.eligibility.code, 'special');
assert.deepStrictEqual(r.segments.map(s => [s.key, s.months, s.rate]), [['pre2008', 40, 1], ['lead17', 240, 1.7], ['over20', 20, 1]]);
near(r.annual, 4000 + 40800 + 2000, 'cbpo proportional');

// 2) CBPO hired after 2008 -> pure 1.7% on first 20 years
r = calculate({ category: 'cbpo', start: '2009-01-01', end: '2029-01-01', birth: '1979-01-01', high3: 100000 });
near(r.annual, 34000, 'cbpo post-2008 50+20');

// 3) CBPO opted out -> regular rules
r = calculate({ category: 'cbpo', optOut: true, start: '2009-01-01', end: '2029-01-01', birth: '1979-01-01', high3: 100000 });
assert.strictEqual(r.eligibility.code, 'deferred');

// 4) Regular FERS, age 62+, 25 years -> 1.1%
r = calculate({ category: 'regular', start: '2000-01-01', end: '2025-01-01', birth: '1962-06-01', high3: 100000 });
near(r.annual, 27500, 'regular 1.1%');

// 5) Regular age 62 with 19 years -> 1%
r = calculate({ category: 'regular', start: '2006-01-01', end: '2025-01-01', birth: '1962-06-01', high3: 100000 });
near(r.annual, 19000, 'regular 1%');

// 6) MRA+10 reduction: age 57, 17 yrs -> 25% reduction
r = calculate({ category: 'regular', start: '2010-01-01', end: '2027-01-01', birth: '1970-01-01', high3: 100000 });
assert.strictEqual(r.eligibility.code, 'regMRA10');
near(r.reductionPct, 25, 'reduction pct');
near(r.annual, 12750, 'MRA+10 annual');

// 7) LEO 50 + 20 with full survivor
r = calculate({ category: 'leo', start: '2005-01-01', end: '2025-01-01', birth: '1975-01-01', high3: 100000, survivor: 'full' });
near(r.annual, 34000 * 0.9, 'leo survivor');

// 8) LEO 48 with 20 yrs -> not special-eligible
r = calculate({ category: 'leo', start: '2005-01-01', end: '2025-01-01', birth: '1977-01-01', high3: 100000 });
assert.ok(r.eligibility.specialFailed);

// 9) MRA table, validation
assert.strictEqual(mraMonths(1950), 55 * 12 + 6);
assert.strictEqual(mraMonths(1960), 672);
assert.strictEqual(mraMonths(1975), 684);
assert.ok(!calculate({ start: '2020-01-01', end: '2010-01-01', birth: '1970-01-01', high3: 1 }).ok);

// 10) sick leave: 2087h = 12 months added at regular rate
r = calculate({ category: 'regular', start: '2000-01-01', end: '2030-01-01', birth: '1970-01-01', high3: 100000, sickHours: 2087 });
assert.strictEqual(r.sickMonths, 12);
near(r.annual, 31000, 'sick leave MRA+30');

console.log('All tests passed');
