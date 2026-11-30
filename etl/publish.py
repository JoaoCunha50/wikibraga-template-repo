"""Create-only MediaWiki publication for the initial data load.

``load_site`` receives the settings loaded from the private .env and an explicit
state directory. Cookies/cache live in its owner-only pywikibot subdirectory.
No Cargo administration is performed here.

Pages that already exist are never edited: the ETL only creates what is
missing (``action=edit`` with ``createonly``), so re-running after an
interruption is safe and human edits are never overwritten.

API facts: Pywikibot 11.10.0 family.AutoFamily, login.ClientLoginManager,
login.BotPassword, APISite.preloadpages and APISite.simple_request. Raw library
diagnostics are suppressed inside API operations; failures expose only our
non-secret context.
"""
from contextlib import contextmanager
import hashlib
import ipaddress
import logging
import os
from pathlib import Path
from urllib.parse import urlsplit


KINDS = frozenset({'template', 'entity', 'redirect', 'disambiguation'})


class PublishError(RuntimeError):
    """A safe-to-display configuration, integrity or publication failure."""


@contextmanager
def _quiet_api():
    previous = logging.root.manager.disable
    logging.disable(logging.CRITICAL)
    try:
        yield
    finally:
        logging.disable(previous)


def _digest(value):
    return hashlib.sha256(value.encode('utf-8')).hexdigest()


def load_site(settings: dict, state_dir: Path):
    """Authenticate a raw Pywikibot APISite without prompting or plaintext args.

    ``WIKI_URL`` is the origin or script directory (an explicit /api.php also works).
    Remote origins require HTTPS; only numeric loopback IPs or localhost (an
    SSH tunnel) may use HTTP. All TLS certificates are verified. One configured
    site per CLI process is intended because Pywikibot's HTTP/cookie
    configuration is process-global.
    """
    required = ('WIKI_URL', 'BOT_USERNAME', 'BOT_NAME', 'BOT_PASSWORD')
    if any(not isinstance(settings.get(key), str) or not settings[key].strip()
           for key in required):
        raise PublishError('Configuração incompleta: WIKI_URL, BOT_USERNAME, BOT_NAME e BOT_PASSWORD são obrigatórios no .env.')
    try:
        url = urlsplit(settings['WIKI_URL'])
        host = url.hostname
        url.port  # Validate the optional port without logging the supplied URL.
    except ValueError:
        raise PublishError('URL inválido na configuração privada.') from None
    if (not host or url.scheme not in ('http', 'https') or url.username is not None
            or url.password is not None or url.query or url.fragment):
        raise PublishError('Use um URL HTTP(S) sem credenciais, query ou fragmento.')
    try:
        loopback = ipaddress.ip_address(host).is_loopback
    except ValueError:
        loopback = host.lower() == 'localhost'
    if url.scheme != 'https' and not loopback:
        raise PublishError('HTTP sem TLS só é permitido em loopback (túnel SSH).')
    if '@' in settings['BOT_USERNAME'] or '@' in settings['BOT_NAME']:
        raise PublishError('Separe o nome da conta e o sufixo BotPassword nos campos próprios.')
    endpoint = settings['WIKI_URL'].rstrip('/')
    if not endpoint.endswith('/api.php'):
        endpoint += '/api.php'
    state = Path(state_dir) / 'pywikibot'
    try:
        state.mkdir(mode=0o700, exist_ok=True)
        if state.is_symlink() or state.stat().st_mode & 0o077:
            raise PublishError('O diretório privado de cache requer permissões 0700.')
        os.environ['PYWIKIBOT_NO_USER_CONFIG'] = '2'
        os.environ['PYWIKIBOT_DIR'] = str(state)

        with _quiet_api():
            import pywikibot
            from pywikibot import config
            from pywikibot.comms import http
            from pywikibot.family import AutoFamily
            from pywikibot.login import BotPassword, ClientLoginManager

            if pywikibot.__version__ != '11.10.0':
                raise PublishError('Instale pywikibot==11.10.0 para este publicador.')
            config.base_dir = str(state)
            config.password_file = None  # Credentials are supplied only in memory.
            config.private_files_permission = 0o600
            config.authenticate = {}
            config.max_retries = 0
            config.put_throttle = 0
            config.log = []
            config.debug_log = []
            config.cosmetic_changes = False
            config.solve_captcha = False
            config.enable_GET_without_SSL = False
            config.user_agent_format = 'WikiBragaETL/{pwb} {python}'

            # Restrict redirects as well as initial requests: BotPassword POST
            # bodies must never follow a redirect to HTTP or a different host.
            http.session.close()
            class PrivateSession(http.requests.Session):
                def send(self, request, **kwargs):
                    destination = urlsplit(request.url)
                    if (destination.scheme != url.scheme
                            or destination.netloc.lower() != url.netloc.lower()):
                        raise PublishError('A API tentou mudar de origem/protocolo; pedido recusado.')
                    kwargs['verify'] = True
                    return super().send(request, **kwargs)

            http.session = PrivateSession()
            http.session.cookies = http.cookie_jar
            family = AutoFamily('wikibraga' + _digest(endpoint)[:12], endpoint)
            site = pywikibot.Site(code=family.code, fam=family, user=settings['BOT_USERNAME'])
            if not site.verify_SSL_certificate():
                raise PublishError('A validação TLS do destino tem de estar ativa.')
            if not site.logged_in():
                password = BotPassword(settings['BOT_NAME'], settings['BOT_PASSWORD'])
                manager = ClientLoginManager(password=password.password, site=site,
                                             user=settings['BOT_USERNAME'])
                manager.login_name = password.login_name(settings['BOT_USERNAME'])
                if not manager.login(retry=False):
                    raise PublishError('A autenticação BotPassword falhou.')
                site.login(cookie_only=True)
            if not site.logged_in() or site.userinfo.get('name') != site.username():
                raise PublishError('A API não confirmou a identidade autenticada.')
            if not all(site.has_right(right) for right in ('read', 'edit', 'createpage', 'upload')):
                raise PublishError('A conta/BotPassword necessita dos direitos read, edit, createpage e upload.')
        return site
    except PublishError:
        raise
    except ImportError:
        raise PublishError('Instale pywikibot==11.10.0 e mwparserfromhell==0.7.2.') from None
    except Exception:
        raise PublishError('Falha ao ligar/autenticar na API; verifique o túnel, o URL e a BotPassword.') from None


