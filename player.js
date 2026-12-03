(() => {
  const origin = 'https://runtime.strm.yandex.ru/*';

  function isYandexVideo(value) {
    const url = new URL(value);
    return url.origin === 'https://runtime.strm.yandex.ru' &&
      /^\/player\/video\/[a-z0-9]+\/?$/i.test(url.pathname);
  }

  function playerForDash(value) {
    const url = new URL(value);
    if (url.origin !== 'https://strm.yandex.ru' || !url.pathname.endsWith('/manifest.mpd')) return null;
    const id = url.pathname.match(/\/vod-content\/([a-z0-9]+)\//i)?.[1];
    return id ? `https://runtime.strm.yandex.ru/player/video/${id}` : null;
  }

  function playerForDownload(item) {
    if (isYandexVideo(item.url)) return item.url;
    return item.format === 'DASH' ? playerForDash(item.url) : null;
  }

  function findHls(html) {
    for (const script of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
      const source = script[1].replaceAll('\\/', '/').replaceAll('\\u0026', '&');
      for (const match of source.matchAll(/https:\/\/strm\.yandex\.ru\/[^\s"'<>\\]+/gi)) {
        const url = new URL(match[0]);
        if (url.hostname === 'strm.yandex.ru' && url.pathname.endsWith('.m3u8')) return url.href;
      }
    }
    return null;
  }

  globalThis.YandexPlayer = { origin, isYandexVideo, findHls, playerForDownload };
  if (typeof module !== 'undefined') module.exports = globalThis.YandexPlayer;
})();
