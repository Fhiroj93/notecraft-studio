# NoteCraft Studio

**Your Content. Your Style. Your Perfect Notes.**

**[Open NoteCraft Studio](https://notecraft-studio.vercel.app)**. No account needed. Your notes stay in your browser.

Turn plain text into study notes, handwritten notebooks, diagrams and print-ready PDFs. Everything runs in your browser: no account, no server, no AI service, no API key.

![The editor with handwritten notes, a sticky note and a flowchart](docs/images/editor.jpg)

## What it does

- **37 styles for whole documents.** Handwritten, academic, technical, creative, Cornell and minimal. One click changes the paper, fonts, boxes and diagrams together. Your words are never changed.
- **Handwriting that looks written.** Letters vary in height, spacing and ink, and sit on the paper's lines. The same text always gives the same result, so the PDF matches the screen.
- **Real pages, edited in place.** Type on the page, drag blocks, undo anything. Text flows from page to page, headings stay with their text, and tables and boxes split cleanly. A checker points out gaps and offers a fix.
- **Diagrams as boxes, not pictures.** Flowcharts, mind maps, block diagrams, UML and database tables: move, connect, group, align, recolor. 25 starting points. Mermaid is supported too.
- **Formulas, tables, charts and graphs.** LaTeX with a symbol palette, joined cells, column dragging, paste from Excel, five chart types, function graphs and number lines.
- **Draw on top.** Pen, highlighter, sticky notes, arrows, shapes and pictures anywhere on the page.
- **44 open fonts, plus your own.** Add TTF or OTF files. English, Hindi, Telugu, Tamil, Bengali, Arabic, Greek and Cyrillic work.
- **Study sheets from your own notes.** Flashcards, glossary, question bank, formula sheet, revision sheet and fill in the blanks. They only rearrange what you wrote.
- **Books.** Join several notes with a cover, chapter pages and a table of contents.
- **Import** Word, PDF, PowerPoint, Markdown, LaTeX, HTML, CSV, text, pictures and scans. You check the text before it goes in.
- **Export** PDF, PNG, JPEG, Word, Markdown, text, and a project file that opens again exactly as it was.

| Every style, with your own notes in it | Take a diagram apart |
|---|---|
| ![Style gallery](docs/images/styles.jpg) | ![Diagram editor](docs/images/diagram.jpg) |

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173, choose **New notes**, then **Use the example**.

`npm run build` makes a folder of static files in `dist` that any web host can serve. For GitHub Pages, open **Settings → Pages**, choose **GitHub Actions** as the source and push to `main`. The [workflow](.github/workflows/pages.yml) does the rest. Set your repository address in [`src/config.ts`](src/config.ts).

## Write notes as text

You can type everything on the page, or paste text with short labels. The full list is under **Elements** in the app.

```markdown
# Photosynthesis

DEFINITION: How plants turn light into food.

FLOW: Sunlight -> Chlorophyll -> Sugar -> Growth

COMPARISON:
Light reactions | Dark reactions
Need light | Don't need light

$$6CO_2 + 6H_2O \rightarrow C_6H_{12}O_6 + 6O_2$$

IMPORTANT: The light reactions happen ==first==.
```

## Good to know

- **The best PDF comes from the browser's print window** ("Create PDF", then "Save as PDF"). Text stays sharp and searchable. Chrome and Edge are the most exact. In Firefox and Safari, set margins to none and turn off headers.
- **Notes live in one browser on one device.** Use **Settings → Back up all notes** to keep a copy or move them.
- **PDF and PowerPoint import** brings in text and pictures, not the exact layout. Text recognition is for printed text; it reads handwriting poorly.
- **Word export** keeps text, lists, tables and formulas. Paper and handwriting effects don't exist in Word, and drawings become pictures.
- **Text recognition uses the network once,** to download its engine and language file from jsDelivr. Pictures never leave your device.

## Project layout

```
src/model/     The document: types, text format, diagrams, checks for opened files
src/design/    Styles, papers, fonts and diagram templates
src/render/    Drawing blocks and splitting them into pages
src/editor/    The editor, its panels and dialogs
src/io/        Browser storage, import and export
src/pages/     Home, notes, templates, fonts, elements, settings
```

- [How it works](docs/architecture.md)
- [The document format](docs/document-format.md), with a [JSON Schema](docs/document.schema.json)
- [Font licenses](docs/fonts.md)

## Add a style

Styles are short recipes in [`src/design/templates.ts`](src/design/templates.ts): fonts, colors, paper and a few choices for headings and boxes. Copy one, change it and it appears in the gallery. You can also design one in the editor, choose **Save as my template**, and share the file from the Templates page.

## Tests

```bash
npm test
```

They cover the text format, page breaking, tables, page actions, imports and hostile project files.

## License

[MIT](LICENSE). The bundled fonts keep their own open licenses, listed in [docs/fonts.md](docs/fonts.md).
