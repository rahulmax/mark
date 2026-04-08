# Mark — Lightweight Cross-Platform Markdown Editor

A free, open-source Typora alternative built with Electron. True WYSIWYG inline rendering, near-invisible chrome, works on macOS and Windows.

## Positioning

Mark fills the gap left by Mark Text (abandoned 2022). No actively maintained, cross-platform, open-source editor currently delivers Typora's core UX. Mark stands on maintained libraries (Milkdown, ProseMirror, CodeMirror) rather than owning the editor engine — the key lesson from Mark Text's failure.

## Performance Goals

- **Cold start under 1s** — minimal renderer bundle, lazy-load non-critical features (math, mermaid, export)
- **Instant typing** — no perceptible lag on keystroke, even in large documents
- **Small install** — target under 100MB packaged (lean Electron, no bundled runtimes)
- **Low memory** — single document should sit under 100MB RSS; lazy-load file tree nodes
- **Fast file open** — files under 1MB open instantly, large files stream progressively

### How we stay lightweight

- Lazy-load Milkdown plugins (KaTeX, Mermaid, Shiki) — only loaded when the document uses them
- CodeMirror 6 loaded on first source-mode toggle, not at startup
- File tree virtualizes long lists (only render visible nodes)
- Outline panel derived from editor state, no separate parse pass
- No telemetry, no analytics, no network calls (except optional auto-updater)
- Electron stripped: no Chromium DevTools in production, asar packaging

## Architecture

### Two-process Electron app

**Main process (Node.js):**
- File system operations: read/write/watch `.md` files, manage recent files
- Native window management: frameless titlebar, platform-native menu bar
- Export engine: PDF (Chromium print), HTML (self-contained), DOCX (Pandoc)
- Theme manager: load CSS themes, system light/dark detection, custom CSS hot-reload

**Renderer process (React):**
- Milkdown editor for WYSIWYG mode (ProseMirror + remark under the hood)
- CodeMirror 6 for source mode
- Collapsible file tree sidebar
- Document outline/TOC panel
- Tabbed multi-file editing

**IPC bridge:**
- contextBridge + preload script for secure main↔renderer communication
- All file system access goes through IPC — renderer never touches `fs` directly

### Tooling

- **electron-vite** — fast dev server, TypeScript, React bundling
- **TypeScript** throughout
- **Zustand** for state management
- **pnpm** as package manager

## UI Layout

Four-zone layout, all panels collapsible:

```
┌─────────────────────────────────────────────────────┐
│ Titlebar (frameless, filename + path, traffic lights)│
├─────────────────────────────────────────────────────┤
│ Tabs (closeable, unsaved dot indicator, scrollable) │
├────────┬────────────────────────────────┬───────────┤
│ File   │                                │ Outline   │
│ Tree   │     Editor (WYSIWYG/Source)    │ (TOC)     │
│        │                                │           │
│ Toggle │     Generous padding,          │ Heading   │
│ Cmd+\  │     Typora-style rendering     │ nav       │
│        │                                │           │
├────────┴────────────────────────────────┴───────────┤
│ Status bar (line/col, encoding, mode indicator)     │
└─────────────────────────────────────────────────────┘
```

### Modes

- **Default** — file tree + editor + outline
- **Focused** — sidebars collapsed, just editor
- **Zen** — everything hidden except content (no tabs, no status bar)

## Editor Behavior

### WYSIWYG mode (default)

- Milkdown renders Markdown inline as you type — headings, bold, italic, links, images, code blocks render immediately
- Click into a block to see/edit the raw Markdown syntax (Typora-style)
- Slash commands (`/`) for inserting tables, code blocks, math, diagrams
- Standard keyboard shortcuts for formatting (Cmd+B, Cmd+I, etc.)

### Source mode (toggle with Cmd+E)

- CodeMirror 6 with Markdown syntax highlighting
- Same file, same cursor position preserved on toggle
- Line numbers, bracket matching

### Document sync

- Both modes share the same underlying Markdown string
- Switching serializes ProseMirror doc → Markdown text (WYSIWYG→Source) or parses Markdown → ProseMirror doc (Source→WYSIWYG)

## File Management

### Folder operations

- "Open Folder" sets workspace root, populates file tree
- File tree shows `.md` files by default, respects `.gitignore`
- Create/rename/delete files and folders via context menu
- File watcher (chokidar) detects external changes and reloads

### Tabs

- Opening a file adds a tab
- Unsaved changes shown with dot indicator
- Cmd+W closes tab, Cmd+Shift+T reopens last closed
- Tab overflow scrolls horizontally

### Recent files

