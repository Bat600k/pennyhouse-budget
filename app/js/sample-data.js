// The sample household shown on a first visit: the Marlow family (two earners, two children), with twelve months of
// paychecks, bills and everyday spending ending today. Generated from a fixed seed, so every visit sees the same story.
// Loaded only when there is no saved data (or on "Reset to sample data"), so it is not part of the first load.

import { cents, currentMonth, daysInMonth, isoDate, monthRange, pad2, parseDate, today } from './format.js';

const CATEGORIES = [
  // id, name, kind, group, colour, icon, planned per month
  ['salary', 'Salary', 'income', 'Income', '#2f7d5b', 'briefcase', 0],
  ['side', 'Freelance', 'income', 'Income', '#4c9a76', 'spark', 0],
  ['other-in', 'Other income', 'income', 'Income', '#7cb89a', 'coins', 0],
  ['housing', 'Mortgage', 'expense', 'Needs', '#0f3d3e', 'house', 1850],
  ['utilities', 'Utilities & internet', 'expense', 'Needs', '#3a7ca5', 'bolt', 340],
  ['groceries', 'Groceries', 'expense', 'Needs', '#5a9e6f', 'cart', 950],
  ['transport', 'Car & transport', 'expense', 'Needs', '#d08c3c', 'car', 430],
  ['insurance', 'Insurance', 'expense', 'Needs', '#6d6aa8', 'shield', 410],
  ['childcare', 'Childcare & school', 'expense', 'Needs', '#c75f7a', 'child', 640],
  ['health', 'Health', 'expense', 'Needs', '#d1605a', 'heart', 120],
  ['debt', 'Debt payments', 'expense', 'Needs', '#8a6f5c', 'card', 650],
  ['dining', 'Eating out', 'expense', 'Wants', '#e0954f', 'fork', 280],
  ['subscriptions', 'Subscriptions', 'expense', 'Wants', '#7a8fb3', 'play', 55],
  ['shopping', 'Clothes & home', 'expense', 'Wants', '#b5838d', 'bag', 300],
  ['kids', 'Kids’ activities', 'expense', 'Wants', '#e6b34a', 'ball', 170],
  ['fun', 'Fun & outings', 'expense', 'Wants', '#9c7bc0', 'smile', 120],
  ['gifts', 'Gifts & giving', 'expense', 'Wants', '#cf7c5e', 'gift', 100],
  ['travel', 'Travel', 'expense', 'Wants', '#4aa3a2', 'plane', 150],
  ['savings', 'Savings transfers', 'expense', 'Savings', '#175a5b', 'piggy', 850],
];

// Needs whose spending varies day to day (counted in "safe to spend" and budget health).
const FLEXIBLE_NEEDS = ['groceries', 'transport', 'health'];

const BILLS = [
  // name, category, amount, due day, autopay
  ['Keystone Home Loans', 'housing', 1850, 1, true],
  ['Little Acorns Daycare', 'childcare', 640, 1, true],
  ['Harbor Health Plan', 'insurance', 312, 3, true],
  ['Car loan · Cedar Credit Union', 'debt', 289, 5, true],
  ['Cellwave family plan', 'utilities', 84, 8, true],
  ['StreamBox', 'subscriptions', 15.99, 9, true],
  ['Brightline Fiber', 'utilities', 65, 12, true],
  ['Student loan · Lantern Lending', 'debt', 210, 14, true],
  ['Hearthguard home insurance', 'insurance', 98, 15, false],
  ['Northgrid Electric', 'utilities', 128, 18, false],
  ['City water & sewer', 'utilities', 52, 20, false],
  ['Roadwise car insurance', 'transport', 126, 22, true],
  ['Tidewater Card', 'debt', 150, 27, false],
];

// Dana is paid every other Friday, counted from this one.
const PAY_ANCHOR = new Date(2026, 0, 2);

const SUBSCRIPTIONS =[['Tunebox Family', 16.99, 11], ['Cloudshelf storage', 2.99, 16], ['Morning Ledger news', 8, 21], ['Little Learners app', 6.99, 24]];

