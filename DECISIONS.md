# Decisions

- **Plain HTML, CSS and JavaScript modules with Vite.** Every page is real HTML, so search engines read it.
- **One part tells the whole story.** The same housing is drawn, cut, measured, made in five metals and quoted.
- **The film follows a real toolpath.** The path was planned first, and the shape left behind at every frame was worked out from it. The X, Y and Z on the page are the true place of the cutter in that frame.
- **The drawing lies exactly on the photo** because both use the same camera (`src/data/lines.json`).
- **The film always shows whole.** It hangs from the lower right corner and fades into the dark, so the part is never cropped at any window size.
- **Three.js is used once,** for the visitor's own part, and loads when that section is near.
- **Files stay with the visitor.** STL and STEP are read in the browser. Only a name, sizes and a small picture go from page to page.
- **The checker says if a part fits, not what it costs.** A price from a robot is often wrong, and a shop has to stand by it. A person prices it within a working day.
- **Inches or millimetres everywhere.** The first choice follows the visitor's language, and is remembered.
- **± is drawn as double,** because the size may miss on either side. A hair is taken as 0.07 mm.
- **Bore limits are H7.** Sampling follows the common zero-accepted table for a 1.0 % quality level. Measured values are made up and marked.
- **No certificates, reviews or customer names.** Dashed boxes show where a real shop puts its own.
- **The board counts working hours,** puts the least time left first, and gathers every missing answer into one email.
- **Phones have no scroll film.** A short film plays once, and each step can be tapped.
- **The next page is cut across the last one.** Later pages come from the left, earlier ones from the right.
- **An iPhone shows about 660 pixels between its bars.** Every section is checked at that height.
- **Pages show their heading at once and the rest when the tool is built,** so nothing jumps while loading.
