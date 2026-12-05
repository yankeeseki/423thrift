/* Shared calendar data: special thrift days, holidays and the date helpers. Used by /calendar/ and the home-page mini calendar. */
(function () {
  var CAL_THRIFT = [[1,27,'National Retro Day'],[2,2,'Old Stuff Day'],[2,18,'Global Recycling Day'],[2,29,'Mom and Pop Business Owners Day'],[4,22,'Buy a Musical Instrument Day'],[4,24,'Scavenger Hunt Day'],[7,12,'National Vinyl Record Day'],[7,17,'National Thrift Store Day'],[7,25,'National Secondhand Wardrobe Day'],[9,7,'National Consignment Day'],[10,15,'America Recycles Day']];
  var CAL_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var HOURS_NOTE = 'Many shops are closed or on holiday hours. Check each shop’s Google listing for updated hours.';
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(y, m, d) { return y + '-' + p2(m + 1) + '-' + p2(d); }
  function nthDow(y, m, wd, n) { var f = new Date(y, m, 1).getDay(); return 1 + ((wd - f + 7) % 7) + (n - 1) * 7; }
  function lastDow(y, m, wd) { var l = new Date(y, m + 1, 0); return l.getDate() - ((l.getDay() - wd + 7) % 7); }
  function easter(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
        h = (19 * a + b - dd - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return { m: Math.floor((h + l - 7 * m + 114) / 31) - 1, d: ((h + l - 7 * m + 114) % 31) + 1 };
  }
  var specCache = {};
  function specials(y) {
    if (specCache[y]) return specCache[y];
    var L = [], th = nthDow(y, 10, 4, 4), ea = easter(y), ys = nthDow(y, 7, 4, 1);
    CAL_THRIFT.forEach(function(x) { L.push({ date: ymd(y, x[0], x[1]), title: x[2], kind: 'thrift', tag: 'Thrift day' }); });
    var gtu = new Date(Date.UTC(y, 10, th + 5)); L.push({ date: ymd(y, gtu.getUTCMonth(), gtu.getUTCDate()), title: 'Giving Tuesday', kind: 'thrift', tag: 'Thrift day', note: 'Many shops on the Trail support local charities. Tap Filter and check Supports a charity to find them.' });
    L.push({ date: ymd(y, 10, th + 2), title: 'Small Business Saturday', kind: 'thrift', tag: 'Thrift day', note: 'Shop small, shop local, and thrift with your neighbors!' });
    L.push({ date: ymd(y, 7, ys), end: ymd(y, 7, ys + 3), title: 'World’s Longest Yard Sale', kind: 'yard', tag: 'Yard sale', note: 'About 690 miles of yard sales along Highway 127, including right here around Chattanooga. Thursday through Sunday. Dates are set by the sale, so confirm them at <a href="https://127yardsale.com" target="_blank" rel="noopener">127yardsale.com</a>.' });
    [[0,1,'New Year’s Day'],[ea.m,ea.d,'Easter'],[4,lastDow(y,4,1),'Memorial Day'],[6,4,'Independence Day'],[8,nthDow(y,8,1,1),'Labor Day'],[10,th,'Thanksgiving'],[11,24,'Christmas Eve'],[11,25,'Christmas Day'],[11,31,'New Year’s Eve']].forEach(function(x) {
      L.push({ date: ymd(y, x[0], x[1]), title: x[2], kind: 'holiday', tag: 'Holiday hours', note: HOURS_NOTE });
    });
    [[1,14,'Valentine’s Day'],[4,nthDow(y,4,0,2),'Mother’s Day'],[5,nthDow(y,5,0,3),'Father’s Day'],[9,31,'Halloween'],[10,11,'Veterans Day']].forEach(function(x) {
      L.push({ date: ymd(y, x[0], x[1]), title: x[2], kind: 'holiday', tag: 'Holiday' });
    });
    if (y === 2026) L.push({ date: '2026-12-27', title: 'Vinterest Southside Last Day', kind: 'thrift', tag: 'Shop event', note: 'Last day at 2121 Chestnut St. The Hixson shop stays open.' });
    specCache[y] = L; return L;
  }
  window.CTTCal = { CAL_THRIFT: CAL_THRIFT, CAL_MONTHS: CAL_MONTHS, HOURS_NOTE: HOURS_NOTE, p2: p2, ymd: ymd, nthDow: nthDow, lastDow: lastDow, specials: specials };
})();
