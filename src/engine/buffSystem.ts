export type BuffCategory =

  | 'DMG_ALL' | 'DMG_PHYS' | 'DMG_MAG'
  | 'DMG_FIRE' | 'DMG_WATER' | 'DMG_EARTH' | 'DMG_LIGHT' | 'DMG_DARK'
  | 'DMG_ARTS' | 'DMG_TA' | 'DMG_SA'
  | 'CRIT_RATE' | 'CRIT_DMG' | 'SUPER_CRIT' | 'ATK_UP'
  | 'DMG_RES_ALL' | 'DMG_RES_PHYS' | 'DMG_RES_MAG' | 'DMG_RES_ELEM'
  | 'AUTO_HEAL'

  | 'BOSS_DMG_TAKEN' | 'BOSS_PHYS_TAKEN' | 'BOSS_MAG_TAKEN'
  | 'BOSS_ELEM_RES_DOWN' | 'BOSS_ADV_DMG_TAKEN';

export type BuffSourceType = 'UNIT_MOVE' | 'EQUIP' | 'PASSIVE';

export interface ActiveBuff {
  id: string;
  sourceType: BuffSourceType;
  category: BuffCategory;
  value: number;       // Ví dụ: 150 nghĩa là +150% (hoặc +150 HP/s với AUTO_HEAL)
  remaining: number;   // Giây còn lại (Infinity nếu là Passive)
  isStackable: boolean; // True nếu mô tả có chữ "(Stacks)"
  onlyOnce?: boolean;   // True nếu Passive có chữ "(Only Once)"
}

/**
 * Luật Overlap & Stacking chuẩn 100% Grand Summoners:
 * - General Unit Buff cùng category: Lớn hơn đè nhỏ hơn; Bằng nhau lấy cái sau (refresh); Nhỏ hơn bị bỏ qua.
 * - Buff có "(Stacks)": Cộng dồn mỗi lần kích hoạt.
 * - Equip Buff DMG: Stack giữa các Equip khác nhau, trùng tên Equip thì refresh.
 * - Passive "(Only Once)": Không cộng dồn nếu trùng tên Passive trên đội hình.
 */
export function applyBuffWithOverlap(list: ActiveBuff[], incoming: ActiveBuff): ActiveBuff[] {
  // 1. Passive "(Only Once)" trùng tên -> Bỏ qua không cộng dồn
  if (incoming.sourceType === 'PASSIVE' && incoming.onlyOnce) {
    if (list.some(b => b.sourceType === 'PASSIVE' && b.id === incoming.id)) {
      return list;
    }
    return [...list, incoming];
  }

  // 2. Buff có "(Stacks)" -> Luôn cộng dồn thêm instance mới
  if (incoming.isStackable) {
    return [...list, incoming];
  }

  // 3. Equip Buff (trừ debuff BOSS_DMG_TAKEN vẫn tuân theo overlap) -> Stack nếu khác Equip ID, refresh nếu trùng ID
  if (incoming.sourceType === 'EQUIP' && !incoming.category.startsWith('BOSS_')) {
    const idx = list.findIndex(b => b.sourceType === 'EQUIP' && b.id === incoming.id && b.category === incoming.category);
    if (idx !== -1) {
      const next = [...list];
      next[idx] = { ...incoming };
      return next;
    }
    return [...list, incoming];
  }

  // 4. General Buff / Debuff cùng Category -> So sánh độ lớn (Overlap)
  const existingIdx = list.findIndex(
    b => !b.isStackable && b.category === incoming.category && (b.sourceType !== 'EQUIP' || incoming.category.startsWith('BOSS_'))
  );

  if (existingIdx === -1) {
    return [...list, incoming];
  }

  const current = list[existingIdx];
  if (incoming.value >= current.value) {
    // To hơn thì đè lên; Bằng nhau thì lấy cái sau (refresh thời gian)
    const next = [...list];
    next[existingIdx] = { ...incoming };
    return next;
  }

  // Nhỏ hơn thì không được phép tồn tại
  return list;
}
/**
 * Tổng hợp toàn bộ chỉ số từ danh sách Buff đang hoạt động (cộng dồn đúng các nhánh độc lập)
 */
export function sumBuffCategory(list: ActiveBuff[], category: BuffCategory): number {
  return list
    .filter(b => b.category === category && b.remaining > 0)
    .reduce((acc, b) => acc + b.value, 0);
}

/**
 * Tính toán lớp Khiên Barrier đè trên thanh HP và màu sắc tương ứng theo tỷ lệ với Max HP:
 * - Lớp 1 (0 -> 100% Max HP): Xanh dương sáng (bg-sky-400)
 * - Lớp 2 (100% -> 200% Max HP): Vàng kim (bg-amber-400)
 * - Lớp 3 (200% -> 300% Max HP): Cam rực (bg-orange-500)
 * - Lớp 4+ (> 300% Max HP): Tím huyền thoại (bg-purple-500)
 */
export function getBarrierDisplayInfo(barrierHp: number, maxHp: number) {
  if (barrierHp <= 0 || maxHp <= 0) {
    return { layer: 0, fillPct: 0, colorClass: 'bg-sky-400', badgeColor: 'text-sky-300' };
  }
  const ratio = barrierHp / maxHp;
  const layer = Math.ceil(ratio);
  const remainder = ratio % 1;
  const fillPct = remainder === 0 ? 100 : Math.round(remainder * 100);

  if (layer === 1) return { layer: 1, fillPct, colorClass: 'bg-sky-400', badgeColor: 'text-sky-300' };
  if (layer === 2) return { layer: 2, fillPct, colorClass: 'bg-amber-400', badgeColor: 'text-amber-300' };
  if (layer === 3) return { layer: 3, fillPct, colorClass: 'bg-orange-500', badgeColor: 'text-orange-300' };
  return { layer, fillPct, colorClass: 'bg-purple-500', badgeColor: 'text-purple-300' };
}
