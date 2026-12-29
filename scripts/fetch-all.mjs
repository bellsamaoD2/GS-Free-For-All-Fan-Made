import fs from 'fs';
import * as cheerio from 'cheerio';

const FILE = './public/offline-data/units_pro.json';
const IMG_DIR = './public/offline-assets/units';
if (!fs.existsSync(IMG_DIR)) fs.mkdirSync(IMG_DIR, { recursive: true });

const existingUnits = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const existingSlugs = new Set(existingUnits.map(u => u.slug));

(async () => {
  console.log(`🔍 Đang quét toàn bộ 433 Units trên GS Companion (hiện có ${existingUnits.length})...`);
  const listHtml = await fetch("https://gscompanion.com" + "/units/").then(r => r.text());
  const allSlugs = [...new Set([...listHtml.matchAll(/href="\/units\/([a-z0-9-]+)\/"/g)].map(m => m[1]))]
    .filter(s => s && s !== 'tier-list');

  const missingSlugs = allSlugs.filter(s => !existingSlugs.has(s));
  console.log(`📦 Phát hiện ${missingSlugs.length} units còn thiếu. Đang tải bổ sung...`);

  for (let i = 0; i < missingSlugs.length; i += 10) {
    const batch = missingSlugs.slice(i, i + 10);
    await Promise.all(batch.map(async (slug) => {
      try {
        const url = "https://gscompanion.com" + "/units/" + slug + "/";
        const res = await fetch(url);
        if (!res.ok) return;
        const $ = cheerio.load(await res.text());

        const name = $('h1').first().text().trim() || slug;
        const metaText = $('main').text().slice(0, 600);
        const element = (metaText.match(/\b(Fire|Water|Earth|Light|Dark)\b/) || [, 'Fire'])[1];
        const race = (metaText.match(/\b(Human|Demon|God|Spirit|Beast|Machine|Giant|Dragon)\b/) || [, 'Human'])[1];
        const rarity = /Ascended/i.test(metaText) ? 'Ascended' : 'Awoken';

        // Tải ảnh đại diện Offline
        const thumbSrc = $('img[src*="unit_thumbnail"]').first().attr('src') || '';
        const localImage = `/offline-assets/units/${slug}.png`;
        if (thumbSrc) {
          const imgUrl = thumbSrc.startsWith('http') ? thumbSrc : "https://gscompanion.com" + thumbSrc;
          const imgBuf = Buffer.from(await (await fetch(imgUrl)).arrayBuffer());
          fs.writeFileSync(`./public${localImage}`, imgBuf);
        }

        // Bóc tách chỉ số HP / ATK / DEF
        const hp = parseInt(($('main').text().match(/HP\s*(\d{3,5})/) || [, '6500'])[1], 10);
        const atk = parseInt(($('main').text().match(/ATK\s*(\d{3,5})/) || [, '2600'])[1], 10);
        const def = parseInt(($('main').text().match(/DEF\s*(\d{3,5})/) || [, '2400'])[1], 10);

        // Bóc tách Moves & Timelines
        const moves = [];
        let normalAttack = { duration: 1.4, hits: 1, distribution: [100] };

        $('div.mt').each((_, mtEl) => {
          const anim = ($(mtEl).attr('data-move-anim') || '').toLowerCase();
          const duration = parseFloat($(mtEl).attr('data-len') || '1.5');
          const hitTimes = [];
          const distribution = [];
          $(mtEl).find('i.mt-hit').each((_, h) => {
            hitTimes.push(parseFloat($(h).attr('data-t') || '0'));
            distribution.push(parseFloat(($(h).attr('data-pct') || '100').replace('%', '')));
          });
          const timeline = { duration, hits: Math.max(1, hitTimes.length), distribution, hitTimes };

          if (anim.startsWith('attack')) {
            normalAttack = timeline;
          } else {
            const keyMap = { skill1: 'skill', skill2: 'arts', skill3: 'trueArts', skill4: 'superArts', skill5: 'superArts' };
            const key = keyMap[anim];
            const moveBlock = $(mtEl).parent();
            const moveName = moveBlock.find('.move-name').text().trim() || key?.toUpperCase() || 'Move';
            const moveText = moveBlock.find('p.txt').text().trim() || '';
            const ctMatch = moveBlock.text().match(/(\d+)s/);
            const brkMatch = moveBlock.text().match(/Break\s*(\d+)|(\d{3,4})/i);
            if (key) {
              moves.push({
                key,
                name: moveName,
                text: moveText,
                ct: key === 'skill' ? (ctMatch ? parseInt(ctMatch[1], 10) : 11) : null,
                brk: brkMatch ? parseInt(brkMatch[1] || brkMatch[2], 10) : 500,
                timeline
              });
            }
          }
        });

        const passives = [];
        $('h2:contains("Passives")').next('ul').find('li').each((_, li) => {
          const pName = $(li).find('strong').text().trim();
          const pText = $(li).text().replace(pName, '').trim();
          if (pName) passives.push({ name: pName, text: pText });
        });

        existingUnits.push({
          slug,
          name,
          element,
          race,
          rarity,
          localImage,
          localSprite: localImage,
          stats: { hp, hpPlus: 999, atk, atkPlus: 380, def, defPlus: 380 },
          slots: [{ star: 5, types: ['PHYS'] }, { star: 5, types: ['MAG'] }, { star: 4, types: ['SUPP'] }],
          normalAttack,
          moves,
          passives,
          voices: [],
          forms: [],
          tags: [element, rarity]
        });
      } catch {}
    }));
    process.stdout.write(`   -> Đã tải bổ sung: ${Math.min(i + 10, missingSlugs.length)}/${missingSlugs.length}   \r`);
  }

  fs.writeFileSync(FILE, JSON.stringify(existingUnits, null, 2));
  console.log(`\n✅ HOÀN TẤT! Tổng số Unit hiện tại: ${existingUnits.length} / ${allSlugs.length}!`);
})();
