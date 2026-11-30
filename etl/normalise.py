"""Loss-aware normalization and lexical grammar for the WRB CSV export."""
from __future__ import annotations

import calendar
from datetime import date
from decimal import Decimal, InvalidOperation
import re
import unicodedata


class SourceValueError(ValueError):
    """A value cannot be interpreted without an editorial decision."""


def clean(value: str) -> str:
    return " ".join(unicodedata.normalize("NFC", value).split())


def name_key(value: str) -> str:
    value = unicodedata.normalize("NFKC", value).translate(str.maketrans(
        {"ł": "l", "ø": "o", "đ": "d", "ı": "i", "ß": "ss", "Ł": "L", "Ø": "O", "Đ": "D"}))
    value = unicodedata.normalize("NFKD", value).lower()
    return re.sub("[^a-z0-9]", "", value)


def integer(value: str, *, negative: bool = False) -> str:
    value = clean(value)
    if value in ("", "-", "?", "??"):
        return ""
    try:
        number = Decimal(value)
    except InvalidOperation as exc:
        raise SourceValueError(f"Número integral inválido: {value!r}") from exc
    if not number.is_finite() or number != number.to_integral_value() or (number < 0 and not negative):
        raise SourceValueError(f"Número integral inválido: {value!r}")
    return str(int(number))


def season(value: str) -> str:
    match = re.fullmatch(r"(\d{4})[/-](\d{2}|\d{4})", clean(value))
    if not match:
        raise SourceValueError(f"Época singular inválida: {value!r}")
    start = int(match[1])
    end = int(match[2])
    if end != (start + 1 if len(match[2]) == 4 else (start + 1) % 100):
        raise SourceValueError(f"Época singular não consecutiva: {value!r}")
    return f"{start:04d}-{(start + 1) % 100:02d}"


def career_season_hints(value: str) -> tuple[set[str], list[str]]:
    """Reverse the documented Excel AAAA/AA division, for verification only."""
    raw = clean(value)
    if not re.fullmatch(r"\d+(?:\.\d+)?", raw):
        return season_hints(raw)
    number = Decimal(raw)
    candidates = []
    if number > 0:
        tolerance = max(Decimal("1e-13"), abs(number) * Decimal("1e-13"))
        for year in range(1900, 2031):
            denominator = int((Decimal(year) / number).to_integral_value())
            if 1 <= denominator <= 2030 and abs(Decimal(year) / denominator - number) <= tolerance:
                end = denominator if denominator >= 100 else year // 100 * 100 + denominator
                if end <= year:
                    end += 100
                if end > year and end - year <= 100:
                    candidates.append((year, denominator))
    if len(candidates) != 1:
        return set(), [f"Quociente de épocas sem reconstrução única: {raw!r}"]
    year, denominator = candidates[0]
    reconstructed = f"{year}/{denominator:02d}"
    hints, warnings = season_hints(reconstructed)
    return hints, [f"Quociente Excel {raw!r} reconstruído apenas para verificação: {reconstructed}"] + warnings


def season_hints(value: str) -> tuple[set[str], list[str]]:
    """Interpret Bio hints only; a vertical bar never fills its unknown gap."""
    result: set[str] = set()
    warnings: list[str] = []
    for token in clean(value).split(","):
        token = token.strip()
        if not token:
            continue
        match = re.fullmatch(r"(\d{4})([/|\-])(\d{2}|\d{4})", token)
        if not match:
            warnings.append(f"Resumo de épocas não interpretado: {token!r}")
            continue
        start, sep = int(match[1]), match[2]
        end = int(match[3])
        if len(match[3]) == 2:
            end += start // 100 * 100
            if end <= start:
                end += 100
        if end <= start or end - start > 100:
            warnings.append(f"Limites de épocas inválidos: {token!r}")
            continue
        if sep == "|":
            years = {start, end - 1}
            warnings.append(f"Intervalo com interrupção: {token!r}; só os limites são conhecidos")
        else:
            years = range(start, end)
            if sep == "/" and end != start + 1:
                warnings.append(f"Notação não canónica interpretada como intervalo para resolução: {token!r}")
        result.update(f"{year:04d}-{(year + 1) % 100:02d}" for year in years if year <= 2025)
    return result, warnings


MONTHS = ("", "janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro")


def historical_date(value: str, *, circa_1906: bool = False) -> tuple[str, str, list[str]]:
    """Return Cargo date, display override, and explicit normalization warnings."""
    value = clean(value)
    if not value:
        return "", "", []
    if value.endswith(" 00:00:00"):
        value = value[:-9]
    if circa_1906 and value == "1906":
        return "", "c. 1906", ["Nascimento aproximado c. 1906 conforme decisão WRB"]
    if value == "morreu":
        return "", "falecido (data desconhecida)", []
    match = re.fullmatch(r"morreu (\d{4})\?", value)
    if match:
        return "", f"falecido, provavelmente em {match[1]}", []
    match = re.fullmatch(r">(\d{4})-(\d{2})", value)
    if match and 1 <= int(match[2]) <= 12:
        return "", f"depois de {MONTHS[int(match[2])]} de {match[1]}", []
    match = re.fullmatch(r"(\d{4})-(\d{2})-(\?\?|00)", value)
    if match and 1 <= int(match[2]) <= 12:
        return value[:7], f"{MONTHS[int(match[2])]} de {match[1]}", (["Dia zero conservado com precisão de mês; original no manifesto"] if match[3] == "00" else [])
    canonical = value.replace("/", "-")
    try:
        if re.fullmatch(r"\d{4}", canonical) and int(canonical) > 0:
            return canonical, "", []
        if re.fullmatch(r"\d{4}-\d{2}", canonical):
            calendar.monthrange(int(canonical[:4]), int(canonical[5:]))
            return canonical, "", []
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", canonical):
            date.fromisoformat(canonical)
            return canonical, "", []
    except ValueError:
        pass
    return "", value, [f"Data não representável fielmente em Cargo Date: {value!r}"]


def split_outside(value: str, separators: str = ",") -> list[str]:
    """Split only balanced top-level separators; malformed input is not repaired."""
    depth, start = 0, 0
    parts: list[str] = []
    for index, char in enumerate(value):
        if char == "(":
            depth += 1
        elif char == ")":
            depth -= 1
            if depth < 0:
                raise SourceValueError("Parêntese de fecho sem abertura")
        elif char in separators and depth == 0:
            if value[start:index].strip():
                parts.append(value[start:index].strip())
            start = index + 1
    if depth:
        raise SourceValueError("Parêntese por fechar; corrigir fonte com proveniência")
    if value[start:].strip():
        parts.append(value[start:].strip())
    return parts


MINUTE = r"(?:\d{1,3}(?:\+\d{1,2})?|[12]p|\?\?)"


def person_minutes(value: str) -> tuple[str, list[str]]:
    """Split ``Name M1 [M2…]``; several minutes are several events of one person."""
    value = clean(value).replace("@", "")
    value = re.sub(r"\s*[‘’']+$", "", value)

    if value == "Rui Correia85":
        return "Rui Correia", ["85"]
    minutes: list[str] = []
    while True:
        match = re.fullmatch(rf"(.+?)\s+({MINUTE})[’']?", value)
        if not match or not match[1].strip():
            return value, minutes
        minutes.insert(0, match[2])
        value = match[1].strip()


def person_minute(value: str) -> tuple[str, str]:
    """Lineup form: at most one minute; anything else stays in the name and fails resolution."""
    name, minutes = person_minutes(value)
    if len(minutes) > 1:
        return clean(value).replace("@", ""), ""
    return name, minutes[0] if minutes else ""
