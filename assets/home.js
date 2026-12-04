(() => {
  'use strict';
  const html = document.documentElement;
  const { scripture, sermons, staticBase } = JSON.parse(document.getElementById('home-data').textContent);
  const pad = (n) => String(n).padStart(2, '0');
  const direct = (i, d, n) => (i + d + n) % n;
  const inMotion = () => html.dataset.motion !== 'off' && !!Element.prototype.animate;

  const bible = document.querySelector('[data-bible]');
  const leaf = bible.querySelector('.bible-reading');
  const volume = bible.querySelector('.bible-volume');
  const plate = bible.querySelector('.bible-plate');
  const reader = document.querySelector('[data-reader]');
  const readerOpen = bible.querySelector('[data-reader-open]');
  const readerVolume = reader.querySelector('[data-reader-volume]');
  const readerFields = new Map(['latin','chapter','verse','ref','count'].map(k => [k,reader.querySelector(`[data-reader-${k}]`)]));
  let verse = 0;
  let currentTurn;
  const fields = new Map(['verse','ref','plate-number','plate-latin','plate-title','bible-count'].map(k => [k, bible.querySelector(`[data-${k}]`)]));
  const setPage = () => {
    const current = scripture[verse];
    fields.get('verse').textContent = `“${current.verse}”`;
    fields.get('ref').textContent = current.ref;
    fields.get('plate-title').textContent = current.title;
    fields.get('plate-number').textContent = ['I','II','III'][verse];
    fields.get('plate-latin').textContent = current.latin;
    fields.get('bible-count').textContent = pad(verse + 1);
    plate.dataset.mark = current.mark;
    for (const [key, text] of Object.entries({latin: current.latin, chapter: current.title, verse: `“${current.verse}”`, ref: current.ref, count: pad(verse + 1)})) {
      readerFields.get(key).textContent = text;
    }
  };
  const turnLargePage = (dir) => {
    const sheet = reader.querySelector('[data-reader-reading]').cloneNode(true);
    sheet.classList.add('reader-turn');
    sheet.removeAttribute('aria-live');
    sheet.removeAttribute('data-reader-reading');
    sheet.setAttribute('aria-hidden','true');
    for (const key of ['latin','chapter','verse','ref']) {
      sheet.querySelector(`[data-reader-${key}]`)?.removeAttribute(`data-reader-${key}`);
    }
    readerVolume.append(sheet);
    const animation = sheet.animate([
      { transform: 'rotateY(0deg)', opacity: 1 },
      { transform: `rotateY(${-dir * 65}deg)`, opacity: .88, offset: .57 },
      { transform: `rotateY(${-dir * 140}deg)`, opacity: 0 },
    ], { duration: 665, easing: 'cubic-bezier(.29,.14,.24,1)' });
    animation.onfinish = animation.oncancel = () => sheet.remove();
    return animation;
  };
  const flip = (dir, large = false) => {
    currentTurn?.cancel();
    volume.querySelector('.flipping-sheet')?.remove();
    const next = direct(verse, dir, scripture.length);
    if (inMotion() && large) {
      currentTurn = turnLargePage(dir);
    } else if (inMotion()) {
      const sheet = document.createElement('div');
      sheet.className = `flipping-sheet ${dir < 0 ? 'from-left' : 'from-right'}`;
      sheet.setAttribute('aria-hidden','true');
      const face = (dir > 0 ? leaf : plate).cloneNode(true);
      face.removeAttribute('data-bible-reading');
      face.removeAttribute('aria-live');
      sheet.append(face);
      const back = document.createElement('span');
      back.className = 'sheet-back';
      sheet.append(back);
      volume.append(sheet);
      const animation = sheet.animate([
        { transform: 'rotateY(0deg)', opacity: 1 },
        { transform: `rotateY(${dir * -86}deg)`, opacity: 1, offset: 0.54 },
        { transform: `rotateY(${dir * -170}deg)`, opacity: 0 }
      ], { duration: 710, easing: 'cubic-bezier(.35,.1,.25,1)', fill: 'forwards' });
      animation.onfinish = animation.oncancel = () => sheet.remove();
      currentTurn = animation;
    }
    verse = next;
    setPage();
  };
  bible.querySelector('[data-bible-controls]').hidden = false;
  bible.querySelectorAll('[data-bible-step]').forEach(button => button.addEventListener('click', () => flip(Number(button.dataset.bibleStep))));
  bible.addEventListener('keydown', (event) => {
    if (['ArrowLeft','ArrowRight'].includes(event.key)) { event.preventDefault(); flip(event.key === 'ArrowLeft' ? -1 : 1); }
  });
  if (typeof reader.showModal === 'function') {
    readerOpen.hidden = false;
    readerOpen.addEventListener('click', () => reader.showModal());
    reader.querySelector('[data-reader-close]').addEventListener('click', () => reader.close());
    reader.querySelectorAll('[data-reader-step]').forEach(button => button.addEventListener('click', () => flip(Number(button.dataset.readerStep), true)));
    reader.addEventListener('keydown', event => {
      if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      flip(event.key === 'ArrowLeft' ? -1 : 1, true);
    });
    reader.addEventListener('close', () => {
      currentTurn?.cancel();
      readerOpen.focus({preventScroll:true});
    });
  }
  setPage();

  const chapel = bible.closest('.chapel');
  const sound = chapel.querySelector('[data-organ]');
  const audio = chapel.querySelector('[data-organ-audio]');
  const soundLabel = sound.querySelector('span');
  const scoreLabel = chapel.querySelector('[data-organ-score]');
  const status = chapel.querySelector('[data-organ-status]');
  const videoOwnsAudio = () => !!document.querySelector('[data-video-screen] iframe');
  const musicBase = new URL(staticBase, document.baseURI);
  let trackKey = '';
  let trackName = '晨祷';
  let mutedByChoice = false;
  try { mutedByChoice = localStorage.getItem('walnut-organ-paused') === 'yes'; } catch (_) { /* optional preference */ }
  let waitingForGesture = false;
  let audioRequest = 0;
  audio.volume = .42;
  sound.hidden = false;
  const preferQuiet = (quiet) => {
    mutedByChoice = quiet;
    try { localStorage.setItem('walnut-organ-paused', quiet ? 'yes' : 'no'); } catch (_) { /* optional preference */ }
  };
  const syncAudio = () => {
    const playing = !audio.paused && !audio.ended;
    sound.setAttribute('aria-pressed', String(playing));
    soundLabel.textContent = playing ? '暂停琴声' : waitingForGesture ? '启用琴声' : '播放琴声';
    chapel.classList.toggle('is-playing', playing);
  };
  const stopOrgan = (message = '琴声已暂停。') => {
    audioRequest++;
    waitingForGesture = false;
    audio.pause();
    syncAudio();
    status.textContent = message;
  };
  const startOrgan = async (automatic) => {
    if (mutedByChoice || videoOwnsAudio()) return;
    const request = ++audioRequest;
    waitingForGesture = false;
    try {
      await audio.play();
      if (request !== audioRequest) return;
      status.textContent = `正在播放 AI 原创管风琴《${trackName}》。`;
    } catch (error) {
      if (request !== audioRequest) return;
      waitingForGesture = automatic && error.name === 'NotAllowedError';
      status.textContent = waitingForGesture ? '浏览器需要一次操作才允许播放琴声。' : '琴声暂不可用。';
    }
    syncAudio();
  };
  for (const event of ['playing','pause','ended']) audio.addEventListener(event,syncAudio);
  audio.addEventListener('ended', () => { status.textContent = `《${trackName}》已经播放结束。`; });
  sound.addEventListener('click', () => {
    if (!audio.paused && !audio.ended) { preferQuiet(true); stopOrgan(); }
    else if (videoOwnsAudio()) { status.textContent = '讲道播放中，琴声保持暂停。'; }
    else { preferQuiet(false); void startOrgan(false); }
  });
  const firstGesture = (event) => {
    if (!waitingForGesture || !event.isTrusted || event.target.closest?.('[data-organ], [data-motion-toggle], [data-season-picker], [data-prayer-widget], #sermons, a')) return;
    if (event.type === 'keydown' && !['Enter',' '].includes(event.key)) return;
    void startOrgan(false);
  };
  document.addEventListener('click',firstGesture);
  document.addEventListener('keydown',firstGesture);
  const selectScore = ({key, name}) => {
    if (key === trackKey || !/^[a-z]+$/.test(key) || typeof name !== 'string') return;
    trackKey = key;
    trackName = name;
    stopOrgan(''); // Invalidate asynchronous play responses for the previous source.
    const filename = key === 'ordinary' ? 'organ-prayer.mp3' : `season-score-${key}.mp3`;
    const src = new URL(filename, musicBase).href;
    if (audio.src !== src) audio.src = src;
    audio.dataset.track = key;
    scoreLabel.textContent = `配乐 ·《${name}》`;
    sound.title = `《${name}》· AI 原创管风琴曲`;
    if (mutedByChoice || videoOwnsAudio()) status.textContent = `已选择《${name}》，琴声保持暂停。`;
    else void startOrgan(true);
  };
  window.addEventListener('walnut:season', event => selectScore(event.detail));
  document.addEventListener('DOMContentLoaded', () => {
    if (!trackKey) selectScore({key:'ordinary',name:'晨祷'});
  }, {once:true});
  window.addEventListener('pagehide', () => stopOrgan(''));
  syncAudio();

  const gallery = document.querySelector('[data-sermons]');
  const frame = gallery.querySelector('[data-video-frame]');
  const screen = gallery.querySelector('[data-video-screen]');
  const poster = gallery.querySelector('[data-video-poster]');
  const posterSource = poster.src;
  const play = gallery.querySelector('[data-play-video]');
  const toolbar = gallery.querySelector('[data-sermon-controls]');
  const titles = gallery.querySelector('[data-video-title]');
  const time = gallery.querySelector('[data-video-date]');
  const duration = gallery.querySelector('[data-video-duration]');
  const link = gallery.querySelector('[data-video-link]');
  const count = gallery.querySelector('[data-video-count]');
  const plaque = gallery.querySelector('[data-video-plaque]');
  let index = 0;
  let animations = [];
  let ghost;
  const plaques = ['SCRIPTURA','VERBUM DEI','GLORIA DEO'];
  const showVideo = () => {
    const record = sermons[index];
    screen.querySelector('iframe')?.remove();
    poster.hidden = play.hidden = false;
    frame.dataset.tone = record.tone;
    poster.src = posterSource;
    play.href = link.href = record.watch;
    play.setAttribute('aria-label', `播放 ${record.title}`);
    titles.textContent = record.title;
    time.dateTime = time.textContent = record.date;
    duration.textContent = record.duration;
    count.textContent = `${pad(index + 1)} / ${pad(sermons.length)}`;
    plaque.textContent = plaques[index];
  };
  const cancelSwap = () => { animations.forEach(item => item.cancel()); animations = []; ghost?.remove(); };
  const switchVideo = (dir) => {
    cancelSwap();
    screen.querySelector('iframe')?.remove(); // Switching frames also silences the previous video.
    index = direct(index, dir, sermons.length);
    if (!inMotion()) { showVideo(); return; }
    const previous = ghost = frame.cloneNode(true);
    previous.removeAttribute('data-video-frame');
    previous.setAttribute('aria-hidden','true');
    previous.inert = true;
    previous.classList.add('frame-ghost');
    previous.querySelector('img').hidden = false;
    frame.parentElement.prepend(previous);
    showVideo();
    const depart = previous.animate([
      { transform: 'translateX(0) rotateY(0deg)', opacity: 1 },
      { transform: `translateX(${dir * -26}px) rotateY(${dir * -18}deg) scale(.96)`, opacity: 0 }
    ], { duration: 415, easing: 'cubic-bezier(.3,.3,.5,1)', fill: 'forwards' });
    depart.onfinish = () => previous.remove();
    animations = [depart,frame.animate([
      { transform: `translateX(${dir * 36}px) rotateY(${dir * 19}deg) scale(.94)`, opacity: .12 },
      { transform: 'translateX(0) rotateY(0deg) scale(1)', opacity: 1 }
    ], { duration: 610, easing: 'cubic-bezier(.2,.74,.25,1)' })];
  };
  html.addEventListener('walnut:motion', () => {
    if (html.dataset.motion === 'off') { currentTurn?.cancel(); cancelSwap(); }
  });
  toolbar.hidden = false;
  toolbar.querySelectorAll('[data-video-step]').forEach(button => button.addEventListener('click', () => switchVideo(Number(button.dataset.videoStep))));
  toolbar.addEventListener('keydown', (event) => {
    if (['ArrowLeft','ArrowRight'].includes(event.key)) { event.preventDefault(); switchVideo(event.key === 'ArrowRight' ? 1 : -1); }
  });
  play.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const hadSound = !audio.paused || waitingForGesture;
    stopOrgan(hadSound ? '琴声已暂停。' : '');
    const record = sermons[index];
    const player = document.createElement('iframe');
    player.title = `YouTube · ${record.title}`;
    player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    player.allowFullscreen = true;
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    player.src = `https://www.youtube-nocookie.com/embed/${record.id}?autoplay=1&playsinline=1&rel=0`;
    poster.hidden = play.hidden = true;
    screen.append(player);
    // Keep an accessible focus path after replacing the play control.
    player.focus({ preventScroll: true });
  });
})();
