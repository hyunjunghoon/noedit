// Photo specs. Every number here must come from a government page (see `source`).
// Checked 2026-12-14 / 2026-12-15; US visa and Schengen pages again on 2026-12-21. Do not add a spec without an official source.
export const SPECS = {
  'us-passport-print': {
    label: 'US passport (print, 2 x 2 in)',
    mode: 'crop',
    out: { kind: 'print', wMm: 50.8, hMm: 50.8, dpi: 300 },
    // head (chin to top of head) 1 in to 1 3/8 in on a 2 in photo
    head: { min: 1 / 2, max: 1.375 / 2, target: 0.59 },
    sheet: { count: 2 },
    source: 'https://travel.state.gov/content/travel/en/passports/how-apply/photos.html',
  },
  'us-visa-dv-digital': {
    label: 'US visa / DV (digital, 600 x 600 px)',
    mode: 'crop',
    out: { kind: 'digital', wPx: 600, hPx: 600, maxBytes: 240000, maxCompression: 20 },
    // head 50% to 69% of image height; square 600-1200 px; JPEG <= 240 kB; JPEG compression ratio <= 20:1
    head: { min: 0.5, max: 0.69, target: 0.6 },
    source: 'https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/photos/digital-image-requirements.html',
  },
  'schengen-visa-print': {
    label: 'Schengen visa (print, 35 x 45 mm)',
    mode: 'crop',
    out: { kind: 'print', wMm: 35, hMm: 45, dpi: 600 },
    // face height 32-36 mm (70-80% of the photo)
    head: { min: 32 / 45, max: 36 / 45, target: 34 / 45 },
    // The German sample sheet measures from the chin to the top of the head, not the top of the hair
    // (and, because that point is hard to find under hair, rejects only below 27 mm or above 40 mm).
    crown: 'skull',
    sheet: { count: 3 }, // one row; two rows would not leave room for the ruler line on 4 x 6
    source: 'https://polen.diplo.de/resource/blob/486502/58f8976829936d761e5fea25f43acdc5/visa-foto-en-data.pdf',
  },
  'uk-passport-online': {
    label: 'UK passport (online application, check only)',
    // GOV.UK: "Do not crop your photo - it will be done for you". So: checks only, no crop.
    mode: 'check',
    file: { minW: 600, minH: 750, minBytes: 50 * 1024, maxBytes: 10 * 1000 * 1000 },
    source: 'https://www.gov.uk/photos-for-passports',
  },
  'nz-passport-online': {
    label: 'New Zealand passport (online application, check only)',
    // passports.govt.nz: .jpg/.jpeg, 250 KB-5 MB, 900-4500 px wide, 1200-6000 px high, 3:4.
    // The official head-size number is not confirmed yet, so this spec only checks the file.
    mode: 'check',
    file: { minW: 900, maxW: 4500, minH: 1200, maxH: 6000, aspect: 3 / 4, minBytes: 250 * 1024, maxBytes: 5 * 1000 * 1000 },
    source: 'https://www.passports.govt.nz/passport-photos/',
  },
};

// Guide page for each document, shown next to the official link in the tool.
export const GUIDES = {
  'us-passport-print': ['./us-passport-photo-4x6/', 'Guide: 2 x 2 in on a 4 x 6 print'],
  'us-visa-dv-digital': ['./us-visa-dv-photo-size/', 'Guide: US visa and DV photo'],
  'schengen-visa-print': ['./schengen-visa-photo-size/', 'Guide: Schengen visa photo'],
  'uk-passport-online': ['./passport-photo-editing-rules/', 'Guide: editing rules by country'],
  'nz-passport-online': ['./passport-photo-editing-rules/', 'Guide: editing rules by country'],
};

export const TOP_SHARE = 0.27; // share of the non-head space left above the head
