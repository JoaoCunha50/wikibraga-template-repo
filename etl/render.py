"""Wikitext rendering; source strings never acquire executable wiki syntax."""
from __future__ import annotations

import re
import unicodedata


TEMPLATE_EXCEPTIONS = {
    "Predefinição_Infobox_Jogo_resultado.wiki": "Infobox Jogo/resultado",
    "Predefinição_Infobox_Presidente_caixa.wiki": "Infobox Presidente/caixa",
    "Predefinição_Infobox_Época_listas.wiki": "Infobox Época/listas",
    "Predefinição_Ligar_lista_separador.wiki": "Ligar lista/separador",
    "Predefinição_Navbox_Épocas_nome.wiki": "Navbox Épocas/nome",
}


def template_title(filename: str) -> str:
    if filename in TEMPLATE_EXCEPTIONS:
        return "Predefinição:" + TEMPLATE_EXCEPTIONS[filename]
    if not filename.startswith("Predefinição_") or not filename.endswith(".wiki"):
        raise ValueError(f"Nome de ficheiro de predefinição inválido: {filename!r}")
    return "Predefinição:" + filename[len("Predefinição_"):-5].replace("_", " ")


def escape(value: object) -> str:
    value = str(value)
    replacements = {"&": "&amp;", "<": "&lt;", ">": "&gt;", "|": "&#124;", "{": "&#123;", "}": "&#125;", "[": "&#91;", "]": "&#93;", "'": "&#39;", "\n": "&#10;", "\r": "&#13;"}
    return "".join(replacements.get(char, char) for char in value)


def call(template: str, **parameters: object) -> str:
    return "{{" + template + "\n" + "\n".join(f"|{key}={escape(value)}" for key, value in parameters.items()) + "\n}}"


def title_key(title: str) -> str:
    title = unicodedata.normalize("NFC", re.sub(r"[ _]+", " ", title).strip())
    namespace, separator, local = title.partition(":")
    if separator:
        return namespace.casefold() + ":" + local[:1].upper() + local[1:]
    return title[:1].upper() + title[1:]


def valid_title(title: str) -> bool:
    return bool(title.strip()) and not any(char in title for char in "#<>[]{}|\n\r") and not any(ord(char) < 32 for char in title) and len(title.encode("utf-8")) <= 255


def link(title: str, label: str | None = None) -> str:
    if not valid_title(title):
        raise ValueError(f"Título MediaWiki inválido: {title!r}")
    return "[[" + title + ("|" + escape(label) if label is not None else "") + "]]"
