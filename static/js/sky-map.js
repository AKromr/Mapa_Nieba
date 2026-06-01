(function () {
  const TAU = Math.PI * 2;

  function projectConstellation(constellation, center, radius) {
    const az = (constellation.azimuth - 90) * Math.PI / 180;
    const distance = radius * (1 - constellation.altitude / 90);
    const anchorX = center.x + Math.cos(az) * distance;
    const anchorY = center.y + Math.sin(az) * distance;
    const scale = radius * 0.55;

    return constellation.stars.map((star) => ({
      x: anchorX + star.x * scale,
      y: anchorY + star.y * scale,
      mag: star.mag
    }));
  }

  function projectHorizontal(azimuth, altitude, center, radius) {
    const az = (azimuth - 90) * Math.PI / 180;
    const distance = radius * (1 - altitude / 90);

    return {
      x: center.x + Math.cos(az) * distance,
      y: center.y + Math.sin(az) * distance
    };
  }

  function drawSkyMap(canvas, state) {
    const ctx = canvas.getContext("2d");
    const size = canvas.width;
    const center = { x: size / 2, y: size / 2 };
    const radius = size * 0.44;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = "#05070b";
    ctx.fillRect(0, 0, size, size);

    const skyGradient = ctx.createRadialGradient(center.x, center.y, 20, center.x, center.y, radius);
    skyGradient.addColorStop(0, "#16243a");
    skyGradient.addColorStop(0.7, "#09111f");
    skyGradient.addColorStop(1, "#020308");

    ctx.save();
    ctx.beginPath();
    ctx.arc(center.x, center.y, radius, 0, TAU);
    ctx.clip();
    ctx.fillStyle = skyGradient;
    ctx.fillRect(center.x - radius, center.y - radius, radius * 2, radius * 2);

    drawAltitudeRings(ctx, center, radius);
    drawDirections(ctx, center, radius);
    const projectedStars = drawBackgroundStars(
      ctx,
      center,
      radius,
      state.backgroundStars || [],
      state.highlighted,
      state.constellationNames || {},
      state.constellationLines || {}
    );
    drawSelectedConstellationLines(
      ctx,
      projectedStars,
      state.highlighted,
      state.constellationNames || {},
      state.constellationLines || {}
    );
    drawPolaris(ctx, projectedStars);

    ctx.restore();

    ctx.strokeStyle = "#d7edf7";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(center.x, center.y, radius, 0, TAU);
    ctx.stroke();

    drawTitle(ctx, state);
  }

  function drawBackgroundStars(ctx, center, radius, stars, highlighted, constellationNames, constellationLines) {
    const projectedStars = [];
    const lineStarKeys = getLineStarKeys(highlighted, constellationLines);

    stars.forEach((star) => {
      const point = projectHorizontal(star.azimuth, star.altitude, center, radius);
      const x = point.x;
      const y = point.y;
      const starSize = Math.max(0.7, 3.6 - star.mag * 0.55);
      const starKey = `${star.con}:${normalizeBayer(star.bayer)}`;
      const isLineStar = lineStarKeys.has(starKey);
      const isHighlighted = highlighted.has(star.con) && (isLineStar || star.mag <= 3.2);

      projectedStars.push({ ...star, x, y, lineKey: starKey });

      if (star.mag < 2.2 || isHighlighted) {
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, starSize * 3.8);
        gradient.addColorStop(0, isHighlighted ? "rgba(255, 244, 191, 0.98)" : "rgba(255, 255, 235, 0.9)");
        gradient.addColorStop(0.35, isHighlighted ? "rgba(247, 200, 115, 0.48)" : "rgba(141, 210, 255, 0.35)");
        gradient.addColorStop(1, "rgba(141, 210, 255, 0)");
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, starSize * 3.8, 0, TAU);
        ctx.fill();
      }

      ctx.fillStyle = isHighlighted ? "#fff4bf" : star.mag < 2 ? "#fff7c7" : "#dcecff";
      ctx.beginPath();
      ctx.arc(x, y, isHighlighted ? starSize + 1.6 : starSize, 0, TAU);
      ctx.fill();
    });

    return projectedStars;
  }

  function drawSelectedConstellationLines(ctx, stars, highlighted, constellationNames, constellationLines) {
    highlighted.forEach((code) => {
      const definitions = constellationLines[code] || [];
      const byBayer = findBrightestByBayer(stars, code);
      const usedStars = new Set();

      ctx.strokeStyle = "#f7c873";
      ctx.lineWidth = 2.8;
      ctx.shadowColor = "rgba(247, 200, 115, 0.45)";
      ctx.shadowBlur = 8;

      definitions.forEach(([from, to]) => {
        const fromStar = byBayer.get(from);
        const toStar = byBayer.get(to);

        if (!fromStar || !toStar) {
          return;
        }

        usedStars.add(fromStar.id);
        usedStars.add(toStar.id);
        ctx.beginPath();
        ctx.moveTo(fromStar.x, fromStar.y);
        ctx.lineTo(toStar.x, toStar.y);
        ctx.stroke();
      });

      ctx.shadowBlur = 0;

      stars
        .filter((star) => star.con === code && (usedStars.has(star.id) || star.mag <= 3.2))
        .forEach((star) => {
          const starSize = Math.max(2.4, 5.4 - star.mag * 0.55);
          ctx.fillStyle = "#fff4bf";
          ctx.beginPath();
          ctx.arc(star.x, star.y, starSize, 0, TAU);
          ctx.fill();
        });

      const anchor = [...byBayer.values()].sort((a, b) => a.mag - b.mag)[0];
      if (anchor) {
        ctx.fillStyle = "#f7c873";
        ctx.font = "bold 16px Arial";
        ctx.textAlign = "left";
        ctx.fillText(constellationNames[code] || code, anchor.x + 10, anchor.y - 10);
      }
    });
  }

  function drawPolaris(ctx, stars) {
    const polaris = stars.find((star) => star.id === 11734 || star.name === "Polaris");

    if (!polaris) {
      return;
    }

    ctx.save();
    ctx.strokeStyle = "#ffffff";
    ctx.fillStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.shadowColor = "rgba(255, 255, 255, 0.75)";
    ctx.shadowBlur = 10;

    ctx.beginPath();
    ctx.arc(polaris.x, polaris.y, 7, 0, TAU);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(polaris.x - 12, polaris.y);
    ctx.lineTo(polaris.x + 12, polaris.y);
    ctx.moveTo(polaris.x, polaris.y - 12);
    ctx.lineTo(polaris.x, polaris.y + 12);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.font = "bold 15px Arial";
    ctx.textAlign = "left";
    ctx.fillText("Gwiazda Polarna", polaris.x + 14, polaris.y - 12);
    ctx.restore();
  }

  function getLineStarKeys(highlighted, constellationLines) {
    const keys = new Set();

    highlighted.forEach((code) => {
      (constellationLines[code] || []).forEach(([from, to]) => {
        keys.add(`${code}:${from}`);
        keys.add(`${code}:${to}`);
      });
    });

    return keys;
  }

  function findBrightestByBayer(stars, code) {
    const byBayer = new Map();

    stars.forEach((star) => {
      if (star.con !== code || !star.bayer) {
        return;
      }

      const bayer = normalizeBayer(star.bayer);
      const previous = byBayer.get(bayer);

      if (!previous || star.mag < previous.mag) {
        byBayer.set(bayer, star);
      }
    });

    return byBayer;
  }

  function normalizeBayer(value) {
    return String(value || "").split("-")[0];
  }

  function drawConstellationLabels(ctx, labelAnchors, constellationNames) {
    ctx.fillStyle = "#f7c873";
    ctx.font = "bold 16px Arial";
    ctx.textAlign = "left";
    labelAnchors.forEach((star) => {
      const label = constellationNames[star.con] || star.con;
      ctx.fillText(label, star.x + 8, star.y - 8);
    });
  }

  function drawAltitudeRings(ctx, center, radius) {
    ctx.strokeStyle = "rgba(180, 210, 225, 0.18)";
    ctx.lineWidth = 1;

    [0.25, 0.5, 0.75].forEach((factor) => {
      ctx.beginPath();
      ctx.arc(center.x, center.y, radius * factor, 0, TAU);
      ctx.stroke();
    });
  }

  function drawDirections(ctx, center, radius) {
    const labels = [
      ["N", 0, -1],
      ["E", 1, 0],
      ["S", 0, 1],
      ["W", -1, 0]
    ];

    ctx.fillStyle = "#f7c873";
    ctx.font = "bold 26px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    labels.forEach(([label, x, y]) => {
      ctx.fillText(label, center.x + x * (radius - 22), center.y + y * (radius - 22));
    });
  }

  function drawConstellation(ctx, constellation, center, radius, highlighted) {
    const points = projectConstellation(constellation, center, radius);

    ctx.strokeStyle = highlighted ? "#f7c873" : "rgba(105, 210, 231, 0.52)";
    ctx.lineWidth = highlighted ? 3 : 1.5;

    constellation.lines.forEach(([from, to]) => {
      ctx.beginPath();
      ctx.moveTo(points[from].x, points[from].y);
      ctx.lineTo(points[to].x, points[to].y);
      ctx.stroke();
    });

    points.forEach((point) => {
      const starSize = Math.max(1.7, 5.2 - point.mag);
      ctx.fillStyle = highlighted ? "#fff4bf" : "#edf8ff";
      ctx.beginPath();
      ctx.arc(point.x, point.y, starSize, 0, TAU);
      ctx.fill();
    });

    if (highlighted) {
      const labelPoint = points[0];
      ctx.fillStyle = "#f7c873";
      ctx.font = "bold 18px Arial";
      ctx.textAlign = "left";
      ctx.fillText(constellation.name, labelPoint.x + 10, labelPoint.y - 10);
    }
  }

  function drawTitle(ctx, state) {
    ctx.fillStyle = "#d7edf7";
    ctx.font = "16px Arial";
    ctx.textAlign = "center";
    ctx.fillText(
      `${state.date} ${state.time} | ${state.latitude.toFixed(4)}, ${state.longitude.toFixed(4)}`,
      ctx.canvas.width / 2,
      ctx.canvas.height - 18
    );
  }

  window.drawSkyMap = drawSkyMap;
})();
