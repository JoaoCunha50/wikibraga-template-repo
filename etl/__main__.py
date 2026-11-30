"""Comandos locais: setup, preview, publish, photos-preview e photos-publish."""

import argparse
from collections import Counter
import getpass
import json
import os
import sys
import warnings

from .config import ROOT, load_env, save_values, state_directory
from .photos import apply_photos, load_photos, plan_photos
from .pipeline import build_plan
from .publish import load_site, publish as publish_pages

CARGO_TABLES = frozenset({
    'Cartoes', 'Epocas', 'EstatisticasJogador', 'Golos', 'GrandesMomentos',
    'Jogadores', 'Jogos', 'Modalidades', 'Participacoes', 'Presidentes',
    'Substituicoes', 'Treinadores',
})


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def check_site(site):
    try:
        info = site.simple_request(
            action='query', meta='siteinfo|userinfo',
            siprop='general|extensions', uiprop='rights|groups',
        ).submit()['query']
    except Exception:
        raise ValueError('Não foi possível validar a configuração da wiki pela API.') from None
    general = info['general']
    if (general.get('lang') != 'pt' or general.get('timezone') != 'Europe/Lisbon'
            or not general.get('generator', '').startswith('MediaWiki 1.43.')):
        raise ValueError('A wiki deve usar MediaWiki 1.43, pt e Europe/Lisbon.')
    if not {'Cargo', 'ParserFunctions'} <= {item['name'] for item in info['extensions']}:
        raise ValueError('Cargo e ParserFunctions têm de estar ativos.')
    if {'sysop', 'bureaucrat', 'interface-admin'} & set(info['userinfo']['groups']):
        raise ValueError('A conta de publicação não pode ser administradora.')
    # Without it MediaWiki allows ~90 edits and 30 purges per minute: a large
    # load stops midway with rate-limit errors.
    if 'noratelimit' not in info['userinfo']['rights']:
        raise ValueError(
            "O bot não tem 'noratelimit'. Na VM, acrescenta ao LocalSettings.php "
            "$wgGroupPermissions['bot']['noratelimit'] = true; e repete."
        )


def setup(settings, state):
    missing = {}
    if not settings['BOT_PASSWORD']:
        with warnings.catch_warnings():
            warnings.simplefilter('error', getpass.GetPassWarning)
            missing['BOT_PASSWORD'] = getpass.getpass('BotPassword existente: ')
        if not missing['BOT_PASSWORD']:
            raise ValueError('A BotPassword existente não pode ficar vazia.')
    if missing:
        save_values(settings['ENV_FILE'], missing)
        settings.update(missing)
    check_site(load_site(settings, state))
    print('Setup concluído. Credenciais no .env; nenhuma página publicada.')


def prepare(settings, state):
    plan = build_plan(settings['DATA_DIR'], settings['TEMPLATES_DIR'])
    write_json(state / 'plan.json', plan)
    errors = [issue for issue in plan['issues'] if issue['severity'] == 'error']
    print(f"Plano: {len(plan['pages'])} páginas; {len(errors)} erros; "
          f"{len(plan['issues']) - len(errors)} avisos.")
    if errors:
        for issue in errors[:20]:
            print(f"{issue['source']}:{issue['line']}: {issue['message']}", file=sys.stderr)
        raise ValueError('Corrige os erros antes de publicar. Detalhes em plan.json.')
    site = load_site(settings, state)
    check_site(site)
    changes = publish_pages(plan, site, dry_run=True)
    write_json(state / 'preview.json', changes)
    counts = Counter(change['status'] for change in changes)
    print(f"Criar: {counts['create']} | Já existem: {counts['exists']}")
    print(f'Plano e resultados: {state}')
    return plan, site


def preview(settings, state):
    prepare(settings, state)
    print('Pré-visualização concluída; nenhuma alteração na wiki.')


