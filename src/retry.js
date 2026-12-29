// Phones lose their connection for a moment all the time: what breaks off while loading is asked
// for again, a little later each time. `load` is told what went wrong the time before.
export async function retry(load, waits = [500, 2000, 5000]) {
  let problem;
  for (const ms of waits) {
    try { return await load(problem); } catch (err) { problem = err; }
    await new Promise(r => setTimeout(r, ms));
  }
  return load(problem);
}

// The same for a script: retryImport(() => import('./x.js')). Older versions of Chrome remember a
// failed import for as long as the page is open, so there the file is asked for under a new address.
// (Chrome names the file in its message; browsers that don't, don't need this.)
export const retryImport = (load, from = url => import(/* @vite-ignore */ url)) => retry(problem => {
  const file = /https?:\S+\.js/.exec(problem?.message)?.[0];
  return file ? from(`${file}?${Date.now()}`) : load();
});