- Tracks recently opened files/folders across sessions (persisted in `~/.mark/config.json`)
- Welcome screen on empty launch: recent files + "Open Folder" / "New File"

### Auto-save

- Debounced auto-save (2s after last keystroke), on by default
- Toggle off in preferences for manual Cmd+S behavior

## Theming & Custom CSS

### Built-in themes

- Ships with 4-6 themes: 2 light, 2 dark minimum
- System theme detection for auto light/dark switching
- Theme controls both app chrome and document rendering

### Custom CSS

- User stylesheet at `~/.mark/themes/custom.css`
- Overrides document rendering styles
- Hot-reloads on save

### Theme architecture

- CSS custom properties for all colors, spacing, typography
- Themes are `.css` files that set these variables
- Drop a file in `~/.mark/themes/` to add a theme

### Typography defaults

- System font stack for UI chrome
- Configurable document font (serif/sans-serif/mono)
- Sensible line-height, paragraph spacing, heading scale

## Export

### PDF

- Electron's Chromium print engine — no external dependencies
- Respects current theme/custom CSS
- Configurable page size, margins
- Optional headers/footers (filename, page numbers, date)

### HTML

- Self-contained single file with inlined CSS
- Optional theme styling inclusion
- Clean, semantic markup

### DOCX

- Via Pandoc (optional dependency)
- Graceful degradation if Pandoc not installed
- Prompt to install on first attempt if missing
- Preserves headings, lists, bold, italic, links, images, tables

### Math & diagrams in exports

- KaTeX → static HTML/CSS
- Mermaid → inline SVG

## Math, Diagrams & Extensions

### LaTeX math

- Inline: `$...$`, block: `$$...$$`
- Rendered via KaTeX
- Click to edit shows raw LaTeX, blur renders

### Mermaid diagrams

- Fenced code block with `mermaid` language tag
- Rendered inline in WYSIWYG, raw code in source mode

### Code blocks

- Syntax highlighting via highlight.js (lighter than Shiki, lazy-loaded per language)
- Language label on block
- Copy button on hover

### Tables

- WYSIWYG table editing: add/remove rows and columns
- Tab to move between cells
- Column resize by dragging

### Image handling

- Paste from clipboard → saved to `./assets/` relative to file
- Drag and drop from Finder/Explorer
- Resize handles in WYSIWYG mode
- Relative paths by default, absolute path option in preferences

## Keyboard Shortcuts

### Mode & view toggles

| Action | macOS | Windows |
|---|---|---|
| Toggle WYSIWYG ↔ Source | Cmd+E | Ctrl+E |
| Toggle WYSIWYG ↔ Source (alias) | Cmd+/ | Ctrl+/ |
| Toggle file tree | Cmd+\ | Ctrl+\ |
| Toggle outline | Cmd+Shift+L | Ctrl+Shift+L |

### Navigation

| Action | macOS | Windows |
|---|---|---|
| Quick file open (fuzzy) | Cmd+O | Ctrl+O |
| Command palette | Cmd+P | Ctrl+P |
| Search across files | Cmd+Shift+F | Ctrl+Shift+F |

### Files & tabs

| Action | macOS | Windows |
|---|---|---|
| New file | Cmd+N | Ctrl+N |
| New window | Cmd+Shift+N | Ctrl+Shift+N |
| Close tab | Cmd+W | Ctrl+W |
| Reopen closed tab | Cmd+Shift+T | Ctrl+Shift+T |
| Save | Cmd+S | Ctrl+S |

### Formatting

| Action | macOS | Windows |
|---|---|---|
| Bold | Cmd+B | Ctrl+B |
| Italic | Cmd+I | Ctrl+I |
| Link | Cmd+K | Ctrl+K |

All shortcuts rebindable in preferences.

## Preferences

Stored in `~/.mark/config.json`, accessible via Cmd+, / Ctrl+,

Settings include:
- Auto-save toggle and debounce interval
- Default theme
- Document font family and size
- Image save path (relative/absolute)
- Tab size
- Spell check toggle
- Pandoc path
- Custom keybindings

## Command Palette

- Fuzzy-searchable list of all commands
- Quick access to theme switching, export, view toggles
- Accessible via Cmd+P / Ctrl+P

## Platform Considerations

### macOS

- Frameless window with native traffic lights
- System menu bar integration
- Proper Cmd shortcut mapping
- App icon in dock

### Windows

- Custom titlebar with minimize/maximize/close buttons
- System tray support optional
- Proper Ctrl shortcut mapping
- Native file associations for `.md` files

### Both platforms

- Auto-updater via electron-updater
- `.md` file association registration on install
- Single-instance lock (opening a file when Mark is running opens in existing window)
