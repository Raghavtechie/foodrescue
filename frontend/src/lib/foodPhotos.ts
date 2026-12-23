import type { Donation } from './types'

// Illustrative photos for listings whose donor has not added one. Cards label them "Illustration",
// so nobody takes them for a photo of the actual food. Sources and licences: /credits.
const byWord: [RegExp, string][] = [
  [/biryani|pulao|rice/i, 'biryani'],
  [/rajma|chole|curry/i, 'rajma'],
  [/dal|chapati|roti/i, 'dal'],
]
const byCategory: Record<string, string> = {
  PREPARED_MEALS: 'dal',
  FRUITS: 'fruits',
  VEGETABLES: 'vegetables',
  BAKERY: 'bakery',
  PACKAGED_GROCERIES: 'groceries',
}

export function illustrationFor(d: Pick<Donation, 'title' | 'category'>): string | null {
  const word = d.category === 'PREPARED_MEALS' ? byWord.find(([re]) => re.test(d.title))?.[1] : undefined
  const name = word ?? byCategory[d.category]
  return name ? `/food/${name}.webp` : null
}

const BY_SA_4 = { licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0' }
const BY_SA_3 = { licence: 'CC BY-SA 3.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0/' }
const CC0 = { licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/deed.en' }
const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`

export const PHOTO_CREDITS = [
  { file: 'biryani', title: 'Vegetable Biryani', author: 'Miansari66', source: commons('Vegetable_Biryani.JPG'), ...CC0 },
  { file: 'dal', title: 'Dal Tadka, Delhi', author: 'AugustineKajur', source: commons('Dal_Tadka-Delhi.jpg'), ...BY_SA_4 },
  { file: 'rajma', title: 'Rajma masala', author: 'Monali.mishra', source: commons('Rajmamasala.jpg'), ...BY_SA_4 },
  { file: 'fruits', title: 'Apples and bananas', author: 'nlitement', source: commons('Apples_and_bananas.jpg'), ...BY_SA_3 },
  { file: 'groceries', title: 'Chitra Rajma', author: 'Sanjay Acharya', source: commons('Chitra_Rajma.jpg'), ...BY_SA_4 },
  { file: 'bakery', title: 'Loaves of Bread', author: 'Clark Young', source: commons('Loaves_of_Bread_(Unsplash).jpg'), ...CC0 },
  { file: 'vegetables', title: 'Fresh Veggies', author: 'Peter Wendt', source: commons('Fresh_Veggies_(Unsplash).jpg'), ...CC0 },
]
