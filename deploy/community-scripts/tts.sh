#!/usr/bin/env bash
# #567: speech engines for the Proxmox install (no Docker); the install and update scripts run it.
# Sets up Silero (Russian voices) from the versions pinned in deploy/silero/Dockerfile, and makes
# Kokoro stay off when DISABLED_LANGUAGES in /opt/manabi_data/.env names both Japanese and Spanish.
# Safe to run again: it only reinstalls what changed, and never deletes a model.
set -euo pipefail
dockerfile=/opt/manabi/deploy/silero/Dockerfile
pin() { grep -oP "$1" "$dockerfile"; }
dir=/opt/silero
mkdir -p "$dir"

pins="$(pin 'torch==\S+') $(pin 'numpy==\S+')"
if [[ "$(cat "$dir/.pins" 2>/dev/null)" != "$pins" ]]; then
  uv venv -q --clear --python 3.12 "$dir/.venv"
  uv pip install -q -p "$dir/.venv/bin/python" "$(pin 'torch==\S+')" --index-url https://download.pytorch.org/whl/cpu
  uv pip install -q -p "$dir/.venv/bin/python" "$(pin 'numpy==\S+')"
  echo "$pins" >"$dir/.pins"
fi

url="$(pin 'https://models\.silero\.ai/\S+')"
sha="$(pin 'sha256:\K[0-9a-f]{64}')"
model="$dir/$(basename "$url")"
if ! echo "$sha  $model" | sha256sum -c --status 2>/dev/null; then
  curl -fsSL -o "$model.tmp" "$url"
  echo "$sha  $model.tmp" | sha256sum -c --quiet
  mv "$model.tmp" "$model"
fi

cat <<EOF >/etc/systemd/system/silero.service
[Unit]
Description=Silero Text-to-Speech (Russian)
After=network.target

[Service]
Type=simple
DynamicUser=yes
Environment=HOST=127.0.0.1
Environment=PORT=8881
Environment=SILERO_MODEL=$model
Environment=OMP_NUM_THREADS=$(nproc)
ExecStart=$dir/.venv/bin/python -u /opt/manabi/deploy/silero/server.py
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

# Reads the one line itself: Manabi's whole .env (PORT=3000) must not reach Kokoro. systemd reads
# $$ as one $, so the shell sees its own variables.
mkdir -p /etc/systemd/system/kokoro.service.d
cat <<'EOF' >/etc/systemd/system/kokoro.service.d/languages.conf
[Service]
ExecCondition=/bin/sh -c 'off=",$$(sed -n "s/^DISABLED_LANGUAGES=//p" /opt/manabi_data/.env | tr -d " "),"; case "$$off" in *,ja,*) case "$$off" in *,es,*) echo "Japanese and Spanish are disabled: Kokoro stays off"; exit 1;; esac;; esac'
EOF

systemctl daemon-reload
systemctl enable -q silero
systemctl restart silero
