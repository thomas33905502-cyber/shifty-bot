const mongoose = require('mongoose');

const SeasonDataSchema = new mongoose.Schema(
  {
    type: { type: String, required: true, index: true }, // 'coop' | 'solo' | 'interception' | 'nikke'
    seasonKey: { type: String, required: true, index: true }, // 시즌 식별자(크롤러가 생성)
    isCurrent: { type: Boolean, default: true, index: true },

    // 실제 데이터 (크롤러 결과)
    payload: { type: mongoose.Schema.Types.Mixed, required: true },

    // 메타
    source: { type: String, default: 'crawler' },
    fetchedAt: { type: Date, default: Date.now, index: true },

    // 시즌 종료 후 자동 삭제(선택)
   expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// 현재 시즌 1개만 유지하도록 (type + isCurrent) 유니크 강제
SeasonDataSchema.index(
  { type: 1, isCurrent: 1 },
  { unique: true, partialFilterExpression: { isCurrent: true } }
);

// (선택) TTL 인덱스: expiresAt이 지난 문서는 자동 삭제
// expiresAt을 null로 두면 삭제 안 됨. 값이 있으면 그 시점 이후 자동 삭제됨.
SeasonDataSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('SeasonData', SeasonDataSchema);