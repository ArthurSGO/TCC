#!/bin/sh
# Backup do banco (serviço "backup" do docker-compose.producao.yml): grava um pg_dump ao subir e
# outro por dia na hora BACKUP_HORA (no fuso TZ), em /backups, e apaga os arquivos com mais de
# BACKUP_DIAS dias. Restauração: docs/publicacao.md.
set -eu

HORA="${BACKUP_HORA:-03}"
DIAS="${BACKUP_DIAS:-14}"

fazer_backup() {
  arquivo="/backups/sistema-$(date +%Y-%m-%d_%H%M).dump"
  # Grava em um arquivo temporário e só renomeia no fim: backup pela metade nunca fica com o
  # nome final.
  if pg_dump --format=custom --file="$arquivo.parcial"; then
    mv "$arquivo.parcial" "$arquivo"
    echo "Backup gravado: $arquivo"
    find /backups -name 'sistema-*.dump' -mtime +"$DIAS" -delete
  else
    rm -f "$arquivo.parcial"
    echo "Falha no backup em $(date)." >&2
  fi
}

fazer_backup
ultimo_dia=$(date +%Y-%m-%d)
while true; do
  sleep 600
  hoje=$(date +%Y-%m-%d)
  if [ "$(date +%H)" = "$HORA" ] && [ "$hoje" != "$ultimo_dia" ]; then
    fazer_backup
    ultimo_dia="$hoje"
  fi
done
