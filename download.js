importScripts('media.js', 'player.js');

const pendingStreams = new Map();

function startStream(id, item) {
  const port = chrome.runtime.connectNative('local.video_link_finder');
  pendingStreams.set(id, port);
  const notify = message => chrome.runtime.sendMessage({ downloadId: id, ...message }).catch(() => {});
  port.onMessage.addListener(message => {
    notify(message);
    if (message.state !== 'progress') {
      pendingStreams.delete(id);
      port.disconnect();
    }
  });
  port.onDisconnect.addListener(() => {
    const error = chrome.runtime.lastError;
    if (pendingStreams.delete(id)) {
      notify({
        state: 'error',
        message: error
          ? 'Помощник FFmpeg недоступен. Проверьте установку по инструкции.'
          : 'Соединение с помощником FFmpeg закрылось до завершения загрузки.'
      });
    }
  });
  port.postMessage(item);
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.action !== 'downloadVideo' || sender.id !== chrome.runtime.id) return;
  const { id, url } = message;
  const item = VideoLinks.identify(url, message.mime);
  if (!item || !/^https?:/.test(item.url)) {
    reply({ error: 'Для загрузки нужна прямая ссылка HTTP или HTTPS.' });
    return;
  }
  const player = YandexPlayer.playerForDownload(item);
  if (player && message.resolvePlayer) {
    resolvePlayer(id, player).then(reply, () => {
      reply({ error: 'Не удалось прочитать страницу плеера Яндекса. Откройте плеер и проверьте видео.' });
    });
    return true;
  }
  if (['HLS', 'DASH'].includes(item.format)) {
    try {
      startStream(id, item);
      reply({ stream: true });
    } catch {
      reply({ error: 'Помощник FFmpeg недоступен. Проверьте установку по инструкции.' });
    }
    return;
  }
  if (!VideoLinks.canDownload(item)) {
    reply({ error: 'Откройте плеер и найдите прямой файл или поток во вкладке DevTools → «Видео».' });
    return;
  }
  chrome.downloads.download({ url: item.url })
    .then(() => reply({ started: true }))
    .catch(() => reply({ error: 'Chrome не смог начать загрузку. Проверьте доступ к файлу.' }));
  return true;
});


async function resolvePlayer(id, url) {
  const response = await fetch(url, {
    credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) return { error: 'Страница плеера Яндекса недоступна.' };
  const manifest = YandexPlayer.findHls(await response.text());
  if (!manifest) return { error: 'На странице плеера нет доступной ссылки HLS.' };
  startStream(id, { url: manifest, format: 'HLS' });
  return { stream: true };
}
