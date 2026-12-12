/* LarpMRR: app icons. The apps' own icons come from js/icon-data.js; the drawings
   below only stand in for the split second before those images have decoded. */
(function (LM) {
  'use strict';

  const SANS = '-apple-system, BlinkMacSystemFont, "SF Pro Display", Inter, "Segoe UI", Roboto, sans-serif';
  const SERIF = 'Georgia, "Times New Roman", serif';

  function bg(ctx, colors) {
    if (Array.isArray(colors)) {
      const g = ctx.createLinearGradient(0, 0, 100, 100);
      colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = colors;
    }
    ctx.fillRect(0, 0, 100, 100);
  }
  function dot(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function text(ctx, str, x, y, font, color) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
  }

  const DODO_HEAD = new Path2D(
    'M36 77 C33 69 30 61 30 53 C30 48 31 44 33 41 L29 36 L35.5 37.5 L34 31 L40.5 35.5 ' +
      'C45.5 31.5 52.5 30 59 31.5 C67.5 30.5 75.5 34 78.5 41 C80.5 46 79.5 51 76.5 54.5 L73.8 57 ' +
      'C73.2 52.5 70.2 49.3 66 48.8 C61.8 48.5 58.2 50.5 56.2 53.5 C53.6 57.5 52.6 62 52.8 66.5 ' +
      'C53 70.5 54.6 74 57 77 Z'
  );

  const ICONS = {
    dodo(ctx) {
      bg(ctx, '#CCF23E');
      ctx.save();
      ctx.translate(53, 54);
      ctx.scale(0.9, 0.9);
      ctx.translate(-53, -54);
      ctx.fillStyle = '#121212';
      ctx.fill(DODO_HEAD);
      ctx.strokeStyle = '#CCF23E';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(57.5, 35.5);
      ctx.bezierCurveTo(61.5, 40, 61.5, 46, 58.5, 51);
      ctx.stroke();
      dot(ctx, 44.5, 45.5, 7, '#CCF23E');
      dot(ctx, 45.4, 45.5, 3.1, '#121212');
      ctx.restore();
    },

    lemon(ctx) {
      bg(ctx, '#6C3FE6');
      // long shadow toward the bottom-right corner
      ctx.fillStyle = 'rgba(52, 16, 150, 0.55)';
      ctx.beginPath();
      ctx.moveTo(70, 36);
      ctx.lineTo(118, 84);
      ctx.lineTo(84, 118);
      ctx.lineTo(36, 74);
      ctx.closePath();
      ctx.fill();
      // lemon body: a teardrop with a nub on top
      const LEMON = new Path2D('M50 25 C62 25 74 42 74 58 C74 72 63 81 50 81 C37 81 26 72 26 58 C26 42 38 25 50 25 Z');
      ctx.fillStyle = '#FDC22E';
      ctx.fillRect(46.5, 19.5, 7, 8);
      ctx.fill(LEMON);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(38, 46, 4, 9, 0.35, 0, Math.PI * 2);
      ctx.fill();
      // the cut-open slice on the lower right
      ctx.save();
      ctx.clip(LEMON);
      ctx.translate(58, 66);
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = '#4B1FB5';
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FDC22E';
      for (const [a0, a1] of [[0.12, 0.92], [1.12, 2.0], [2.2, 3.02]]) {
        ctx.beginPath();
        ctx.moveTo(0, 2.5);
        ctx.arc(0, 2.5, 14.5, a0, a1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    },

    revenuecat(ctx) {
      bg(ctx, ['#F27478', '#EA5C61']);
      text(ctx, 'RC', 50, 60, `700 44px ${SERIF}`, '#FFFFFF');
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(30, 66);
      ctx.bezierCurveTo(30, 78, 46, 79, 56, 72);
      ctx.bezierCurveTo(64, 67, 72, 66, 76, 72);
      ctx.bezierCurveTo(79, 77, 74, 82, 68, 80);
      ctx.stroke();
    },

    stripe(ctx) {
      bg(ctx, ['#7A73FF', '#635BFF', '#5149E8']);
      text(ctx, 'S', 51, 73, `800 64px ${SANS}`, '#FFFFFF');
    },

    gumroad(ctx) {
      bg(ctx, '#FF90E8');
      dot(ctx, 50, 50, 31, '#000000');
      text(ctx, 'G', 50, 64, `800 40px ${SANS}`, '#FFFFFF');
    },

    shopify(ctx) {
      bg(ctx, ['#A3CC52', '#7FAF3F', '#5E8E3E']);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(27, 36);
      ctx.lineTo(73, 36);
      ctx.lineTo(77, 80);
      ctx.quadraticCurveTo(77.4, 84, 73.5, 84);
      ctx.lineTo(26.5, 84);
      ctx.quadraticCurveTo(22.6, 84, 23, 80);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(50, 36, 12, Math.PI, 0);
      ctx.stroke();
      text(ctx, 'S', 50, 75, `800 32px ${SANS}`, '#5E8E3E');
    },

    paypal(ctx) {
      bg(ctx, '#FFFFFF');
      ctx.save();
      ctx.transform(1, 0, -0.18, 1, 9, 0);
      text(ctx, 'P', 46, 72, `800 54px ${SANS}`, '#0079C1');
      text(ctx, 'P', 54, 64, `800 54px ${SANS}`, '#00457C');
      ctx.restore();
    },

    cal(ctx) {
      bg(ctx, '#FFFFFF');
      text(ctx, 'Cal', 50, 63, `800 36px ${SANS}`, '#111111');
    },

    custom(ctx, st) {
      const img = st && st.custom && st.custom.iconImg;
      if (img && img.width) {
        const s = Math.max(100 / img.width, 100 / img.height);
        const w = img.width * s;
        const h = img.height * s;
        ctx.drawImage(img, (100 - w) / 2, (100 - h) / 2, w, h);
        return;
      }
      bg(ctx, ['#3A3A3C', '#1C1C1E']);
      ctx.font = `56px ${SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('💸', 50, 54);
    },
  };

  // The real icons, decoded once. Until one is ready its drawing is used instead.
  const IMGS = {};
  let pending = 0;
  Object.keys(LM.ICON_DATA || {}).forEach((id) => {
    const img = new Image();
    pending++;
    const done = () => {
      pending--;
      if (!pending && LM.onIconsReady) LM.onIconsReady();
    };
    img.onload = () => {
      IMGS[id] = img;
      done();
    };
    img.onerror = done;
    img.src = LM.ICON_DATA[id];
  });
  LM.iconsReady = () => pending === 0;

  // iOS 26 icon shape: corner radius a little over a quarter of the side, continuous curve.
  const ICON_R = 26.4;

  LM.drawIcon = function (ctx, id, x, y, size, st) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 100, size / 100);
    LM.srect(ctx, 0, 0, 100, 100, ICON_R);
    ctx.clip();
    const img = id !== 'custom' && IMGS[id];
    if (img) {
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, 100, 100);
    } else {
      (ICONS[id] || ICONS.custom)(ctx, st);
    }
    ctx.restore();
    // white icons get the faint hairline iOS adds so they do not melt into light glass
    if (id === 'cal' || id === 'shopify') {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(size / 100, size / 100);
      LM.srect(ctx, 0.5, 0.5, 99, 99, ICON_R);
      ctx.strokeStyle = 'rgba(0,0,0,0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  };

  LM.iconDataURL = function (id, st, px) {
    px = px || 96;
    const c = LM.mk(px, px);
    LM.drawIcon(c.getContext('2d'), id, 0, 0, px, st);
    return c.toDataURL();
  };
})(window.LM);
