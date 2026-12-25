// Downloads: Chrome saves each one itself, into its own download folder and under a free name, and says
// where it went. The driver only listens. patchright would have Chrome save to a temp folder and copy
// from there, but once anything puts Chrome's download setting back, that copy is never there.

// Follows every download of the browser. `next()` resolves with the next one to start:
// { name, url, saved }, where `saved` resolves with the file's path once Chrome has written it.
export async function watchDownloads(context, log) {
  const running = new Map();
  let waiting = [];
  const cdp = await context.browser().newBrowserCDPSession();
  cdp.on('Browser.downloadWillBegin', ({ guid, url, suggestedFilename: name }) => {
    const saved = new Promise((resolve, reject) => running.set(guid, { name, resolve, reject }));
    saved.then((file) => log(`downloaded ${file}`), (err) => log(err.message));
    for (const tell of waiting) tell({ name, url, saved });
    waiting = [];
  });
  cdp.on('Browser.downloadProgress', ({ guid, state, filePath }) => {
    const download = running.get(guid);
    if (!download || state === 'inProgress') return;
    running.delete(guid);
    if (state === 'completed' && filePath) download.resolve(filePath);
    else download.reject(new Error(`the download of ${download.name} ended as ${state}${filePath ? '' : ', with no file path from Chrome'}`));
  });
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'default', eventsEnabled: true });
  return { next: () => new Promise((resolve) => waiting.push(resolve)) };
}
