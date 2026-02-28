const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const SeasonData = require("../models/SeasonData");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("soloset")
    .setDescription("솔로레이드 정보를 수동으로 저장합니다 (관리자만)")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(o =>
      o.setName("seasonkey").setDescription("예: SOLO_2026-02-27").setRequired(true)
    )
    .addStringOption(o =>
      o.setName("boss").setDescription("보스 이름").setRequired(true)
    )
    .addStringOption(o =>
      o.setName("attr").setDescription("속성").setRequired(true)
    )
    .addStringOption(o =>
      o.setName("period").setDescription("기간").setRequired(true)
    )
    .addStringOption(o =>
      o.setName("party").setDescription("추천 파티 (줄바꿈 가능)").setRequired(true)
    )
    .addStringOption(o =>
      o.setName("caution").setDescription("주의할 점 (줄바꿈 가능)").setRequired(true)
    )
    .addStringOption(o =>
      o.setName("images").setDescription("이미지 URL들 (쉼표로 구분)").setRequired(false)
    ),

  async execute(interaction) {
    // 관리자 아닌데 실행되면 막기 (혹시 권한 설정이 적용 안될 때 대비)
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({ content: "❌ 관리자만 사용할 수 있습니다.", ephemeral: true });
    }

    await interaction.deferReply({ ephemeral: true });

    const seasonKey = interaction.options.getString("seasonkey");
    const bossName = interaction.options.getString("boss");
    const attribute = interaction.options.getString("attr");
    const period = interaction.options.getString("period");
    const party = interaction.options.getString("party");
    const caution = interaction.options.getString("caution");
    const imagesRaw = interaction.options.getString("images") || "";

    const images = imagesRaw
      ? imagesRaw.split(",").map(s => s.trim()).filter(Boolean)
      : [];

    // 기존 current 솔로레이드 false 처리
    await SeasonData.updateMany(
      { type: "solo", isCurrent: true },
      { $set: { isCurrent: false } }
    );

    const doc = await SeasonData.create({
      type: "solo",
      isCurrent: true,
      seasonKey,
      source: "manual",
      payload: {
        source: "manual",
        bossName,
        attribute,
        period,
        party,
        caution,
        images,
        fetchedAt: new Date().toISOString(),
      },
    });

    await interaction.editReply(
      `✅ 저장 완료\n- seasonKey: ${doc.seasonKey}\n- images: ${images.length}개`
    );
  },
};