// src/models/NikkeRec.js
const mongoose = require("mongoose");

const NikkeRecSchema = new mongoose.Schema(
  {
    // 표시용 이름 (원문)
    name: { type: String, required: true, trim: true },

    // 검색/중복 방지용 (소문자)
    nameLower: { type: String, required: true, unique: true, index: true },

    // 추천 스킬작 (예: 10/10/10, "버스트>2>1" 등)
    skills: { type: String, default: "", trim: true },

    // 추천 오버로드(오버작)
    overload: { type: String, default: "", trim: true },

    // 추가 메모/팁
    notes: { type: String, default: "", trim: true },

    // ✅ 캐릭터 이미지(1장)
    imageUrl: { type: String, default: "", trim: true },

    // 누가 수정했는지(선택)
    updatedBy: { type: String, default: "", trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("NikkeRec", NikkeRecSchema);