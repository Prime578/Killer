// noprefix.js | Author: Ry Samir | Sob Messenger fork-e prefix chara cmd chalabe
// Use: noprefix status | ¢noprefix on/off (admin) | tarpor jekono cmd prefix chara likhlei cholbe
const fs = require("fs");
const path = require("path");
if (!global.__noprefixDone) global.__noprefixDone = new Set();
const dataFile = path.join(__dirname, "cache", "noprefix.json");
if (global.__noprefixOn === undefined) {
  global.__noprefixOn = true;
  try {
    const saved = JSON.parse(fs.readFileSync(dataFile, "utf8"));
    if (typeof saved.on === "boolean") global.__noprefixOn = saved.on;
  } catch (e) {}
}
function save() {
  try {
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    fs.writeFileSync(dataFile, JSON.stringify({ on: global.__noprefixOn }));
  } catch (e) {}
}
async function send(ctx, msg) {
  const { api, event, message } = ctx;
  if (message && message.reply) return message.reply(msg);
  if (message && message.send) return message.send(msg);
  return new Promise((res, rej) => {
    const r = api.sendMessage(msg, event.threadID, (e, i) => e ? rej(e) : res(i), event.messageID);
    if (r && r.then) r.then(res).catch(rej);
  });
}
function isBotAdmin(id) {
  const lists = [
    global.GoatBot && global.GoatBot.config && global.GoatBot.config.adminBot,
    global.config && global.config.ADMINBOT,
    global.config && global.config.adminBot,
    process.env.RY_ADMIN_ID ? [process.env.RY_ADMIN_ID] : null
  ];
  return lists.some((l) => Array.isArray(l) && l.map(String).includes(String(id)));
}
function registry() {
  const maps = [
    global.GoatBot && global.GoatBot.commands,
    global.client && global.client.commands,
    global.commands
  ];
  for (const m of maps) if (m && (m instanceof Map || typeof m === "object")) return m;
  return null;
}
function findCmd(name) {
  const reg = registry();
  if (reg) {
    const get = reg instanceof Map ? (k) => reg.get(k) : (k) => reg[k];
    if (get(name)) return get(name);
    const values = reg instanceof Map ? [...reg.values()] : Object.values(reg);
    for (const mod of values) {
      const cfg = mod && mod.config;
      if (cfg && Array.isArray(cfg.aliases) && cfg.aliases.map(String).includes(name)) return mod;
    }
  }
  // Registry na thakle pasher cmds folder theke file load
  for (const file of [name + ".js"]) {
    try {
      const full = path.join(__dirname, file);
      if (fs.existsSync(full)) return require(full);
    } catch (e) {}
  }
  return null;
}
async function handler(a, b, c) {
  const ctx = (a && (a.api || a.event || a.message))
    ? { api: a.api, event: a.event || {}, message: a.message, args: a.args || [], usersData: a.usersData }
    : { api: a, event: b || {}, message: null, args: c || [] };
  let args = (ctx.args || []).slice();
  if (!args.length && ctx.event.body) args = String(ctx.event.body).trim().split(/\s+/).slice(1);
  const arg = String(args[0] || "status").toLowerCase();
  if (arg === "on" || arg === "off") {
    if (!isBotAdmin(ctx.event.senderID)) return send(ctx, "❌ Shudhu bot admin noprefix on/off korte parbe");
    global.__noprefixOn = arg === "on";
    save();
    return send(ctx, global.__noprefixOn
      ? "✅ NoPrefix ON — ekhon sob cmd prefix chara cholbe"
      : "⛔ NoPrefix OFF — ekhon prefix lagbe");
  }
  return send(ctx, "⚡ NoPrefix: " + (global.__noprefixOn ? "ON ✅" : "OFF ⛔") +
    "\nPrefix chara cmd likhlei cholbe, jemon: system, ytb lofi, rymenu" +
    "\nAdmin: ¢noprefix on/off");
}
async function onChat(a, b, c) {
  const ev = (a && a.event) ? a.event : (b || {});
  const body = String(ev.body || "").trim();
  if (!body) return;
  const parts = body.split(/\s+/);
  const first = parts[0].toLowerCase();
  if (["noprefix", "¢noprefix", "np", "¢np"].includes(first)) {
    const key = "np:" + ev.messageID;
    if (global.__noprefixDone.has(key)) return;
    global.__noprefixDone.add(key);
    setTimeout(() => global.__noprefixDone.delete(key), 15000);
    return handler(a, b, c);
  }
  if (!global.__noprefixOn) return;
  if (/^[¢\/\.!#]/.test(first)) return; // prefix diye likhle fork nijei chalabe
  const key = ev.messageID;
  if (key && global.__noprefixDone.has(key)) return;
  const mod = findCmd(first);
  if (!mod || mod === module.exports) return;
  // Je cmd nijei prefix chara chole (onChat/handleEvent ache), take double chalabe na
  if (mod.onChat || mod.handleEvent || mod.onEvent) return;
  const fn = mod.onStart || mod.run || mod.execute;
  if (!fn) return;
  if (key) { global.__noprefixDone.add(key); setTimeout(() => global.__noprefixDone.delete(key), 15000); }
  const args = parts.slice(1);
  try {
    if (a && (a.api || a.event || a.message)) {
      return await fn(Object.assign({}, a, { args, event: ev }));
    }
    return await fn(a, ev, args);
  } catch (e) {
    console.error("[noprefix]", first, e && e.message);
  }
}
module.exports = {
  config: {
    name: "noprefix", aliases: ["np"], version: "1.0.0",
    author: "Ry Samir", credits: "Ry Samir", countDown: 3, cooldowns: 3,
    role: 0, hasPermssion: 0, category: "system", commandCategory: "system",
    description: "Sob cmd prefix chara chalabe",
    shortDescription: { en: "Run all commands without prefix" },
    guide: { en: "{pn}noprefix [on|off|status]" }, usages: "noprefix [on|off]", usePrefix: true
  },
  onStart: handler, run: handler, execute: handler,
  onChat: onChat, handleEvent: onChat, onEvent: onChat
};
