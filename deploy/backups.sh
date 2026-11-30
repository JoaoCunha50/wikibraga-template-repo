#!/bin/bash

set -euo pipefail

cd "$(dirname "$(readlink -f "$0")")"
umask 077
images_volume=$(docker inspect --format '{{range .Mounts}}{{if and (eq .Type "volume") (eq .Destination "/var/www/html/images")}}{{.Name}}{{end}}{{end}}' "$(docker compose ps -q mediawiki)")
test -n "$images_volume"
BACKUP_DIR="$PWD/backups"
DATE=$(date +%Y%m%d_%H%M%S)
RETENTION_DAYS=7

mkdir -p "$BACKUP_DIR/db" "$BACKUP_DIR/files"
echo "[$DATE] A iniciar o backup do MediaWiki..."

docker compose exec -T db sh -c \
    'exec mariadb-dump --single-transaction -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"' \
    | gzip > "$BACKUP_DIR/db/mariadb_$DATE.sql.gz"

docker run --rm \
    -v "$images_volume":/volume_origem:ro \
    -v "$BACKUP_DIR/files":/backup_destino \
    alpine tar -czf "/backup_destino/mediawiki_images_$DATE.tar.gz" -C /volume_origem .

find "$BACKUP_DIR/db" "$BACKUP_DIR/files" -type f -mtime +"$RETENTION_DAYS" -delete

echo "[$DATE] Backup do MediaWiki concluído com sucesso."
