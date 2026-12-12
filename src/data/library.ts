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
    badge: "45 WORKSTATIONS",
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
      "Enter through the main door with the billing counter on the left and a 2+2 (4-seat) table on the right front (Seats 1–4). Moving forward: 5 rows of 3+3 fill the right side up to Seat 34 with the back gate between the second-to-last and last row, Seats 35–45 line the left wall down to the single left-side bathroom.",
    specs: [
      { label: "Total Capacity", value: "45 Seats (1–45)" },
      { label: "Right Side", value: "Seats 1–34 (6 Rows)" },
      { label: "Left Wall Side", value: "Seats 35–45 (11)" },
      { label: "Back Gate", value: "Between Row 5 & 6" },
    ],
    cameraPos: [14.5, 13.5, 16.5],
    targetPos: [0, 0.5, 0],
  },
  {
    id: "silent-hall",
    label: "Billing & Left Side Seats (35–45)",
    shortLabel: "Billing & Left",
    badge: "LEFT WING",
    badgeColor: "cyan",
    title: "Billing Counter & Left-Side Seats (35–45)",
    description:
      "Immediately on the left upon entering sits the reception billing counter. Joined seamlessly to it, a continuous single-row desk with Seats 35–45 runs flush along the entire left wall down to the left-side bathroom.",
    specs: [
      { label: "Entry Left", value: "Billing Counter" },
      { label: "Connection", value: "Flush Join to Row" },
      { label: "Wall Run", value: "Full Length to Bath" },
      { label: "Left Side", value: "Seats 35–45 (11)" },
    ],
    cameraPos: [-1.5, 7.2, 11.5],
    targetPos: [-5.1, 0.7, 1.5],
    markerPos: [-5.6, 2.3, 6.2],
  },
  {
    id: "dedicated-desks",
    label: "Right Side Seats (1–34)",
    shortLabel: "Right (1–34)",
    badge: "RIGHT WING",
    badgeColor: "pink",
    title: "Right Wing Rows — Seats 1 to 34",
    description:
      "Starting from the main door, Row 1 holds Seats 1–4 (2+2). Moving forward along the right wall are 5 more rows of 3+3 (6 seats each, Seats 5–34), with the back gate positioned between the second-to-last and last row.",
    specs: [
      { label: "Right Front Row", value: "Seats 1–4 (2+2)" },
      { label: "Other 5 Rows", value: "Seats 5–34 (3+3)" },
      { label: "Right Wing Total", value: "34 Seats" },
      { label: "Wall Fit", value: "Flush to Right Wall" },
    ],
    cameraPos: [10.8, 8.2, 10.5],
    targetPos: [4.6, 0.6, 0.2],
    markerPos: [4.6, 2.2, 0.5],
  },
  {
    id: "connectivity",
    label: "Main Door & Back Gate",
    shortLabel: "Gates & Aisle",
    badge: "CIRCULATION",
    badgeColor: "cyan",
    title: "Main Entrance Door & Back Gate",
    description:
      "Two framed doorways serve the hall: the main entrance door at the front between the billing counter and Seats 1–4, and the back gate on the right wall opening cleanly between the second-to-last row and the last row.",
    specs: [
      { label: "Main Gate", value: "Front Entrance" },
      { label: "Back Gate", value: "Between Row 5 & 6" },
      { label: "Center Aisle", value: "Clear Walkway" },
      { label: "Desk Power", value: "100% Port Coverage" },
    ],
    cameraPos: [10.5, 6.5, -5.0],
    targetPos: [3.2, 0.8, -5.0],
    markerPos: [5.9, 2.3, -5.0],
  },
  {
    id: "climate-security",
    label: "Left-Side Bathroom",
    shortLabel: "Bathroom",
    badge: "LEFT END",
    badgeColor: "gold",
    title: "Single Left-Side Bathroom",
    description:
      "Only one enclosed bathroom located on the left side at the far end. Stepping through the bathroom gate reveals a hand wash basin mounted on the left wall just inside the door and one western chair toilet seat.",
    specs: [
      { label: "Location", value: "Far Left Side Only" },
      { label: "Wash Basin", value: "Left Wall After Gate" },
      { label: "Toilet", value: "1 Chair Toilet Seat" },
      { label: "Hall Cooling", value: "2 Split AC Units" },
    ],
    cameraPos: [-0.2, 6.8, -5.8],
    targetPos: [-4.8, 0.7, -10.6],
    markerPos: [-4.4, 2.3, -10.3],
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
    perks: ["Reserved dedicated desk", "All-day silent hall access"],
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
