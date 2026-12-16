# NoEdit

Passport and visa photo size tool: https://noeditphoto.com

- Crop and resize only. The background and the face are never changed.
- Photos are processed in the browser and are never uploaded.
- Every size comes from a government page (see `docs/src/specs.js` for the sources).
- No acceptance is promised. The authority that receives the application decides.

The site is the `docs/` folder (plain HTML, CSS and JavaScript, no build step).

## Tests

    npm test

Unit tests and static site checks run in Node. The end-to-end tests need Chrome (`CHROME=/path/to/chrome`).
