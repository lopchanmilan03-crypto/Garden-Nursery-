export type Role = "owner" | "waiter" | "kitchen" | "cashier";

export type MenuCategory =
  | "mains"
  | "sides"
  | "drinks"
  | "coffee"
  | "coffee-alt"
  | "milkshake"
  | "iced-tea"
  | "sweets";

export type RecipeLine = {
  skuId: string;
  qty: number;
};

export type MenuItem = {
  id: string;
  name: string;
  description: string;
  price: number;
  /** Approx unit cost NPR — for profit-by-product reports */
  cost?: number;
  category: MenuCategory;
  popular?: boolean;
  stockSkuId?: string;
  recipe?: RecipeLine[];
  /** Public menu / marketing image (Unsplash/Pexels or custom URL) */
  image?: string;
};

/** App login role (maps floor → "staff"). */
export type AuthRole = "owner" | "staff" | "kitchen" | "cashier";

/** Staff-facing areas Owner can grant per person. */
export type AreaPermission = "employee" | "kitchen" | "cashier";

export const ALL_AREA_PERMISSIONS: AreaPermission[] = [
  "employee",
  "kitchen",
  "cashier",
];

export const AREA_PERMISSION_LABELS: Record<AreaPermission, string> = {
  employee: "Staff / Orders",
  kitchen: "Kitchen",
  cashier: "Cashier",
};

/** Login person — Owner manages name, primary role, permissions, passcode. */
export type LoginPerson = {
  id: string;
  name: string;
  /** Primary role — groups under home Owner/Staff/Kitchen/Cashier cards. */
  primaryRole: AuthRole;
  /** Areas this person may open. Owner always has all (enforced in helpers). */
  permissions: AreaPermission[];
  /** Empty = cannot log in until a passcode is set (Owner bootstraps on first tap). */
  passcode: string;
  /** Soft-remove from home / login without deleting history links. */
  active: boolean;
};

export type AuthSession = {
  role: AuthRole;
  staffId: string;
  displayName: string;
  /** Effective permissions for AuthGate / proxy (Owner = all areas). */
  permissions: AreaPermission[];
};

/** Demo role profiles — entry by role tap, not passwords. */
export type RoleProfile = {
  role: AuthRole;
  staffId: string;
  displayName: string;
  hint: string;
};

export type AttendanceStatus = "on-time" | "late" | "absent" | "working";

export type AttendanceRecord = {
  id: string;
  staffId: string;
  date: string;
  clockIn?: string;
  clockOut?: string;
  scheduledStart: string;
  status: AttendanceStatus;
};

export type Testimonial = {
  id: string;
  quote: string;
  name: string;
  detail: string;
};

export type GalleryImage = {
  id: string;
  src: string;
  alt: string;
  caption?: string;
};

export type OrderStatus =
  | "new"
  | "preparing"
  | "ready"
  | "served"
  | "paid"
  | "cancelled";

export type PayMethod = "cash" | "esewa" | "khalti";

/** Display labels: Cash · eSewa · Khalti */
export function payMethodLabel(method?: PayMethod | string): string {
  if (!method) return "";
  if (method === "cash") return "Cash";
  if (method === "esewa") return "eSewa";
  if (method === "khalti") return "Khalti";
  // Legacy persisted values (pre eSewa/Khalti)
  if (method === "upi") return "eSewa";
  if (method === "card") return "Khalti";
  return method.charAt(0).toUpperCase() + method.slice(1);
}

/** Map legacy UPI/Card → eSewa/Khalti for persistence. */
export function normalizePayMethod(method?: string | null): PayMethod | undefined {
  if (!method) return undefined;
  if (method === "cash" || method === "esewa" || method === "khalti") {
    return method;
  }
  if (method === "upi") return "esewa";
  if (method === "card") return "khalti";
  return "cash";
}

export type KitchenTicketLine = {
  menuItemId: string;
  name: string;
  qty: number;
  note?: string;
  voided?: boolean;
  voidReason?: string;
};

export type KitchenTicket = {
  id: string;
  /** Linked DemoOrder id — preferred sync key */
  orderId?: string;
  table: string | null;
  type: "dine-in" | "takeaway";
  guest: string;
  waiter: string;
  lines: KitchenTicketLine[];
  status: "queued" | "preparing" | "ready" | "bumped";
  placedAt: string;
  total: number;
  notes?: string;
  /** Staff verified the ticket after send — kitchen shows Confirmed badge */
  staffConfirmed?: boolean;
  staffConfirmedAt?: string;
};

export type BillSplit = {
  id: string;
  label: string;
  amount: number;
  seats?: number;
  paid?: boolean;
  payMethod?: PayMethod;
};

export type DemoOrder = {
  id: string;
  table: string | null;
  guest: string;
  items: string[];
  lines?: KitchenTicketLine[];
  total: number;
  status: OrderStatus;
  placedAt: string;
  type: "dine-in" | "takeaway";
  payMethod?: PayMethod;
  tip?: number;
  discountPct?: number;
  voidReason?: string;
  splits?: BillSplit[];
  source?: "waiter" | "guest";
  stockDeducted?: boolean;
  /** Staff verified lines after kitchen send */
  staffConfirmed?: boolean;
  staffConfirmedAt?: string;
};

export type TableSeat = {
  id: string;
  label: string;
  seats: number;
  status: "open" | "seated" | "ordered" | "clearing";
  orderId?: string;
};

export type StockItem = {
  id: string;
  name: string;
  unit: string;
  qty: number;
  lowAt: number;
  category: string;
};

export type ExpenseCategory = {
  id: string;
  name: string;
  nameNp?: string;
};

export type Expense = {
  id: string;
  categoryId: string;
  label: string;
  amount: number;
  vendorId?: string;
  date: string;
  paid: boolean;
};

export type Vendor = {
  id: string;
  name: string;
  phone: string;
  dues: number;
  category: string;
};

export type StaffMember = {
  id: string;
  name: string;
  role: Role | "helper";
  shift: string;
  salary: number;
  presentToday: boolean;
  phone: string;
};

export type DayClose = {
  date: string;
  cash: number;
  esewa: number;
  khalti: number;
  expenses: number;
  closed: boolean;
  closedAt?: string;
  /** Set when closed by auto end-of-day. */
  autoClosed?: boolean;
};

/** Persisted closed-day snapshot for Owner history. */
export type DayRecord = {
  date: string;
  closedAt: string;
  sales: number;
  expenses: number;
  profit: number;
  cash: number;
  esewa: number;
  khalti: number;
  openBills: number;
  auto?: boolean;
};

export type MonthlyPoint = {
  month: string;
  sales: number;
  kharcha: number;
  profit: number;
};

export const restaurant = {
  name: "Garden Restaurant",
  tagline: "Peace among the plants",
  subtitle:
    "A quiet Kathmandu garden cafe — coffee, a limited mindful menu, and space to work slowly.",
  location: "Kathmandu",
  address: "Kathmandu, Nepal",
  hours: "8:00 – 20:00 · Asia/Kathmandu",
  hoursWeekday: "Mon–Fri · 8:00 AM – 8:00 PM",
  hoursWeekend: "Sat–Sun · 8:00 AM – 8:00 PM",
  phone: "+977-1-4001234",
  email: "hello@gardenrestaurant.np",
  currency: "NPR" as const,
  heroHeadline: "Coffee. Plants. Quiet work.",
  heroSupport:
    "Dine among the greenery in Lazimpat — filter coffee, a short seasonal menu, and a patio made for calm mornings.",
  storyTitle: "A garden cafe, not a rush hour",
  storyLead:
    "Garden Restaurant is a dine-in cafe tucked among plants — for coffee, light plates, and unhurried work.",
  storyBody:
    "We keep the menu small on purpose. Herbs from the patio planters, Nepali beans in the pour-over, and enough quiet that you can finish a chapter or a call.",
  storyLong: [
    "Milan opened Garden Restaurant after years of serving friends on a Kathmandu terrace. The idea was never a busy floor — it was a garden cafe: leafy, slow, and open for coffee and a few honest plates.",
    "Guests come for filter coffee, chiya, and a short menu of garden salads, dal bhat, and momos. Laptops are welcome. Waiting lists are not. The patio is for conversation and calm work among the plants.",
    "Staff tools stay simple — table menus, a quiet kitchen pass, and gentle billing — so the room can stay peaceful while your coffee arrives warm.",
  ],
};

/** Public-site imagery — Unsplash garden/cafe/coffee (placeholders, not third-party brands). */
export const marketingGallery: GalleryImage[] = [
  {
    id: "g1",
    src: "https://images.unsplash.com/photo-1466978913421-dad2ebd01d17?auto=format&fit=crop&w=1200&q=80",
    alt: "Outdoor cafe patio with greenery",
    caption: "Patio among plants",
  },
  {
    id: "g2",
    src: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=80",
    alt: "Pour-over coffee preparation",
    caption: "Garden filter coffee",
  },
  {
    id: "g3",
    src: "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=1200&q=80",
    alt: "Lush potted plants and leaves",
    caption: "Peace among plants",
  },
  {
    id: "g4",
    src: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1200&q=80",
    alt: "Quiet cafe corner with warm light",
    caption: "Slow work corner",
  },
  {
    id: "g5",
    src: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1200&q=80",
    alt: "Fresh green salad plate",
    caption: "Limited mindful menu",
  },
  {
    id: "g6",
    src: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1200&q=80",
    alt: "Laptop and coffee on a cafe table",
    caption: "Stay as long as you need",
  },
];

export const marketingHeroImage =
  "https://images.unsplash.com/photo-1416879595882-3373a0480b5b?auto=format&fit=crop&w=1800&q=80";

export const marketingAboutImage =
  "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1400&q=80";

export const testimonials: Testimonial[] = [
  {
    id: "t1",
    quote:
      "I finish half my week’s writing here — filter coffee, soft light, and nobody hurrying the table.",
    name: "Niraj T.",
    detail: "Regular since 2022",
  },
  {
    id: "t2",
    quote:
      "A short menu done carefully. The patio plants make Lazimpat feel far quieter than it is.",
    name: "Sama K.",
    detail: "Weekend mornings",
  },
  {
    id: "t3",
    quote:
      "Came for chiya, stayed for calm work. Real plants, soft corners, staff who leave you in peace.",
    name: "Elliot M.",
    detail: "Visitor from Pokhara",
  },
];

export const roles: { id: Role; label: string; hint: string }[] = [
  { id: "owner", label: "Owner / Admin", hint: "Sales, kharcha, quiet reports" },
  { id: "waiter", label: "Floor", hint: "Table orders to the kitchen" },
  { id: "kitchen", label: "Kitchen", hint: "Calm pass for dine-in plates" },
  { id: "cashier", label: "Cashier", hint: "Gentle billing & day close" },
];

export const menuCategories: { id: MenuCategory; label: string }[] = [
  { id: "mains", label: "Plates" },
  { id: "sides", label: "Garden" },
  { id: "coffee", label: "Coffee" },
  { id: "coffee-alt", label: "Alternatives" },
  { id: "milkshake", label: "Milkshake" },
  { id: "iced-tea", label: "Iced Tea" },
  { id: "drinks", label: "Filter & chiya" },
  { id: "sweets", label: "Something sweet" },
];

/** Owner Food tab labels — matches the category chips Milan pointed at. */
export const ownerMenuCategories: { id: MenuCategory; label: string }[] = [
  { id: "mains", label: "Mains" },
  { id: "sides", label: "Sides" },
  { id: "coffee", label: "Coffee" },
  { id: "coffee-alt", label: "Alternatives" },
  { id: "milkshake", label: "Milkshake" },
  { id: "iced-tea", label: "Iced Tea" },
  { id: "drinks", label: "Filter & chiya" },
  { id: "sweets", label: "Sweets" },
];

/**
 * Cafe menu — plates + full coffee / alternatives / milkshake / iced tea board.
 * Drink costs ≈ recipe COGS from shared ingredient packs (Kathmandu cafe packs).
 */
