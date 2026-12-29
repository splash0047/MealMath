// Test transport only. Never bundled in the customer UI.
export function installTab(lines) {
  window.surface = "browser";
  window.lines = lines;
  window.draw = () => {
    const c = document.createElement("canvas");
    c.width = 1150;
    c.height = window.lines.length * 80 + 40;
    const g = c.getContext("2d");
    g.fillStyle = "white";
    g.fillRect(0, 0, c.width, c.height);
    g.font = "bold 46px Arial";
    g.fillStyle = "black";
    window.lines.forEach((s, i) => g.fillText(s, 30, 62 + 80 * i));
    return c;
  };
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getDisplayMedia: async (options) => {
        if (options.audio !== false) throw Error("Audio requested");
        if (window.surface === "denied")
          throw new DOMException("denied", "NotAllowedError");
        const canvas = window.draw();
        const stream = canvas.captureStream(10);
        window.track = stream.getVideoTracks()[0];
        window.track.getSettings = () => ({ displaySurface: window.surface });
        return stream;
      },
    },
  });
}
export function installFrame(lines) {
  window.MealMathFrame = {
    request(key) {
      const c = document.createElement("canvas");
      c.width = 1150;
      c.height = lines.length * 80 + 40;
      const g = c.getContext("2d");
      g.fillStyle = "white";
      g.fillRect(0, 0, c.width, c.height);
      g.font = "bold 46px Arial";
      g.fillStyle = "black";
      lines.forEach((s, i) => g.fillText(s, 30, 62 + 80 * i));
      const data = c.toDataURL("image/jpeg", 0.93).split(",")[1];
      const send = (msg) =>
        window.postMessage(key + ":" + msg, location.origin);
      send("!waiting");
      for (let i = 0; i < data.length; i += 65536)
        send("+" + data.slice(i, i + 65536));
      send("=");
    },
    cancel() {},
  };
}
