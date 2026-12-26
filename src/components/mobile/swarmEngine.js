import {
  clamp,
  lerp,
  mulberry32,
  projectPoint,
  projectRectQuad,
  sampleQuadPerimeter,
  stepSpring,
} from './mobileMath';

// Rich multi-color builder cursor palette: crimson red, aqua blue, jet black,
// dark green, royal cobalt, deep burgundy, deep teal, and burnt amber.
// Light strokes frame dark cursors (black/dark green/burgundy) so every cursor
// stays razor-sharp over both dark obsidian glass and white typography.
const CURSOR_PALETTE = [
  { fill: '#DC143C', stroke: 'rgba(255, 255, 255, 0.90)', accent: '#FF4D6D', rgb: '220,20,60' },   // Crimson Red
  { fill: '#00E5FF', stroke: 'rgba(7, 9, 10, 0.94)',      accent: '#22D3EE', rgb: '0,229,255' },   // Aqua Blue
  { fill: '#0B0E11', stroke: 'rgba(255, 255, 255, 0.95)', accent: '#E2E8F0', rgb: '226,232,240' }, // Jet Black
  { fill: '#0F5132', stroke: 'rgba(134, 239, 172, 0.92)', accent: '#34D399', rgb: '22,163,74' },   // Dark Green
  { fill: '#1D4ED8', stroke: 'rgba(191, 219, 254, 0.92)', accent: '#60A5FA', rgb: '59,130,246' },  // Royal Cobalt
  { fill: '#881337', stroke: 'rgba(253, 164, 175, 0.90)', accent: '#FB7185', rgb: '190,18,60' },   // Deep Burgundy
  { fill: '#0E7490', stroke: 'rgba(165, 243, 252, 0.92)', accent: '#22D3EE', rgb: '14,165,233' },  // Deep Teal
  { fill: '#B45309', stroke: 'rgba(254, 243, 199, 0.90)', accent: '#FBBF24', rgb: '217,119,6' },   // Burnt Amber
];

const LEAD_LABELS = ['BLD-01', 'CAD-02', 'LIB-03'];

const TYPE_TAGS = {
  panel: 'SHELL',
  card: 'MODULE',
  heading: 'TYPE',
  button: 'CTRL',
  link: 'NODE',
  form: 'FORM',
  input: 'FIELD',
};

/**
 * Draw the sharp UI arrow pointer cursor with its tip at (0, 0).
 * Mirrors the exact silhouette from desktop ServerCursorSwarm.jsx.
 */
function drawArrowCursor(ctx, x, y, scale, rotation, fillColor, strokeColor, pressScale) {
  const s = scale * pressScale;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(s, s);

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 16.2);
  ctx.lineTo(4.0, 12.2);
  ctx.lineTo(7.4, 19.0);
  ctx.lineTo(9.9, 17.8);
  ctx.lineTo(6.5, 11.1);
  ctx.lineTo(11.8, 11.1);
  ctx.closePath();

  // Subtle drop shadow lifts black, crimson, and dark green cursors cleanly off the glass
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;

  ctx.fillStyle = fillColor;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.45 / Math.max(0.55, s);
  ctx.strokeStyle = strokeColor;
  ctx.stroke();

  ctx.restore();
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Draw a partial polyline along a 4-corner quad from perimeter fraction 0 to `fraction`.
 */
function tracePartialQuad(ctx, quad, fraction) {
  const f = clamp(fraction, 0, 1);
  const segs = f * 4;
  const pts = [quad.tl, quad.tr, quad.br, quad.bl];

  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);

  for (let i = 0; i < 4; i++) {
    if (segs <= i) break;
    const p0 = pts[i];
    const p1 = pts[(i + 1) % 4];
    if (segs >= i + 1) {
      ctx.lineTo(p1.x, p1.y);
    } else {
      const k = segs - i;
      ctx.lineTo(lerp(p0.x, p1.x, k), lerp(p0.y, p1.y, k));
    }
  }
}

function drawFullQuadPath(ctx, quad) {
  ctx.beginPath();
  ctx.moveTo(quad.tl.x, quad.tl.y);
  ctx.lineTo(quad.tr.x, quad.tr.y);
  ctx.lineTo(quad.br.x, quad.br.y);
  ctx.lineTo(quad.bl.x, quad.bl.y);
  ctx.closePath();
}

