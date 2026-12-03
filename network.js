function record(entry) {
  const { request, response } = entry;
  if (response.status < 200 || response.status >= 400) return;
  videoView.add(VideoLinks.identify(request.url, response.content?.mimeType));
}

const waiting = 'Жду сетевые запросы с видео…';
videoView.clear(waiting);
let pageVersion = 0;
chrome.devtools.network.onNavigated.addListener(() => {
  pageVersion += 1;
  videoView.clear(waiting);
});
chrome.devtools.network.onRequestFinished.addListener(record);
const initialVersion = pageVersion;
chrome.devtools.network.getHAR(({ entries }) => {
  if (initialVersion === pageVersion) entries.forEach(record);
});
