export interface HighlightItem {
  id: string;
  label: string;
  detail: string;
  icon: "volume_off" | "wifi" | "schedule";
}

export interface PillarItem {
  id: string;
  title: string;
  description: string;
  badge: string;
  icon: "library_books" | "desk" | "psychology";
}

export interface FeatureItem {
  id: string;
  title: string;
  description: string;
  metric: string;
  category: "Workspace" | "Environment" | "Infrastructure";
  icon:
    | "wifi"
    | "power"
    | "volume_off"
    | "wash"
    | "water_drop"
    | "ac_unit"
    | "videocam"
    | "chair";
}

export interface LibraryZone {
  id: "overview" | "silent-hall" | "dedicated-desks" | "connectivity" | "climate-security";
  label: string;
  shortLabel: string;
  badge: string;
  badgeColor: "cyan" | "pink" | "gold" | "purple";
  title: string;
  description: string;
  specs: { label: string; value: string }[];
  cameraPos: [number, number, number];
  targetPos: [number, number, number];
  markerPos?: [number, number, number];
}

export interface MembershipPlan {
  id: string;
  name: string;
  hours: string;
  price: string;
  tag: string;
  perks: string[];
}

export const HIGHLIGHTS: HighlightItem[] = [
  {
    id: "silent",
    label: "Silent Environment",
    detail: "Sub-25 dB acoustic reading hall",
    icon: "volume_off",
  },
  {
    id: "wifi",
    label: "High-Speed Wi-Fi",
    detail: "1 Gbps symmetrical fiber mesh",
    icon: "wifi",
  },
  {
    id: "open-daily",
    label: "Open Daily",
    detail: "6:00 AM – 11:30 PM every day",
    icon: "schedule",
  },
];

export const DEEP_WORK_PILLARS: PillarItem[] = [
  {
    id: "silent-study-hall",
    title: "Silent Study Hall",
    description:
      "Acoustic-treated reading rooms maintained at library-grade silence so your concentration stays unbroken from morning until night.",
    badge: "ACOUSTIC ZONE",
    icon: "library_books",
  },
  {
    id: "dedicated-desks",
    title: "Dedicated Desks",
    description:
      "Spacious individual workstations with personal power outlets, task lighting, and ergonomic seating for long study sessions.",
    badge: "64+ WORKSTATIONS",
    icon: "desk",
  },
  {
    id: "comfort-and-focus",
    title: "Comfort & Focus",
    description:
      "Climate-controlled interiors, reliable high-speed internet, and clean minimalist surroundings designed to reduce visual fatigue.",
    badge: "22°C CLIMATE",
    icon: "psychology",
  },
];

export const LIBRARY_FEATURES: FeatureItem[] = [
  {
    id: "wifi",
    title: "High-Speed Wi-Fi",
    description: "Reliable fiber internet for uninterrupted study",
    metric: "1 Gbps Fiber",
    category: "Infrastructure",
    icon: "wifi",
  },
  {
    id: "charging",
    title: "Charging Port",
    description: "Individual power & USB charging at every desk",
    metric: "AC + USB-C PD",
    category: "Workspace",
    icon: "power",
  },
  {
    id: "silent",
    title: "Silent Environment",
    description: "Strictly maintained quiet zone for deep concentration",
    metric: "< 25 dB Zone",
    category: "Environment",
    icon: "volume_off",
  },
  {
    id: "washroom",
    title: "Clean Washroom",
    description: "Hygienic and regularly maintained restrooms",
    metric: "Hourly Care",
    category: "Environment",
    icon: "wash",
  },
  {
    id: "water",
    title: "Drinking Water",
    description: "Purified cold and normal drinking water available",
    metric: "RO + UV Pure",
    category: "Environment",
    icon: "water_drop",
  },
  {
    id: "ac-hall",
    title: "AC Hall",
    description: "Fully air-conditioned study hall for year-round comfort",
    metric: "22°C Regulated",
    category: "Environment",
    icon: "ac_unit",
  },
  {
    id: "cctv",
    title: "CCTV Security",
    description: "24/7 CCTV surveillance for a safe study environment",
    metric: "24/7 Monitored",
    category: "Infrastructure",
    icon: "videocam",
  },
  {
    id: "seating",
    title: "Comfortable Seating",
    description: "Ergonomic chairs and spacious individual desks",
    metric: "90 cm Carrels",
    category: "Workspace",
    icon: "chair",
  },
];

