// src/commands/nikke.js
const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
} = require("discord.js");
const NikkeRec = require("../models/NikkeRec");

function clamp(str, max = 1024) {
  if (!str) return "-";
  const s = String(str);
  return s.length > max ? s.slice(0, max - 3) + "..." : s;
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildEmbed(doc) {
  const embed = new EmbedBuilder()
    .setTitle(`🎯 니케 추천 세팅: ${doc.name}`)
    .addFields(
      { name: "스킬작", value: clamp(doc.skills, 1024), inline: false },
      { name: "오버작", value: clamp(doc.overload, 1024), inline: false },
      { name: "추가 팁", value: clamp(doc.notes || "-", 1024), inline: false }
    )
    .setTimestamp(new Date(doc.updatedAt || Date.now()));

  if (doc.imageUrl) embed.setThumbnail(doc.imageUrl);
  return embed;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("nikke")
    .setDescription("니케 추천 오버작/스킬작을 조회합니다 (부분검색 + 자동완성)")
    .addStringOption((o) =>
      o
        .setName("query")
        .setDescription("이름 입력 (예: 홍련, 홍)")
        .setRequired(true)
        .setAutocomplete(true)
    ),

  // ✅ 자동완성
  async autocomplete(interaction) {
    try {
      const focused = (interaction.options.getFocused() || "").trim().toLowerCase();

      // 입력이 비어있으면 최신 업데이트 순으로 25개 추천
      const filter = focused
        ? { nameLower: { $regex: escapeRegex(focused), $options: "i" } }
        : {};

      const list = await NikkeRec.find(filter).sort({ updatedAt: -1 }).limit(25).lean();

      await interaction.respond(
        list.map((d) => ({
          name: d.name,
          value: d.name, // ✅ 선택하면 query에 name이 들어감
        }))
      );
    } catch (e) {
      // autocomplete는 에러를 유저에게 띄우기보다 조용히 실패 처리하는게 좋음
      console.error("nikke autocomplete error:", e);
      try {
        await interaction.respond([]);
      } catch {}
    }
  },

  // ✅ 실행
  async execute(interaction) {
    await interaction.deferReply();

    const query = interaction.options.getString("query").trim();
    const qLower = query.toLowerCase();

    // 1) 정확 일치 우선
    const exact = await NikkeRec.findOne({ nameLower: qLower }).lean();
    if (exact) {
      return interaction.editReply({ embeds: [buildEmbed(exact)], components: [] });
    }

    // 2) 부분검색
    const list = await NikkeRec.find({
      nameLower: { $regex: escapeRegex(qLower), $options: "i" },
    })
      .sort({ updatedAt: -1 })
      .limit(25)
      .lean();

    if (list.length === 0) {
      return interaction.editReply(
        `❌ "${query}"로 저장된 니케 추천이 없어. (관리자가 /nikke_set으로 저장해야 함)`
      );
    }

    // 3) 1개면 바로 출력
    if (list.length === 1) {
      return interaction.editReply({ embeds: [buildEmbed(list[0])], components: [] });
    }

    // 4) 여러개면 셀렉트 메뉴로 선택
    const options = list.map((d) => ({
      label: d.name.slice(0, 100),
      description: (d.skills || "저장됨").slice(0, 100),
      value: d.nameLower,
    }));

    const menu = new StringSelectMenuBuilder()
      .setCustomId("nikke_pick")
      .setPlaceholder(`"${query}" 검색 결과 ${list.length}개 - 선택해줘`)
      .addOptions(options);

    const row = new ActionRowBuilder().addComponents(menu);

    await interaction.editReply({
      content: "여러 명이 검색됐어. 아래에서 선택해줘 👇",
      components: [row],
    });

    const msg = await interaction.fetchReply();
    const collector = msg.createMessageComponentCollector({
      time: 30_000,
      filter: (i) => i.user.id === interaction.user.id,
    });

    collector.on("collect", async (i) => {
      try {
        const picked = i.values?.[0];
        const doc = await NikkeRec.findOne({ nameLower: picked }).lean();

        if (!doc) {
          await i.update({ content: "❌ 데이터를 찾지 못했어.", components: [] });
          return collector.stop();
        }

        await i.update({ content: "", embeds: [buildEmbed(doc)], components: [] });
        collector.stop();
      } catch (e) {
        console.error("nikke select error:", e);
        try {
          await i.update({ content: "❌ 처리 중 오류가 났어.", components: [] });
        } catch {}
        collector.stop();
      }
    });

    collector.on("end", async () => {
      // 시간 지나면 메뉴 제거
      try {
        await interaction.editReply({ components: [] });
      } catch {}
    });
  },
};