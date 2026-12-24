# Repository Guidelines

## Project context and subsystem map

This repository builds `rasmalai.dev`, a static Astro website deployed to GitHub
Pages. It owns presentation and publishing code; authored notes live in a separate
private Obsidian vault selected by `VAULT_PATH`. There is no application server or
database at request time. Browser interactivity lives in Astro component scripts.

Use the six responsibility areas below to choose where to start reading. They are
navigation boundaries, not a requirement to split modules or introduce abstractions.
Read the relevant implementation and its direct dependencies before changing it;
expand outward when the task crosses a boundary. Update this map alongside changes
to ownership, entry points, or the rules described here.

### 1. Collection contracts and metadata

- Start with [registry.mjs](src/collections/registry.mjs), the authoritative set of
  production collection IDs: `blog`, `notes`, `people`, `pages`, and `library`. These are content types
  within the publishing system, not independent publishing pipelines.
- [definition.mjs](src/collections/definition.mjs) owns collection definitions,
  canonical routes, slug validation, and `collectionEntryUrl`.
- Shared schemas live in [schema.mjs](src/collections/schema.mjs); each collection's
  `definition.mjs` and `schema.mjs` under `src/collections/blog/`,
  `src/collections/notes/`, `src/collections/people/`, or `src/collections/pages/` own its defaults, source
  metadata validation, public metadata projection (`projectEntry`), and
  generated-content schema.
- Notes support boolean `toc` in note metadata and marker folder defaults, with
  collection default `true` and note values overriding marker defaults. The
  effective value is projected into generated Notes metadata using the existing
  marker inheritance rules.
- All collections support boolean `sitemap` for routed entries and marker
  defaults. Entries are included by default. A marker with `sitemap` can configure
  inherited defaults outside sidebar folders too. Child markers and notes override
  inherited values within their collection boundary. Library category markers
  override the Library root default. The setting controls sitemap membership for
  entries, including folder overviews, and Library category pages.
- Routes are website-owned (`/blog`, `/notes`, `/people`, and `/` for `pages`), not configurable in vault markers.
  Source entry schemas and generated-content schemas have different roles: only
  explicitly projected frontmatter leaves the vault, but the selected body is
  published in full.
- Pages require title and slug, allow an optional description, and publish root-relative
  URLs without dates, feeds, or an index provider. Slugs use the shared syntax without
  a leading slash; nested paths are allowed. The first segment cannot match another
  registered collection's ID or route namespace, even when that collection is inactive.
  Pages markers accept only collection, publish, preview, and sitemap; index content,
  directory configuration, and sorting are unsupported.
- [sidebar.mjs](src/collections/sidebar.mjs) owns shared `directory` marker
  validation, directory-card content, and generated `navigation` schemas for Blog,
  Notes, and People. `directory: true` requires `title` and `slug`; its Markdown body
  supplies card content while `_index.md` remains the separate landing page. The importer derives titles
  and slugs in sidebar folders and projects navigation independently of collection
  metadata. Notes in sidebar folders may omit dates; Blog requirements stay intact.
  Optional directory-marker tags are validated as lists of strings and projected
  into `directoryCards`; omitted tags become an empty list.
  Marker-only `sortBy` accepts `title`, `-title`, `publishDate`, or `-publishDate`;
  shared navigation metadata carries ancestor folder sorting rules separately
  from note defaults and public note properties.
  A marker with `directory: true` can set `parent` to another directory marker's
  slug in the same collection. The child appears as a branch in the parent's
  explorer and sitemap. The explorer shows its selected notes, and the branch
  title links to its overview when that overview is selected.
- Adding a collection also requires Astro registration and page templates; changing
  the registry alone does not create a rendered route.
