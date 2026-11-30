#!/usr/bin/env python3
"""Real, disposable MediaWiki/Cargo integration; never targets a supplied wiki.

Run using the parent's temporary virtualenv (etl/requirements.txt):
    python tests/integration.py
    DOCKER='sudo -n docker' python tests/integration.py --pause-for-visual 600

Docker privilege escalation is NEVER automatic. Requires Docker Buildx. Every
run owns a dedicated builder, image, network, containers and volumes. Its only
retained output is a secret-free report and standalone rendered HTML under /tmp
(or --artifacts). --pause-for-visual serves that HTML on ephemeral loopback until
its timeout, Enter, or creating the printed visual.release file. Ctrl-C also
cleans up. No production CSVs, images or credentials enter the Docker context.
"""
from __future__ import annotations

import argparse
import base64
from contextlib import contextmanager
import csv
from functools import partial
from html import escape, unescape
from html.parser import HTMLParser
from http.server import BaseHTTPRequestHandler, SimpleHTTPRequestHandler, ThreadingHTTPServer
import http.client
import http.cookiejar
import json
import logging
import mimetypes
import os
from pathlib import Path
import re
import secrets
import shlex
import shutil
import signal
import socket
import stat
import struct
import subprocess
import sys
import tempfile
import threading
import time
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import parse_qs, quote, urlencode, urljoin, urlsplit
from urllib.request import HTTPCookieProcessor, Request, build_opener, urlopen
import zlib

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
BASE_IMAGES = ('mediawiki:1.43.11', 'mariadb:10.11', 'moby/buildkit:buildx-stable-1')
HEADERS = {
    'Jogadores-Bio.csv': ['#', 'jogador', 'estreia', 'nome completo', 'país', 'data nasc.', 'data falec.', 'pos.', 'épocas', 'títulos', '1.ª proveniência'],
    'Jogadores-Stats.csv': ['#', 'jogador', 'épocas', 'j', 'g', 'j.1', 'g.1', 'j.2', 'g.2', 'j.3', 'g.3', 'j.4', 'g.4', 'j.5', 'g.5', 'j.6', 'g.6'],
    'Trein-Bio.csv': ['#', 'treinador', 'nome completo', 'país', 'data nasc.', 'data falec.', 'épocas', '1.ª proveniência', 'estreia'],
    'Épocas-Stats.csv': ['Jogador', 'gr', 'épocas', 'J-CN1+CN2', 'G-CN1+CN2', 'J-TP+cp', 'G-TP+cp', 'J-TL+TFPF', 'G-TL+TFPF', 'J-UEFA', 'G-UEFA', 'J-ST', 'G-ST', 'J-TC12', 'G-TC12', 'J-Total', 'G-Total', 'comentário'],
    'Jogos.csv': ['NUM', 'PROVA', 'ÉPOCA', 'FASE', 'CFN', 'ADVERSÁRIO', 'GM', 'GS', 'VED', 'NOTA1', 'DATA', 'LOCAL', 'ESTÁDIO', 'ÁRBITRO', 'JOGADORES UTILIZADOS', 'SUPLENTES', 'TREINADOR', 'MARCADORES', 'CA', 'CV', 'NOTA'],
}


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def private_file(path, text):
    with open(path, 'w', encoding='utf-8', opener=lambda name, flags: os.open(name, flags, 0o600)) as stream:
        stream.write(text)


def fixture_plan(directory):
    """Synthetic source records: no row of the real dataset is imported."""
    from etl.pipeline import build_plan
    names = ['Teste ' + name for name in ('Alfa', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'India', 'Juliet', 'Kilo', 'Lima')]
    rows = {name: [] for name in HEADERS}
    for index, name in enumerate(names, 9001):
        birth = '1980-05' if index == 9001 else ('c.1906' if index == 9002 else '1981-03-04')
        rows['Jogadores-Bio.csv'].append({'#': index, 'jogador': name, 'nome completo': name + ' Integração', 'país': 'POR', 'data nasc.': birth, 'pos.': 'ava', 'épocas': '2025/26', 'estreia': '9001'})
    rows['Jogadores-Stats.csv'].append({'#': '9001', 'jogador': names[0], 'épocas': '2025/26', 'j.3': '2', 'g.3': '2', 'j.6': '3', 'g.6': '4'})
    rows['Épocas-Stats.csv'].append({'Jogador': names[0], 'épocas': '2025/26', 'J-UEFA': '2', 'G-UEFA': '2', 'J-Total': '3', 'G-Total': '4'})
    rows['Trein-Bio.csv'].append({'#': '9001', 'treinador': 'Técnico Teste', 'nome completo': 'Técnico Integração', 'país': 'POR', 'data nasc.': '1970', 'épocas': '2025/26', 'estreia': '9001'})
    lineup = names[:11]
    lineup[0] += ' (' + names[11] + ' 90+2)'
    rows['Jogos.csv'].append({'NUM': '9001', 'PROVA': 'CN1', 'ÉPOCA': '2025/26', 'FASE': 'J1', 'CFN': 'C', 'ADVERSÁRIO': 'Adversário Teste', 'GM': '4', 'GS': '0', 'VED': 'V', 'DATA': '2025-08-01', 'LOCAL': 'Braga', 'ESTÁDIO': 'Estádio Teste', 'JOGADORES UTILIZADOS': ', '.join(lineup), 'TREINADOR': 'Técnico Teste', 'MARCADORES': f'{names[0]} 23 (2), {names[0]} 90+2, {names[0]} 2p'})
    directory.mkdir()
    for filename, headers in HEADERS.items():
        with (directory / filename).open('w', encoding='utf-8-sig', newline='') as stream:
            writer = csv.DictWriter(stream, headers)
            writer.writeheader()
            writer.writerows(rows[filename])
    plan = build_plan(directory, ROOT / 'templates')
    require(not [issue for issue in plan['issues'] if issue['severity'] == 'error'], 'synthetic build_plan has fatal issues: ' + json.dumps(plan['issues'], ensure_ascii=False))
    require(plan == build_plan(directory, ROOT / 'templates'), 'build_plan is not deterministic')
    # Explicit test-only QIDs exercise the optional template/API contract; source
    # data has no QIDs and build_plan must not manufacture any.
    for page in plan['pages']:
        if page['title'] in (names[0], 'Técnico Teste', 'Futebol'):
            page['text'], count = re.subn(r'\|wikidata\s*=\s*(?=\n|\|?}})', '|wikidata=Q42', page['text'], count=1)
            require(count == 1, 'fixture could not set explicit QID on ' + page['title'])
    plan['pages'].append({'key': 'integration:substitution-only', 'title': 'Integração só Substituição', 'kind': 'entity', 'text': '{{Substituição|sai=Teste Bravo|entra=Teste Lima|minuto=2p|ordinal=1}}', 'source_ids': [], 'warnings': []})
    return plan


