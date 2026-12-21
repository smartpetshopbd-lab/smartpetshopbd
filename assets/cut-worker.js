// Product background removal in a background thread, so the admin app never freezes while the AI model works.
// Uses @imgly/background-removal (ISNet model, runs on the device, free). Message: { id, blob } -> { id, blob } or { id, error }.
import { removeBackground } from 'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm';

self.onmessage = async e => {
  const { id, blob } = e.data || {};
  try {
    const out = await removeBackground(blob, {
      model: 'isnet_fp16', output: { format: 'image/png', quality: 1 },
      publicPath: 'https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/',
    });
    self.postMessage({ id, blob: out });
  } catch (err) { self.postMessage({ id, error: String((err && err.message) || err) }); }
};
self.postMessage({ ready: true });