- Library publishes `/library` and selected category URLs beneath it. Its definition lives in
  `src/collections/library/definition.mjs`; exactly one `_website.md` declaring
  `collection: library` identifies its root. The sibling `_index.md` supplies the
  introduction, loaded through `collectionIndexes`, with website defaults for title
  and metaDescription and optional overrides on the marker. Marker body content,
  directory configuration, and sorting are unsupported. The importer omits the
  standalone `{{The Illustrated cards come here}}` drafting placeholder.
  `src/pages/library/index.astro` renders the introduction with BaseLayout and
  article typography, followed by dynamically discovered category cards.
  A Markdown link targeting `#recommend-something` in the Library introduction
  becomes an inline button for `LibraryRecommendationForm.astro` when the
  Supabase URL and publishable key are configured or development simulation
  is enabled. Otherwise the phrase displays as plain text. The Library landing
  page offers Books, Film and TV, Music,
  and Other as radio badges. The Books, Film and TV, and Music pages add an
  inline-styled CTA after their introductions and open the shared dialog with
  only their own fields and a fixed category. Its close icon, backdrop, and Escape
  dismiss it. Ctrl+Enter submits through the same validation as the send button.
  The dialog uses an ink border and a subtle neutral shadow at
  every width. At 640px and below, focused text fields use an inset ink outline.
  The browser posts to Supabase using the queue's anonymous insert
  policy. A successful response turns the send button green without resizing it
  and triggers confetti. A thank-you message and clapping cat replace the
  recommendation note beside the button for three seconds. The dialog heading
  stays the same, and reduced motion skips the cat animation and confetti.
  Descendant `_website.md` markers without `collection` declare categories using
  required title/slug and optional publish/preview/sitemap flags, validated by
  `src/collections/library/schema.mjs`. The Library root accepts publish/preview/sitemap
  defaults for categories; category values override root defaults. The Library
  index has its usual route and sitemap listing.
  Categories follow ordinary selection rules,
  sort by title then slug, and require unique slugs. Their public title/slug/count metadata
  travel in the generated Library index's `categories` metadata alongside an
  importer-owned `directoryCard` reference. Selected category marker bodies publish
  in full as introductions beneath the category page title and above its header
  divider, using the existing
  `directoryCards` collection and `.generated/_directories/library/<slug>.md`.
  Their Markdown, links, media, and block-reference behavior match directory-card
  bodies; unselected category bodies are not prepared or exported. Empty bodies
  render no description. Root marker bodies remain unsupported, and a different
  collection boundary ends category discovery.
  Category pages link back to the Library and to the other selected categories
  above the title. “Also in the Library” lists categories by descending title
  length. On mobile, the label shares the back link's row, and the category
  links appear one per line below it on the right.
  `src/components/LibraryCategoryLayout.astro` owns the centered, two-column
  pinboard arrangement used by `/library`, with small rotations and staggered
  offsets. Each third card spans a separate grid row; row gaps accommodate offsets,
  rotation, shadows, and floating without overlaps. Cards float gently by
  6px on staggered five-second cycles instead of lifting on hover. Floating uses
  individual CSS translate to preserve pinboard transforms; reduced motion disables
  floating. The layout retains two columns below
  640px, with compact cards, typography, and artwork, plus smaller pinboard offsets.
  Card artwork is loaded from the website-owned `src/assets/library/<slug>.svg`
  matching the category slug, leaving blank artwork space when absent. Counts sum
  top-level H2 headings in `_collection.md` and `_collection.*.md` files directly
  in each category folder, using the Markdown parser to exclude code examples
  and nested headings. Detail notes and subfolder files do not contribute.
  Categories with no records show zero items. Category cards link to
  `/library/<slug>`; `src/pages/library/[...slug].astro` generates category pages
  from the same selected categories in the Library index, preserving nested slugs.
  Category URLs participate in route listings (including preview labels), URL
  collision checks, and vault links to category markers and selected collection
  files. `scripts/library.mjs` discovers H2 records, separates the first fenced YAML
  block from notes, and validates selected records before output synchronization.
  It projects only title, category, creator, and optional year, rating, link,
  genres, labels, and order. All categories accept optional YAML lists of
  nonempty strings for `genres` and `labels`, such as
  `genres: [Science fiction, Fantasy]` and `labels: [Currently reading]`.
  An optional nonnegative integer `order` puts items ahead of unordered items
  within their category, with lower values first. The current sort breaks ties
  and orders items without a rank. Ordered items show a pin at the bottom right of the content above the Notes strip.
  Books require author; Film and TV require year and allow director; Music requires
  artist. Other category slugs use optional creator/year. Ratings require numeric
  YAML values from 0–5 in half steps; quoted ratings are rejected.
  YAML tabs and invalid selected records fail preparation;
  no records are silently skipped. Unknown source metadata stays private.
  `.generated/_library/` holds importer-owned card Markdown under category/file-hash
  and ordinal IDs. Astro's separate `libraryItems` collection uses the shared
  loader/renderer. Category pages render these through `LibraryContentCard.astro`
  and `LibraryContentGrid.astro`, sorted by natural title A–Z with ID tie-breaking.
  Notes reuse the vault Markdown/link/media pipeline; selected `_collection` files
  link to category URLs, and unavailable detail notes retain their labels.
  Card title links use optional HTTP(S) metadata. Detail-note pages remain unsupported;
  Library media records have no individual routes or ordinary entry collection.

### 2. Vault selection, transformation, and generated output

- Start with `importVault` in [vault.mjs](scripts/vault.mjs). Its stages are discovery,
  selection and validation, Markdown/link/image preparation, then output synchronization.
  Import results and the site CLI log count routed entries and Library items
  separately; collection indexes, category pages, and directory cards are not entries.
  [markdown-document.mjs](scripts/markdown-document.mjs) parses YAML frontmatter and
  body without applying publishing rules; the Astro loader also uses it.
- A **marker** is an exact `_website.md` file. A marker declaring `collection`
  establishes a **boundary** that owns descendant notes until another declaration.
  Unknown collections stop inherited ownership and their entries are skipped.
  Hidden files/directories and symlinks are excluded. A marker may declare
  `directory: true`, `title`, and `slug` with an inherited registered collection.
  Directory markers establish the internal `{ title, slug }` sidebar root and own
  card Markdown, never collection index metadata/body; `metaDescription` is invalid
  on them. Legacy `sidebar`, `sidebarTitle`, and `sidebarSlug` are rejected with
  migration guidance. False/absent `directory` preserves ordinary marker behavior
  and does not disable inherited navigation. Within sidebar
  folders, markers without `collection` may override folder defaults. Changing
  collections ends inherited navigation. Physically nested sidebar roots own
  their explorer, and their selected root overview links from the parent tree.
  An ordinary folder's marker can set `title` for its explorer and sitemap label
  without an overview. The folder name still determines URLs. A published
  `_index.md` can have its own page title and links from the marker's label.
  Blog, Notes, and People markers accept boolean `flatten` (default `false`).
  Outside directory trees, entries continue to use their authored slugs.
  Inside a directory tree, with `flatten: true`, the marked folder remains
  visible and ordinary folders beneath it disappear from derived URLs, the
  explorer, and the sitemap. The marked folder sorts the combined notes and can
  have its own `_index.md`; a selected overview in a collapsed folder requires
  its own directory. Source folders still control metadata inheritance and link
  resolution. A descendant's `flatten: false` keeps inherited flattening in effect.
  Nested directories retain their own structure and appear directly under the
  folder that enabled flattening unless an explicit parent overrides placement.
  An explicit `parent` replaces the parent inferred from the vault path.
  Explicit parents share one explorer with their children. On a child page,
  the explorer starts at the top of that chain and opens the current branch.
  The importer resolves parents after discovery and rejects missing targets and
  loops, including loops through inferred parents. Vault paths still determine
  note ownership, inherited defaults, sorting, and URLs.
  Folder `sortBy` settings inherit through markers and nested directory roots,
  with local overrides; changing collections resets sorting to `title`.
- Metadata precedence is collection defaults → owning marker defaults → note
  values. Arrays replace rather than merge. Production selects effective
  `publish: true` unless effective `preview: true` overrides it, making the note
  exclusive to writing mode. Writing mode includes published and preview-only notes.
  These flags default to false. `publishDate` does not schedule publication.
  Directory-marker tags label only the card and are excluded from folder defaults
  in every collection. Ordinary Blog markers retain their existing tag defaults.
