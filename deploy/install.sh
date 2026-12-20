#!/usr/bin/env bash
set -euo pipefail
cd /opt/arena76-vb
test "$(id -u)" = 0
node -e 'if(Number(process.versions.node.split(".")[0])<22)process.exit(1)'
nginx -t
if ! systemctl is-active --quiet arena76-vb && [[ -n $(ss -H -ltn 'sport = :8020') ]];then
 echo "Порт 8020 занят";exit 1
fi
site=/etc/nginx/sites-available/arena76-vb
link=/etc/nginx/sites-enabled/arena76-vb
if [[ ! -e "$site" ]] && nginx -T 2>&1 | grep -E 'server_name.*vb\.arena76\.top' >/dev/null;then
 echo 'Домен уже настроен в другом блоке nginx. Проверьте его конфигурацию.';exit 1
fi
umask 022
npm ci --ignore-scripts --no-audit --no-fund
npm test
install -d -m755 runtime
if [[ ! -d /opt/arena76-vb-tv ]]; then install -d -m755 /opt/arena76-vb-tv; fi
install -d -o www-data -g www-data -m700 /opt/arena76-vb-tv/schedule
if [[ ! -s /etc/arena76-vb-ads.key ]]; then
  (umask 077; node -e 'console.log(require("node:crypto").randomBytes(18).toString("hex"))' > /etc/arena76-vb-ads.key)
fi
chmod 600 /etc/arena76-vb-ads.key
install -m755 "$(node -p 'process.execPath')" runtime/node.new
mv -f runtime/node.new runtime/node
install -m644 deploy/arena76-vb.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable arena76-vb
systemctl restart arena76-vb
curl --retry 5 --retry-connrefused --retry-delay 1 -fsS http://127.0.0.1:8020/health
if [[ ! -e "$site" ]];then install -m644 deploy/vb.nginx "$site";fi
if [[ ! -e "$link" ]];then ln -s "$site" "$link";fi
nginx -t
systemctl reload nginx
echo
echo 'Для первого запуска HTTPS выполните certbot --nginx --redirect -d vb.arena76.top'
