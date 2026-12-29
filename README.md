# UI catalog

UI components, effects and animations from multiple libraries in one search. Updates every month.

**[Open the catalog](https://untopic.github.io/ui-catalog/)**

One search covers 46 libraries and more than 5,000 components, from shadcn/ui and Magic UI to WebGPU shaders. Every component has a description, a link, and a preview image or icon. About 3,200 are free, 1,900 are paid, and the rest say to check the price. About 4,300 have an install command.

![The catalog page: a large search field, filters, categories on the left and component cards with previews on the right](docs/screenshot.png)

## Use it

The [live site](https://untopic.github.io/ui-catalog/) needs no setup. Press `/` to jump to the search, then filter by category, framework, library, motion or free only, and choose how to sort. More results load as you scroll.

To use it offline, download it:

```bash
git clone https://github.com/untopic/ui-catalog.git "$HOME/Claude/UI catalog"
```

There are no packages to install.

| You want to | Do this |
|---|---|
| Browse and search offline | Open `index.html` in a browser |
| Read the list of libraries | Open [CATALOG.md](CATALOG.md) |
| Search from a terminal | Run the command below (needs Node 20 or later) |
| Let a coding agent search | See [Use it with a coding agent](#use-it-with-a-coding-agent) |

```bash
node scripts/search.mjs "text reveal on scroll" --free
```

Add `--framework vue` to filter by framework, `--motion` or `--static` for how it behaves, `--libraries` to search whole libraries, `--library <id>` to stay inside one, `--json` for structured output, or `--help` for everything else.

## What's inside

- **Component libraries**, including AI chat, animated and design system kits
- **Motion and effects**: text, scroll, cursor, transitions, shaders and sound
- **Blocks and templates**: heroes, pricing, dashboards and other page sections
- **References** that define or show a component, without code

About 1,300 components show a real preview. The rest show an icon for their category.

Twelve libraries are listed as a link only. For ReUI, shadcn.io, Annnimate, Liveblocks and Osmo, that is because their sites restrict automated collection.

Component entries are refreshed on the 1st of each month. Check the linked page for the current price, licence and install steps.

## Use it with a coding agent

Any agent that can run commands can search the catalog without downloading it first (needs Node 20 or later):

```bash
npx -y github:untopic/ui-catalog "text reveal on scroll" --free
```

To add the skill to Claude Code:

```bash
curl -fsSL --create-dirs -o ~/.claude/skills/find-ui-component/SKILL.md https://untopic.github.io/ui-catalog/skills/find-ui-component/SKILL.md
```

Then ask for something like "find me a free text reveal animation". The skill searches your copy in `~/Claude/UI catalog` if you have one, and uses the command above if not.

Agents that visit the site can start at [llms.txt](https://untopic.github.io/ui-catalog/llms.txt).

## Update or add a library

```bash
npm run harvest   # import components again from each library
npm run build     # rebuild CATALOG.md and the page data
npm run check     # test the links
npm test
```

If a site fails during `harvest`, or suddenly loses a large share of its components, its existing entries are kept. The live site updates when changes reach the `main` branch.

A [monthly job](.github/workflows/update.yml) does this import on GitHub and publishes the result if the tests pass. It does not add libraries or change the hand-written entries. To run it sooner, use **Run workflow** on its [Actions page](https://github.com/untopic/ui-catalog/actions/workflows/update.yml).

Some common components come without a description. Those use our own, from [definitions.json](data/definitions.json).

To add a library, follow the steps in [AGENTS.md](AGENTS.md#add-a-library). Check the site's terms before importing from it.

## Privacy

The site has no tracking or cookies. Your light or dark choice is saved in your browser. Preview images load from each library's own site, so those sites receive a normal image request from you.

## Licence and credits

The code in this repository is available under the [MIT License](LICENSE). That does not cover the third-party content, fonts and icons described below.

This catalog stores names, links, install commands, short descriptions and links to preview images. It holds no component code or copies of the images. Names and most component descriptions come from each library and belong to their owners. Each library's own licence applies to its code. If you own a library listed here and want an entry changed or removed, open an issue.

The page uses the [Geist and Geist Mono](https://github.com/vercel/geist-font) typefaces, under the [SIL Open Font License](fonts/OFL.txt). Components without a preview show a [Lucide](https://lucide.dev) icon, under [its licence](LUCIDE-LICENSE.txt).
