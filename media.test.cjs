const assert = require('node:assert/strict');
const { identify, unique } = require('./media.js');

assert.equal(identify('/demo.MP4?signature=1', '', 'https://example.com').format, 'MP4');
assert.equal(identify('https://cdn.example.com/live', 'application/vnd.apple.mpegurl; charset=utf-8').format, 'HLS');
assert.equal(identify('https://runtime.strm.yandex.ru/player/video/abc').format, 'Яндекс Видео');
assert.equal(identify('https://runtime.strm.yandex.ru/player/playlist/abc').format, 'Плейлист Яндекса');
assert.equal(identify('https://cdn.example.com/rtsm/abc').format, 'RTSM');
assert.equal(identify('https://cdn.example.com/live.mpd').format, 'DASH');
assert.equal(identify('https://example.com/page?q=abc.mp4'), null);
assert.equal(identify('javascript:alert(1)', 'video/mp4'), null);
assert.equal(identify('https://example.com/video?id=5', 'text/html'), null);
assert.equal(unique([identify('https://example.com/a.mp4#t=1'), identify('https://example.com/a.mp4')]).length, 1);

const vm = require('node:vm');
const fs = require('node:fs');
const baseURI = 'https://example.com/products/';
const frame = {
  matches: () => false,
  attributes: [{ name: 'src', value: 'https://runtime.strm.yandex.ru/player/video/abc' }]
};
const document = {
  baseURI,
  querySelectorAll: selector => selector === '*'
    ? [frame]
    : [{ textContent: String.raw`{"video":"https:\/\/cdn.example.com\/clip.mov"}` }]
};
const context = vm.createContext({
  VideoLinks: { identify, unique },
  document,
  performance: { getEntriesByType: () => [{ name: 'https://cdn.example.com/stream.m3u8' }] }
});
const scanned = vm.runInContext(fs.readFileSync(require.resolve('./scan.js'), 'utf8'), context);
assert.deepEqual(Array.from(scanned, item => item.format), ['Яндекс Видео', 'MOV', 'HLS']);

const { canDownload } = require('./media.js');
assert.equal(canDownload(identify('https://cdn.example.com/signed?id=1', 'video/mp4')), true);
assert.equal(canDownload(identify('https://cdn.example.com/stream.m3u8')), true);
assert.equal(canDownload(identify('https://runtime.strm.yandex.ru/player/video/abc')), false);
assert.equal(canDownload(identify('blob:https://example.com/abc')), false);

const { isYandexVideo, findHls } = require('./player.js');
assert.equal(isYandexVideo('https://runtime.strm.yandex.ru/player/video/vplvthcktpvyd2oz7aks?mute=1'), true);
assert.equal(isYandexVideo('https://runtime.strm.yandex.ru/player/playlist/test'), false);
assert.equal(isYandexVideo('https://runtime.strm.yandex.ru.example/player/video/test'), false);
assert.equal(findHls(String.raw`<script>{"dash":"https://strm.yandex.ru/vod/manifest.mpd","hls":"https:\/\/strm.yandex.ru\/vod\/master.m3u8?packman=1\u0026x=2"}</script>`), 'https://strm.yandex.ru/vod/master.m3u8?packman=1&x=2');
assert.equal(findHls('<script>"https://strm.yandex.ru.example/vod/master.m3u8"</script>'), null);

const { playerForDownload } = require('./player.js');
assert.equal(identify('https://cdn.example.com/fragment-19-v1.m4s?x=1', 'video/mp4'), null);
assert.equal(playerForDownload(identify('https://strm.yandex.ru/vod/example/vod-content/vplvthcktpvyd2oz7aks/signed/manifest.mpd?json_preview=1')), 'https://runtime.strm.yandex.ru/player/video/vplvthcktpvyd2oz7aks');
assert.equal(playerForDownload(identify('https://example.com/vod-content/test/signed/manifest.mpd')), null);
