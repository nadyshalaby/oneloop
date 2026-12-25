/** Making or checking an excalidraw.com share link failed. */
export class ShareLinkError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'ShareLinkError';
  }
}
