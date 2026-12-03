(() => {
  'use strict';
  const data = JSON.parse(document.getElementById('calendar-data').textContent);
  const ledger = document.querySelector('[data-calendar]');
  const $ = (key) => ledger.querySelector(`[data-${key}]`);
  const grid = $('day-grid');
  const dayDetails = $('agenda-list');
  const monthPage = $('month-page');
  const keyForKind = { worship: '敬拜', study: '查经', fellowship: '团契与活动' };
  const week = ['星期日','星期一','星期二','星期三','星期四','星期五','星期六'];
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const zoned = new Intl.DateTimeFormat('en-US', {
    timeZone: data.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const parts = (value) => Object.fromEntries(zoned.formatToParts(value).filter(p => p.type !== 'literal').map(p => [p.type, Number(p.value)]));
  const utc = (year, month, day) => new Date(Date.UTC(year, month - 1, day));
  const code = (day) => day.toISOString().slice(0,10);
  const parse = (text) => {
    if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(text || '')) return null;
    const result = new Date(`${text}T12:00:00Z`);
    return Number.isFinite(+result) && code(result) === text ? utc(result.getUTCFullYear(),result.getUTCMonth()+1,result.getUTCDate()) : null;
  };
  const firstOf = (day) => utc(day.getUTCFullYear(), day.getUTCMonth() + 1, 1);
  const shift = (day, delta) => utc(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate() + delta);
  const addMonth = (day, delta) => utc(day.getUTCFullYear(), day.getUTCMonth() + 1 + delta, 1);
  const todayParts = parts(new Date());
  const today = utc(todayParts.year, todayParts.month, todayParts.day);
  const todayCode = code(today);
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };
  const label = (day) => `${day.getUTCFullYear()}年${day.getUTCMonth()+1}月${day.getUTCDate()}日 ${week[day.getUTCDay()]}`;
  const agendaFor = (day, kind) => {
    const dayOfWeek = day.getUTCDay();
    const recurring = data.recurring;
    const weekly = dayOfWeek === 0 ? recurring.sunday : dayOfWeek === 3 ? recurring.wednesday : dayOfWeek === 5 ? (day.getUTCDate() <= 7 ? recurring.firstFriday : recurring.otherFriday) : [];
    const dateCode = code(day);
    return [...weekly, ...data.oneoffs.filter(item => item.day === dateCode)]
      .filter(item => kind === 'all' || item.kind === kind)
      .sort((left,right) => (left.at || '99:99').localeCompare(right.at || '99:99'));
  };
  let category = 'all';
  let selected = parse(new URLSearchParams(location.search).get('date')) || today;
  let month = firstOf(selected);
  let monthTurn;
  let agendaTurn;

  function makeCell(day, withinMonth) {
    if (!withinMonth) return element('span','day-cell day-blank');
    const id = code(day);
    const entries = agendaFor(day, category);
    const button = element('button','day-cell');
    button.type = 'button';
    button.dataset.day = id;
    button.tabIndex = id === code(selected) ? 0 : -1;
    button.setAttribute('aria-pressed', String(id === code(selected)));
    button.setAttribute('aria-label', `${label(day)}，${entries.length ? `${entries.length} 项${category === 'all' ? '活动' : keyForKind[category]}` : '没有排期'}`);
    if (id === todayCode) button.setAttribute('aria-current', 'date');
    if (day.getUTCDay() === 0) button.classList.add('sunday');
    button.append(element('span','day-number',day.getUTCDate()));
    if (entries.length) {
      const marks = element('span','day-marks');
      marks.setAttribute('aria-hidden','true');
      for (const type of [...new Set(entries.map(entry => entry.kind))]) marks.append(element('i',`event-dot ${type}`));
      button.append(marks);
    }
    return button;
  }

  const stamp = (value) => new Date(value).toISOString().slice(0,19).replace(/[-:]/g,'') + 'Z';
  const icsEscape = (text) => String(text).replace(/\\/g,'\\\\').replace(/[\r\n]+/g,'\\n').replace(/([;,])/g,'\\$1');
  function splitLine(line) {
    const encoder = new TextEncoder();
    let width = 0;
    let folded = '';
    for (const char of line) {
      const size = encoder.encode(char).length;
      if (width + size > 75) { folded += '\r\n '; width = 1; }
      folded += char;
      width += size;
    }
    return folded;
  }
  function startStamp(day, at) {
    const [h,m] = at.split(':').map(Number);
    const target = +day + (60 * h + m) * 60000;
    let guess = target;
    for (let i=0; i<3; i++) {
      const found = parts(new Date(guess));
      const represented = Date.UTC(found.year, found.month - 1, found.day, found.hour, found.minute);
      const difference = target - represented;
      if (!difference) return stamp(guess);
      guess += difference;
    }
    return null; // A local time in a daylight-saving gap has no unique clock reading.
  }
  function download(day, event) {
    const start = startStamp(day,event.at);
    if (!start) { $('calendar-status').textContent = '此时刻处于夏令时切换，请向教会确认后再加入个人日历。'; return; }
    const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Walnut Street Chinese Ministry//Calendar//ZH','CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',`UID:${event.key}-${code(day)}@walnutstreetbccm.org`,`DTSTAMP:${stamp(Date.now())}`,`DTSTART:${start}`,
      `SUMMARY:${icsEscape(event.title)}`,...(event.place ? [`LOCATION:${icsEscape(event.place)}`] : []),
      `DESCRIPTION:${icsEscape([event.details,'请以教会最新通知为准。'].filter(Boolean).join('\n'))}`,
      `URL:${new URL(event.source,location.href).href}`, 'END:VEVENT','END:VCALENDAR'];
    const file = new Blob([lines.map(splitLine).join('\r\n') + '\r\n'], {type:'text/calendar;charset=utf-8'});
    const href = URL.createObjectURL(file);
    const a = element('a');
    a.href = href; a.download = `${code(day)}-${event.key}.ics`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    $('calendar-status').textContent = '个人日历文件已生成。';
  }

  function renderAgenda(announce) {
    const dateCode = code(selected);
    const rows = agendaFor(selected, category);
    const title = `${selected.getUTCMonth()+1}月${selected.getUTCDate()}日`;
    $('agenda-title').textContent = title;
    $('agenda-date').textContent = `${week[selected.getUTCDay()]} · ${selected.getUTCFullYear()}年${dateCode === todayCode ? ' · 今天' : ''}`;
    dayDetails.replaceChildren();
    if (!rows.length) {
      const note = element('div','agenda-empty');
      note.append(element('h3','',category === 'all' ? '当日暂无已收录安排' : '当日没有此类安排'));
      note.append(element('p','',category === 'all' ? '可选择有标记的日期，或查看下一次聚会。' : '可以切换活动类型，或选择另一天。'));
      dayDetails.append(note);
    }
    for (const item of rows) {
      const row = element('article','agenda-event');
      const stamp = item.at ? element('time','event-hour',item.at) : element('span','time-unknown','时间待确认');
      if (item.at) stamp.dateTime = `${dateCode}T${item.at}`;
      const body = element('div','event-copy');
      const label = element('p','event-category');
      const dot = element('i',`event-dot ${item.kind}`);
      dot.setAttribute('aria-hidden','true');
      label.append(dot, document.createTextNode(keyForKind[item.kind] + (item.day && item.day < todayCode ? ' · 往期' : '')));
      body.append(label, element('h3','',item.title));
      if (item.details) body.append(element('p','event-description',item.details));
      if (item.place) body.append(element('p','event-place',item.place));
      const actions = element('div','event-actions');
      const details = element('a','',item.source.startsWith('/') ? '公告详情 ↗' : '官方详情 ↗');
      details.href = item.source; actions.append(details);
      if (item.at && dateCode >= todayCode) {
        const save = element('button','','加入个人日历');
        save.type = 'button';
        save.setAttribute('aria-label',`将${item.title}加入个人日历`);
        save.addEventListener('click', () => download(selected,item));
        actions.append(save);
      }
      body.append(actions);
      row.append(stamp,body);
      dayDetails.append(row);
    }
    if (announce) {
      $('calendar-status').textContent = `${label(selected)}；${rows.length} 项安排。`;
      agendaTurn?.cancel();
      if (document.documentElement.dataset.motion !== 'off' && dayDetails.animate) {
        agendaTurn = dayDetails.animate([{ opacity:.5, translate:'0 4px' },{opacity:1, translate:'0 0'}], {duration:240,easing:'ease-out'});
      }
    }
  }

  function render(announce=false) {
    const monthNumber = month.getUTCMonth();
    const year = month.getUTCFullYear();
    $('month-latin').textContent = `${months[monthNumber]} / ${year}`;
    $('month-title').textContent = `${year}年 ${monthNumber+1}月`;
    const start = shift(month, -month.getUTCDay());
    const daysInMonth = shift(addMonth(month,1),-1).getUTCDate();
    const cells = Math.ceil((daysInMonth + month.getUTCDay()) / 7) * 7;
    const fragment = document.createDocumentFragment();
    for (let i=0; i<cells; i++) {
      const day = shift(start,i);
      fragment.append(makeCell(day, day.getUTCMonth() === monthNumber));
    }
    grid.replaceChildren(fragment);
    ledger.querySelectorAll('[data-kind]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.kind === category)));
    renderAgenda(announce);
  }
  function updateDate(day, {animate=0, focus=false, history=true}={}) {
    selected = day;
    month = firstOf(day);
    render(true);
    monthTurn?.cancel();
    if (animate && document.documentElement.dataset.motion !== 'off' && monthPage.animate) {
      monthTurn = monthPage.animate([
        {opacity:.38, transform:`perspective(1050px) rotateY(${animate * 8}deg) translateX(${animate * 10}px)`},
        {opacity:1, transform:'perspective(1050px) rotateY(0deg) translateX(0)'}
      ], {duration:416,easing:'cubic-bezier(.2,.7,.2,1)'});
    }
    if (focus) grid.querySelector(`[data-day="${code(day)}"]`)?.focus({preventScroll:true});
    if (history) {
      const destination = new URL(location.href);
      destination.searchParams.set('date',code(day));
      window.history.replaceState(null,'',destination);
    }
  }
  document.documentElement.addEventListener('walnut:motion', () => {
    if (document.documentElement.dataset.motion === 'off') { monthTurn?.cancel(); agendaTurn?.cancel(); }
  });
  grid.addEventListener('click', (event) => {
    const button = event.target.closest('[data-day]');
    if (button) updateDate(parse(button.dataset.day), {focus:true});
  });
  grid.addEventListener('keydown', (event) => {
    const button = event.target.closest('[data-day]');
    const delta = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];
    if (!button || delta == null) return;
    event.preventDefault();
    const day = shift(parse(button.dataset.day),delta);
    updateDate(day,{focus:true, animate:day.getUTCMonth() === month.getUTCMonth() ? 0 : Math.sign(delta)});
  });
  ledger.querySelectorAll('[data-month-step]').forEach(button => button.addEventListener('click', () => {
    const delta = Number(button.dataset.monthStep);
    updateDate(addMonth(month,delta),{animate:delta});
  }));
  $('today').addEventListener('click', () => updateDate(today, {animate:Math.sign(+firstOf(today) - +month)}));
  ledger.querySelectorAll('[data-kind]').forEach(button => button.addEventListener('click', () => {category = button.dataset.kind; render(true);}));
  $('next-event').addEventListener('click', (event) => {
    event.preventDefault();
    const base = selected < today ? shift(today,-1) : selected;
    for (let i=1; i<=40; i++) {
      const day = shift(base,i);
      if (agendaFor(day,category).length) { updateDate(day,{animate:day.getUTCMonth() === month.getUTCMonth() ? 0 : 1}); return; }
    }
  });
  document.querySelector('[data-archive-day]')?.addEventListener('click', (event) => {
    event.preventDefault();
    const day = parse(event.currentTarget.dataset.archiveDay);
    category = 'all';
    updateDate(day,{animate:Math.sign(+day - +month)});
    const destination = new URL(location.href); destination.hash = 'agenda';
    window.history.replaceState(null,'',destination);
    document.getElementById('agenda').focus();
  });
  render();
  ledger.hidden = false;
  if (location.hash === '#agenda') document.getElementById('agenda').focus();
})();
