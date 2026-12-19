# Guides as data

Every guide page is built from one YAML file in this folder. You only fill in data; the layout,
table of contents, email gate, terminal and Claude Code windows, PDF and checks come from the site.

```bash
pnpm new:guide "Title" --slug my-guide   # creates guides/my-guide.yaml from _template.yaml (as a draft)
pnpm guide:build my-guide                # writes src/content/guides/<date>-my-guide.mdx
pnpm dev                                 # preview at /guides/my-guide/ (set draft: false to see it)
pnpm pdf my-guide --upload               # printable PDF for subscribers
pnpm guide:check                         # CI: fails if a page is out of date with its YAML
```

Never edit the generated `.mdx`; it starts with a note saying which YAML it came from.

## Page structure

| Field                                                    | What it becomes                                                            |
| -------------------------------------------------------- | -------------------------------------------------------------------------- |
| `title`, `summary`, `lead`, `inside`, `starter`, `links` | the top of the page (same as before)                                       |
| `quickStart`                                             | the free "Quick Start" section                                             |
| `steps`                                                  | "STEP n. Title: N min" sections behind the email gate (`minutes` required) |
| `extras`                                                 | extra sections after the steps, in the order you list them                 |
| `officialLinks`                                          | the "Official links" list at the end                                       |
| `draft`                                                  | `true` keeps the page off the site                                         |

## Blocks

Each item in `quickStart` or in a section's `blocks` is exactly one of these:

| Block          | Example                                     | Renders as                                 |
| -------------- | ------------------------------------------- | ------------------------------------------ |
| `text`         | `- text: 'Run **this** with `npx`.'`        | a paragraph (inline Markdown)              |
| `terminal`     | `- terminal: \|` + one command per line     | a terminal window, `$` before each command |
| `claude`       | `- claude: '/court <your idea>'`            | a Claude Code window                       |
| `chatgpt`      | `- chatgpt: 'prompt'`                       | a ChatGPT prompt card                      |
| `prompt`       | `- prompt: 'prompt'`                        | a generic prompt card                      |
| `list`         | `- list: ['one', 'two']`                    | a bullet list                              |
| `numbered`     | `- numbered: ['one', 'two']`                | a numbered list                            |
| `table`        | `- table: { head: [...], rows: [[...]] }`   | a table                                    |
| `compare`      | `- compare: { weak: '...', better: '...' }` | a "Weak / Better" example pair             |
| `troubleshoot` | `- troubleshoot: [{ problem, cause, fix }]` | the "What you see / Why / Fix" table       |
| `heading`      | `- heading: 'Small subheading'`             | a subheading inside the section            |

`<angle brackets>` inside `terminal`, `claude` and prompt blocks are highlighted as the part the
reader replaces. In `text` and lists, keep them inside backticks.

## Writing rules

- No em or en dashes. Facts, commands and numbers come from each tool's official docs.
- Label every savings or benchmark figure as the project's own claim.
- Length limits are checked: title 80, summary 160, lead 400, inside 200 characters.
