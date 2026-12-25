const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Text from the diagram is never markup: escape it before it joins an HTML or SVG string. */
export const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g, (char) => ESCAPES[char]);

export const byIdIn = (root, id) => root.querySelector(`#${id}`);
