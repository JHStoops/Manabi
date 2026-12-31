# #567: Silero text-to-speech for Russian, built on the server by `docker compose build` (or the
# first `docker compose up`), then kept in Docker's cache. Model: CC BY-NC 4.0, non-commercial use.
FROM python:3.12-slim
RUN pip install --no-cache-dir torch==2.16.0 --index-url https://download.pytorch.org/whl/cpu \
 && pip install --no-cache-dir numpy==2.6.0
ADD --checksum=sha256:04cc9b1d08ce38bcaa9d02c488d80d3e6806d17f7eaa7c95982f36a3cbf50b2e \
    https://models.silero.ai/models/tts/ru/v5_6_ru.pt /model/v5_6_ru.pt
COPY server.py /app/server.py
RUN chmod a+r /model/v5_6_ru.pt
USER nobody
EXPOSE 8881
CMD ["python", "-u", "/app/server.py"]