- Entry identity is collection ID plus slug. Outside sidebar folders, slugs are
  authored independently of source paths; inside, absent titles/slugs derive from
  filenames and topic-relative paths. Explicit note slugs inside sidebar folders
  are relative to the containing folder URL; a leading `/` overrides from the
  collection root. Directory-marker slugs remain collection-relative. Exact `_index.md` files inside sidebar folders
  are ordinary entries at folder URLs and make folder headings clickable. Collection
  index documents remain separate from entries. Blog, Notes, and People require one
  index provider per active collection, supplying `title` and `metaDescription`
  through a marker. Pages has no collection index and cannot replace the homepage.
- For link/media changes, start at `prepareMarkdownDocument`, `transformNode`,
  `transformWikiMatch`, and `resolveReference`. Reference lookup tries the source
  folder, vault root, then unique filename. Existing unavailable note links become
  labels; missing or ambiguous references fail. Local raster images and
  `.m4a`, `.mp4`, and `.webm` embeds are copied under content-hashed names.
  Audio and video use native controls. Local PDF links and embeds in Markdown
  and wiki syntax publish the full file through the same asset pipeline.
  Download links preserve the original filename and use the supplied label
  or the filename when no label is supplied. The development watcher tracks PDFs.
  `![](https://youtu.be/VIDEO_ID)` and copied
  YouTube iframes produce a website-generated YouTube player. Ordinary links remain
  links, and other authored iframe sources are unsupported.
  [media-layout.mjs](scripts/media-layout.mjs) parses Adjustable Media's paired
  `vml` comments. Legacy and v2 layouts group embeds by source line. V3 media
  layouts can specify item counts. Rows can mix supported images and videos, with
  saved widths, heights, alignment, column weights, and Markdown captions.
  A single local video scales proportionally to its saved width. Multi-item rows
  display side by side above 640px and stack in order on narrower screens.
  Optional website-owned `width-mobile` and `height-mobile` row properties
  override sizing at 640px and below. Width is a fraction from 0.1 to 1 and
  height is in pixels, using the same 80–900px bounds as row height.
  Layout captions use the same typography and spacing as standalone image
  captions, are centered by default, and honor explicit alignment and scale.
  Malformed media layouts fail preparation. Text wrapping, inline PDF viewers, diagrams, and
  other web players are unsupported.
  [block-anchors.mjs](scripts/block-anchors.mjs) indexes declarations and inserts
  native HTML anchors into selected entries and rendered Blog/Notes indexes before
  links are rewritten. Paragraph, heading, and list-item suffixes and standalone
  declarations following Markdown blocks are supported. Heading suffixes are
  removed before rendering, preserving normal heading IDs alongside block anchors.
  IDs are case-sensitive; duplicates,
  orphan declarations, and missing IDs on public block targets fail preparation.
  Literal `#^id` and encoded `#%5Eid` links share resolution without heading
  slugification. Directory-card bodies and the unrendered People index retain
  declaration stripping and label-only block references; links to their blocks
  also become labels. Escaped carets, code examples, and external URLs stay literal
  in addressable documents. Private bodies are never indexed for block validation.
  Note transclusion and plugin execution are unsupported.
- The vault is read-only. `.generated/{collection}/`, `.generated/_indexes/`,
  `.generated/_directories/`, `.generated/_library/`, `.generated/sitemap.json`,
  and `public/_vault/` are disposable importer-owned
  outputs; never edit them directly. Directory card bodies are keyed by collection
  and slug and exported only for selected root overviews, which receive the
  importer-owned `directoryCard` reference. Marker-relative references reuse the
  normal Markdown/media pipeline; the entire selected marker body is public.
  Preparation failures preserve previous output. Synchronization removes stale files
  but has no whole-import rollback if filesystem writes fail.

- `listVaultRoutes` in [vault.mjs](scripts/vault.mjs) shares discovery, metadata
  selection, slug resolution, and collision validation with `importVault`, without
  transforming Markdown or writing output. [routes.mjs](scripts/routes.mjs) exposes
  `npm run routes` and `--preview`, grouping routes by collection and listing
  standalone pages last. Group headings and a final Total summary count published
  and preview routes in the listing; excluded preview routes are not counted.
  Preview-only entries carry a `(preview)` suffix;
  published entries remain unlabeled. Concrete page files and public HTML supplement vault
  entries; imported routes retain collection identity, including root-relative Pages.
  Root collection registration does not exempt the homepage from collision checks;
  public `*/index.html` files also reserve their corresponding clean URLs.
  Index schemas alone do not imply rendered index routes. Other dynamic
  routes cannot be inferred.
- The importer uses the same route inventory to write the shared sitemap manifest.
  Both `/sitemap` and `/sitemap.xml` read it. The manifest includes canonical HTML
  routes, omitting the homepage, preview-only content even in writing mode, and entries
  and Library categories with effective `sitemap: false`. The footer links to the
  plain HTML page, and `public/robots.txt` advertises the XML endpoint.
  The HTML page uses one alphabetical tree with public section branches and
  directory navigation membership, including notes that override their URLs.
  Branches with children use native disclosures, open by default, with a caret
  that points right when closed and down when open. Bulk controls above the tree
  collapse or expand every branch, including nested ones, and share the Library
  filter button styles in `global.css`. The summary counts listed URLs as entries
  and branches with children as folders.
  Branch disclosures span their full rows at every depth, including the tree
  lines in the gutter. Top-level standalone page links also span their rows.
  Section and folder labels link to included indexes or overviews. A section
  without an index, such as People, uses a plain label. XML lists the same URLs.

### 3. Astro content loading and Markdown rendering

- Start with [content.config.ts](src/content.config.ts) and
  [loader.ts](src/collections/loader.ts). Astro registers `blog`, `notes`, `people`, `pages`,
  and the separate `collectionIndexes`, `directoryCards`, and `libraryItems` collections explicitly.
  Both use the shared generated-Markdown loader and renderer; card documents
  create no routes and do not enter normal entry queries.
