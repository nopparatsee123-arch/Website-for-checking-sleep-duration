/**
 * sleep.js
 * ฟังก์ชันคำนวณสถิติการนอน คะแนน และการจัดรูปแบบวันที่/เวลาภาษาไทย
 */

window.SleepCalc = (function () {
  const THAI_MONTHS_FULL = [
    "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
    "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
  ];

  const THAI_MONTHS_SHORT = [
    "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
    "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."
  ];

  const THAI_DAYS_FULL = [
    "อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"
  ];

  const THAI_DAYS_SHORT = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

  function calculateDurationMinutes(startMs, endMs) {
    if (!startMs || !endMs || endMs <= startMs) return 0;
    return Math.round((endMs - startMs) / 60000);
  }

  function formatDurationThai(totalMinutes) {
    const mins = Math.max(0, Math.round(totalMinutes));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m} นาที`;
    if (m === 0) return `${h} ชม.`;
    return `${h} ชม. ${m} นาที`;
  }

  function formatHoursDecimal(totalMinutes) {
    return (Math.max(0, totalMinutes) / 60).toFixed(2);
  }

  function calculateSleepScore(durationMinutes, bedTimestampMs) {
    const hours = durationMinutes / 60;
    const target = (window.APP_CONFIG && window.APP_CONFIG.SLEEP_TARGET_HOURS) || 8;

    // คะแนนจากระยะเวลานอน (เต็ม 75 คะแนน)
    const diff = Math.abs(hours - target);
    let durationScore = 75 - diff * 12;
    if (hours < 4) durationScore -= (4 - hours) * 10;
    durationScore = Math.max(10, Math.min(75, durationScore));

    // โบนัสเวลาเข้านอน (เต็ม 25 คะแนน ถ้าเข้าช่วง 21:00 - 00:30)
    let bedBonus = 15;
    if (bedTimestampMs) {
      const d = new Date(bedTimestampMs);
      const hour = d.getHours() + d.getMinutes() / 60;
      if (hour >= 21 || hour <= 0.5) {
        bedBonus = 25;
      } else if (hour > 0.5 && hour <= 2) {
        bedBonus = 18;
      } else {
        bedBonus = 10;
      }
    }

    const score = Math.round(Math.max(1, Math.min(100, durationScore + bedBonus)));

    let label = "ควรพักผ่อนเพิ่ม";
    let tier = "low";
    if (score >= 85) {
      label = "ดีเยี่ยม";
      tier = "excellent";
    } else if (score >= 70) {
      label = "ดี";
      tier = "good";
    } else if (score >= 55) {
      label = "พอใช้";
      tier = "fair";
    }

    return { score, label, tier };
  }

  function computeKPIs(logs, targetHours = 8) {
    if (!Array.isArray(logs) || logs.length === 0) {
      return {
        latestHours: 0,
        avg7Hours: 0,
        avgScore: null,
        goalPercent: 0,
        goalCount: 0,
        totalCount: 0
      };
    }

    const sorted = [...logs].sort((a, b) => b.wakeTime - a.wakeTime);
    const latest = sorted[0];
    const latestHours = latest.durationMinutes / 60;

    const now = Date.now();
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
    const recent7 = sorted.filter((l) => l.wakeTime >= sevenDaysAgo);
    const sampleForAvg = recent7.length > 0 ? recent7 : sorted.slice(0, 7);

    const avg7Hours =
      sampleForAvg.reduce((sum, l) => sum + l.durationMinutes / 60, 0) /
      sampleForAvg.length;

    const avgScore = Math.round(
      sampleForAvg.reduce((sum, l) => sum + (l.score || 0), 0) /
        sampleForAvg.length
    );

    const goalCount = sorted.filter(
      (l) => l.durationMinutes >= targetHours * 60
    ).length;
    const goalPercent = Math.round((goalCount / sorted.length) * 100);

    return {
      latestHours,
      avg7Hours,
      avgScore,
      goalPercent,
      goalCount,
      totalCount: sorted.length
    };
  }

  function getStartOfWeekSunday(refDate) {
    const d = new Date(refDate);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - d.getDay());
    return d;
  }

  function getWeeklyComparisonData(meLogs, partnerLogs) {
    const sunday = getStartOfWeekSunday(new Date());
    const days = [];

    for (let i = 0; i < 7; i++) {
      const dayStart = new Date(sunday);
      dayStart.setDate(sunday.getDate() + i);
      const dayEnd = new Date(dayStart);
      dayEnd.setDate(dayStart.getDate() + 1);

      const startMs = dayStart.getTime();
      const endMs = dayEnd.getTime();

      const meHours = (meLogs || [])
        .filter((l) => l.wakeTime >= startMs && l.wakeTime < endMs)
        .reduce((sum, l) => sum + l.durationMinutes / 60, 0);

      const partnerHours = (partnerLogs || [])
        .filter((l) => l.wakeTime >= startMs && l.wakeTime < endMs)
        .reduce((sum, l) => sum + l.durationMinutes / 60, 0);

      days.push({
        label: THAI_DAYS_SHORT[i],
        meHours: Number(meHours.toFixed(2)),
        partnerHours: Number(partnerHours.toFixed(2)),
        isToday: new Date().toDateString() === dayStart.toDateString()
      });
    }

    const totalMe = days.reduce((s, d) => s + d.meHours, 0);
    const totalPartner = days.reduce((s, d) => s + d.partnerHours, 0);

    return { days, totalMe, totalPartner };
  }

  function formatThaiDateFull(dateInput) {
    const d = new Date(dateInput);
    const dayName = THAI_DAYS_FULL[d.getDay()];
    const day = d.getDate();
    const month = THAI_MONTHS_FULL[d.getMonth()];
    const yearBE = d.getFullYear() + 543;
    return `วัน${dayName}ที่ ${day} ${month} ${yearBE}`;
  }

  function formatThaiShortDate(dateInput) {
    const d = new Date(dateInput);
    const day = d.getDate();
    const month = THAI_MONTHS_SHORT[d.getMonth()];
    const yearBE = d.getFullYear() + 543;
    return `${day} ${month} ${yearBE}`;
  }

  function formatTimeHHMM(dateInput) {
    const d = new Date(dateInput);
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }

  function formatElapsedLive(startMs) {
    const diffSec = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
    const h = String(Math.floor(diffSec / 3600)).padStart(2, "0");
    const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
    const s = String(diffSec % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  }

  return {
    calculateDurationMinutes,
    formatDurationThai,
    formatHoursDecimal,
    calculateSleepScore,
    computeKPIs,
    getWeeklyComparisonData,
    formatThaiDateFull,
    formatThaiShortDate,
    formatTimeHHMM,
    formatElapsedLive
  };
})();
