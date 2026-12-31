#!/usr/bin/env bash
_CS_DEFAULT_URL="https://raw.githubusercontent.com/JHStoops/Manabi/main/deploy/community-scripts"
_cs_boot="${COMMUNITY_SCRIPTS_CORE_DIR:-$(dirname "${BASH_SOURCE[0]}")/../../core}/core/build.func"
source "$_cs_boot" 2>/dev/null || source <(curl -fsSL "${COMMUNITY_SCRIPTS_CORE_URL:-https://raw.githubusercontent.com/community-scripts/core/main}/core/build.func")
# Copyright (c) 2021-2026 community-scripts ORG
# Author: JHStoops
# License: MIT | https://github.com/community-scripts/DevScripts/raw/main/LICENSE
# Source: https://github.com/JHStoops/Manabi

APP="Manabi"
var_tags="${var_tags:-education;languages}"
var_cpu="${var_cpu:-4}"
var_ram="${var_ram:-6144}"
var_disk="${var_disk:-20}"
var_os="${var_os:-debian}"
var_version="${var_version:-13}"
#var_arm64="${var_arm64:-no}" # unset = ask the user; set yes/no only when verified
var_unprivileged="${var_unprivileged:-1}"

export var_public_url="${var_public_url:-}"
export var_admin_user="${var_admin_user:-}"
export var_admin_pass="${var_admin_pass:-}"

header_info "$APP"
variables
color
catch_errors

function update_script() {
  header_info
  check_container_storage
  check_container_resources

  if [[ ! -d /opt/manabi ]]; then
    msg_error "No ${APP} Installation Found!"
    exit
  fi

  if check_for_gh_release "manabi" "JHStoops/Manabi"; then
    msg_info "Backing up Manabi Database"
    systemctl start manabi-backup
    msg_ok "Backed up Manabi Database"

    msg_info "Stopping Manabi"
    systemctl stop manabi manabi-worker
    msg_ok "Stopped Manabi"

    CLEAN_INSTALL=1 fetch_and_deploy_gh_release "manabi" "JHStoops/Manabi" "tarball"
    NODE_VERSION="24" setup_nodejs

    msg_info "Building Manabi"
    cd /opt/manabi
    $STD npm ci
    $STD npm run build
    $STD npm ci --omit=dev --workspace @manabi/api --include-workspace-root
    sed -i "s/^APP_VERSION=.*/APP_VERSION=$(cat ~/.manabi)/" /opt/manabi_data/.env
    msg_ok "Built Manabi"

    KOKORO_VERSION="$(grep -oP 'kokoro-fastapi-cpu:\Kv[0-9.]+' /opt/manabi/deploy/docker-compose.yml)"
    if check_for_gh_release "kokoro" "remsky/Kokoro-FastAPI" "$KOKORO_VERSION" "Manabi pins this version"; then
      msg_info "Stopping Kokoro"
      systemctl stop kokoro
      msg_ok "Stopped Kokoro"

      CLEAN_INSTALL=1 CLEAN_INSTALL_KEEP=".venv api/src/models" fetch_and_deploy_gh_release "kokoro" "remsky/Kokoro-FastAPI" "tarball" "$KOKORO_VERSION"
      PYTHON_VERSION="3.12" setup_uv

      msg_info "Updating Kokoro"
      cd /opt/kokoro
      $STD uv sync --frozen --python 3.12 --extra cpu --no-install-project
      HF_HUB_OFFLINE=1 $STD .venv/bin/python docker/scripts/download_model.py --output api/src/models/v1_0
      $STD .venv/bin/python -m unidic download
      msg_ok "Updated Kokoro"

      msg_info "Starting Kokoro"
      systemctl start kokoro
      msg_ok "Started Kokoro"
    fi

    PYTHON_VERSION="3.12" setup_uv
    msg_info "Updating Silero"
    $STD bash /opt/manabi/deploy/community-scripts/tts.sh
    msg_ok "Updated Silero"

    msg_info "Starting Manabi"
    systemctl start manabi manabi-worker
    msg_ok "Started Manabi"
    msg_ok "Updated successfully!"
  fi
  exit
}

start
build_container
description

msg_ok "Completed Successfully!\n"
echo -e "${CREATING}${GN}${APP} setup has been successfully initialized!${CL}"
echo -e "${INFO}${YW}Point your HTTPS reverse proxy at the following URL (admin login: ~/manabi.creds in the container):${CL}"
echo -e "${GATEWAY}${BGN}http://${IP}:3000${CL}"
