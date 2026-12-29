import type { EnquiryDish } from '../api/client';

export const MENU_CATEGORIES = [
  'Welcome Drink', 'Chaats', 'Soups', 'Starters', 'Salads', 'Live stations',
  'Breads', 'Main Course', 'Desserts', 'Italian Counter', 'Ice-creams',
] as const;

type Category = typeof MENU_CATEGORIES[number];

// Match service labels before ingredients (e.g. Live - Akki Rotti).
const rules: [Category, RegExp][] = [
  ['Live stations', /^live\b/],
  ['Starters', /^starters?\d*\b/],
  ['Italian Counter', /\b(italian|pasta|pizza|lasagn[ae]|spaghetti|ravioli|risotto|penne|macaroni)\b/],
  ['Ice-creams', /\b(ice[ -]?creams?|kulfi|gelato|sorbet)\b/],
  ['Soups', /\bsoups?\b|^cream of\b/],
  ['Desserts', /\b(halwa|hayagreeva|kesari(?:bath)?|kesaribath|peni|ladd?oo?s?|laddu|ras ?malai|gulab jamun|j[ai]le?bi|payasam|kheer|unniyappam|barfi|burfi|cake|pudding|paan|beeda|brownie|desserts?)\b/],
  ['Welcome Drink', /\b(juice|cooler|punch|mocktail|lassi|lemonade|milkshake|milk|coffee|tea|buttermilk|welcome drinks?|bottle|mojito)\b/],
  ['Chaats', /\b(chaats?|girmit|(?:masala|pani|dahi|sev|bhel|papdi) ?pu?ri|bhel)\b/],
  ['Salads', /\b(salads?|kosambari|kosumalli)\b/],
  ['Breads', /\b(breads?|naan|rotti|roti|phulka|chapati|chapathi|paratha|parott?a|kulcha|poori|puri)\b/],
  ['Starters', /\b(tikka(?! masala)|kebab|kabab|samosa|bajji|nipattu|mixture|bonda|pakora|pakoda|manchurian|cutlet|spring rolls?|65)\b/],
];

export function suggestCategory(name: string): Category {
  const key = name.trim().toLowerCase();
  return rules.find(([, pattern]) => pattern.test(key))?.[0] ?? 'Main Course';
}

export function supportsMenuCategories(session: string) {
  return /^(lunch|dinner)$/i.test(session.trim());
}

type MenuRow = { category: string; dish?: EnquiryDish };

export function menuRows(session: string, items: EnquiryDish[], assignments: Record<string, string> = {}): MenuRow[] {
  if (!supportsMenuCategories(session)) return items.map(dish => ({ category: '', dish }));


  const groups = new Map<string, EnquiryDish[]>();
  for (const category of ['', ...MENU_CATEGORIES]) groups.set(category, []);
  for (const item of items) {
    const group = groups.get(assignments[item.id]) ?? groups.get(suggestCategory(item.dishName))!;
    group.push(item);
  }
  const rows: MenuRow[] = [];
  for (const [category, dishes] of groups) {
    if (category && dishes.length) rows.push({ category });
    for (const dish of dishes) rows.push({ category, dish });
  }
  return rows;
}
