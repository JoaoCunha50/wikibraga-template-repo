#!/bin/bash
# Restaura um backup criado por backups.sh nesta instalação.
# Uso: ./restore.sh <mariadb_DATA.sql.gz> <mediawiki_images_DATA.tar.gz>
# Por segurança recusa uma base de dados com tabelas; FORCE=1 permite substituí-la.

set -euo pipefail

if (($# != 2)); then
    echo "Uso: $0 <mariadb_DATA.sql.gz> <mediawiki_images_DATA.tar.gz>" >&2
    exit 2
fi

DB_DUMP=$(readlink -f "$1")
IMAGES_TAR=$(readlink -f "$2")

for f in "$DB_DUMP" "$IMAGES_TAR"; do
    [[ -f $f ]] || { echo "Ficheiro não encontrado: $f" >&2; exit 1; }
done

cd "$(dirname "$(readlink -f "$0")")"
SERVICES=(db mediawiki jobrunner)

db_exec() {
    docker compose exec -T db sh -c "$1"
}
db_query() {
    db_exec "exec mariadb -N -B -u\"\$MYSQL_USER\" -p\"\$MYSQL_PASSWORD\" \"\$MYSQL_DATABASE\" -e \"$1\"" </dev/null
}

echo "A preparar os contentores (sem tráfego web durante o restauro)..."
docker compose up --no-start "${SERVICES[@]}"
images_volume=$(docker inspect --format '{{range .Mounts}}{{if and (eq .Type "volume") (eq .Destination "/var/www/html/images")}}{{.Name}}{{end}}{{end}}' "$(docker compose ps -aq mediawiki)")
test -n "$images_volume"
docker compose stop mediawiki jobrunner
docker compose start db

echo "A aguardar o MariaDB..."
for _ in $(seq 60); do
    if db_exec 'mariadb-admin -h127.0.0.1 -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" ping' >/dev/null 2>&1; then
        break
    fi
    sleep 2
done
db_exec 'mariadb-admin -h127.0.0.1 -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" ping' >/dev/null

TABLES=$(db_query "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE()")
if ((TABLES > 0)) && [[ ${FORCE:-0} != 1 ]]; then
    echo "A base de dados já tem $TABLES tabelas. Usa FORCE=1 para a substituir." >&2
    exit 1
fi

echo "A restaurar a base de dados..."
if ((TABLES > 0)); then
    db_exec 'exec mariadb -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" -e "DROP DATABASE \`$MYSQL_DATABASE\`; CREATE DATABASE \`$MYSQL_DATABASE\`"'
fi
gunzip -c "$DB_DUMP" | db_exec 'exec mariadb -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE"'

echo "A restaurar as imagens..."
docker run --rm \
    -v "$images_volume":/volume_destino \
    -v "$IMAGES_TAR":/backup.tar.gz:ro \
    alpine sh -c 'find /volume_destino -mindepth 1 -delete && tar -xzf /backup.tar.gz -C /volume_destino'

echo "A arrancar o MediaWiki e a atualizar o esquema..."
docker compose run --rm --no-deps --entrypoint php mediawiki maintenance/run.php update --quick
docker compose up -d "${SERVICES[@]}"

echo "Verificação:"
echo "  Páginas:            $(db_query "SELECT COUNT(*) FROM page")"
echo "  Ficheiros (BD):     $(db_query "SELECT COUNT(*) FROM image")"
echo "  Ficheiros (volume): $(docker run --rm -v "$images_volume":/v:ro alpine sh -c "find /v -path '/v/?/??/*' -type f | wc -l")"
db_query "SELECT main_table FROM cargo_tables ORDER BY main_table" | while read -r table; do
    echo "  Cargo $table: $(db_query "SELECT COUNT(*) FROM cargo__$table") linhas"
done
echo "  Jobs pendentes:     $(db_query "SELECT COUNT(*) FROM job") (o serviço jobrunner processa-os em segundo plano)"
echo "Restauro concluído."
