const refresh = document.querySelector('#refresh');
async function scanTab() {
  refresh.disabled = true;
  videoView.clear('Ищу видео…');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const target = { tabId: tab.id, allFrames: true };
    const files = ['media.js', 'scan.js'];
    let frames;
    try {
      frames = await chrome.scripting.executeScript({ target, files });
    } catch {
      frames = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files });
    }
    const items = frames.flatMap(frame => frame.result || []);
    if (!items.length) videoView.clear('Видео не найдено. Запустите ролик и обновите список.');
    items.forEach(videoView.add);
  } catch {
    videoView.clear('Chrome не разрешает проверить эту вкладку.');
  } finally {
    refresh.disabled = false;
  }
}
refresh.addEventListener('click', scanTab);
scanTab();
