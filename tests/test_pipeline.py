"""Consumer regressions through build_plan; no production source dependence."""
import csv
import hashlib
import json
from pathlib import Path
import re
import tempfile
import unittest

from etl.pipeline import build_plan


COLUMNS = {
    "Jogadores-Bio.csv": "#,jogador,estreia,nome completo,país,data nasc.,data falec.,pos.,épocas,títulos,1.ª proveniência".split(","),
    "Trein-Bio.csv": "#,treinador,nome completo,país,data nasc.,data falec.,épocas,1.ª proveniência,estreia".split(","),
    "Jogadores-Stats.csv": "#,jogador,épocas,j,g,j.1,g.1,j.2,g.2,j.3,g.3,j.4,g.4,j.5,g.5,j.6,g.6".split(","),
    "Épocas-Stats.csv": "Jogador,gr,épocas,J-CN1+CN2,G-CN1+CN2,J-TP+cp,G-TP+cp,J-TL+TFPF,G-TL+TFPF,J-UEFA,G-UEFA,J-ST,G-ST,J-TC12,G-TC12,J-Total,G-Total,comentário".split(","),
    "Jogos.csv": "NUM,PROVA,ÉPOCA,FASE,CFN,ADVERSÁRIO,GM,GS,VED,NOTA1,DATA,LOCAL,ESTÁDIO,ÁRBITRO,JOGADORES UTILIZADOS,SUPLENTES,TREINADOR,MARCADORES,CA,CV,NOTA".split(","),
}


def player(ident="1", name="Abreu", **fields):
    row = {"#": ident, "jogador": name, "estreia": "1", "nome completo": "Guilherme Abreu", "país": "POR", "pos.": "ava", "épocas": "1922/23"}
    row.update(fields)
    return row


def game(ident="1.0", **fields):
    row = {"NUM": ident, "PROVA": "CP", "ÉPOCA": "1922/23", "FASE": "1E", "CFN": "N", "ADVERSÁRIO": "A. Académica Coimbra", "GM": "1", "GS": "2", "VED": "D", "DATA": "1923-06-03 00:00:00", "LOCAL": "Porto", "JOGADORES UTILIZADOS": "Abreu@", "MARCADORES": "1-1 Abreu 53"}
    row.update(fields)
    return row


class PipelineConsumerTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.data = self.root / "data"
        self.templates = self.root / "templates"
        self.data.mkdir()
        self.templates.mkdir()
        (self.templates / "Predefinição_Infobox_Jogo_resultado.wiki").write_text("{{{1|}}}–{{{2|}}}\n", encoding="utf-8")

    def plan(self, *, players=None, coaches=(), games=None, career=(), seasonal=()):
        sources = {"Jogadores-Bio.csv": [player()] if players is None else players,
                   "Trein-Bio.csv": coaches, "Jogos.csv": [game()] if games is None else games,
                   "Jogadores-Stats.csv": career, "Épocas-Stats.csv": seasonal}
        for name, rows in sources.items():
            with (self.data / name).open("w", encoding="utf-8-sig", newline="") as output:
                writer = csv.DictWriter(output, fieldnames=COLUMNS[name])
                writer.writeheader()
                writer.writerows(rows)
        return build_plan(self.data, self.templates)

    def text(self, plan, key):
        return next(page["text"] for page in plan["pages"] if page["key"] == key)

    def errors(self, plan):
        return [issue for issue in plan["issues"] if issue["severity"] == "error"]

    def test_integral_ids_template_manifest_and_plan_are_deterministic(self):
        plan = self.plan()
        second = build_plan(self.data, self.templates)
        self.assertEqual(plan, second)
        self.assertEqual(plan["identities"]["game:1"], "1923-06-03 SC Braga vs A. Académica Coimbra")
        self.assertIn("Predefinição:Infobox Jogo/resultado", [page["title"] for page in plan["pages"]])
        self.assertEqual(plan["inputs"]["data/Jogos.csv"], hashlib.sha256((self.data / "Jogos.csv").read_bytes()).hexdigest())
        self.assertEqual(len({page["key"] for page in plan["pages"]}), len(plan["pages"]))
        self.assertEqual(self.errors(plan), [])
        json.dumps(plan, ensure_ascii=False, allow_nan=False)

    def test_career_and_seasonal_groups_are_not_repeated_or_added(self):
        career = {"#": "1", "jogador": "Abreu", "épocas": "83.56521739130434", "j": "0.0", "g": "0", "j.1": "3", "g.1": "2", "j.6": "3.0", "g.6": "2.0"}
        seasonal = {"Jogador": "Abreu", "épocas": "1922/23", "J-TP+cp": "1.0", "G-TP+cp": "1.0", "J-Total": "1.0", "G-Total": "1.0"}
        plan = self.plan(career=[career], seasonal=[seasonal])
        text = self.text(plan, "player:1")
        self.assertEqual(text.count("{{Total da carreira\n|jogos=3\n|golos=2\n"), 1)
        self.assertEqual(text.count("{{Total da época\n|epoca=1922-23\n|jogos=1\n|golos=1\n"), 1)
        self.assertNotIn("|competicao=Total", text)
        self.assertIn("|epoca=\n|competicao=CN1+CN2\n|jogos=0\n|golos=0", text)
        self.assertIn("|jogos=3\n|golos=2\n|titulos=", text)
        self.assertTrue(any("1922/23" in issue["message"] and "Quociente" in issue["message"] for issue in plan["issues"]))

    def test_homonyms_resolve_by_name_and_season_without_numeric_titles(self):
        plan = self.plan(players=[player("1", "Abel", **{"nome completo": "Abel Antigo"}), player("2", "Abel", **{"nome completo": "Abel Moderno", "épocas": "2025/26"})],
                         games=[game(**{"JOGADORES UTILIZADOS": "Abel", "MARCADORES": "Abel 1p"}), game("2.0", **{"ÉPOCA": "2025/26", "DATA": "2026-01-01 00:00:00", "JOGADORES UTILIZADOS": "Abel", "MARCADORES": "Abel 90+2"})])
        self.assertEqual(plan["identities"]["player:1"], "Abel Antigo")
        self.assertEqual(plan["identities"]["player:2"], "Abel Moderno")
        self.assertIn("|jogador=Abel Moderno\n|minuto=90+2", self.text(plan, "game:2"))
        self.assertTrue(any(page["kind"] == "disambiguation" and page["title"] == "Abel" for page in plan["pages"]))
        self.assertEqual(self.errors(plan), [])

    def test_unknown_is_not_zero_and_local_adjustments_never_become_people(self):
        plan = self.plan(career=[{"jogador": "(golos administrativos)", "g.6": "-6.0"}, {"jogador": "2025/26", "g": "23"}],
                         seasonal=[{"Jogador": "(golos administrativos)", "épocas": "1933/34", "G-Total": "-6.0"}, {"Jogador": "Abreu", "épocas": "1922/23"}],
                         games=[game(**{"GM": "", "GS": "", "VED": "", "MARCADORES": "<EM FALTA>"})])
        text = self.text(plan, "player:1")
        self.assertIn("|jogos=\n|golos=\n", text)
        self.assertNotIn("|golos=0", text)
        self.assertEqual({key for key in plan["identities"] if key.startswith("player:")}, {"player:1"})
        adjustment = next(item for item in plan["adjustments"] if item["source"] == "Épocas-Stats.csv" and item["line"] == 2)
        self.assertEqual(adjustment["data"]["raw"]["G-Total"], "-6.0")
        self.assertNotIn("{{Golo", self.text(plan, "game:1"))

    def test_event_multipliers_preserve_distinct_ordinals_and_half_minutes(self):
        plan = self.plan(players=[player("1", "António Machado"), player("2", "Muchacho"), player("3", "Joaquim")],
                         games=[game("87.0", **{"GM": "7", "GS": "0", "VED": "V", "JOGADORES UTILIZADOS": "António Machado, Muchacho, Joaquim", "MARCADORES": "1-0 António Machado 1p, 2-0 Muchacho 1p, António Machado (3x) 2p, Joaquim (2x) 2p"})])
        text = self.text(plan, "game:87")
        self.assertEqual(text.count("{{Golo\n"), 7)
        self.assertEqual(text.count("|minuto=2p\n"), 5)
        self.assertEqual(re.findall(r"\|ordinal=(\d+)", text), ["1", "2", "3", "4", "5", "6", "7"])

    def test_substitution_chains_do_not_count_bench_or_repeat_starter(self):
        plan = self.plan(players=[player("1", "Arlindo"), player("2", "Adão"), player("3", "Sobral"), player("4", "Reserva")],
                         games=[game(**{"JOGADORES UTILIZADOS": "Arlindo (Adão@ 43; Sobral 90+2),", "SUPLENTES": "Reserva,", "MARCADORES": ""})])
        text = self.text(plan, "game:1")
        self.assertEqual(text.count("{{Onze\n"), 1)
        self.assertEqual(text.count("{{Substituição\n"), 2)
        self.assertIn("|sai=Adão\n|entra=Sobral\n|minuto=90+2", text)
        self.assertNotIn("|jogador=Reserva", text)
        self.assertIn("Suplentes não utilizados: [[Reserva]]", text)
        self.assertIn("|epocas=\n", self.text(plan, "player:4"))
        self.assertEqual(self.errors(plan), [])

    def test_own_goals_do_not_create_opponent_biographies_and_aves_has_no_events(self):
        plan = self.plan(games=[game(**{"GM": "3", "GS": "0", "VED": "V", "MARCADORES": "1-0 ag Enea Mihaj 22, ag (2)"}), game("998.0", **{"ÉPOCA": "1973/74", "ADVERSÁRIO": "Aves", "CFN": "F", "GM": "2", "GS": "1", "VED": "V", "DATA": "1974-06-02 00:00:00", "JOGADORES UTILIZADOS": "", "MARCADORES": "0-1 Marinho 15, 0-2 Perrichon 35 // JN 0-1 Ramos"})])
        text = self.text(plan, "game:1")
        self.assertEqual(text.count("{{Golo\n"), 3)
        self.assertIn("|jogador=Enea Mihaj\n|minuto=22\n|equipa=SC Braga\n|tipo=Autogolo", text)
        self.assertNotIn("{{Golo", self.text(plan, "game:998"))
        self.assertIn("|golos_braga=2", self.text(plan, "game:998"))
        self.assertFalse(any("Enea" in page["title"] for page in plan["pages"]))

    def test_aliases_added_time_cards_and_uncertain_events_are_not_invented(self):
        plan = self.plan(players=[player("812", "Ricardo Horta", **{"épocas": "2024/25"})],
                         games=[game(**{"ÉPOCA": "2024/25", "DATA": "2024-11-01 00:00:00", "JOGADORES UTILIZADOS": "Ricardo Horta", "MARCADORES": "Rcardo Horta 90+2, ?? 1p", "CA": "Ricardo Horte (35)", "CV": "Ricardo Horta (após final jogo)"})])
        text = self.text(plan, "game:1")
        self.assertEqual(text.count("{{Golo\n"), 1)
        self.assertIn("|jogador=Ricardo Horta\n|minuto=90+2", text)
        self.assertIn("|minuto=35\n|cor=Amarelo", text)
        self.assertIn("(após final jogo)", text)
        self.assertTrue(any("Marcador desconhecido" in issue["message"] for issue in plan["issues"]))
        self.assertEqual(self.errors(plan), [])

    def test_qualified_partial_and_pre1900_dates_keep_their_precision(self):
        plan = self.plan(players=[player("16", "Manuel Gonçalves", **{"data nasc.": "1906", "data falec.": "2010-12-00"}),
                                 player("25", "António", **{"data nasc.": ">1909-05", "data falec.": "morreu 2011?"}),
                                 player("7", "Germano", **{"data nasc.": "1891-01-26", "data falec.": "1979-05-??"}),
                                 player("8", "Janeiro", **{"data nasc.": "1900-01-01 00:00:00"})], games=[])
        self.assertIn("|data_nascimento=\n|data_nascimento_texto=c. 1906", self.text(plan, "player:16"))
        self.assertIn("|data_falecimento=2010-12\n|data_falecimento_texto=dezembro de 2010", self.text(plan, "player:16"))
        self.assertIn("|data_nascimento_texto=depois de maio de 1909", self.text(plan, "player:25"))
        self.assertIn("|data_nascimento=1891-01-26", self.text(plan, "player:7"))
        self.assertIn("|data_nascimento=1900-01-01", self.text(plan, "player:8"))

    def test_only_explicit_cross_role_pair_merges_both_infoboxes(self):
        plan = self.plan(players=[player("7", "Germano Vasconcelos", **{"nome completo": "Germano de Vasconcelos Junior", "data nasc.": "1891-01-26", "data falec.": "1979-05-12"}),
                                 player("285", "Neca", **{"nome completo": "Manuel Ferreira da Costa", "data nasc.": "1952-02-14"})],
                         coaches=[{"#": "1", "treinador": "Germano Vasconcelos", "nome completo": "Germano de Vasconcelos Junior", "data nasc.": "1891-01-26", "data falec.": "1979", "épocas": "1922-24"},
                                  {"#": "52", "treinador": "Neca", "nome completo": "Manuel Gonçalves Gomes", "data nasc.": "1951-05-29", "épocas": "1990/91"}], games=[])
        self.assertEqual(plan["identities"]["player:7"], plan["identities"]["coach:1"])
        text = self.text(plan, "player:7")
        self.assertEqual(text.count("{{Infobox Jogador\n"), 1)
        self.assertEqual(text.count("{{Infobox Treinador\n"), 1)
        self.assertNotEqual(plan["identities"]["player:285"], plan["identities"]["coach:52"])
        self.assertEqual(self.errors(plan), [])

    def test_ferreira_titles_use_birth_year_not_source_identifiers(self):
        plan = self.plan(players=[player("96", "Ferreira", **{"nome completo": "António Ferreira", "data nasc.": "1917-07-13", "épocas": "1941/42"}),
                                 player("158", "Ferreira", **{"nome completo": "António Ferreira", "data nasc.": "1925-01-02", "épocas": "1950-52"})], games=[])
        self.assertEqual(plan["identities"]["player:96"], "António Ferreira (futebolista, nascido em 1917)")
        self.assertEqual(plan["identities"]["player:158"], "António Ferreira (futebolista, nascido em 1925)")

    def test_out_of_scope_and_number_only_games_are_archived_not_published(self):
        plan = self.plan(games=[game(), game("2.0", **{"ÉPOCA": "2026/27"}), {"NUM": "3.0"}])
        self.assertNotIn("game:2", plan["identities"])
        self.assertNotIn("game:3", plan["identities"])
        reasons = {row["data"]["disposition"] for row in plan["adjustments"]}
        self.assertIn("excluded:after-2025/26", reasons)
        self.assertIn("excluded:number-only", reasons)

    def test_source_syntax_and_duplicate_statistics_are_actionable_errors(self):
        plan = self.plan(games=[game(**{"JOGADORES UTILIZADOS": "Abreu (Outro 75, Abreu"})],
                         career=[{"#": "1", "jogador": "Abreu"}, {"#": "1", "jogador": "Abreu"}],
                         seasonal=[{"Jogador": "Abreu", "épocas": "1922/23"}, {"Jogador": "Abreu", "épocas": "1922/23"}])
        messages = [issue["message"] for issue in self.errors(plan)]
        self.assertTrue(any("Parêntese por fechar" in message for message in messages))
        self.assertTrue(any("carreira duplicados" in message for message in messages))
        self.assertTrue(any("sazonais duplicadas" in message for message in messages))
        issue = next(issue for issue in self.errors(plan) if issue["field"] == "JOGADORES UTILIZADOS")
        self.assertEqual((issue["source"], issue["line"]), ("Jogos.csv", 2))

    def test_title_collisions_are_reported_before_publication(self):
        plan = self.plan(games=[game(), game("2.0")])
        self.assertTrue(any("Colisão" in issue["message"] and issue["severity"] == "error" for issue in plan["issues"]))
        self.assertEqual(len({page["title"] for page in plan["pages"]}), len(plan["pages"]))

    def test_source_wikitext_cannot_inject_template_parameters_or_html(self):
        malicious = "Clube | extra={{malicioso}} <script> & [[Destino]]"
        plan = self.plan(players=[player(**{"1.ª proveniência": malicious})], games=[game(**{"ESTÁDIO": malicious})])
        text = self.text(plan, "game:1")
        self.assertIn("|estadio=Clube &#124; extra=&#123;&#123;malicioso&#125;&#125; &lt;script&gt; &amp; &#91;&#91;Destino&#93;&#93;", text)
        self.assertNotIn("{{malicioso}}", self.text(plan, "player:1"))
        raw = next(row for row in plan["adjustments"] if row["source"] == "Jogadores-Bio.csv")["data"]["raw"]
        self.assertEqual(raw["1.ª proveniência"], malicious)

    def test_game_appearances_not_biographical_ranges_define_published_seasons(self):
        plan = self.plan(players=[player(**{"épocas": "1922|26"})],
                         games=[game(**{"ÉPOCA": "1924/25", "DATA": "1925-05-31 00:00:00"})])
        self.assertIn("|epocas=1924-25\n", self.text(plan, "player:1"))
        self.assertNotIn("|epocas=1922-23", self.text(plan, "player:1"))

    def test_alternative_sources_are_not_added_as_extra_goals(self):
        original = "Abreu 30 // jornal: Abreu 35"
        plan = self.plan(games=[game(**{"MARCADORES": original})])
        self.assertNotIn("{{Golo", self.text(plan, "game:1"))
        self.assertTrue(any("alternativas" in issue["message"] for issue in plan["issues"]))
        row = next(item for item in plan["adjustments"] if item["source"] == "Jogos.csv")
        self.assertEqual(row["data"]["raw"]["MARCADORES"], original)

    def test_unused_reserve_without_biography_stays_unlinked_and_is_not_a_participant(self):
        plan = self.plan(games=[game(**{"SUPLENTES": "Júnior sem estreia"})])
        text = self.text(plan, "game:1")
        self.assertIn("Suplentes não utilizados: Júnior sem estreia.", text)
        self.assertNotIn("[[Júnior sem estreia]]", text)
        self.assertEqual(text.count("{{Onze\n"), 1)
        self.assertEqual(self.errors(plan), [])

    def test_repeated_card_minutes_and_full_stop_separator_are_separate_cards(self):
        plan = self.plan(players=[player("1", "Guedes"), player("2", "Alan"), player("3", "Salino")],
                         games=[game(**{"JOGADORES UTILIZADOS": "Guedes, Alan, Salino", "MARCADORES": "",
                                        "CA": "Guedes 19 31, Alan 53. Salino 78"})])
        text = self.text(plan, "game:1")
        self.assertEqual(text.count("{{Cartão\n"), 4)
        self.assertIn("|jogador=Guedes\n|minuto=19\n", text)
        self.assertIn("|jogador=Guedes\n|minuto=31\n", text)
        self.assertIn("|jogador=Salino\n|minuto=78\n", text)
        self.assertEqual(self.errors(plan), [])

    def test_goal_with_two_minutes_stays_visible_text_not_a_cargo_goal(self):
        plan = self.plan(games=[game(**{"GM": "2", "GS": "0", "VED": "V", "MARCADORES": "1-0 Abreu 45 70, 2-0 Abreu 80"})])
        text = self.text(plan, "game:1")
        self.assertEqual(text.count("{{Golo\n"), 1)
        self.assertIn("|minuto=80\n", text)
        self.assertIn("Registo da fonte não estruturado: 1-0 Abreu 45 70", text)
        self.assertEqual(self.errors(plan), [])

    def test_bench_list_with_used_players_and_contradictory_substitutions_count_each_person_once(self):
        plan = self.plan(players=[player("1", "Arlindo"), player("2", "Adão"), player("3", "Sobral"), player("4", "Reserva")],
                         games=[game(**{"JOGADORES UTILIZADOS": "Arlindo (Sobral 61), Adão (Sobral 61)", "MARCADORES": "",
                                        "SUPLENTES": "Sobral, Reserva"})])
        text = self.text(plan, "game:1")
        self.assertEqual(text.count("{{Onze\n"), 2)
        self.assertEqual(text.count("{{Substituição\n"), 0)
        self.assertEqual(text.count("{{Participação suplente\n|jogador=Sobral"), 1)
        self.assertIn("Suplentes não utilizados: [[Reserva]].", text)
        self.assertIn("|epocas=1922-23", self.text(plan, "player:3"))
        self.assertEqual(self.errors(plan), [])

    def test_surname_alias_only_applies_when_literal_name_is_absent(self):
        plan = self.plan(players=[player("1", "Fran Navarro"), player("2", "Canavarro")],
                         games=[game(**{"JOGADORES UTILIZADOS": "Navarro, Canavarro", "MARCADORES": ""})])
        text = self.text(plan, "game:1")
        self.assertIn("|jogador=Fran Navarro\n", text)
        self.assertIn("|jogador=Canavarro\n", text)
        self.assertEqual(self.errors(plan), [])


if __name__ == "__main__":
    unittest.main()
