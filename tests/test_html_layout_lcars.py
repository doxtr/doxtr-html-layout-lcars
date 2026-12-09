"""Integration tests for doxtr-html-layout-lcars, search index, and Red Alert UI."""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest
from sphinx.application import Sphinx

from doxtr_theme_core import get_contrast_ratio


def _build_sphinx(srcdir: Path, outdir: Path) -> Sphinx:
    app = Sphinx(
        srcdir=str(srcdir),
        confdir=str(srcdir),
        outdir=str(outdir),
        doctreedir=str(outdir.parent / "doctrees"),
        buildername="html",
        freshenv=True,
    )
    app.build()
    return app


def test_lcars_html_layout_standalone_tokens_nav_and_search(tmp_path: Path) -> None:
    src = tmp_path / "src"
    out = tmp_path / "out"
    src.mkdir()

    (src / "conf.py").write_text(
        """
extensions = ["doxtr_html_layout_lcars"]
html_theme = "doxtr_lcars"
project = "LCARS Docs"
html_theme_options = {
    "repo_url": "https://github.com/doxtr/dox",
}
""",
        encoding="utf-8",
    )
    (src / "index.rst").write_text(
        """
LCARS Manual
============

.. toctree::
   :maxdepth: 2

   telemetry
   shields
""",
        encoding="utf-8",
    )
    (src / "telemetry.rst").write_text(
        """
Telemetry Systems
=================

Subspace Relay
--------------

König calibrated the subspace relay across Straße sectors and Café arrays.

.. note::

   Verify sensor calibration before engaging warp core.
""",
        encoding="utf-8",
    )
    (src / "shields.rst").write_text(
        """
Shield Protocols
================

.. code-block:: python

   def shield_mod(freq: int = 47) -> int:
       return freq * 10
""",
        encoding="utf-8",
    )

    _build_sphinx(src, out)

    index_html = (out / "index.html").read_text(encoding="utf-8")
    assert index_html.count("doxtr-lcars.css") == 1
    assert "doxtr-tokens.css" in index_html
    assert "doxtr-core.css" in index_html
    assert "doxtr-lcars.js" in index_html
    assert "doxtr-search-index.js" in index_html
    assert index_html.index("doxtr-search-index.js") < index_html.index("doxtr-search.js")

    assert "LCARS Docs" in index_html
    assert 'data-doxtr-theme-shortcut="t"' in index_html
    assert 'data-doxtr-search-shortcut="/"' in index_html
    assert "data-doxtr-social-menu" in index_html
    assert "data-doxtr-lcars-alert-toggle" in index_html
    assert "doxtr-announcement" not in index_html
    assert 'data-nav-expand="current_subtree"' in index_html
    assert 'viewBox="0 0 280 96"' in index_html

    lcars_css = (out / "_static" / "doxtr-lcars.css").read_text(encoding="utf-8")
    assert "in oklch" not in lcars_css.lower()
    assert "--lcars-spine-w: 220px;" in lcars_css

    search_json = json.loads((out / "_static" / "doxtr-search-index.json").read_text(encoding="utf-8"))
    assert "konig" in search_json["postings"]
    assert "koenig" in search_json["postings"]
    assert "strasse" in search_json["postings"]
    assert "cafe" in search_json["postings"]
    assert (out / "_static" / "doxtr-search-index.js").is_file()


def test_lcars_html_with_lcars_brand_theme_and_wcag_aa(tmp_path: Path) -> None:
    pytest.importorskip("doxtr_theme_lcars")

    src = tmp_path / "src"
    out = tmp_path / "out"
    src.mkdir()

    (src / "conf.py").write_text(
        """
extensions = ["doxtr_theme_lcars"]
project = "Starfleet LCARS Docs"
html_context = {"doxtr_xlink_global_search": True}
html_theme_options = {"announcement_banner": "STARDATE 2026.12 // ONLINE"}
""",
        encoding="utf-8",
    )
    (src / "index.rst").write_text(
        """
System Overview
===============

Welcome to LCARS.
""",
        encoding="utf-8",
    )

    app = _build_sphinx(src, out)
    assert app.config.html_theme == "doxtr_lcars"
    assert app.config.doxtr_active_brand == "lcars"

    html = (out / "index.html").read_text(encoding="utf-8")
    assert "STARDATE 2026.12 // ONLINE" in html
    assert "doxtr-announcement" in html
    assert "data-doxtr-open-xlink-search" in html
    assert 'data-doxtr-brand="lcars"' in html

    tokens_css = (out / "_static" / "doxtr-tokens.css").read_text(encoding="utf-8")
    assert "#FF9C33" in tokens_css
    assert "#CC99FF" in tokens_css
    assert "Antonio" in tokens_css

    dark_match = re.search(
        r"@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{(.*?)\}",
        tokens_css,
        re.DOTALL,
    )
    assert dark_match is not None
    dd = dict(re.findall(r"(--dd-[a-z0-9-]+)\s*:\s*([^;]+);", dark_match.group(1)))
    assert get_contrast_ratio(dd["--dd-on-primary"], dd["--dd-primary"]) >= 4.5
    assert get_contrast_ratio(dd["--dd-text"], dd["--dd-bg"]) >= 7.0
    assert get_contrast_ratio(dd["--dd-secondary"], dd["--dd-bg"]) >= 7.0


def test_lcars_can_disable_red_alert_and_use_short_alias(tmp_path: Path) -> None:
    src = tmp_path / "src"
    out = tmp_path / "out"
    src.mkdir()

    (src / "conf.py").write_text(
        """
extensions = ["doxtr_html_layout_lcars"]
html_theme = "lcars"
project = "Calm LCARS"
html_theme_options = {"enable_red_alert": False, "lcars_bezel": False}
""",
        encoding="utf-8",
    )
    (src / "index.rst").write_text("Title\n=====\n\nBody.\n", encoding="utf-8")

    _build_sphinx(src, out)
    html = (out / "index.html").read_text(encoding="utf-8")
    assert "data-doxtr-lcars-alert-toggle" not in html
    assert 'data-lcars-bezel="false"' in html
    assert 'data-lcars-red-alert="false"' in html
