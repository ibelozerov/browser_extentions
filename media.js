(() => {
  function identify(value, type = '', base) {
    if (!value) return null;
    let url;
    try {
      url = new URL(value, base);
    } catch {
      return null;
    }
    const mime = type.toLowerCase().split(';')[0].trim();
    if (url.protocol === 'blob:') return { url: url.href, format: 'Blob' };
    if (!['https:', 'http:', 'rtsp:', 'rtmp:', 'rtmps:', 'rtsm:'].includes(url.protocol)) return null;
    const path = url.pathname.toLowerCase();
    if (/\.(?:m4s|cmfv|cmfa)$/.test(path)) return null;
    const extension = path.match(/\.([a-z0-9]+)$/)?.[1];
    const types = {
      mp4: 'MP4', m4v: 'M4V', webm: 'WebM', mov: 'MOV', mkv: 'MKV',
      avi: 'AVI', ogv: 'OGV', flv: 'FLV', wmv: 'WMV', mpg: 'MPEG',
      mpeg: 'MPEG', '3gp': '3GP', m3u8: 'HLS', mpd: 'DASH', rtsm: 'RTSM'
    };
    let format = Object.hasOwn(types, extension) ? types[extension] : '';
    if (!format && mime.includes('mpegurl')) format = 'HLS';
    if (!format && mime === 'application/dash+xml') format = 'DASH';
    if (!format && mime.startsWith('video/')) format = mime.slice(6).toUpperCase();
    if (!format && /^rt(?:sp|mp|mps|sm):$/.test(url.protocol)) format = url.protocol.slice(0, -1).toUpperCase();
    if (!format && /(?:^|\/)rtsm(?:[\/._-]|$)/.test(path)) format = 'RTSM';

    const host = url.hostname;
    if (!format && /^(?:runtime\.)?strm\.yandex\.(?:ru|net)$/.test(host)) {
      if (path.startsWith('/player/video/')) format = 'Яндекс Видео';
      if (path.startsWith('/player/playlist/')) format = 'Плейлист Яндекса';
    }
    if (!format && (
      (/(^|\.)youtube(?:-nocookie)?\.com$/.test(host) && (/^\/(embed|shorts|live)\//.test(path) || (path === '/watch' && url.searchParams.has('v')))) ||
      (host === 'youtu.be' && path.length > 1) ||
      (/(^|\.)vimeo\.com$/.test(host) && /^\/(?:video\/)?\d+/.test(path)) ||
      (/(^|\.)rutube\.ru$/.test(host) && /^\/video\//.test(path)) ||
      (/^(?:vkvideo\.ru|vk\.(?:com|ru))$/.test(host) && /^\/video(?:_ext\.php|-?\d)/.test(path))
    )) format = 'Плеер';

    return format ? { url: url.href, format, mime } : null;
  }

  function unique(items) {
    const found = new Map();
    for (const item of items) {
      if (!item) continue;
      const key = item.url.split('#')[0];
      if (!found.has(key)) found.set(key, item);
    }
    return [...found.values()];
  }

  function canDownload(item) {
    return /^https?:/.test(item.url) && (
      item.mime?.startsWith('video/') ||
      /^(?:MP4|M4V|WebM|MOV|MKV|AVI|OGV|FLV|WMV|MPEG|3GP|HLS|DASH)$/.test(item.format)
    );
  }

  globalThis.VideoLinks = { identify, unique, canDownload };
  if (typeof module !== 'undefined') module.exports = globalThis.VideoLinks;
})();
