import type { EnquiryDish } from '../api/client';

export const MENU_CATEGORIES = [
  'Welcome Drink', 'Chaats', 'Soups', 'Starters', 'Salads', 'Live stations',
  'Breads', 'Main Course', 'Desserts', 'Italian Counter', 'Ice-creams',
];

export function menuRows(items: EnquiryDish[], assignments: Record<string, string> = {}, includeEmpty = false) {
  const groups = new Map<string, EnquiryDish[]>();
  for (const category of ['', ...MENU_CATEGORIES]) groups.set(category, []);
  for (const item of items) {
    (groups.get(assignments[item.id]) ?? groups.get('')!).push(item);
  }
  const rows: { category: string; dish?: EnquiryDish }[] = [];
  for (const [category, dishes] of groups) {
    if (category && (includeEmpty || dishes.length)) rows.push({ category });
    for (const dish of dishes) rows.push({ category, dish });
  }
  return rows;
}
