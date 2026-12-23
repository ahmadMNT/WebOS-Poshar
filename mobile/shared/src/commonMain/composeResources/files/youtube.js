/**
 * Runs inside YouTube's own page, before the page itself, in every JPtv app.
 *
 * YouTube's page gets its ads as part of the data it asks for. This takes them out of that data before the page sees
 * them, so there is nothing to show. If YouTube still starts an ad, it is muted and skipped to its end.
 *
 * On a TV it also adds a way back to JPtv: hold Back, press it three times quickly, or point at the button.
 *
 * Kept to what a 2020 TV browser understands.
 */
(function () {
  'use strict';
  if (window.jptvYoutube || !/(^|\.)youtube\.com$/.test(location.hostname)) return;

  // ---------- ads inside the data ----------

  var AD_FIELDS = ['adPlacements', 'adSlots', 'playerAds', 'adBreakHeartbeatParams'];
  var AD_ITEMS = [
    'adSlotRenderer', 'promotedVideoRenderer', 'promotedSparklesWebRenderer', 'promotedSparklesTextSearchRenderer',
    'compactPromotedVideoRenderer', 'compactPromotedItemRenderer', 'promotedItemRenderer', 'searchPyvRenderer',
    'playerLegacyDesktopWatchAdsRenderer', 'tvMastheadRenderer', 'statementBannerRenderer', 'mastheadAdRenderer',
  ];
  var HINT = /adPlacements|adSlots|playerAds|adBreakHeartbeatParams|adSlotRenderer|[pP]romoted|searchPyvRenderer|WatchAdsRenderer|astheadRenderer|astheadAdRenderer|statementBannerRenderer|adClientParams/;

  function has(object, key) {
    return !!object && typeof object === 'object' && Object.prototype.hasOwnProperty.call(object, key);
  }

  /** An entry of a list that is an ad, whether directly or inside the frame lists put around their entries. */
  function isAd(item) {
    if (!item || typeof item !== 'object') return false;
    for (var i = 0; i < AD_ITEMS.length; i++) if (has(item, AD_ITEMS[i])) return true;
    if (has(item, 'richItemRenderer')) return isAd(item.richItemRenderer.content);
    if (has(item, 'richSectionRenderer')) return isAd(item.richSectionRenderer.content);
    // A list that held only ads.
    if (has(item, 'itemSectionRenderer')) {
      var inside = item.itemSectionRenderer.contents;
      return Array.isArray(inside) && inside.length > 0 && inside.every(isAd);
    }
    // Ads between Shorts.
    var short = item.command && item.command.reelWatchEndpoint;
    return !!(short && short.adClientParams && short.adClientParams.isAd);
  }

  function clean(data) {
    var left = [data];
    while (left.length) {
      var value = left.pop();
      if (!value || typeof value !== 'object') continue;
      if (Array.isArray(value)) {
        for (var i = value.length - 1; i >= 0; i--) {
          if (isAd(value[i])) value.splice(i, 1);
          else left.push(value[i]);
        }
        continue;
      }
      for (var f = 0; f < AD_FIELDS.length; f++) if (has(value, AD_FIELDS[f])) delete value[AD_FIELDS[f]];
      for (var key in value) if (has(value, key)) left.push(value[key]);
    }
    return data;
  }

  function safely(data) {
    try {
      return clean(data);
    } catch (e) {
      // Something unexpected in the data: better an ad than a broken page.
      return data;
    }
  }

  var parse = JSON.parse;
  JSON.parse = function (text) {
    var data = parse.apply(this, arguments);
    return data && typeof data === 'object' && HINT.test(text) ? safely(data) : data;
  };

  if (window.Response) {
    var json = Response.prototype.json;
    Response.prototype.json = function () {
      return json.apply(this, arguments).then(safely);
    };
  }

  // The first page carries its data in these variables.
  ['ytInitialPlayerResponse', 'ytInitialData'].forEach(function (name) {
    var held = window[name];
    Object.defineProperty(window, name, {
      configurable: true,
      get: function () { return held; },
      set: function (data) { held = safely(data); },
    });
  });

  // ---------- an ad that plays all the same ----------

  var silenced = false;

  function skipAd() {
    var player = document.querySelector('.ad-showing, .ad-interrupting');
    var video = document.querySelector('.html5-video-player video') || document.querySelector('video');
    if (!player) {
      if (silenced && video) video.muted = false;
      silenced = false;
      return;
    }
    var button = document.querySelector('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button');
    if (button) button.click();
    if (!video) return;
    if (!video.muted) {
      video.muted = true;
      silenced = true;
    }
    if (isFinite(video.duration) && video.currentTime < video.duration - 0.1) video.currentTime = video.duration;
  }
  setInterval(skipAd, 300);

  function whenReady(run) {
    if (document.body) run();
    else document.addEventListener('DOMContentLoaded', run);
  }

  whenReady(function () {
    var style = document.createElement('style');
    style.textContent =
      'ad-slot-renderer, ytm-promoted-video-renderer, ytm-promoted-sparkles-web-renderer, ytm-companion-slot, ' +
      'ytm-companion-ad-renderer, ytd-ad-slot-renderer, ytd-promoted-video-renderer, #masthead-ad, #player-ads, ' +
      '.ytp-ad-overlay-container { display: none !important; }';
    document.head.appendChild(style);
  });

  window.jptvYoutube = { clean: clean, skipAd: skipAd };

  // ---------- back to JPtv, on TVs ----------

  // The Android TV app adds JptvShell. On LG the page took JPtv's place, so leaving means going back to it.
  var shell = window.JptvShell;
  var lg = /Web0S/.test(navigator.userAgent);
  if (!shell && !lg) return;

  var asked = /[?&]jptv=(\w+)/.exec(location.search);
  // Remembered for when YouTube reloads its page.
  if (asked) {
    sessionStorage.setItem('jptv.language', asked[1]);
    sessionStorage.setItem('jptv.start', String(history.length));
  }
  var arabic = sessionStorage.getItem('jptv.language') === 'ar';

  function leave() {
    if (shell) return shell.close();
    var start = Number(sessionStorage.getItem('jptv.start')) || history.length;
    history.go(-(Math.max(0, history.length - start) + 1));
    // A long visit fills the history, and the count above is then too small: keep going back.
    setInterval(function () { history.back(); }, 700);
  }
  window.jptvYoutube.leave = leave;

  // "Exit" in YouTube's own menu.
  window.close = leave;
  ['PalmSystem', 'webOSSystem'].forEach(function (name) {
    try {
      if (window[name]) window[name].platformBack = window[name].close = leave;
    } catch (e) {
      // This TV doesn't let a page change that; the other ways still work.
    }
  });

  var presses = [];
  var held = 0;
  window.addEventListener('keydown', function (event) {
    // Back on LG, Samsung and Android.
    if ([461, 10009, 27].indexOf(event.keyCode) < 0) return;
    if (event.repeat) {
      if (++held === 6) leave();
      return;
    }
    held = 0;
    var now = Date.now();
    presses = presses.filter(function (at) { return now - at < 1200; }).concat(now);
    if (presses.length >= 3) leave();
  }, true);

  whenReady(function () {
    var button = document.createElement('div');
    button.textContent = arabic ? 'JPtv: اضغط رجوع 3 مرات' : 'JPtv: press Back 3 times';
    button.dir = arabic ? 'rtl' : 'ltr';
    button.style.cssText =
      'position:fixed;top:3%;right:3%;z-index:2147483647;padding:14px 26px;border-radius:40px;cursor:pointer;' +
      'background:rgba(24,18,10,.92);color:#fde59a;border:2px solid #c89a3f;font:600 24px sans-serif;transition:opacity .3s';
    button.addEventListener('click', function (event) {
      event.stopPropagation();
      leave();
    }, true);
    document.body.appendChild(button);
    var timer;
    function show(time) {
      button.style.opacity = '1';
      button.style.pointerEvents = 'auto';
      clearTimeout(timer);
      timer = setTimeout(function () {
        button.style.opacity = '0';
        button.style.pointerEvents = 'none';
      }, time);
    }
    show(8000);
    window.addEventListener('mousemove', function () { show(3000); }, true);
  });
})();
