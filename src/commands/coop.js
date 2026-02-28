const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const SeasonData = require("../models/SeasonData");

function clamp(str, max = 1024) {
  if (!str) return "-";
  const s = String(str);
  return s.length > max ? s.slice(0, max - 3) + "..." : s;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("coop")
    .setDescription("현재 협동작전 정보를 보여줍니다"),

  async execute(interaction) {
    await interaction.deferReply();

    const doc = await SeasonData.findOne({
      type: "coop",
      isCurrent: true,
    }).sort({ updatedAt: -1 });

    if (!doc) {
      return interaction.editReply("❌ 저장된 협동작전 데이터가 없습니다.");
    }

    const p = doc.payload || {};

    const embed = new EmbedBuilder()
      .setTitle("🤝 협동작전")
      .addFields(
        { name: "보스", value: clamp(p.bossName), inline: true },
        { name: "속성", value: clamp(p.attribute), inline: true },
        { name: "기간", value: clamp(p.period), inline: false },
        { name: "추천 파티", value: clamp(p.party), inline: false },
        { name: "⚠ 주의할 점", value: clamp(p.caution), inline: false }
      )
      .setColor(0x5865F2)
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  },
};