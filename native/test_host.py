import unittest
from host import input_args

class InputTests(unittest.TestCase):
    def test_only_http_streams(self):
        for url in ('file:///tmp/manifest.mpd', 'https://user:pass@example.org/file.mpd'):
            with self.assertRaises(ValueError):
                input_args('DASH', url)

    def test_formats_and_protocol_allowlist(self):
        for kind, demuxer in (('HLS', 'hls'), ('DASH', 'dash')):
            args = input_args(kind, 'https://example.org/live?signature=123')
            self.assertEqual(args[-4:], ['-f', demuxer, '-i', 'https://example.org/live?signature=123'])
            self.assertNotIn('file', args[args.index('-protocol_whitelist') + 1].split(','))
            self.assertNotIn('crypto', args[args.index('-protocol_whitelist') + 1].split(','))

if __name__ == '__main__':
    unittest.main()
