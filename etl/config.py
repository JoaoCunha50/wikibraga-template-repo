"""Configuração local em .env; estado privado escolhido automaticamente."""

import os
from pathlib import Path
import tempfile

from dotenv import dotenv_values, set_key


ROOT = Path(__file__).resolve().parent.parent


def load_env(path=ROOT / '.env'):
    path = Path(path).absolute()
    if not path.is_file():
        raise FileNotFoundError('Falta .env. Executa python -m etl setup.')
    if path.is_symlink() or path.stat().st_mode & 0o077:
        raise ValueError('O .env deve ser um ficheiro privado: chmod 600 .env')
    values = dotenv_values(path, interpolate=False)
    settings = {
        'WIKI_URL': 'http://127.0.0.1:8080',
        'DATA_DIR': 'data',
        'TEMPLATES_DIR': 'templates',
        'PHOTOS_DIR': 'fotos',
        'PHOTOS_SOURCE': '',
        'BOT_USERNAME': 'WikiBragaBot',
        'BOT_NAME': 'etl',
        'BOT_PASSWORD': '',
    }
    for name in settings:
        if name in values:
            settings[name] = values[name] or ''
    for name in ('DATA_DIR', 'TEMPLATES_DIR', 'PHOTOS_DIR'):
        value = Path(settings[name]).expanduser()
        settings[name] = value if value.is_absolute() else ROOT / value
    settings['WIKI_URL'] = settings['WIKI_URL'].rstrip('/')
    settings['ENV_FILE'] = path
    return settings


def save_values(path, values):
    """Atualiza só os campos indicados, sem exportar ou imprimir credenciais."""
    path = Path(path)
    if path.is_symlink() or not path.is_file():
        raise ValueError('O .env deve ser um ficheiro local regular.')
    path.chmod(0o600)
    for name, value in values.items():
        set_key(str(path), name, value, quote_mode='always')
    path.chmod(0o600)


def _private_directory(path):
    if path.is_symlink():
        raise ValueError('O diretório de estado não pode ser uma ligação simbólica.')
    path.mkdir(mode=0o700, parents=True, exist_ok=True)
    path.chmod(0o700)
    with tempfile.TemporaryFile(dir=path):
        pass
    return path


def state_directory(root=ROOT):
    """$XDG_STATE_HOME ou ~/.local/state; .state/ no repositório se não der."""
    fallback = Path(root) / '.state'
    if fallback.is_dir():
        return _private_directory(fallback)
    xdg = Path(os.environ.get('XDG_STATE_HOME') or Path.home() / '.local/state')
    if not xdg.is_absolute():
        xdg = Path.home() / '.local/state'
    try:
        return _private_directory(xdg / 'wiki-braga')
    except OSError:
        return _private_directory(fallback)
