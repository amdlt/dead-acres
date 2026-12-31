// Dead Acres teaser page: picks the right download, shows first-launch steps, runs the picture viewer.
(function () {
  var $ = function (id) { return document.getElementById(id); };

  // ── Which computer is this? ──
  var ua = navigator.userAgent || '';
  var plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  var touchMac = /Mac/.test(plat) && navigator.maxTouchPoints > 1;            // an iPad says it is a Mac
  var phone = /Android|iPhone|iPad|iPod/i.test(ua) || touchMac;
  var os = phone ? 'phone' : /Win/i.test(plat) || /Windows/i.test(ua) ? 'win' : /Mac/i.test(plat) || /Macintosh/i.test(ua) ? 'mac' : /Linux|X11|CrOS/i.test(plat + ' ' + ua) ? 'linux' : 'other';

  var links = {
    mac: { href: 'https://github.com/Rising-Tower-Studios/dead-acres-downloads/raw/apps/Dead-Acres-Mac.zip', name: 'Mac' },
    win: { href: 'https://github.com/Rising-Tower-Studios/dead-acres-downloads/raw/apps/Dead-Acres-Windows.zip', name: 'Windows' },
    linux: { href: 'https://github.com/Rising-Tower-Studios/dead-acres-downloads/raw/apps/Dead-Acres-Linux.tar.gz', name: 'Linux' }
  };

  if (os === 'win' || os === 'linux') {
    var main = $('main-dl'), rest = ['mac', 'win', 'linux'].filter(function (k) { return k !== os; });
    main.href = links[os].href; main.dataset.os = os; $('main-dl-label').textContent = 'Download for ' + links[os].name;
    $('others').querySelectorAll('a').forEach(function (a, i) { var k = rest[i]; a.href = links[k].href; a.dataset.os = k; a.textContent = links[k].name; });
    $('card-' + os).parentNode.insertBefore($('card-' + os), $('card-mac'));
  }
  if (links[os]) $('card-' + os).classList.add('mine');
  if (os === 'phone') { $('get').hidden = true; $('phone').hidden = false; }

  // ── After a click on a download: say what happens next ──
  var toast = $('toast'), toastTimer;
  function say(text) {
    toast.textContent = text; toast.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toast.hidden = true; }, 6000);
  }
  document.querySelectorAll('a[data-os]').forEach(function (a) {
    a.addEventListener('click', function () {
      var which = a.dataset.os, card = $('card-' + which);
      document.querySelectorAll('.dl-card').forEach(function (c) { c.classList.toggle('mine', c === card); });
      say('Downloading. Three small steps to open it the first time are below.');
      setTimeout(function () { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 500);
    });
  });

  $('copy').addEventListener('click', function () {
    var url = location.href.split('#')[0];
    var done = function () { say('Link copied. Send it to yourself.'); };
    var fail = function () { say(url); };
    try { navigator.clipboard.writeText(url).then(done, fail); } catch (e) { fail(); }
  });

  // ── Picture viewer ──
  // In the order you live them: who you are, the road in, first shelter, the lands, the living, the long nights.
  var shots = [
    ['hero', 'First, decide who you were.'],
    ['road', 'Day one. A car, a direction, and nothing on the radio.'],
    ['len', 'The first door that opens.'],
    ['nest', 'They come from somewhere.'],
    ['fight', 'And that some of them are bigger.'],
    ['build', 'So you start to build.'],
    ['skills', 'And you learn. Fast, if you want to keep it.'],
    ['orchards', 'Further out, the land changes.'],
    ['flooded', 'A town went under here. Most of it stayed.'],
    ['desert', 'Somebody strung this wire. Somebody still mends it.'],
    ['frozen', 'The ice holds. Mostly.'],
    ['city', 'Nobody talks about the city.'],
    ['village', 'And then, smoke. Someone was alive out there.'],
    ['fortress', 'Weeks in. The wall is holding.'],
    ['fire', 'For now.'],
    ['arcade', 'Or skip all that. Twenty-eight nights, one light, your friends.']
  ];
  var img = $('stage-img'), cap = $('stage-cap'), thumbs = $('thumbs'), at = 0;

  shots.forEach(function (s, i) {
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Picture ' + (i + 1) + ': ' + s[1]);
    var t = document.createElement('img'); t.src = 'page/img/' + s[0] + '-s.jpg'; t.alt = ''; t.loading = 'lazy';
    b.appendChild(t); b.addEventListener('click', function () { show(i); });
    thumbs.appendChild(b);
  });

  function show(i, quiet) {
    at = (i + shots.length) % shots.length;
    var s = shots[at], next = new Image();
    img.classList.add('out');
    next.onload = function () { img.src = next.src; img.alt = s[1]; cap.textContent = s[1]; img.classList.remove('out'); };
    next.src = 'page/img/' + s[0] + '.jpg';
    Array.prototype.forEach.call(thumbs.children, function (b, k) {
      b.setAttribute('aria-current', k === at ? 'true' : 'false');
      if (k === at && !quiet) thumbs.scrollTo({ left: b.offsetLeft - thumbs.clientWidth / 2 + b.clientWidth / 2, behavior: 'smooth' });
    });
  }
  $('prev').addEventListener('click', function () { show(at - 1); });
  $('next').addEventListener('click', function () { show(at + 1); });
  document.addEventListener('keydown', function (e) {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    var r = document.querySelector('.stage').getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    if (e.key === 'ArrowLeft') show(at - 1);
    if (e.key === 'ArrowRight') show(at + 1);
  });
  show(0, true);
})();
