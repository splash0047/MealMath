// One job per worker. Tesseract's filesystem is in WASM memory.
self.onmessage = async ({ data }) => {
  try {
    const mod = await TesseractCore({ print: () => {}, printErr: () => {} });
    mod.FS.writeFile(
      "/eng.traineddata",
      Uint8Array.from(atob(english), (c) => c.charCodeAt(0)),
    );
    mod.FS.writeFile("/input", new Uint8Array(data));
    const api = new mod.TessBaseAPI();
    if (api.Init(null, "eng", 1, null) !== 0) throw Error();
    api.SetVariable("tessedit_pageseg_mode", "6");
    if (api.SetImageFile(1, 0) === 1) throw Error();
    const text = api.GetUTF8Text();
    api.End();
    self.postMessage(text);
  } catch {
    self.postMessage(null);
  }
  self.close();
};
