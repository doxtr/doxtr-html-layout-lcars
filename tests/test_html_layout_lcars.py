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
    assert index_html.count("doxtr-nav.js") == 1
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
    assert 'data-nav-expand="current"' in index_html
    assert 'data-nav-layout="split"' in index_html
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
html_theme_options = {"doxtr_theme_lcars_enable_red_alert": False, "doxtr_theme_lcars_bezel": False, "doxtr_theme_lcars_palette": "picard"}
""",
        encoding="utf-8",
    )
    (src / "index.rst").write_text("Title\n=====\n\nBody.\n", encoding="utf-8")

    _build_sphinx(src, out)
    html = (out / "index.html").read_text(encoding="utf-8")
    assert "data-doxtr-lcars-alert-toggle" not in html
    assert 'data-lcars-bezel="false"' in html
    assert 'data-lcars-palette="picard"' in html
    assert 'data-lcars-red-alert="false"' in html


def test_lcars_sidebar_nav_split_default_and_tree_override(tmp_path: Path) -> None:
    import doxtr_html_layout_lcars

    assert doxtr_html_layout_lcars.__version__ == "0.3.0"

    def _create_lcars_site(name: str, conf_extra: str) -> tuple[Path, Path]:
        src = tmp_path / f"{name}_src"
        out = tmp_path / f"{name}_out"
        (src / "part_a").mkdir(parents=True)
        (src / "part_b").mkdir(parents=True)
        (src / "conf.py").write_text(
            f"""
extensions = ["doxtr_html_layout_lcars"]
html_theme = "doxtr_lcars"
project = "LCARS Nav Spec"
{conf_extra}
""",
            encoding="utf-8",
        )
        (src / "index.rst").write_text(
            """
LCARS Command Manual
====================

.. toctree::
   :maxdepth: 2

   part_a/index
   part_b/index
""",
            encoding="utf-8",
        )
        (src / "part_a" / "index.rst").write_text(
            """
Operations
==========

.. toctree::
   :maxdepth: 2

   telemetry
""",
            encoding="utf-8",
        )
        (src / "part_a" / "telemetry.rst").write_text(
            """
Telemetry Systems
=================

Subspace Relay
--------------

Relay telemetry details.
""",
            encoding="utf-8",
        )
        (src / "part_b" / "index.rst").write_text(
            """
Defense Grid
============

.. toctree::
   :maxdepth: 2

   shields
""",
            encoding="utf-8",
        )
        (src / "part_b" / "shields.rst").write_text(
            """
Shield Protocols
================

Harmonic Modulation
-------------------

