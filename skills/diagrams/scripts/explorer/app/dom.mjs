const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Text from the diagram is never markup: escape it before it joins an HTML or SVG string. */
export const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g, (char) => ESCAPES[char]);

/** JSON that can sit inside a script element: no text in it can close the element. */
export const jsonForScript = (content) => JSON.stringify(content).replaceAll('<', '\\u003c');

export const byIdIn = (root, id) => root.querySelector(`#${id}`);
