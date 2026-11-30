#!/bin/sh

# Executar na VM depois de publicar as predefinições, nunca em cada importação.
set -eu

cd /var/www/html

php maintenance/run.php runJobs

php maintenance/run.php eval <<'PHP'
eval(stream_get_contents(STDIN));
$tables = CargoUtils::getAllPageProps('CargoTableName');
if (!$tables) {
    fwrite(STDERR, "Não há declarações Cargo. Publica primeiro as predefinições.\n");
    exit(1);
}
foreach (array_keys($tables) as $name) {
    if (CargoUtils::getDB()->tableExists($name, __METHOD__) && !CargoUtils::tableFullyExists($name)) {
        fwrite(STDERR, "Tabela Cargo parcial: $name. Rever manualmente; não será recriada.\n");
        exit(1);
    }
}
PHP

php maintenance/run.php Cargo:cargoRecreateData --create-missing-tables-only
php maintenance/run.php refreshLinks --namespace 10
php maintenance/run.php runJobs

# A ferramenta Cargo pode reportar erros sem devolver um exit code de falha.
php maintenance/run.php eval <<'PHP'
eval(stream_get_contents(STDIN));
$tables = CargoUtils::getAllPageProps('CargoTableName');
if (!$tables) {
    fwrite(STDERR, "As declarações Cargo não ficaram disponíveis.\n");
    exit(1);
}
foreach (array_keys($tables) as $name) {
    if (!CargoUtils::tableFullyExists($name)) {
        fwrite(STDERR, "Tabela Cargo não ficou pronta: $name.\n");
        exit(1);
    }
}
PHP

printf '%s\n' 'Cargo pronto. Tabelas existentes preservadas; sem repovoar dados.'