- The loader reads generated Markdown recursively, derives entry IDs from relative
  filenames without `.md`, validates public metadata, renders Markdown, and removes
  stale content-store entries. Each load session renders every entry initially,
  then reuses unchanged source digests. Its watcher debounces bursts for 100 ms
  and serializes refreshes; preparation failures preserve the previous store.
- [astro.config.mjs](astro.config.mjs) owns static output, canonical origin,
  trailing-slash policy, and the Satteri Markdown processor configuration, including
  removal of footnote backlinks and standalone image captions from nonblank alt
  text. Raw HTML is parsed so dimensioned/centered importer images share the
  caption transform. Image-only paragraphs, including multiple images separated
  by line breaks, become captioned blocks; inline images and authored figures
  are left unchanged. Inline block anchors in list items are preserved without
  preventing image captions.
  [markdown-highlights.mjs](scripts/markdown-highlights.mjs) renders paired `==`
  delimiters as native `mark` elements within inline content, preserving emphasis
  and links. Unmatched/empty pairs, escaped markers, and code remain literal;
  highlights cannot cross blocks. The importer uses the same source-aware text
  handling to preserve delimiter intent through Markdown serialization.
  Caption presentation lives in `global.css` for entry bodies and authored indexes.
  The renderer wraps content tables in a keyboard-focusable scroll area. Shared
  table styles give cells padding, top alignment, and row dividers. Wide tables
  scroll horizontally inside their content area.
  Vault syntax rewriting belongs to the importer; final Markdown-to-HTML rendering
  belongs to Astro.

### 4. Pages, navigation, and visual presentation

- [IllustratedCard.astro](src/components/IllustratedCard.astro) renders a standalone
  compact horizontal square-edged card with a title, item count, and `movies`
  illustration loaded from `src/assets/library/<slug>.svg` using its required
  category `slug` prop and a raw SVG glob import. Missing artwork leaves blank
  space while preserving the card's title and dimensions.
  Optional `href` renders the card as a native link; without it, the component
  renders an article. Category card links opt out of note previews.
  A faint glow matching the card's offset shadow accent, centered along
  the bottom edge fades softly upward and sideways on hover-capable devices,
  respecting reduced motion. Focus alone does not trigger the glow, avoiding
  lingering glow after click/touch navigation and history restoration. Native
  focus outlines are replaced by a purple border and offset shadow for keyboard
  focus via `:focus-visible`. Cards also lift 1px on hover when reduced motion is off. Inline SVG artwork sits behind the text
  at low opacity, fading toward the left with a CSS mask. Movie reel faces spin clockwise
  while preserving perspective and keeping the film strip stationary. Books use
  the character-free `src/assets/library/books.svg` illustration; Movies use
  `src/assets/library/film-and-tv.svg`. Music uses `src/assets/library/music.svg`,
  rendered at 45% opacity (other artwork uses 26%) to give its thin strokes more
  presence. Its cropped, vertically offset square viewBox enlarges and centers the orange
  musical staff artwork within the shared card placement. Its six `.flow-note`
  paths move forward with staggered timing, fading at loop boundaries on hover
  and remaining visible after one forward pass on touch devices. The orange,
  slightly thicker staff stays still; the artwork tilts clockwise around its
  right edge to raise the left side. Mobile playback lasts three seconds.
  The Books illustration's central book and four smaller
  books drift and tilt independently with staggered timing;
  clouds stay still. Animation settings belong directly to the SVG's `.breeze-book`,
  `.flow-note`, and `.reel-rotor` elements so books and notes never inherit reel rotation.
  Cards retain ink borders. Thick offset shadows use purple for Books, yellow for
  Film and TV, and red for Music; other category slugs use the default blue shadow.
  Hover-capable devices loop the animation while hovered. Devices without hover
  play one three-second animation cycle per card per page visit, including book
  stagger delays, starting at 20% visibility and pausing
  offscreen without restarting on reentry. The component-owned IntersectionObserver
  disconnects when removed. Reduced motion disables animations; cards use a
  pointer cursor. [Showcase.astro](src/dev-admin/Showcase.astro), at the development-only
  `/showcase` route linked from `/admin`, is the place to display proposed UI
  changes and interactive feature previews for review. Prefer it over standalone
  mockups when demonstrating changes to this website, reusing production components
  where practical. It hosts the shared Library recommendation dialog with
  adjustable preview controls and simulated submissions. Keep demos development-only
  and remove completed experiments when they are no longer useful.
- `src/components/LibraryContentCard.astro` renders imported media on category pages.
  Cards use paper backgrounds and square ink
  borders, with a bold title, an italic creator-and-year byline, and up to five
  filled or outlined SVG stars at the top right. Ratings retain an accessible
  numeric label and a dedicated half-star path. The title column defaults to 70%
  on rated cards, reserving space for stars. Genre badges are orange and ordered
  longest first, with two visible initially and a `+N more` control for the rest.
  Purple labels sit below genres and use the same ordering and overflow control.
  A card with neither reserves the height of one genre row.
  The Notes strip appears only for rendered notes and is the only control that
  toggles them. Notes open in full beneath the strip and its divider. Badge
  overflow and notes expand and collapse independently over 300 ms by default,
  with matching caret timing and reduced-motion support. The card keeps disclosure
  states through grid sorting and filtering and removes listeners on disconnect.
  Notes and extra badges remain readable without JavaScript. Library notes retain
  the shared blockquote styles and render Markdown links and media.
  `src/components/LibraryContentGrid.astro` owns controls and responsive grids
  for Library category pages. Its six-option year/title/creator dropdown defaults to title A–Z without
  option groups and with an inset chevron. Its accessible Sort by label is visually
  hidden; category pages place controls close beneath the header divider.
  A search field matches titles, creators, and individual genres by case-insensitive substring,
  including genres behind the overflow control,
  combining with Has notes and Has ratings using AND and retaining the chosen sort
  order. Has ratings is omitted for Music. A zero rating counts as rated.
  Music's mobile sort and Has notes controls share a row above full-width search.
  For other categories on mobile, full-width sort and search rows
  surround a row of two equal-width filter buttons, with 0.75rem gaps.
  Creator labels are Author for Books,
  Director for Film and TV, Artist for Music, and Creator for other slugs. A Has
  notes toggle and Has ratings toggle use purple backgrounds and aria-pressed when active. Slotted
  `.library-item` wrappers supply data-title, data-creator, data-genres, data-year, data-order,
  data-has-notes, and data-has-rating. Sorting retains card expansion state; ties use ascending natural
  titles and missing metadata stays last in either direction. Filtering hides
  entries without notes. Empty grids show an empty state. The custom element
  aborts its control listeners on removal. Production grids use imported media.
  Grids use a Windows-style tile arrangement with 0.75rem gaps and nearly equal
  columns (1.05:1) above 640px; mobile uses one column for every card.
  Height differences give books with notes more space without narrowing other cards.
  On desktop, sorted visible entries alternate between independent left/right
  stacks with a 0.75rem vertical gap, so expansion shifts only cards in that column.
  Filtering reassigns visible entries alternately; desktop DOM and keyboard order
  follow each column top-to-bottom. Mobile restores one stack in the selected sort
  order. The responsive change listener uses the control listener abort lifecycle.
