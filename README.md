# UI catalog

Find an existing UI component, effect or animation before you build one.

**[Open the catalog](https://untopic.github.io/ui-catalog/)**

One search covers 48 libraries and more than 5,400 components, from shadcn/ui and Magic UI to WebGPU shaders. Every entry has a description, a thumbnail, a link, and a free or paid label where the source says which. Many also have an install command you can copy.

![The catalog page: a large search field, filters, categories on the left and component cards with previews on the right](docs/screenshot.png)

## Use it

There is nothing to install. Use the live site, or download or clone this repository for the rest:

| You want to | Do this |
|---|---|
| Browse and search | Open the [live site](https://untopic.github.io/ui-catalog/), or `index.html` in a browser |
| Read the list of libraries | Open [CATALOG.md](CATALOG.md) |
| Search from a terminal | Run the command below (needs Node 20 or later) |
| Let a coding agent search | Point it at [AGENTS.md](AGENTS.md), or add the skill |

```bash
node scripts/search.mjs "text reveal on scroll" --free
```

Add `--libraries` to search whole libraries, `--library <id>` to stay inside one, `--json` for structured output, or `--help` for everything else.

## What's inside

- **Component libraries**, including AI chat, animated and design system kits
- **Motion and effects**: text, scroll, cursor, transitions, shaders and sound
- **Blocks and templates**: heroes, pricing, dashboards and other page sections
- **References** that define or show a component, without code

About 1,300 components show a real preview, loaded from the library's own site as you browse. The rest show a simple drawing of their category, and so does everything when you are offline.

Some libraries, such as ReUI and Osmo, are listed as a link only because their sites restrict automated collection.

Component entries are a snapshot. Check the linked page for the current price, licence and install steps.

## Add the skill to Claude Code

From the repository folder:

```bash
mkdir -p ~/.claude/skills && ln -s "$PWD/skills/find-ui-component" ~/.claude/skills/
```

The skill expects the catalog at `~/Claude/UI catalog`. If yours is somewhere else, change that path in [SKILL.md](skills/find-ui-component/SKILL.md).

## Update or add a library

```bash
npm run harvest   # import components again from each library
npm run build     # rebuild CATALOG.md and the page data
npm run check     # test the links
npm test
```

If a site fails during `harvest`, its existing entries are kept. To add a library, follow the steps in [AGENTS.md](AGENTS.md#add-a-library). Check the site's terms before importing from it.

## Licence and credits

The code in this repository is available under the [MIT License](LICENSE). That does not cover the third-party content and font described below.

This catalog stores names, links, install commands, short descriptions and links to preview images. It holds no component code or copies of the images. Names and component descriptions come from each library and belong to their owners. Each library's own licence applies to its code. If you own a library listed here and want an entry changed or removed, open an issue.

The page uses the [Global Currency Sans](https://untopic.github.io/global-currency-sans/) typeface, under the [SIL Open Font License](fonts/OFL.txt).
