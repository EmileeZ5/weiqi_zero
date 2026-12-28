#!/usr/bin/env bash
# Sets up the weiqi_zero server on a fresh Ubuntu 24.04 (x64) machine.
# Run it from the cloned repository:   sudo deploy/setup.sh example.me
# The website is expected at https://example.me and the server at https://api.example.me.
# Safe to run again, for example after `git pull`.
set -euo pipefail

DOMAIN="${1:?usage: sudo deploy/setup.sh yourdomain}"
REPO="$(cd "$(dirname "$0")/.." && pwd)"
APP=/opt/weiqi
DATA=/var/lib/weiqi

KATAGO_URL="https://github.com/lightvector/KataGo/releases/download/v1.19.0/katago-v1.19.0-eigenavx2-linux-x64.zip"
KATAGO_SHA256="26cd577b80600e07de45a691104fcdedd9e26b8709e2fb7af860ec90e5f18bac"
# A small public-domain (CC0) network, quick enough without a graphics chip.
NETWORK_URL="${NETWORK_URL:-https://github.com/lightvector/KataGo/releases/download/v1.3/g170e-b10c128-s1141046784-d204142634.txt.gz}"

apt-get update
apt-get install -y python3-venv caddy curl unzip rsync libzip4t64

id weiqi >/dev/null 2>&1 || useradd --system --home-dir "$DATA" --shell /usr/sbin/nologin weiqi
install -d -o weiqi -g weiqi -m 750 "$DATA" "$DATA/backups"
install -d "$APP" "$APP/katago"

rsync -a --delete --exclude .git --exclude .venv --exclude web --exclude runs --exclude katago \
  --exclude '*.db*' "$REPO/" "$APP/"
python3 -m venv "$APP/.venv"
"$APP/.venv/bin/pip" install --quiet -e "$APP[server]"

if [ ! -x "$APP/katago/run" ]; then
  work="$(mktemp -d)"
  curl -fsSL "$KATAGO_URL" -o "$work/katago.zip"
  echo "$KATAGO_SHA256  $work/katago.zip" | sha256sum -c -
  unzip -q "$work/katago.zip" -d "$APP/katago"
  chmod +x "$APP/katago/katago"
  # The release is an AppImage: unpack it so the server needs no FUSE.
  (cd "$APP/katago" && ./katago --appimage-extract >/dev/null)
  ln -sfn "$APP/katago/squashfs-root/AppRun" "$APP/katago/run"
  rm -r "$work"
fi
[ -s "$APP/katago/network.gz" ] || curl -fsSL "$NETWORK_URL" -o "$APP/katago/network.gz"
config="$(find "$APP/katago" -maxdepth 1 -name '*gtp*.cfg' | sort | head -n 1)"
[ -n "$config" ] || { echo "No GTP config found in $APP/katago" >&2; exit 1; }
chmod -R a+rX "$APP"

cat > /etc/weiqi.env <<ENV
WEIQI_ALLOWED_ORIGINS=https://$DOMAIN,https://www.$DOMAIN
WEIQI_DATABASE_URL=sqlite:///$DATA/weiqi.db
WEIQI_KATAGO=$APP/katago/run
WEIQI_KATAGO_MODEL=$APP/katago/network.gz
WEIQI_KATAGO_CONFIG=$config
WEIQI_KATAGO_VISITS=30
ENV

install -m 644 "$APP"/deploy/weiqi.service "$APP"/deploy/weiqi-backup.service \
  "$APP"/deploy/weiqi-backup.timer /etc/systemd/system/
sed "s/DOMAIN/$DOMAIN/" "$APP/deploy/Caddyfile" > /etc/caddy/Caddyfile

systemctl daemon-reload
systemctl enable --now weiqi.service weiqi-backup.timer caddy
systemctl restart weiqi.service
systemctl reload caddy

for _ in $(seq 30); do
  if curl -fsS http://127.0.0.1:8000/health >/dev/null 2>&1; then
    echo "The server is running. Check https://api.$DOMAIN/health once DNS points here."
    exit 0
  fi
  sleep 1
done
echo "The server did not start. See: journalctl -u weiqi -n 50" >&2
exit 1