- [index.astro](src/pages/index.astro) owns homepage content and sections.
  The Word-Dash project title includes a WIP badge whose tooltip opens on hover,
  keyboard focus, or tap, and dismisses on Escape, outside taps, or a second tap.
  Its Intro uses the named `intro` slot and optional `homepage` mode on
  `BaseLayout.astro`, which owns the homepage's main landmark and groups the
  header and Intro into one opening wrapper. Homepage-only styles in
  `global.css` give that wrapper a minimum height of `100svh`, keep the header
  at the top, and center the Intro in the remaining space. Taller content grows
  naturally; subsequent sections retain their content-driven heights and normal
  scrolling. [SiteHeader.astro](src/components/SiteHeader.astro) owns the shared
  header markup used by both layout modes, with Work, Blog, and Notes links and
  a native “...” disclosure for additional links, currently Library at `/library`.
  The disclosure closes on Escape, outside clicks, and focus leaving the menu;
  Escape restores focus to its toggle. Shared header styles live in `global.css`.
  The white toggle's down chevron turns upward when open. On desktop the submenu
  starts at the toggle's left edge as a vertical stack, at least as wide as the toggle.
  On mobile the submenu forms a centered second row of links below the main row,
  fading in without movement when opened. Navigation links and the toggle disable
  text selection.
  Its pastel buttons share the primary links' padding, borders, shadows, typography,
  and hover treatment. Header hover press effects apply only on hover-capable devices
  to avoid sticky pressed states after touch taps.
  The disclosure toggle stays depressed while its menu is open on every device.
  Toggle keyboard focus uses the pressed style instead of an outer outline.
  On desktop it fades and slides downward when opened; reduced motion
  disables the reveal animation and chevron/button transitions.
  [SiteFooter.astro](src/components/SiteFooter.astro) owns the shared footer,
  rendered by `BaseLayout.astro` after page content outside the main landmark.
  The site shell fills at least the viewport height; a growing content wrapper
  pushes the footer to the bottom on short pages without stretching articles.
  On longer pages, the footer follows the content in normal flow.
  It centers accessible GitHub, LinkedIn, and Email SVG links above the copyright
  and homepage-linked name at every viewport width. The icons' paper-colored
  interiors and the name transition to a shared dark purple accent on hover and
  keyboard focus, respecting reduced motion. Icon outlines stay ink-colored;
  accessible link names are retained without visible tooltips. Its scoped styles
  own footer presentation; `id="contact"` preserves existing homepage fragments.
  Contact links live only in the footer; the homepage has no contact section.
  [HomepageGameShowcase.astro](src/components/HomepageGameShowcase.astro) owns
  the homepage showcase's repository-data integration, Kolkata calendar range,
  pre-rendered Month choices, mobile game selection, reduced-motion handling,
  browser navigation lifecycle, and public URL state. Embla owns mobile dragging,
  looping, and sliding; the controller synchronizes icons and accessible slide
  state, and recreates the carousel after month or responsive layout changes.
  [absences.json](src/data/games/absences.json) owns shared reason artwork/default
  messages and inclusive dated ranges independently of actual game results.
  [absences.ts](src/data/games/absences.ts) validates dates, reasons, messages,
  paths, and nonoverlap (including future endpoints), then prepares compact ranges
  visible through the showcase's Kolkata date. Begun absences can extend the first
  selectable month; future-only ranges cannot. Actual results take precedence.
  [BaseLayout.astro](src/layouts/BaseLayout.astro) owns the document shell, SEO
  metadata, navigation, and Google Fonts. Analytics are provided through Cloudflare;
  the site does not include an Umami tracker. Shared design tokens,
  responsive layouts, and article styles live in [global.css](src/styles/global.css).
