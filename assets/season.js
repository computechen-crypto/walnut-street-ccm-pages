/* Public visual seasons, not the church's schedule of services. */
(() => {
  'use strict';
  const SEASONS = Object.freeze({
    ordinary:  { label:'常年',     art:'',                 bar:'#21160f', score:'晨祷' },
    advent:    { label:'将临期',   art:'四烛守望',           bar:'#241c2c', score:'烛光守望' },
    christmas: { label:'圣诞节',   art:'星光、松枝与马槽',    bar:'#301820', score:'马槽星光' },
    epiphany:  { label:'主显日',   art:'夜色中的星与礼物',    bar:'#131d2c', score:'循星而行' },
    lent:      { label:'预苦期',   art:'灰烬与粗麻',          bar:'#231c28', score:'灰中的祈祷' },
    palm:      { label:'棕枝主日', art:'棕枝迎主',            bar:'#20291c', score:'棕枝之路' },
    supper:    { label:'圣周四',   art:'同桌领受饼与杯',       bar:'#302419', score:'同席之夜' },
    passion:   { label:'受难周',   art:'静默的十字架',        bar:'#21181b', score:'静默十架' },
    easter:    { label:'复活节',   art:'空墓前的晨光',        bar:'#2b3020', score:'清晨已至' },
    ascension: { label:'升天日',   art:'拱窗之外的晨空',      bar:'#1c2a37', score:'向光而升' },
    pentecost: { label:'圣灵降临节', art:'火焰与圣灵之鸽',     bar:'#3a1a17', score:'风与火' },
    trinity:   { label:'三一主日', art:'相扣的三一交环',      bar:'#282821', score:'三声合一' },
    thanksgiving: { label:'感恩节', art:'南瓜、麦穗与丰收桌', bar:'#302019', civil:true, score:'收成之后' },
    newyear: { label:'元旦', art:'午夜钟声与烛光', bar:'#1c2234', civil:true, score:'新岁钟声' },
    independence: { label:'美国独立日', art:'红白蓝布幔', bar:'#242f45', civil:true, score:'同盼平安' },
    labor: { label:'美国劳工节', art:'木作台与手工工具', bar:'#232e25', civil:true, score:'手中有光' },
  });
  const dayMs = 86_400_000;
  const yearDay = (y,m,d) => Date.UTC(y,m-1,d) / dayMs;
  const weekdayOnOrAfter = (start, weekday) => start + (weekday + 7 - new Date(start*dayMs).getUTCDay()) % 7;
  const localFormat = new Intl.DateTimeFormat('en-US', {
    timeZone:'America/Kentucky/Louisville', calendar:'gregory', numberingSystem:'latn',
    year:'numeric', month:'numeric', day:'numeric',
  });
  const validChoice = value => value === 'auto' || Object.prototype.hasOwnProperty.call(SEASONS, value) ? value : 'auto';

  function westernEaster(y) {
    // Gregorian Meeus/Jones/Butcher computus. Subtract whole calendar days, not local hours.
    const q = Math.floor, a = y % 19, b = q(y/100), c = y % 100;
    const d = q(b/4), e = b % 4, f = q((b+8)/25), g = q((b-f+1)/3);
    const h = (19*a+b-d-g+15) % 30, i = q(c/4), k = c % 4;
    const l = (32+2*e+2*i-h-k) % 7, m = q((a+11*h+22*l)/451);
    const v = h+l-7*m+114;
    return yearDay(y,q(v/31),v%31+1);
  }

  function seasonAt(instant) {
    const parts = Object.fromEntries(localFormat.formatToParts(instant).map(part => [part.type, Number(part.value)]));
    const {year:y, month:m, day:d} = parts;
    const day = yearDay(y,m,d), fromEaster = day - westernEaster(y);
    const advent = weekdayOnOrAfter(yearDay(y,11,27),0);
    const view = (key, label = SEASONS[key].label) => ({key, ...SEASONS[key], label});
    // A single New Year's Day visual, then back to Christmas through January 5.
    if (m === 1 && d === 1) return view('newyear');
    if ((m === 12 && d >= 25) || (m === 1 && d <= 5)) return view('christmas');
    if (m === 1 && d === 6) return view('epiphany');
    if (day >= advent && day < yearDay(y,12,25)) return view('advent');
    if (fromEaster === -7) return view('palm');
    if (fromEaster === -3) return view('supper');
    if (fromEaster === -2) return view('passion','受难日');
    if (fromEaster >= -6 && fromEaster < 0) return view('passion');
    if (fromEaster >= -46 && fromEaster < -7) return view('lent');
    if (fromEaster === 39) return view('ascension');
    if (fromEaster === 49) return view('pentecost');
    if (fromEaster === 56) return view('trinity');
    if (fromEaster >= 0 && fromEaster < 49) return view('easter', fromEaster ? '复活节期' : '复活节');
    // Actual U.S. holiday dates, not federal employees' substitute days off.
    if (m === 11 && day === weekdayOnOrAfter(yearDay(y,11,22),4)) return view('thanksgiving');
    if (m === 7 && d === 4) return view('independence');
    if (m === 9 && day === weekdayOnOrAfter(yearDay(y,9,1),1)) return view('labor');
    return view('ordinary');
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = {SEASONS, validChoice, seasonAt};
    return;
  }
  const root = document.documentElement;
  const storageKey = 'walnut-season';
  const read = () => { try { return validChoice(localStorage.getItem(storageKey)); } catch (_) { return 'auto'; } };
  let choice = read();
  let select;
  const bar = document.querySelector('meta[name="theme-color"]');
  function sync() {
    const today = seasonAt(new Date());
    const active = choice === 'auto' ? today : {key:choice,...SEASONS[choice]};
    const changed = root.dataset.season !== active.key;
    root.dataset.season = active.key;
    root.dataset.seasonMode = choice;
    if (changed) window.dispatchEvent(new CustomEvent('walnut:season', {detail:{key:active.key, name:active.score}}));
    if (bar) bar.content = active.bar;
    if (select) {
      select.value = choice;
      select.options[0].textContent = `自动 · ${today.label}`;
    }
    for (const cue of document.querySelectorAll('[data-season-cue]')) {
      cue.textContent = cue.hasAttribute('data-season-art') && active.art ? `${active.label} · ${active.art}（场景配图）` : active.label;
      cue.hidden = active.key === 'ordinary';
    }
  }
  function setup() {
    select = document.querySelector('[data-season-choice]');
    if (select) {
      select.add(new Option(SEASONS.ordinary.label,'ordinary'));
      const church = document.createElement('optgroup'); church.label = '教会节期';
      const civil = document.createElement('optgroup'); civil.label = '美国节日';
      for (const [key, season] of Object.entries(SEASONS)) {
        if (key !== 'ordinary') (season.civil ? civil : church).append(new Option(season.label,key));
      }
      select.append(church,civil);
      select.addEventListener('change', () => {
        choice = validChoice(select.value);
        try { localStorage.setItem(storageKey, choice); } catch (_) { /* works on this page without storage */ }
        sync();
        const status = document.querySelector('[data-season-status]');
        if (status) status.textContent = choice === 'auto' ? '已恢复按路易斯维尔日期自动换装。' : `已切换为${SEASONS[choice].label}风格。`;
      });
      select.closest('[data-season-picker]').hidden = false;
    }
    sync();
  }
  sync();
  document.addEventListener('DOMContentLoaded', setup, {once:true});
  window.addEventListener('storage', event => { if (!event.key || event.key === storageKey) { choice = read(); sync(); } });
  window.addEventListener('pageshow', () => { sync(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  function scheduleMinuteSync() {
    window.setTimeout(() => {
      if (!document.hidden && choice === 'auto') sync();
      scheduleMinuteSync();
    }, 60_000 - Date.now() % 60_000);
  }
  scheduleMinuteSync();
})();