const SHOPS = {
  groceries: ['Greenbasket Market', 'FreshWay Grocers', 'Corner Co-op', 'Saturday Farmers Market', 'Bulk & Barrel'],
  transport: ['Rapid Fuel', 'Rapid Fuel', 'Metro transit card', 'Northside Parking', 'Quick Lube'],
  dining: ['Luigi’s Trattoria', 'Pho Corner', 'Bean & Bloom Café', 'Taco Lantern', 'Golden Wok', 'Slice Society'],
  shopping: ['Threadline Kids', 'Homestead Goods', 'Maple Hardware', 'Bookery', 'Outfit Depot'],
  fun: ['Starlight Cinema', 'Lucky Lanes Bowling', 'City Aquarium', 'Riverside Zoo', 'Game night supplies'],
  health: ['Willow Pharmacy', 'Dr. Okafor copay', 'Brightsmile Dental', 'Willow Pharmacy'],
  kids: ['Splash Swim School', 'Junior Kickers soccer', 'Piano with Ms. Reyes', 'School book fair'],
  gifts: ['Birthday gift', 'Community food bank', 'Teacher thank-you', 'Wedding gift'],
};

/** Small seeded random generator (mulberry32) so the sample is the same on every visit. */
function seededRandom(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildSampleHousehold() {
  const todayIso = today();
  const months = monthRange(currentMonth(), 12);
  const transactions = [];
  const bills = BILLS.map(([name, categoryId, amount, dueDay, autopay], i) => ({ id: `bill_${i + 1}`, name, categoryId, amount, dueDay, autopay, paid: {} }));
  let n = 0;
  const add = (date, amount, type, categoryId, payee, extra = {}) => {
    if (date > todayIso) return null;
    const tx = { id: `tx_s${++n}`, date, amount: cents(amount), type, categoryId, payee, note: '', ...extra };
    transactions.push(tx);
    return tx;
  };

  months.forEach((month, mi) => {
    const rand = seededRandom(9001 + mi * 7919);
    const pick = (list) => list[Math.floor(rand() * list.length)];
    const between = (lo, hi) => lo + rand() * (hi - lo);
    const last = daysInMonth(month);
    const day = (d) => `${month}-${pad2(Math.min(d, last))}`;
    const monthNo = Number(month.slice(5));

    // Income: Sam's salary on the 25th, Dana's paychecks every other Friday, freelance some months.
    add(day(25), 3450, 'income', 'salary', 'Northlight Studio payroll', { note: 'Sam · monthly salary' });
    for (let d = 1; d <= last; d++) {
      const sinceAnchor = Math.round((parseDate(day(d)) - PAY_ANCHOR) / 86400000);
      if (sinceAnchor % 14 === 0) add(day(d), 2180, 'income', 'salary', 'Riverside General payroll', { note: 'Dana · biweekly pay' });
    }
    if (rand() < 0.55) add(day(Math.floor(between(6, 26))), cents(between(280, 760)), 'income', 'side', pick(['Brand refresh for Oak & Ivy', 'Poster series, Lakeside Library', 'Logo for Bloom Bakery']), { note: 'Sam · freelance design' });
    if (monthNo === 3) add(day(18), 1240, 'income', 'other-in', 'Tax refund', { note: 'Federal refund' });

    // Bills (each linked so the Bills page knows it is paid).
    for (const bill of bills) {
      let amount = bill.amount;
      if (bill.name.startsWith('Northgrid')) amount = [168, 156, 132, 104, 92, 118, 146, 151, 112, 96, 121, 149][monthNo - 1];
      if (bill.name.startsWith('City water')) amount = cents(between(44, 61));
      const tx = add(day(bill.dueDay), amount, 'expense', bill.categoryId, bill.name, { note: bill.autopay ? 'Autopay' : 'Bill payment', billId: bill.id });
      if (tx) bill.paid[month] = tx.id;
    }
    for (const [name, amount, d] of SUBSCRIPTIONS) add(day(d), amount, 'expense', 'subscriptions', name);

    // Savings transfers into the goals on the 2nd.
    add(day(2), 400, 'expense', 'savings', 'Transfer to Rainy-day fund', { note: 'Goal contribution', goalId: 'goal_emergency' });
    add(day(2), 250, 'expense', 'savings', 'Transfer to Coast trip 2027', { note: 'Goal contribution', goalId: 'goal_trip' });
    add(day(2), 200, 'expense', 'savings', 'Transfer to Maya’s college fund', { note: 'Goal contribution', goalId: 'goal_college' });

    // Everyday spending.
    const spread = (count, categoryId, lo, hi) => {
      for (let i = 0; i < count; i++) add(day(1 + Math.floor(rand() * last)), between(lo, hi), 'expense', categoryId, pick(SHOPS[categoryId]));
    };
    spread(9, 'groceries', 48, 158);
    spread(5, 'transport', 22, 64);
    spread(monthNo === 12 ? 8 : 5, 'dining', 16, 74);
    spread(2 + Math.floor(rand() * 3), 'shopping', 24, 120);
    spread(2, 'fun', 18, 64);
    spread(rand() < 0.6 ? 2 : 1, 'health', 12, 85);
    add(day(4), 85, 'expense', 'kids', 'Splash Swim School');
    add(day(10), 60, 'expense', 'kids', 'Junior Kickers soccer');
    if (monthNo === 12) { spread(6, 'gifts', 25, 140); } else if (rand() < 0.6) spread(1, 'gifts', 20, 70);
    if (monthNo === 7) add(day(14), 1680, 'expense', 'travel', 'Seabreeze Cottages', { note: 'Summer week by the lake' });
    if (monthNo === 4) add(day(9), 312, 'expense', 'travel', 'Pinecrest campground');
    add(day(28), cents(between(34, 48)), 'expense', 'health', 'Willow Pharmacy');
  });

  transactions.sort((a, b) => a.date.localeCompare(b.date));

  const startMonth = months[0];
  return {
    version: 1,
    createdAt: todayIso,
    household: { name: 'The Marlow household', members: ['Dana', 'Sam', 'Maya', 'Leo'], currency: 'USD' },
    settings: { theme: 'light', safetyBuffer: 150 },
    categories: CATEGORIES.map(([id, name, kind, group, color, iconName, planned]) => ({ id, name, kind, group, color, icon: iconName, planned, flexible: FLEXIBLE_NEEDS.includes(id) })),
    budgets: {},
    transactions,
    bills,
    incomeSources: [
      { id: 'inc_dana', name: 'Riverside General Hospital', member: 'Dana', amount: 2180, frequency: 'biweekly', categoryId: 'salary', note: 'Registered nurse, net pay' },
      { id: 'inc_sam', name: 'Northlight Studio', member: 'Sam', amount: 3450, frequency: 'monthly', categoryId: 'salary', note: 'Senior designer, net pay' },
      { id: 'inc_free', name: 'Freelance design', member: 'Sam', amount: 450, frequency: 'monthly', categoryId: 'side', note: 'Varies: averaged over the year' },
    ],
    goals: [
      { id: 'goal_emergency', name: 'Rainy-day fund', target: 24000, startBalance: 13900, targetDate: shiftYear(todayIso, 2), monthly: 400, color: '#175a5b', icon: 'shield', note: 'Six months of essential costs' },
      { id: 'goal_trip', name: 'Coast trip 2027', target: 4800, startBalance: 350, targetDate: `${Number(todayIso.slice(0, 4)) + 1}-07-01`, monthly: 250, color: '#3a9fa0', icon: 'plane', note: 'Two weeks on the coast with the grandparents' },
      { id: 'goal_college', name: 'Maya’s college fund', target: 30000, startBalance: 6200, targetDate: '2035-08-31', monthly: 200, color: '#c9773a', icon: 'spark', note: 'Starts university in fall 2035' },
      { id: 'goal_car', name: 'Next family car', target: 6000, startBalance: 1450, targetDate: shiftYear(todayIso, 1), monthly: 0, color: '#6d6aa8', icon: 'car', note: 'Down payment to replace the 2014 hatchback' },
    ],
    debts: [
      { id: 'debt_card', name: 'Tidewater Card', balance: 2460, apr: 22.9, minPayment: 75, note: 'Holiday and car repair balance' },
      { id: 'debt_car', name: 'Car loan · Cedar Credit Union', balance: 11840, apr: 5.9, minPayment: 289, note: '2021 minivan' },
      { id: 'debt_student', name: 'Student loan · Lantern Lending', balance: 18300, apr: 4.5, minPayment: 210, note: 'Dana’s nursing degree' },
    ],
    sampleStart: startMonth,
  };
}

function shiftYear(iso, years) {
  const d = parseDate(iso);
  d.setFullYear(d.getFullYear() + years);
  d.setDate(1);
  return isoDate(d);
}
