"""Deterministic, offline WRB CSV → managed MediaWiki page plan.

``build_plan(data_dir, templates_dir)`` is the sole consumer interface. Its JSON
shape is the version-1 contract in etl/README.md. Issues never mutate a source;
``adjustments`` also archives source rows (including excluded/research fields),
with physical line numbers and dispositions, so unsupported data stays local.
No counts are reconstructed by summing alternative statistical sources.
"""
from __future__ import annotations

from collections import defaultdict
import csv
import hashlib
import io
from pathlib import Path
import re

from .normalise import (SourceValueError, career_season_hints, clean, historical_date, integer,
                        name_key, person_minute, person_minutes, season, season_hints, split_outside)
from .render import call, escape, link, template_title, title_key, valid_title


HEADERS = {
    "Jogadores-Bio.csv": ["#", "jogador", "estreia", "nome completo", "país", "data nasc.", "data falec.", "pos.", "épocas", "títulos", "1.ª proveniência"],
    "Jogadores-Stats.csv": ["#", "jogador", "épocas", "j", "g", "j.1", "g.1", "j.2", "g.2", "j.3", "g.3", "j.4", "g.4", "j.5", "g.5", "j.6", "g.6"],
    "Trein-Bio.csv": ["#", "treinador", "nome completo", "país", "data nasc.", "data falec.", "épocas", "1.ª proveniência", "estreia"],
    "Épocas-Stats.csv": ["Jogador", "gr", "épocas", "J-CN1+CN2", "G-CN1+CN2", "J-TP+cp", "G-TP+cp", "J-TL+TFPF", "G-TL+TFPF", "J-UEFA", "G-UEFA", "J-ST", "G-ST", "J-TC12", "G-TC12", "J-Total", "G-Total", "comentário"],
    "Jogos.csv": ["NUM", "PROVA", "ÉPOCA", "FASE", "CFN", "ADVERSÁRIO", "GM", "GS", "VED", "NOTA1", "DATA", "LOCAL", "ESTÁDIO", "ÁRBITRO", "JOGADORES UTILIZADOS", "SUPLENTES", "TREINADOR", "MARCADORES", "CA", "CV", "NOTA"],
}

COMPETITIONS = {
    "CN1": "I Divisão", "CN2": "II Divisão", "TP": "Taça de Portugal",
    "TL": "Taça da Liga", "ST": "Supertaça", "LC": "Liga dos Campeões",
    "LE": "Liga Europa", "CO": "Liga Conferência", "TU": "Taça UEFA",
    "TT": "Taça das Taças", "TI": "Taça Intertoto", "CP": "Campeonato de Portugal",
    "TC12": "Torneio de Competência I/II Divisão", "TFPF": "Taça Federação Portuguesa de Futebol",
}

GROUPS = ("CN1+CN2", "TP+CP", "TL+TFPF", "UEFA", "ST", "TC12", "Total")

POSITIONS = {"gr": "Guarda-redes", "def": "Defesa", "med": "Médio", "ava": "Avançado", "": ""}

COUNTRIES = dict(zip(
    "ALG ANG ARG AUS AUT BEL BEN BFA BIH BRA BUL CHI CIV CMR COL CPV CRO CZE DEN EGY ESP FRA GAB GBR GER GNB HUN IRL ISR ITA JAP KOR LBY LYB MAR MEX MNE MOZ NED NGA NOR PAR PER POL POR QAT ROU RSA RUS SEN SRB SVN SWE TUR URU VEN ZAM".split(),
    ("Argélia", "Angola", "Argentina", "Austrália", "Áustria", "Bélgica", "Benim", "Burkina Faso", "Bósnia e Herzegovina", "Brasil", "Bulgária", "Chile", "Costa do Marfim", "Camarões", "Colômbia", "Cabo Verde", "Croácia", "Chéquia", "Dinamarca", "Egito", "Espanha", "França", "Gabão", "Reino Unido", "Alemanha", "Guiné-Bissau", "Hungria", "Irlanda", "Israel", "Itália", "Japão", "Coreia do Sul", "Líbia", "Líbia", "Marrocos", "México", "Montenegro", "Moçambique", "Países Baixos", "Nigéria", "Noruega", "Paraguai", "Peru", "Polónia", "Portugal", "Catar", "Roménia", "África do Sul", "Rússia", "Senegal", "Sérvia", "Eslovénia", "Suécia", "Turquia", "Uruguai", "Venezuela", "Zâmbia")))

ALIASES = {name_key(alias): name_key(target) for alias, target in {
    "Elpídeo Silva": "Elpídio Silva", "Samuel Costa": "Samuel", "Macedo": "Rodrigo Macedo",
    "Gustaf Lagerbielke": "Gustav Lagerbielke", "Rcardo Horta": "Ricardo Horta",
    "Ricardo Horte": "Ricardo Horta", "El Ouazani": "El Ouazzani",
    "Wilson Edduardo": "Wilson Eduardo", "Niakté": "Niakaté", "Iuri Nedeiros": "Iuri Medeiros",
    "Ezequiel Batista": "Ezequiel Baptista", "Maraforna": "Marafona",
    "Robert Brum": "Roberto Brum", "Banza": "Simon Banza", "Tiba": "Pedro Tiba",
    "M. Goiano": "Marcelo Goiano",
    "Adrian Barišić": "Barišić", "Amine El Ouazzani": "El Ouazzani",
    "Cristian Borja": "Borja", "Dorgeles": "Mario Dorgeles", "Kenedy": "Daniel Kenedy",
    "Luís Fernando": "Luiz Fernando", "Mossoró": "Márcio Mossoró", "Navarro": "Fran Navarro",
    "Niakité": "Niakaté", "Sikou Niakaté": "Niakaté", "Nordin Wooter": "Wooter",
    "Nuno Rosário": "Rosário", "Palhinha": "João Palhinha", "Rodrigo Zalazar": "Zalazar",
    "Roger Fermandes": "Roger Fernandes", "Rusescu": "Raul Rusescu",
}.items()}