- [FolderNavigationLayout.astro](src/layouts/FolderNavigationLayout.astro) wraps
  all Blog, Notes, and People articles at the site's full content width. At
  viewport widths of 1680px and above, matching flexible rails fill the space
  outside that width with 24px article gaps and 16px viewport margins;
  missing rails leave the article centered. Both rails
  are sticky and independently scrollable. Below that breakpoint, navigation
  becomes separate, initially collapsed disclosures above the article.
  Directory metadata alone enables the left folder explorer.
  [TableOfContents.astro](src/components/TableOfContents.astro) owns the right
  “On this page” navigation, using Astro's rendered H1–H6 heading metadata and
  existing anchor IDs, excluding the generated footnote heading. The shared layout
  limits TOCs to H1–H3 for all pages with directory navigation, including overviews
  and descendants across collections; standalone pages retain H1–H6.
  Its links are
  rendered statically; a browser controller marks the current section accessibly at
  a 96px reading offset, selecting the final heading at the document bottom.
  TOC links share the folder explorer's purple underline on hover and keyboard focus,
  preserving their normal text color and weight. These links and the previous/next
  links reveal their underline from left to right over 180ms, with no transition
  under reduced motion. The folder explorer's current-page underline stays visible.
  Entries without eligible headings have no TOC. Notes pass their effective `toc` metadata
  to the layout's `showToc` prop; `false` omits only the TOC. Other collections
  retain the layout default of `true`. Heading links respect reduced motion.
  [folderNavigation.ts](src/components/folderNavigation.ts) builds the tree from
  selected public entries; [FolderNavigationNode.astro](src/components/FolderNavigationNode.astro)
  renders recursive disclosures with caret colors cycling blue, orange, green,
  and purple by nesting depth, overview links, and current-page state.
  Dated notes, root overviews, and standalone overview links show a muted age
  in Space Mono at the right edge of their links. Each collapsed subdirectory
  shows the age of its newest dated note at any depth. The tree builder excludes
  overview dates and undated notes from this calculation. CSS hides the
  subdirectory age while its disclosure is open. The visible unit letters are lowercase.
  The age uses completed days, weeks, months, or years on the Kolkata calendar.
  The browser updates it on page load and history restoration. Screen readers
  receive the full age, and undated or future-dated entries show no age.
  `FolderNavigationLayout.astro` animates folder expansion and collapse while
  respecting reduced motion; `global.css` owns vertical child guides and row hover styling. Tree
  membership follows folder metadata independently of authored entry URL overrides.
  Folder sorting rules order note links by title or public date in either direction;
  undated notes stay last, date ties use ascending natural titles, and title ties
  use entry IDs. Subfolders remain first and alphabetically ordered. Ancestor rules
  apply even when a folder has no directly selected notes; feeds are unaffected.
  Below directory articles in all three collections, page links connect adjacent
  direct notes in the same folder. In title-sorted and oldest-first folders, the
  left link leads to the note above in the sidebar and the right link to the
  note below. Newest-first folders (`-publishDate`) reverse that placement.
  In either date sort, links between notes with different publication dates show
  Older on the left and Newer on the right. Links involving undated or same-date
  notes use Previous on the left and Next on the right. A sole note in a
  date-sorted folder has neither.
  Folder overviews link Next to their first direct note in sidebar order.
  In title-sorted folders, that first note links back to the overview with
  Previous when available. Links never wrap or cross into subfolders, and
  empty folders have none. The shared layout groups the article and its bottom
  links in one column while preserving the article's preview markup.
  The directory root is the explorer's sole heading and mobile disclosure; there
  is no additional Browse heading.
  Unrelated pages keep their existing layout; no site-wide explorer is created.
- [ImageZoom.astro](src/components/ImageZoom.astro), included by `BaseLayout`,
  enhances images in entry bodies and authored blog/notes indexes in the browser.
  Clicking or keyboard-activating an image, including a linked image, opens a
  viewport-constrained native modal lightbox with its existing caption. It owns
  dismissal, scroll locking, and focus restoration. Note-preview images are
  excluded; generated Markdown and fetched preview HTML remain unchanged.
- [GameShowcaseFrame.astro](src/components/GameShowcaseFrame.astro) owns the game
  showcase's shared typography, controls, mobile icon selector and carousel
  viewport/track, responsive card grid, and card chrome.
  [gamePresentation.ts](src/components/gamePresentation.ts)
  shares game labels, icons, and card presentation metadata with the selector.
  [GameShowcaseMonth.astro](src/components/GameShowcaseMonth.astro) is the
  presentation-only composition interface for normalized game results and shared
  absence ranges;
  [GameShowcaseMonthCard.astro](src/components/GameShowcaseMonthCard.astro) owns
  the repeated calendar structure, explicit game illustrations, and focusable
  day cells using the shared abbreviation tooltip styling in `global.css`.
  Absence cells reference cacheable public artwork. They perform
  no data loading and own no navigation or URL state.
- [blog/index.astro](src/pages/blog/index.astro) requires the generated blog index,
  sorts entries newest first with ID tie-breaking, and filters `displayInFeed`.
  Hiding an entry from the feed does not unpublish its individual page.
  Blog entry pages without directory navigation link to adjacent feed posts below
  the article, with Older on the left and Newer on the right. Same-date neighbors
  use Previous and Next. Feed-excluded entries have no feed navigation.
  [FeedCard.astro](src/components/FeedCard.astro) owns blog/notes card markup,
  optional dates for ordinary entries, the blue `./` directory prefix, and rendered directory marker
  bodies resolved through the `directoryCards` collection. Marker Markdown replaces
  directory descriptions; directory cards omit dates; ordinary cards keep their frontmatter descriptions;
  directory badges use marker tags exclusively, while overview pages and ordinary
  cards retain their own tags. There is no fallback to overview tags;
  [publication.ts](src/utils/publication.ts) owns their newest-first ordering with
  English ID tie-breaking and date labels, also used by dated entry headers.
- `src/pages/blog/[...slug].astro`, `src/pages/notes/[...slug].astro`, and
  `src/pages/people/[...slug].astro` generate individual pages and preserve nested
  slugs. Shared article body text reduces to `1rem` at viewport widths up to 520px.
  Individual Notes bodies use the additional `note-body` class for tighter
  paragraph and list margins in `global.css`, including in fetched note previews.
  [notes/index.astro](src/pages/notes/index.astro) renders the dated notes
  feed from its authored collection index. Published overviews of top-level
  directories appear as cards, alphabetically before ordinary dated notes.
  Both physically nested directories and directories with an explicit parent
  are excluded from the feed. `directory: true` enables directory
  navigation; selected root overviews carry the `directoryCard` reference. Blog
  cards render the same content while retaining `displayInFeed`. Blog reading time and series links come
  from [readingTime.ts](src/utils/readingTime.ts) and [series.ts](src/data/series.ts);
  unknown series fail during page rendering.
- [\[...slug\].astro](src/pages/[...slug].astro) renders only imported Pages at
  root-relative URLs, preserving nested slugs. It uses BaseLayout and article
  typography with an H1 title, optional description, and body; it has no TOC,
  directory navigation, feed, back link, or NotePreview controller. No header links
  are added automatically.
- People currently have individual pages but no `/people` index template, even
  though their collection definition requires an imported index document. Keep
  this implementation distinction visible when working on indexes or marker links.

