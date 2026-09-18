# Listing polish notes (0.2.0 About / description)

## Root cause of the wrong About text

The live About sidebar on https://community.obsidian.md/plugins/formatted-chinese:

> Romanize and translate Chinese text inline using Jyutping, Yale (tone numbers) or pinyin… requires an account and API key…

is the **Community directory short description** managed in the developer dashboard (**Edit listing**). It was set when the plugin required a key (0.1.x) and was never updated for 0.2.0.

It is **not** driven by:

- current `README.md` (already says no account needed)
- current `manifest.json` (before this branch: no key wording either)
- `obsidianmd/obsidian-releases` `community-plugins.json` (already key-optional; drives in-app search)

## Exact new `manifest.json` description

```
Cantonese-first Jyutping, Yale, or pinyin study layouts with translation. Works without an API key; optional free key raises limits. Text is sent to FormattedChinese.com.
```

## Exact proposed dashboard About / short description

Paste into community.obsidian.md → Edit listing (short description / About):

```
Cantonese-first Chinese study sheets in your notes: Jyutping, Yale, or pinyin with a bilingual layout (Mandarin too). No account or API key needed to start — same free daily allowance as the website; an optional free key raises the limit. When you run a command, selected text is sent to formattedchinese.com for processing.
```

If the field is strictly one short line, use:

```
Cantonese-first Jyutping/Yale/pinyin study layouts with translation. No API key needed to start; optional free key raises limits. Text is sent to FormattedChinese.com.
```

## community-plugins.json PR (optional — do not open until Matteo says go)

Not required to fix the website About. Optional so in-app search matches the new manifest line.

**Title:** Update Formatted Chinese description (no API key required)

**Body:**
```
Updates the description for `formatted-chinese` to match manifest.json after 0.2.0.

Since 0.2.0 the plugin works with no account and no API key (same free daily allowance as the website; API key optional for higher limits). Description now leads with Cantonese/Jyutping focus and states that clearly.

No other fields changed.
```

## Also fixed in this branch

- Settings **Account** heading in `src/main.ts` / `main.js` still implied a key was required; now matches optional-key behavior. Needs a **new GitHub release** for the UI string to reach installed users; dashboard About does not.

## Screenshots

Repo has **no** screenshot assets. Obsidian Edit listing allows:

- up to 5 desktop images at **1200×800**
- up to 5 mobile images at **900×1600**
- JPEG / PNG / WebP, ≤5 MB each

Suggested captures: Format selection result (stacked Jyutping), second layout/romanization, Settings with empty optional API key, Format entire note.

## Version

Left at **0.2.0**. Bump only if/when releasing the settings copy + manifest description via GitHub release.
