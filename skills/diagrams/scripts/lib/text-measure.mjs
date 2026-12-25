import { CHAR_WIDTH, LINE_HEIGHT } from './excalidraw.constants.mjs';

/** Width and height Excalidraw needs to show these lines in this font ({ family, size }). */
export function measureLines(lines, font) {
  const longest = lines.reduce((widest, line) => Math.max(widest, [...line].length), 0);
  return {
    width: Math.ceil(longest * font.size * CHAR_WIDTH[font.family]) + 4,
    height: Math.ceil(lines.length * font.size * LINE_HEIGHT[font.family]),
  };
}

/** Height of one line in this font. */
export function lineHeightOf(font) {
  return font.size * LINE_HEIGHT[font.family];
}
