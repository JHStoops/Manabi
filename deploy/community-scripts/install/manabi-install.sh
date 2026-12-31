#!/usr/bin/env bash

# Copyright (c) 2021-2026 community-scripts ORG
# Author: JHStoops
# License: MIT | https://github.com/community-scripts/DevScripts/raw/main/LICENSE
# Source: https://github.com/JHStoops/Manabi

source /dev/stdin <<<"$FUNCTIONS_FILE_PATH"
color
verb_ip6
catch_errors
setting_up_container
network_check
update_os

if [[ -z "${var_public_url:-}" ]]; then
  read -r -p "${TAB3}Public HTTPS URL of Manabi (e.g. https://manabi.example.com): " var_public_url || true
fi
var_public_url="${var_public_url:-$LOCAL_IP}"
var_admin_user="${var_admin_user:-admin}"
var_admin_pass="${var_admin_pass:-$(random_password)}"

msg_info "Installing Dependencies"
$STD apt install -y \
  build-essential \
  bzip2 \
  cmake \
  espeak-ng \
  libjemalloc2 \
  libsndfile1 \
  tzdata-legacy
msg_ok "Installed Dependencies"

setup_ffmpeg
PG_VERSION="17" setup_postgresql
PG_DB_NAME="manabi" PG_DB_USER="manabi" setup_postgresql_db
NODE_VERSION="24" setup_nodejs
fetch_and_deploy_gh_release "manabi" "JHStoops/Manabi" "tarball"

msg_info "Building Manabi"
cd /opt/manabi
$STD npm ci
$STD npm run build
$STD npm ci --omit=dev --workspace @manabi/api --include-workspace-root
msg_ok "Built Manabi"

fetch_and_deploy_gh_release "kokoro" "remsky/Kokoro-FastAPI" "tarball" "$(grep -oP 'kokoro-fastapi-cpu:\Kv[0-9.]+' /opt/manabi/deploy/docker-compose.yml)"
PYTHON_VERSION="3.12" setup_uv

msg_info "Setting up Kokoro"
cd /opt/kokoro
$STD uv sync --frozen --python 3.12 --extra cpu --no-install-project
HF_HUB_OFFLINE=1 $STD .venv/bin/python docker/scripts/download_model.py --output api/src/models/v1_0
$STD .venv/bin/python -m unidic download
msg_ok "Set up Kokoro"

msg_info "Configuring Manabi"
mkdir -p /opt/manabi_data/{media,dumps,datasets}
cat <<EOF >/opt/manabi_data/.env
NODE_ENV=production
APP_VERSION=$(cat ~/.manabi)
PUBLIC_URL=https://${var_public_url#*://}
PORT=3000
TRUST_PROXY=1
DATABASE_URL=postgres://manabi:${PG_DB_PASS}@localhost:5432/manabi
PGHOST=localhost
PGDATABASE=manabi
PGUSER=manabi
PGPASSWORD=${PG_DB_PASS}
WEB_DIST_DIR=/opt/manabi/apps/web/dist
MEDIA_DIR=/opt/manabi_data/media
DUMPS_DIR=/opt/manabi_data/dumps
DATASETS_DIR=/opt/manabi_data/datasets
TTS_URL=http://127.0.0.1:8880
SILERO_URL=http://127.0.0.1:8881
# Language codes to switch off (ja, es, ru), comma-separated; see deploy/README.md
DISABLED_LANGUAGES=
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=
EOF
chmod 600 /opt/manabi_data/.env
cd /opt/manabi/apps/api
$STD node --env-file=/opt/manabi_data/.env dist/migrate.js
$STD node --env-file=/opt/manabi_data/.env dist/cli.js create-admin "$var_admin_user" <<<"$var_admin_pass"
cat <<EOF >>~/manabi.creds

Manabi Admin
Username: ${var_admin_user}
Password: ${var_admin_pass}
EOF
chmod 600 ~/manabi.creds
msg_ok "Configured Manabi"

msg_info "Setting up Silero"
$STD bash /opt/manabi/deploy/community-scripts/tts.sh
msg_ok "Set up Silero"

msg_info "Importing Japanese Course"
$STD node dist/download.js /opt/manabi_data/datasets
$STD node --env-file=/opt/manabi_data/.env dist/cli.js pack import /opt/manabi/content/ja-en --structure-only
$STD node --env-file=/opt/manabi_data/.env dist/cli.js import kanjidic2 ja-en /opt/manabi_data/datasets/kanjidic2/kanjidic2.xml
$STD node --env-file=/opt/manabi_data/.env dist/cli.js import level-lists ja-en
$STD node --env-file=/opt/manabi_data/.env dist/cli.js import jmdict ja-en /opt/manabi_data/datasets/jmdict/JMdict_e
$STD node --env-file=/opt/manabi_data/.env dist/cli.js import kanjivg ja-en /opt/manabi_data/datasets/kanjivg/kanjivg-*.xml
$STD node --env-file=/opt/manabi_data/.env dist/cli.js pack import /opt/manabi/content/ja-en
$STD node --env-file=/opt/manabi_data/.env dist/cli.js import tatoeba ja-en /opt/manabi_data/datasets/tatoeba
msg_ok "Imported Japanese Course"

msg_info "Creating Services"
cat <<EOF >/etc/systemd/system/kokoro.service
[Unit]
Description=Kokoro Text-to-Speech
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/kokoro
Environment=PYTHONUNBUFFERED=1
Environment=PYTHONPATH=/opt/kokoro:/opt/kokoro/api
Environment=USE_GPU=false
Environment=DEVICE=cpu
Environment=MODEL_DIR=/opt/kokoro/api/src/models
Environment=VOICES_DIR=/opt/kokoro/api/src/voices/v1_0
Environment=ESPEAK_DATA_PATH=/usr/lib/$(uname -m)-linux-gnu/espeak-ng-data
Environment=OMP_NUM_THREADS=$(nproc)
Environment=LD_PRELOAD=libjemalloc.so.2
Environment=MALLOC_CONF=oversize_threshold:0,background_thread:true,dirty_decay_ms:30000,muzzy_decay_ms:30000
ExecStart=/opt/kokoro/.venv/bin/python -m uvicorn api.src.main:app --host 127.0.0.1 --port 8880
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
cat <<EOF >/etc/systemd/system/manabi.service
[Unit]
Description=Manabi
After=network-online.target postgresql.service kokoro.service silero.service
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=/opt/manabi/apps/api
EnvironmentFile=/opt/manabi_data/.env
ExecStart=/usr/bin/node dist/server.js
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
cat <<EOF >/etc/systemd/system/manabi-worker.service
[Unit]
Description=Manabi Worker
After=network-online.target postgresql.service manabi.service
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=/opt/manabi/apps/api
EnvironmentFile=/opt/manabi_data/.env
ExecStart=/usr/bin/node dist/worker.js
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
cat <<EOF >/etc/systemd/system/manabi-backup.service
[Unit]
Description=Manabi Database Backup
After=postgresql.service

[Service]
Type=oneshot
EnvironmentFile=/opt/manabi_data/.env
ExecStart=/usr/bin/env DUMP_DIR=\${DUMPS_DIR} /usr/bin/bash /opt/manabi/deploy/backup/dump.sh
EOF
cat <<EOF >/etc/systemd/system/manabi-backup.timer
[Unit]
Description=Nightly Manabi Database Backup

[Timer]
OnCalendar=*-*-* 03:00:00
Persistent=true

[Install]
WantedBy=timers.target
EOF
systemctl enable -q --now kokoro manabi manabi-worker manabi-backup.timer
msg_ok "Created Services"

motd_ssh
customize
cleanup_lxc