Shield modulation details.
""",
            encoding="utf-8",
        )
        _build_sphinx(src, out)
        return src, out

    # 1. Default LCARS mode: navigation_layout="split" + navigation_expand="current"
    _, out_split = _create_lcars_site("split", "")
    part_a_idx = (out_split / "part_a" / "index.html").read_text(encoding="utf-8")
    telemetry_html = (out_split / "part_a" / "telemetry.html").read_text(encoding="utf-8")
    left_match = re.search(r'<aside id="doxtr-sidebar-left"[^>]*>.*?</aside>', telemetry_html, flags=re.DOTALL)
    right_match = re.search(r'<aside id="doxtr-sidebar-right"[^>]*>.*?</aside>', telemetry_html, flags=re.DOTALL)
    assert left_match is not None and right_match is not None

    left_html = left_match.group(0)
    right_html = right_match.group(0)

    # Left sidebar in default split mode renders top-most Parts/Chapters ONLY and highlights Operations
    assert 'data-nav-layout="split"' in left_html
    assert 'data-nav-expand="current"' in left_html
    assert "Operations" in left_html
    assert "Defense Grid" in left_html
    assert "Telemetry Systems" not in left_html
    assert "Subspace Relay" not in left_html
    part_a_li = re.search(r'<li class="([^"]*)"><a[^>]*href="index\.html"', left_html)
    assert part_a_li is not None and "current" in part_a_li.group(1).split()
    part_b_li = re.search(r'<li class="([^"]*)"><a[^>]*href="\.\./part_b/index\.html"', left_html)
    assert part_b_li is not None and "current" not in part_b_li.group(1).split()

    # Right sidebar shows active Part subtree (even on Part landing page part_a/index.html)
    assert 'data-has-right="true"' in part_a_idx
    assert "doxtr-split-nav" in right_html
    assert 'href="index.html"' in right_html
    assert "Telemetry Systems" in right_html
    assert "Subspace Relay" in right_html

    # Mobile drawer retains full tree (not pruned to titles-only/split)
    drawer_match = re.search(r'<dialog[^>]*id="doxtr-mobile-drawer"[^>]*>.*?</dialog>', telemetry_html, flags=re.DOTALL)
    assert drawer_match is not None
    assert "Telemetry Systems" in drawer_match.group(0)
    assert "Subspace Relay" in drawer_match.group(0)

    # 2. Explicit tree override on LCARS restores full collapsible tree (including sections!) on the left
    _, out_tree = _create_lcars_site("tree", 'html_theme_options = {"navigation_layout": "tree"}')
    tree_telemetry = (out_tree / "part_a" / "telemetry.html").read_text(encoding="utf-8")
    tree_left_match = re.search(r'<aside id="doxtr-sidebar-left"[^>]*>.*?</aside>', tree_telemetry, flags=re.DOTALL)
    assert tree_left_match is not None
    tree_left = tree_left_match.group(0)
    assert 'data-nav-layout="tree"' in tree_left
    assert "data-nav-hide-sections" not in tree_left
    assert "Telemetry Systems" in tree_left
    assert "Subspace Relay" in tree_left

    css = (out_split / "_static" / "doxtr-lcars.css").read_text(encoding="utf-8")
    components_idx = css.index("@layer components {")
    components_css = css[components_idx:]

    assert 'nav.doxtr-nav[data-doxtr-sidebar-nav][data-nav-enhanced="true"] li[data-expanded="false"] > ul' in components_css
    assert 'nav.doxtr-nav[data-doxtr-sidebar-nav]:not([data-nav-enhanced="true"])[data-nav-expand="current_subtree"] li:not(.current) > ul' in components_css
    assert ".doxtr-lcars-body .doxtr-sidebar-left .doxtr-nav > ul > li.toctree-l1" in components_css
    assert ".doxtr-lcars-body .doxtr-sidebar-right .doxtr-split-nav" in components_css
    assert ".doxtr-nav-chevron" in components_css
    assert "display: inline-block;" in components_css
    assert "line-height: 1;" in components_css
    # Ensure dead @layer theme sidebar box rules are gone.
    assert ".doxtr-lcars-nav" not in css[:components_idx]


def _assert_css_rule(css: str, pattern: str, expected: tuple[str, ...]) -> None:
    match = re.search(pattern, css, flags=re.DOTALL)
    assert match is not None, f"Missing CSS rule matching {pattern!r}"
    body = match.group(1)
    for snippet in expected:
        assert snippet in body, f"Expected {snippet!r} in rule {pattern!r}, got:\n{body}"


def _assert_left_pill_cap_states(
    css: str,
    *,
    frame_cls: str,
    elbow_cls: str,
    cap_cls: str,
    cap_bg: str,
) -> None:
    # Mobile / default (< 960px): single-column frame, hidden elbow, visible left pill cap.
    _assert_css_rule(css, rf"(?m)^\s{{2}}\.{re.escape(frame_cls)}\s*\{{(.*?)\}}", ("grid-template-columns: minmax(0, 1fr);",))
    _assert_css_rule(css, rf"(?m)^\s{{2}}\.{re.escape(elbow_cls)}\s*\{{(.*?)\}}", ("display: none;",))
    _assert_css_rule(
        css,
        rf"(?m)^\s{{2}}\.{re.escape(cap_cls)}\s*\{{(.*?)\}}",
        ("display: block;", "width: 30px;", f"background-color: {cap_bg};", "border-radius: 999px 0 0 999px;"),
    )

    # Desktop expanded (>= 960px): 280px x 96px elbow shown, left pill cap hidden.
    _assert_css_rule(
        css,
        rf'html:not\(\[data-doxtr-left-collapsed="true"\]\)\s+\.{re.escape(frame_cls)}\s*\{{(.*?)\}}',
        ("grid-template-columns: 280px minmax(0, 1fr);",),
    )
    _assert_css_rule(
        css,
        rf'html:not\(\[data-doxtr-left-collapsed="true"\]\)\s+\.{re.escape(elbow_cls)}\s*\{{(.*?)\}}',
        ("display: block;", "width: 280px;", "height: 96px;"),
    )
    _assert_css_rule(
        css,
        rf'html:not\(\[data-doxtr-left-collapsed="true"\]\)\s+\.{re.escape(cap_cls)}\s*\{{(.*?)\}}',
        ("display: none;",),
    )

    # Desktop collapsed and desktop no-nav (>= 960px): elbow hidden, left pill cap shown.
    for prefix in (
        r'html\[data-doxtr-left-collapsed="true"\]',
        r'body:has\(\.doxtr-shell\[data-has-left="false"\]\)',
    ):
        _assert_css_rule(css, rf"{prefix}\s+\.{re.escape(frame_cls)}\s*\{{(.*?)\}}", ("grid-template-columns: minmax(0, 1fr);",))
        _assert_css_rule(css, rf"{prefix}\s+\.{re.escape(elbow_cls)}\s*\{{(.*?)\}}", ("display: none;",))
        _assert_css_rule(css, rf"{prefix}\s+\.{re.escape(cap_cls)}\s*\{{(.*?)\}}", ("display: block;",))


def test_lcars_collapsed_left_sidebar_uses_left_pill_cap(tmp_path: Path) -> None:
    src = tmp_path / "src"
    out = tmp_path / "out"
    src.mkdir()

    (src / "conf.py").write_text(
        """
