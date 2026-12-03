(() => {
  const { identify, unique } = globalThis.VideoLinks;
  const items = [];
  function add(url, type) {
    items.push(identify(url, type, document.baseURI));
  }
  function visit(root) {
    for (const element of root.querySelectorAll('*')) {
      const isVideo = element.matches('video, video source');
      if (isVideo) add(element.currentSrc, element.type || 'video/источник');
      for (const { name, value } of element.attributes) {
        if (/^(?:src|href|data|content|data-.*)$/.test(name) && /^\S+$/.test(value)) {
          add(value, isVideo && /src$/.test(name) ? element.type || 'video/источник' : '');
        }
      }
      if (element.shadowRoot) visit(element.shadowRoot);
    }
  }
  visit(document);
  for (const script of document.querySelectorAll('script:not([src])')) {
    const source = script.textContent.replaceAll('\\/', '/').replaceAll('\\u0026', '&');
    for (const match of source.matchAll(/(?:https?:|rtsp:|rtmp[s]?:|rtsm:)\/\/[^\s"'<>\\]+/gi)) {
      add(match[0]);
    }
  }
  for (const entry of performance.getEntriesByType('resource')) add(entry.name);
  return unique(items);
})();
