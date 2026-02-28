// src/commands/nikke_set.js
const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const NikkeRec = require("../models/NikkeRec");

function isValidUrl(url) {
  if (!url) return true;
  return /^https?:\/\/\S+/i.test(url);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("nikke_set")
    .setDescription("니케 추천 오버작/스킬작을 저장합니다 (관리자만)")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(o =>
      o.setName("name").setDescription("니케 이름 (예: 홍련)").setRequired(true)
    )
    .addStringOption(o =>
      o.setName("skills").setDescription("스킬작 추천 (예: 10/10/10 또는 우선순위)").setRequired(true)
    )
    .addStringOption(o =>
      o.setName("overload").setDescription("오버작 추천 (옵션/우선순위/주의)").setRequired(true)
    )
    .addStringOption(o =>
      o.setName("notes").setDescription("추가 팁 (선택)").setRequired(false)
    )
    .addStringOption(o =>
      o.setName("image").setDescription("캐릭터 이미지 URL 1개 (선택)").setRequired(false)
    ),

  async execute(interaction) {
    // 혹시 권한 플래그가 안 먹는 상황 대비
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({ content: "❌ 관리자만 사용할 수 있습니다.", ephemeral: true });
    }

    await interaction.deferReply({ ephemeral: true });

    const name = interaction.options.getString("name").trim();
    const nameLower = name.toLowerCase();

    const skills = interaction.options.getString("skills").trim();
    const overload = interaction.options.getString("overload").trim();
    const notes = (interaction.options.getString("notes") || "").trim();
    const imageUrl = (interaction.options.getString("image") || "").trim();

    if (!isValidUrl(imageUrl)) {
      return interaction.editReply("❌ image는 http(s)로 시작하는 URL만 가능해.");
    }

    await NikkeRec.findOneAndUpdate(
      { nameLower },
      {
        $set: {
          name,
          nameLower,
          skills,
          overload,
          notes,
          imageUrl,
          updatedBy: interaction.user.tag,
        },
      },
      { upsert: true, new: true }
    );

    return interaction.editReply(
      `✅ 저장 완료: **${name}**\n- 스킬작: ${skills}\n- 오버작: ${overload}\n- 이미지: ${imageUrl ? "있음" : "없음"}`
    );
  },
};