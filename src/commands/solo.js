const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const SeasonData = require("../models/SeasonData");

function clamp(str, max = 1024) {
  if (!str) return "-";
  const s = String(str);
  return s.length > max ? s.slice(0, max - 3) + "..." : s;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("solo")
    .setDescription("현재 솔로레이드 정보를 보여줍니다"),

  async execute(interaction) {
    await interaction.deferReply();

    const doc = await SeasonData.findOne({
      type: "solo",
      isCurrent: true,
    }).sort({ updatedAt: -1 });

    if (!doc) return interaction.editReply("❌ 저장된 솔로레이드 데이터가 없습니다.");

    const p = doc.payload || {};

    const embed = new EmbedBuilder()
      .setTitle("🧩 솔로레이드")
      .addFields(
        { name: "보스", value: clamp(p.bossName), inline: true },
        { name: "속성", value: clamp(p.attribute), inline: true },
        { name: "기간", value: clamp(p.period), inline: false },
        { name: "추천 파티", value: clamp(p.party), inline: false },
        { name: "⚠ 주의할 점", value: clamp(p.caution), inline: false }
      )
      .setColor(0x57f287)
      .setTimestamp();

    // 이미지 1장만 썸네일로 (원하면 setImage로 크게도 가능)
    if (Array.isArray(p.images) && p.images.length > 0) {
      embed.setThumbnail(p.images[0]);
    }

    await interaction.editReply({ embeds: [embed] });
  },
};