export const LIBRARY_ZONES: LibraryZone[] = [
  {
    id: "overview",
    label: "Full Room Layout",
    shortLabel: "Full Hall",
    badge: "ARCHITECTURAL MODEL",
    badgeColor: "purple",
    title: "Vidya Library Room Floor Plan",
    description:
      "Enter through the main door with the billing counter on the left and a 3+3 double-sided table on the right. Moving forward: a continuous wall-side desk joins the billing counter to the far end on the left, 6 columns of 4+4 double-sided tables fill the right, paired with two doors and the end bathroom.",
    specs: [
      { label: "Entry Table", value: "3+3 Seats (6)" },
      { label: "Right Columns", value: "6 × (4+4 = 48)" },
      { label: "Left Wall Row", value: "10 Wall Seats" },
      { label: "Access & Restroom", value: "2 Doors + End Bath" },
    ],
    cameraPos: [14.5, 13.5, 16.5],
    targetPos: [0, 0.5, 0],
  },
  {
    id: "silent-hall",
    label: "Billing & Left Wall Row",
    shortLabel: "Billing & Left",
    badge: "LEFT WING",
    badgeColor: "cyan",
    title: "Billing Counter & Left-Wall Study Row",
    description:
      "Immediately on the left upon entering sits the reception billing counter. Joined seamlessly to it, a continuous study desk runs flush along the entire left wall all the way down to the rear bathroom partition.",
    specs: [
      { label: "Entry Left", value: "Billing Counter" },
      { label: "Connection", value: "Flush Join to Desk" },
      { label: "Wall Run", value: "Full Length to End" },
      { label: "Left Wall Seats", value: "10 Study Stations" },
    ],
    cameraPos: [-1.5, 7.2, 11.5],
    targetPos: [-5.1, 0.7, 1.5],
    markerPos: [-5.6, 2.3, 6.2],
  },
  {
    id: "dedicated-desks",
    label: "6 Columns & Entry Table",
    shortLabel: "6 Columns",
    badge: "RIGHT WING",
    badgeColor: "pink",
    title: "Entry 3+3 Table & 6 Double-Sided Columns",
    description:
      "On entering to the right sits a 3-seat double-sided table (3 seats each side). Moving forward along the right wing are 6 parallel columns, each a double-sided table with 4 seats per side (8 seats per column, 48 column seats total).",
    specs: [
      { label: "Front Right", value: "3+3 Seated Table" },
      { label: "Column Count", value: "6 Double Columns" },
      { label: "Per Column", value: "4 Seats Each Side" },
      { label: "Right Wing Total", value: "54 Seats" },
    ],
    cameraPos: [9.5, 8.0, 9.8],
    targetPos: [2.2, 0.6, 0.2],
    markerPos: [2.2, 2.2, 0.5],
  },
  {
    id: "connectivity",
    label: "Central Aisle & Two Doors",
    shortLabel: "Two Doors",
    badge: "CIRCULATION",
    badgeColor: "cyan",
    title: "Main Entrance, Second Door & Central Aisle",
    description:
      "Two framed doorways anchor room circulation—the main entrance door opening between the billing counter and entry table, and a second side/rear door—connected by a clear central corridor with overhead Wi-Fi and desk power.",
    specs: [
      { label: "Door 1", value: "Front Main Entrance" },
      { label: "Door 2", value: "Side / Rear Access" },
      { label: "Corridor Width", value: "Clear Center Aisle" },
      { label: "Desk Power", value: "100% Port Coverage" },
    ],
    cameraPos: [-2.2, 6.8, 13.8],
    targetPos: [-2.0, 0.8, 3.0],
    markerPos: [-2.5, 2.4, 9.5],
  },
  {
    id: "climate-security",
    label: "End Bathroom",
    shortLabel: "End Bathroom",
    badge: "REAR END",
    badgeColor: "gold",
    title: "End Bathroom & Rear Utilities",
    description:
      "Positioned across the far end of the study hall behind a sound-insulated partition wall, the end bathroom features enclosed cubicles, twin washbasins, vanity lighting, and dedicated ventilation.",
    specs: [
      { label: "Location", value: "Far End Partition" },
      { label: "Fixtures", value: "2 Stalls + 2 Basins" },
      { label: "Maintenance", value: "Hourly Sanitized" },
      { label: "Hall Climate", value: "22°C AC + CCTV" },
    ],
    cameraPos: [4.5, 7.6, -4.5],
    targetPos: [0, 0.8, -10.2],
    markerPos: [0, 2.4, -9.8],
  },
];

export const MEMBERSHIP_PLANS: MembershipPlan[] = [
  {
    id: "morning-shift",
    name: "Morning Focus",
    hours: "6:00 AM – 2:00 PM",
    price: "$49 / mo",
    tag: "EARLY BIRD",
    perks: ["Unreserved silent desk", "1 Gbps Wi-Fi & charging", "Purified water & AC"],
  },
  {
    id: "full-day",
    name: "Full-Day Scholar",
    hours: "6:00 AM – 11:30 PM",
    price: "$89 / mo",
    tag: "MOST POPULAR",
    perks: ["Reserved dedicated desk", "Personal storage locker", "All-day silent hall access"],
  },
  {
    id: "night-owl",
    name: "Twilight & Evening",
    hours: "2:00 PM – 11:30 PM",
    price: "$59 / mo",
    tag: "DEEP NIGHT",
    perks: ["Silent hall workstation", "Personal task lamp & power", "24/7 CCTV secured campus"],
  },
];

export const CONTACT_INFO = {
  phoneDisplay: "+91 9044507176",
  phoneHref: "tel:+919044507176",
  email: "dablu.k52@gmail.com",
  emailHref: "dablu.k52@gmail.com",
  addressLine1: "632/p001 vimal nagar,kishori lal chauraha",
  addressLine2: "",
  branchName: "Vidya Library Main Branch",
  shortAddress: "kishori lal chauraha",
  mapsUrl: "https://maps.app.goo.gl/8ZdWkFjnAqftnbwS9",
};
