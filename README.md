# Formatted Chinese (Obsidian plugin)

Thin Obsidian client for [FormattedChinese.com](https://formattedchinese.com) `/v1` API.

## Install (manual)

1. Download the latest release zip (or clone this repo and run `npm install && npm run build`).
2. Copy into your vault:

```text
<vault>/.obsidian/plugins/formatted-chinese/
  main.js
  manifest.json
```

3. Enable **Formatted Chinese** under Settings → Community plugins.
4. Paste an API key from https://formattedchinese.com/account (`fc_live_…`).

## Install (BRAT)

1. Install [BRAT](https://github.com/TfTHacker/obsidian42-brat).
2. Add this repository URL in BRAT.
3. Enable the plugin and add your API key.

## Commands

| Command | Action |
|---------|--------|
| Formatted Chinese: Format selection | Selection → `/v1` preview → replace with plain text |
| Formatted Chinese: Format entire note | Whole note same way |

## Develop

```bash
npm install
npm run dev    # watch build
npm run build  # production main.js
```

## Related

- Product site: https://formattedchinese.com