def _validate_plan(plan):
    if not isinstance(plan, dict) or plan.get('version') != 1:
        raise PublishError('Versão do plano não suportada.')
    for issue in plan.get('issues', []):
        if issue.get('severity') == 'error':
            location = f"{issue.get('source', 'fonte')}:{issue.get('line', '?')}"
            raise PublishError(f'Plano com erro em {location}: {issue.get("message", "rever a fonte")}.')
    pages = plan.get('pages')
    if not isinstance(pages, list):
        raise PublishError('O plano requer uma lista de páginas.')
    titles = set()
    for page in pages:
        if (not isinstance(page, dict) or any(not isinstance(page.get(key), str)
                or not page[key] for key in ('key', 'title', 'kind'))
                or not isinstance(page.get('text'), str) or page['kind'] not in KINDS):
            raise PublishError('Página inválida no plano.')
        # MediaWiki treats underscores and runs of spaces as title separators.
        title = ' '.join(page['title'].replace('_', ' ').split())
        if title in titles or '#' in title:
            raise PublishError('Título duplicado ou com fragmento no plano.')
        titles.add(title)


def _page(site, title):
    if hasattr(site, 'page'):
        return site.page(title)
    import pywikibot
    return pywikibot.Page(site, title)


def _existing(site, titles):
    """Whether each title exists, read 50 per request without page content."""
    with _quiet_api():
        pages = [_page(site, title) for title in titles]
        if hasattr(site, 'preloadpages'):
            for _ in site.preloadpages(pages, groupsize=50, content=False):
                pass
        return [page.exists() for page in pages]


def _create(site, item):
    """Create one page; ``createonly`` makes MediaWiki refuse existing titles."""
    with _quiet_api():
        request = site.simple_request(**{
            'action': 'edit', 'title': item['title'], 'text': item['text'],
            'createonly': True, 'token': site.tokens['csrf'],
            'summary': 'Carga inicial dos dados WikiBraga (ETL)',
            'assert': 'user', 'assertuser': site.username(),
            'watchlist': 'nochange', 'bot': site.has_right('bot'),
        })
        request.max_retries = 0
        try:
            response = request.submit().get('edit', {})
        except Exception as error:
            code = getattr(error, 'code', None)
            if code == 'articleexists':
                return False  # Created meanwhile by someone else: never overwrite.
            raise PublishError(
                f"A criação de «{item['title']}» falhou ({code or type(error).__name__}). "
                'Repete publish: as páginas já criadas são saltadas.'
            ) from None
    if response.get('result') != 'Success':
        raise PublishError(f"A API não confirmou a criação de «{item['title']}».")
    return True


def _purge(site, titles):
    """Refresh parser caches so early pages' Cargo queries see later pages."""
    for start in range(0, len(titles), 50):
        with _quiet_api():
            request = site.simple_request(action='purge', titles='|'.join(titles[start:start + 50]),
                                          assertuser=site.username())
            request.max_retries = 0
            try:
                response = request.submit()
            except Exception:
                raise PublishError('Páginas criadas, mas a atualização da cache falhou. Repete publish: só refaz a limpeza.') from None
        if not response.get('purge') or any('purged' not in page for page in response['purge']):
            raise PublishError('A API não confirmou a atualização da cache; repete publish.')


def publish(plan: dict, site, *, dry_run: bool = True,
            kinds: list[str] | None = None) -> list[dict]:
    """Create the planned pages that do not exist yet; default is read-only.

    Each result has ``status`` 'create' (missing, dry-run), 'created' or
    'exists' (left untouched). Callers install templates first with
    ``kinds=['template']``, then separately perform Cargo administration.
    """
    _validate_plan(plan)
    if kinds is not None and (not isinstance(kinds, list) or any(kind not in KINDS for kind in kinds)):
        raise PublishError('Kinds inválidos; use template, entity, redirect ou disambiguation.')
    selected = [page for page in plan['pages'] if kinds is None or page['kind'] in kinds]
    results = []
    try:
        for start in range(0, len(selected), 50):
            batch = selected[start:start + 50]
            for item, exists in zip(batch, _existing(site, [page['title'] for page in batch])):
                status = 'exists' if exists else 'create'
                if status == 'create' and not dry_run:
                    status = 'created' if _create(site, item) else 'exists'
                results.append({key: item[key] for key in ('key', 'title', 'kind')} | {'status': status})
        if not dry_run:
            _purge(site, [result['title'] for result in results if result['kind'] != 'template'])
        return results
    except PublishError:
        raise
    except Exception:
        raise PublishError('Falha de comunicação com a API. Repete o comando: as páginas já criadas são saltadas.') from None
