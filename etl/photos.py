"""Fotos de jogadores, treinadores e plantéis: carregamento create-only e ``|foto=``.

Os ficheiros locais, em PHOTOS_DIR, chamam-se ``Jogador N.png``,
``Treinador N.png`` ou ``Plantel AAAA-AA.jpg`` (também .jpeg/.webp). N é o ``#``
de Jogadores-Bio.csv ou de Trein-Bio.csv, o mesmo valor de ``fonte_id`` da
Infobox Jogador / Infobox Treinador; AAAA-AA é a época da Infobox Época, cujo
parâmetro é ``foto_plantel``. O nome do ficheiro na wiki é esse.

Quem tem as duas funções (player + coach na mesma página do plano) só precisa
de uma foto: a infobox sem foto própria, ou com uma foto igual byte a byte,
reutiliza o ficheiro da outra; nunca se carrega o mesmo ficheiro duas vezes.

Se a wiki já tem um ficheiro com exatamente o mesmo conteúdo (por exemplo a foto
``Jogador 7.png`` de quem também é treinador), reutiliza-se esse ficheiro em vez
de tentar carregar um duplicado, que o MediaWiki recusa.

Nada que já exista é substituído, como no resto do ETL:
 - um ficheiro que já existe na wiki é saltado (nunca se usa ignore_warnings);
 - nas páginas só se acrescenta (ou preenche, se estiver vazia) a linha
   ``|foto=`` da infobox com esse fonte_id. Um ``|foto=`` já preenchido não é
   tocado e o resto do texto, incluindo edições humanas, fica intacto;
 - cada página leva uma só edição, mesmo com duas infoboxes.

A página de cada pessoa ou época vem do plano (``source_ids`` = ``player:N``,
``coach:N`` ou ``season:AAAA-AA``),
não de pesquisas na wiki. O ficheiro é carregado antes de a página o referir,
por isso nunca se criam ligações vermelhas. Todas as operações são repetíveis.
"""
from __future__ import annotations

from dataclasses import dataclass
import hashlib
from pathlib import Path
import re

from .publish import PublishError, _page, _quiet_api
from .render import escape

MAX_BYTES = 10 * 1024 * 1024        # manter <= $wgMaxUploadSize da wiki
# papel -> nome do ficheiro, infobox, campo que identifica a infobox, parâmetro da foto
# e linha a seguir à qual se insere. Só jogadores e treinadores partilham fotos entre papéis.
SPECS = {
    'player': {'prefix': 'Jogador', 'template': 'Infobox Jogador', 'id_field': 'fonte_id',
               'param': 'foto', 'anchor': 'nome', 'label': 'Fotografia de jogador do SC Braga.'},
    'coach': {'prefix': 'Treinador', 'template': 'Infobox Treinador', 'id_field': 'fonte_id',
              'param': 'foto', 'anchor': 'nome', 'label': 'Fotografia de treinador do SC Braga.'},
    'season': {'prefix': 'Plantel', 'template': 'Infobox Época', 'id_field': 'epoca',
               'param': 'foto_plantel', 'anchor': 'epoca', 'label': 'Fotografia do plantel do SC Braga.'},
}
ROLE_OF = {spec['prefix'].lower(): role for role, spec in SPECS.items()}
# Erros da API que dizem respeito só àquele ficheiro: salta-se e continua-se.
# Qualquer outro (uploads desligados, sem permissões, rede...) interrompe a carga.
FILE_ERRORS = frozenset({
    'badupload', 'empty-file', 'file-too-large', 'filetype-banned', 'filetype-badmime',
    'filetype-missing', 'verification-error', 'illegal-filename', 'filename-tooshort',
    'filename-toolong', 'fileexists-forbidden', 'fileexists-shared-forbidden', 'stashfailed',
})
NAME = re.compile(r'(?:(Jogador|Treinador) ([1-9]\d*)|(Plantel) (\d{4}-\d{2}))\.(png|jpe?g|webp)', re.IGNORECASE)


def _line(name: str):
    return re.compile(rf'^\|{re.escape(name)}=(.*)$', re.MULTILINE)


@dataclass(frozen=True)
class LocalPhoto:
    key: str          # "player:7", "coach:1" ou "season:2016-17"
    name: str         # nome do ficheiro na wiki: "Jogador 7.png", "Plantel 2016-17.jpg"
    path: Path
    sha256: str
    sha1: str         # para procurar duplicados na wiki (aisha1)


