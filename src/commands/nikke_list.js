const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");
const NikkeRec = require("../models/NikkeRec");

const PAGE_SIZE = 10;

function buildEmbed(list, page, totalPages) {
  const start = page * PAGE_SIZE;
  const items = list.slice(start, start + PAGE_SIZE);

  const desc = items
    .map((d, i) => `**${start + i + 1}.** ${d.name}`)
    .join("\n") || "없음";

  return new EmbedBuilder()
    .setTitle("📘 니케 추천 목록")
    .setDescription(desc)
    .setFooter({ text: `페이지 ${page + 1} / ${totalPages}` })
    .setColor(0x00b0f4);
}

function buildButtons(page, totalPages) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("prev")
      .setLabel("◀ 이전")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page === 0),

    new ButtonBuilder()
      .setCustomId("next")
      .setLabel("다음 ▶")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page >= totalPages - 1)
  );
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("nikke_list")
    .setDescription("저장된 니케 추천 목록을 보여줍니다"),

  async execute(interaction) {
    await interaction.deferReply();

    const list = await NikkeRec.find().sort({ name: 1 }).lean();

    if (!list.length) {
      return interaction.editReply("❌ 저장된 니케가 없습니다.");
    }

    let page = 0;
    const totalPages = Math.ceil(list.length / PAGE_SIZE);

    const embed = buildEmbed(list, page, totalPages);
    const row = buildButtons(page, totalPages);

    const msg = await interaction.editReply({
      embeds: [embed],
      components: [row],
    });

    const collector = msg.createMessageComponentCollector({
      time: 60000,
      filter: (i) => i.user.id === interaction.user.id,
    });

    collector.on("collect", async (i) => {
      if (i.customId === "prev") page--;
      if (i.customId === "next") page++;

      const newEmbed = buildEmbed(list, page, totalPages);
      const newRow = buildButtons(page, totalPages);

      await i.update({
        embeds: [newEmbed],
        components: [newRow],
      });
    });

    collector.on("end", async () => {
      try {
        await interaction.editReply({ components: [] });
      } catch {}
    });
  },
};