export const seedMenuItems: MenuItem[] = [
  {
    id: "filter-coffee",
    name: "Garden Filter Coffee",
    description: "Single-origin Nepali beans, pour-over, lightly floral.",
    price: 220,
    cost: 55,
    category: "drinks",
    popular: true,
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "chiya",
    name: "Masala Chiya",
    description: "Cardamom, ginger, black tea — clay cup, unhurried.",
    price: 35,
    cost: 12,
    category: "drinks",
    popular: true,
    stockSkuId: "sku-tea",
    image:
      "https://images.unsplash.com/photo-1571934811356-5cc061b6821f?auto=format&fit=crop&w=900&q=80",
  },
  // ——— I. Coffee Menu ———
  {
    id: "espresso",
    name: "Espresso",
    description: "Single ristretto-style shot · ~18 g beans.",
    price: 140,
    cost: 33,
    category: "coffee",
    popular: true,
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1510590337019-5ef8d3d32116?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "doppio",
    name: "Doppio",
    description: "Double espresso · two shots.",
    price: 210,
    cost: 66,
    category: "coffee",
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1510590337019-5ef8d3d32116?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "americano-single",
    name: "Americano Single Shot",
    description: "One espresso stretched with hot water.",
    price: 250,
    cost: 33,
    category: "coffee",
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1551030173-122aabc03332?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "americano-double",
    name: "Americano Double Shot",
    description: "Doppio + hot water.",
    price: 250,
    cost: 66,
    category: "coffee",
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1551030173-122aabc03332?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "cafe-latte",
    name: "Cafe Latte",
    description: "Espresso with steamed milk · cafe classic.",
    price: 230,
    cost: 53,
    category: "coffee",
    popular: true,
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1561882468-9110e03e0f78?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "cappuccino",
    name: "Cappuccino",
    description: "Espresso, steamed milk, thick foam.",
    price: 215,
    cost: 48,
    category: "coffee",
    popular: true,
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1572442388796-11668a67e53d?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "cafe-mocha",
    name: "Cafe Mocha",
    description: "Espresso, chocolate syrup, steamed milk.",
    price: 350,
    cost: 68,
    category: "coffee",
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1578314675249-a69d8c8f96b0?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "mochaccino",
    name: "Mochaccino",
    description: "Cappuccino build with chocolate syrup.",
    price: 260,
    cost: 63,
    category: "coffee",
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1578314675249-a69d8c8f96b0?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "ice-mocha",
    name: "Ice Mocha",
    description: "Espresso, chocolate, cold milk, ice.",
    price: 350,
    cost: 73,
    category: "coffee",
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "ice-latte",
    name: "Ice Latte",
    description: "Espresso over cold milk and ice.",
    price: 300,
    cost: 58,
    category: "coffee",
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "iced-americano",
    name: "Iced Americano",
    description: "Espresso, cold water, ice.",
    price: 275,
    cost: 36,
    category: "coffee",
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1517701604599-bb29b565090c?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "ice-cappuccino",
    name: "Ice Cappuccino",
    description: "Espresso, cold milk foam, ice.",
    price: 300,
    cost: 53,
    category: "coffee",
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "iced-caramel-mocha",
    name: "Iced Caramel Mocha",
    description: "Espresso, chocolate, caramel, milk, ice.",
    price: 395,
    cost: 90,
    category: "coffee",
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "caramel-frappe",
    name: "Caramel Frappe",
    description: "Blended espresso, milk, caramel, ice cream.",
    price: 390,
    cost: 115,
    category: "coffee",
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "mocha-frappe",
    name: "Mocha Frappe",
    description: "Blended espresso, chocolate, milk, ice cream.",
    price: 460,
    cost: 113,
    category: "coffee",
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "orea-frappe",
    name: "Orea Frappe",
    description:
      "Board spelling · Oreo cookie frappe — espresso, milk, crushed Oreo, ice cream.",
    price: 380,
    cost: 123,
    category: "coffee",
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "espresso-affogato",
    name: "Espresso Affogato",
    description: "Hot espresso poured over vanilla ice cream.",
    price: 245,
    cost: 78,
    category: "coffee",
    stockSkuId: "sku-coffee",
    image:
      "https://images.unsplash.com/photo-1594631252845-29fc4cc8cde9?auto=format&fit=crop&w=900&q=80",
  },
  // ——— II. Coffee Alternatives ———
  {
    id: "classic-mojito",
    name: "Classic Mojito",
    description: "Mint, lemon, sugar, soda — virgin cafe build.",
    price: 335,
    cost: 45,
    category: "coffee-alt",
    stockSkuId: "sku-mint",
    image:
      "https://images.unsplash.com/photo-1551538827-9c037cb4f32a?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "hot-chocolate",
    name: "Hot Chocolate",
    description: "Steamed milk with cocoa.",
    price: 280,
    cost: 40,
    category: "coffee-alt",
    stockSkuId: "sku-cocoa",
    image:
      "https://images.unsplash.com/photo-1542990253-0d0f5be5f0ed?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "lemonade",
    name: "Mint lemonade",
    description: "Fresh lemon, patio mint, sugar — board price.",
    price: 215,
    cost: 28,
    category: "coffee-alt",
    stockSkuId: "sku-lemon",
    image:
      "https://images.unsplash.com/photo-1621263764928-df1444c5e859?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "hot-lemon-honey",
    name: "Hot Lemon Honey",
    description: "Hot water, lemon, honey.",
    price: 200,
    cost: 25,
    category: "coffee-alt",
    stockSkuId: "sku-honey",
    image:
      "https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "strawberry-smoothie",
    name: "Strawberry Smoothie",
    description: "Strawberry puree, yogurt, milk, ice.",
    price: 420,
    cost: 95,
    category: "coffee-alt",
    stockSkuId: "sku-strawberry",
    image:
      "https://images.unsplash.com/photo-1553530666-ba11ea7b8861?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "mango-smoothie",
    name: "Mango Smoothie",
    description: "Mango puree, yogurt, milk, ice.",
    price: 420,
    cost: 85,
    category: "coffee-alt",
    stockSkuId: "sku-mango",
    image:
      "https://images.unsplash.com/photo-1623065422902-30a2d94befe1?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "blueberry-smoothie",
    name: "Blueberry Smoothie",
    description: "Blueberry puree, yogurt, milk, ice.",
    price: 485,
    cost: 120,
    category: "coffee-alt",
    stockSkuId: "sku-blueberry",
    image:
      "https://images.unsplash.com/photo-1553530666-ba11ea7b8861?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "green-tea",
    name: "Green Tea",
    description: "One green tea bag, hot water.",
    price: 170,
    cost: 14,
    category: "coffee-alt",
    stockSkuId: "sku-green-tea",
    image:
      "https://images.unsplash.com/photo-1564890369478-c89ca6d9cde9?auto=format&fit=crop&w=900&q=80",
  },
  // ——— III. Milkshake ———
  {
    id: "milkshake-chocolate",
    name: "Chocolate",
    description: "Milkshake · milk, vanilla ice cream, chocolate syrup.",
    price: 315,
    cost: 80,
    category: "milkshake",
    stockSkuId: "sku-ice-cream",
    image:
      "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "milkshake-vanilla",
    name: "Vanilla",
    description: "Milkshake · milk and vanilla ice cream, blended.",
    price: 315,
    cost: 65,
    category: "milkshake",
    stockSkuId: "sku-ice-cream",
    image:
      "https://images.unsplash.com/photo-1579954115545-a95591f28bfc?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "milkshake-strawberry",
    name: "Strawberry",
    description: "Milkshake · milk, ice cream, strawberry puree.",
    price: 315,
    cost: 90,
    category: "milkshake",
    stockSkuId: "sku-ice-cream",
    image:
      "https://images.unsplash.com/photo-1579954115545-a95591f28bfc?auto=format&fit=crop&w=900&q=80",
  },
  // ——— IV. Iced Tea ———
  {
    id: "iced-tea-peach",
    name: "Peach",
    description: "Iced tea · brewed tea, peach syrup, ice.",
    price: 300,
    cost: 28,
    category: "iced-tea",
    stockSkuId: "sku-tea",
    image:
      "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "iced-tea-apple",
    name: "Apple",
    description: "Iced tea · brewed tea, apple syrup, ice.",
    price: 300,
    cost: 28,
    category: "iced-tea",
    stockSkuId: "sku-tea",
    image:
      "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "iced-tea-lemon",
    name: "Lemon",
    description: "Iced tea · brewed tea, lemon, sugar, ice.",
    price: 300,
    cost: 22,
    category: "iced-tea",
    stockSkuId: "sku-tea",
    image:
      "https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "salad",
    name: "Terrace Green Salad",
    description: "Mixed leaves from the planters, cucumber, lime-honey dressing.",
    price: 280,
    cost: 90,
    category: "sides",
    popular: true,
    stockSkuId: "sku-greens",
    image:
      "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "dal-bhat",
    name: "Garden Dal Bhat",
    description: "Slow lentils, steamed rice, seasonal tarkari, pickle — one thoughtful plate.",
    price: 450,
    cost: 160,
    category: "mains",
    popular: true,
    stockSkuId: "sku-dal",
    image:
      "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "momos",
    name: "Steam Momos (6)",
    description: "Veg or chicken, sesame achar — a small share for the table.",
    price: 280,
    cost: 95,
    category: "mains",
    stockSkuId: "sku-momo",
    image:
      "https://images.unsplash.com/photo-1496116218417-1a781b1c416c?auto=format&fit=crop&w=900&q=80",
  },
  {
    id: "brownie",
    name: "Walnut Brownie",
    description: "Warm square with cocoa dust — for slow afternoons.",
    price: 240,
    cost: 70,
    category: "sweets",
    stockSkuId: "sku-cocoa",
    image:
      "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=900&q=80",
  },
];

/** Demo role entry — every role uses a passcode (Owner bootstraps if unset). */
export const roleProfiles: RoleProfile[] = [
  {
    role: "owner",
    staffId: "st-owner",
    displayName: "Milan Lopchan",
    hint: "Passcode · dash, bills, stock",
  },
  {
    role: "staff",
    staffId: "st-sita",
    displayName: "Sita Gurung",
    hint: "Passcode · floor orders",
  },
  {
    role: "kitchen",
    staffId: "st-chef",
    displayName: "Bikash Lama",
    hint: "Passcode · kitchen board",
  },
  {
    role: "cashier",
    staffId: "st-cash",
    displayName: "Maya Tamang",
    hint: "Passcode · settle tables",
  },
];

/** Default area for a primary role (Owner Manage Staff seeds). */
export function defaultPermissionsForRole(
  role: AuthRole,
): AreaPermission[] {
  if (role === "owner") return [...ALL_AREA_PERMISSIONS];
  if (role === "staff") return ["employee"];
  if (role === "kitchen") return ["kitchen"];
  return ["cashier"];
}

export const ROLE_HINTS: Record<AuthRole, string> = {
  owner: "Passcode · dash, bills, stock",
  staff: "Passcode · floor orders",
  kitchen: "Passcode · kitchen board",
  cashier: "Passcode · settle tables",
};

/** Seed login people — Owner passcode starts empty (no shipped secret). */
export const seedLoginPeople: LoginPerson[] = [
  {
    id: "st-owner",
    name: "Milan Lopchan",
    primaryRole: "owner",
    permissions: [...ALL_AREA_PERMISSIONS],
    passcode: "",
    active: true,
  },
  {
    id: "st-sita",
    name: "Sita Gurung",
    primaryRole: "staff",
    permissions: ["employee"],
    passcode: "",
    active: true,
  },
  {
    id: "st-chef",
    name: "Bikash Lama",
    primaryRole: "kitchen",
    permissions: ["kitchen"],
    passcode: "",
    active: true,
  },
  {
    id: "st-cash",
    name: "Maya Tamang",
    primaryRole: "cashier",
    permissions: ["cashier"],
    passcode: "",
    active: true,
  },
];

/** @deprecated Prefer per-person passcodes on LoginPerson. Kept for migrate. */
export type RolePasscodes = {
  staff: string;
  kitchen: string;
  cashier: string;
};

/** No shipped defaults — empty means that role cannot log in. */
export const EMPTY_ROLE_PASSCODES: RolePasscodes = {
  staff: "",
  kitchen: "",
  cashier: "",
};

/** Home route after successful role login. */
export const ROLE_HOME: Record<AuthRole, string> = {
  owner: "/admin",
  staff: "/employee",
  kitchen: "/kitchen",
  cashier: "/cashier",
};

export const AREA_HOME: Record<AreaPermission, string> = {
  employee: "/employee",
  kitchen: "/kitchen",
  cashier: "/cashier",
};

export const SESSION_COOKIE = "garden-ops-role";

export function isAuthRole(value: string): value is AuthRole {
  return (
    value === "owner" ||
    value === "staff" ||
    value === "kitchen" ||
    value === "cashier"
  );
}

export function isAreaPermission(value: string): value is AreaPermission {
  return (
    value === "employee" || value === "kitchen" || value === "cashier"
  );
}

/** Every home role uses a passcode (Owner included once set / after bootstrap). */
export function roleRequiresPasscode(role: AuthRole): boolean {
  return (
    role === "owner" ||
    role === "staff" ||
    role === "kitchen" ||
    role === "cashier"
  );
}

export function rolePasscodeIsSet(
  passcodes: RolePasscodes,
  role: Exclude<AuthRole, "owner">,
): boolean {
  return Boolean(passcodes[role]?.trim());
}

/**
 * Compare typed code to Owner-configured passcode.
 * Empty/unset expected code → always reject (Owner must set first).
 */
export function checkRolePasscode(
  role: AuthRole,
  code: string,
  passcodes: RolePasscodes = EMPTY_ROLE_PASSCODES,
): boolean {
  if (role === "owner") return true;
  const expected = passcodes[role]?.trim() ?? "";
  if (!expected) return false;
  return expected === code.trim();
}

/** Active people under a home role card (Owner always included when role=owner). */
export function peopleForPrimaryRole(
  people: LoginPerson[],
  role: AuthRole,
): LoginPerson[] {
  return people.filter(
    (p) => p.active && p.primaryRole === role && (role === "owner" || p.id !== "st-owner"),
  );
}

/** Home card subtitle — names from store, not hardcoded only. */
export function homeCardNames(
  people: LoginPerson[],
  role: AuthRole,
): string {
  const list = peopleForPrimaryRole(people, role);
  if (role === "owner") {
    const owner =
      people.find((p) => p.id === "st-owner" || p.primaryRole === "owner") ??
      seedLoginPeople[0];
    return owner?.name ?? "Milan Lopchan";
  }
  if (!list.length) return "No one assigned";
  return list.map((p) => p.name).join(" · ");
}

export function normalizePermissions(
  raw: AreaPermission[] | undefined,
  primaryRole: AuthRole,
): AreaPermission[] {
  if (primaryRole === "owner") return [...ALL_AREA_PERMISSIONS];
  const cleaned = (raw ?? [])
    .filter(isAreaPermission)
    .filter((v, i, arr) => arr.indexOf(v) === i);
  if (!cleaned.length) return defaultPermissionsForRole(primaryRole);
  return cleaned;
}

export function normalizeLoginPerson(
  raw: Partial<LoginPerson> & { id: string },
  fallback?: LoginPerson,
): LoginPerson {
  const primaryRole: AuthRole = isAuthRole(raw.primaryRole ?? "")
    ? (raw.primaryRole as AuthRole)
    : (fallback?.primaryRole ?? "staff");
  const isOwner =
    raw.id === "st-owner" || primaryRole === "owner" || fallback?.id === "st-owner";
  return {
    id: isOwner ? "st-owner" : raw.id,
    name:
      isOwner
        ? "Milan Lopchan"
        : (raw.name?.trim() || fallback?.name || "Staff"),
    primaryRole: isOwner ? "owner" : primaryRole,
    permissions: isOwner
      ? [...ALL_AREA_PERMISSIONS]
      : normalizePermissions(raw.permissions, primaryRole),
    // Owner may store a passcode (never ship a default — empty until set).
    passcode: (raw.passcode ?? fallback?.passcode ?? "").trim(),
    active: isOwner ? true : raw.active !== false,
  };
}

