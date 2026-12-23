import l5 from '@fontsource/m-plus-rounded-1c/files/m-plus-rounded-1c-latin-500-normal.woff2';
import l8 from '@fontsource/m-plus-rounded-1c/files/m-plus-rounded-1c-latin-800-normal.woff2';
import x5 from '@fontsource/m-plus-rounded-1c/files/m-plus-rounded-1c-latin-ext-500-normal.woff2';
import x8 from '@fontsource/m-plus-rounded-1c/files/m-plus-rounded-1c-latin-ext-800-normal.woff2';

const LATIN = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122';
const EXT = 'U+0100-0130, U+0132-0151, U+0154-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1E00-1E9F';

/** Altyazı tuvale çizildiği için font, ilk kareden önce belleğe alınır (ğ, ş, İ, ı dahil) */
export const fontsReady = Promise.all(
  (
    [
      [l5, '500', LATIN],
      [x5, '500', EXT],
      [l8, '800', LATIN],
      [x8, '800', EXT],
    ] as const
  ).map(async ([src, weight, unicodeRange]) => {
    const f = new FontFace('M PLUS Rounded 1c', `url(${src}) format('woff2')`, { weight, unicodeRange });
    document.fonts.add(await f.load());
  }),
).catch(() => undefined);
