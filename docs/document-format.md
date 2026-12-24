# The document format

A project file (`.notecraft.json`) is one JSON object. The types are in [`src/model/types.ts`](../src/model/types.ts) and a schema is in [`document.schema.json`](document.schema.json).

```json
{
  "format": "notecraft",
  "version": 1,
  "title": "Photosynthesis",
  "design": { "page": {}, "paper": {}, "type": {}, "look": {}, "hand": {}, "colors": {}, "running": {} },
  "blocks": [
    { "id": "a1", "type": "heading", "level": 1, "html": "Photosynthesis" },
    { "id": "a2", "type": "callout", "kind": "definition", "html": "How plants turn <mark>light</mark> into food." }
  ],
  "floats": [],
  "assets": []
}
```

| Part | What it holds |
|---|---|
| `blocks` | The content, in reading order. Pages are not stored; they follow from the content and the design. |
| `design` | The whole look, stored in full so that a document doesn't change when a template does. |
| `floats` | Sticky notes, arrows, pen strokes and other free elements. `page` counts from 0; positions are in pixels at 96 per inch. |
| `assets` | Pictures as base64, used by `image` blocks, covers and paper. Only in files. In the browser they are stored separately. |

## Text

Text is a small part of HTML: `b i u s mark code sub sup a br span`. `span` and `mark` may set a color, font or size. A formula inside text is `<span data-tex="x^2"></span>` and a footnote mark is `<sup data-note="id"></sup>`.

## Blocks

| Type | Fields |
|---|---|
| `heading` | `level` 1 to 4, `html` |
| `paragraph`, `quote` | `html` |
| `list` | `ordered`, `items` with `html`, `level` and, for checklists, `done` |
| `callout` | `kind`, `html`, optional `title` |
| `compare` | `left` and `right`, each with `title` and `items` |
| `table` | `rows` of cells, `header`, `align`. A cell that another one covers is `null`. |
| `code` | `lang`, `text` |
| `math` | `tex` |
| `diagram` | `graph` with `nodes` and `edges` |
| `mermaid` | `source` |
| `chart`, `plot` | Data and labels |
| `image` | `asset`, `alt` |
| `cover` | `title`, `subtitle`, `number`, `author` |
| `footnotes` | `items` with `id` and `html` |
| `toc`, `divider`, `pagebreak`, `spacer` | |

Every block may have `style` (font, size, color, spacing, frame) and `locked`.

## Templates

A template file is `{ "format": "notecraft-template", "version": 1, "design": { … } }`.

## Opening files

Files are checked field by field. Unknown blocks and values are left out rather than causing an error, and a file made with a newer version is refused with a clear message.

In "Edit as text", anything Markdown can't express is kept in a fenced block marked `notecraft`, so nothing is lost. The exported Markdown file leaves those blocks out or simplifies them.
