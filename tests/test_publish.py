"""Behavior of the create-only publisher at its API boundary."""
from pathlib import Path
import tempfile
import unittest

from etl.publish import PublishError, load_site, publish


class ApiError(Exception):
    def __init__(self, code):
        super().__init__('secret must not escape')
        self.code = code


class FakePage:
    def __init__(self, site, title):
        self.site = site
        self.title = title

    def exists(self):
        return self.title in self.site.pages


class FakeRequest:
    def __init__(self, site, parameters):
        self.site = site
        self.parameters = parameters

    def submit(self):
        p = self.parameters
        if p['action'] == 'purge':
            titles = p['titles'].split('|')
            self.site.purges.append(titles)
            return {'purge': [{'title': title, 'purged': ''} for title in titles]}
        if self.site.before_edit:
            callback, self.site.before_edit = self.site.before_edit, None
            callback()
        if self.site.fail_code:
            raise ApiError(self.site.fail_code)
        if not p.get('createonly'):
            raise AssertionError('the publisher must only create pages')
        if p['title'] in self.site.pages:
            raise ApiError('articleexists')
        self.site.pages[p['title']] = p['text']
        self.site.writes.append(p['title'])
        if self.site.lose_response:
            self.site.lose_response = False
            raise TimeoutError('secret must not escape')
        return {'edit': {'result': 'Success', 'newrevid': len(self.site.writes)}}


class FakeSite:
    def __init__(self):
        self.pages = {}
        self.writes = []
        self.purges = []
        self.before_edit = None
        self.fail_code = None
        self.lose_response = False
        self.tokens = {'csrf': 'private-token'}

    def page(self, title):
        return FakePage(self, title)

    def simple_request(self, **parameters):
        return FakeRequest(self, parameters)

    def has_right(self, right):
        return right == 'bot'

    def username(self):
        return 'TestBot'


def plan(*pages):
    pages = pages or (('Pessoa', 'entity'),)
    return {
        'version': 1,
        'pages': [{'key': f'k:{title}', 'title': title, 'kind': kind, 'text': f'texto de {title}'}
                  for title, kind in pages],
        'issues': [],
    }


class PublisherTests(unittest.TestCase):
    def setUp(self):
        self.site = FakeSite()

    def statuses(self, results):
        return {result['title']: result['status'] for result in results}

    def test_dry_run_reports_missing_and_existing_without_writing(self):
        self.site.pages['Existe'] = 'humano'
        results = publish(plan(('Existe', 'entity'), ('Nova', 'entity')), self.site)
        self.assertEqual(self.statuses(results), {'Existe': 'exists', 'Nova': 'create'})
        self.assertEqual(self.site.writes, [])
        self.assertEqual(self.site.purges, [])

    def test_existing_pages_are_never_edited_even_when_different(self):
        self.site.pages['Existe'] = 'texto editado à mão'
        results = publish(plan(('Existe', 'entity'), ('Nova', 'entity')), self.site, dry_run=False)
        self.assertEqual(self.statuses(results), {'Existe': 'exists', 'Nova': 'created'})
        self.assertEqual(self.site.pages['Existe'], 'texto editado à mão')
        self.assertEqual(self.site.writes, ['Nova'])

    def test_page_created_concurrently_is_left_as_the_human_wrote_it(self):
        def human_creates():
            self.site.pages['Pessoa'] = 'criada por uma pessoa'
        self.site.before_edit = human_creates
        results = publish(plan(), self.site, dry_run=False)
        self.assertEqual(self.statuses(results), {'Pessoa': 'exists'})
        self.assertEqual(self.site.pages['Pessoa'], 'criada por uma pessoa')

    def test_rejected_creation_names_the_page_and_code_without_secrets(self):
        self.site.fail_code = 'protectedtitle'
        with self.assertRaises(PublishError) as caught:
            publish(plan(), self.site, dry_run=False)
        message = str(caught.exception)
        self.assertIn('Pessoa', message)
        self.assertIn('protectedtitle', message)
        self.assertNotIn('secret', message)

    def test_rerun_after_lost_response_skips_the_page_already_created(self):
        p = plan(('A', 'entity'), ('B', 'entity'))
        self.site.lose_response = True
        with self.assertRaises(PublishError) as caught:
            publish(p, self.site, dry_run=False)
        self.assertNotIn('secret', str(caught.exception))
        self.assertEqual(self.site.writes, ['A'])
        results = publish(p, self.site, dry_run=False)
        self.assertEqual(self.statuses(results), {'A': 'exists', 'B': 'created'})
        self.assertEqual(self.site.writes, ['A', 'B'])

    def test_real_run_purges_existing_data_pages_in_batches_but_not_templates(self):
        pages = [(f'Jogador {n}', 'entity') for n in range(60)] + [('Predefinição:Infobox', 'template')]
        publish(plan(*pages), self.site, dry_run=False)
        self.assertEqual([len(batch) for batch in self.site.purges], [50, 10])
        purged = {title for batch in self.site.purges for title in batch}
        self.assertNotIn('Predefinição:Infobox', purged)
        self.assertEqual(len(purged), 60)

    def test_kinds_select_only_that_phase(self):
        results = publish(plan(('Predefinição:Infobox', 'template'), ('Pessoa', 'entity')),
                          self.site, dry_run=False, kinds=['template'])
        self.assertEqual(self.statuses(results), {'Predefinição:Infobox': 'created'})
        self.assertNotIn('Pessoa', self.site.pages)

    def test_fatal_plan_issues_and_duplicate_titles_block_before_any_request(self):
        p = plan()
        p['issues'] = [{'severity': 'error', 'source': 'source.csv', 'line': 3, 'message': 'Identidade ambígua'}]
        with self.assertRaisesRegex(PublishError, 'source.csv'):
            publish(p, self.site, dry_run=False)
        with self.assertRaises(PublishError):
            publish(plan(('Pessoa', 'entity'), ('Pessoa_', 'entity')), self.site, dry_run=False)
        self.assertEqual(self.site.writes, [])

    def test_remote_configuration_rejects_insecure_transport_before_connecting(self):
        settings = {
            'WIKI_URL': 'http://wiki.example.invalid',
            'BOT_USERNAME': 'private-account', 'BOT_NAME': 'etl',
            'BOT_PASSWORD': 'private-password',
        }
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaises(PublishError) as caught:
                load_site(settings, Path(directory))
        self.assertIn('TLS', str(caught.exception))
        self.assertNotIn('private-', str(caught.exception))


if __name__ == '__main__':
    unittest.main()
