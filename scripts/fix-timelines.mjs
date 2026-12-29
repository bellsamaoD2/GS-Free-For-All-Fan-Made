import fs from 'fs';
import * as cheerio from 'cheerio';

const FILE = './public/offline-data/units_pro.json';
const units = JSON.parse(fs.readFileSync(FILE, 'utf8'));

function extractMtBlock($, mtEl) {
  const duration = parseFloat($(mtEl).attr('data-len') || '0');
  if (!duration) return null;

  const hitTimes = [];
  const distribution = [];
  $(mtEl).find('i.mt-hit').each((_, hitEl) => {
    hitTimes.push(parseFloat($(hitEl).attr('data-t') || '0'));
    distribution.push(parseFloat(($(hitEl).attr('data-pct') || '0').replace('%', '')));
  });

  if (hitTimes.length === 0) return null;
  return {
    duration: Number(duration.toFixed(4)),
    hits: hitTimes.length,
    distribution,
    hitTimes
  };
}

(async () => {
  console.log(`🎯 Đang đồng bộ 100% skill1/2/3/5 (Super Arts) & attack1 + Tags cho ${units.length} units...`);
  for (let i = 0; i < units.length; i += 10) {
    const batch = units.slice(i, i + 10);
    await Promise.all(batch.map(async (u) => {
      try {
        const url = "https://gscompanion.com" + "/units/" + u.slug + "/";
        const r = await fetch(url);
        if (!r.ok) return;
        const $ = cheerio.load(await r.text());

        // Ánh xạ chính xác data-move-anim của GS Companion:
        // attack1 -> normalAttack | skill1 -> skill | skill2 -> arts | skill3 -> trueArts | skill5 -> superArts
        $('div.mt').each((_, mtEl) => {
          const anim = ($(mtEl).attr('data-move-anim') || '').toLowerCase();
          const parsed = extractMtBlock($, mtEl);
          if (!parsed) return;

          if (anim.startsWith('attack')) {
            u.normalAttack = parsed;
          } else {
            const keyMap = { skill1: 'skill', skill2: 'arts', skill3: 'trueArts', skill4: 'superArts', skill5: 'superArts' };
            const targetKey = keyMap[anim];
            if (targetKey) {
              u.moves = u.moves.map(mv => mv.key === targetKey ? { ...mv, timeline: parsed } : mv);
            }
          }
        });

        // Bóc tách Tags & Arts Gen Type trực tiếp từ mục Tags của GS Companion
        const pageTags = [];
        $('h2:contains("Tags")').nextAll().find('a, span').each((_, el) => {
          const t = $(el).text().trim();
          if (t && t.length < 30 && !pageTags.includes(t)) pageTags.push(t);
        });
        u.tags = [u.element, u.rarity, ...pageTags.slice(0, 8)];

        const artsGenTag = pageTags.find(t => /Auto-fill\s+[A-Z0-9]+/i.test(t));
        u.artsGenType = artsGenTag ? artsGenTag.replace(/.*Auto-fill\s+/i, 'Type ') : 'None';
      } catch {}
    }));
    process.stdout.write(`   -> Đã đồng bộ: ${Math.min(i + 10, units.length)}/${units.length}   \r`);
  }
  fs.writeFileSync(FILE, JSON.stringify(units, null, 2));
  console.log('\n✅ Hoàn tất 100% Super Arts (skill5), True Arts (skill3), Normal Attack (attack1) & Tags!');
})();
