"""Silero text-to-speech for Manabi's Russian course (#567, IF-09).

Answers POST /v1/audio/speech like Kokoro-FastAPI ({"input", "voice"} in, WAV out), so the API
uses one adapter for both engines. Internal network only. The model loads on the first request,
not at start: a server with Russian switched off (DISABLED_LANGUAGES) never asks, so the model
never takes memory.
"""

import io
import json
import os
import re
import threading
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MODEL = os.environ.get("SILERO_MODEL", "/model/v5_6_ru.pt")
HOST = os.environ.get("HOST", "0.0.0.0")  # the Proxmox install sets 127.0.0.1
PORT = int(os.environ.get("PORT", "8881"))
RATE = 24000
_model = None
_lock = threading.Lock()


def to_silero(text: str) -> str:
    """Manabi marks stress with a combining acute after the vowel; Silero wants '+' before it."""
    return re.sub(r"(\w)́", r"+\1", text)


def speak(text: str, voice: str) -> bytes:
    global _model
    with _lock:  # one synthesis at a time; the model is not shared safely between threads
        if _model is None:
            import torch  # imported here too, so an idle service stays small

            torch.set_num_threads(int(os.environ.get("OMP_NUM_THREADS", "4")))
            _model = torch.package.PackageImporter(MODEL).load_pickle("tts_models", "model")
        if voice not in _model.speakers:
            raise ValueError(f"Unknown voice {voice!r}; this model has {', '.join(_model.speakers)}")
        try:
            audio = _model.apply_tts(text=to_silero(text), speaker=voice, sample_rate=RATE)
        except ValueError as err:  # Silero raises a bare ValueError for text with no Cyrillic
            raise ValueError(str(err) or "Silero reads only Cyrillic text") from err
    pcm = (audio.clamp(-1, 1) * 32767).short().numpy().tobytes()
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(pcm)
    return out.getvalue()


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/v1/audio/speech":
            return self.reply(404, b"Not found")
        try:
            body = json.loads(self.rfile.read(int(self.headers.get("content-length", 0))))
            text, voice = body["input"], body["voice"]
            if not isinstance(text, str) or not text.strip() or not isinstance(voice, str):
                raise ValueError("input and voice must be text")
            if body.get("speed", 1) != 1:
                raise ValueError("Only speed 1 is supported")
        except (ValueError, KeyError, TypeError) as err:
            return self.reply(400, str(err).encode())
        try:
            self.reply(200, speak(text, voice), "audio/wav")
        except ValueError as err:
            self.reply(400, str(err).encode())

    def reply(self, status: int, data: bytes, kind: str = "text/plain; charset=utf-8"):
        self.send_response(status)
        self.send_header("content-type", kind)
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    assert to_silero("замо́к") == "зам+ок"
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
