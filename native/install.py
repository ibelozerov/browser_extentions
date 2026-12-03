"""Register the native messaging host for Google Chrome on macOS."""
import json
from pathlib import Path
import re
import shlex
import sys

NAME = "local.video_link_finder"


def main():
    if sys.platform != "darwin" or len(sys.argv) not in (2, 3) or not re.fullmatch(r"[a-p]{32}", sys.argv[1]):
        raise SystemExit("Использование на macOS: python3 native/install.py ID_РАСШИРЕНИЯ [ПУТЬ_К_FFMPEG]")
    ffmpeg_env = ""
    if len(sys.argv) == 3:
        ffmpeg = Path(sys.argv[2]).expanduser().resolve(strict=True)
        if not ffmpeg.is_file():
            raise SystemExit("Укажите путь к исполняемому файлу FFmpeg.")
        ffmpeg_env = f"VIDEO_LINK_FFMPEG={shlex.quote(str(ffmpeg))}\nexport VIDEO_LINK_FFMPEG\n"
    directory = Path.home() / "Library/Application Support/Google/Chrome/NativeMessagingHosts"
    directory.mkdir(parents=True, exist_ok=True)
    host = Path(__file__).resolve().with_name("host.py")
    launcher = directory / NAME
    launcher.write_text(f"#!/bin/sh\n{ffmpeg_env}exec {shlex.quote(sys.executable)} {shlex.quote(str(host))}\n")
    launcher.chmod(0o700)
    manifest = directory / f"{NAME}.json"
    manifest.write_text(json.dumps({
        "name": NAME,
        "description": "Сохранение HLS и DASH через FFmpeg",
        "path": str(launcher),
        "type": "stdio",
        "allowed_origins": [f"chrome-extension://{sys.argv[1]}/"],
    }, indent=2))
    print(manifest)


if __name__ == "__main__":
    main()
