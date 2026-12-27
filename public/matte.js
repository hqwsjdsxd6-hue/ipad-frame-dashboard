// Photo matte: fills the bars that `object-fit: contain` leaves beside a
// photo (left/right for a portrait photo on a landscape screen, top/bottom for
// a landscape photo on a portrait screen) with an opaque image made from the
// photo itself. Built once per photo + screen size + variant into a small
// canvas, cached as a JPEG data URL and set as the photo layer's own CSS
// background (so it crossfades with the photo). Never per frame.
//
// Variants (pick with ?matte=S|A|B|C on any page; default is MATTE_DEFAULT):
//   S  Soft match: each half of the photo cover-fills its bar, very
//      heavily blurred (~70px) into large soft colour fields. No overlay.
//   A  Mirrored edge: the photo's own edge is flipped outward into the bar
//      and blurred (~30px), so the picture seems to continue.
//   B  Each half cover-fills its bar with a light blur (~12px); shapes are
//      still recognisable.
//   C  B, plus a soft feather at the seam (the mirrored photo edge fades
//      into the B fill) so there is no hard line.
// Photos are same-origin, so the canvas isn't tainted.
(function () {
  const VARIANTS = {
    S: { scale: 1 / 16, radius: 4, passes: 3, mode: 'half' },
    A: { scale: 1 / 8, radius: 3, passes: 3, mode: 'mirror' },
    B: { scale: 0.25, radius: 2, passes: 3, mode: 'half' },
    C: { scale: 0.25, radius: 2, passes: 3, mode: 'half', feather: true },
  };
  const MATTE_DEFAULT = 'S';
  const OVERSCALE = 1.06; // cover-draw each half slightly larger than its bar

  function requestedVariant() {
    const m = /[?&]matte=([A-Za-z])/.exec(window.location.search || '');
    const v = m ? m[1].toUpperCase() : '';
    return VARIANTS[v] ? v : MATTE_DEFAULT;
  }

  function boxBlur(data, w, h, radius, passes) {
    const tmp = new Float32Array(w * h * 4);
    for (let pass = 0; pass < passes; pass++) {
      for (let dir = 0; dir < 2; dir++) {
        const horizontal = dir === 0;
        const len = horizontal ? w : h;
        const lines = horizontal ? h : w;
        for (let line = 0; line < lines; line++) {
          for (let i = 0; i < len; i++) {
            let r = 0, g = 0, b = 0, n = 0;
            for (let k = -radius; k <= radius; k++) {
              const j = Math.max(0, Math.min(len - 1, i + k)); // clamp: no black fringe
              const idx = (horizontal ? line * w + j : j * w + line) * 4;
              r += data[idx]; g += data[idx + 1]; b += data[idx + 2]; n++;
            }
            const o = (horizontal ? line * w + i : i * w + line) * 4;
            tmp[o] = r / n; tmp[o + 1] = g / n; tmp[o + 2] = b / n; tmp[o + 3] = 255;
          }
        }
        for (let i = 0; i < data.length; i++) data[i] = tmp[i];
      }
    }
  }

  // The whole photo drawn once into a modest canvas with no source rect.
  // Cropping from a canvas (rather than from a huge decoded JPEG with a
  // source rectangle) avoids old-WebKit drawImage quirks with big images.
  function sourceCanvas(img) {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const k = Math.min(1, 640 / Math.max(iw, ih));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(iw * k));
    c.height = Math.max(1, Math.round(ih * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    return { c, ctx };
  }

  // Draws one bar's fill (unblurred) into ctx of size bw x bh.
  // side: 'left'|'right'|'top'|'bottom'.
  function drawHalf(ctx, src, side, bw, bh) {
    const sw = src.width, sh = src.height;
    const rect = side === 'left' ? [0, 0, sw / 2, sh]
      : side === 'right' ? [sw / 2, 0, sw / 2, sh]
      : side === 'top' ? [0, 0, sw, sh / 2]
      : [0, sh / 2, sw, sh / 2];
    const k = Math.max(bw / rect[2], bh / rect[3]) * OVERSCALE; // cover
    const dw = rect[2] * k, dh = rect[3] * k;
    ctx.drawImage(src, rect[0], rect[1], rect[2], rect[3], (bw - dw) / 2, (bh - dh) / 2, dw, dh);
  }

  // The photo's edge, flipped outward, at the photo's on-screen scale.
  function drawMirror(ctx, src, side, bw, bh, fit) {
    const sw = src.width, sh = src.height;
    ctx.save();
    if (side === 'left' || side === 'right') {
      const stripW = Math.min(sw, bw / fit); // source px that cover the bar
      const sx = side === 'left' ? 0 : sw - stripW;
      // Flip horizontally: the photo's edge column lands on the seam and
      // columns further in run outward.
      ctx.translate(bw, 0); ctx.scale(-1, 1);
      ctx.drawImage(src, sx, 0, stripW, sh, 0, (bh - sh * fit) / 2, stripW * fit, sh * fit);
    } else {
      const stripH = Math.min(sh, bh / fit);
      const sy = side === 'top' ? 0 : sh - stripH;
      ctx.translate(0, bh); ctx.scale(1, -1);
      ctx.drawImage(src, 0, sy, sw, stripH, (bw - sw * fit) / 2, 0, sw * fit, stripH * fit);
    }
    ctx.restore();
  }

  const cache = new Map();

  function compute(img, file, screenW, screenH, variantName) {
    const vname = variantName || requestedVariant();
    const v = VARIANTS[vname];
    const sw = screenW || window.innerWidth;
    const sh = screenH || window.innerHeight;
    const key = `${file}|${sw}x${sh}|${vname}`;
    if (cache.has(key)) return cache.get(key);
    let css = null;
    try {
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      if (!iw || !ih || !sw || !sh) throw new Error('no size');
      const src = sourceCanvas(img);
      const fitScreen = Math.min(sw / iw, sh / ih);
      const pw = iw * fitScreen, ph = ih * fitScreen;
      const sideBars = (sw - pw) >= (sh - ph);
      const cw = Math.max(2, Math.round(sw * v.scale));
      const ch = Math.max(2, Math.round(sh * v.scale));
      const out = makeCanvas(cw, ch);
      out.ctx.fillStyle = '#000';
      out.ctx.fillRect(0, 0, cw, ch);
      // photo -> canvas scale (src canvas px -> out canvas px)
      const fit = fitScreen * v.scale * (iw / src.width);
      const barLen = sideBars ? ((sw - pw) / 2) * v.scale : ((sh - ph) / 2) * v.scale;
      if (barLen >= 0.5) {
        // Each bar runs from the screen edge to the screen centre: the part
        // past the visible bar is hidden behind the photo, and keeps the
        // browser's upscaling from blending black in at the seam.
        const visible = Math.ceil(barLen) + 1;
        const sides = sideBars ? ['left', 'right'] : ['top', 'bottom'];
        sides.forEach((side) => {
          const bw = sideBars ? Math.ceil(cw / 2) : cw;
          const bh = sideBars ? ch : Math.ceil(ch / 2);
          const vis = sideBars ? { w: Math.min(bw, visible), h: bh } : { w: bw, h: Math.min(bh, visible) };
          const bar = makeCanvas(bw, bh);
          // Content is laid out for the visible bar, positioned at the outer edge.
          const outerFirst = side === 'left' || side === 'top';
          const ox = sideBars && !outerFirst ? bw - vis.w : 0;
          const oy = !sideBars && !outerFirst ? bh - vis.h : 0;
          const tile = makeCanvas(vis.w, vis.h);
          if (v.mode === 'half') drawHalf(tile.ctx, src, side, vis.w, vis.h);
          else drawMirror(tile.ctx, src, side, vis.w, vis.h, fit);
          // Clamp-extend the tile across the rest of the half (behind the photo).
          bar.ctx.drawImage(tile.c, ox, oy);
          if (sideBars) {
            const seamCol = outerFirst ? vis.w - 1 : 0;
            const fx = outerFirst ? vis.w : 0;
            const fw = bw - vis.w;
            if (fw > 0) bar.ctx.drawImage(tile.c, seamCol, 0, 1, vis.h, fx, 0, fw, vis.h);
          } else {
            const seamRow = outerFirst ? vis.h - 1 : 0;
            const fy = outerFirst ? vis.h : 0;
            const fh = bh - vis.h;
            if (fh > 0) bar.ctx.drawImage(tile.c, 0, seamRow, vis.w, 1, 0, fy, vis.w, fh);
          }
          const data = bar.ctx.getImageData(0, 0, bw, bh);
          boxBlur(data.data, bw, bh, v.radius, v.passes);
          bar.ctx.putImageData(data, 0, 0);
          if (v.feather) featherSeam(bar, src, side, ox, oy, vis, fit, sideBars, outerFirst, 60 * v.scale);
          const px = side === 'right' ? cw - bw : 0;
          const py = side === 'bottom' ? ch - bh : 0;
          out.ctx.drawImage(bar.c, px, py);
        });
        css = { image: `url(${out.c.toDataURL('image/jpeg', 0.88)})`, size: '100% 100%', position: 'center' };
      }
    } catch (e) {
      css = null; // canvas unavailable: plain black matte
    }
    cache.set(key, css);
    if (cache.size > 40) cache.delete(cache.keys().next().value);
    return css;
  }

  // Variant C: lay the softly blurred mirrored photo edge over the seam and
  // fade it out over ~60px, so the photo melts into the fill.
  function featherSeam(bar, src, side, ox, oy, vis, fit, sideBars, outerFirst, span) {
    const m = makeCanvas(vis.w, vis.h);
    drawMirror(m.ctx, src, side, vis.w, vis.h, fit);
    const d = m.ctx.getImageData(0, 0, vis.w, vis.h);
    boxBlur(d.data, vis.w, vis.h, 1, 2);
    m.ctx.putImageData(d, 0, 0);
    // Opaque at the seam, transparent `span` canvas px out.
    let g;
    if (sideBars) {
      g = outerFirst ? m.ctx.createLinearGradient(vis.w, 0, vis.w - span, 0) : m.ctx.createLinearGradient(0, 0, span, 0);
    } else {
      g = outerFirst ? m.ctx.createLinearGradient(0, vis.h, 0, vis.h - span) : m.ctx.createLinearGradient(0, 0, 0, span);
    }
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    m.ctx.globalCompositeOperation = 'destination-in';
    m.ctx.fillStyle = g;
    m.ctx.fillRect(0, 0, vis.w, vis.h);
    bar.ctx.drawImage(m.c, ox, oy);
  }

  const api = {
    variants: Object.keys(VARIANTS),
    defaultVariant: MATTE_DEFAULT,
    requestedVariant,
    compute(img, file, w, h, variant) {
      return compute(img, file, w, h, VARIANTS[variant] ? variant : requestedVariant());
    },
    apply(layer, css) {
      layer.style.backgroundColor = '#000';
      layer.style.backgroundImage = css ? css.image : 'none';
      layer.style.backgroundSize = css ? css.size : '';
      layer.style.backgroundPosition = css ? css.position : '';
      layer.style.backgroundRepeat = 'no-repeat';
    },
  };
  window.FrameMatte = api;
})();
