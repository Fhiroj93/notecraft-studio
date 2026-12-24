# How it works

There is no backend. The app is static files, and notes are kept in IndexedDB.

## From text to page

1. **Text becomes blocks.** `model/markdown.ts` reads Markdown plus labels such as `DEFINITION:` and `FLOW:` and returns a list of blocks. `model/serialize.ts` goes the other way.
2. **Blocks are drawn once, out of sight.** `render/useLayout.tsx` renders every block at the real width with the real fonts, and `render/measure.ts` measures it. Measurements are cached per block, so typing in one paragraph measures one paragraph.
3. **Pages are filled.** `render/paginate.ts` is plain arithmetic with no DOM, which is why it can be tested with made-up heights. It keeps headings with what follows, avoids single lines at page edges, repeats table headers and shrinks a figure by up to a quarter when that saves a page.
4. **Pages are drawn.** `render/PageView.tsx` draws one page. The editor, thumbnails, previews and every export use this same component, so they can't drift apart.

## Styles

A `Design` holds everything about the look. `design/css.ts` turns it into CSS under one class name, so many designs can be on screen together. On lined paper, line heights are multiples of the line distance, and each font is shifted so that its baseline meets the line.

Handwriting variation is computed from the block's id and position, never from chance at draw time. That is what makes the PDF equal to the screen.

## Editing

Each piece of text on the page is `contentEditable`. `editor/bridge.ts` reads changes shortly after typing, cleans them to a small set of tags and updates the document. A paragraph that continues on the next page is two elements but one block, so edits are written back by character position. The caret is stored the same way and put back after layout.

`editor/store.ts` keeps the document and undo steps. Documents are never changed in place, so undo is just keeping the older one.

## Diagrams

Diagrams are nodes and edges, laid out by dagre or by the mind map code in `model/graph.ts`, and drawn as SVG by `render/GraphSvg.tsx`. The "hand drawn" look comes from `render/rough.ts`.

## Export

- **PDF, best quality:** pages are placed in a print-only area and the browser writes the PDF, with real fonts and vectors.
- **Pictures and picture PDF:** a page is wrapped in an SVG `foreignObject` with its fonts inside, then drawn on a canvas by the browser.
- **Word:** blocks are mapped to paragraphs, lists and tables. Formulas become Word equations. Drawings become pictures.

## Safety

Text from files, the clipboard and other people's projects passes through `clean()` in `model/html.ts`, which rebuilds it from a short list of tags. Projects and templates are also checked field by field in `model/check.ts`. Mermaid output is cleaned with DOMPurify. Formulas are drawn by KaTeX with links turned off.