class GuardProxy:
    """Actual HTTP reverse proxy in front of the loopback test wiki that counts
    API requests and can inject a deterministic creation race.

    The race creates the page through a real third-party API edit immediately
    before forwarding the publisher's real createonly edit for the same title.
    No API response is mocked.
    """
    RACE_TEXT = 'Página criada por terceiros durante a carga: não substituir.'

    def __init__(self, port, host='127.0.0.1'):
        self.upstream = port
        self.host = host
        self.requests = 0
        self.race_title = None
        self.races = 0
        self.lock = threading.Lock()
        proxy = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *_args):
                pass

            def do_GET(self):
                self.forward()

            def do_POST(self):
                self.forward()

            def forward(self):
                proxy.requests += 1
                body = self.rfile.read(int(self.headers.get('Content-Length', '0')))
                headers = {key: value for key, value in self.headers.items() if key.lower() not in ('authorization', 'connection', 'content-length', 'accept-encoding')}
                headers['Connection'] = 'close'
                headers['Accept-Encoding'] = 'identity'
                values = parse_qs(body.decode('utf-8')) if 'application/x-www-form-urlencoded' in self.headers.get('Content-Type', '') else {}
                with proxy.lock:
                    race = values.get('action') == ['edit'] and values.get('title') == [proxy.race_title]
                    if race:
                        proxy.race_title = None
                if race:
                    concurrent = {key: value[0] for key, value in values.items() if key != 'createonly'}
                    concurrent['text'] = proxy.RACE_TEXT
                    concurrent['summary'] = 'Synthetic concurrent third-party creation'
                    data = urlencode(concurrent).encode()
                    connection = http.client.HTTPConnection(proxy.host, proxy.upstream, timeout=60)
                    try:
                        connection.request('POST', self.path, data, headers)
                        response = connection.getresponse()
                        payload = json.loads(response.read())
                        require(payload.get('edit', {}).get('result') == 'Success' and payload['edit'].get('new') is not None, 'concurrent real API creation failed')
                        proxy.races += 1
                    finally:
                        connection.close()
                connection = http.client.HTTPConnection(proxy.host, proxy.upstream, timeout=120)
                try:
                    connection.request(self.command, self.path, body or None, headers)
                    response = connection.getresponse()
                    payload = response.read()
                    self.send_response(response.status)
                    for key, value in response.getheaders():
                        if key.lower() not in ('connection', 'transfer-encoding', 'content-length'):
                            self.send_header(key, value)
                    self.send_header('Content-Length', str(len(payload)))
                    self.end_headers()
                    self.wfile.write(payload)
                finally:
                    connection.close()

        self.server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.origin = f'http://127.0.0.1:{self.server.server_port}'

    def fetch(self, path):
        with urlopen(urljoin(self.origin + '/', path), timeout=120) as response:
            return response.read()

    def close(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join()


class Harness:
    def __init__(self, args):
        self.args = args
        self.docker = shlex.split(os.environ.get('DOCKER', 'docker'))
        # Override only when the Docker daemon is reachable at a different address.
        self.host = os.environ.get('WIKIBRAGA_IT_HOST', '127.0.0.1')
        require(bool(self.docker), 'DOCKER must name an executable')
        self.artifacts = (args.artifacts or Path(tempfile.mkdtemp(prefix='wikibraga-integration-artifacts-', dir='/tmp'))).resolve()
        require(not self.artifacts.is_relative_to(ROOT), 'artifacts must stay outside the repository')
        self.artifacts.mkdir(parents=True, exist_ok=True)
        self.work = Path(tempfile.mkdtemp(prefix='wikibraga-integration-', dir='/tmp'))
        self.prefix = 'wikibraga-it-' + secrets.token_hex(6)
        self.image = self.prefix + ':test'
        self.network = self.prefix + '-net'
        self.db = self.prefix + '-db'
        self.wiki = self.prefix + '-wiki'
        self.volumes = [self.prefix + '-db-data', self.prefix + '-uploads']
        self.builder = self.prefix + '-builder'
        self.secrets = []
        self.proxy = None
        self.completed = []
        self.current = 'initialization'
        self.cleanup_errors = []
        self.preexisting = set()
        self.inventory_complete = False

    def secret(self):
        value = secrets.token_hex(24)
        self.secrets.append(value)
        return value

    def redact(self, text):
        for value in self.secrets:
            text = text.replace(value, '[REDACTED]')
        return text

    @contextmanager
    def step(self, name):
        self.current = name
        print('STEP ' + name, flush=True)
        yield
        self.completed.append(name)

    def run(self, *args, input=None, sensitive=False, check=True, timeout=600):
        try:
            result = subprocess.run([*self.docker, *args], input=input, text=True, capture_output=True, timeout=timeout, cwd=self.work)
        except (OSError, subprocess.TimeoutExpired) as exc:
            raise RuntimeError('Docker invocation unavailable or timed out (' + type(exc).__name__ + ')') from None
        if check and result.returncode:
            detail = 'sensitive maintenance output withheld' if sensitive else self.redact((result.stderr + '\n' + result.stdout)[-6000:])
            raise RuntimeError(f'Docker exit {result.returncode}: {detail}')
        return result

    def maintenance(self, script, *args, sensitive=False):
        return self.run('exec', self.wiki, 'php', script, *args, sensitive=sensitive)

    def cargo_init(self, *, check=True):
        return self.run('exec', '--user', 'www-data', '--workdir', '/var/www/html',
                        self.wiki, 'sh', '/usr/local/bin/cargo-init.sh', check=check)

    def operator_eval(self, code):
        return self.run('exec', '-i', '--user', 'www-data', self.wiki,
                        'php', 'maintenance/run.php', 'eval',
                        input='eval(stream_get_contents(STDIN));\ntry {\n' + code
                        + '\n} catch (Throwable $error) { fwrite(STDERR, "Operator fixture failed\\n"); exit(1); }\n',
                        sensitive=True)

    def jobs(self):
        # No maxjobs truncation: run the disposable queue to completion.
        self.maintenance('maintenance/runJobs.php', '--nothrottle', '--maxtime', '180')
        response = self.api(action='query', meta='siteinfo', siprop='statistics')
        require(response['query']['statistics'].get('jobs', 0) == 0, 'job queue did not drain within 180 seconds')

    def api(self, **parameters):
        return self.site.simple_request(**parameters).submit()

    def cargo(self, table, fields, **parameters):
        # Preserve production's limited BotPassword grants. Cargo's separate
        # `cargo` grant includes DDL rights; public read-only queries instead
        # use the real cookie-free API through the same loopback origin.
        query = {'action': 'cargoquery', 'format': 'json', 'tables': table, 'fields': fields, 'limit': 500, **parameters}
        data = json.loads(self.proxy.fetch('/api.php?' + urlencode(query)))
        require('error' not in data, 'Cargo query failed: ' + json.dumps(data.get('error'), ensure_ascii=False))
        return [row['title'] for row in data['cargoquery']]

    def text_revision(self, title):
        data = self.api(action='query', prop='revisions', titles=title, rvprop='ids|content', rvslots='main', formatversion=2)
        revision = data['query']['pages'][0]['revisions'][0]
        return revision['slots']['main']['content'], revision['revid']

    def revision_ids(self):
        """Every revision id in the disposable wiki: proves writes or their absence."""
        data = self.api(action='query', list='allrevisions', arvprop='ids', arvlimit='max', formatversion=2)
        require('continue' not in data, 'allrevisions snapshot needs more than one batch')
        return {revision['revid'] for page in data['query']['allrevisions'] for revision in page['revisions']}

    def edit(self, title, text):
        result = self.api(action='edit', title=title, text=text, token=self.site.tokens['csrf'], assertuser=self.site.username(), summary='Synthetic integration editorial edit')
        require(result.get('edit', {}).get('result') == 'Success', 'real editorial API edit failed')

    def bootstrap(self):
        with self.step('Docker inventory and dedicated builder'):
            self.run('info', '--format', '{{.ServerVersion}}')
            self.run('buildx', 'version')
            for image in BASE_IMAGES:
                if self.run('image', 'inspect', image, check=False).returncode == 0:
                    self.preexisting.add(image)
            self.inventory_complete = True
            self.run('buildx', 'create', '--name', self.builder, '--driver', 'docker-container')
        with self.step('build MediaWiki 1.43.11 with pinned Cargo 3.9.5'):
            context = self.work / 'build'
            context.mkdir()
            shutil.copyfile(ROOT / 'tests/mediawiki.Dockerfile', context / 'Dockerfile')
            self.run('buildx', 'build', '--builder', self.builder, '--load', '--tag', self.image, str(context), timeout=1200)
        with self.step('isolated MariaDB 10.11 and loopback MediaWiki'):
            self.run('network', 'create', '--label', 'wikibraga.integration=' + self.prefix, self.network)
            for volume in self.volumes:
                self.run('volume', 'create', '--label', 'wikibraga.integration=' + self.prefix, volume)
            dbpass, adminpass = self.secret(), self.secret()
            secret_dir = self.work / 'secrets'
            secret_dir.mkdir(mode=0o700)
            private_file(secret_dir / 'db-password', dbpass)
            private_file(secret_dir / 'admin-password', adminpass)
            private_file(secret_dir / 'database.env', f'MARIADB_ROOT_PASSWORD={self.secret()}\nMARIADB_DATABASE=integration\nMARIADB_USER=wiki\nMARIADB_PASSWORD={dbpass}\n')
            self.run('run', '-d', '--name', self.db, '--network', self.network, '--network-alias', 'database', '--env-file', str(secret_dir / 'database.env'), '--mount', f'type=volume,src={self.volumes[0]},dst=/var/lib/mysql', 'mariadb:10.11')
            deadline = time.monotonic() + 150
            while self.run('exec', self.db, 'healthcheck.sh', '--connect', '--innodb_initialized', check=False).returncode:
                require(time.monotonic() < deadline, 'MariaDB did not become ready in 150 seconds')
                time.sleep(2)
            self.run('run', '-d', '--name', self.wiki, '--network', self.network, '--publish', self.host + '::80', '--mount', f'type=volume,src={self.volumes[1]},dst=/var/www/html/images', '--mount', f'type=bind,src={secret_dir},dst=/run/integration,readonly', '--mount', f'type=bind,src={ROOT / "deploy/cargo-init.sh"},dst=/usr/local/bin/cargo-init.sh,readonly', self.image)
            address = self.run('port', self.wiki, '80/tcp').stdout.strip()
            require(address.startswith(self.host + ':'), 'Docker exposed the test wiki on an unexpected address')
            port = int(address.rsplit(':', 1)[1])
            deadline = time.monotonic() + 60
            while True:
                try:
                    socket.create_connection((self.host, port), timeout=3).close()
                    break
                except OSError:
                    require(time.monotonic() < deadline, f'test wiki unreachable at {self.host}:{port}; set WIKIBRAGA_IT_HOST to the Docker host address visible from this network namespace')
                    time.sleep(1)
            self.proxy = GuardProxy(port, self.host)
        with self.step('operator CLI bootstrap, language and Cargo extension'):
            self.maintenance('maintenance/install.php', '--dbtype', 'mysql', '--dbserver', 'database', '--dbname', 'integration', '--dbuser', 'wiki', '--dbpassfile', '/run/integration/db-password', '--passfile', '/run/integration/admin-password', '--lang', 'pt', '--scriptpath', '', '--server', self.proxy.origin, 'WikiBraga Integração', 'IntegrationAdmin', sensitive=True)
            settings = """\n$wgLocaltimezone = 'Europe/Lisbon';
$wgEnableUploads = true;
$wgFileExtensions = [ 'png' ];
$wgJobRunRate = 0;
$wgEnableBotPasswords = true;
$wgPasswordAttemptThrottle = [];
$wgGroupPermissions['bot']['noratelimit'] = true;
$wgGroupPermissions['bot']['upload'] = true;
$wgGroupPermissions['bot']['reupload'] = true;
wfLoadExtension( 'ParserFunctions' );
$wgPFEnableStringFunctions = true;
wfLoadExtension( 'Cargo' );
"""
            self.run('exec', '-i', self.wiki, 'php', '-r', "file_put_contents('/var/www/html/LocalSettings.php', stream_get_contents(STDIN), FILE_APPEND);", input=settings)
            self.maintenance('maintenance/update.php', '--quick')
            account = r"""
$services = MediaWiki\MediaWikiServices::getInstance();
$user = $services->getUserFactory()->newFromName('IntegrationBot');
$status = $services->getAuthManager()->autoCreateUser(
    $user, MediaWiki\Auth\AuthManager::AUTOCREATE_SOURCE_MAINT, false
);
if (!$status->isGood()) { throw new RuntimeException('fixture account creation failed'); }
$services->getUserGroupManager()->addUserToMultipleGroups($user, ['bot']);
MediaWiki\Deferred\SiteStatsUpdate::factory(['users' => 1])->doUpdate();
"""
            self.operator_eval(account)
            output = self.run('exec', '--user', 'www-data', self.wiki,
                              'php', 'maintenance/run.php', 'createBotPassword',
                              '--appid', 'etl', '--grants', 'basic,createeditmovepage,highvolume,uploadfile',
                              'IntegrationBot', sensitive=True).stdout
            match = re.search(r"Log in using username:'IntegrationBot@etl' and password:'([^'\r\n]+)'\.", output)
            require(match is not None, 'operator could not capture the fixture BotPassword')
            bot_password = match.group(1)
            self.secrets.append(bot_password)
            from etl.config import load_env, save_values
            self.env_path = self.work / '.env'
            self.state = self.work / 'state'
            self.state.mkdir(mode=0o700)
            private_file(self.env_path, '')
            save_values(self.env_path, {
                'WIKI_URL': self.proxy.origin,
                'DATA_DIR': str(self.work / 'data'),
                'TEMPLATES_DIR': str(ROOT / 'templates'),
                'BOT_USERNAME': 'IntegrationBot',
                'BOT_NAME': 'etl',
                'BOT_PASSWORD': '',
            })
        with self.step('public setup validates a pre-created limited bot without publishing'):
            require(self.run_cli('setup', bot_password=bot_password) == 0, 'public setup failed')
            self.settings = load_env(self.env_path)
            password = self.settings['BOT_PASSWORD']
            require(password == bot_password, 'setup altered the pre-created BotPassword')
            require(stat.S_IMODE(self.env_path.stat().st_mode) == 0o600, 'synthetic .env is not private')
            require(self.run_cli('setup') == 0, 'second setup failed with existing credentials')
            require(load_env(self.env_path)['BOT_PASSWORD'] == password, 'second setup reset the BotPassword')
        with self.step('real Pywikibot BotPassword login through the loopback origin'):
            from etl.publish import load_site
            self.site = load_site(self.settings, self.state)
            require(not self.api(action='query', list='allpages', apprefix='Teste')['query']['allpages'], 'setup published fixture pages')
            require(not self.api(action='query', list='allpages', apnamespace=10)['query']['allpages'], 'setup published templates')
            require(self.api(action='cargotables')['cargotables'] == [], 'setup created Cargo tables before publication')
            require((self.state / 'pywikibot').is_dir(), 'Pywikibot cache escaped the synthetic state directory')
            require(self.site.has_right('upload'), 'BotPassword lacks upload')
            self.secrets.append(self.site.tokens['csrf'])
            require(not any(self.site.has_right(right) for right in ('recreatecargodata', 'deletecargodata', 'userrights')), 'bot unexpectedly has administrator rights')
            info = self.api(action='query', meta='siteinfo', siprop='general|extensions')
            require(info['query']['general']['generator'] == 'MediaWiki 1.43.11', 'wrong MediaWiki version')
            require(info['query']['general']['lang'] == 'pt', 'wrong wiki language')
            require(info['query']['general']['timezone'] == 'Europe/Lisbon', 'wrong wiki timezone')
            cargo = next(item for item in info['query']['extensions'] if item['name'] == 'Cargo')
            require(cargo['version'] == '3.9.5', 'wrong Cargo version')
            expanded = self.api(action='expandtemplates', text='{{#sub:ABCDE|1|2}}', prop='wikitext')
            require(expanded['expandtemplates']['wikitext'] == 'BC', 'ParserFunctions string functions are not enabled')

    def exercise(self):
        from etl.publish import publish
        with self.step('operator-created BotPassword has only limited publication grants'):
            info = self.bot_login('IntegrationBot@etl', self.settings['BOT_PASSWORD'])
            require('bot' in info['groups'] and not {'sysop', 'bureaucrat', 'interface-admin'} & set(info['groups']), 'operator-created account has wrong groups')
            require({'edit', 'createpage', 'upload'} <= set(info['rights']), 'operator-created BotPassword lacks publication rights')
            require(not {'recreatecargodata', 'deletecargodata', 'userrights', 'reupload'} & set(info['rights']), 'operator-created BotPassword is over-privileged')
        with self.step('real python -m etl preview reads isolated config, CSV and state without wiki writes'):
            from etl.config import save_values
            plan = fixture_plan(self.work / 'data')
            project = self.work / 'cli'
            project.mkdir()
            shutil.copytree(ROOT / 'etl', project / 'etl', ignore=shutil.ignore_patterns('__pycache__', '*.pyc'))
            env_path = project / '.env'
            private_file(env_path, '')
            save_values(env_path, {
                **{key: str(value) for key, value in self.settings.items() if key != 'ENV_FILE'},
                'DATA_DIR': '../data',
                'TEMPLATES_DIR': str(ROOT / 'templates'),
            })
            environment = os.environ.copy()
            environment.pop('PYTHONPATH', None)
            environment['PYTHONDONTWRITEBYTECODE'] = '1'
            environment['XDG_STATE_HOME'] = str(self.work / 'cli-state')
            cli_state = Path(environment['XDG_STATE_HOME']) / 'wiki-braga'
            revisions = self.revision_ids()
            source = self.work / 'data' / 'Jogadores-Bio.csv'
            original = source.read_bytes()
            try:
                with source.open(encoding='utf-8-sig', newline='') as stream:
                    reader = csv.DictReader(stream)
                    headers = reader.fieldnames
                    rows = list(reader)
                rows[0]['pos.'] = 'med'
                with source.open('w', encoding='utf-8-sig', newline='') as stream:
                    writer = csv.DictWriter(stream, headers)
                    writer.writeheader()
                    writer.writerows(rows)
                result = subprocess.run(
                    [sys.executable, '-m', 'etl', 'preview'], cwd=project,
                    env=environment, text=True, capture_output=True, timeout=180,
                )
                require(result.returncode == 0, 'real public preview failed: ' + self.redact((result.stderr + '\n' + result.stdout)[-6000:]))
                generated = json.loads((cli_state / 'plan.json').read_text())
                player = next(page for page in generated['pages'] if page['title'] == 'Teste Alfa')
                require('|posicao=Médio' in player['text'], 'subprocess preview did not read the modified synthetic CSV')
                changes = json.loads((cli_state / 'preview.json').read_text())
                require(sorted(item['key'] for item in changes) == sorted(page['key'] for page in generated['pages']), 'subprocess preview omitted planned pages')
                require(all(set(item) == {'key', 'title', 'kind', 'status'} for item in changes), 'preview.json is not the create-only per-page result')
                require(all(item['status'] == 'create' for item in changes), 'fresh wiki preview must only propose creation')
                require(f"Criar: {len(generated['pages'])} | Já existem: 0" in result.stdout, 'subprocess preview did not report the creation counts')
                require((cli_state / 'pywikibot').is_dir() and not (project / '.state').exists(), 'subprocess ignored its isolated XDG state')
                require(self.revision_ids() == revisions, 'public preview wrote wiki revisions')
                require(self.api(action='cargotables')['cargotables'] == [], 'preview created Cargo tables')
            finally:
                source.write_bytes(original)
        with self.step('public publish installs templates, then requires operator Cargo initialization'):
            revisions = self.revision_ids()
            self.run_cli('publish', plan, confirmation='n')
            before = self.proxy.requests
            dry = publish(plan, self.site, dry_run=True)
            used = self.proxy.requests - before
            require(sorted(item['key'] for item in dry) == sorted(page['key'] for page in plan['pages']), 'dry-run omitted planned pages')
            require(all(item['status'] == 'create' for item in dry), 'declined public publish wrote fixture pages')
            require(used <= 10, f'dry-run read {len(plan["pages"])} missing pages with {used} requests instead of 50-page batches')
            require(self.revision_ids() == revisions, 'declined public publish or dry-run wrote wiki revisions')
            require(self.api(action='cargotables')['cargotables'] == [], 'declined public publish created Cargo tables')
            require(self.run_cli('publish', plan, confirmation='s') != 0, 'public publish accepted missing Cargo tables')
            require(self.api(action='cargotables')['cargotables'] == [], 'ETL created Cargo tables')
            templates = [page for page in plan['pages'] if page['kind'] == 'template']
            require(len(self.revision_ids() - revisions) == len(templates), 'missing-table publication wrote revisions beyond one creation per template')
            for page in plan['pages']:
                if page['kind'] == 'template':
                    require(self.text_revision(page['title'])[0] == page['text'].rstrip(' \t\r\n'), 'first publication did not install a template')
                else:
                    result = self.api(action='query', titles=page['title'], formatversion=2)
                    require(result['query']['pages'][0].get('missing') is True, 'missing-table publication wrote a data page')
            # Only the disposable operator touches SQL: a partial main table
            # must not be silently dropped by Cargo's create-missing mode.
            self.operator_eval(r"""
$db = CargoUtils::getDB();
if ($db->tableExists('Jogadores', __METHOD__)) { throw new RuntimeException('fixture table already exists'); }
$db->query('CREATE TABLE ' . $db->tableName('Jogadores') . ' (fixture_value INTEGER NOT NULL)', __METHOD__);
$db->insert('Jogadores', ['fixture_value' => 731], __METHOD__);
if (CargoUtils::tableFullyExists('Jogadores')) { throw new RuntimeException('fixture table is not partial'); }
""")
            try:
                require(self.cargo_init(check=False).returncode != 0, 'operator init accepted a partial Cargo table')
                self.operator_eval(r"""
$db = CargoUtils::getDB();
if (!$db->tableExists('Jogadores', __METHOD__)) { throw new RuntimeException('partial table was dropped'); }
if ((int)$db->selectField('Jogadores', 'fixture_value', [], __METHOD__) !== 731) {
    throw new RuntimeException('partial table contents were changed');
}
""")
            finally:
                self.operator_eval(r"""
$db = CargoUtils::getDB();
$db->query('DROP TABLE IF EXISTS ' . $db->tableName('Jogadores'), __METHOD__);
""")
            self.cargo_init()
            revisions = self.revision_ids()
            require(self.run_cli('publish', plan, confirmation='s') == 0, 'public publish failed')
            require(len(self.revision_ids() - revisions) == len(plan['pages']) - len(templates), 'second publish did not create exactly one revision per data page')
            for page in plan['pages']:
                require(self.text_revision(page['title'])[0] == page['text'].rstrip(' \t\r\n'), 'public publish did not create ' + page['title'] + ' with its planned text')
            require(self.run_cli('preview', plan) == 0, 'public preview failed after publication')
            confirmed = json.loads((self.state / 'preview.json').read_text())
            require(sorted(item['key'] for item in confirmed) == sorted(page['key'] for page in plan['pages']), 'public preview omitted planned pages after publication')
            require(all(item['status'] == 'exists' for item in confirmed), 'public publish did not create every fixture page')
            before = self.proxy.requests
            existing = publish(plan, self.site, dry_run=True)
            used = self.proxy.requests - before
            require(all(item['status'] == 'exists' for item in existing), 'dry-run proposed creating an existing page')
            require(used <= 20, f'dry-run read {len(plan["pages"])} existing pages with {used} requests instead of 50-page batches')
            require(len(self.api(action='cargotables')['cargotables']) == 12, 'operator initialization did not create the 12 declared tables')
            self.jobs()
        with self.step('wiki-owned player template survives public preview and publication'):
            template_title = 'Predefinição:Infobox Jogador'
            installed_template, installed_revision = self.text_revision(template_title)
            require('{{#cargo_declare:' in installed_template and '{{#cargo_store:' in installed_template, 'installed player template lacks its Cargo declaration or store')
            player_fields = '_pageName=page,nome,fonte_id,wikidata,data_nascimento=birth,data_nascimento__precision=precision,data_nascimento_texto=birthtext,posicao,jogos,golos'
            player_rows = self.cargo('Jogadores', player_fields, order_by='_pageName')
            require(len(player_rows) == 12, 'player template did not store every fixture player')
            template_note_text = 'Apresentação editada na wiki.'
            template_note = '<div class="integration-wiki-template">' + template_note_text + '</div>\n'
            manual_template, count = re.subn(r'<includeonly>', lambda _match: '<includeonly>' + template_note, installed_template, count=1)
            require(count == 1 and manual_template.replace(template_note, '', 1) == installed_template, 'presentation edit changed the Cargo declaration or store')
            self.edit(template_title, manual_template)
            manual_template_revision = self.text_revision(template_title)
            require(manual_template_revision[0] == manual_template and manual_template_revision[1] != installed_revision, 'manual template edit was not saved')
            self.jobs()
            require(self.cargo('Jogadores', player_fields, order_by='_pageName') == player_rows, 'manual presentation edit damaged player Cargo stores')
            require(self.run_cli('preview', plan) == 0, 'public preview failed with a wiki-owned template')
            require(all(item['status'] == 'exists' for item in json.loads((self.state / 'preview.json').read_text())), 'manual template edit changed the publication plan')
            require(self.text_revision(template_title) == manual_template_revision, 'public preview changed the manual template content or revision')
            require(self.run_cli('publish', plan) == 0, 'public publish failed with a wiki-owned template')
            require(self.text_revision(template_title) == manual_template_revision, 'public publish changed the manual template content or revision')
            self.jobs()
            require(self.cargo('Jogadores', player_fields, order_by='_pageName') == player_rows, 'repeat publication damaged player Cargo stores')
            player_html = self.api(action='parse', page='Teste Alfa', prop='text')['parse']['text']['*']
            require('integration-wiki-template' in player_html and template_note_text in player_html, 'manual includeonly presentation did not render on a player page')
        with self.step('real operator cargo-init preserves existing Cargo rows twice'):
            baseline = self.participation_snapshot()
            player_baseline = self.cargo('Jogadores', player_fields, order_by='_pageName')
            for _ in range(2):
                self.cargo_init()
                require(len(self.api(action='cargotables')['cargotables']) == 12, 'idempotent init changed the declared table set')
                require(self.participation_snapshot() == baseline, 'idempotent init rebuilt or lost existing Cargo rows')
                require(self.cargo('Jogadores', player_fields, order_by='_pageName') == player_baseline, 'idempotent init changed existing player rows')
                require(self.text_revision(template_title) == manual_template_revision, 'operator init rewrote the wiki-owned template')
            self.game = plan['identities']['game:9001']
        with self.step('Cargo QIDs, faithful partial dates, repeated goals and minutes'):
            players = self.cargo('Jogadores', '_pageName=page,wikidata,data_nascimento=birth,data_nascimento__precision=precision,data_nascimento_texto=birthtext')
            alfa = next(row for row in players if row['page'] == 'Teste Alfa')
            require(alfa['wikidata'] == 'Q42', 'player QID was not stored')
            require(alfa['birth'].startswith('1980-05') and str(alfa['precision']) == '2', 'partial date lost month precision')
            bravo = next(row for row in players if row['page'] == 'Teste Bravo')
            require(not bravo['birth'] and '1906' in bravo['birthtext'], 'qualified date became an invented typed date')
            for table in ('Treinadores', 'Modalidades'):
                require(self.cargo(table, 'wikidata', where="wikidata='Q42'"), table + ' QID was not stored')
            goals = self.cargo('Golos', 'jogador,minuto,ordinal', order_by='ordinal')
            require(len(goals) == 4, 'Cargo collapsed repeated legitimate goal occurrences')
            require([row['minuto'] for row in goals] == ['23', '23', '90+2', '2p'], 'event minutes or ordinal order changed')
        with self.step('Cargo seasonal totals exclude UEFA components and career totals'):
            rows = self.cargo('EstatisticasJogador', '_pageName=page,SUM(golos)=goals', where="epoca='2025-26' AND competicao='Total'", group_by='_pageName')
            require(len(rows) == 1 and float(rows[0]['goals']) == 4, 'season total double counted UEFA or career statistics')
            full = self.cargo('EstatisticasJogador', 'epoca,competicao,golos', where="_pageName='Teste Alfa'")
            require(any(row['competicao'] == 'UEFA' and row['epoca'] == '2025-26' and int(row['golos']) == 2 for row in full), 'UEFA component missing: the Total assertion would be vacuous')
        with self.step('independent Participacoes and Substituicoes rebuilds'):
            baseline = self.participation_snapshot()
            require(len(baseline['participations']) == 13, 'expected 11 starters, 1 substitute and 1 substitution-only appearance')
            require(len(baseline['substitutions']) == 2, 'expected two real substitution rows')
            require(sum(row['titular'] == 'Sim' for row in baseline['participations']) == 11, 'starter count is wrong')
            require(any(row['page'] == 'Integração só Substituição' and row['jogador'] == 'Teste Lima' for row in baseline['participations']), 'helper failed on page containing only Substituição')
            for table in ('Participacoes', 'Substituicoes'):
                self.maintenance('extensions/Cargo/maintenance/cargoRecreateData.php', '--table', table, '--quiet')
                self.jobs()
                rebuilt = self.participation_snapshot()
                require(rebuilt == baseline, table + ' rebuild changed either table: ' + json.dumps({'before': baseline, 'after': rebuilt}, ensure_ascii=False))
        with self.step('real disposable PNG upload with limited bot rights'):
            import pywikibot
            png = self.work / 'integration.png'
            def chunk(kind, payload):
                return struct.pack('!I', len(payload)) + kind + payload + struct.pack('!I', zlib.crc32(kind + payload))
            png.write_bytes(b'\x89PNG\r\n\x1a\n'
                            + chunk(b'IHDR', struct.pack('!IIBBBBB', 1, 1, 8, 6, 0, 0, 0))
                            + chunk(b'IDAT', zlib.compress(b'\x00\xff\x00\x00\xff'))
                            + chunk(b'IEND', b''))
            filepage = pywikibot.FilePage(self.site, 'File:Integration disposable.png')
            filepage.text = 'Disposable locally generated integration pixel, released into the public domain by this test.'
            require(self.site.upload(filepage, source_filename=str(png), comment='Disposable local integration fixture', ignore_warnings=True), 'real bot PNG upload failed')
            image = self.api(action='query', titles='File:Integration disposable.png', prop='imageinfo', iiprop='size|mime', formatversion=2)['query']['pages'][0]['imageinfo'][0]
            require(image['mime'] == 'image/png' and image['width'] == 1, 'uploaded image metadata was not confirmed')
        with self.step('create-only reruns never edit existing pages, human edits included'):
            old, _ = self.text_revision('Teste Alfa')
            editorial = 'Texto humano anterior.\n' + old + '\nTexto humano posterior.'
            self.edit('Teste Alfa', editorial)
            human_revision = self.text_revision('Teste Alfa')
            require(human_revision[0] == editorial, 'real human edit was not saved')
            revisions = self.revision_ids()
            results = publish(plan, self.site, dry_run=False)
            require(sorted(row['key'] for row in results) == sorted(page['key'] for page in plan['pages']), 'second execution omitted planned pages')
            require(all(row['status'] == 'exists' for row in results), 'second execution created or edited an existing page')
            require(self.run_cli('publish', plan) == 0, 'repeated public publish failed')
            # A plan whose data differs from the wiki must still never edit an
            # existing page: the ETL is only the initial load.
            changed = json.loads(json.dumps(plan))
            target = next(page for page in changed['pages'] if page['title'] == 'Teste Alfa')
            target['text'], count = re.subn(r'(?m)^\|posicao=Avançado$', '|posicao=Médio', target['text'])
            require(count == 1, 'fixture player position was not changed in the plan')
            require(next(row for row in publish(changed, self.site, dry_run=True) if row['title'] == 'Teste Alfa')['status'] == 'exists', 'dry-run proposed editing an existing page')
            require(self.run_cli('preview', changed) == 0, 'public preview failed with a changed plan for existing pages')
            require(all(row['status'] == 'exists' for row in json.loads((self.state / 'preview.json').read_text())), 'public preview proposed writing an existing page')
            require(self.run_cli('publish', changed) == 0, 'public publish failed with a changed plan for existing pages')
            require(self.revision_ids() == revisions, 'repeated publication created or edited revisions')
            require(self.text_revision('Teste Alfa') == human_revision, 'publisher changed the human-edited page')
            require(self.text_revision(template_title) == manual_template_revision, 'repeated publication changed the wiki-owned template')
            self.jobs()
            require(self.cargo('Jogadores', player_fields, order_by='_pageName') == player_rows, 'repeated publication changed player Cargo rows')
        with self.step('rendered representative HTML without parser/Cargo errors'):
            titles = ['Teste Alfa', 'Teste Bravo', 'Técnico Teste', self.game, 'Integração só Substituição', 'Época 2025-26', 'Futebol']
            self.export_rendered(titles)
            player_html = self.api(action='parse', page='Teste Alfa', prop='text')['parse']['text']['*']
            require('integration-wiki-template' in player_html and template_note_text in player_html, 'player page lost the manual template presentation')
            require('Texto humano anterior.' in player_html and 'Texto humano posterior.' in player_html, 'player page lost the human text')
            football = self.api(action='parse', page='Futebol', prop='text')['parse']['text']['*']
            require('title="Época 2025-26"' in football, 'modality page retained an empty season query after publication')
            invalid = self.api(action='parse', title='Modalidade inválida', text='{{Infobox Modalidade|nome=Teste|estado=Inválido|listas=Não}}', contentmodel='wikitext', prop='categories')['parse']['categories']
            require(any(item['*'] == 'Modalidades_com_dados_inválidos' for item in invalid), 'explicit invalid modality state was accepted')
            season_html = self.api(action='parse', page='Época 2025-26', prop='text', disableeditsection=True)['parse']['text']['*']
            # Check the actual goal cells, not heading text also present in the TOC.
            goals = re.findall(r'<td\b[^>]*class="field_Golos"[^>]*>\s*(\d+)\s*</td>', season_html)
            require(goals == ['4', '4'], 'rendered declared/event totals changed or double counted: ' + repr(goals))
        with self.step('concurrent third-party creation is never overwritten by the ETL'):
            race_title = 'Integração Corrida'
            raced = json.loads(json.dumps(plan))
            raced['pages'].append({'key': 'integration:race', 'title': race_title, 'kind': 'entity', 'text': 'Texto do ETL que nunca pode substituir uma página existente.', 'source_ids': [], 'warnings': []})
            statuses = {row['title']: row['status'] for row in publish(raced, self.site, dry_run=True)}
            require(statuses.pop(race_title) == 'create' and set(statuses.values()) == {'exists'}, 'dry-run did not propose only the new page')
            revisions = self.revision_ids()
            self.proxy.race_title = race_title
            try:
                results = publish(raced, self.site, dry_run=False)
            finally:
                self.proxy.race_title = None
            require(self.proxy.races == 1, 'concurrent real API creation was not injected')
            require(all(row['status'] == 'exists' for row in results), 'ETL reported creating a page a third party created first')
            text, _ = self.text_revision(race_title)
            require(text == GuardProxy.RACE_TEXT, 'ETL overwrote the concurrent third-party creation')
            history = self.api(action='query', prop='revisions', titles=race_title, rvprop='ids', rvlimit='max', formatversion=2)['query']['pages'][0]['revisions']
            require(len(history) == 1 and self.revision_ids() - revisions == {history[0]['revid']}, 'ETL wrote a revision during the creation race')
        if self.args.pause_for_visual:
            with self.step('optional live visual inspection of exported HTML'):
                self.pause_for_visual()

    def run_cli(self, command, plan=None, *, confirmation='s', bot_password=None):
        from etl import __main__ as cli
        from etl.config import load_env

        def synthetic_plan(data_dir, templates_dir):
            require(plan is not None, 'setup unexpectedly requested a publication plan')
            require(data_dir == self.work / 'data', 'CLI attempted to read production data')
            require(templates_dir == ROOT / 'templates', 'CLI used unexpected templates')
            return plan

        def answer(_prompt):
            require(command == 'publish', 'unexpected interactive configuration prompt')
            return confirmation

        def answer_secret(_prompt):
            require(command == 'setup' and bot_password is not None, 'unexpected credential prompt')
            return bot_password

        with patch.object(cli, 'load_env', side_effect=lambda: load_env(self.env_path)), \
                patch.object(cli, 'state_directory', return_value=self.state), \
                patch.object(cli, 'build_plan', side_effect=synthetic_plan), \
                patch('builtins.input', side_effect=answer), \
                patch.object(cli.getpass, 'getpass', side_effect=answer_secret):
            return cli.main([command])

    def bot_login(self, name, password):
        opener = build_opener(HTTPCookieProcessor(http.cookiejar.CookieJar()))

        def call(data=None, **parameters):
            request = Request(self.proxy.origin + '/api.php?' + urlencode({'format': 'json', **parameters}),
                              data=urlencode(data).encode() if data else None)
            with opener.open(request, timeout=60) as response:
                return json.loads(response.read())
        token = call(action='query', meta='tokens', type='login')['query']['tokens']['logintoken']
        result = call({'lgname': name, 'lgpassword': password, 'lgtoken': token}, action='login')
        require(result.get('login', {}).get('result') == 'Success', 'captured BotPassword did not log in through the real API')
        return call(action='query', meta='userinfo', uiprop='rights|groups')['query']['userinfo']

    def participation_snapshot(self):
        return {
            'participations': self.cargo('Participacoes', '_pageName=page,jogador,titular,capitao', order_by='_pageName,jogador,titular'),
            'substitutions': self.cargo('Substituicoes', '_pageName=page,sai,entra,minuto,ordinal', order_by='_pageName,ordinal'),
        }

    def export_rendered(self, titles):
        links = []
        assets = {}

        def embed_asset(reference, base):
            reference = unescape(reference.strip())
            if reference.startswith(('data:', '#')):
                return reference
            absolute = urljoin(base, reference)
            require(urlsplit(absolute).netloc == urlsplit(self.proxy.origin).netloc, 'rendered asset changed origin')
            if absolute not in assets:
                mime = mimetypes.guess_type(urlsplit(absolute).path)[0] or 'application/octet-stream'
                assets[absolute] = 'data:' + mime + ';base64,' + base64.b64encode(self.proxy.fetch(absolute)).decode()
            return assets[absolute]

        for index, title in enumerate(titles):
            parsed = self.api(action='parse', page=title, prop='text|categories', disableeditsection=True)['parse']
            body = parsed['text']['*']
            require(not re.search(r'class=[\"\'][^\"\']*\b(?:error|mw-ext-cite-error|scribunto-error)\b', body), 'rendered parser/Cargo error on ' + title)
            require(not any('erros' in item['*'].lower() or 'inválid' in item['*'].lower() for item in parsed.get('categories', [])), 'rendered invalid-data category on ' + title)
            full = self.proxy.fetch('/index.php?title=' + quote(title)).decode('utf-8')
            collector = StyleLinks()
            collector.feed(full)
            styles = []
            for href in collector.styles:
                require(urlsplit(urljoin(self.proxy.origin, href)).netloc == urlsplit(self.proxy.origin).netloc, 'rendered stylesheet changed origin')
                css = self.proxy.fetch(href).decode('utf-8')
                css = re.sub(r'url\(\s*([\"\']?)(.*?)\1\s*\)', lambda match: 'url("' + embed_asset(match[2], urljoin(self.proxy.origin, href)) + '")', css)
                styles.append(css)
            # Retain actual MediaWiki HTML and fetched styles, without scripts
            # or authentication-bearing live endpoints after Docker cleanup.
            full = re.sub(r'<script\b[^>]*>.*?</script\s*>', '', full, flags=re.S | re.I)
            full = re.sub(r'<link\b[^>]*>', '', full, flags=re.I)
            full = full.replace('</head>', '<style>' + '\n'.join(styles) + '</style></head>')
            full = re.sub(r'(<img\b[^>]*\bsrc=)([\"\'])(.*?)\2', lambda match: match[1] + match[2] + embed_asset(match[3], self.proxy.origin + '/') + match[2], full, flags=re.I)
            full = re.sub(r'\s+srcset=([\"\']).*?\1', '', full, flags=re.I)
            filename = f'{index:02d}.html'
            (self.artifacts / filename).write_text(full, encoding='utf-8')
            links.append(f'<li><a href="{filename}">{escape(title)}</a></li>')
        (self.artifacts / 'index.html').write_text('<!doctype html><html lang="pt"><meta charset="utf-8"><title>WikiBraga integração</title><h1>MediaWiki/Cargo — páginas reais renderizadas</h1><ul>' + ''.join(links) + '</ul></html>', encoding='utf-8')

    def pause_for_visual(self):
        class QuietFiles(SimpleHTTPRequestHandler):
            def log_message(self, *_args):
                pass
        server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietFiles, directory=str(self.artifacts)))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        release = self.artifacts / 'visual.release'
        data = {'url': f'http://127.0.0.1:{server.server_port}/', 'release': str(release), 'expires_seconds': self.args.pause_for_visual}
        (self.artifacts / 'visual.json').write_text(json.dumps(data), encoding='utf-8')
        print('VISUAL ' + json.dumps(data), flush=True)
        deadline = time.monotonic() + self.args.pause_for_visual
        try:
            while time.monotonic() < deadline and not release.exists():
                if sys.stdin.isatty():
                    import select
                    if select.select([sys.stdin], [], [], 0)[0]:
                        sys.stdin.readline()
                        break
                time.sleep(0.25)
        finally:
            server.shutdown()
            server.server_close()
            thread.join()

    def cleanup(self):
        if self.proxy:
            try:
                self.proxy.close()
            except Exception as exc:
                self.cleanup_errors.append('proxy cleanup: ' + type(exc).__name__)
        commands = [
            ('rm', '--force', '--volumes', self.wiki),
            ('rm', '--force', '--volumes', self.db),
            ('volume', 'rm', *self.volumes),
            ('network', 'rm', self.network),
            ('buildx', 'rm', '--force', self.builder),
            ('image', 'rm', self.image),
        ]
        for command in commands:
            try:
                result = self.run(*command, check=False, timeout=120)
                # Resources may not exist if bootstrap failed partway through.
                if result.returncode and not re.search(r'no such|not found|does not exist', result.stderr, re.I):
                    self.cleanup_errors.append(self.redact(result.stderr[-1500:]))
            except RuntimeError as exc:
                self.cleanup_errors.append(str(exc))
        if self.inventory_complete:
            for image in BASE_IMAGES:
                if image in self.preexisting:
                    continue
                try:
                    users = self.run('ps', '--all', '--quiet', '--filter', 'ancestor=' + image, check=False)
                    if users.returncode == 0 and not users.stdout.strip():
                        # No force: another process using it wins the race.
                        self.run('image', 'rm', image, check=False, timeout=120)
                except RuntimeError as exc:
                    self.cleanup_errors.append(str(exc))
        try:
            shutil.rmtree(self.work)
        except OSError as exc:
            self.cleanup_errors.append('temporary directory cleanup: ' + type(exc).__name__)


class StyleLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.styles = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == 'link' and values.get('rel') == 'stylesheet' and values.get('href'):
            self.styles.append(values['href'])


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--artifacts', type=Path, help='retain only report and rendered HTML here (outside repository/workdir)')
    parser.add_argument('--pause-for-visual', type=int, nargs='?', const=600, default=0, metavar='SECONDS', help='serve exported HTML on loopback before cleanup; default when present: 600 seconds')
    args = parser.parse_args()
    if args.pause_for_visual < 0:
        parser.error('--pause-for-visual must be nonnegative')
    try:
        harness = Harness(args)
    except Exception as exc:
        print('FAIL initialization: ' + type(exc).__name__ + ': ' + str(exc), file=sys.stderr)
        return 1
    previous_logging = logging.root.manager.disable
    logging.disable(logging.CRITICAL)
    failure = None
    interrupted = False
    previous_term = signal.signal(signal.SIGTERM, lambda *_: (_ for _ in ()).throw(KeyboardInterrupt()))
    try:
        harness.bootstrap()
        harness.exercise()
    except KeyboardInterrupt:
        interrupted = True
        failure = 'interrupted'
    except Exception as exc:
        failure = harness.redact(type(exc).__name__ + ': ' + str(exc))
    finally:
        # Finish own cleanup even after a second interrupt; never prune global
        # Docker state. Restore the embedding process's handlers afterwards.
        previous_int = signal.signal(signal.SIGINT, signal.SIG_IGN)
        signal.signal(signal.SIGTERM, signal.SIG_IGN)
        try:
            harness.cleanup()
        finally:
            signal.signal(signal.SIGINT, previous_int)
            signal.signal(signal.SIGTERM, previous_term)
        report = {'ok': failure is None and not harness.cleanup_errors, 'failed_step': harness.current if failure else None, 'error': failure, 'completed_steps': harness.completed, 'cleanup_errors': harness.cleanup_errors, 'mediawiki': '1.43.11', 'cargo': '3.9.5', 'cargo_commit': 'eec076da90b93ff85a008a36006df1960b8740d0', 'artifacts': str(harness.artifacts)}
        (harness.artifacts / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    logging.disable(previous_logging)
    print(('PASS' if report['ok'] else 'FAIL') + ' ' + json.dumps(report, ensure_ascii=False), flush=True)
    return 130 if interrupted else (0 if report['ok'] else 1)


if __name__ == '__main__':
    raise SystemExit(main())
