"""Configuração privada e escolha de estado sem perder checkpoints."""
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from etl import config


class ConfigTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory(prefix='wiki-braga-config-')
        self.addCleanup(self.directory.cleanup)
        self.base = Path(self.directory.name)
        self.root = self.base / 'repo'
        self.root.mkdir()
        self.home = self.base / 'home'
        self.home.mkdir()
        environment = patch.dict(os.environ, {'HOME': str(self.home)}, clear=True)
        environment.start()
        self.addCleanup(environment.stop)

    def env_file(self, text):
        path = self.root / '.env'
        path.write_text(text, encoding='utf-8')
        path.chmod(0o600)
        return path

    def test_secret_update_preserves_dollar_hash_quotes_and_other_settings(self):
        path = self.env_file('WIKI_URL=https://wiki.example.org\nBOT_USERNAME=existing\n')
        secret = "a$HOME#b'c\"d\\e"
        config.save_values(path, {'BOT_PASSWORD': secret})
        settings = config.load_env(path)
        self.assertEqual(settings['BOT_PASSWORD'], secret)
        self.assertEqual(settings['BOT_USERNAME'], 'existing')
        self.assertEqual(settings['WIKI_URL'], 'https://wiki.example.org')
        self.assertEqual(path.stat().st_mode & 0o777, 0o600)
        self.assertNotIn('BOT_PASSWORD', os.environ)

    def test_paths_are_relative_to_project_and_expand_local_home(self):
        path = self.env_file('DATA_DIR=inputs\nTEMPLATES_DIR=~/layout\n')
        with patch.object(config, 'ROOT', self.root):
            settings = config.load_env(path)
        self.assertEqual(settings['DATA_DIR'], self.root / 'inputs')
        self.assertEqual(settings['TEMPLATES_DIR'], self.home / 'layout')

    def test_world_readable_credentials_are_rejected(self):
        path = self.env_file('BOT_PASSWORD=private\n')
        path.chmod(0o644)
        with self.assertRaises(ValueError):
            config.load_env(path)

    def test_uses_absolute_xdg_state_without_creating_repository_state(self):
        xdg = self.base / 'xdg'
        with patch.dict(os.environ, {'XDG_STATE_HOME': str(xdg)}):
            chosen = config.state_directory(self.root)
        self.assertEqual(chosen, xdg / 'wiki-braga')
        self.assertEqual(chosen.stat().st_mode & 0o777, 0o700)
        self.assertFalse((self.root / '.state').exists())

    def test_relative_xdg_is_ignored_in_favour_of_user_state(self):
        with patch.dict(os.environ, {'XDG_STATE_HOME': 'relative'}):
            chosen = config.state_directory(self.root)
        self.assertEqual(chosen, self.home / '.local/state/wiki-braga')

    def test_unwritable_xdg_falls_back_to_repository_state_and_keeps_it(self):
        xdg = self.base / 'blocked'
        xdg.write_text('not a directory')
        with patch.dict(os.environ, {'XDG_STATE_HOME': str(xdg)}):
            chosen = config.state_directory(self.root)
            self.assertEqual(chosen, self.root / '.state')
            xdg.unlink()
            self.assertEqual(config.state_directory(self.root), chosen)


if __name__ == '__main__':
    unittest.main()
