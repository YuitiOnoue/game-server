#!/usr/bin/env bash
# Instala na CI as bibliotecas do Ubuntu de que o navegador do Playwright precisa.
# O servidor padrão das máquinas do GitHub (azure.archive.ubuntu.com) às vezes cai para
# dezenas de kB/s, e os 140 MB do WebKit não terminam. Se a primeira tentativa falhar ou
# estourar o limite, a segunda usa archive.ubuntu.com e aproveita os pacotes já baixados.
# Só para a CI: troca o servidor do apt da máquina.
# Uso: scripts/playwright-deps.sh <chromium|webkit>
set -euo pipefail

browser="$1"
first_limit="${FIRST_LIMIT:-180}"
second_limit=600

install_deps() {
  # O timeout roda como root para conseguir encerrar o apt.
  sudo timeout --kill-after=15 "$1" "$(command -v node)" node_modules/@playwright/test/cli.js install-deps "$browser"
}

if install_deps "$first_limit"; then
  exit 0
fi

echo "::warning::A instalação não terminou em ${first_limit}s ou falhou. Tentando por archive.ubuntu.com."
echo 'http://archive.ubuntu.com/ubuntu/' | sudo tee /etc/apt/apt-mirrors.txt
# Conclui pacotes que a interrupção possa ter deixado pela metade.
sudo dpkg --configure -a
install_deps "$second_limit"