def _signature_ok(head: bytes, extension: str) -> bool:
    if extension == 'png':
        return head.startswith(b'\x89PNG\r\n\x1a\n')
    if extension in ('jpg', 'jpeg'):
        return head.startswith(b'\xff\xd8\xff')
    return head[:4] == b'RIFF' and head[8:12] == b'WEBP'


def load_photos(directory) -> tuple[dict[str, LocalPhoto], list[dict]]:
    """Valida PHOTOS_DIR. Devolve ({'player:N'|'coach:N'|'season:AAAA-AA': LocalPhoto}, problemas)."""
    directory = Path(directory)
    if directory.is_symlink() or not directory.is_dir():
        raise PublishError('PHOTOS_DIR tem de ser uma pasta local existente.')
    photos: dict[str, LocalPhoto] = {}
    issues: list[dict] = []

    def issue(path, severity, message):
        issues.append({'severity': severity, 'source': path.name, 'line': 0, 'message': message})

    for path in sorted(directory.iterdir()):
        if path.name.startswith('.'):
            continue
        match = NAME.fullmatch(path.name)
        if not match:
            issue(path, 'warning', 'Ignorado: o nome deve ser «Jogador N», «Treinador N» ou «Plantel AAAA-AA» (png, jpg, jpeg ou webp)')
            continue
        prefix, ident = (match[1], match[2]) if match[1] else (match[3], match[4])
        role, extension = ROLE_OF[prefix.lower()], match[5].lower()
        if role == 'season' and int(ident[5:]) != (int(ident[:4]) + 1) % 100:
            issue(path, 'error', 'Época não consecutiva (esperado AAAA-AA, por exemplo 2016-17)')
            continue
        ident = ident if role == 'season' else str(int(ident))
        if path.is_symlink() or not path.is_file():
            issue(path, 'error', 'Tem de ser um ficheiro regular, sem ligações simbólicas')
            continue
        if path.stat().st_size > MAX_BYTES:
            issue(path, 'error', f'Maior que {MAX_BYTES // (1024 * 1024)} MiB')
            continue
        data = path.read_bytes()
        if not _signature_ok(data[:16], extension):
            issue(path, 'error', f'O conteúdo não corresponde à extensão .{extension}')
            continue
        key = f'{role}:{ident}'
        if key in photos:
            issue(path, 'error', f'Há mais de um ficheiro para {key}: {photos[key].path.name}')
            continue
        photos[key] = LocalPhoto(key, f"{SPECS[role]['prefix']} {ident}.{extension}", path,
                                 hashlib.sha256(data).hexdigest(), hashlib.sha1(data).hexdigest())
    return photos, issues


def _infobox(template: str):
    # Os valores do ETL passam por ``escape``: o primeiro "\n}}" fecha sempre a infobox.
    return re.compile(r'(\{\{' + re.escape(template) + r'[ \t]*\n)(.*?)(\n\}\})', re.DOTALL)


def patch_infobox(text: str, ident: str, filename: str, template: str = 'Infobox Jogador',
                  id_field: str = 'fonte_id', param: str = 'foto',
                  anchor: str = 'nome') -> tuple[str, str]:
    """Põe ``|param=filename`` na infobox ``template`` cujo ``id_field`` vale ``ident``.

    Estados: patched | unchanged (já tem esta foto) | kept (tem outra foto,
    não se altera) | no-infobox.
    """
    id_line, param_line, anchor_line = _line(id_field), _line(param), _line(anchor)
    state: list[str] = []

    def replace(match):
        body = match[2]
        found = id_line.search(body)
        if not found or found[1].strip() != str(ident):
            return match[0]
        current = param_line.search(body)
        if current and current[1].strip():
            state.append('unchanged' if current[1].strip() == filename else 'kept')
            return match[0]
        line = f'|{param}={filename}'
        if current:
            body = body[:current.start()] + line + body[current.end():]
        elif (name := anchor_line.search(body)):
            body = body[:name.end()] + '\n' + line + body[name.end():]
        else:
            body = line + '\n' + body
        state.append('patched')
        return match[1] + body + match[3]

    new = _infobox(template).sub(replace, text)
    return new, (state[0] if state else 'no-infobox')


def _patch(text: str, key: str, filename: str) -> tuple[str, str]:
    role, ident = key.split(':', 1)
    spec = SPECS[role]
    return patch_infobox(text, ident, filename, spec['template'], spec['id_field'],
                         spec['param'], spec['anchor'])


def _order(key: str):
    role, ident = key.split(':', 1)
    return (role, int(ident) if ident.isdigit() else 0, ident)


