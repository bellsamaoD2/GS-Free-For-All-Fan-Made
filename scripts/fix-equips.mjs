import fs from 'fs';
import * as cheerio from 'cheerio';

const FILE = './public/offline-data/equips_pro.json';
const equips = JSON.parse(fs.readFileSync(FILE, 'utf8'));

(async () => {
  console.log(`🛡️ Đang đồng bộ 100% Cooldown (CT) thực tế cho ${equips.length} trang bị...`);
  for (let i = 0; i < equips.length; i += 15) {
    const batch = equips.slice(i, i + 15);
    await Promise.all(batch.map(async (eq) => {
      try {
        const url = "https://gscompanion.com" + "/equips/" + eq.id + "/";
        const r = await fetch(url);
        if (!r.ok) return;
        const $ = cheerio.load(await r.text());

        // Tìm đúng thẻ chứa biểu tượng tag_ct.png hoặc chữ CT ở đầu trang chi tiết Equip
        let exactCt = null;
        $('img[src*="tag_ct"]').each((_, img) => {
          const parentTxt = $(img).parent().text().replace(/\s+/g, '');
          const m = parentTxt.match(/(\d+(?:\.\d+)?)s/i);
          if (m) exactCt = parseFloat(m[1]);
        });

        // Dự phòng: tìm ngay sau tiêu đề tên trang bị
        if (!exactCt) {
          const headText = $('main').text().replace(/\s+/g, ' ').slice(0, 350);
          const m2 = headText.match(/(?:CT|Cooldown)\s*:?\s*(\d+(?:\.\d+)?)s/i);
          if (m2) exactCt = parseFloat(m2[1]);
        }

        if (exactCt && exactCt > 0) {
          eq.ct = exactCt;
        }
      } catch {}
    }));
    process.stdout.write(`   -> Đã cập nhật CT: ${Math.min(i + 15, equips.length)}/${equips.length}   \r`);
  }
  fs.writeFileSync(FILE, JSON.stringify(equips, null, 2));
  const axis = equips.find(x => x.name.toLowerCase().includes('axis'));
  console.log(`\n✅ Hoàn tất! Kiểm tra Axis CT: ${axis?.name} -> ${axis?.ct}s`);
})();
