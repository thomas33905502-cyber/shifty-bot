// src/deploy-commands.js
require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const { REST, Routes } = require("discord.js");

const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;

if (!TOKEN || !CLIENT_ID || !GUILD_ID) {
  console.error("❌ TOKEN / CLIENT_ID / GUILD_ID 중 누락됨 (.env 확인)");
  process.exit(1);
}

const commands = [];
const names = new Set();

const commandsPath = path.join(__dirname, "commands");
const commandFiles = fs.readdirSync(commandsPath).filter(f => f.endsWith(".js"));

for (const file of commandFiles) {
  const command = require(path.join(commandsPath, file));
  if (!command?.data?.name) continue;

  const name = command.data.name;
  if (names.has(name)) {
    console.error(`❌ 중복 커맨드 이름 발견: ${name} (파일: ${file})`);
    process.exit(1);
  }
  names.add(name);
  commands.push(command.data.toJSON());
}

console.log(`✅ commands loaded: ${commands.length}`);

const rest = new REST({ version: "10" }).setToken(TOKEN);

(async () => {
  try {
    console.log("⏳ 슬래시 명령어(길드) 등록 중...");
    await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), {
      body: commands,
    });
    console.log("✅ 슬래시 명령어 등록 완료! (길드 전용)");
    console.log(`- CLIENT_ID: ${CLIENT_ID}`);
    console.log(`- GUILD_ID: ${GUILD_ID}`);
  } catch (error) {
    console.error("❌ 등록 실패:", error?.rawError || error);
  }
})();