/** Merge saved people with seed; migrate legacy rolePasscodes onto seeds. */
export function mergeLoginPeople(
  saved: LoginPerson[] | undefined,
  legacyPasscodes?: Partial<RolePasscodes>,
  opts?: { resurrectMissingSeedRoles?: boolean },
): LoginPerson[] {
  const resurrectMissingSeedRoles = opts?.resurrectMissingSeedRoles === true;
  const seed = seedLoginPeople.map((p) => ({ ...p, permissions: [...p.permissions] }));
  if (!saved?.length) {
    return seed.map((p) => {
      if (p.primaryRole === "owner") return p;
      const fromRole =
        p.primaryRole === "staff"
          ? legacyPasscodes?.staff
          : p.primaryRole === "kitchen"
            ? legacyPasscodes?.kitchen
            : legacyPasscodes?.cashier;
      return {
        ...p,
        passcode: fromRole?.trim() ? fromRole.trim() : "",
      };
    });
  }

  const byId = new Map(saved.map((p) => [p.id, p]));
  const merged: LoginPerson[] = [];

  // Owner always first and unrestricted
  const ownerSaved = saved.find((p) => p.id === "st-owner" || p.primaryRole === "owner");
  merged.push(
    normalizeLoginPerson(
      { ...(ownerSaved ?? seed[0]), id: "st-owner", primaryRole: "owner" },
      seed[0],
    ),
  );

  for (const s of seed) {
    if (s.id === "st-owner") continue;
    const hit = byId.get(s.id);
    if (hit) {
      merged.push(normalizeLoginPerson(hit, s));
      byId.delete(s.id);
    } else if (
      resurrectMissingSeedRoles &&
      !saved.some((p) => p.primaryRole === s.primaryRole && p.id !== "st-owner")
    ) {
      // Legacy migrate only — do not revive roles Owner deleted on hydrate.
      const pass =
        s.primaryRole === "staff"
          ? legacyPasscodes?.staff
          : s.primaryRole === "kitchen"
            ? legacyPasscodes?.kitchen
            : legacyPasscodes?.cashier;
      merged.push({
        ...s,
        passcode: pass?.trim() ? pass.trim() : "",
      });
    }
  }

  for (const extra of byId.values()) {
    if (extra.id === "st-owner" || extra.primaryRole === "owner") continue;
    merged.push(normalizeLoginPerson(extra));
  }

  return merged;
}

export function personPasscodeIsSet(person: LoginPerson): boolean {
  return Boolean(person.passcode.trim());
}

export function isOwnerPerson(person: Pick<LoginPerson, "id" | "primaryRole">): boolean {
  return person.id === "st-owner" || person.primaryRole === "owner";
}

export function checkPersonPasscode(
  person: LoginPerson,
  code: string,
): boolean {
  const expected = person.passcode.trim();
  if (!expected) return false;
  return expected === code.trim();
}

export function sessionForPerson(person: LoginPerson): AuthSession {
  const isOwner = person.id === "st-owner" || person.primaryRole === "owner";
  return {
    role: isOwner ? "owner" : person.primaryRole,
    staffId: person.id,
    displayName: isOwner ? "Milan Lopchan" : person.name,
    permissions: isOwner
      ? [...ALL_AREA_PERMISSIONS]
      : normalizePermissions(person.permissions, person.primaryRole),
  };
}

/** First home for a session based on permissions / primary role. */
export function homeForSession(session: AuthSession): string {
  if (session.role === "owner") return ROLE_HOME.owner;
  const order: AreaPermission[] = [
    session.role === "staff"
      ? "employee"
      : session.role === "kitchen"
        ? "kitchen"
        : "cashier",
    ...ALL_AREA_PERMISSIONS,
  ];
  const seen = new Set<AreaPermission>();
  for (const area of order) {
    if (seen.has(area)) continue;
    seen.add(area);
    if (session.permissions.includes(area)) return AREA_HOME[area];
  }
  return ROLE_HOME[session.role];
}

/**
 * Cookie payload: `v2|role|staffId|employee,kitchen`
 * Legacy plain role strings still decode.
 */
export function encodeSessionCookie(session: AuthSession): string {
  const perms =
    session.role === "owner"
      ? "*"
      : session.permissions.join(",") || defaultPermissionsForRole(session.role).join(",");
  return `v2|${session.role}|${session.staffId}|${perms}`;
}

export function decodeSessionCookie(
  raw: string,
): AuthSession | null {
  const value = raw.trim();
  if (!value) return null;
  if (isAuthRole(value)) {
    // Legacy role-only cookie
    const profile = roleProfiles.find((d) => d.role === value);
    return {
      role: value,
      staffId: profile?.staffId ?? `legacy-${value}`,
      displayName: profile?.displayName ?? value,
      permissions: defaultPermissionsForRole(value),
    };
  }
  if (!value.startsWith("v2|")) return null;
  const parts = value.split("|");
  if (parts.length < 4) return null;
  const role = parts[1];
  const staffId = parts[2];
  const permRaw = parts.slice(3).join("|");
  if (!isAuthRole(role) || !staffId) return null;
  const permissions =
    role === "owner" || permRaw === "*"
      ? [...ALL_AREA_PERMISSIONS]
      : permRaw
          .split(",")
          .map((p) => p.trim())
          .filter(isAreaPermission);
  return {
    role,
    staffId,
    displayName:
      role === "owner" || staffId === "st-owner"
        ? "Milan Lopchan"
        : staffId,
    permissions:
      permissions.length > 0
        ? permissions
        : defaultPermissionsForRole(role),
  };
}

/** Area required for a protected path (admin = Owner only). */
export function areaForPath(
  pathname: string,
): "admin" | AreaPermission | null {
  if (pathname.startsWith("/admin") || pathname.startsWith("/dashboard")) {
    return "admin";
  }
  if (pathname.startsWith("/cashier") || pathname.startsWith("/demo")) {
    return "cashier";
  }
  if (
    pathname.startsWith("/employee") ||
    pathname.startsWith("/order") ||
    pathname.startsWith("/staff") ||
    pathname.startsWith("/menu") ||
    pathname.startsWith("/table")
  ) {
    return "employee";
  }
  if (pathname.startsWith("/kitchen")) {
    return "kitchen";
  }
  return null;
}

export function sessionCanAccessPath(
  session: AuthSession,
  pathname: string,
): boolean {
  if (session.role === "owner") return true;
  const area = areaForPath(pathname);
  if (!area) return true;
  if (area === "admin") return false;
  return session.permissions.includes(area);
}

export const OPS_TODAY = "2026-11-28";

/** @deprecated use seedMenuItems via OpsProvider */
export const menuItems = seedMenuItems;

export const seedTables: TableSeat[] = [
  { id: "t1", label: "T1 · Patio", seats: 2, status: "open" },
  { id: "t2", label: "T2 · Patio", seats: 4, status: "open" },
  { id: "t3", label: "T3 · Window", seats: 2, status: "open" },
  { id: "t4", label: "T4 · Window", seats: 4, status: "open" },
  { id: "t5", label: "T5 · Garden", seats: 4, status: "open" },
  { id: "t6", label: "T6 · Garden", seats: 4, status: "open" },
];

/** Seed floor seats — Owner may not delete these (custom tables only). */
export const SEED_TABLE_IDS = new Set(seedTables.map((t) => t.id));

export function tableShortLabel(label: string): string {
  return (label.split(" · ")[0] ?? label).trim();
}

/** Seat status or unpaid order linked by short label / id. */
export function tableIsBusy(
  table: TableSeat,
  orders: { table?: string | null; status: string }[],
): boolean {
  if (
    table.status === "seated" ||
    table.status === "ordered" ||
    Boolean(table.orderId)
  ) {
    return true;
  }
  const short = tableShortLabel(table.label);
  return orders.some((o) => {
    if (o.status === "paid" || o.status === "cancelled") return false;
    if (!o.table) return false;
    return o.table === short || o.table === table.id;
  });
}

export const demoTables = seedTables;

/** Fresh start — no open bills / sales history (bug-hunt baseline). */
export const seedOrders: DemoOrder[] = [];

export const demoOrders = seedOrders;

export const seedKitchenTickets: KitchenTicket[] = [];

/**
 * Demo stock levels — mix of OK / Low / Out so Owner can spot restocks.
 * Kitchen Start deducts via Cost recipes (pack → stockSkuId).
 */
export const seedStock: StockItem[] = [
  { id: "sku-dal", name: "Masoor dal", unit: "kg", qty: 8, lowAt: 4, category: "Dry" },
  { id: "sku-noodles", name: "Thukpa noodles", unit: "kg", qty: 0, lowAt: 5, category: "Dry" },
  { id: "sku-momo", name: "Momo wrappers", unit: "pack", qty: 3, lowAt: 6, category: "Frozen" },
  { id: "sku-flour", name: "Atta / flour", unit: "kg", qty: 12, lowAt: 5, category: "Dry" },
  { id: "sku-greens", name: "Garden greens", unit: "bunch", qty: 10, lowAt: 6, category: "Fresh" },
  { id: "sku-potato", name: "Potato", unit: "kg", qty: 0, lowAt: 8, category: "Fresh" },
  { id: "sku-tea", name: "Chiya / black tea", unit: "kg", qty: 0.4, lowAt: 1, category: "Beverage" },
  { id: "sku-coffee", name: "Nepali beans", unit: "kg", qty: 4, lowAt: 1.5, category: "Beverage" },
  { id: "sku-lemon", name: "Lemon", unit: "kg", qty: 1.2, lowAt: 2, category: "Fresh" },
  { id: "sku-yogurt", name: "Yogurt", unit: "L", qty: 6, lowAt: 4, category: "Dairy" },
  { id: "sku-milk", name: "Milk", unit: "L", qty: 2, lowAt: 4, category: "Dairy" },
  { id: "sku-rice", name: "Rice (sel)", unit: "kg", qty: 9, lowAt: 5, category: "Dry" },
  { id: "sku-cocoa", name: "Cocoa powder", unit: "kg", qty: 1.5, lowAt: 1, category: "Baking" },
  // Shared drink SKUs (kitchen deduct via Cost packs)
  { id: "sku-choc-syrup", name: "Chocolate syrup", unit: "bottle", qty: 3, lowAt: 2, category: "Beverage" },
  { id: "sku-caramel", name: "Caramel syrup", unit: "bottle", qty: 1, lowAt: 2, category: "Beverage" },
  { id: "sku-ice-cream", name: "Vanilla ice cream", unit: "L", qty: 5, lowAt: 3, category: "Dairy" },
  { id: "sku-oreo", name: "Oreo cookies", unit: "pack", qty: 4, lowAt: 3, category: "Dry" },
  { id: "sku-mint", name: "Fresh mint", unit: "bunch", qty: 0, lowAt: 4, category: "Fresh" },
  { id: "sku-honey", name: "Honey", unit: "kg", qty: 1.2, lowAt: 1, category: "Dry" },
  { id: "sku-sugar", name: "Sugar", unit: "kg", qty: 7, lowAt: 3, category: "Dry" },
  { id: "sku-soda", name: "Soda water", unit: "bottle", qty: 8, lowAt: 6, category: "Beverage" },
  { id: "sku-strawberry", name: "Strawberry puree", unit: "kg", qty: 2.5, lowAt: 2, category: "Fresh" },
  { id: "sku-mango", name: "Mango puree", unit: "kg", qty: 0.8, lowAt: 2, category: "Fresh" },
  { id: "sku-blueberry", name: "Blueberry puree", unit: "kg", qty: 1.5, lowAt: 1, category: "Fresh" },
  { id: "sku-green-tea", name: "Green tea bags", unit: "box", qty: 3, lowAt: 2, category: "Beverage" },
  { id: "sku-peach-syrup", name: "Peach syrup", unit: "bottle", qty: 2.5, lowAt: 2, category: "Beverage" },
  { id: "sku-apple-syrup", name: "Apple syrup", unit: "bottle", qty: 2.5, lowAt: 2, category: "Beverage" },
  { id: "sku-ice", name: "Ice", unit: "bag", qty: 6, lowAt: 4, category: "Beverage" },
];

export const seedExpenseCategories: ExpenseCategory[] = [
  { id: "exp-veg", name: "Vegetables", nameNp: "तरकारी" },
  { id: "exp-meat", name: "Meat & poultry", nameNp: "मासु" },
  { id: "exp-dairy", name: "Dairy", nameNp: "दुग्ध" },
  { id: "exp-gas", name: "Gas & utilities", nameNp: "ग्यास / बिल" },
  { id: "exp-rent", name: "Rent", nameNp: "भाडा" },
  { id: "exp-salary", name: "Salary", nameNp: "तलब" },
  { id: "exp-vendor", name: "Vendor bills", nameNp: "बिक्रेता" },
  { id: "exp-misc", name: "Misc / packaging", nameNp: "अन्य" },
];

/** Major expense category ids — admin-only create/edit focus. */
export const majorExpenseCategoryIds = [
  "exp-rent",
  "exp-gas",
  "exp-vendor",
  "exp-salary",
] as const;

export const seedVendors: Vendor[] = [
  {
    id: "ven-kalimati",
    name: "Kalimati Fresh Mart",
    phone: "9801112233",
    dues: 0,
    category: "Vegetables",
  },
  {
    id: "ven-dairy",
    name: "Himalayan Dairy Co-op",
    phone: "9841223344",
    dues: 0,
    category: "Dairy",
  },
  {
    id: "ven-gas",
    name: "Lazimpat Gas Service",
    phone: "01-4411222",
    dues: 0,
    category: "Utilities",
  },
  {
    id: "ven-meat",
    name: "Bhaktapur Meat House",
    phone: "9812334455",
    dues: 0,
    category: "Meat",
  },
];

