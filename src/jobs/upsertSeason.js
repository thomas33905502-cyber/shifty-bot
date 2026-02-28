// src/jobs/upsertSeason.js
const SeasonData = require("../models/SeasonData");

/**
 * 정책:
 * - manual(= /coopset)로 저장된 "현재값"이 있으면, crawler 업데이트는 덮어쓰지 않는다.
 * - manual 저장은 항상 isCurrent=true로 만들고, 같은 type의 기존 current는 해제한다.
 * - crawler 저장은 manual current가 없을 때만 current를 갱신한다.
 */
async function upsertSeason({ type, seasonKey, payload, rolloverMode = "delete" }) {
  if (!type) throw new Error("type is required");
  if (!seasonKey) throw new Error("seasonKey is required");

  const incomingSource = payload?.source || "crawler";

  // 현재 current 문서(가장 최근) 조회
  const current = await SeasonData.findOne({ type, isCurrent: true }).sort({ updatedAt: -1 });

  // ✅ manual current가 있으면 crawler는 스킵
  if (current && current.source === "manual" && incomingSource !== "manual") {
    return {
      changed: false,
      seasonKey: current.seasonKey,
      skipped: true,
      reason: "manual-current-exists",
    };
  }

  // rolloverMode: delete => 기존 current 해제
  if (rolloverMode === "delete") {
    await SeasonData.updateMany({ type, isCurrent: true }, { $set: { isCurrent: false } });
  }

  // upsert 대상 찾기
  const existing = await SeasonData.findOne({ type, seasonKey });

  const next = {
    type,
    seasonKey,
    payload,
    source: incomingSource,
    fetchedAt: payload?.fetchedAt ? new Date(payload.fetchedAt) : new Date(),
    expiresAt: null,
    isCurrent: true,
  };

  let changed = true;

  if (!existing) {
    await SeasonData.create(next);
  } else {
    // payload가 완전히 동일하면 changed=false (대충 비교)
    const prevPayloadStr = JSON.stringify(existing.payload || {});
    const nextPayloadStr = JSON.stringify(payload || {});
    changed = prevPayloadStr !== nextPayloadStr;

    existing.payload = next.payload;
    existing.source = next.source;
    existing.fetchedAt = next.fetchedAt;
    existing.isCurrent = true;
    existing.expiresAt = null;
    await existing.save();
  }

  // 같은 type에서 나머지는 current 해제 (안전장치)
  await SeasonData.updateMany(
    { type, seasonKey: { $ne: seasonKey }, isCurrent: true },
    { $set: { isCurrent: false } }
  );

  return { changed, seasonKey };
}

module.exports = { upsertSeason };