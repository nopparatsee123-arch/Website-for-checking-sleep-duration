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
    const start = Number(startMs);
    const end = Number(endMs);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start <= 0 || end <= start) return 0;
    return Math.round((end - start) / 60000);
  }

  function formatDurationThai(totalMinutes) {
    const value = Number(totalMinutes);
    const mins = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m} นาที`;
    if (m === 0) return `${h} ชม.`;
    return `${h} ชม. ${m} นาที`;
  }

  function formatHoursDecimal(totalMinutes) {
    const minutes = Number(totalMinutes);
    return (Number.isFinite(minutes) ? Math.max(0, minutes) / 60 : 0).toFixed(2);
  }

  function calculateSleepScore(durationMinutes, bedTimestampMs) {
    const safeMinutes = Number.isFinite(Number(durationMinutes)) ? Math.max(0, Number(durationMinutes)) : 0;
    const hours = safeMinutes / 60;
    const target = (window.APP_CONFIG && window.APP_CONFIG.SLEEP_TARGET_HOURS) || 8;

    // คะแนนจากระยะเวลานอน (เต็ม 75 คะแนน)
    const diff = Math.abs(hours - target);
    let durationScore = 75 - diff * 12;
    if (hours < 4) durationScore -= (4 - hours) * 10;
    durationScore = Math.max(10, Math.min(75, durationScore));

    // โบนัสเวลาเข้านอน (เต็ม 25 คะแนน ถ้าเข้าช่วง 21:00 - 00:30)
    let bedBonus = 15;
    if (Number.isFinite(Number(bedTimestampMs)) && Number(bedTimestampMs) > 0) {
      const d = new Date(Number(bedTimestampMs));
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
    const validLogs = (Array.isArray(logs) ? logs : [])
      .filter((log) => log && Number.isFinite(Number(log.wakeTime)) &&
        Number.isFinite(Number(log.durationMinutes)) && Number(log.durationMinutes) > 0)
      .sort((a, b) => Number(b.wakeTime) - Number(a.wakeTime));
    if (validLogs.length === 0) {
      return { latestHours: 0, avg7Hours: 0, avgScore: null, goalPercent: 0, goalCount: 0, totalCount: 0 };
    }

    const latestHours = Number(validLogs[0].durationMinutes) / 60;
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recent7 = validLogs.filter((log) => Number(log.wakeTime) >= cutoff);
    const avg7Hours = recent7.length
      ? recent7.reduce((sum, log) => sum + Number(log.durationMinutes) / 60, 0) / recent7.length
      : 0;
    const scored = recent7.filter((log) => Number.isFinite(Number(log.score)));
    const avgScore = scored.length
      ? Math.round(scored.reduce((sum, log) => sum + Number(log.score), 0) / scored.length)
      : null;
    const safeTarget = Number.isFinite(Number(targetHours)) && Number(targetHours) > 0 ? Number(targetHours) : 8;
    const goalCount = validLogs.filter((log) => Number(log.durationMinutes) >= safeTarget * 60).length;
    const goalPercent = Math.round((goalCount / validLogs.length) * 100);

    return { latestHours, avg7Hours, avgScore, goalPercent, goalCount, totalCount: validLogs.length };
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

      const sumForDay = (logs) => (Array.isArray(logs) ? logs : [])
        .filter((log) => log && Number.isFinite(Number(log.wakeTime)) &&
          Number(log.wakeTime) >= startMs && Number(log.wakeTime) < endMs &&
          Number.isFinite(Number(log.durationMinutes)) && Number(log.durationMinutes) > 0)
        .reduce((sum, log) => sum + Number(log.durationMinutes) / 60, 0);
      const meHours = sumForDay(meLogs);
      const partnerHours = sumForDay(partnerLogs);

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
    if (!Number.isFinite(d.getTime())) return "วันที่ไม่ถูกต้อง";
    const dayName = THAI_DAYS_FULL[d.getDay()];
    const day = d.getDate();
    const month = THAI_MONTHS_FULL[d.getMonth()];
    const yearBE = d.getFullYear() + 543;
    return `วัน${dayName}ที่ ${day} ${month} ${yearBE}`;
  }

  function formatThaiShortDate(dateInput) {
    const d = new Date(dateInput);
    if (!Number.isFinite(d.getTime())) return "วันที่ไม่ถูกต้อง";
    const day = d.getDate();
    const month = THAI_MONTHS_SHORT[d.getMonth()];
    const yearBE = d.getFullYear() + 543;
    return `${day} ${month} ${yearBE}`;
  }

  function formatTimeHHMM(dateInput) {
    const d = new Date(dateInput);
    if (!Number.isFinite(d.getTime())) return "--:--";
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