CROSS_ROLES = ((7, 1), (17, 2), (86, 6), (110, 7), (140, 13), (182, 15),
               (175, 20), (118, 22), (44, 23), (166, 27), (231, 29), (201, 30),
               (282, 31), (211, 32), (327, 37), (357, 39), (220, 41), (283, 48),
               (259, 49), (374, 56), (371, 58), (389, 60), (612, 72), (737, 75),
               (714, 76), (470, 77), (237, 24))

TITLE_DEBUTS = {6: 1923, 11: 1923, 65: 1938, 77: 1939, 80: 1939, 87: 1940, 89: 1940}

RESEARCH_MARKER = re.compile(r"<[^>]*>")


class Planner:
    def __init__(self, data_dir: Path, templates_dir: Path):
        self.data_dir, self.templates_dir = data_dir, templates_dir
        self.plan = {"version": 1, "inputs": {}, "pages": [], "issues": [], "adjustments": [], "identities": {}}
        self.rows: dict[str, list[dict]] = {}
        self.people: dict[str, dict] = {}
        self.by_name: dict[str, list[str]] = defaultdict(list)
        self.coaches: dict[str, list[str]] = defaultdict(list)
        self.games: list[dict] = []
        self.seasons: set[str] = set()
        self.titles: dict[str, dict] = {}
        self.keys: set[str] = set()
        self.stats: dict[str, list[str]] = defaultdict(list)
        self.career: dict[str, tuple[str, str]] = {}
        self.issue_seen: set[tuple] = set()
        self.gaps: dict[tuple[str, str, str], int] = defaultdict(int)

    def issue(self, row: dict, field: str, message: str, severity: str = "warning") -> None:
        item = (severity, row["source"], row["line"], field, message)
        if item not in self.issue_seen:
            self.issue_seen.add(item)
            self.plan["issues"].append(dict(zip(("severity", "source", "line", "field", "message"), item)))

    def gap(self, row: dict, field: str, message: str) -> None:
        """Count a routine source gap; one summary issue per kind, not per row."""
        self.gaps[(row["source"], field, message)] += 1

    def archive(self, row: dict, disposition: str, source_ids: list[str] | None = None) -> None:
        self.plan["adjustments"].append({"source": row["source"], "line": row["line"], "data": {
            "disposition": disposition, "source_ids": source_ids or [], "raw": row["data"]}})

    def number(self, row: dict, field: str, *, negative: bool = False) -> str:
        try:
            return integer(row["data"].get(field, ""), negative=negative)
        except SourceValueError as exc:
            self.issue(row, field, str(exc), "error")
            return ""

    def read_sources(self) -> None:
        for filename, headers in HEADERS.items():
            row = {"source": filename, "line": 1}
            path = self.data_dir / filename
            try:
                raw = path.read_bytes()
                self.plan["inputs"]["data/" + filename] = hashlib.sha256(raw).hexdigest()
                reader = csv.reader(io.StringIO(raw.decode("utf-8-sig"), newline=""), strict=True)
                actual = next(reader, [])
                if actual != headers:
                    self.issue(row, "header", f"Cabeçalho inesperado: {actual!r}; esperado {headers!r}", "error")
                    self.rows[filename] = []
                    continue
                result = []
                while True:
                    line = reader.line_num + 1
                    values = next(reader, None)
                    if values is None:
                        break
                    if len(values) != len(headers):
                        self.issue({"source": filename, "line": line}, "row", f"Largura inválida: {len(values)} colunas", "error")
                        self.plan["adjustments"].append({"source": filename, "line": line, "data": {"disposition": "invalid", "raw": values}})
                        continue
                    result.append({"source": filename, "line": line, "data": dict(zip(headers, values))})
                self.rows[filename] = result
            except (OSError, UnicodeError, csv.Error) as exc:
                self.issue(row, "file", f"Leitura CSV falhou: {exc}", "error")
                self.rows[filename] = []

    def add_page(self, key: str, title: str, text: str, source_ids: list[str], kind: str = "entity") -> None:
        row = {"source": "identities", "line": 0}
        if key in self.keys:
            self.issue(row, "key", f"Chave repetida: {key}", "error")
            return
        if not valid_title(title):
            self.issue(row, "title", f"Título inválido para {key}: {title!r}", "error")
            return
        canonical = title_key(title)
        if canonical in self.titles:
            self.issue(row, "title", f"Colisão de título {title!r}: {self.titles[canonical]['key']} / {key}", "error")
            return
        page = {"key": key, "title": title, "kind": kind, "text": text.rstrip() + "\n", "source_ids": sorted(source_ids), "warnings": []}
        self.keys.add(key)
        self.titles[canonical] = page
        self.plan["pages"].append(page)

    def people_sources(self) -> None:
        for filename, domain, field in (("Jogadores-Bio.csv", "player", "jogador"), ("Trein-Bio.csv", "coach", "treinador")):
            for row in self.rows[filename]:
                data = row["data"]
                if not any(data.values()):
                    self.archive(row, "empty")
                    continue
                ident = self.number(row, "#")
                key = domain + ":" + ident
                if not ident or not clean(data[field]):
                    self.issue(row, "#", "Pessoa sem identificador ou nome", "error")
                    self.archive(row, "invalid")
                    continue
                if key in self.people:
                    self.issue(row, "#", f"Identificador repetido: {key}", "error")
                    self.archive(row, "duplicate", [key])
                    continue
                hints, warnings = season_hints(data["épocas"])
                for warning in warnings:
                    self.issue(row, "épocas", warning)
                person = {"key": key, "domain": domain, "id": int(ident), "name": clean(data[field]),
                          "row": row, "hints": hints, "seasons": set(), "group": key}
                self.people[key] = person
                (self.by_name if domain == "player" else self.coaches)[name_key(person["name"])].append(key)
                self.archive(row, "biography", [key])

    def resolve(self, name: str, epoca: str, row: dict, field: str, *, coach: bool = False, required: bool = True) -> str | None:
        name = clean(name).replace("@", "")
        if not name or re.fullmatch(r"[?\s]+", name) or RESEARCH_MARKER.search(name):
            self.issue(row, field, f"Identidade desconhecida; não criada pessoa para {name!r}")
            return None
        normal = name_key(name)
        table = self.coaches if coach else self.by_name
        # The literal spelling wins; a documented alias is only a fallback.
        lookups = [normal] + ([ALIASES[normal]] if not coach and normal in ALIASES else [])
        candidates: list[str] = []
        for lookup in lookups:
            found = table.get(lookup, [])
            if len(found) == 1:
                return found[0]
            seasonal = [key for key in found if epoca in self.people[key]["hints"] or epoca in self.people[key]["seasons"]]
            if len(seasonal) == 1:
                return seasonal[0]
            candidates = candidates or found
        self.issue(row, field, f"Identidade {'ambígua' if candidates else 'não encontrada'}: {name!r}, época {epoca}; candidatos {candidates}", "error" if required else "warning")
        return None

    def game_sources(self) -> None:
        seen = set()
        for row in self.rows["Jogos.csv"]:
            data = row["data"]
            if not any(clean(value) for key, value in data.items() if key != "NUM"):
                self.archive(row, "excluded:number-only")
                continue
            try:
                epoca = season(data["ÉPOCA"])
            except SourceValueError as exc:
                self.issue(row, "ÉPOCA", str(exc), "error")
                self.archive(row, "invalid")
                continue
            if int(epoca[:4]) > 2025:
                self.archive(row, "excluded:after-2025/26")
                continue
            ident = self.number(row, "NUM")
            if not ident or ident in seen:
                self.issue(row, "NUM", "Jogo sem NUM ou NUM repetido", "error")
                self.archive(row, "invalid")
                continue
            seen.add(ident)
            key = "game:" + ident
            game = {"key": key, "id": int(ident), "row": row, "season": epoca, "starters": [], "subs": [], "bench": [], "coach": None, "events": []}
            self.games.append(game)
            self.seasons.add(epoca)
            game["coach"] = self.resolve(data["TREINADOR"], epoca, row, "TREINADOR", coach=True)
            if game["coach"]:
                self.people[game["coach"]]["seasons"].add(epoca)
            self.lineup(game)
            self.archive(row, "game", [key])

    def lineup(self, game: dict) -> None:
        row, epoca = game["row"], game["season"]
        data = row["data"]
        value = data["JOGADORES UTILIZADOS"]
        if not clean(value):
            self.issue(row, "JOGADORES UTILIZADOS", "Escalação desconhecida; não equivale a zero participantes")
        if clean(value).lower() in ("não se disputou", "falta de comparência do limarense"):
            value = ""
        if RESEARCH_MARKER.search(value):
            self.issue(row, "JOGADORES UTILIZADOS", "Lacuna de participantes na fonte; marcador omitido da publicação")
            value = RESEARCH_MARKER.sub("", value)
        try:
            items = split_outside(value)
        except SourceValueError as exc:
            self.issue(row, "JOGADORES UTILIZADOS", str(exc), "error")
            items = []
        participated = set()
        parsed = []
        for item in items:
            match = re.fullmatch(r"([^()]+?)(?:\(([^()]*)\))?", item.strip())
            if not match:
                self.issue(row, "JOGADORES UTILIZADOS", f"Item não analisável: {item!r}", "error")
                continue
            starter_name, minute = person_minute(match[1])
            if minute:
                self.issue(row, "JOGADORES UTILIZADOS", f"Minuto inesperado fora da substituição: {item!r}", "error")
                continue
            starter = self.resolve(starter_name, epoca, row, "JOGADORES UTILIZADOS")
            if starter:
                if starter in participated:
                    self.issue(row, "JOGADORES UTILIZADOS", f"Titular repetido: {starter_name!r}", "error")
                    starter = None
                else:
                    participated.add(starter)
                    game["starters"].append(starter)
                    self.people[starter]["seasons"].add(epoca)
            chain = []
            for sub in split_outside(match[2] or "", ";"):
                name, minute = person_minute(sub)
                chain.append((self.resolve(name, epoca, row, "JOGADORES UTILIZADOS"), name, minute))
            parsed.append((starter, chain))
        entries = defaultdict(int)
        for _, chain in parsed:
            for substitute, _, _ in chain:
                if substitute:
                    entries[substitute] += 1
        for starter, chain in parsed:
            previous = starter
            for substitute, name, minute in chain:
                if not substitute:
                    previous = None
                    continue
                if substitute in game["starters"]:
                    # Source lists the same person in the XI and as a used substitute.
                    self.issue(row, "JOGADORES UTILIZADOS", f"Fonte contraditória: {name!r} consta como titular e como suplente utilizado; mantido titular, substituição não estruturada")
                elif entries[substitute] > 1:
                    # Participation is certain; whom he replaced is not.
                    if substitute not in participated:
                        self.issue(row, "JOGADORES UTILIZADOS", f"Fonte contraditória: {name!r} substitui mais de um jogador; participação conservada sem par de substituição")
                        game["subs"].append((None, substitute, ""))
                else:
                    game["subs"].append((previous, substitute, minute))
                if substitute not in participated:
                    participated.add(substitute)
                    self.people[substitute]["seasons"].add(epoca)
                previous = substitute
        bench = data["SUPLENTES"]
        if not clean(bench):
            self.gap(row, "SUPLENTES", "Suplentes não utilizados desconhecidos; vazio não significa nenhum")
            return
        if RESEARCH_MARKER.search(bench):
            self.gap(row, "SUPLENTES", "Notas de pesquisa omitidas; suplentes desconhecidos preservados localmente")
            bench = RESEARCH_MARKER.sub("", bench)
        try:
            used = 0
            for item in split_outside(bench):
                key = self.resolve(item, epoca, row, "SUPLENTES", required=False)
                if key in participated:
                    # Some rows list the whole bench; used players are not «não utilizados».
                    used += 1
                    continue
                game["bench"].append((key, clean(item)))
            if used:
                self.issue(row, "SUPLENTES", f"Lista de suplentes inclui {used} jogador(es) utilizados; omitidos dos não utilizados")
        except SourceValueError as exc:
            self.issue(row, "SUPLENTES", str(exc), "error")

    def identities(self) -> None:
        for player, coach in CROSS_ROLES:
            p, c = self.people.get(f"player:{player}"), self.people.get(f"coach:{coach}")
            if not p or not c:
                continue
            pd, cd = p["row"]["data"], c["row"]["data"]
            same_name = name_key(pd["nome completo"]) == name_key(cd["nome completo"])
            alias_teixeira = (player, coach) == (237, 24) and {name_key(pd["nome completo"]), name_key(cd["nome completo"])} == {"antonioteixeira", "antoniodiasteixeira"}
            same_birth = historical_date(pd["data nasc."])[0] == historical_date(cd["data nasc."])[0] != ""
            pdeath = historical_date(pd["data falec."])[0]
            cdeath = historical_date(cd["data falec."])[0]
            compatible_death = not pdeath or not cdeath or pdeath.startswith(cdeath) or cdeath.startswith(pdeath)
            if not (same_birth and compatible_death and (same_name or alias_teixeira)):
                self.issue(c["row"], "#", f"Evidência do par explícito {p['key']}/{c['key']} mudou; união bloqueada", "error")
                continue
            c["group"] = p["key"]
        groups: dict[str, list[dict]] = defaultdict(list)
        names: dict[str, set[str]] = defaultdict(set)
        for person in self.people.values():
            groups[person["group"]].append(person)
            names[name_key(person["name"])].add(person["group"])
        candidates = {}
        for key, members in groups.items():
            person = members[0]
            display = person["name"]
            if len(members) > 1:
                unique = [p["name"] for p in members if len(names[name_key(p["name"])]) == 1]
                if unique:
                    display = max(unique, key=len)
            if len(names[name_key(display)]) > 1:
                full = clean(person["row"]["data"]["nome completo"])
                if full and "?" not in full:
                    display = full
                else:
                    debut = self.number(person["row"], "estreia")
                    debut_game = next((g for g in self.games if str(g["id"]) == debut), None)
                    known_year = TITLE_DEBUTS.get(person["id"]) if person["domain"] == "player" else None
                    if known_year is None and debut_game:
                        typed = historical_date(debut_game["row"]["data"]["DATA"])[0]
                        known_year = int(typed[:4]) if len(typed) == 10 else None
                    if known_year:
                        display = f"{person['name']} (futebolista, estreia em {known_year})"
                    else:
                        self.issue(person["row"], "nome completo", "Homónimo sem nome completo ou qualificador comprovado", "error")
            candidates[key] = display
        collisions: dict[str, list[str]] = defaultdict(list)
        for key, title in candidates.items():
            collisions[title_key(title)].append(key)
        for keys in collisions.values():
            if len(keys) < 2:
                continue
            for key in keys:
                person = groups[key][0]
                birth = historical_date(person["row"]["data"]["data nasc."])[0]
                role = "futebolista" if person["domain"] == "player" else "treinador"
                suffix = f"{role}, nascido em {birth[:4]}" if birth else role
                candidates[key] += f" ({suffix})"
        self.groups = groups
        for person in self.people.values():
            self.plan["identities"][person["key"]] = candidates[person["group"]]
        for game in self.games:
            data = game["row"]["data"]
            day, text, warnings = historical_date(data["DATA"])
            game["date"] = day
            for warning in warnings:
                self.issue(game["row"], "DATA", warning)
            opponent = clean(data["ADVERSÁRIO"])
            home, away = (opponent, "SC Braga") if clean(data["CFN"]) == "F" else ("SC Braga", opponent)
            if day:
                title = f"{day} {home} vs {away}"
            else:
                title = f"{home} vs {away} ({game['season']}, {COMPETITIONS.get(clean(data['PROVA']), clean(data['PROVA']))}, {clean(data['FASE'])}, data desconhecida)"
            self.plan["identities"][game["key"]] = title
        for epoca in self.seasons:
            self.plan["identities"]["season:" + epoca] = "Época " + epoca
        self.plan["identities"]["modality:football"] = "Futebol"
        # Check all identities before any caller can generate links to a collision.
        destinations: dict[str, str] = {}
        for key, title in sorted(self.plan["identities"].items()):
            group = self.people[key]["group"] if key in self.people else key
            canonical = title_key(title)
            if canonical in destinations and destinations[canonical] != group:
                self.issue({"source": "identities", "line": 0}, "title", f"Colisão global: {title!r}, {destinations[canonical]} / {key}", "error")
            destinations[canonical] = group
            if not valid_title(title):
                self.issue({"source": "identities", "line": 0}, "title", f"Título inválido: {title!r}", "error")

    def statistics(self) -> None:
        seen = set()
        for row in self.rows["Jogadores-Stats.csv"]:
            data = row["data"]
            if not clean(data["#"]):
                name = clean(data["jogador"])
                if not any(clean(value) for value in data.values()):
                    disposition = "empty"
                elif name.startswith("("):
                    disposition = "local:career-adjustment"
                elif name.upper() == "TOTAL":
                    disposition = "local:declared-career-total"
                elif re.fullmatch(r"\d{4}/\d{2}", name):
                    disposition = "local:unresolved-personless-season"
                    self.issue(row, "jogador", "Linha sem pessoa com significado não demonstrado; mantida localmente")
                else:
                    disposition = "local:metadata"
                self.archive(row, disposition)
                if disposition not in ("empty", "local:metadata"):
                    self.plan["adjustments"][-1]["data"]["values"] = {
                        field: self.number(row, field, negative=True)
                        for field in HEADERS["Jogadores-Stats.csv"][3:]}
                continue
            ident = self.number(row, "#")
            key = "player:" + ident
            if key not in self.people:
                self.issue(row, "#", f"ID sem biografia canónica: {key}", "error")
                self.archive(row, "invalid", [key])
                continue
            if key in seen:
                self.issue(row, "#", f"Totais de carreira duplicados: {key}; corrigir fonte", "error")
                self.archive(row, "duplicate", [key])
                continue
            seen.add(key)
            received = name_key(data["jogador"])
            if ALIASES.get(received, received) != name_key(self.people[key]["name"]):
                self.issue(row, "jogador", f"Nome não corresponde ao ID canónico {key}: {data['jogador']!r}", "error")
                self.archive(row, "invalid", [key])
                continue
            hints, warnings = career_season_hints(data["épocas"])
            for warning in warnings:
                self.issue(row, "épocas", warning)
            if hints != self.people[key]["seasons"]:
                self.issue(row, "épocas", "Resumo de carreira difere das épocas derivadas de Jogos; usado só para verificação")
            self.career[key] = (self.number(row, "j.6"), self.number(row, "g.6"))
            for i, group in enumerate(GROUPS):
                suffix = "" if i == 0 else "." + str(i)
                self.stat_line(key, "", group, self.number(row, "j" + suffix), self.number(row, "g" + suffix))
            self.archive(row, "career-statistics", [key])
        seen_season = set()
        for row in self.rows["Épocas-Stats.csv"]:
            data = row["data"]
            if not any(data.values()):
                self.archive(row, "empty")
                continue
            if clean(data["Jogador"]).startswith("(") or clean(data["Jogador"]).upper() == "TOTAL":
                self.archive(row, "local:declared-season-total" if clean(data["Jogador"]).upper() == "TOTAL" else "local:season-adjustment")
                self.plan["adjustments"][-1]["data"]["values"] = {
                    field: self.number(row, field, negative=True)
                    for field in HEADERS["Épocas-Stats.csv"][3:17]}
                continue
            try:
                epoca = season(data["épocas"])
            except SourceValueError as exc:
                self.issue(row, "épocas", str(exc), "error")
                self.archive(row, "invalid")
                continue
            if int(epoca[:4]) > 2025:
                self.archive(row, "excluded:after-2025/26")
                continue
            self.seasons.add(epoca)
            key = self.resolve(data["Jogador"], epoca, row, "Jogador")
            if not key:
                self.archive(row, "unresolved")
                continue
            if (key, epoca) in seen_season:
                self.issue(row, "Jogador", f"Estatísticas sazonais duplicadas para {key}, {epoca}; não somadas", "error")
                self.archive(row, "duplicate", [key])
                continue
            seen_season.add((key, epoca))
            columns = ("CN1+CN2", "TP+cp", "TL+TFPF", "UEFA", "ST", "TC12", "Total")
            for group, column in zip(GROUPS, columns):
                self.stat_line(key, epoca, group, self.number(row, "J-" + column), self.number(row, "G-" + column))
            if not clean(data["J-Total"]) and not clean(data["G-Total"]):
                self.issue(row, "J-Total", "Totais sazonais desconhecidos; não preenchidos a partir de componentes ou eventos")
            if data["gr"]:
                self.gap(row, "gr", "Indicação sazonal de guarda-redes preservada localmente; não altera posição de carreira")
            self.archive(row, "season-statistics", [key])
        for key, person in self.people.items():
            if person["domain"] == "player" and key not in self.career:
                self.issue(person["row"], "#", "Sem totais de carreira na fonte; mantidos vazios")

    def stat_line(self, key: str, epoca: str, group: str, games: str, goals: str) -> None:
        if games == "" and goals == "" and group != "Total":
            return
        # Os totais usam as predefinições que o Form:Jogador procura; geram a mesma Estatística Jogador.
        if group != "Total":
            line = call("Estatística Jogador", epoca=epoca, competicao=group, jogos=games, golos=goals, amarelos="", vermelhos="")
        elif epoca:
            line = call("Total da época", epoca=epoca, jogos=games, golos=goals, amarelos="", vermelhos="")
        else:
            line = call("Total da carreira", jogos=games, golos=goals, amarelos="", vermelhos="")
        self.stats[key].append(line)

    def date_parameters(self, person: dict) -> dict:
        parameters = {}
        for field, target in (("data nasc.", "data_nascimento"), ("data falec.", "data_falecimento")):
            typed, text, warnings = historical_date(person["row"]["data"][field], circa_1906=(field == "data nasc." and person["key"] == "player:16"))
            parameters[target], parameters[target + "_texto"] = typed, text
            for warning in warnings:
                self.issue(person["row"], field, warning)
        return parameters

    def person_pages(self) -> None:
        for group, members in sorted(self.groups.items()):
            sections = []
            for person in members:
                row, key = person["row"], person["key"]
                data = row["data"]
                country = clean(data["país"])
                nationality = COUNTRIES.get(country, country)
                if country and country not in COUNTRIES:
                    self.issue(row, "país", "Código de nacionalidade não reconhecido; preservado literalmente")
                parameters = dict(nome=person["name"], fonte_id=str(person["id"]), wikidata="", **self.date_parameters(person), nacionalidade=nationality,
                                  epocas=", ".join(sorted(person["seasons"])))
                if person["domain"] == "player":
                    position = clean(data["pos."])
                    if position not in POSITIONS:
                        self.issue(row, "pos.", f"Posição não reconhecida: {data['pos.']!r}", "error")
                    games, goals = self.career.get(key, ("", ""))
                    honours = []
                    try:
                        honour_tokens = split_outside(data["títulos"])
                    except SourceValueError as exc:
                        self.issue(row, "títulos", str(exc), "error")
                        honour_tokens = []
                    for token in honour_tokens:
                        match = re.fullmatch(r"(\w+)\s+(\d{4}/(?:\d{4}|\d{2}))", clean(token))
                        if match and match[1] in COMPETITIONS:
                            try:
                                honour_season = season(match[2])
                            except SourceValueError as exc:
                                self.issue(row, "títulos", str(exc), "error")
                                continue
                            if int(honour_season[:4]) <= 2025:
                                honours.append(COMPETITIONS[match[1]] + " " + honour_season)
                        else:
                            self.issue(row, "títulos", f"Título desportivo não interpretado: {token!r}")
                    parameters.update(posicao=POSITIONS.get(position, ""), jogos=games, golos=goals, titulos=", ".join(honours), clubes="")
                    body = call("Infobox Jogador", **parameters)
                else:
                    parameters.update(jogos="", vitorias="", empates="", derrotas="", titulos="")
                    body = call("Infobox Treinador", **parameters)
                if len(members) > 1:
                    body = ("== Como jogador ==\n" if person["domain"] == "player" else "== Como treinador ==\n") + body
                full = clean(data["nome completo"])
                if full:
                    body += "\n\nNome completo na fonte: " + escape(full) + "."
                previous = clean(data["1.ª proveniência"])
                if previous and previous not in ("-", "x"):
                    body += "\n\nPrimeira proveniência registada: " + escape(previous) + "."
                debut = self.number(row, "estreia")
                target = self.plan["identities"].get("game:" + debut)
                if target and valid_title(target):
                    body += "\n\nEstreia indicada na fonte: " + link(target) + "."
                elif debut:
                    self.issue(row, "estreia", f"Estreia sem ficha incluída: {debut}")
                if self.stats.get(key):
                    body += "\n\n=== Estatísticas declaradas ===\nOs totais declarados e os grupos não se somam entre si nem aos eventos das fichas.\n{{Estatísticas início}}\n" + "\n".join(self.stats[key]) + "\n{{Estatísticas fim}}"
                if person["hints"] != person["seasons"]:
                    self.issue(row, "épocas", "Épocas publicadas derivadas apenas de participações resolvidas em Jogos; resumo biográfico difere e fica no registo local")
                sections.append(body)
            self.add_page(group, self.plan["identities"][group], "\n\n".join(sections), [p["key"] for p in members])

    def event_tokens(self, row: dict, field: str) -> list[str]:
        value = row["data"][field]
        if not clean(value):
            self.gap(row, field, "Campo de eventos vazio: desconhecido, não zero")
            return []
        if clean(value) == "-":
            self.issue(row, field, "Campo de eventos com «-»: sem eventos estruturados, não convertido em zero")
            return []
        if RESEARCH_MARKER.search(value):
            self.issue(row, field, "Lacuna de eventos na fonte; marcador de pesquisa conservado apenas localmente")
            value = RESEARCH_MARKER.sub("", value)
        if "//" in value or re.search(r"\\(?:cite|footnote)", value):
            self.issue(row, field, "Versões alternativas/notas não são eventos cumulativos; texto preservado localmente")
            return []
        try:
            tokens = split_outside(value)
        except SourceValueError as exc:
            self.issue(row, field, str(exc))
            return []
        result = []
        for token in tokens:
            # «Alan 53. Leandro Salino 78»: a full stop after a minute separates events.
            parts = re.split(r"(?<=\d)\.\s+(?=[^\W\d_])", token)
            if len(parts) > 1:
                self.issue(row, field, f"Ponto final lido como separador de eventos: {token!r}")
            result.extend(parts)
        return result

    def goals(self, game: dict) -> list[str]:
        row, epoca = game["row"], game["season"]
        if game["id"] == 998:
            self.issue(row, "MARCADORES", "Aves 1974: atribuições divergentes excluídas de Golos; ficha e resultado conservados")
            return []
        result, ordinal = [], 0

        def unstructured(raw: str, message: str) -> None:
            # Keep the source wording visible; never a Cargo goal.
            self.issue(row, "MARCADORES", f"{message}: {raw!r}")
            result.append("* Registo da fonte não estruturado: " + escape(clean(raw)))

        for token in self.event_tokens(row, "MARCADORES"):
            raw = token
            token = re.sub(r"^\d+-\d+\s+", "", clean(token))
            multiplier = re.search(r"\((\d+)(?:x)?\)", token)
            count = int(multiplier[1]) if multiplier else 1
            if multiplier:
                token = token[:multiplier.start()] + token[multiplier.end():]
            if count < 1:
                self.issue(row, "MARCADORES", f"Multiplicidade inválida: {raw!r}")
                continue
            own = bool(re.search(r"\bag\b", token))
            penalty = bool(re.search(r"\bgp\b", token))
            token = re.sub(r"\b(?:ag|gp)\b", "", token)
            extra = ""
            if re.search(r"\s+prol\.$", token):
                token = re.sub(r"\s+prol\.$", "", token)
                extra = " (prolongamento)"
            name, minutes = person_minutes(token)
            if len(minutes) > 1:
                unstructured(raw, "Golo com vários minutos; evento não analisável fielmente")
                continue
            minute = minutes[0] if minutes else ""
            if not name and own:
                name = "Autor desconhecido"
            # A leading half without a name is a known own-goal time, not a person.
            if own and re.fullmatch(r"[12]p|\d+(?:\+\d+)?", name):
                minute, name = name, "Autor desconhecido"
            if re.search(r"[()]|\d+-|/|\?", name) and not re.fullmatch(r"[?\s]+", name):
                unstructured(raw, "Evento não analisável fielmente")
                continue
            if own:
                target = name or "Autor desconhecido"
            else:
                if not name or re.fullmatch(r"[?\s]+", name):
                    unstructured(raw, "Marcador desconhecido, não criada pessoa nem falso golo")
                    continue
                target_key = self.resolve(name, epoca, row, "MARCADORES")
                if not target_key:
                    continue
                target = self.plan["identities"][target_key]
            if re.search(r"[()]|\d+-|/|\?", name) or (not own and not valid_title(target)):
                unstructured(raw, "Evento não analisável fielmente")
                continue
            for _ in range(count):
                ordinal += 1
                result.append(call("Golo", jogador=target, minuto=minute, equipa="SC Braga", tipo="Autogolo" if own else ("Penálti" if penalty else "Normal"), ordinal=ordinal))
                if extra:
                    result.append(escape(extra))
        return result

    def cards(self, game: dict, field: str) -> list[str]:
        row, result, ordinal = game["row"], [], 0
        for token in self.event_tokens(row, field):
            raw = token
            note = re.search(r"\((após (?:o |final )?jogo|fim do jogo|no banco)\)", token)
            annotation = note[0] if note else ""
            if note:
                token = token[:note.start()] + token[note.end():]
            token = re.sub(r"\((\d+(?:\+\d+)?)\)", r"\1", token)
            if re.fullmatch(r"\s*\d+(?:\+\d+)?\s*", token):
                self.issue(row, field, f"Minuto sem atribuição inequívoca, conservado em texto: {raw!r}")
                result.append(escape(raw))
                continue
            if "?" in token:
                self.issue(row, field, f"Cartão de atribuição/minuto incerto, conservado em texto: {raw!r}")
                result.append(escape(raw))
                continue
            name, minutes = person_minutes(token)
            # Explicit corpus grammar: Conhé e Chico Faria (após o jogo).
            names = name.split(" e ") if field == "CV" else [name]
            for player in names:
                key = self.resolve(player, game["season"], row, field)
                if not key:
                    continue
                # «Guedes 19 31»: one card per minute for the same player.
                for minute in minutes or [""]:
                    ordinal += 1
                    result.append(call("Cartão", jogador=self.plan["identities"][key], minuto=minute, cor="Amarelo" if field == "CA" else "Vermelho", equipa="SC Braga", ordinal=ordinal))
                if annotation:
                    result.append(escape(annotation))
        return result

    def game_pages(self) -> None:
        for game in self.games:
            row, epoca = game["row"], game["season"]
            data = row["data"]
            competition = COMPETITIONS.get(clean(data["PROVA"]), "")
            if not competition:
                self.issue(row, "PROVA", f"Competição desconhecida: {data['PROVA']!r}", "error")
            location = {"C": "Casa", "F": "Fora", "N": "Neutro"}.get(clean(data["CFN"]), "")
            if not location:
                self.issue(row, "CFN", f"Local casa/fora/neutro desconhecido: {data['CFN']!r}", "error")
            gm, gs = self.number(row, "GM"), self.number(row, "GS")
            if gm and gs:
                expected = "V" if int(gm) > int(gs) else ("D" if int(gm) < int(gs) else "E")
                if clean(data["VED"]) and clean(data["VED"]) != expected:
                    self.issue(row, "VED", "Resultado declarado diverge de GM/GS; valores preservados, não corrigidos automaticamente", "error")
            coach = self.plan["identities"].get(game["coach"], "")
            note1 = clean(data["NOTA1"])
            penalties = re.search(r"\b(\d+-\d+)\s+pen\b", note1)
            body = call("Infobox Jogo", fonte_id=game["id"], data=game["date"], epoca=epoca, competicao=competition,
                        fase=self.phase(clean(data["FASE"])), adversario=clean(data["ADVERSÁRIO"]), local=location,
                        estadio=clean(data["ESTÁDIO"]), golos_braga=gm, golos_adversario=gs,
                        penaltis=penalties[1] if penalties else "", treinador=coach, arbitro=RESEARCH_MARKER.sub("", clean(data["ÁRBITRO"])), assistencia="", tipo="Oficial")
            if data["LOCAL"]:
                body += "\n\nLocalidade: " + escape(clean(data["LOCAL"])) + "."
            if note1:
                body += "\n\nEstado/notas do resultado: " + escape(note1) + "."
            if not game["date"]:
                body += "\n\nData: " + escape(clean(data["DATA"]) or "desconhecida") + "."
            body += "\n\n== Participantes ==\n"
            for key in game["starters"]:
                body += call("Onze", jogador=self.plan["identities"][key], numero="", capitao="") + "\n"
            for ordinal, (previous, substitute, minute) in enumerate(game["subs"], 1):
                if previous:
                    body += call("Substituição", sai=self.plan["identities"][previous], entra=self.plan["identities"][substitute], minuto=minute, ordinal=ordinal) + "\n"
                else:
                    body += call("Participação suplente", jogador=self.plan["identities"][substitute]) + "\n"
                    self.issue(row, "JOGADORES UTILIZADOS", "Suplente conhecido mas substituído desconhecido; não criada substituição fictícia")
            if game["bench"]:
                bench_labels = [link(self.plan["identities"][key]) if key and valid_title(self.plan["identities"][key]) else escape(name) for key, name in game["bench"]]
                body += "\nSuplentes não utilizados: " + ", ".join(bench_labels) + ".\n"
            goals = self.goals(game)
            documented_goals = sum(item.startswith("{{Golo\n") for item in goals)
            if gm != "" and documented_goals != int(gm) and game["id"] != 998:
                qualifier = "Resultado administrativo; os golos conhecidos mantêm-se independentes." if game["id"] in (1482, 1572) else "Lacuna/divergência conservada, sem completar marcadores nem alterar totais."
                self.issue(row, "MARCADORES", f"{documented_goals} golos estruturados e {gm} declarados. {qualifier}")
            if goals:
                body += "\n== Golos documentados ==\n" + "\n".join(goals)
            for field, heading in (("CA", "Cartões amarelos"), ("CV", "Cartões vermelhos")):
                cards = self.cards(game, field)
                if cards:
                    body += "\n\n== " + heading + " ==\n" + "\n".join(cards)
            note = self.sporting_note(row)
            if note:
                body += "\n\n== Notas ==\n" + escape(note)
            self.add_page(game["key"], self.plan["identities"][game["key"]], body, [game["key"]])

    @staticmethod
    def phase(value: str) -> str:
        phases = {"OF": "Oitavos de final", "QF": "Quartos de final", "MF": "Meias-finais", "FG": "Fase de grupos", "FL": "Fase de liga", "PO": "Play-off", "PE": "Pré-eliminatória", "PF": "Pré-fase", "16F": "Dezasseis avos de final", "FR": "Fase regular"}
        parts = value.split(", ")
        base = parts[0]
        if re.fullmatch(r"J\d+", base):
            parts[0] = "Jornada " + base[1:]
        elif re.fullmatch(r"\d+E", base):
            parts[0] = base[:-1] + ".ª eliminatória"
        elif re.fullmatch(r"\d+PE", base):
            parts[0] = base[:-2] + ".ª pré-eliminatória"
        else:
            parts[0] = phases.get(base, base)
        parts = [{"1m": "1.ª mão", "2m": "2.ª mão", "desemp.": "desempate"}.get(part, part) for part in parts]
        return ", ".join(parts)

    def sporting_note(self, row: dict) -> str:
        value = clean(row["data"]["NOTA"])
        if not value:
            return ""
        # Remove only syntactically delimited research markup; mixed historical
        # prose remains visible. Bibliographical commands are not fake citations.
        if re.search(r"Será que|^Ver\s|^FPF:", value, re.IGNORECASE):
            self.issue(row, "NOTA", "Nota de pesquisa omitida; original e proveniência conservados localmente")
            return ""
        value = RESEARCH_MARKER.sub("", value)
        value = re.sub(r"\\footnote\{[^{}]*\}", "", value)
        if "\\cite" in value:
            self.issue(row, "NOTA", "Bibliografia fora de âmbito; nota histórica original preservada localmente")
            return ""
        return clean(value)

    def context_pages(self) -> None:
        for epoca in sorted(self.seasons):
            coaches = sorted({self.plan["identities"][g["coach"]] for g in self.games if g["season"] == epoca and g["coach"]})
            self.plan["identities"]["season:" + epoca] = "Época " + epoca
            body = call("Infobox Época", epoca=epoca, modalidade="Futebol", treinadores=", ".join(coaches), listas="Sim")
            self.add_page("season:" + epoca, "Época " + epoca, body, ["season:" + epoca])
        self.add_page("modality:football", "Futebol", call("Infobox Modalidade", nome="Futebol", wikidata="", listas="Sim"), ["modality:football"])

    def aliases(self) -> None:
        aliases: dict[str, set[str]] = defaultdict(set)
        spellings = {}
        for person in self.people.values():
            alias = person["name"]
            aliases[title_key(alias)].add(self.plan["identities"][person["key"]])
            spellings[title_key(alias)] = alias
        for alias, target in ALIASES.items():
            # Documented misspellings remain lookup-only, not public redirects.
            if alias in {name_key("Samuel Costa"), name_key("Macedo"), name_key("Banza"), name_key("Tiba"), name_key("Gustaf Lagerbielke")}:
                display = {name_key("Samuel Costa"): "Samuel Costa", name_key("Macedo"): "Macedo", name_key("Banza"): "Banza", name_key("Tiba"): "Tiba", name_key("Gustaf Lagerbielke"): "Gustaf Lagerbielke"}[alias]
                for key in self.by_name.get(target, []):
                    aliases[title_key(display)].add(self.plan["identities"][key])
                    spellings[title_key(display)] = display
        for canonical, destinations in sorted(aliases.items()):
            if canonical in self.titles or not valid_title(spellings[canonical]):
                continue
            title = spellings[canonical]
            targets = sorted(destinations)
            if any(not valid_title(target) for target in targets):
                continue
            if len(targets) == 1:
                self.add_page("redirect:" + canonical, title, "#REDIRECT " + link(targets[0]), [], "redirect")
            else:
                self.add_page("disambiguation:" + canonical, title, "Este nome pode designar:\n" + "\n".join("* " + link(target) for target in targets) + "\n[[Categoria:Desambiguação]]", [], "disambiguation")

    def templates(self) -> None:
        paths = sorted(self.templates_dir.glob("*.wiki"))
        if not paths:
            self.issue({"source": "templates", "line": 0}, "directory", "Nenhuma predefinição encontrada", "error")
        for path in paths:
            try:
                raw = path.read_bytes()
                self.plan["inputs"]["templates/" + path.name] = hashlib.sha256(raw).hexdigest()
                self.add_page("template:" + template_title(path.name), template_title(path.name), raw.decode("utf-8-sig"), [], "template")
            except (OSError, UnicodeError, ValueError) as exc:
                self.issue({"source": path.name, "line": 1}, "template", str(exc), "error")

    def build(self) -> dict:
        self.read_sources()
        self.people_sources()
        self.game_sources()
        self.statistics()
        self.identities()
        self.templates()
        self.person_pages()
        self.game_pages()
        self.context_pages()
        self.aliases()
        for (source, field, message), count in sorted(self.gaps.items()):
            self.issue({"source": source, "line": 0}, field, f"{message} ({count} linhas)")
        self.plan["inputs"] = dict(sorted(self.plan["inputs"].items()))
        self.plan["identities"] = dict(sorted(self.plan["identities"].items()))
        order = {"template": 0, "entity": 1, "disambiguation": 2, "redirect": 3}
        self.plan["pages"].sort(key=lambda page: (order[page["kind"]], page["key"]))
        self.plan["issues"].sort(key=lambda item: (item["source"], item["line"], item["field"], item["severity"], item["message"]))
        self.plan["adjustments"].sort(key=lambda item: (item["source"], item["line"]))
        warnings_by_row: dict[tuple[str, int], list[str]] = defaultdict(list)
        for issue in self.plan["issues"]:
            if issue["severity"] == "warning":
                warnings_by_row[(issue["source"], issue["line"])].append(issue["message"])
        rows_by_identity = {key: (person["row"]["source"], person["row"]["line"]) for key, person in self.people.items()}
        rows_by_identity.update({game["key"]: (game["row"]["source"], game["row"]["line"]) for game in self.games})
        for page in self.plan["pages"]:
            page["warnings"] = [message for key in page["source_ids"] if key in rows_by_identity for message in warnings_by_row[rows_by_identity[key]]]
        return self.plan


def build_plan(data_dir: Path, templates_dir: Path) -> dict:
    """Return deterministic version-1 JSON-serializable pages and local findings.

    The operation is read-only. Invalid source data is reported as error issues;
    historical gaps are warnings and archived verbatim, never fabricated facts.
    Callers must refuse publication of plans with errors.
    """
    return Planner(Path(data_dir), Path(templates_dir)).build()