def _existing_files(site, names):
    """Se cada ficheiro existe na wiki, 50 por pedido, sem conteúdo."""
    import pywikibot
    with _quiet_api():
        pages = [pywikibot.FilePage(site, name) for name in names]
        for _ in site.preloadpages(pages, groupsize=50, content=False):
            pass
        return [page.exists() for page in pages]


def _read_pages(site, titles):
    """{título: None (não existe) | {'redirect': True} | {'text', 'base'}}."""
    with _quiet_api():
        pages = [_page(site, title) for title in titles]
        for _ in site.preloadpages(pages, groupsize=50, content=True):
            pass
        result = {}
        for title, page in zip(titles, pages):
            if not page.exists():
                result[title] = None
            elif page.isRedirectPage():
                result[title] = {'redirect': True}
            else:
                result[title] = {'text': page.text,
                                 'base': page.latest_revision.timestamp.isoformat()}
        return result


def _wiki_duplicates(site, sha1: str) -> list[str]:
    """Nomes dos ficheiros da wiki com exatamente este conteúdo (SHA-1)."""
    with _quiet_api():
        request = site.simple_request(action='query', list='allimages', aisha1=sha1, ailimit=10)
        request.max_retries = 0
        images = request.submit().get('query', {}).get('allimages', [])
    return sorted(image['name'].replace('_', ' ') for image in images)


def _check_templates(site, roles):
    """As predefinições têm de existir e declarar o parâmetro da foto."""
    wanted = {f"Predefinição:{SPECS[role]['template']}": SPECS[role]['param'] for role in sorted(roles)}
    for title, page in _read_pages(site, list(wanted)).items():
        if page is None or 'text' not in page:
            raise PublishError(f'A predefinição «{title}» não existe na wiki. Corre publish primeiro.')
        if not re.search(r'\{\{\{' + re.escape(wanted[title]) + r'\s*[|}]', page['text']):
            raise PublishError(f'A predefinição «{title}» não tem o parâmetro {wanted[title]}; '
                               'as fotos não apareceriam.')


def plan_photos(plan: dict, photos: dict[str, LocalPhoto], site) -> tuple[list[dict], dict[str, dict]]:
    """Só leitura. Devolve (itens para o preview, {título: edição a fazer})."""
    page_of: dict[str, str] = {}
    members: dict[str, list[str]] = {}
    for page in plan['pages']:
        people = [key for key in page['source_ids'] if key.split(':')[0] in SPECS]
        if people:
            members[page['title']] = people
            page_of.update({key: page['title'] for key in people})

    # owner[chave] = chave cuja foto local essa infobox usa (a própria, ou a do outro papel)
    owner: dict[str, str] = {}
    for title, people in members.items():
        with_photo = [key for key in people if key in photos]
        if not with_photo:
            continue
        primary = next((key for key in with_photo if key.startswith('player:')), with_photo[0])
        for key in people:
            own_photo = key in photos and (key == primary or photos[key].sha256 != photos[primary].sha256)
            owner[key] = key if own_photo else primary      # sem foto própria, ou igual à do outro papel
    for key in photos:                                      # fotos de pessoas que não estão no plano
        owner.setdefault(key, key)

    used = sorted(set(owner.values()), key=_order)
    exists = dict(zip(used, _existing_files(site, [photos[key].name for key in used]))) if used else {}
    remote = {}                                             # foto local -> ficheiro igual que já está na wiki
    for key in used:
        if not exists[key] and (names := _wiki_duplicates(site, photos[key].sha1)):
            remote[key] = names[0]
    file_for = {key: (remote.get(own, photos[own].name), own) for key, own in owner.items()}
    roles = {key.split(':')[0] for key in file_for if key in page_of}
    if roles:
        _check_templates(site, roles)
    wanted = list(dict.fromkeys(page_of[key] for key in file_for if key in page_of))
    current = _read_pages(site, wanted) if wanted else {}

    items, by_page = [], {}
    for key in sorted(file_for, key=_order):
        name, own = file_for[key]
        if own != key or own in remote:
            upload = 'alias'
        else:
            upload = 'exists' if exists[own] else 'create'
        item = {'key': key, 'file': name, 'upload': upload, 'on_wiki': exists[own] or own in remote,
                'page': page_of.get(key), 'edit': ''}
        items.append(item)
        if key in page_of:
            by_page.setdefault(page_of[key], []).append(item)
        else:
            item['edit'] = 'not-in-plan'

    edits = {}
    for title, group in by_page.items():
        page = current[title]
        if page is None:
            for item in group:
                item['edit'] = 'missing-page'
            continue
        if page.get('redirect'):
            for item in group:
                item['edit'] = 'redirect'
            continue
        text, patches = page['text'], []
        for item in group:
            text, item['edit'] = _patch(text, item['key'], item['file'])
            if item['edit'] == 'patched':
                patches.append((item['key'], item['file']))
        if patches:
            edits[title] = {'title': title, 'text': page['text'], 'base': page['base'], 'patches': patches}
    return items, edits