### 5. Browser note previews

- Start with [NotePreview.astro](src/components/NotePreview.astro), included by the
  blog, notes, and people entry templates. It owns link highlighting, hover/focus behavior,
  fetching and caching target page HTML, panel positioning, keyboard dismissal,
  and touch-triggered modal bottom sheets.
- Eligible routes come from non-root collections in the registry; Pages neither
  opens previews nor acts as a preview target. External links, collection
  roots, same-page links, and links bearing `data-no-preview` use normal
  navigation. Preview content does not recursively open further previews.
- Touch taps on eligible links open a native modal bottom sheet with a visible
  icon-only close button without a colored background, backdrop dismissal, page
  scroll locking, and focus restoration. The toolbar reads “Preview · Open page”,
  with Open page linking to the original destination, including its fragment.
  Note titles remain plain text without a link or underline;
  links inside previews navigate normally. Mouse hover and keyboard focus retain
  floating previews and normal click/Enter navigation. Modified clicks and explicit
  new-window links navigate normally. Sheet headers stay visible while reading;
  opening motion respects reduced motion. A downward touch drag beginning at the
  top of the preview moves the sheet and dismisses it after a sufficient pull;
  shorter drags snap back. Gestures starting farther down the content retain
  ordinary scrolling. Controls, links, nested scrollers, selection, and multitouch
  gestures are excluded; snap-back transitions respect reduced motion.
  Preview-link hover styling applies only to hover-capable devices to avoid
  sticky pressed appearances after touch dismissal; keyboard focus remains visible.
  Following Open page in the same tab dismisses the sheet before navigation.
  Page exit and restoration from the browser's history cache clear previews so
  returning with Back resumes the original page with the preview closed.
- Fetched pages must expose `.article > .article-header` and
  `.article > .article-body`. This markup is a contract with page presentation;
  coordinate selector changes across both. Failed fetches provide a normal link.
- Previews keep the site's YouTube players with validated embed URLs. Closing
  a preview removes its live players and stops playback. Other frames are removed
  from the fetched content.
- Preview HTML is cached once per note URL, independently of fragments. Before
  IDs are removed, their values are retained in preview-only data attributes.
  Each opening scrolls only the panel to the linked heading or block, keeping the
  whole note available. Missing, malformed, or absent fragments open at the top.

### 6. Development lifecycle and deployment

- [package.json](package.json) delegates `dev`, `dev:writing`, and `build` to
  [site.mjs](scripts/site.mjs). It owns environment loading, initial vault import,
  the vault watcher, serialized reimports, development lock, and Astro shutdown.
  The watcher refreshes after Markdown or supported media attachments change.
  The loader's separate watcher observes generated Markdown, not the source vault.
- `build` imports published content, runs Astro check, then builds `dist/` only if
  checking succeeds. `preview` serves existing output without importing or rebuilding.
  These describe the user's workflows; the verification prohibition below still applies.
- [.github/workflows/deploy.yml](.github/workflows/deploy.yml) checks out website
  code and private vault `main`, builds with `VAULT_PATH`, and deploys the static
  artifact to Pages. Website pushes to `main` and manual dispatch trigger it.
