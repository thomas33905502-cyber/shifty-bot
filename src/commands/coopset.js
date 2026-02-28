const { SlashCommandBuilder } = require("discord.js");
const SeasonData = require("../models/SeasonData");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("coopset")
    .setDescription("협동작전 수동 설정")
    .addStringOption((opt) =>
      opt.setName("보스").setDescription("보스 이름").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("속성").setDescription("보스 속성").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("기간").setDescription("이벤트 기간").setRequired(true)
    )
    .addStringOption((opt) =>
      opt.setName("파티").setDescription("추천 파티").setRequired(false)
    )
    .addStringOption((opt) =>
      opt.setName("주의").setDescription("주의할 점").setRequired(false)
    ),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const bossName = interaction.options.getString("보스");
    const attribute = interaction.options.getString("속성");
    const period = interaction.options.getString("기간");
    const party = interaction.options.getString("파티") || "";
    const caution = interaction.options.getString("주의") || "";

    const seasonKey = `COOP_${new Date().toISOString().slice(0, 10)}`;

    const payload = {
      bossName,
      attribute,
      period,
      party,
      caution,
    };

    const result = await SeasonData.findOneAndUpdate(
      { type: "coop", isCurrent: true },
      {
        type: "coop",
        isCurrent: true,
        seasonKey,
        source: "manual",
        payload,
        fetchedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    await interaction.editReply({
      content:
        "✅ 저장 완료\n\n" +
        `• 보스: ${bossName}\n` +
        `• 속성: ${attribute}\n` +
        `• 기간: ${period}\n` +
        `• 파티: ${party || "없음"}\n` +
        `• 주의: ${caution || "없음"}`,
    });
  },
};