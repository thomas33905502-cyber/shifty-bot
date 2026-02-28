// src/crawler/coopCrawler.js
// COOP 크롤러 (letsdoro.com) - selector 최소화, 텍스트/이미지 패턴으로만 추출
// 목표: "게이트 키퍼" + "철갑" + 기간(2/27 12:00 ~ 3/1 23:59) + 캐릭터 이미지(img.letsdoro.com/*.webp) 추출

const puppeteer = require("puppeteer");
const fs = require("fs");
const path = require("path");

const COOP_URL = "https://letsdoro.com/";

function ensureDir(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
  } catch (_) {}
}

function nowStamp() {
  return Date.now();
}

function pickFirst(arr) {
  for (const v of arr) if (v) return v;
  return null;
}

function uniq(arr) {
  return [...new Set(arr)];
}

function normalize(s) {
  return (s || "").replace(/\s+/g, " ").trim();
}

/**
 * 페이지에서 COOP 데이터 뽑기 (브라우저 컨텍스트)
 * - CSS selector로 Tailwind class([..]) 같은거 잡지 않고,
 * - 문서 전체 텍스트에서 "기간 패턴" / "속성 단어" / "키퍼/게이트" 키워드 기반으로 찾음
 * - img.letsdoro.com 이미지들 수집
 */
function buildDomExtractor() {
  return () => {
    const textOf = (el) => (el?.textContent || "").replace(/\s+/g, " ").trim();

    // 전체 텍스트 라인들(대충) 모으기
    const candidates = [
      ...document.querySelectorAll("h1,h2,h3,span,p,div"),
    ].map(textOf);

    // 기간 패턴: "2/27 12:00 ~ 3/1 23:59"
    const periodRegex =
      /\d{1,2}\/\d{1,2}\s+\d{1,2}:\d{2}\s*~\s*\d{1,2}\/\d{1,2}\s+\d{1,2}:\d{2}/;

    const period =
      candidates.find((t) => periodRegex.test(t)) || null;

    // 속성(철갑/작열/전격/풍압/수냉/부식 등) - 니가 필요하면 단어 추가 가능
    const attrRegex = /(철갑|작열|전격|풍압|수냉|부식)/;
    const attribute =
      candidates.find((t) => attrRegex.test(t) && t.length <= 10) || null;

    // 보스/이름(게이트 키퍼 등) - 너무 길면 제외
    const bossRegex = /(게이트|키퍼|보스|협동|협동작전|레이드)/;
    const bossName =
      candidates.find((t) => bossRegex.test(t) && t.length <= 40) || null;

    // 이미지: 니케 썸네일 쪽은 img.letsdoro.com/xxxx.webp 형태
    const images = [...document.querySelectorAll("img")]
      .map((img) => img.getAttribute("src"))
      .filter((src) => typeof src === "string" && src.includes("img.letsdoro.com/"));

    return {
      ok: true,
      bossName,
      attribute,
      period,
      images,
      // 디버깅용
      _candidatesSample: candidates.slice(0, 80),
    };
  };
}

/**
 * fetchCoop()는 scheduler가 기대하는 형태로 반환해야 함:
 * { seasonKey, payload }
 */
async function fetchCoop() {
  const tag = "[COOP]";

  // debug 폴더는 프로젝트 루트/shifty-bot/debug 라고 했으니 거기 맞춤
  const debugDir = path.resolve(process.cwd(), "debug");
  ensureDir(debugDir);

  let browser;
  let page;

  try {
    browser = await puppeteer.launch({
      headless: "new",
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
      ],
    });

    page = await browser.newPage();

    await page.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
    );

    // 페이지 로드
    await page.goto(COOP_URL, {
      waitUntil: "networkidle2",
      timeout: 60000,
    });

    // SPA라서 늦게 뜨는 경우 대비: 조금 기다림
    await new Promise(r => setTimeout(r, 2500));

    // DOM 추출
    const dom = await page.evaluate(buildDomExtractor());

    // 디버그 저장 (항상 저장하면 폴더 커지니, 실패했을 때만 저장하고 싶으면 조건 바꿔도 됨)
    const stamp = nowStamp();
    const debugPng = path.join(debugDir, `coop_${stamp}.png`);
    const debugHtml = path.join(debugDir, `coop_${stamp}.html`);

    // dom이 부족하면(기간/속성/이미지 비었으면) 캡처/HTML 저장
    const looksBad =
      !dom ||
      !dom.ok ||
      (!dom.period && !dom.attribute && (!dom.images || dom.images.length === 0));

    if (looksBad) {
      const html = await page.content();
      fs.writeFileSync(debugHtml, html, "utf-8");
      await page.screenshot({ path: debugPng, fullPage: true });

      console.log(`${tag} dom ok: false debug: {`);
      console.log(`  debugPng: '${debugPng}',`);
      console.log(`  debugHtml: '${debugHtml}'`);
      console.log("}");
    }

    // 값 정리
    const bossName = normalize(dom?.bossName);
    const attribute = normalize(dom?.attribute);
    const period = normalize(dom?.period);

    const images = uniq((dom?.images || []).filter(Boolean)).slice(0, 30);

    // seasonKey: "COOP_YYYY-MM-DD"로 유지 (너가 원하던 방식)
    const seasonKey = `COOP_${new Date().toISOString().slice(0, 10)}`;

    // payload는 DB에 저장할 내용
    const payload = {
      source: "letsdoro.com",
      url: COOP_URL,
      bossName: bossName || null,
      attribute: attribute || null,
      period: period || null,
      images,
      fetchedAt: new Date().toISOString(),
    };

    return { seasonKey, payload };
  } catch (e) {
    console.error(`${tag} fetchCoop error:`, e?.message || e);

    // 실패시에도 최소 구조는 맞춰서 던져주기(업서트 쪽에서 처리 가능)
    const seasonKey = `COOP_${new Date().toISOString().slice(0, 10)}`;
    const payload = {
      source: "letsdoro.com",
      url: COOP_URL,
      error: String(e?.message || e),
      fetchedAt: new Date().toISOString(),
    };
    return { seasonKey, payload };
  } finally {
    try {
      if (page) await page.close();
    } catch (_) {}
    try {
      if (browser) await browser.close();
    } catch (_) {}
  }
}

module.exports = { fetchCoop };