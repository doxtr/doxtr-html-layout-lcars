# doxtr-html-layout-lcars

Star Trek PADD / LCARS HTML5 Sphinx layout built on `doxtr-html-layout-core`.

## Usage

Either install alongside `doxtr-theme-lcars` (`extensions = ["doxtr_theme_lcars"]`) or load standalone in `conf.py`:

```python
extensions = ["doxtr_html_layout_lcars"]
html_theme = "doxtr_lcars"
```

Theme options in `html_theme_options`:
- `doxtr_theme_lcars_bezel` (`true` / `false`): Enable the beveled metallic PADD chassis frame around the reading screen.
- `doxtr_theme_lcars_palette` (`classic` / `picard`): Switch dark palette variant between Classic TNG amber/lilac and Picard tactical navy/gold.
- `doxtr_theme_lcars_enable_red_alert` (`true` / `false`): Enable the Red Alert toggle button and `redalert` keyboard Easter egg.
- `navigation_layout` (`split` default / `tree`): Show top-most Parts/Chapters in the left spine and grouped sections in the right rail (`split`), or a unified tree on the left (`tree`).
- `navigation_expand` (`current` default / `current_subtree` / `all`): Control progressive branch expansion in collapsible navigation rails.