- [Supabase migrations](supabase/migrations) own the Library recommendation
  queue schema and access policies. Generic recommendations use category `other`
  and store the required recommendation text in `title`. Recommender name and
  reason are optional, and year, author, and band name must be null. Apply the
  migrations from the repository root to the linked Supabase project, separately
  from the GitHub Pages build. Set the website's Actions variables
  `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the project URL
  and its `sb_publishable_` key. Use the same variables in `.env` for local use.
  `SIMULATE_LIBRARY_RECOMMENDATIONS=true` enables local success simulation on
  the Library landing page and category forms without posting to Supabase.
  Production builds ignore this flag.
- [.github/workflows/pr-dependencies.yml](.github/workflows/pr-dependencies.yml)
  runs `npm ci --strict-peer-deps` on Dependabot pull requests targeting `main`.
  The `npm dependency install` job skips other PRs, which satisfies the required
  check. It uses Node.js 24 and needs no vault access or repository secrets.
  GitHub's branch ruleset controls enforcement and direct-push bypass access.
- [.github/dependabot.yml](.github/dependabot.yml) checks npm weekly on Mondays,
  grouping minor/patch version updates and leaving majors separate, and GitHub
  Actions monthly with individual PRs. Each ecosystem allows three open version
  PRs; merges are manual. Security alerts and updates require GitHub settings.
- [rebuild-website.yml](docs/workflows/rebuild-website.yml) is a copy of the trigger
  workflow intended for the separate vault repository, not an active workflow here.
  Deployment setup and credential roles are documented in
  [Deployment.md](docs/understanding/codex-authored/Deployment.md).
- [integration.mjs](src/dev-admin/integration.mjs) injects `/admin`, the single-result
  game ingestion page, and its same-origin preview/save endpoint only for Astro's
  development command. These sources stay outside `src/pages` so production builds
  emit no admin route. Browser parsing and schema feedback reuse `src/data/games/`;
  [validation.ts](src/data/games/validation.ts) owns normalized candidate and
  persisted-array validation for static loading and admin ingestion.
  [persistence.ts](src/data/games/persistence.ts) is the Node-only owner of fixed
  game paths, persisted reads, and atomic replacement for admin ingestion.
  The admin browser invalidates previews immediately on edits and disables draft
  controls during saves; saving requires a successful preview of the current draft.

### Supporting documentation

[DEVELOPMENT.md](docs/understanding/codex-authored/DEVELOPMENT.md) explains authoring
and local workflows; [Design.md](docs/Design.md) records visual design context.

## Core principle

Implement the simplest complete solution to the user's stated requirement.
Minimize implementation surface and independent change points. Prefer reuse when
it makes the codebase easier to understand and change as a whole. Treat line count
as supporting evidence, not a target: do not compress code at the expense of
clarity, correctness, or useful structure.
Optimize for clarity and ease of change, not for hypothetical future needs.

## Scope

- Treat the user's current request as the source of truth.
- Make the smallest coherent change that satisfies it.
- Before adding code, inspect the relevant implementation for existing components,
  utilities, styles, dependencies, and platform features that can satisfy the
  requirement.
- Judge scope by the resulting implementation, not only by the size of the diff.
  Consolidate duplication when it is directly exercised by the requested change;
  propose broader cleanup separately.
- Do not add adjacent features, generalized frameworks, or speculative extension points.
- Do not refactor unrelated code while completing a focused task.
- If a broader design would materially increase scope or complexity, ask before pursuing it.

## Design

- Prefer, in order, an existing project implementation, a platform feature, an
  established library, and finally custom code.
- Before writing a substantial custom implementation, check whether an existing
  dependency or a focused, well-maintained library already solves the problem.
  Prefer the library when it removes meaningful custom code and its security,
  runtime, bundle-size, and maintenance costs are reasonable. Do not add a
  dependency for behavior that is clearer and comparably small using the language
  or platform directly.
- Add a focused dependency when it provides a clearer, more reliable, or more
  maintainable solution than implementing the same capability locally; consider
  its security, runtime, and bundle-size costs before adding it.
- Avoid interfaces, adapters, factories, registries, and configuration layers with only one real use case.
- Treat two implementations of the same user-facing concept or workflow as a
  prompt to evaluate reuse. Share them when they represent the same concept, are
  expected to change together, and their differences can be expressed without
  obscuring behavior. Do not use proximity to each consumer as a reason to retain
  meaningful duplication.
- Prefer a small function or a few explicit statements over a generic subsystem.
- Prefer deleting, consolidating, or reusing code over adding a parallel
  implementation. Avoid abstractions that introduce as much code or indirection as
  they remove, including universal components controlled by many mode flags.
- Do not implement requirements that exist only in anticipated future work.

## Working with existing code

- Follow the repository's established conventions unless the user asks to change them.
- Preserve existing behavior outside the requested change.
- Respect user-authored and in-progress changes; do not overwrite or clean them up without permission.
- When documentation or an old task plan conflicts with the user's current direction, surface the conflict instead of silently expanding the work.

## Testing and verification

- Never run tests, even when a test suite exists.
- Do not introduce a test suite unless the user explicitly asks for one.
- Never verify changes yourself. Do not run builds, linters, type checks, previews,
  development servers, manual checks, or other verification commands.
- Do not tell the user merely to "test the changes." After making code changes,
  end the response with concise, concrete steps the user can follow to verify the
  affected behavior.
- Clearly state when no verification was performed, in accordance with these
  instructions.

## Code readability

Optimize for a reader understanding the behavior in one continuous read,
with minimal jumping between definitions. This does not justify duplicating a
shared concept across consumers. Prefer a well-named shared component or function
when it creates one authoritative place to understand and change behavior.

### Flow and expressions

- Write operations in the order you would explain the task: establish inputs,
  handle exceptional cases, perform the main work, produce the result.
- Prefer early returns when they reduce nesting and clarify the normal path.
- Give distinct decisions their own statements. Avoid nested ternaries and
  expressions that combine several business rules.
- Use intermediate variables when they name a meaningful concept or explain
  an expression; avoid aliases that add no meaning.
- Separate distinct logical steps with blank lines.
- Follow the repository's established formatting style.

### Functions and boundaries

- Keep related logic together. Extract a shared component or helper when it removes
  meaningful duplication, establishes one authoritative implementation of a
  concept, names a meaningful operation, or hides substantial detail.
- When several files repeat the same structure with small data differences,
  consider one shared implementation with explicit inputs. Keep separate
  implementations when they have different reasons to change or sharing would
  require numerous mode flags or obscure important differences.
- Do not split cohesive functions merely to make them shorter. Avoid helpers
  that force navigation without making the caller easier to understand.
- Make each file responsible for a coherent part of the behavior. Do not use
  arbitrary function-length or file-length limits.
- Use names that describe domain meaning and actual behavior. Make filesystem
  access, persistence, and significant mutation apparent through names and
  explicit inputs or outputs.

### Data flow

- Prefer explicit inputs and returned results over mutations that silently
  prepare shared objects for later functions.
- Local mutation is fine. When shared mutation is necessary, make ownership
  and the mutation contract clear.
- Avoid generic context objects that mix lookup data, mutable working state,
  and accumulated outputs. Group values by a clear shared purpose.
- Keep return shapes predictable. For example, a transformation that can
  produce multiple nodes should consistently return an array of nodes.
- Store only data used by the current implementation. Do not add unused
  fields, discriminator tags, or intermediate representations for future work.

### Errors and explanations

- Catch only failures the code can handle meaningfully. Do not turn unexpected
  errors into success-shaped defaults.
- Include the affected input and useful context in error messages.

### Comments and documentation

- Prefer clear names and straightforward structure over explanatory comments.
- Add comments when they preserve information that is not apparent from the code,
  such as a domain rule, architectural boundary, ordering dependency,
  compatibility constraint, non-obvious fallback, or intentional limitation.
- Require a module-level comment only when a module's purpose, workflow, side
  effects, or boundaries are not evident from its name and public structure.
  Always document important filesystem mutations, publishing rules, generated
  output ownership, public contracts, and unusual lifecycle behavior. Small route
  templates, components, configuration files, and simple utilities do not need
  boilerplate module comments.
- Introduce a function with a comment only when its contract, mutation,
  assumptions, or failure behavior cannot be communicated clearly by its name and
  signature.
- Within complex functions, explain rules behind non-obvious phases and branches,
  including ordering, precedence, fallback behavior, and exceptional cases.
- Use a small example when it explains a transformation, path convention, or data
  shape more clearly than an abstract description.
- Do not narrate syntax, restate types, or document facts immediately visible in
  the implementation. Keep necessary comments accurate and concise. If ordinary
  behavior requires extensive comments, first look for a simpler implementation.

## Communication

- Be concise and concrete.
- Explain tradeoffs before introducing meaningful complexity.
- Ask for clarification only when different interpretations would materially change the result.
- If a simpler solution meets the requirement, prefer it and mention any limitation briefly.
