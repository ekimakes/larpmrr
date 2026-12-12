/* LarpMRR: wallpapers. Apple's iOS 27 set as images, plus three drawn ones that match common blurred looks. */
(function (LM) {
  'use strict';

  function linear(ctx, w, h, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([o, c]) => g.addColorStop(o, c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  function radial(ctx, w, h, x, y, r, stops) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(([o, c]) => g.addColorStop(o, c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  let grainTile = null;
  function grain(ctx, w, h, alpha) {
    if (!grainTile) {
      grainTile = LM.mk(180, 180);
      const g = grainTile.getContext('2d');
      const d = g.createImageData(180, 180);
      for (let i = 0; i < d.data.length; i += 4) {
        const v = Math.random() * 255;
        d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
        d.data[i + 3] = 255;
      }
      g.putImageData(d, 0, 0);
    }
    const pat = ctx.createPattern(grainTile, 'repeat');
    const m = ctx.getTransform();
    if (pat.setTransform && window.DOMMatrix) pat.setTransform(new DOMMatrix().scale(1 / (m.a || 1)));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Apple's iOS 27 set. Each full image sits in its own file under wallpapers/
  // and is only fetched when somebody picks it.
  const IOS27 = [
    ['ios27-dark', 'iOS 27 Dark', 'dark'],
    ['ios27-light', 'iOS 27 Light', 'light'],
    ['ios27-darkink', 'Dark Ink', 'dark'],
    ['ios27-blue', 'Blue', 'dark'],
    ['ios27-darkblue', 'Dark Blue', 'dark'],
    ['ios27-teal', 'Teal', 'dark'],
    ['ios27-purple', 'Purple', 'dark'],
    ['ios27-red', 'Red', 'dark'],
    ['ios27-brown', 'Brown', 'light'],
    ['ios27-slate', 'Slate Gray', 'light'],
    ['ios27-mud', 'Mud', 'dark'],
  ].map(([id, label, theme]) => ({ id, label, theme, file: `wallpapers/${id}.js` }));

  const PROCEDURAL = [
    {
      id: 'smoke',
      label: 'Smoke',
      theme: 'dark',
      draw(ctx, w, h) {
        ctx.fillStyle = '#0a0a0b';
        ctx.fillRect(0, 0, w, h);
        radial(ctx, w, h, w * 0.6, h * 0.26, w * 0.85, [[0, 'rgba(128,124,118,0.55)'], [0.45, 'rgba(78,76,72,0.28)'], [1, 'rgba(0,0,0,0)']]);
        radial(ctx, w, h, w * 0.15, h * 0.6, w * 0.65, [[0, 'rgba(84,84,88,0.45)'], [1, 'rgba(0,0,0,0)']]);
        radial(ctx, w, h, w * 0.8, h * 0.75, w * 0.6, [[0, 'rgba(66,63,60,0.55)'], [1, 'rgba(0,0,0,0)']]);
        radial(ctx, w, h, w * 0.4, h * 0.45, w * 0.35, [[0, 'rgba(10,10,10,0.55)'], [1, 'rgba(0,0,0,0)']]);
        linear(ctx, w, h, 0, 0, 0, h, [[0, 'rgba(0,0,0,0.15)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.45)']]);
        grain(ctx, w, h, 0.09);
      },
    },
    {
      id: 'violet',
      label: 'Violet',
      theme: 'dark',
      draw(ctx, w, h) {
        linear(ctx, w, h, 0, 0, w, h, [[0, '#262052'], [0.45, '#1a163f'], [1, '#30266a']]);
        radial(ctx, w, h, w * 1.05, h * 0.36, w * 1.0, [[0, 'rgba(110,96,210,0.5)'], [0.7, 'rgba(80,68,170,0.2)'], [1, 'rgba(0,0,0,0)']]);
        radial(ctx, w, h, -w * 0.15, h * 0.92, w * 0.95, [[0, 'rgba(88,72,190,0.45)'], [1, 'rgba(0,0,0,0)']]);
        ctx.save();
        ctx.strokeStyle = 'rgba(205,195,255,0.16)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(w * 1.12, h * 0.36, w * 0.82, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-w * 0.22, h * 0.98, w * 0.78, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        grain(ctx, w, h, 0.05);
      },
    },
    {
      id: 'beach',
      label: 'Beach',
      theme: 'light',
      draw(ctx, w, h) {
        linear(ctx, w, h, 0, 0, 0, h, [
          [0, '#4f86cc'], [0.25, '#80ade4'], [0.44, '#c9ddf3'], [0.495, '#e6eef8'],
          [0.505, '#6c9cc6'], [0.55, '#86afd1'], [0.59, '#d3dee5'], [0.62, '#e5dac6'],
          [0.82, '#d3c3a7'], [1, '#bba98b'],
        ]);
        radial(ctx, w, h, w * 0.25, h * 0.2, w * 0.45, [[0, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
        radial(ctx, w, h, w * 0.85, h * 0.33, w * 0.4, [[0, 'rgba(255,255,255,0.3)'], [1, 'rgba(255,255,255,0)']]);
        grain(ctx, w, h, 0.07);
      },
    },
  ];

  LM.WALLPAPERS = IOS27.concat(PROCEDURAL);
  LM.DEFAULT_WALL = { dark: 'ios27-dark', light: 'ios27-light' };
  const find = (id) => LM.WALLPAPERS.find((x) => x.id === id);

  // ---------- loading the real ones ----------
  const loaded = {}; // id -> { img, promise, resolve, reject }
  function slot(id) {
    if (!loaded[id]) {
      const sl = (loaded[id] = { img: null });
      sl.promise = new Promise((res, rej) => {
        sl.resolve = res;
        sl.reject = rej;
      });
      sl.promise.catch(() => {});
    }
    return loaded[id];
  }
  // Called by each wallpapers/<id>.js file once it has been fetched.
  LM.wallData = function (id, dataURL) {
    const sl = slot(id);
    const img = new Image();
    img.onload = () => {
      sl.img = img;
      sl.resolve(img);
      if (LM.onWallReady) LM.onWallReady(id);
    };
    img.onerror = () => sl.reject(new Error('wallpaper did not decode'));
    img.src = dataURL;
  };
  LM.loadWall = function (id) {
    const wp = find(id);
    if (!wp || !wp.file) return Promise.resolve(null);
    const sl = slot(id);
    if (!sl.asked) {
      sl.asked = true;
      const el = document.createElement('script');
      el.src = wp.file;
      el.onerror = () => {
        sl.asked = false;
        el.remove();
        sl.reject(new Error('wallpaper file missing'));
        delete loaded[id];
      };
      document.head.appendChild(el);
    }
    return sl.promise;
  };
  LM.wallReady = function (id) {
    const wp = find(id);
    return !wp || !wp.file || !!(loaded[id] && loaded[id].img);
  };

  LM.drawWallpaper = function (ctx, id, w, h) {
    const wp = find(id) || LM.WALLPAPERS[0];
    if (wp.draw) return wp.draw(ctx, w, h);
    const sl = loaded[wp.id];
    if (sl && sl.img) return LM.drawCover(ctx, sl.img, w, h, 0.5);
    // still on its way: a plain fill for the moment, then onWallReady redraws
    ctx.fillStyle = wp.theme === 'light' ? '#cdc3b8' : '#15161d';
    ctx.fillRect(0, 0, w, h);
    LM.loadWall(wp.id).catch(() => {});
  };

  LM.drawCover = function (ctx, img, w, h, focusY) {
    const s = Math.max(w / img.width, h / img.height);
    const dw = img.width * s;
    const dh = img.height * s;
    const fy = focusY == null ? 0.5 : focusY;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (w - dw) / 2, (h - dh) * fy, dw, dh);
  };

  LM.wallpaperThumb = function (id, pw, ph) {
    const wp = find(id);
    if (wp && wp.file && LM.WALL_THUMBS && LM.WALL_THUMBS[id]) return LM.WALL_THUMBS[id];
    const c = LM.mk(pw, ph);
    const x = c.getContext('2d');
    const k = pw / 393;
    x.setTransform(k, 0, 0, k, 0, 0);
    LM.drawWallpaper(x, id, 393, ph / k);
    return c.toDataURL('image/jpeg', 0.85);
  };
})(window.LM);