def _description(source_text: str, role: str = 'player') -> str:
    return ('== Descrição ==\n' + SPECS[role]['label'] + '\n\n'
            '== Origem e licença ==\n' + escape(source_text.strip()) + '\n')


def _upload(site, photo: LocalPhoto, text: str) -> tuple[str, str]:
    """Carrega um ficheiro novo: ('uploaded' | 'warning' | 'rejected', detalhe).

    'warning': o servidor avisou (duplicado, nome já usado) e não se força.
    'rejected': a API recusou este ficheiro; os restantes seguem. Erros que não
    são do ficheiro interrompem a carga.

    Não se passa report_success=False: com ignore_warnings=False o Pywikibot
    11.10 rebenta com TypeError ao receber um aviso; por defeito levanta
    UploadError, que tratamos aqui.
    """
    import pywikibot
    from pywikibot.exceptions import UploadError
    with _quiet_api():
        try:
            done = pywikibot.FilePage(site, photo.name).upload(
                str(photo.path), comment='Carga inicial das fotos (ETL)',
                text=text, ignore_warnings=False)
        except Exception as error:
            code = getattr(error, 'code', None)
            info = ' '.join(str(getattr(error, 'info', '') or '').split())[:200]
            detail = f'{code}: {info}' if info else str(code)
            if isinstance(error, UploadError):
                return 'warning', detail
            if code in FILE_ERRORS:
                if code == 'badupload':
                    detail += (' (o servidor não recebeu o ficheiro; ver upload_max_filesize '
                               'e post_max_size do PHP)')
                return 'rejected', detail
            raise PublishError(
                f'O carregamento de «{photo.name}» falhou ({code or type(error).__name__}). '
                'Repete photos-publish: os ficheiros já carregados são saltados.'
            ) from None
    if done:
        return 'uploaded', ''
    return 'warning', 'o servidor devolveu um aviso (ficheiro duplicado ou nome já usado)'


def _edit(site, edit: dict) -> bool:
    """Grava a página com ``basetimestamp``: False se alguém a editou entretanto."""
    with _quiet_api():
        request = site.simple_request(**{
            'action': 'edit', 'title': edit['title'], 'text': edit['text'],
            'nocreate': True, 'basetimestamp': edit['base'], 'token': site.tokens['csrf'],
            'summary': 'Adiciona a foto à infobox do jogador (ETL)', 'minor': True,
            'assert': 'user', 'assertuser': site.username(),
            'watchlist': 'nochange', 'bot': site.has_right('bot'),
        })
        request.max_retries = 0
        try:
            response = request.submit().get('edit', {})
        except Exception as error:
            code = getattr(error, 'code', None)
            if code == 'editconflict':
                return False
            raise PublishError(
                f"A edição de «{edit['title']}» falhou ({code or type(error).__name__}). "
                'Repete photos-publish: as páginas já preenchidas são saltadas.'
            ) from None
    if response.get('result') != 'Success':
        raise PublishError(f"A API não confirmou a edição de «{edit['title']}».")
    return True


def apply_photos(photos, items, edits, site, source_text: str) -> list[dict]:
    """Carrega os ficheiros em falta e depois preenche as páginas (uma edição por página)."""
    available = {item['file'] for item in items if item['on_wiki']}
    results = []
    for item in items:
        if item['upload'] != 'create':
            continue
        role = item['key'].split(':')[0]
        status, detail = _upload(site, photos[item['key']], _description(source_text, role))
        if status == 'uploaded':
            available.add(item['file'])
        results.append({'key': item['key'], 'file': item['file'], 'what': 'file',
                        'status': status, 'detail': detail})
    for title, edit in edits.items():
        text, done = edit['text'], []
        for key, name in edit['patches']:
            if name in available:               # sem ficheiro na wiki não se refere a foto
                text, _ = _patch(text, key, name)
                done.append(key)
            else:
                results.append({'key': key, 'file': name, 'what': 'page', 'status': 'skipped',
                                'detail': 'o ficheiro não está na wiki'})
        if done:
            status = 'edited' if _edit(site, {**edit, 'text': text}) else 'conflict'
            results.append({'key': ', '.join(done), 'file': '', 'what': 'page',
                            'status': status, 'detail': title})
    return results