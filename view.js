globalThis.videoView = (() => {
  const results = document.querySelector('#results');
  const status = document.querySelector('#status');
  const copy = document.querySelector('#copy');
  const items = new Map();
  const active = new Map();

  chrome.runtime.onMessage.addListener(message => {
    const button = active.get(message.downloadId);
    if (!button) return;
    status.textContent = message.message;
    if (message.state !== 'progress') {
      active.delete(message.downloadId);
      button.disabled = false;
    }
  });

  async function download(item, button) {
    const id = crypto.randomUUID();
    active.set(id, button);
    button.disabled = true;
    status.textContent = 'Готовлю загрузку…';
    let stream = false;
    try {
      const player = YandexPlayer.playerForDownload(item);
      let resolvePlayer = false;
      if (player) {
        const allowed = await chrome.permissions.request({ origins: [YandexPlayer.origin] });
        resolvePlayer = allowed;
        if (!allowed && item.format !== 'DASH') {
          status.textContent = 'Для поиска потока нужен доступ к странице плеера Яндекса.';
          return;
        }
      }
      const result = await chrome.runtime.sendMessage({
        action: 'downloadVideo', id, url: item.url, mime: item.mime || '', resolvePlayer
      });
      stream = result?.stream === true;
      if (!stream) status.textContent = result?.error || 'Загрузка началась. Статус доступен в загрузках Chrome.';
    } catch {
      status.textContent = 'Загрузка недоступна. Перезагрузите расширение.';
    } finally {
      if (!stream) {
        active.delete(id);
        button.disabled = false;
      }
    }
  }

  async function copyText(value) {
    try {
      await navigator.clipboard.writeText(value);
      status.textContent = 'Скопировано';
    } catch {
      status.textContent = 'Копирование недоступно';
    }
  }

  function add(item) {
    if (!item) return;
    const key = item.url.split('#')[0];
    if (items.has(key)) return;
    items.set(key, item);
    const row = document.createElement('li');
    const format = document.createElement('span');
    format.textContent = item.format;
    const link = document.createElement(/^https?:/.test(item.url) ? 'a' : 'code');
    if (link.tagName === 'A') {
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    link.textContent = item.url;
    const button = document.createElement('button');
    button.textContent = 'Копировать';
    button.addEventListener('click', () => copyText(item.url));
    const arrow = document.createElement('button');
    arrow.textContent = '↓';
    arrow.title = ['DASH', 'HLS'].includes(item.format) ? 'Сохранить видео и звук одним файлом' : (VideoLinks.canDownload(item) || YandexPlayer.isYandexVideo(item.url)) ? 'Скачать видео' : 'Как найти ссылку для загрузки';
    arrow.setAttribute('aria-label', arrow.title);
    arrow.addEventListener('click', () => download(item, arrow));
    const actions = document.createElement('div');
    actions.className = 'actions';
    actions.append(arrow, button);
    row.append(format, link, actions);
    results.append(row);
    copy.disabled = false;
    status.textContent = `Найдено ссылок: ${items.size}`;
  }

  function clear(message) {
    items.clear();
    results.replaceChildren();
    copy.disabled = true;
    status.textContent = message;
  }

  copy.addEventListener('click', () => copyText([...items.values()].map(item => item.url).join('\n')));
  return { add, clear };
})();
