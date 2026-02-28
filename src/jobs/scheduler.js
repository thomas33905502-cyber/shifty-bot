// src/jobs/scheduler.js
const cron = require('node-cron');
const { upsertSeason } = require('./upsertSeason');

const { fetchCoop } = require('../crawler/coopCrawler');
const { fetchSolo } = require('../crawler/soloCrawler');

const JOBS = [
  {
    type: 'coop',
    name: 'COOP',
    cron: '0 */3 * * *',
    fetcher: fetchCoop,
    rolloverMode: 'delete',
  },
  {
    type: 'solo',
    name: 'SOLO',
    cron: '0 */6 * * *',
    fetcher: fetchSolo,
    rolloverMode: 'delete',
  },
];

async function runJob(job, reason = 'scheduled') {
  const tag = `[${job.name}]`;

  try {
    const startedAt = Date.now();
    const { seasonKey, payload } = await job.fetcher();

    if (!seasonKey || typeof seasonKey !== 'string') {
      throw new Error(`${tag} seasonKey is missing/invalid`);
    }
    if (payload === undefined) {
      throw new Error(`${tag} payload is missing`);
    }

    const res = await upsertSeason({
      type: job.type,
      seasonKey,
      payload,
      rolloverMode: job.rolloverMode,
    });

    const ms = Date.now() - startedAt;

    if (res.skipped) {
      console.log(`${tag} ⏭️ ${reason} skipped (manual current exists) | ${ms}ms`);
      return;
    }

    console.log(
      `${tag} ✅ ${reason} update OK | changed=${res.changed} | seasonKey=${res.seasonKey} | ${ms}ms`
    );
  } catch (e) {
    console.error(`${tag} ❌ ${reason} update FAILED:`, e?.message || e);
  }
}

function startScheduler() {
  console.log('⏰ Scheduler starting...');

  for (const job of JOBS) {
    runJob(job, 'warm-start');
  }

  for (const job of JOBS) {
    cron.schedule(job.cron, () => runJob(job, 'scheduled'), {
      timezone: 'Asia/Seoul',
    });
    console.log(`[${job.name}] cron registered: ${job.cron} (Asia/Seoul)`);
  }
}

module.exports = { startScheduler };