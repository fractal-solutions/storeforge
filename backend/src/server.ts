import { config } from "./config.ts";
import { buildServer } from "./app.ts";

const server = await buildServer();

console.log(`🏗️  StoreForge backend running at ${server.url}`);
console.log(`   Frontend served from : ${config.publicDir}`);
console.log(`   SQLite database      : ${config.dbFile}`);
console.log(`   Demo merchant        : ${config.demo.merchantEmail} / ${config.demo.merchantPassword}`);
