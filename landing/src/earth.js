// Orthographic projection. The land mask is the app's Natural Earth raster.
export function globe(canvas, universities, select) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const rad = Math.PI / 180;
  const point = ({ lat, lng }) => [Math.cos(lat * rad) * Math.sin(lng * rad), Math.sin(lat * rad), Math.cos(lat * rad) * Math.cos(lng * rad)];
  const pins = universities.filter((u) => u.location).map((u) => ({ u, p: point(u.location) }));
  const land = [];
  const mask = new Image();
  mask.onload = () => {
    const temp = document.createElement('canvas');
    temp.width = mask.width;
    temp.height = mask.height;
    const c = temp.getContext('2d');
    c.drawImage(mask, 0, 0);
    const { data, width, height } = c.getImageData(0, 0, temp.width, temp.height);
    for (let lat = -89; lat < 90; lat += 1.35) {
      for (let lng = -180; lng < 180; lng += 1.35 / Math.cos(lat * rad)) {
        const x = Math.floor(((lng + 180) / 360) * width),
          y = Math.floor(((90 - lat) / 180) * height);
        if (data[(y * width + x) * 4] > 127) land.push(point({ lat, lng }));
      }
    }
    draw();
  };
  mask.src = '/land.png';
  let lat = 37,
    lng = 56,
    chosen,
    frame,
    visible = [];
  function draw() {
    const a = Math.cos(lng * rad),
      b = Math.sin(lng * rad),
      c = Math.cos(lat * rad),
      d = Math.sin(lat * rad);
    function project([x, y, z]) {
      const depth = x * b + z * a;
      if (depth * c + y * d < 0) return;
      return [360 + 344 * (x * a - z * b), 360 - 344 * (y * c - depth * d)];
    }
    const dot = (x, y, r, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fill();
    };
    ctx.clearRect(0, 0, 720, 720);
    dot(360, 360, 346, '#301064');
    ctx.fillStyle = '#987cc4';
    for (const p of land) {
      const xy = project(p);
      if (xy) ctx.fillRect(xy[0] - 1.7, xy[1] - 1.7, 3.4, 3.4);
    }
    visible = [];
    for (const { u, p } of pins) {
      const xy = project(p);
      if (!xy) continue;
      visible.push({ u, x: xy[0], y: xy[1] });
      dot(...xy, 4.4, '#ffcf72');
    }
    const pin = visible.find((p) => p.u === chosen);
    if (pin) {
      dot(pin.x, pin.y, 16, '#fff');
      dot(pin.x, pin.y, 12, '#301064');
      dot(pin.x, pin.y, 8, '#ffcf72');
    }
  }
  let drag;
  canvas.onpointerdown = (e) => {
    cancelAnimationFrame(frame);
    drag = { x: e.clientX, y: e.clientY, lng, lat };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    const k = 150 / canvas.clientWidth;
    lng = drag.lng - (e.clientX - drag.x) * k;
    lat = Math.max(-85, Math.min(85, drag.lat + (e.clientY - drag.y) * k));
    draw();
  };
  canvas.onpointercancel = () => {
    drag = null;
  };
  canvas.onpointerup = (e) => {
    if (!drag) return;
    const dist = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
    drag = null;
    if (dist > 6) return;
    const box = canvas.getBoundingClientRect(),
      k = 720 / box.width;
    const near = visible
      .map(({ u, x, y }) => ({ u, d: Math.hypot(x - (e.clientX - box.left) * k, y - (e.clientY - box.top) * k) }))
      .filter((p) => p.d < 14 * k)
      .sort((a, b) => a.d - b.d);
    if (near.length) select(near[0].u);
  };
  draw();
  return (u) => {
    cancelAnimationFrame(frame);
    chosen = u;
    if (!u?.location) return draw();
    const start = performance.now(),
      fromLat = lat,
      fromLng = lng;
    const delta = u.location.lng - lng;
    const turn = delta - 360 * Math.round(delta / 360);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function move(now) {
      const t = reduced ? 1 : 1 - Math.pow(1 - Math.min(1, (now - start) / 620), 3);
      lat = fromLat + (u.location.lat - fromLat) * t;
      lng = fromLng + turn * t;
      draw();
      if (t < 1) frame = requestAnimationFrame(move);
    }
    frame = requestAnimationFrame(move);
  };
}