/** No ops expenses until Owner / Staff add them (overhead rows sync at 0). */
export const seedExpenses: Expense[] = [];

export const seedAttendance: AttendanceRecord[] = [];

export const seedStaff: StaffMember[] = [
  {
    id: "st-owner",
    name: "Milan Lopchan",
    role: "owner",
    shift: "Flexible",
    salary: 0,
    presentToday: false,
    phone: "9800000001",
  },
  {
    id: "st-sita",
    name: "Sita Gurung",
    role: "waiter",
    shift: "Morning 7–15",
    salary: 28000,
    presentToday: false,
    phone: "9800000002",
  },
  {
    id: "st-ram",
    name: "Ram Shrestha",
    role: "waiter",
    shift: "Evening 15–22",
    salary: 28000,
    presentToday: false,
    phone: "9800000003",
  },
  {
    id: "st-chef",
    name: "Bikash Lama",
    role: "kitchen",
    shift: "Full day 9–21",
    salary: 45000,
    presentToday: false,
    phone: "9800000004",
  },
  {
    id: "st-cash",
    name: "Maya Tamang",
    role: "cashier",
    shift: "Morning 8–16",
    salary: 32000,
    presentToday: false,
    phone: "9800000005",
  },
  {
    id: "st-help",
    name: "Hari Magar",
    role: "helper",
    shift: "Full day",
    salary: 22000,
    presentToday: false,
    phone: "9800000006",
  },
];

export const seedMonthly: MonthlyPoint[] = [
  { month: "Jun", sales: 0, kharcha: 0, profit: 0 },
  { month: "Jul", sales: 0, kharcha: 0, profit: 0 },
  { month: "Aug", sales: 0, kharcha: 0, profit: 0 },
  { month: "Sep", sales: 0, kharcha: 0, profit: 0 },
  { month: "Oct", sales: 0, kharcha: 0, profit: 0 },
  { month: "Nov", sales: 0, kharcha: 0, profit: 0 },
];

/** Last 7 days demo series for owner dash charts (Asia/Kathmandu labels). */
export type DaySeriesPoint = {
  label: string;
  date: string;
  sales: number;
  expenses: number;
};

export const seedWeekSeries: DaySeriesPoint[] = [
  { label: "Sun", date: "2026-11-22", sales: 0, expenses: 0 },
  { label: "Mon", date: "2026-11-23", sales: 0, expenses: 0 },
  { label: "Tue", date: "2026-11-24", sales: 0, expenses: 0 },
  { label: "Wed", date: "2026-11-25", sales: 0, expenses: 0 },
  { label: "Thu", date: "2026-11-26", sales: 0, expenses: 0 },
  { label: "Fri", date: "2026-11-27", sales: 0, expenses: 0 },
  { label: "Sat", date: "2026-11-28", sales: 0, expenses: 0 },
];

export const paymentMethods = [
  { id: "cash" as const, label: "Cash", hint: "Counter cash" },
  { id: "esewa" as const, label: "eSewa", hint: "eSewa wallet · demo" },
  { id: "khalti" as const, label: "Khalti", hint: "Khalti wallet · demo" },
];

export const tipPresets = [0, 50, 100, 150];

export function getMenuItem(id: string): MenuItem | undefined {
  return seedMenuItems.find((item) => item.id === id);
}

export function dashboardStats() {
  const openTables = seedTables.filter((t) => t.status === "open").length;
  const activeOrders = seedOrders.filter(
    (o) => o.status !== "paid" && o.status !== "served",
  ).length;
  const revenueToday = seedOrders
    .filter((o) => o.status === "paid" || o.status === "served")
    .reduce((sum, o) => sum + o.total, 0);
  return {
    openTables,
    activeOrders,
    revenueToday,
    totalTables: seedTables.length,
  };
}

/** Saved cashier bill printer (Bluetooth / serial / system). */
export type PreferredBillPrinter = {
  id: string;
  name: string;
  kind: "bluetooth" | "serial" | "system";
};

/** Wallet QR shown on Cashier settle (eSewa / Khalti). */
export type PaymentQrEntry = {
  /** Public asset path or data URL uploaded by Owner. */
  imageUrl: string;
  /** Optional display name on the QR card. */
  label?: string;
  /** Optional phone / wallet id. */
  phone?: string;
};

export type PaymentQrSettings = {
  esewa?: PaymentQrEntry;
  khalti?: PaymentQrEntry;
};

export type OpsSettings = {
  vatEnabled: boolean;
  vatPercent: number;
  /**
   * Hour (0–23) in Asia/Kathmandu when the day auto-closes.
   * 0 = midnight (end of calendar day). Optional for older saved state.
   */
  dayClosingHour?: number;
  /** Last connected or chosen bill printer for Cashier Print. */
  preferredPrinter?: PreferredBillPrinter | null;
  /** Owner-managed payment QR images for eSewa / Khalti. */
  paymentQr?: PaymentQrSettings;
  /**
   * Passcodes for Staff / Kitchen / Cashier role entry.
   * Legacy role passcodes (migrated into LoginPerson). Prefer per-person codes.
   */
  rolePasscodes?: RolePasscodes;
  /** Owner inbox for Resend low-stock / daily sales emails. */
  alertEmail?: string;
  /**
   * Email when stock hits low/critical. Default on when alertEmail is set
   * (treat undefined as enabled).
   */
  emailLowStockAlerts?: boolean;
  /** Optional end-of-day sales summary email (default off). */
  emailDailySalesSummary?: boolean;
};

/** Pack → yield for recipe costing (e.g. milk NPR 100 → 10 cups). */
export type IngredientPack = {
  id: string;
  name: string;
  packCost: number;
  packLabel: string;
  yieldQty: number;
  yieldLabel: string;
  /** When set, deleting that menu item removes this pack. */
  ownedByMenuItemId?: string;
  /** Live stock SKU depleted when kitchen uses this pack via Cost recipes. */
  stockSkuId?: string;
};

export type DishIngredientUse = {
  packId: string;
  /** Yield units used per dish (e.g. 1 cup of milk). */
  unitsPerDish: number;
};

export type DishCostRecipe = {
  menuItemId: string;
  ingredients: DishIngredientUse[];
  note?: string;
};

export type OverheadLine = {
  id: string;
  label: string;
  monthlyAmount: number;
  kind: "rent" | "salary" | "gas" | "electricity" | "water" | "other";
  /** Salary lines: headcount × pay → monthlyAmount. */
  staffCount?: number;
  payPerStaff?: number;
};

/** One calendar month of sales target + closed actual (Asia/Kathmandu). */
export type SalesMonthRecord = {
  /** YYYY-MM */
  monthKey: string;
  /** Display label, e.g. "Nov 2026" */
  label: string;
  /** Owner target for that month (NPR). */
  target: number;
  /**
   * Accumulated closed-day sales for the month (NPR).
   * Live open-day sales are added in the UI / monthlyTargetProgress.
   */
  actual: number;
};

/** Owner Cost / Targets — monthly goal + volume for overhead share. */
export type CostTargetsConfig = {
  monthlySalesTarget: number;
  /** Assumed dishes/month to spread overhead into cost/unit. */
  monthlyUnitVolume: number;
  monthLabel: string;
  /** MTD sales before today's live tickets (closed days in current month). */
  mtdSalesSeed: number;
  /** Editable shop label (shown on rent / cost header). */
  shopName: string;
  /**
   * Durable 12-month (year) history of target + actual.
   * Optional on older saved state — migrate via normalizeCostTargets.
   */
  salesMonthHistory?: SalesMonthRecord[];
};

export type OpsState = {
  menuItems: MenuItem[];
  tables: TableSeat[];
  orders: DemoOrder[];
  kitchenTickets: KitchenTicket[];
  stock: StockItem[];
  expenseCategories: ExpenseCategory[];
  expenses: Expense[];
  vendors: Vendor[];
  staff: StaffMember[];
  /** Owner-managed login people + permissions (Manage Staff). */
  loginPeople: LoginPerson[];
  attendance: AttendanceRecord[];
  dayClose: DayClose;
  dayHistory: DayRecord[];
  monthly: MonthlyPoint[];
  ingredientPacks: IngredientPack[];
  dishCostRecipes: DishCostRecipe[];
  monthlyOverheads: OverheadLine[];
  costTargets: CostTargetsConfig;
  role: Role;
  waiterName: string;
  settings: OpsSettings;
  session: AuthSession | null;
};

/** Attach simple recipe lines from stockSkuId when missing; backfill marketing images. */
export function withSeedRecipes(items: MenuItem[]): MenuItem[] {
  return items.map((item) => {
    const seed = seedMenuItems.find((s) => s.id === item.id);
    const withImage: MenuItem = {
      ...item,
      image: item.image || seed?.image,
    };
    if (withImage.recipe?.length) return withImage;
    if (!withImage.stockSkuId) return { ...withImage, recipe: [] };
    const base: RecipeLine[] = [{ skuId: withImage.stockSkuId, qty: 0.25 }];
    // Light secondary ingredients for a more realistic demo
    if (withImage.category === "mains" && withImage.stockSkuId !== "sku-greens") {
      base.push({ skuId: "sku-greens", qty: 0.05 });
    }
    if (withImage.id === "dal-bhat") {
      return {
        ...withImage,
        recipe: [
          { skuId: "sku-dal", qty: 0.15 },
          { skuId: "sku-rice", qty: 0.2 },
          { skuId: "sku-greens", qty: 0.08 },
        ],
      };
    }
    if (withImage.id === "momos") {
      return {
        ...withImage,
        recipe: [
          { skuId: "sku-momo", qty: 1 },
          { skuId: "sku-greens", qty: 0.05 },
        ],
      };
    }
    return { ...withImage, recipe: base };
  });
}

/** Seeded eSewa QR (Milan Lopchan · 9860851016) — Owner can replace. */
export const SEED_ESEWA_QR: PaymentQrEntry = {
  imageUrl: "/payments/esewa-qr.jpg",
  label: "Milan Lopchan",
  phone: "9860851016",
};

const defaultSettings: OpsSettings = {
  vatEnabled: false,
  vatPercent: 13,
  dayClosingHour: 0,
  paymentQr: {
    esewa: { ...SEED_ESEWA_QR },
  },
  rolePasscodes: { ...EMPTY_ROLE_PASSCODES },
};

/** Normalize passcodes; empty/missing → "" (no shipped fallback secrets). */
export function normalizeRolePasscodes(
  parsed: Partial<RolePasscodes> | undefined,
): RolePasscodes {
  return {
    staff: parsed?.staff?.trim() ?? "",
    kitchen: parsed?.kitchen?.trim() ?? "",
    cashier: parsed?.cashier?.trim() ?? "",
  };
}

/** Resolve QR for a wallet pay method (cash → none). */
export function paymentQrForMethod(
  settings: OpsSettings,
  method: PayMethod | string | undefined,
): PaymentQrEntry | null {
  if (method === "esewa") return settings.paymentQr?.esewa ?? null;
  if (method === "khalti") return settings.paymentQr?.khalti ?? null;
  return null;
}

/** Fresh start — no past closed days. */
export const seedDayHistory: DayRecord[] = [];

/** Asia/Kathmandu calendar date YYYY-MM-DD. */
export function kathmanduDate(d = new Date()): string {
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Kathmandu" });
}

/** Asia/Kathmandu hour 0–23. */
export function kathmanduHour(d = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kathmandu",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(d);
  return Number(parts.find((p) => p.type === "hour")?.value ?? "0");
}

export function kathmanduTime(d = new Date()): string {
  return d.toLocaleTimeString("en-NP", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kathmandu",
  });
}

export function buildDayRecord(
  state: Pick<
    OpsState,
    "orders" | "menuItems" | "settings" | "expenses" | "dayClose"
  >,
  opts?: { auto?: boolean; closedAt?: string },
): DayRecord {
  const split = paySplit(state.orders, state.menuItems, state.settings);
  const sales = todaySale(state.orders, state.menuItems, state.settings);
  const expenses = todayKharcha(state.expenses, state.dayClose.date);
  const openBills = state.orders.filter(
    (o) => o.status !== "paid" && o.status !== "cancelled",
  ).length;
  return {
    date: state.dayClose.date,
    closedAt: opts?.closedAt ?? kathmanduTime(),
    sales: +sales.toFixed(2),
    expenses: +expenses.toFixed(2),
    profit: +(sales - expenses).toFixed(2),
    cash: +split.cash.toFixed(2),
    esewa: +split.esewa.toFixed(2),
    khalti: +split.khalti.toFixed(2),
    openBills,
    auto: opts?.auto,
  };
}

export function upsertDayHistory(
  history: DayRecord[],
  record: DayRecord,
): DayRecord[] {
  const rest = history.filter((h) => h.date !== record.date);
  return [record, ...rest].sort((a, b) => b.date.localeCompare(a.date));
}

export function freshDayClose(date: string): DayClose {
  return {
    date,
    cash: 0,
    esewa: 0,
    khalti: 0,
    expenses: 0,
    closed: false,
  };
}

/**
 * Shared cafe packs — Kathmandu-typical pack sizes / NPR.
 * Espresso: ~18 g/shot → ~55 shots/kg. Milk packet ≈ 10 chiya cups or latte milk serves.
 */
