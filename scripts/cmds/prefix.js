const fs = require("fs");
const os = require("os");
const path = require("path");
const axios = require("axios");

// ✏️ Image/gif link. Direct link is best (https://i.imgur.com/xxxx.gif or catbox.moe).
// An imgur album link also works (the bot tries to find the image inside it).
const LINK = "https://imgur.com/a/BqEquGn";
const OWNER = "Ry Samir";
const BOT_NAME = "NX AI";
const TIMEZONE = "Asia/Dhaka";

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36",
  "Referer": "https://imgur.com/",
  "Accept": "text/html,image/*,*/*"
};

let cachedFile = null;
let lastFail = 0;

async function findDirectUrl(link) {
  if (/\.(gif|png|jpe?g|webp)(\?.*)?$/i.test(link)) return link.split("?")[0];
  for (const u of [link, link.replace(/\/$/, "") + "/embed"]) {
    try {
      const { data } = await axios.get(u, { headers: HEADERS, timeout: 12000 });
      const og = data.match(/property="og:image"\s+content="([^"]+)"/i);
      if (og && /\.(gif|png|jpe?g)/i.test(og[1])) return og[1].split("?")[0];
      const m = data.match(/i\.imgur\.com\/([A-Za-z0-9]{5,8})\.(gif|gifv|mp4|jpg|jpeg|png)/i);
      if (m) return `https://i.imgur.com/${m[1]}.${/gif|mp4/i.test(m[2]) ? "gif" : m[2]}`;
    } catch (e) {}
  }
  throw new Error("image not found in link, use a direct image link");
}

async function getImage() {
  if (cachedFile && fs.existsSync(cachedFile)) return fs.createReadStream(cachedFile);
  if (Date.now() - lastFail < 60000) throw new Error("recent failure, skipping retry");
  try {
    const url = await findDirectUrl(LINK);
    const ext = (url.match(/\.(gif|png|jpe?g|webp)$/i) || [".gif"])[0];
    const file = path.join(os.tmpdir(), "prefix_ry_samir" + ext);
    const res = await axios.get(url, { responseType: "arraybuffer", headers: HEADERS, timeout: 20000 });
    fs.writeFileSync(file, Buffer.from(res.data));
    cachedFile = file;
    return fs.createReadStream(file);
  } catch (e) {
    lastFail = Date.now();
    throw e;
  }
}

function fmtUptime(sec) {
  const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), s = Math.floor(sec % 60);
  return `${d ? d + "d " : ""}${h}h ${m}m ${s}s`;
}

async function sendInfo(message, event, threadsData, sysPrefix) {
  const start = Date.now();
  let boxPrefix = sysPrefix;
  try { boxPrefix = (await threadsData.get(event.threadID, "data.prefix")) || sysPrefix; } catch (e) {}

  let cmds = "?";
  try { cmds = global.GoatBot.commands.size; } catch (e) {}
  let name = BOT_NAME;
  try { name = global.GoatBot.config.nickNameBot || BOT_NAME; } catch (e) {}
  const now = new Date().toLocaleString("en-GB", { timeZone: TIMEZONE, hour12: true });

  const body =
    "╭━━━━━━━━━━━━━━━━━━╮\n" +
    `   ⚡ ${name} • 𝗣𝗥𝗘𝗙𝗜𝗫 ⚡\n` +
    "╰━━━━━━━━━━━━━━━━━━╯\n\n" +
    `🌐 System Prefix  ➜  ${sysPrefix}\n` +
    `💬 Group Prefix   ➜  ${boxPrefix}\n\n` +
    `📦 Commands  ➜  ${cmds}\n` +
    `⏱️ Uptime    ➜  ${fmtUptime(process.uptime())}\n` +
    `🕒 Time      ➜  ${now}\n\n` +
    `📜 Type ${boxPrefix}help for all commands\n` +
    `👑 Owner : ${OWNER}`;

  try {
    const attachment = await getImage();
    return await message.reply({ body: body + `\n⚡ ${Date.now() - start}ms`, attachment });
  } catch (e) {
    console.log("[prefix] image error:", e.message);
    return message.reply(body);
  }
}

module.exports = {
  config: {
    name: "prefix",
    version: "4.0",
    author: OWNER,
    countDown: 5,
    role: 0,
    shortDescription: "Show or change the bot prefix",
    longDescription: "Stylish prefix card with image, uptime and info. Change prefix for a group or globally.",
    category: "system",
    guide: {
      en: "{pn} → show prefix\n{pn} <new> → change for this group (group admin)\n{pn} <new> -g → change globally (bot admin)\n{pn} reset → reset group prefix"
    }
  },

  onStart: async function ({ message, event, args, threadsData, role }) {
    const { threadID } = event;
    const sysPrefix = global.GoatBot.config.prefix;

    if (!args[0]) return sendInfo(message, event, threadsData, sysPrefix);

    if (args[0].toLowerCase() === "reset") {
      if (role < 1) return message.reply("⚠️ Only group admins can reset the group prefix.");
      await threadsData.set(threadID, null, "data.prefix");
      return message.reply(`✅ Group prefix reset to: ${sysPrefix}`);
    }

    const newPrefix = args[0];
    if (newPrefix.length > 5)
      return message.reply("⚠️ Prefix can be at most 5 characters.");

    if (args[1] === "-g") {
      if (role < 2) return message.reply("⚠️ Only bot admins can change the global prefix.");
      global.GoatBot.config.prefix = newPrefix;
      try {
        fs.writeFileSync(global.client.dirConfig, JSON.stringify(global.GoatBot.config, null, 2));
      } catch (e) {}
      return message.reply(`✅ Global prefix changed to: ${newPrefix}`);
    }

    if (role < 1) return message.reply("⚠️ Only group admins can change the group prefix.");
    await threadsData.set(threadID, newPrefix, "data.prefix");
    return message.reply(`✅ Group prefix changed to: ${newPrefix}`);
  },

  onChat: async function ({ event, message, threadsData }) {
    if ((event.body || "").trim().toLowerCase() === "prefix") {
      return sendInfo(message, event, threadsData, global.GoatBot.config.prefix);
    }
  }
};
