# What a real shop supplies

1. Company name, logo, phone number and address.
2. The machine list with the largest part each can hold (`src/domain/machines.js`).
3. The metals they stock and the finishes they offer (`src/domain/materials.js`).
4. Certificates with numbers and end dates.
5. The answer times they will really keep. The home page and the board both use them.
6. Photos of their own floor and parts, with the customer's permission. The film can be made again with one of their parts.
7. A small secure server for requests and files, with access limited to staff. Drawings are confidential, and parts under export control (in the US, ITAR and EAR) must not be sent through a normal web form at all.
8. The inspection report they already use, so the sample page matches it.

Before launch: remove `noindex` in `src/layout/head.html`, the concept labels, and set `IS_DEMO` to `false`.