export const seedIngredientPacks: IngredientPack[] = [
  {
    id: "pack-milk",
    name: "Milk",
    packCost: 100,
    packLabel: "packet",
    yieldQty: 10,
    yieldLabel: "cup",
    stockSkuId: "sku-milk",
  },
  {
    id: "pack-tea",
    name: "Chiya / black tea",
    packCost: 450,
    packLabel: "kg",
    yieldQty: 180,
    yieldLabel: "cup",
    stockSkuId: "sku-tea",
  },
  {
    id: "pack-coffee",
    name: "Nepali beans (filter)",
    packCost: 1800,
    packLabel: "kg",
    yieldQty: 60,
    yieldLabel: "cup",
    stockSkuId: "sku-coffee",
  },
  {
    id: "pack-espresso",
    name: "Espresso beans",
    packCost: 1800,
    packLabel: "kg",
    yieldQty: 55,
    yieldLabel: "shot",
    stockSkuId: "sku-coffee",
  },
  {
    id: "pack-dal",
    name: "Masoor dal",
    packCost: 220,
    packLabel: "kg",
    yieldQty: 12,
    yieldLabel: "plate",
    stockSkuId: "sku-dal",
  },
  {
    id: "pack-rice",
    name: "Rice",
    packCost: 160,
    packLabel: "kg",
    yieldQty: 14,
    yieldLabel: "plate",
    stockSkuId: "sku-rice",
  },
  {
    id: "pack-greens",
    name: "Garden greens",
    packCost: 80,
    packLabel: "bunch",
    yieldQty: 8,
    yieldLabel: "plate",
    stockSkuId: "sku-greens",
  },
  {
    id: "pack-momo",
    name: "Momo wrappers + fill",
    packCost: 240,
    packLabel: "pack",
    yieldQty: 4,
    yieldLabel: "plate",
    stockSkuId: "sku-momo",
  },
  {
    id: "pack-cocoa",
    name: "Brownie batch",
    packCost: 600,
    packLabel: "batch",
    yieldQty: 12,
    yieldLabel: "slice",
    stockSkuId: "sku-cocoa",
  },
  {
    id: "pack-cocoa-drink",
    name: "Cocoa (drinks)",
    packCost: 800,
    packLabel: "kg",
    yieldQty: 40,
    yieldLabel: "serve",
    stockSkuId: "sku-cocoa",
  },
  {
    id: "pack-lemon",
    name: "Lemon",
    packCost: 120,
    packLabel: "kg",
    yieldQty: 20,
    yieldLabel: "glass",
    stockSkuId: "sku-lemon",
  },
  {
    id: "pack-choc-syrup",
    name: "Chocolate syrup",
    packCost: 450,
    packLabel: "bottle",
    yieldQty: 30,
    yieldLabel: "pump",
    stockSkuId: "sku-choc-syrup",
  },
  {
    id: "pack-caramel",
    name: "Caramel syrup",
    packCost: 500,
    packLabel: "bottle",
    yieldQty: 30,
    yieldLabel: "pump",
    stockSkuId: "sku-caramel",
  },
  {
    id: "pack-ice-cream",
    name: "Vanilla ice cream",
    packCost: 450,
    packLabel: "tub L",
    yieldQty: 10,
    yieldLabel: "scoop",
    stockSkuId: "sku-ice-cream",
  },
  {
    id: "pack-oreo",
    name: "Oreo cookies",
    packCost: 200,
    packLabel: "pack",
    yieldQty: 8,
    yieldLabel: "serve",
    stockSkuId: "sku-oreo",
  },
  {
    id: "pack-mint",
    name: "Fresh mint",
    packCost: 40,
    packLabel: "bunch",
    yieldQty: 15,
    yieldLabel: "serve",
    stockSkuId: "sku-mint",
  },
  {
    id: "pack-honey",
    name: "Honey",
    packCost: 600,
    packLabel: "kg",
    yieldQty: 40,
    yieldLabel: "spoon",
    stockSkuId: "sku-honey",
  },
  {
    id: "pack-sugar",
    name: "Sugar",
    packCost: 150,
    packLabel: "kg",
    yieldQty: 100,
    yieldLabel: "tsp",
    stockSkuId: "sku-sugar",
  },
  {
    id: "pack-soda",
    name: "Soda water",
    packCost: 60,
    packLabel: "bottle",
    yieldQty: 3,
    yieldLabel: "glass",
    stockSkuId: "sku-soda",
  },
  {
    id: "pack-strawberry",
    name: "Strawberry puree",
    packCost: 350,
    packLabel: "kg",
    yieldQty: 12,
    yieldLabel: "serve",
    stockSkuId: "sku-strawberry",
  },
  {
    id: "pack-mango",
    name: "Mango puree",
    packCost: 280,
    packLabel: "kg",
    yieldQty: 12,
    yieldLabel: "serve",
    stockSkuId: "sku-mango",
  },
  {
    id: "pack-blueberry",
    name: "Blueberry puree",
    packCost: 900,
    packLabel: "kg",
    yieldQty: 10,
    yieldLabel: "serve",
    stockSkuId: "sku-blueberry",
  },
  {
    id: "pack-yogurt",
    name: "Yogurt",
    packCost: 180,
    packLabel: "L",
    yieldQty: 8,
    yieldLabel: "cup",
    stockSkuId: "sku-yogurt",
  },
  {
    id: "pack-green-tea",
    name: "Green tea bags",
    packCost: 350,
    packLabel: "box 25",
    yieldQty: 25,
    yieldLabel: "bag",
    stockSkuId: "sku-green-tea",
  },
  {
    id: "pack-peach-syrup",
    name: "Peach syrup",
    packCost: 400,
    packLabel: "bottle",
    yieldQty: 25,
    yieldLabel: "pump",
    stockSkuId: "sku-peach-syrup",
  },
  {
    id: "pack-apple-syrup",
    name: "Apple syrup",
    packCost: 400,
    packLabel: "bottle",
    yieldQty: 25,
    yieldLabel: "pump",
    stockSkuId: "sku-apple-syrup",
  },
  {
    id: "pack-ice",
    name: "Ice",
    packCost: 50,
    packLabel: "bag",
    yieldQty: 40,
    yieldLabel: "glass",
    stockSkuId: "sku-ice",
  },
];

