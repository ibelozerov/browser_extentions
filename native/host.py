#!/usr/bin/env python3
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile
from urllib.parse import urlsplit


def input_args(kind, url):
    demuxer = {"HLS": "hls", "DASH": "dash"}.get(kind)
    parts = urlsplit(url)
    if not demuxer or parts.scheme not in ("http", "https") or not parts.hostname or parts.username is not None:
        raise ValueError("Для потока нужна ссылка HTTP или HTTPS.")
    return [
        "-protocol_whitelist", "http,https,tcp,tls",
        "-rw_timeout", "15000000", "-f", demuxer, "-i", url,
    ]


def send(**message):
    payload = json.dumps(message).encode()
    sys.stdout.buffer.write(struct.pack("=I", len(payload)) + payload)
    sys.stdout.buffer.flush()


class DownloadError(Exception):
    pass


def download(request):
    args = input_args(request["format"], request["url"])
    ffmpeg = os.environ.get("VIDEO_LINK_FFMPEG") or shutil.which("ffmpeg", path=os.defpath + ":/opt/homebrew/bin:/usr/local/bin")
    if not ffmpeg:
        raise DownloadError("Установите FFmpeg и повторите загрузку.")
    if request["format"] == "DASH":
        demuxers = subprocess.check_output([ffmpeg, "-hide_banner", "-demuxers"], text=True)
        if not any(line.split()[:2] == ["D", "dash"] for line in demuxers.splitlines()):
            raise DownloadError("Эта сборка FFmpeg не читает DASH. Укажите сборку с DASH demuxer при установке помощника.")
    folder = Path.home() / "Downloads"
    folder.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".video-link-", dir=folder) as temp:
        output = Path(temp) / "stream.mkv"
        command = [
            ffmpeg, "-nostdin", "-v", "error", *args,
            "-map", "0:v:0", "-map", "0:a:0?", "-c", "copy",
            "-progress", "pipe:1", "-nostats", str(output),
        ]
        send(state="progress", message="FFmpeg подключается к потоку…")
        with subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True) as process:
            try:
                for line in process.stdout:
                    if line.startswith("out_time=") and line.strip() != "out_time=N/A":
                        elapsed = line.strip().split("=", 1)[1].split(".")[0]
                        send(state="progress", message=f"Сохранено видео до {elapsed}")
                if process.wait():
                    raise DownloadError("Не удалось собрать поток. Проверьте срок действия ссылки, доступ и формат видео.")
            finally:
                if process.poll() is None:
                    process.kill()
        name = f"Видео-{Path(temp).name.removeprefix('.video-link-')}.mkv"
        os.link(output, folder / name)
    send(state="done", message=f"Файл в папке Downloads — {name}")


def main():
    header = sys.stdin.buffer.read(4)
    if len(header) != 4:
        return
    size, = struct.unpack("=I", header)
    if not 0 < size <= 65536:
        send(state="error", message="Некорректный запрос загрузки.")
        return
    try:
        download(json.loads(sys.stdin.buffer.read(size)))
    except DownloadError as error:
        send(state="error", message=str(error))
    except (ValueError, KeyError, TypeError, AttributeError):
        send(state="error", message="Некорректный запрос загрузки.")
    except (OSError, subprocess.SubprocessError):
        send(state="error", message="Не удалось сохранить поток в папку Downloads.")


if __name__ == "__main__":
    main()
