require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const {
  Client,
  Collection,
  GatewayIntentBits,
  Events,
} = require("discord.js");
const mongoose = require("mongoose");

const { startScheduler } = require("./jobs/scheduler");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers, // ✅ 멤버 입장 감지용
  ],
});

// ================== COMMAND LOAD ==================
client.commands = new Collection();
const commandsPath = path.join(__dirname, "commands");

if (fs.existsSync(commandsPath)) {
  const commandFiles = fs
    .readdirSync(commandsPath)
    .filter((file) => file.endsWith(".js"));

  for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    if ("data" in command && "execute" in command) {
      client.commands.set(command.data.name, command);
    }
  }
}

console.log("✅ commands loaded:", client.commands.size);

// ================== DB CONNECT ==================
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("✅ MongoDB 연결 성공");
    startScheduler();
  })
  .catch((err) => console.error("❌ MongoDB 연결 실패:", err));

// ================== READY ==================
client.once(Events.ClientReady, (c) => {
  console.log(`🤖 ${c.user.tag} 로그인 완료`);
});

// ================== WELCOME MESSAGE ==================
client.on(Events.GuildMemberAdd, async (member) => {
  try {
    const channelId = process.env.WELCOME_CHANNEL_ID;
    if (!channelId) return;

    const channel = await member.guild.channels.fetch(channelId);
    if (!channel || !channel.isTextBased()) return;

    const nick = member.displayName || member.user.username;

    await channel.send(
      `오퍼레이션 스타트! ${nick} 지휘관님 서포트는 맡겨주세요.`
    );
  } catch (err) {
    console.error("❌ welcome error:", err);
  }
});

// ================== INTERACTION ==================
client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isAutocomplete()) {
      const command = client.commands.get(interaction.commandName);
      if (command?.autocomplete) {
        await command.autocomplete(interaction);
      } else {
        await interaction.respond([]);
      }
      return;
    }

    if (!interaction.isChatInputCommand()) return;

    const command = client.commands.get(interaction.commandName);
    if (!command) return;

    await command.execute(interaction);
  } catch (err) {
    console.error("❌ interaction error:", err);
    try {
      if (interaction.deferred || interaction.replied) {
        await interaction.followUp({
          content: "❌ 실행 중 오류가 발생했습니다.",
          ephemeral: true,
        });
      } else {
        await interaction.reply({
          content: "❌ 실행 중 오류가 발생했습니다.",
          ephemeral: true,
        });
      }
    } catch {}
  }
});

client.login(process.env.TOKEN);