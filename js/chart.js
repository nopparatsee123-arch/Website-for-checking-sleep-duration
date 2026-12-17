/**
 * chart.js
 * วาดกราฟแท่งคู่ Weekly Sleep Duration เปรียบเทียบ 2 คน (แกนวัน อา.-ส.)
 * รองรับ HiDPI Retina, Responsive resize และ Tooltip แสดงชื่อโปรไฟล์จริง
 */

window.SleepChart = (function () {
  let lastDays = [];
  let barHitAreas = [];
  let activeProfiles = {
    me: { name: "ผม", emoji: "🐺" },
    partner: { name: "แมวอ้วง", emoji: "🐱" }
  };

  function drawRoundedTopRect(ctx, x, y, width, height, radius) {
    if (height <= 0) return;
    const r = Math.min(radius, width / 2, height);
    ctx.beginPath();
    ctx.moveTo(x, y + height);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height);
    ctx.closePath();
    ctx.fill();
  }

  function render(canvas, daysData, profiles) {
    if (!canvas) return;
    lastDays = daysData || [];
    if (profiles) {
      activeProfiles = {
        me: { name: String(profiles.me?.name || "ผู้ใช้ 1").slice(0, 20), emoji: String(profiles.me?.emoji || "🙂").slice(0, 8) },
        partner: { name: String(profiles.partner?.name || "ผู้ใช้ 2").slice(0, 20), emoji: String(profiles.partner?.emoji || "🙂").slice(0, 8) }
      };
    }

    const container = canvas.parentElement;
    const width = Math.max(1, container.clientWidth);
    const height = container.clientHeight || 230;
    const dpr = window.devicePixelRatio || 1;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const padLeft = 36;
    const padRight = 14;
    const padTop = 16;
    const padBottom = 30;
    const plotW = Math.max(40, width - padLeft - padRight);
    const plotH = Math.max(40, height - padTop - padBottom);
    const maxHours = 12;

    ctx.font = '500 11px "Noto Sans Thai", "Inter", sans-serif';
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    for (let h = 0; h <= maxHours; h += 3) {
      const y = padTop + plotH - (h / maxHours) * plotH;

      ctx.strokeStyle = h === 0 ? "rgba(148, 163, 184, 0.28)" : "rgba(148, 163, 184, 0.14)";
      ctx.lineWidth = 1;
      ctx.setLineDash(h === 0 ? [] : [3, 4]);
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();

      ctx.fillStyle = "#677299";
      ctx.fillText(`${h}`, padLeft - 8, y);
    }
    ctx.setLineDash([]);

    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.beginPath();
    ctx.moveTo(padLeft, padTop);
    ctx.lineTo(padLeft, padTop + plotH);
    ctx.stroke();

    barHitAreas = [];
    const groupCount = 7;
    const groupW = plotW / groupCount;
    const barGap = Math.max(3, Math.min(6, groupW * 0.08));
    const singleBarW = Math.max(8, Math.min(22, (groupW * 0.62 - barGap) / 2));

    let hasAnyValue = false;

    lastDays.forEach((day, idx) => {
      const centerX = padLeft + groupW * idx + groupW / 2;
      const meX = centerX - barGap / 2 - singleBarW;
      const partnerX = centerX + barGap / 2;

      const meValue = Number.isFinite(Number(day.meHours)) ? Math.max(0, Number(day.meHours)) : 0;
      const partnerValue = Number.isFinite(Number(day.partnerHours)) ? Math.max(0, Number(day.partnerHours)) : 0;
      const meH = (Math.min(maxHours, meValue) / maxHours) * plotH;
      const partnerH = (Math.min(maxHours, partnerValue) / maxHours) * plotH;

      if (meH > 0 || partnerH > 0) hasAnyValue = true;

      if (meH > 0) {
        const meGrad = ctx.createLinearGradient(0, padTop + plotH - meH, 0, padTop + plotH);
        meGrad.addColorStop(0, "#6366f1");
        meGrad.addColorStop(1, "#38bdf8");
        ctx.fillStyle = meGrad;
        drawRoundedTopRect(ctx, meX, padTop + plotH - meH, singleBarW, meH, 6);
      } else {
        ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
        drawRoundedTopRect(ctx, meX, padTop + plotH - 3, singleBarW, 3, 2);
      }

      if (partnerH > 0) {
        const pGrad = ctx.createLinearGradient(0, padTop + plotH - partnerH, 0, padTop + plotH);
        pGrad.addColorStop(0, "#c084fc");
        pGrad.addColorStop(1, "#7c3aed");
        ctx.fillStyle = pGrad;
        drawRoundedTopRect(ctx, partnerX, padTop + plotH - partnerH, singleBarW, partnerH, 6);
      } else {
        ctx.fillStyle = "rgba(192, 132, 252, 0.12)";
        drawRoundedTopRect(ctx, partnerX, padTop + plotH - 3, singleBarW, 3, 2);
      }

      ctx.font = day.isToday
        ? '700 11.5px "Noto Sans Thai", sans-serif'
        : '500 11px "Noto Sans Thai", sans-serif';
      ctx.fillStyle = day.isToday ? "#c084fc" : "#8892b6";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(day.label, centerX, padTop + plotH + 8);

      barHitAreas.push({
        x: padLeft + groupW * idx,
        w: groupW,
        day
      });
    });

    if (!hasAnyValue) {
      ctx.font = '400 12.5px "Noto Sans Thai", sans-serif';
      ctx.fillStyle = "rgba(152, 162, 200, 0.65)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("ยังไม่มีข้อมูลการนอนในสัปดาห์นี้", padLeft + plotW / 2, padTop + plotH / 2);
    }
  }


  function bindTooltip(canvas, tooltipEl) {
    if (!canvas || !tooltipEl) return;

    function handleMove(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      const hit = barHitAreas.find((a) => x >= a.x && x <= a.x + a.w);
      if (!hit) {
        tooltipEl.hidden = true;
        return;
      }

      const { day } = hit;
      const makeLine = (emoji, name, hours) => {
        const line = document.createElement("div");
        const strong = document.createElement("strong");
        const value = Number.isFinite(Number(hours)) ? Number(hours) : 0;
        line.textContent = `${emoji} ${name}: `;
        strong.textContent = `${value.toFixed(2)} ชม.`;
        line.appendChild(strong);
        return line;
      };
      tooltipEl.replaceChildren();
      const heading = document.createElement("div");
      heading.textContent = `วัน${String(day.label || "").slice(0, 12)}`;
      heading.style.fontWeight = "600";
      heading.style.marginBottom = "4px";
      tooltipEl.appendChild(heading);
      tooltipEl.appendChild(makeLine(activeProfiles.me.emoji, activeProfiles.me.name, day.meHours));
      tooltipEl.appendChild(makeLine(activeProfiles.partner.emoji, activeProfiles.partner.name, day.partnerHours));
      tooltipEl.hidden = false;

      const left = Math.min(rect.width - 155, Math.max(8, x + 10));
      const top = Math.max(8, y - 62);
      tooltipEl.style.left = `${left}px`;
      tooltipEl.style.top = `${top}px`;
    }

    canvas.addEventListener("mousemove", (e) => handleMove(e.clientX, e.clientY));
    canvas.addEventListener("mouseleave", () => {
      tooltipEl.hidden = true;
    });
  }

  return {
    render,
    bindTooltip
  };
})();