export function createSwarmEngine(cursorCount = 16) {
  const rng = mulberry32(84721);

  const cursors = Array.from({ length: cursorCount }, (_, i) => {
    const palette = CURSOR_PALETTE[i % CURSOR_PALETTE.length];
    const isLead = i < LEAD_LABELS.length;
    return {
      id: i,
      x: (rng() - 0.1) * 420,
      y: rng() * 760,
      vx: 0,
      vy: 0,
      tx: 180,
      ty: 280,
      scale: isLead ? 1.1 : 0.80 + rng() * 0.24,
      scaleTarget: 1,
      color: palette,
      label: isLead ? LEAD_LABELS[i] : null,
      targetIdx: -1,
      cornerSeed: rng(),
      orbitPhase: rng() * Math.PI * 2,
      orbitSpeed: 0.72 + rng() * 0.95,
      clickTimer: 0,
      clickCooldown: 0.45 + rng() * 1.4,
      trail: [],
      mode: 'idle', // 'draft' | 'assemble' | 'patrol'
      rot: -0.06 + (rng() - 0.5) * 0.12,
      rotVel: 0,
      targetRot: -0.06,
    };
  });

  const ripples = [];
  const sparks = [];

  function spawnRipple(x, y, rgb = '255,255,255', maxRadius = 22, diamond = false) {
    if (ripples.length > 48) ripples.shift();
    ripples.push({
      x,
      y,
      age: 0,
      duration: diamond ? 0.52 : 0.62,
      maxRadius,
      rgb,
      diamond,
    });
  }

  function spawnBurst(x, y, rgb = '255,255,255', count = 4) {
    for (let i = 0; i < count; i++) {
      if (sparks.length > 64) sparks.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 68;
      sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        age: 0,
        duration: 0.28 + Math.random() * 0.24,
        rgb,
        size: 1.5 + Math.random() * 1.5,
      });
    }
  }

  /**
   * Draw the receding 3D drafting grid in exact perspective match with the DOM plane.
   */
  function drawBackdropGrid(ctx, vpW, vpH, scrollY, tiltRad, docHeight) {
    // Subtle horizon glow centered behind the vanishing point
    const oy = vpH * 0.42;
    const tiltFactor = clamp(tiltRad / 0.35, 0, 1);

    const glow = ctx.createRadialGradient(
      vpW * 0.5,
      oy * 0.85,
      10,
      vpW * 0.5,
      oy,
      Math.max(vpW, vpH) * 0.72
    );
    glow.addColorStop(0, `rgba(162, 178, 159, ${0.075 + tiltFactor * 0.055})`);
    glow.addColorStop(0.5, `rgba(142, 213, 232, ${0.03 + tiltFactor * 0.025})`);
    glow.addColorStop(1, 'rgba(10, 14, 16, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, vpW, vpH);

    // Subtle vanishing horizon rule when tilted
    if (tiltFactor > 0.04) {
      const horizonY = oy - vpH * 0.32 * (1 - tiltFactor * 0.35);
      const gradH = ctx.createLinearGradient(0, horizonY, vpW, horizonY);
      gradH.addColorStop(0, 'rgba(255,255,255,0)');
      gradH.addColorStop(0.5, `rgba(186,230,253,${0.14 * tiltFactor})`);
      gradH.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = gradH;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(vpW, horizonY);
      ctx.stroke();
    }

    const gridSpacing = 72;
    const zPlaneOffset = -28; // Slightly behind DOM cards for crisp spatial layering
    const minDocY = Math.max(-400, Math.floor((scrollY - vpH * 1.15) / gridSpacing) * gridSpacing);
    const maxDocY = Math.min(docHeight + 500, Math.ceil((scrollY + vpH * 1.25) / gridSpacing) * gridSpacing);

    const gridMargin = 140;
    const minX = -gridMargin;
    const maxX = vpW + gridMargin;

    ctx.lineWidth = 1;

    // Horizontal latitude lines in 3D space
    for (let dy = minDocY; dy <= maxDocY; dy += gridSpacing) {
      const isMajor = Math.round(dy / gridSpacing) % 4 === 0;
      const pL = projectPoint(minX, dy, scrollY, tiltRad, vpW, vpH, zPlaneOffset);
      const pR = projectPoint(maxX, dy, scrollY, tiltRad, vpW, vpH, zPlaneOffset);
      if (!pL || !pR) continue;
      if (pL.y < -80 || pL.y > vpH + 80) continue;

      const fadeEdge = clamp(1 - Math.abs(pL.y - oy) / (vpH * 0.92), 0.12, 1);
      const alpha = (isMajor ? 0.085 : 0.038) * fadeEdge;
      ctx.strokeStyle = isMajor
        ? `rgba(186, 230, 253, ${alpha})`
        : `rgba(255, 255, 255, ${alpha})`;

      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y);
      ctx.lineTo(pR.x, pR.y);
      ctx.stroke();

      // Tiny depth coordinate marker along left margin for major grid rows
      if (isMajor && tiltFactor > 0.1 && pL.scale > 0.45 && pL.scale < 1.35) {
        const edgeL = projectPoint(10, dy, scrollY, tiltRad, vpW, vpH, zPlaneOffset);
        if (edgeL && edgeL.x > 0 && edgeL.y > 40 && edgeL.y < vpH - 40) {
          ctx.fillStyle = `rgba(186, 230, 253, ${0.22 * fadeEdge * tiltFactor})`;
          ctx.font = `${Math.max(7, Math.round(8 * edgeL.scale))}px ui-monospace, SFMono-Regular, monospace`;
          ctx.fillText(`Z${String(Math.max(0, Math.round(dy))).padStart(4, '0')}`, edgeL.x, edgeL.y - 3);
        }
      }
    }

    // Vertical longitude lines converging toward the perspective vanishing point
    const colSpacing = 68;
    const center = vpW * 0.5;
    const halfCols = Math.ceil((vpW * 0.5 + gridMargin) / colSpacing);
    for (let c = -halfCols; c <= halfCols; c++) {
      const x = center + c * colSpacing;
      const isCenter = c === 0;
      const isMajor = c % 2 === 0;

      const pTop = projectPoint(x, minDocY, scrollY, tiltRad, vpW, vpH, zPlaneOffset);
      const pBot = projectPoint(x, maxDocY, scrollY, tiltRad, vpW, vpH, zPlaneOffset);
      if (!pTop || !pBot) continue;

      const alpha = isCenter ? 0.08 : isMajor ? 0.05 : 0.025;
      ctx.strokeStyle = isCenter
        ? `rgba(162, 178, 159, ${alpha + tiltFactor * 0.04})`
        : `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(pTop.x, pTop.y);
      ctx.lineTo(pBot.x, pBot.y);
      ctx.stroke();
    }
  }

  /**
   * Subtle vertical blueprint progress ruler along the right edge.
   */
  function drawEdgeRuler(ctx, vpW, vpH, scrollProgress, zones) {
    const x = vpW - 7;
    const top = Math.max(78, vpH * 0.14);
    const bot = Math.min(vpH - 96, vpH * 0.86);
    const span = Math.max(60, bot - top);

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bot);
    ctx.stroke();

    // Active filled progress line
    const py = top + clamp(scrollProgress, 0, 1) * span;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, py);
    ctx.stroke();

    // Zone ticks
    if (zones && zones.length > 0) {
      zones.forEach((z, idx) => {
        const zp = clamp(idx / Math.max(1, zones.length - 1), 0, 1);
        const zy = top + zp * span;
        ctx.fillStyle = z.progress >= 0.85 ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.28)';
        ctx.fillRect(x - 3, zy - 1, 6, 2);
      });
    }

    // Current scroll marker caret
    ctx.fillStyle = '#BAE6FD';
    ctx.fillRect(x - 4, py - 1.5, 8, 3);
    ctx.restore();
  }

  /**
   * Render pass A (background canvas, z-0): tilted 3D blueprint grid & horizon glow.
   */
  function renderBackdrop({ ctx, vpW, vpH, scrollY, tiltRad, docHeight }) {
    ctx.clearRect(0, 0, vpW, vpH);
    drawBackdropGrid(ctx, vpW, vpH, scrollY, tiltRad, docHeight);
  }

  /**
   * Render pass B (foreground canvas, z-20): blueprint wireframes, corner handles,
   * scanlines, ripples, sparks, autonomous cursor swarm, and edge scroll ruler.
   */
  function renderForeground({
    ctx,
    vpW,
    vpH,
    scrollY,
    scrollProgress,
    scrollVelocity,
    tiltRad,
    dt,
    time,
    parts,
    zones,
    reducedMotion,
    isFlatMode,
  }) {
    ctx.clearRect(0, 0, vpW, vpH);

    // In reduced motion mode, keep foreground calm with just the edge ruler
    if (reducedMotion) {
      drawEdgeRuler(ctx, vpW, vpH, scrollProgress, zones);
      return;
    }

    // 2. Project visible component quads and render drafting wireframes
    const activeBuildTargets = [];
    const patrolTargets = [];

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      // Rough vertical visibility cull before projection
      if (part.rect.y + part.rect.h < scrollY - 260 || part.rect.y > scrollY + vpH + 380) {
        continue;
      }

      const quad = projectRectQuad(part.rect, scrollY, tiltRad, vpW, vpH, 0);
      if (!quad) continue;

      const p = clamp(part.progress, 0, 1);

      // Emit corner lock ripples once when a component snaps into completed state
      if (part.justLocked) {
        part.justLocked = false;
        spawnRipple(quad.tl.x, quad.tl.y, '186,230,253', 18, true);
        spawnRipple(quad.br.x, quad.br.y, '255,255,255', 16, false);
        spawnBurst(quad.tr.x, quad.tr.y, '255,255,255', 3);
      }

      // Track targets for autonomous cursor swarm
      if (p > 0.01 && p < 0.90) {
        activeBuildTargets.push({ part, quad, weight: part.type === 'card' || part.type === 'panel' ? 2.0 : 1.0 });
      } else if (p >= 0.90 && (part.type === 'card' || part.type === 'button' || part.type === 'panel')) {
        patrolTargets.push({ part, quad });
      }

      // Skip wireframe drawing for unentered or fully settled components with no flash
      if (p <= 0.01) {
        // Subtle ghost dashed hint for upcoming components just entering the bottom edge
        if (part.type === 'panel' || part.type === 'card') {
          ctx.save();
          ctx.setLineDash([4, 6]);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.lineWidth = 1;
          drawFullQuadPath(ctx, quad);
          ctx.stroke();
          ctx.restore();
        }
        continue;
      }

      const lockFlash = part.lockFlash || 0;
      const isComplete = p >= 0.94;

      if (!isComplete || lockFlash > 0.01) {
        // Fade wireframe out gracefully as component materializes cleanly
        const wireAlpha = isComplete
          ? lockFlash * 0.72
          : p < 0.72
            ? clamp(p / 0.14, 0, 1) * (part.type === 'panel' ? 0.65 : 0.78)
            : (1 - (p - 0.72) / 0.22) * 0.72;

        if (wireAlpha > 0.015) {
          const isAccent = part.type === 'panel' || part.type === 'button' || part.type === 'heading';
          const rgb = lockFlash > 0.2 ? '186,230,253' : isAccent ? '255,255,255' : '226,232,240';

          // 2a. Translucent drafting fill while component is being assembled
          if (p > 0.06 && p < 0.80) {
            const fillAlpha = (1 - Math.abs(p - 0.35) / 0.45) * 0.065;
            if (fillAlpha > 0.004) {
              ctx.save();
              drawFullQuadPath(ctx, quad);
              ctx.fillStyle = `rgba(${rgb}, ${fillAlpha.toFixed(3)})`;
              ctx.fill();
              ctx.restore();
            }
          }

          // 2b. Faint dashed target outline showing final planned geometry
          if (p < 0.62) {
            ctx.save();
            ctx.setLineDash([3, 4]);
            ctx.strokeStyle = `rgba(${rgb}, ${(wireAlpha * 0.36).toFixed(3)})`;
            ctx.lineWidth = 0.85;
            drawFullQuadPath(ctx, quad);
            ctx.stroke();
            ctx.restore();
          }

          // 2c. Crisp solid wireframe stroke drawn progressively behind the cursor tip
          const traceFrac = clamp(p / 0.52, 0, 1);
          ctx.save();
          tracePartialQuad(ctx, quad, traceFrac);
          ctx.strokeStyle = `rgba(${rgb}, ${clamp(wireAlpha, 0, 0.92).toFixed(3)})`;
          ctx.lineWidth = part.type === 'panel' ? 1.35 : 1.1;
          ctx.stroke();
          ctx.restore();

          // 2d. Diagonal CAD blueprint cross-guide inside major shells/cards during early drafting
          if ((part.type === 'panel' || part.type === 'card') && p > 0.14 && p < 0.56) {
            const diagAlpha = (1 - Math.abs(p - 0.34) / 0.22) * 0.14;
            if (diagAlpha > 0.01) {
              ctx.save();
              ctx.strokeStyle = `rgba(186,230,253,${diagAlpha.toFixed(3)})`;
              ctx.lineWidth = 0.7;
              ctx.beginPath();
              ctx.moveTo(quad.tl.x, quad.tl.y);
              ctx.lineTo(quad.br.x, quad.br.y);
              ctx.moveTo(quad.tr.x, quad.tr.y);
              ctx.lineTo(quad.bl.x, quad.bl.y);
              ctx.stroke();
              ctx.restore();
            }
          }

          // 2e. Sweeping horizontal build scanline right at the reveal front
          if (p > 0.14 && p < 0.82 && (part.type === 'panel' || part.type === 'card' || part.type === 'form')) {
            const scanU = clamp((p - 0.14) / 0.68, 0, 1);
            const sx0 = lerp(quad.tl.x, quad.bl.x, scanU);
            const sy0 = lerp(quad.tl.y, quad.bl.y, scanU);
            const sx1 = lerp(quad.tr.x, quad.br.x, scanU);
            const sy1 = lerp(quad.tr.y, quad.br.y, scanU);
            const sGrad = ctx.createLinearGradient(sx0, sy0, sx1, sy1);
            sGrad.addColorStop(0, 'rgba(186,230,253,0)');
            sGrad.addColorStop(0.5, `rgba(186,230,253,${(wireAlpha * 0.95).toFixed(3)})`);
            sGrad.addColorStop(1, 'rgba(186,230,253,0)');
            ctx.save();
            ctx.strokeStyle = sGrad;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(sx0, sy0);
            ctx.lineTo(sx1, sy1);
            ctx.stroke();
            ctx.restore();
          }

          // 2f. Corner anchor handle squares (Figma/CAD node handles)
          const corners = [quad.tl, quad.tr, quad.br, quad.bl];
          const nodeAlpha = clamp(wireAlpha * 1.15, 0, 1);
          for (let c = 0; c < 4; c++) {
            if (traceFrac < c * 0.25 && c > 0 && p < 0.85) continue;
            const pt = corners[c];
            const sz = (part.type === 'panel' ? 4.8 : 3.6) * clamp(pt.scale, 0.6, 1.15);
            ctx.fillStyle = `rgba(10, 14, 16, ${nodeAlpha})`;
            ctx.strokeStyle = `rgba(${rgb}, ${nodeAlpha})`;
            ctx.lineWidth = 1;
            ctx.fillRect(pt.x - sz * 0.5, pt.y - sz * 0.5, sz, sz);
            ctx.strokeRect(pt.x - sz * 0.5, pt.y - sz * 0.5, sz, sz);
          }

          // 2g. Micro CAD dimension callout pill ONLY on major panels/cards for a refined look
          if (
            (part.type === 'panel' || part.type === 'card') &&
            p > 0.10 &&
            p < 0.78 &&
            part.rect.w > 100 &&
            quad.tl.y > 28 &&
            quad.tl.y < vpH - 28
          ) {
            const labelAlpha = clamp(Math.min((p - 0.10) / 0.12, (0.78 - p) / 0.18), 0, 1) * 0.84;
            const tag = TYPE_TAGS[part.type] || 'EL';
            const text = `${tag} · ${Math.round(part.rect.w)}×${Math.round(part.rect.h)} · ASCII ${Math.round(p * 100)}%`;
            ctx.save();
            ctx.font = '600 8.5px ui-monospace, SFMono-Regular, Menlo, monospace';
            const tw = ctx.measureText(text).width;
            const bx = clamp(quad.tl.x, 8, Math.max(8, vpW - tw - 18));
            const by = Math.max(16, quad.tl.y - 16);
            ctx.fillStyle = `rgba(10, 14, 16, ${(labelAlpha * 0.88).toFixed(3)})`;
            drawRoundedRectPath(ctx, bx, by, tw + 10, 13, 3);
            ctx.fill();
            ctx.strokeStyle = `rgba(186, 230, 253, ${(labelAlpha * 0.42).toFixed(3)})`;
            ctx.lineWidth = 0.75;
            ctx.stroke();
            ctx.fillStyle = `rgba(230, 244, 255, ${labelAlpha.toFixed(3)})`;
            ctx.fillText(text, bx + 5, by + 9.2);
            ctx.restore();
          }
        }
      }
    }

    // 3. Update & render autonomous builder cursors
    const velBoost = clamp(Math.abs(scrollVelocity) / 900, 0, 2.2);
    const hasActiveBuild = activeBuildTargets.length > 0;
    const drawRubberBands = [];

    for (let i = 0; i < cursors.length; i++) {
      const c = cursors[i];
      c.clickTimer = Math.max(0, c.clickTimer - dt);
      c.clickCooldown -= dt;

      let tgtX = vpW * 0.5 + Math.cos(time * 0.7 + c.orbitPhase) * (vpW * 0.36);
      let tgtY = vpH * 0.5 + Math.sin(time * 0.55 + c.orbitPhase * 1.3) * (vpH * 0.32);
      let targetQuad = null;
      let mode = 'patrol';

      if (hasActiveBuild) {
        // Assign swarm heavily to components currently being drafted/assembled
        const pick = activeBuildTargets[(i + Math.floor(time * 0.35 + c.cornerSeed * 11)) % activeBuildTargets.length];
        const p = clamp(pick.part.progress, 0, 1);
        targetQuad = pick.quad;

        if (p < 0.54) {
          // Ride right at the live drawing edge of the wireframe!
          mode = 'draft';
          const leadFraction = clamp(p / 0.52, 0, 1);
          const perimOffset = i % 3 === 0 ? 0 : (c.cornerSeed * 0.14 - 0.07);
          const pt = sampleQuadPerimeter(pick.quad, leadFraction + perimOffset);
          tgtX = pt.x + Math.sin(time * 8 + c.orbitPhase) * 2.5;
          tgtY = pt.y + Math.cos(time * 7 + c.orbitPhase) * 2.5;
          c.scaleTarget = clamp(pt.scale, 0.65, 1.18);
        } else {
          // Assembly phase: cursors tap corners & glide across the sweeping reveal bar
          mode = 'assemble';
          const scanU = clamp((p - 0.14) / 0.68, 0, 1);
          const lane = ((i * 0.37 + c.cornerSeed) % 0.92) + 0.04;
          if (i % 4 === 0) {
            const cornerPt = [pick.quad.tl, pick.quad.tr, pick.quad.br, pick.quad.bl][i % 4];
            tgtX = cornerPt.x;
            tgtY = cornerPt.y;
            c.scaleTarget = clamp(cornerPt.scale, 0.65, 1.18);
          } else {
            const lx = lerp(pick.quad.tl.x, pick.quad.bl.x, scanU);
            const ly = lerp(pick.quad.tl.y, pick.quad.bl.y, scanU);
            const rx = lerp(pick.quad.tr.x, pick.quad.br.x, scanU);
            const ry = lerp(pick.quad.tr.y, pick.quad.br.y, scanU);
            tgtX = lerp(lx, rx, lane);
            tgtY = lerp(ly, ry, lane);
            c.scaleTarget = clamp(lerp(pick.quad.tl.scale, pick.quad.br.scale, scanU), 0.65, 1.18);
          }
        }
      } else if (patrolTargets.length > 0 && i % 2 === 0) {
        // Gentle ambient inspection around visible constructed cards (keeps screen alive!)
        const pick = patrolTargets[(i + Math.floor(time * 0.18)) % patrolTargets.length];
        const pt = sampleQuadPerimeter(pick.quad, time * 0.06 * c.orbitSpeed + c.cornerSeed);
        tgtX = pt.x;
        tgtY = pt.y;
        c.scaleTarget = clamp(pt.scale * 0.88, 0.58, 1.0);
        mode = 'patrol';
      } else {
        // Wait smoothly around viewport periphery ready to swarm on next scroll
        const ang = time * 0.35 + c.orbitPhase;
        const sideX = i % 2 === 0 ? 0.10 + (i % 5) * 0.05 : 0.90 - (i % 5) * 0.05;
        tgtX = vpW * sideX + Math.cos(ang) * 28;
        tgtY = vpH * (0.24 + ((i * 0.17) % 0.62)) + Math.sin(ang * 1.3) * 32;
        c.scaleTarget = 0.78;
      }

      c.mode = mode;
      c.tx = tgtX;
      c.ty = tgtY;

      // Smooth critically-damped spring physics (silky, zero overshoot)
      const omega = (mode === 'draft' ? 8.8 : mode === 'assemble' ? 7.2 : 3.4) + velBoost * 2.8;
      const sx = stepSpring(c.x, c.vx, c.tx, omega, dt);
      const sy = stepSpring(c.y, c.vy, c.ty, omega, dt);
      c.x = sx.value;
      c.y = sy.value;
      c.vx = sx.velocity;
      c.vy = sy.velocity;

      // Smooth aerodynamic banking rotation from horizontal velocity
      c.targetRot = clamp(c.vx * 0.00042, -0.24, 0.22) - 0.05;
      const sr = stepSpring(c.rot, c.rotVel, c.targetRot, 7.0, dt);
      c.rot = sr.value;
      c.rotVel = sr.velocity;

      // Record tapered motion trail during active drafting / fast scroll
      if (Math.hypot(c.vx, c.vy) > 85 || mode === 'draft') {
        c.trail.push({ x: c.x, y: c.y });
        const maxLen = Math.min(9, 5 + Math.floor(velBoost * 2));
        if (c.trail.length > maxLen) c.trail.shift();
      } else if (c.trail.length > 0) {
        c.trail.shift();
      }

      // Autonomous click taps & ripples while building or inspecting
      const distToTgt = Math.hypot(c.tx - c.x, c.ty - c.y);
      if (c.clickCooldown <= 0 && distToTgt < 26) {
        if (mode === 'draft' || mode === 'assemble') {
          c.clickTimer = 0.24;
          c.clickCooldown = 0.36 + (i % 4) * 0.16;
          spawnRipple(c.x, c.y, c.color.rgb, 18, mode === 'assemble' && i % 2 === 0);
          if (i < 12) spawnBurst(c.x, c.y, c.color.rgb, 2);
        } else if (patrolTargets.length > 0 && i % 5 === 0) {
          c.clickTimer = 0.20;
          c.clickCooldown = 1.6 + (i % 4) * 0.55;
          spawnRipple(c.x, c.y, c.color.rgb, 13, false);
        } else {
          c.clickCooldown = 1.0;
        }
      }

      // Queue subtle rubber-band guide line for lead cursors actively building
      if (c.label && targetQuad && (mode === 'draft' || mode === 'assemble') && distToTgt < 160) {
        drawRubberBands.push({ x: c.x, y: c.y, quad: targetQuad, rgb: c.color.rgb });
      }
    }

    // 3b. Draw faint construction guide lines connecting lead cursors to corners
    if (drawRubberBands.length > 0) {
      ctx.save();
      ctx.setLineDash([2, 3]);
      ctx.lineWidth = 0.8;
      for (let i = 0; i < drawRubberBands.length; i++) {
        const rb = drawRubberBands[i];
        ctx.strokeStyle = `rgba(${rb.rgb}, 0.28)`;
        ctx.beginPath();
        ctx.moveTo(rb.x, rb.y);
        ctx.lineTo(rb.quad.tl.x, rb.quad.tl.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Update & draw expanding click ripples + diamond lock reticles
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.age += dt;
      if (r.age >= r.duration) {
        ripples.splice(i, 1);
        continue;
      }
      const u = r.age / r.duration;
      const ease = 1 - Math.pow(1 - u, 3);
      const radius = 3 + ease * r.maxRadius;
      const alpha = (1 - u) * 0.65;

      ctx.save();
      ctx.strokeStyle = `rgba(${r.rgb}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.15;
      if (r.diamond) {
        ctx.translate(r.x, r.y);
        ctx.rotate(Math.PI / 4 + ease * 0.35);
        ctx.strokeRect(-radius * 0.58, -radius * 0.58, radius * 1.16, radius * 1.16);
      } else {
        ctx.beginPath();
        ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Update & draw crisp corner spark particles
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.age += dt;
      if (sp.age >= sp.duration) {
        sparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.92;
      sp.vy *= 0.92;
      const alpha = (1 - sp.age / sp.duration) * 0.9;
      ctx.fillStyle = `rgba(${sp.rgb}, ${alpha.toFixed(3)})`;
      ctx.fillRect(sp.x - sp.size * 0.5, sp.y - sp.size * 0.5, sp.size, sp.size);
    }

    // 6. Render cursor trails and sharp pointer arrows (on top of wireframes!)
    for (let i = 0; i < cursors.length; i++) {
      const c = cursors[i];
      if (c.x < -60 || c.x > vpW + 60 || c.y < -60 || c.y > vpH + 60) continue;

      // Smooth tapered segmented motion trail fading into tail
      if (c.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        const baseAlpha = c.mode === 'draft' ? 0.42 : 0.24;
        for (let t = 1; t < c.trail.length; t++) {
          const frac = t / c.trail.length;
          ctx.beginPath();
          ctx.moveTo(c.trail[t - 1].x, c.trail[t - 1].y);
          ctx.lineTo(c.trail[t].x, c.trail[t].y);
          ctx.strokeStyle = `rgba(${c.color.rgb}, ${(baseAlpha * frac * frac).toFixed(3)})`;
          ctx.lineWidth = (c.label ? 2.0 : 1.4) * frac;
          ctx.stroke();
        }
        ctx.restore();
      }

      // Tip highlight dot during drafting/clicking
      if (c.mode === 'draft' || c.clickTimer > 0) {
        ctx.fillStyle = `rgba(${c.color.rgb}, 0.92)`;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.clickTimer > 0 ? 2.8 : 2.0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp arrow silhouette with color-matched rim contrast
      const pressScale = c.clickTimer > 0 ? 0.82 + (1 - c.clickTimer / 0.24) * 0.18 : 1.0;
      const effectiveScale = (c.scaleTarget || c.scale) * (c.mode === 'patrol' ? 0.88 : 1.0);
      drawArrowCursor(ctx, c.x, c.y, effectiveScale, c.rot, c.color.fill, c.color.stroke, pressScale);

      // Lead architect micro-badge (e.g., BLD-01, CAD-02)
      if (c.label && (c.mode === 'draft' || c.mode === 'assemble' || !isFlatMode)) {
        const bx = c.x + 11 * effectiveScale;
        const by = c.y + 13 * effectiveScale;
        ctx.save();
        ctx.font = '700 8.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        const tw = ctx.measureText(c.label).width;
        const pillW = tw + 11;
        const pillH = 13;
        const alpha = c.mode === 'patrol' ? 0.56 : 0.92;

        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#0A0E10';
        drawRoundedRectPath(ctx, bx, by, pillW, pillH, 4);
        ctx.fill();
        ctx.strokeStyle = c.color.accent;
        ctx.lineWidth = 0.9;
        ctx.stroke();

        ctx.fillStyle = c.color.accent;
        ctx.beginPath();
        ctx.arc(bx + 4.5, by + pillH * 0.5, 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(c.label, bx + 8.5, by + 9.2);
        ctx.restore();
      }
    }

    // 7. Right-edge blueprint scroll progress ruler
    drawEdgeRuler(ctx, vpW, vpH, scrollProgress, zones);
  }

  return {
    renderBackdrop,
    renderForeground,
    spawnRipple,
    spawnBurst,
  };
}