export const seedDishCostRecipes: DishCostRecipe[] = [
  {
    menuItemId: "chiya",
    note: "Milk NPR 100/packet ≈ 10 cups · cup sells ~NPR 35",
    ingredients: [
      { packId: "pack-milk", unitsPerDish: 1 },
      { packId: "pack-tea", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "filter-coffee",
    note: "Beans pack → cups; true cost includes overhead share",
    ingredients: [{ packId: "pack-coffee", unitsPerDish: 1 }],
  },
  {
    menuItemId: "dal-bhat",
    ingredients: [
      { packId: "pack-dal", unitsPerDish: 1 },
      { packId: "pack-rice", unitsPerDish: 1 },
      { packId: "pack-greens", unitsPerDish: 0.5 },
    ],
  },
  {
    menuItemId: "momos",
    ingredients: [{ packId: "pack-momo", unitsPerDish: 1 }],
  },
  {
    menuItemId: "salad",
    ingredients: [{ packId: "pack-greens", unitsPerDish: 1 }],
  },
  {
    menuItemId: "brownie",
    ingredients: [{ packId: "pack-cocoa", unitsPerDish: 1 }],
  },
  // Coffee — standard barista builds (shots / milk / syrups)
  {
    menuItemId: "espresso",
    note: "~18 g beans ≈ 1 shot from espresso pack",
    ingredients: [{ packId: "pack-espresso", unitsPerDish: 1 }],
  },
  {
    menuItemId: "doppio",
    ingredients: [{ packId: "pack-espresso", unitsPerDish: 2 }],
  },
  {
    menuItemId: "americano-single",
    ingredients: [{ packId: "pack-espresso", unitsPerDish: 1 }],
  },
  {
    menuItemId: "americano-double",
    ingredients: [{ packId: "pack-espresso", unitsPerDish: 2 }],
  },
  {
    menuItemId: "cafe-latte",
    ingredients: [
      { packId: "pack-espresso", unitsPerDish: 1 },
      { packId: "pack-milk", unitsPerDish: 2 },
    ],
  },
  {
    menuItemId: "cappuccino",
    ingredients: [
      { packId: "pack-espresso", unitsPerDish: 1 },
      { packId: "pack-milk", unitsPerDish: 1.5 },
    ],
  },
  {
    menuItemId: "cafe-mocha",
    ingredients: [
      { packId: "pack-espresso", unitsPerDish: 1 },
      { packId: "pack-milk", unitsPerDish: 2 },
      { packId: "pack-choc-syrup", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "mochaccino",
    ingredients: [
      { packId: "pack-espresso", unitsPerDish: 1 },
      { packId: "pack-milk", unitsPerDish: 1.5 },
      { packId: "pack-choc-syrup", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "ice-mocha",
    ingredients: [
      { packId: "pack-espresso", unitsPerDish: 1 },
      { packId: "pack-milk", unitsPerDish: 2 },
      { packId: "pack-choc-syrup", unitsPerDish: 1 },
      { packId: "pack-ice", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "ice-latte",
    ingredients: [
      { packId: "pack-espresso", unitsPerDish: 1 },
      { packId: "pack-milk", unitsPerDish: 2 },
      { packId: "pack-ice", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "iced-americano",
    ingredients: [
      { packId: "pack-espresso", unitsPerDish: 1 },
      { packId: "pack-ice", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "ice-cappuccino",
    ingredients: [
      { packId: "pack-espresso", unitsPerDish: 1 },
      { packId: "pack-milk", unitsPerDish: 1.5 },
      { packId: "pack-ice", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "iced-caramel-mocha",
    ingredients: [
      { packId: "pack-espresso", unitsPerDish: 1 },
      { packId: "pack-milk", unitsPerDish: 2 },
      { packId: "pack-choc-syrup", unitsPerDish: 1 },
      { packId: "pack-caramel", unitsPerDish: 1 },
      { packId: "pack-ice", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "caramel-frappe",
    ingredients: [
      { packId: "pack-espresso", unitsPerDish: 1 },
      { packId: "pack-milk", unitsPerDish: 1.5 },
      { packId: "pack-caramel", unitsPerDish: 1.5 },
      { packId: "pack-ice-cream", unitsPerDish: 1 },
      { packId: "pack-ice", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "mocha-frappe",
    ingredients: [
      { packId: "pack-espresso", unitsPerDish: 1 },
      { packId: "pack-milk", unitsPerDish: 1.5 },
      { packId: "pack-choc-syrup", unitsPerDish: 1.5 },
      { packId: "pack-ice-cream", unitsPerDish: 1 },
      { packId: "pack-ice", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "orea-frappe",
    note: "Board label “Orea Frappe” · Oreo cookie frappe recipe",
    ingredients: [
      { packId: "pack-espresso", unitsPerDish: 1 },
      { packId: "pack-milk", unitsPerDish: 1.5 },
      { packId: "pack-oreo", unitsPerDish: 1 },
      { packId: "pack-ice-cream", unitsPerDish: 1 },
      { packId: "pack-ice", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "espresso-affogato",
    ingredients: [
      { packId: "pack-espresso", unitsPerDish: 1 },
      { packId: "pack-ice-cream", unitsPerDish: 1 },
    ],
  },
  // Coffee alternatives
  {
    menuItemId: "classic-mojito",
    ingredients: [
      { packId: "pack-mint", unitsPerDish: 1 },
      { packId: "pack-lemon", unitsPerDish: 1 },
      { packId: "pack-sugar", unitsPerDish: 2 },
      { packId: "pack-soda", unitsPerDish: 1 },
      { packId: "pack-ice", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "hot-chocolate",
    ingredients: [
      { packId: "pack-milk", unitsPerDish: 2 },
      { packId: "pack-cocoa-drink", unitsPerDish: 1 },
      { packId: "pack-sugar", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "lemonade",
    note: "Mint lemonade — lemon + mint + sugar",
    ingredients: [
      { packId: "pack-lemon", unitsPerDish: 1 },
      { packId: "pack-mint", unitsPerDish: 1 },
      { packId: "pack-sugar", unitsPerDish: 2 },
      { packId: "pack-ice", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "hot-lemon-honey",
    ingredients: [
      { packId: "pack-lemon", unitsPerDish: 1 },
      { packId: "pack-honey", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "strawberry-smoothie",
    ingredients: [
      { packId: "pack-strawberry", unitsPerDish: 1 },
      { packId: "pack-yogurt", unitsPerDish: 1 },
      { packId: "pack-milk", unitsPerDish: 1 },
      { packId: "pack-ice", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "mango-smoothie",
    ingredients: [
      { packId: "pack-mango", unitsPerDish: 1 },
      { packId: "pack-yogurt", unitsPerDish: 1 },
      { packId: "pack-milk", unitsPerDish: 1 },
      { packId: "pack-ice", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "blueberry-smoothie",
    ingredients: [
      { packId: "pack-blueberry", unitsPerDish: 1 },
      { packId: "pack-yogurt", unitsPerDish: 1 },
      { packId: "pack-milk", unitsPerDish: 1 },
      { packId: "pack-ice", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "green-tea",
    ingredients: [{ packId: "pack-green-tea", unitsPerDish: 1 }],
  },
  // Milkshakes
  {
    menuItemId: "milkshake-chocolate",
    ingredients: [
      { packId: "pack-milk", unitsPerDish: 1.5 },
      { packId: "pack-ice-cream", unitsPerDish: 1 },
      { packId: "pack-choc-syrup", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "milkshake-vanilla",
    ingredients: [
      { packId: "pack-milk", unitsPerDish: 1.5 },
      { packId: "pack-ice-cream", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "milkshake-strawberry",
    ingredients: [
      { packId: "pack-milk", unitsPerDish: 1.5 },
      { packId: "pack-ice-cream", unitsPerDish: 1 },
      { packId: "pack-strawberry", unitsPerDish: 0.75 },
    ],
  },
  // Iced tea
  {
    menuItemId: "iced-tea-peach",
    ingredients: [
      { packId: "pack-tea", unitsPerDish: 1 },
      { packId: "pack-peach-syrup", unitsPerDish: 1 },
      { packId: "pack-ice", unitsPerDish: 1 },
      { packId: "pack-sugar", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "iced-tea-apple",
    ingredients: [
      { packId: "pack-tea", unitsPerDish: 1 },
      { packId: "pack-apple-syrup", unitsPerDish: 1 },
      { packId: "pack-ice", unitsPerDish: 1 },
      { packId: "pack-sugar", unitsPerDish: 1 },
    ],
  },
  {
    menuItemId: "iced-tea-lemon",
    ingredients: [
      { packId: "pack-tea", unitsPerDish: 1 },
      { packId: "pack-lemon", unitsPerDish: 0.75 },
      { packId: "pack-ice", unitsPerDish: 1 },
      { packId: "pack-sugar", unitsPerDish: 2 },
    ],
  },
];

/** Overhead line structure kept — amounts start at 0 for a clean Dash. */
export const seedMonthlyOverheads: OverheadLine[] = [
  {
    id: "oh-rent",
    label: "Shop rent",
    monthlyAmount: 0,
    kind: "rent",
  },
  {
    id: "oh-salary",
    label: "Salaries",
    monthlyAmount: 0,
    kind: "salary",
    staffCount: 0,
    payPerStaff: 0,
  },
  { id: "oh-gas", label: "Gas (LPG)", monthlyAmount: 0, kind: "gas" },
  { id: "oh-elec", label: "Electricity", monthlyAmount: 0, kind: "electricity" },
  { id: "oh-water", label: "Water", monthlyAmount: 0, kind: "water" },
  { id: "oh-other", label: "Misc / packaging", monthlyAmount: 0, kind: "other" },
];

export const seedCostTargets: CostTargetsConfig = {
  monthlySalesTarget: 0,
  monthlyUnitVolume: 0,
  monthLabel: "Nov 2026",
  mtdSalesSeed: 0,
  shopName: "Garden Restaurant · Kathmandu",
  salesMonthHistory: [],
};

export function overheadLineAmount(line: OverheadLine): number {
  if (
    line.kind === "salary" &&
    line.staffCount != null &&
    line.payPerStaff != null
  ) {
    return line.staffCount * line.payPerStaff;
  }
  return line.monthlyAmount;
}

const OVERHEAD_EXPENSE_META: Record<
  OverheadLine["kind"],
  { id: string; categoryId: string }
> = {
  rent: { id: "ex-oh-rent", categoryId: "exp-rent" },
  salary: { id: "ex-oh-salary", categoryId: "exp-salary" },
  gas: { id: "ex-oh-gas", categoryId: "exp-gas" },
  electricity: { id: "ex-oh-elec", categoryId: "exp-misc" },
  water: { id: "ex-oh-water", categoryId: "exp-misc" },
  other: { id: "ex-oh-other", categoryId: "exp-misc" },
};

export function isOverheadExpenseId(id: string): boolean {
  return id.startsWith("ex-oh-");
}

/** Daily share of monthly overhead for Dash “today expenses”. */
export function dailyOverheadShare(overheads: OverheadLine[]): number {
  const monthly = overheads.reduce((s, o) => s + overheadLineAmount(o), 0);
  return +(monthly / 30).toFixed(2);
}

/**
 * Mirror Cost-tab monthly overhead into expense rows so Dash payables /
 * expense lists update as the Owner types (no separate save).
 */
export function syncOverheadExpenses(
  expenses: Expense[],
  overheads: OverheadLine[],
  date: string,
  shopName?: string,
): Expense[] {
  const ohIds = new Set(
    overheads.map((o) => OVERHEAD_EXPENSE_META[o.kind].id),
  );
  // Drop legacy seed rent/salary duplicates and stale oh rows
  const kept = expenses.filter(
    (e) =>
      !isOverheadExpenseId(e.id) &&
      e.id !== "ex-6" &&
      e.id !== "ex-7",
  );
  const synced: Expense[] = overheads.map((o) => {
    const meta = OVERHEAD_EXPENSE_META[o.kind];
    const amount = overheadLineAmount(o);
    const label =
      o.kind === "rent" && shopName
        ? `Shop rent · ${shopName}`
        : o.kind === "salary"
          ? `Salaries · ${o.staffCount ?? 0} staff`
          : o.label;
    return {
      id: meta.id,
      categoryId: meta.categoryId,
      label,
      amount,
      date,
      paid: false,
    };
  });
  void ohIds;
  return [...synced, ...kept];
}

/** Approx COGS seed for Owner-added food (also used as initial pack cost). */
export function defaultPackCost(sellPrice: number) {
  return Math.max(10, Math.round(sellPrice * 0.35));
}

/** Default pack + recipe when Owner adds a food item. */
/**
 * Seed Cost pack + linked Stock SKU for a newly added dish.
 * Without stockSkuId, Kitchen Start silently deducts nothing — easy to miss.
 */
export function createCostingForNewDish(item: MenuItem): {
  pack: IngredientPack;
  recipe: DishCostRecipe;
  stockItem: StockItem;
} {
  const packId = `pack-${item.id}-main`;
  const stockSkuId = `sku-${item.id}`;
  const packCost = item.cost ?? defaultPackCost(item.price);
  const yieldQty = 10;
  return {
    pack: {
      id: packId,
      name: `${item.name} pack`,
      packCost,
      packLabel: "pack",
      yieldQty,
      yieldLabel: "portion",
      ownedByMenuItemId: item.id,
      stockSkuId,
    },
    recipe: {
      menuItemId: item.id,
      ingredients: [{ packId, unitsPerDish: 1 }],
      note: "Edit pack cost & yield for market prices",
    },
    stockItem: {
      id: stockSkuId,
      name: item.name,
      unit: "portion",
      // Two packs worth so Owner sees OK until kitchen starts burning through.
      qty: yieldQty * 2,
      lowAt: yieldQty,
      category: "Menu",
    },
  };
}

export function createSeedState(): OpsState {
  const today = kathmanduDate();
  const menuItems = withSeedRecipes(structuredClone(seedMenuItems));
  return {
    menuItems,
    tables: structuredClone(seedTables),
    orders: structuredClone(seedOrders),
    kitchenTickets: structuredClone(seedKitchenTickets),
    stock: structuredClone(seedStock),
    expenseCategories: structuredClone(seedExpenseCategories),
    expenses: syncOverheadExpenses(
      structuredClone(seedExpenses),
      seedMonthlyOverheads,
      today,
      seedCostTargets.shopName,
    ),
    vendors: structuredClone(seedVendors),
    staff: structuredClone(seedStaff),
    loginPeople: structuredClone(seedLoginPeople),
    attendance: structuredClone(seedAttendance),
    dayClose: freshDayClose(today),
    dayHistory: structuredClone(seedDayHistory),
    monthly: structuredClone(seedMonthly),
    ingredientPacks: structuredClone(seedIngredientPacks),
    dishCostRecipes: structuredClone(seedDishCostRecipes),
    monthlyOverheads: structuredClone(seedMonthlyOverheads),
    costTargets: normalizeCostTargets(
      { ...seedCostTargets },
      seedDayHistory,
      today,
    ),
    role: "owner",
    waiterName: "Sita Gurung",
    settings: { ...defaultSettings },
    session: null,
  };
}

export function authRoleToOpsRole(role: AuthRole): Role {
  if (role === "staff") return "waiter";
  if (role === "kitchen") return "kitchen";
  if (role === "cashier") return "cashier";
  return "owner";
}

export function sessionForRole(role: AuthRole): AuthSession | null {
  const hit = roleProfiles.find((d) => d.role === role);
  if (!hit) return null;
  return {
    role: hit.role,
    staffId: hit.staffId,
    displayName: hit.displayName,
    permissions: defaultPermissionsForRole(hit.role),
  };
}

/**
 * Strict RBAC (role-only legacy):
 * Owner → all · Staff → staff/order routes · Kitchen → /kitchen · Cashier → /cashier
 * Prefer sessionCanAccessPath when permissions are available.
 */
export function canAccessPath(role: AuthRole, pathname: string): boolean {
  return sessionCanAccessPath(
    {
      role,
      staffId: "",
      displayName: "",
      permissions: defaultPermissionsForRole(role),
    },
    pathname,
  );
}

export function minutesBetween(a: string, b: string): number {
  const [ah, am] = a.split(":").map(Number);
  const [bh, bm] = b.split(":").map(Number);
  return bh * 60 + bm - (ah * 60 + am);
}

export function attendanceLabel(status: AttendanceStatus): string {
  if (status === "on-time") return "On time";
  if (status === "late") return "Late";
  if (status === "working") return "On shift";
  return "Not in";
}

export type TopSeller = {
  menuItemId: string;
  name: string;
  qty: number;
  revenue: number;
};

export type ExpenseHotspot = {
  categoryId: string;
  name: string;
  amount: number;
};

export type ProductProfit = {
  menuItemId: string;
  name: string;
  qty: number;
  revenue: number;
  cost: number;
  profit: number;
  marginPct: number;
};

export function topSellers(
  orders: DemoOrder[],
  menu: MenuItem[],
  limit = 5,
): TopSeller[] {
  const map = new Map<string, TopSeller>();
  for (const order of orders) {
    if (order.status === "cancelled") continue;
    const lines = activeLines(order);
    if (!lines.length) continue;
    for (const line of lines) {
      const item = menu.find((m) => m.id === line.menuItemId);
      const cur = map.get(line.menuItemId) ?? {
        menuItemId: line.menuItemId,
        name: line.name,
        qty: 0,
        revenue: 0,
      };
      cur.qty += line.qty;
      cur.revenue += (item?.price ?? 0) * line.qty;
      map.set(line.menuItemId, cur);
    }
  }
  return [...map.values()].sort((a, b) => b.qty - a.qty).slice(0, limit);
}

export function expenseHotspots(
  expenses: Expense[],
  categories: ExpenseCategory[],
  limit = 5,
): ExpenseHotspot[] {
  const map = new Map<string, number>();
  for (const e of expenses) {
    map.set(e.categoryId, (map.get(e.categoryId) ?? 0) + e.amount);
  }
  return [...map.entries()]
    .map(([categoryId, amount]) => ({
      categoryId,
      name: categories.find((c) => c.id === categoryId)?.name ?? categoryId,
      amount,
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, limit);
}

export function profitByProduct(
  orders: DemoOrder[],
  menu: MenuItem[],
  limit = 5,
): ProductProfit[] {
  const map = new Map<string, ProductProfit>();
  for (const order of orders) {
    if (order.status !== "paid") continue;
    for (const line of activeLines(order)) {
      const item = menu.find((m) => m.id === line.menuItemId);
      const price = item?.price ?? 0;
      const unitCost = item?.cost ?? Math.round(price * 0.35);
      const cur = map.get(line.menuItemId) ?? {
        menuItemId: line.menuItemId,
        name: line.name,
        qty: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
        marginPct: 0,
      };
      cur.qty += line.qty;
      cur.revenue += price * line.qty;
      cur.cost += unitCost * line.qty;
      cur.profit = cur.revenue - cur.cost;
      cur.marginPct = cur.revenue
        ? +((cur.profit / cur.revenue) * 100).toFixed(1)
        : 0;
      map.set(line.menuItemId, cur);
    }
  }
  return [...map.values()].sort((a, b) => b.profit - a.profit).slice(0, limit);
}

export function stockAlertLevel(
  row: StockItem,
): "ok" | "low" | "critical" {
  if (row.qty <= 0) return "critical";
  if (row.qty <= row.lowAt * 0.5) return "critical";
  if (row.qty <= row.lowAt) return "low";
  return "ok";
}

/** Owner-facing status: Out (finished) · Low · OK */
export function stockStatusLabel(row: StockItem): "out" | "low" | "ok" {
  if (row.qty <= 0) return "out";
  if (row.qty <= row.lowAt) return "low";
  return "ok";
}

export function stockStatusSortRank(row: StockItem): number {
  const label = stockStatusLabel(row);
  if (label === "out") return 0;
  if (label === "low") return 1;
  return 2;
}

/**
 * Menu dishes that pull from this stock SKU via Cost recipes (preferred)
 * or legacy menu recipe / stockSkuId fallback.
 */
export function menuNamesUsingStockSku(
  skuId: string,
  menu: MenuItem[],
  packs: IngredientPack[],
  costRecipes: DishCostRecipe[],
): string[] {
  const packIds = new Set(
    packs.filter((p) => p.stockSkuId === skuId).map((p) => p.id),
  );
  const names: string[] = [];
  const seen = new Set<string>();
  for (const recipe of costRecipes) {
    if (!recipe.ingredients.some((ing) => packIds.has(ing.packId))) continue;
    const item = menu.find((m) => m.id === recipe.menuItemId);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    names.push(item.name);
  }
  for (const item of menu) {
    if (seen.has(item.id)) continue;
    const viaRecipe = item.recipe?.some((r) => r.skuId === skuId);
    const viaSku = item.stockSkuId === skuId;
    if (!viaRecipe && !viaSku) continue;
    // Skip when a Cost recipe with ingredients already owns this dish.
    if (
      costRecipes.some(
        (r) => r.menuItemId === item.id && r.ingredients.length > 0,
      )
    ) {
      continue;
    }
    seen.add(item.id);
    names.push(item.name);
  }
  return names;
}

/**
 * Soft-fill demo stock qty when every known seed SKU is still at 0
 * (legacy zero-baseline). Never overwrites Owner-edited positive qty.
 */
export function withDemoStockLevels(
  stock: StockItem[],
  seed: StockItem[] = seedStock,
): StockItem[] {
  const seedById = new Map(seed.map((s) => [s.id, s]));
  const known = stock.filter((row) => seedById.has(row.id));
  if (!known.length) return stock;
  if (known.some((row) => row.qty > 0)) return stock;
  if (!seed.some((s) => s.qty > 0)) return stock;
  return stock.map((row) => {
    const fromSeed = seedById.get(row.id);
    if (!fromSeed) return row;
    return { ...row, qty: fromSeed.qty };
  });
}

export function activeLines(order: DemoOrder): KitchenTicketLine[] {
  return (order.lines ?? []).filter((l) => !l.voided);
}

export function orderSubtotal(order: DemoOrder, menu: MenuItem[]): number {
  const lines = activeLines(order);
  if (lines.length) {
    return lines.reduce((sum, l) => {
      const price = menu.find((m) => m.id === l.menuItemId)?.price ?? 0;
      return sum + price * l.qty;
    }, 0);
  }
  return order.total;
}

export function orderPayableTotal(
  order: DemoOrder,
  menu: MenuItem[],
  settings: OpsSettings,
): number {
  return orderBillBreakdown(order, menu, settings).total;
}

export type BillBreakdown = {
  lines: { name: string; qty: number; unitPrice: number; lineTotal: number }[];
  subtotal: number;
  discountPct: number;
  discountAmount: number;
  vatPercent: number;
  vatAmount: number;
  tip: number;
  total: number;
};

export function packUnitCost(pack: IngredientPack): number {
  if (pack.yieldQty <= 0) return 0;
  return +(pack.packCost / pack.yieldQty).toFixed(2);
}

export function overheadSummary(
  overheads: OverheadLine[],
  monthlyUnitVolume: number,
) {
  const monthly = overheads.reduce((s, o) => s + overheadLineAmount(o), 0);
  const daily = +(monthly / 30).toFixed(2);
  const volume = Math.max(1, monthlyUnitVolume);
  const perUnit = +(monthly / volume).toFixed(2);
  return { monthly, daily, perUnit, volume };
}

/**
 * Estimate monthly dish volume from Dash sales history so overhead/unit
 * stays sensible — never force admin to type volume=1.
 */
export function estimateMonthlyDishVolume(opts: {
  orders: DemoOrder[];
  dayHistory: DayRecord[];
  menu: MenuItem[];
  mtdSalesSeed: number;
  todaySales: number;
  monthlyOverhead: number;
}): { volume: number; source: string; raw: number } {
  const avgPrice =
    opts.menu.length > 0
      ? opts.menu.reduce((s, m) => s + m.price, 0) / opts.menu.length
      : 200;

  let unitsFromOrders = 0;
  for (const o of opts.orders) {
    if (o.status !== "paid") continue;
    for (const l of activeLines(o)) unitsFromOrders += l.qty;
  }

  const historySales = opts.dayHistory.reduce((s, d) => s + d.sales, 0);
  const historyDays = Math.max(opts.dayHistory.length, 1);
  const historyUnits = avgPrice > 0 ? historySales / avgPrice : 0;
  const dailyFromHistory = historyUnits / historyDays;

  const mtdSales = opts.mtdSalesSeed + opts.todaySales;
  const mtdUnits = avgPrice > 0 ? mtdSales / avgPrice : 0;
  // Rough days elapsed from seed MTD vs a full month of similar pace
  const projectedFromMtd = Math.round(mtdUnits * (30 / 20));
  const projectedFromHistory = Math.round(dailyFromHistory * 30);
  const raw = Math.round(
    Math.max(projectedFromMtd, projectedFromHistory, unitsFromOrders * 30, 1),
  );

  // Cap overhead share: don't let per-unit OH exceed ~40% of avg sell price
  const maxOhShare = Math.max(avgPrice * 0.4, 20);
  const minVolumeForSensibleOh =
    opts.monthlyOverhead > 0
      ? Math.ceil(opts.monthlyOverhead / maxOhShare)
      : 1;
  // Soft floor so a typo/tiny volume never shows NPR 65k true cost
  const floor = Math.max(1500, minVolumeForSensibleOh);
  const volume = Math.max(raw, floor);

  const source =
    historySales > 0
      ? `from sales history (~${Math.round(dailyFromHistory)}/day × 30)`
      : `from MTD sales ÷ avg ticket`;

  return { volume, source, raw };
}

export type DishCostRow = {
  menuItemId: string;
  name: string;
  sellPrice: number;
  ingredientCost: number;
  overheadShare: number;
  trueCost: number;
  profitPerUnit: number;
  contributionMarginPct: number;
  breakEvenUnits: number;
  cashIfSold: (qty: number) => number;
  profitIfSold: (qty: number) => number;
  lines: {
    packId: string;
    packName: string;
    packCost: number;
    packLabel: string;
    yieldQty: number;
    yieldLabel: string;
    unitsPerDish: number;
    cost: number;
  }[];
  note?: string;
};

export function buildDishCostRows(
  menu: MenuItem[],
  packs: IngredientPack[],
  recipes: DishCostRecipe[],
  overheadPerUnit: number,
  monthlyOverhead: number,
): DishCostRow[] {
  const packMap = new Map(packs.map((p) => [p.id, p]));
  const recipeMap = new Map(recipes.map((r) => [r.menuItemId, r]));
  const rows: DishCostRow[] = [];
  for (const item of menu) {
    const recipe = recipeMap.get(item.id) ?? {
      menuItemId: item.id,
      ingredients: [] as DishIngredientUse[],
    };
    const lines: DishCostRow["lines"] = [];
    for (const use of recipe.ingredients) {
      const pack = packMap.get(use.packId);
      if (!pack) continue;
      const unit = packUnitCost(pack);
      lines.push({
        packId: pack.id,
        packName: pack.name,
        packCost: pack.packCost,
        packLabel: pack.packLabel,
        yieldQty: pack.yieldQty,
        yieldLabel: pack.yieldLabel,
        unitsPerDish: use.unitsPerDish,
        cost: +(unit * use.unitsPerDish).toFixed(2),
      });
    }
    const ingredientCost = +lines.reduce((s, l) => s + l.cost, 0).toFixed(2);
    const trueCost = +(ingredientCost + overheadPerUnit).toFixed(2);
    const profitPerUnit = +(item.price - trueCost).toFixed(2);
    const contribution =
      item.price > 0
        ? +(((item.price - ingredientCost) / item.price) * 100).toFixed(1)
        : 0;
    rows.push({
      menuItemId: item.id,
      name: item.name,
      sellPrice: item.price,
      ingredientCost,
      overheadShare: overheadPerUnit,
      trueCost,
      profitPerUnit,
      contributionMarginPct: contribution,
      breakEvenUnits: breakEvenForOverhead(
        item.price,
        ingredientCost,
        monthlyOverhead,
      ),
      cashIfSold: (qty: number) => +(item.price * qty).toFixed(2),
      profitIfSold: (qty: number) => +(profitPerUnit * qty).toFixed(2),
      lines,
      note: recipe.note,
    });
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name));
}

/** Units of one dish needed to cover full monthly overhead (contribution margin). */
export function breakEvenForOverhead(
  sellPrice: number,
  ingredientCost: number,
  monthlyOverhead: number,
): number {
  const margin = sellPrice - ingredientCost;
  if (margin <= 0) return 0;
  return Math.ceil(monthlyOverhead / margin);
}

export function monthlyTargetProgress(
  config: CostTargetsConfig,
  todaySales: number,
  opts?: { /** When the ops day is closed, seed already includes today. */ dayClosed?: boolean },
) {
  const actual = opts?.dayClosed
    ? +config.mtdSalesSeed.toFixed(2)
    : +(config.mtdSalesSeed + todaySales).toFixed(2);
  const target = config.monthlySalesTarget;
  const remaining = Math.max(0, +(target - actual).toFixed(2));
  const pct =
    target > 0 ? Math.min(100, +((actual / target) * 100).toFixed(1)) : 0;
  return { actual, target, remaining, pct, monthLabel: config.monthLabel };
}

/** Asia/Kathmandu calendar month key YYYY-MM from a YYYY-MM-DD date. */
export function monthKeyFromDate(date: string): string {
  return date.slice(0, 7);
}

/** Display label for YYYY-MM (en-GB short month + year). */
export function labelForMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return monthKey;
  const utc = new Date(Date.UTC(y, m - 1, 15, 12));
  return utc.toLocaleDateString("en-GB", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function yearFromMonthKey(monthKey: string): number {
  return Number(monthKey.slice(0, 4)) || new Date().getFullYear();
}

/** Build empty Jan–Dec rows for a calendar year. */
export function emptyYearSalesHistory(
  year: number,
  defaults?: { monthKey?: string; target?: number; actual?: number },
): SalesMonthRecord[] {
  const rows: SalesMonthRecord[] = [];
  for (let month = 1; month <= 12; month++) {
    const monthKey = `${year}-${String(month).padStart(2, "0")}`;
    const isFocus = defaults?.monthKey === monthKey;
    rows.push({
      monthKey,
      label: labelForMonthKey(monthKey),
      target: isFocus ? defaults?.target ?? 0 : 0,
      actual: isFocus ? defaults?.actual ?? 0 : 0,
    });
  }
  return rows;
}

function upsertSalesMonth(
  history: SalesMonthRecord[],
  monthKey: string,
  patch: Partial<Pick<SalesMonthRecord, "target" | "actual">>,
): SalesMonthRecord[] {
  const label = labelForMonthKey(monthKey);
  const year = yearFromMonthKey(monthKey);
  let base =
    history.length === 12 &&
    history.every((r, i) => r.monthKey === `${year}-${String(i + 1).padStart(2, "0")}`)
      ? history
      : emptyYearSalesHistory(year);
  // Keep any extra prior-year rows that already have data.
  const extras = history.filter(
    (r) => yearFromMonthKey(r.monthKey) !== year && (r.actual > 0 || r.target > 0),
  );
  if (!base.some((r) => r.monthKey === monthKey)) {
    base = [...base, { monthKey, label, target: 0, actual: 0 }];
  }
  const merged = base.map((r) =>
    r.monthKey === monthKey
      ? {
          ...r,
          label,
          target: patch.target ?? r.target,
          actual: patch.actual ?? r.actual,
        }
      : r,
  );
  const byKey = new Map(merged.map((r) => [r.monthKey, r]));
  for (const ex of extras) {
    if (!byKey.has(ex.monthKey)) byKey.set(ex.monthKey, ex);
  }
  return [...byKey.values()].sort((a, b) => a.monthKey.localeCompare(b.monthKey));
}

/**
 * Migrate / reconcile costTargets.salesMonthHistory from dayHistory + legacy
 * single-slot target fields. Does not wipe existing v12 month rows.
 */
export function normalizeCostTargets(
  raw: Partial<CostTargetsConfig> | undefined,
  dayHistory: DayRecord[],
  asOfDate: string,
): CostTargetsConfig {
  const seed = seedCostTargets;
  const monthlySalesTarget = Math.max(
    0,
    Number(raw?.monthlySalesTarget ?? seed.monthlySalesTarget) || 0,
  );
  const monthlyUnitVolume = Math.max(
    0,
    Number(raw?.monthlyUnitVolume ?? seed.monthlyUnitVolume) || 0,
  );
  const shopName =
    typeof raw?.shopName === "string" && raw.shopName.trim()
      ? raw.shopName
      : seed.shopName;
  const currentKey = monthKeyFromDate(asOfDate);
  const year = yearFromMonthKey(currentKey);

  const saved = Array.isArray(raw?.salesMonthHistory)
    ? raw!.salesMonthHistory!.filter(
        (r): r is SalesMonthRecord =>
          !!r &&
          typeof r.monthKey === "string" &&
          /^\d{4}-\d{2}$/.test(r.monthKey),
      )
    : [];

  let history = emptyYearSalesHistory(year, {
    monthKey: currentKey,
    target: monthlySalesTarget,
    actual: Math.max(0, Number(raw?.mtdSalesSeed ?? 0) || 0),
  });

  // Overlay saved rows (keep prior months / years with data).
  const byKey = new Map(history.map((r) => [r.monthKey, r]));
  for (const row of saved) {
    byKey.set(row.monthKey, {
      monthKey: row.monthKey,
      label: labelForMonthKey(row.monthKey),
      target: Math.max(0, Number(row.target) || 0),
      actual: Math.max(0, Number(row.actual) || 0),
    });
  }

  // Reconcile actuals from closed-day snapshots (source of truth for sales).
  const salesByMonth = new Map<string, number>();
  for (const day of dayHistory) {
    if (!day?.date || day.date > asOfDate) continue;
    const key = monthKeyFromDate(day.date);
    salesByMonth.set(
      key,
      +((salesByMonth.get(key) ?? 0) + (Number(day.sales) || 0)).toFixed(2),
    );
  }
  for (const [key, sales] of salesByMonth) {
    const prev = byKey.get(key) ?? {
      monthKey: key,
      label: labelForMonthKey(key),
      target: key === currentKey ? monthlySalesTarget : 0,
      actual: 0,
    };
    byKey.set(key, {
      ...prev,
      label: labelForMonthKey(key),
      // Prefer dayHistory sum when present; keep higher of saved vs history
      // so a mid-day unsynced seed is not wiped below closed total.
      actual: Math.max(prev.actual, sales),
    });
  }

  history = [...byKey.values()].sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey),
  );

  const current =
    history.find((r) => r.monthKey === currentKey) ??
    ({
      monthKey: currentKey,
      label: labelForMonthKey(currentKey),
      target: monthlySalesTarget,
      actual: Math.max(0, Number(raw?.mtdSalesSeed ?? 0) || 0),
    } satisfies SalesMonthRecord);

  // Current month target: live field wins; seed into history.
  const target = monthlySalesTarget;
  history = upsertSalesMonth(history, currentKey, {
    target,
    actual: current.actual,
  });

  const mtdSalesSeed = history.find((r) => r.monthKey === currentKey)?.actual ?? 0;

  return {
    monthlySalesTarget: target,
    monthlyUnitVolume,
    monthLabel: labelForMonthKey(currentKey),
    mtdSalesSeed,
    shopName,
    salesMonthHistory: history,
  };
}

function historyOrSeed(
  config: CostTargetsConfig,
  monthKey: string,
): SalesMonthRecord[] {
  if (config.salesMonthHistory?.length) return config.salesMonthHistory;
  return emptyYearSalesHistory(yearFromMonthKey(monthKey), {
    monthKey,
    target: config.monthlySalesTarget,
    actual: config.mtdSalesSeed,
  });
}

/** Keep salesMonthHistory.target in sync when Owner edits the live target. */
export function syncCurrentMonthTarget(
  config: CostTargetsConfig,
  target: number,
  asOfDate = kathmanduDate(),
): CostTargetsConfig {
  const monthKey = monthKeyFromDate(asOfDate);
  const history = historyOrSeed(config, monthKey);
  const prev = history.find((r) => r.monthKey === monthKey);
  return {
    ...config,
    monthlySalesTarget: Math.max(0, target),
    monthLabel: labelForMonthKey(monthKey),
    salesMonthHistory: upsertSalesMonth(history, monthKey, {
      target: Math.max(0, target),
      actual: prev?.actual ?? config.mtdSalesSeed,
    }),
  };
}

/** Fold a closed day's sales into that month's durable record + MTD seed. */
export function applyClosedDayToCostTargets(
  config: CostTargetsConfig,
  dayDate: string,
  daySales: number,
): CostTargetsConfig {
  const monthKey = monthKeyFromDate(dayDate);
  const history = historyOrSeed(config, monthKey);
  const prev = history.find((r) => r.monthKey === monthKey);
  const nextActual = +(
    (prev?.actual ?? config.mtdSalesSeed) + daySales
  ).toFixed(2);
  const nextHistory = upsertSalesMonth(history, monthKey, {
    target: prev?.target ?? config.monthlySalesTarget,
    actual: nextActual,
  });
  // Close always runs for the open ops day; mirror MTD seed to that month.
  return {
    ...config,
    salesMonthHistory: nextHistory,
    mtdSalesSeed: nextActual,
    monthLabel: labelForMonthKey(monthKey),
  };
}

/** Subtract a reopened day's sales from the month record. */
export function removeClosedDayFromCostTargets(
  config: CostTargetsConfig,
  dayDate: string,
  daySales: number,
): CostTargetsConfig {
  const monthKey = monthKeyFromDate(dayDate);
  const history = historyOrSeed(config, monthKey);
  const prev = history.find((r) => r.monthKey === monthKey);
  const nextActual = Math.max(
    0,
    +((prev?.actual ?? config.mtdSalesSeed) - daySales).toFixed(2),
  );
  const nextHistory = upsertSalesMonth(history, monthKey, {
    target: prev?.target ?? config.monthlySalesTarget,
    actual: nextActual,
  });
  return {
    ...config,
    salesMonthHistory: nextHistory,
    mtdSalesSeed: nextActual,
  };
}

/**
 * After rolling to a new Kathmandu calendar day: keep prior months, open the
 * new month slot (carry target), sync mirrors.
 */
export function rollCostTargetsToDate(
  config: CostTargetsConfig,
  nextDate: string,
): CostTargetsConfig {
  const nextKey = monthKeyFromDate(nextDate);
  const history = historyOrSeed(config, nextKey);
  const year = yearFromMonthKey(nextKey);
  const byKey = new Map(
    emptyYearSalesHistory(year).map((r) => [r.monthKey, r] as const),
  );
  for (const row of history) {
    byKey.set(row.monthKey, {
      ...row,
      label: labelForMonthKey(row.monthKey),
    });
  }
  const existing = byKey.get(nextKey);
  const carriedTarget =
    existing && existing.target > 0
      ? existing.target
      : config.monthlySalesTarget;
  byKey.set(nextKey, {
    monthKey: nextKey,
    label: labelForMonthKey(nextKey),
    target: carriedTarget,
    actual: existing?.actual ?? 0,
  });
  const nextHistory = [...byKey.values()].sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey),
  );
  const current = nextHistory.find((r) => r.monthKey === nextKey)!;
  return {
    ...config,
    salesMonthHistory: nextHistory,
    monthlySalesTarget: current.target,
    mtdSalesSeed: current.actual,
    monthLabel: current.label,
  };
}

/**
 * Drop settled tickets so the next open day does not double-count sales.
 * Keep unpaid `served` — Cashier still needs those bills after midnight.
 * (Sales helpers only count `paid`, so carried served won't inflate the new day.)
 */
export function pruneSettledOrders(orders: DemoOrder[]): DemoOrder[] {
  return orders.filter(
    (o) => o.status !== "paid" && o.status !== "cancelled",
  );
}

/**
 * After day-roll prunes paid/served/cancelled orders, clear seat links so
 * tables are not stuck on ghost orderIds (Owner cannot remove / Staff cannot seat).
 */
export function releaseTablesForOrders(
  tables: TableSeat[],
  orders: DemoOrder[],
): TableSeat[] {
  const live = new Set(orders.map((o) => o.id));
  let changed = false;
  const next = tables.map((t) => {
    if (!t.orderId || live.has(t.orderId)) return t;
    changed = true;
    return { ...t, status: "open" as const, orderId: undefined };
  });
  return changed ? next : tables;
}

/**
 * Drop finished / orphan kitchen cards so the next-day board stays lean.
 * - bumped tickets always go
 * - tickets whose order was pruned (paid/cancelled) go even if never bumped
 */
export function pruneBumpedKitchenTickets(
  tickets: KitchenTicket[],
  orders?: DemoOrder[],
): KitchenTicket[] {
  const liveOrderIds = orders ? new Set(orders.map((o) => o.id)) : null;
  const kept = tickets.filter((t) => {
    if (t.status === "bumped") return false;
    if (liveOrderIds && t.orderId && !liveOrderIds.has(t.orderId)) return false;
    return true;
  });
  return kept.length === tickets.length ? tickets : kept;
}

/** Year summary for Owner Cost UI (best month + 12 bars). */
export function yearSalesTargetSummary(
  config: CostTargetsConfig,
  liveCurrentActual: number,
  asOfDate = kathmanduDate(),
) {
  const currentKey = monthKeyFromDate(asOfDate);
  const year = yearFromMonthKey(currentKey);
  const history =
    config.salesMonthHistory?.filter(
      (r) => yearFromMonthKey(r.monthKey) === year,
    ) ?? emptyYearSalesHistory(year);
  const months = emptyYearSalesHistory(year).map((slot) => {
    const hit = history.find((r) => r.monthKey === slot.monthKey);
    const actual =
      slot.monthKey === currentKey
        ? liveCurrentActual
        : hit?.actual ?? 0;
    return {
      monthKey: slot.monthKey,
      label: slot.label,
      shortLabel: slot.label.split(" ")[0] ?? slot.label,
      target: hit?.target ?? (slot.monthKey === currentKey ? config.monthlySalesTarget : 0),
      actual,
      isCurrent: slot.monthKey === currentKey,
    };
  });
  const maxActual = Math.max(0, ...months.map((m) => m.actual));
  const best = months.reduce<(typeof months)[number] | null>((acc, m) => {
    if (m.actual <= 0) return acc;
    if (!acc || m.actual > acc.actual) return m;
    return acc;
  }, null);
  return { year, months, maxActual, best, currentKey };
}

/** Full bill math for cashier — menu prices only (no VAT). */
export function orderBillBreakdown(
  order: DemoOrder,
  menu: MenuItem[],
  // Kept for call-site compatibility; VAT is never applied.
  settings: OpsSettings,
): BillBreakdown {
  void settings;
  if (order.status === "cancelled") {
    return {
      lines: [],
      subtotal: 0,
      discountPct: 0,
      discountAmount: 0,
      vatPercent: 0,
      vatAmount: 0,
      tip: 0,
      total: 0,
    };
  }
  const lines = activeLines(order).map((l) => {
    const unitPrice = menu.find((m) => m.id === l.menuItemId)?.price ?? 0;
    return {
      name: l.name,
      qty: l.qty,
      unitPrice,
      lineTotal: +(unitPrice * l.qty).toFixed(2),
    };
  });
  const subtotal = lines.length
    ? lines.reduce((s, l) => s + l.lineTotal, 0)
    : order.total;
  const discountPct = order.discountPct ?? 0;
  const discountAmount = +((subtotal * discountPct) / 100).toFixed(2);
  const afterDiscount = subtotal - discountAmount;
  // Cafe bills use menu prices as-is — never add VAT.
  const tip = order.tip ?? 0;
  return {
    lines,
    subtotal: +subtotal.toFixed(2),
    discountPct,
    discountAmount,
    vatPercent: 0,
    vatAmount: 0,
    tip,
    total: +(afterDiscount + tip).toFixed(2),
  };
}

export function kitchenStatusLabel(status: DemoOrder["status"]): string {
  if (status === "new") return "Sent to kitchen";
  if (status === "preparing") return "Cooking";
  if (status === "ready") return "Ready to serve";
  if (status === "served") return "Served — ready to bill";
  if (status === "paid") return "Paid";
  if (status === "cancelled") return "Void";
  return status;
}

export type StockUsageLine = {
  menuItemId: string;
  qty: number;
  voided?: boolean;
};

/**
 * Stock qty used per SKU for order lines.
 * Prefers Owner Cost recipes (pack.stockSkuId × unitsPerDish / yieldQty);
 * falls back to menu recipe / stockSkuId.
 */
export function stockUsageForLines(
  menu: MenuItem[],
  lines: StockUsageLine[],
  packs: IngredientPack[] = [],
  costRecipes: DishCostRecipe[] = [],
): Map<string, number> {
  const usage = new Map<string, number>();
  const recipeByDish = new Map(
    costRecipes.map((r) => [r.menuItemId, r] as const),
  );
  const packById = new Map(packs.map((p) => [p.id, p] as const));
  const menuById = new Map(menu.map((m) => [m.id, m] as const));
  for (const line of lines) {
    if (line.voided) continue;
    const costRecipe = recipeByDish.get(line.menuItemId);
    if (costRecipe?.ingredients.length) {
      for (const ing of costRecipe.ingredients) {
        const pack = packById.get(ing.packId);
        if (!pack?.stockSkuId || !(pack.yieldQty > 0)) continue;
        const stockQty =
          (ing.unitsPerDish / pack.yieldQty) * line.qty;
        if (!(stockQty > 0)) continue;
        usage.set(
          pack.stockSkuId,
          (usage.get(pack.stockSkuId) ?? 0) + stockQty,
        );
      }
      // Cost recipe owns the dish — do not mix with menu recipe fallback.
      continue;
    }
    const item = menuById.get(line.menuItemId);
    const recipe = item?.recipe?.length
      ? item.recipe
      : item?.stockSkuId
        ? [{ skuId: item.stockSkuId, qty: 0.25 }]
        : [];
    for (const r of recipe) {
      usage.set(r.skuId, (usage.get(r.skuId) ?? 0) + r.qty * line.qty);
    }
  }
  return usage;
}

export function deductStockForLines(
  stock: StockItem[],
  menu: MenuItem[],
  lines: StockUsageLine[],
  packs: IngredientPack[] = [],
  costRecipes: DishCostRecipe[] = [],
): StockItem[] {
  const usage = stockUsageForLines(menu, lines, packs, costRecipes);
  return stock.map((row) => {
    const used = usage.get(row.id);
    if (!used) return row;
    return { ...row, qty: Math.max(0, +(row.qty - used).toFixed(2)) };
  });
}

/** Put ingredients back after a void (inverse of deduct). */
export function restoreStockForLines(
  stock: StockItem[],
  menu: MenuItem[],
  lines: StockUsageLine[],
  packs: IngredientPack[] = [],
  costRecipes: DishCostRecipe[] = [],
): StockItem[] {
  const usage = stockUsageForLines(menu, lines, packs, costRecipes);
  return stock.map((row) => {
    const used = usage.get(row.id);
    if (!used) return row;
    return { ...row, qty: +(row.qty + used).toFixed(2) };
  });
}

/**
 * Fill pack→stock links only when the field was never set.
 * Empty string means Owner explicitly unlinked — do not re-attach.
 */
export function withPackStockLinks(
  packs: IngredientPack[],
  stock: StockItem[],
  seedPacks: IngredientPack[] = seedIngredientPacks,
): IngredientPack[] {
  return packs.map((pack) => {
    if (Object.prototype.hasOwnProperty.call(pack, "stockSkuId")) {
      return pack;
    }
    const fromSeed = seedPacks.find((s) => s.id === pack.id);
    if (
      fromSeed?.stockSkuId &&
      stock.some((s) => s.id === fromSeed.stockSkuId)
    ) {
      return { ...pack, stockSkuId: fromSeed.stockSkuId };
    }
    const name = pack.name.toLowerCase();
    const byName = stock.find(
      (s) =>
        name.includes(s.name.toLowerCase()) ||
        s.name.toLowerCase().includes(name.split(" ")[0] ?? ""),
    );
    if (byName) return { ...pack, stockSkuId: byName.id };
    return { ...pack, stockSkuId: "" };
  });
}

/** Till sales — paid only. Served-but-unpaid stays on Cashier, not Dash cash. */
export function todaySale(orders: DemoOrder[], menu: MenuItem[] = seedMenuItems, settings: OpsSettings = { vatEnabled: false, vatPercent: 13 }) {
  return orders
    .filter((o) => o.status === "paid")
    .reduce((s, o) => s + orderPayableTotal(o, menu, settings), 0);
}

export function todayKharcha(expenses: Expense[], date = OPS_TODAY) {
  return expenses
    .filter((e) => e.date === date)
    .reduce((s, e) => s + e.amount, 0);
}

export function profitMarginPct(sale: number, kharcha: number): number {
  if (!sale) return 0;
  return +(((sale - kharcha) / sale) * 100).toFixed(1);
}

export function paySplit(
  orders: DemoOrder[],
  menu: MenuItem[] = seedMenuItems,
  settings: OpsSettings = { vatEnabled: false, vatPercent: 13 },
) {
  const split = { cash: 0, esewa: 0, khalti: 0 };
  for (const o of orders) {
    if (o.status !== "paid") continue;
    if (o.splits?.length) {
      for (const part of o.splits) {
        if (!part.paid) continue;
        const method =
          normalizePayMethod(part.payMethod ?? o.payMethod) ?? "cash";
        split[method] += part.amount;
      }
      continue;
    }
    const method = normalizePayMethod(o.payMethod) ?? "cash";
    split[method] += orderPayableTotal(o, menu, settings);
  }
  return split;
}

function buildSeedDayClose(): DayClose {
  return freshDayClose(OPS_TODAY);
}

/** Matches paySplit of seed paid/served orders (menu prices, no VAT). */
export const seedDayClose: DayClose = buildSeedDayClose();