extensions = ["doxtr_html_layout_lcars"]
html_theme = "doxtr_lcars"
project = "Collapsed Pill Spec"
""",
        encoding="utf-8",
    )
    (src / "index.rst").write_text("LCARS Root\n==========\n\nBody.\n", encoding="utf-8")

    _build_sphinx(src, out)

    html = (out / "index.html").read_text(encoding="utf-8")
    top_bars_match = re.search(
        r'<div class="doxtr-lcars-top-bars">(.*?)</div>\s*<div class="doxtr-header-inner',
        html,
        flags=re.DOTALL,
    )
    assert top_bars_match is not None
    top_bars_html = top_bars_match.group(1)
    left_cap_marker = '<div class="doxtr-lcars-bar-cap-left" aria-hidden="true"></div>'
    right_cap_marker = '<div class="doxtr-lcars-bar-cap" aria-hidden="true"></div>'
    assert left_cap_marker in top_bars_html
    assert right_cap_marker in top_bars_html
    assert top_bars_html.index(left_cap_marker) < top_bars_html.index("doxtr-lcars-bar-brand")
    assert top_bars_html.index("doxtr-lcars-bar-brand") < top_bars_html.index(right_cap_marker)
    assert 'class="doxtr-lcars-elbow-tl-wrap"' in html
    assert 'viewBox="0 0 280 96"' in html

    css = (out / "_static" / "doxtr-lcars.css").read_text(encoding="utf-8")
    _assert_left_pill_cap_states(
        css,
        frame_cls="doxtr-lcars-top-frame",
        elbow_cls="doxtr-lcars-elbow-tl-wrap",
        cap_cls="doxtr-lcars-bar-cap-left",
        cap_bg="var(--dd-primary)",
    )


def test_lcars_collapsed_left_sidebar_footer_uses_left_pill_cap(tmp_path: Path) -> None:
    src = tmp_path / "src"
    out = tmp_path / "out"
    src.mkdir()

    (src / "conf.py").write_text(
        """
extensions = ["doxtr_html_layout_lcars"]
html_theme = "doxtr_lcars"
project = "Collapsed Footer Pill Spec"
""",
        encoding="utf-8",
    )
    (src / "index.rst").write_text("LCARS Footer\n============\n\nBody.\n", encoding="utf-8")

    _build_sphinx(src, out)

    html = (out / "index.html").read_text(encoding="utf-8")
    bottom_bars_match = re.search(
        r'<div class="doxtr-lcars-bottom-bars" aria-hidden="true">(.*?)</div>\s*</div>\s*</div>\s*</footer>',
        html,
        flags=re.DOTALL,
    )
    assert bottom_bars_match is not None
    bottom_bars_html = bottom_bars_match.group(1)
    left_cap_marker = '<div class="doxtr-lcars-bottom-cap-left" aria-hidden="true"></div>'
    right_cap_marker = '<div class="doxtr-lcars-bottom-cap">SEC-47</div>'
    assert left_cap_marker in bottom_bars_html
    assert right_cap_marker in bottom_bars_html
    assert bottom_bars_html.index(left_cap_marker) < bottom_bars_html.index("doxtr-lcars-bottom-seg-1")
    assert bottom_bars_html.index("doxtr-lcars-bottom-seg-1") < bottom_bars_html.index(right_cap_marker)
    assert 'class="doxtr-lcars-elbow-bl-wrap"' in html
    assert 'viewBox="0 0 280 96"' in html

    css = (out / "_static" / "doxtr-lcars.css").read_text(encoding="utf-8")
    _assert_left_pill_cap_states(
        css,
        frame_cls="doxtr-lcars-bottom-frame",
        elbow_cls="doxtr-lcars-elbow-bl-wrap",
        cap_cls="doxtr-lcars-bottom-cap-left",
        cap_bg="var(--dd-secondary)",
    )


def test_lcars_single_lightbox_max_zoom_and_styling(tmp_path: Path) -> None:
    src = tmp_path / "lb_src"
    out = tmp_path / "lb_out"
    src.mkdir()
    (src / "conf.py").write_text(
        'extensions = ["doxtr_html_layout_lcars"]\nhtml_theme = "doxtr_lcars"\nproject = "LCARS LB"\n',
        encoding="utf-8",
    )
    (src / "index.rst").write_text("Home\n====\n\nBody.\n", encoding="utf-8")

    _build_sphinx(src, out)
    html = (out / "index.html").read_text(encoding="utf-8")
    lcars_css = (out / "_static" / "doxtr-lcars.css").read_text(encoding="utf-8")

    assert html.count('id="doxtr-lightbox"') == 1
    assert html.count("doxtr-lightbox.js") == 1
    assert 'data-doxtr-lightbox-max-zoom="800"' in html
    assert "doxtr-lcars-lightbox" in html
    assert "dialog.doxtr-lcars-lightbox" in lcars_css