def publish(settings, state):
    plan, site = prepare(settings, state)
    if input('Criar as páginas em falta na wiki? [s/N] ').strip().lower() not in ('s', 'sim', 'y', 'yes'):
        print('Cancelado; nenhuma alteração na wiki.')
        return 0
    print('A instalar predefinições em falta…')
    publish_pages(plan, site, dry_run=False, kinds=['template'])
    try:
        tables = site.simple_request(action='cargotables').submit()['cargotables']
    except Exception:
        raise ValueError('Não foi possível consultar as tabelas Cargo pela API.') from None
    if not isinstance(tables, list) or not all(isinstance(table, str) for table in tables):
        raise ValueError('A API Cargo devolveu uma lista de tabelas inválida.')
    missing = CARGO_TABLES - set(tables)
    if missing:
        raise ValueError(
            'Faltam tabelas Cargo: ' + ', '.join(sorted(missing)) + '. '
            'Executa docker compose run --rm cargo-init na VM e repete publish. '
            'Nenhuma página de dados foi publicada.'
        )
    print('A criar páginas de dados…')
    results = publish_pages(plan, site, dry_run=False,
                            kinds=['entity', 'redirect', 'disambiguation'])
    created = sum(result['status'] == 'created' for result in results)
    print(f'Concluído: {created} páginas criadas; as já existentes não foram tocadas.')


def prepare_photos(settings, state):
    photos, issues = load_photos(settings['PHOTOS_DIR'])
    for issue in issues[:20]:
        print(f"{issue['source']}: {issue['message']}", file=sys.stderr)
    if any(issue['severity'] == 'error' for issue in issues):
        raise ValueError('Corrige as fotos com erro antes de continuar.')
    if not photos:
        raise ValueError('Não há fotos válidas em PHOTOS_DIR (nomes «Jogador N.png»).')
    plan, site = prepare(settings, state)
    items, edits = plan_photos(plan, photos, site)
    write_json(state / 'photos_preview.json', items)
    upload = Counter(item['upload'] for item in items)
    edit = Counter(item['edit'] for item in items)
    print(f"Fotos: {len(photos)} | Carregar: {upload['create']} | Já na wiki: {upload['exists']}")
    print('Páginas: ' + ' | '.join(f'{name}: {count}' for name, count in sorted(edit.items())))
    return photos, items, edits, site


def photos_preview(settings, state):
    prepare_photos(settings, state)
    print('Pré-visualização das fotos concluída; nenhuma alteração na wiki.')


def photos_publish(settings, state):
    if not settings['PHOTOS_SOURCE'].strip():
        raise ValueError('Defina PHOTOS_SOURCE no .env: origem e licença/autorização das fotos.')
    photos, items, edits, site = prepare_photos(settings, state)
    if not any(item['upload'] == 'create' for item in items) and not edits:
        print('Nada a fazer.')
        return 0
    if input('Carregar as fotos em falta e preencher |foto= nas páginas? [s/N] ').strip().lower() not in ('s', 'sim', 'y', 'yes'):
        print('Cancelado; nenhuma alteração na wiki.')
        return 0
    results = apply_photos(photos, items, edits, site, settings['PHOTOS_SOURCE'])
    counts = Counter((result['what'], result['status']) for result in results)
    print(f"Ficheiros carregados: {counts['file', 'uploaded']} (com aviso: {counts['file', 'warning']}) | "
          f"Páginas editadas: {counts['page', 'edited']} (conflito: {counts['page', 'conflict']}, "
          f"sem ficheiro: {counts['page', 'skipped']})")
    if counts['file', 'warning'] or counts['page', 'conflict'] or counts['page', 'skipped']:
        print('Repete photos-publish para tratar o que ficou por fazer.')


def main(argv=None):
    parser = argparse.ArgumentParser(description='ETL da Wiki SC Braga; configuração no .env.')
    parser.add_argument('command', choices=('setup', 'preview', 'publish', 'photos-preview', 'photos-publish'))
    args = parser.parse_args(argv)
    try:
        try:
            settings = load_env()
        except FileNotFoundError:
            if args.command != 'setup':
                raise
            # Criado privado desde o primeiro byte; nunca substituir um .env existente.
            with (ROOT / '.env').open('x', opener=lambda path, flags: os.open(path, flags, 0o600)) as stream:
                stream.write((ROOT / '.env.example').read_text(encoding='utf-8'))
            settings = load_env()
        state = state_directory()
        return {'setup': setup, 'preview': preview, 'publish': publish,
                'photos-preview': photos_preview, 'photos-publish': photos_publish}[args.command](settings, state) or 0
    except (ValueError, OSError, RuntimeError, EOFError, getpass.GetPassWarning) as exc:
        print(f'Erro: {exc}', file=sys.stderr)
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
