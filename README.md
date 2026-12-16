# NoEdit

Passport and visa photo size tool: https://noeditphoto.com

- Crop and resize only. The background and the face are never changed.
- Photos are processed in the browser and are never uploaded.
- Every size comes from a government page (see `docs/src/specs.js` for the sources).
- No acceptance is promised. The authority that receives the application decides.

The site is the `docs/` folder (plain HTML, CSS and JavaScript, no build step).

Every page shares one header and footer. After adding a page, list it in `tools/site_chrome.py` and run `python3 tools/site_chrome.py`; `npm test` fails if a page drifts. `tools/make_icons.py` redraws the icon set.

## Tests

    npm test

Unit tests and static site checks run in Node. The end-to-end tests need Chrome (`CHROME=/path/to/chrome`).
