/** 9-hole layout. Yellow dots mark tee (start) and basket (stop). */

// Basket size relative to a regulation target. The 3D model (world.js) and the
// catch zones (game.js) both scale by this, so what you see is what catches.
export const BASKET_SCALE = 1.15;

export const PARK = { minX: -165, maxX: 165, minZ: -530, maxZ: 860 };

/** Central lot from the aerial — holes wrap around it. */
export const PARKING = { x0: 4, x1: 54, z0: -20, z1: 38 };

export const LAKE = { x: 138, z: -10, rx: 16, rz: 14 };

/** Small garden ponds on the tropical course. */
export const GARDEN_PONDS = [
  { x: 9, z: -257, rx: 14, rz: 5.5 },
  { x: 70, z: -307, rx: 8, rz: 13 },
];

/** Ponds on the Maple Hill course: the signature Sapphire Pond and Barn Pond Inlet. */
export const MAPLE_HILL_PONDS = [
  { x: 42, z: 336, rx: 24, rz: 17 }, // Sapphire Pond (water carry on hole 4)
  { x: 48, z: 176, rx: 16, rz: 13 }, // Barn Pond Inlet (borders holes 8 & 9)
];

/** Emerald-turquoise desert canyon pools on Base Camp Moab. */
export const MOAB_POOLS = [
  { x: -38, z: 615, rx: 18, rz: 12 }, // Canyon Oasis Pool (borders holes 8 & 9)
  { x: 56, z: 710, rx: 22, rz: 14 },  // Colorado River Pool (water carry on hole 5)
];

/** Retention swamp on the far side of holes 5–7. */
export const SWAMPS = [
  { x: 132, z: 8, rx: 20, rz: 32 },
  { x: 128, z: 62, rx: 16, rz: 22 },
];

export const PUMPKIN_HILLS = [
  {
    num: 1,
    name: 'Oak Meadow',
    par: 4,
    tee: [-19, 0, -42],
    basket: [-78, 0, 70],
    fairway: 25,
    moss: 0.45,
    blurb: 'Wide-open meadow · oaks frame the basket',
  },
  {
    num: 2,
    name: 'Long Straight',
    par: 3,
    tee: [-43.5, 0, 71.5],
    basket: [-82, 0, -48],
    fairway: 13,
    moss: 0.7,
    blurb: 'Long oak corridor · brush on the left',
  },
  {
    num: 3,
    name: 'Guarded',
    par: 3,
    tee: [-59.5, 0, -33],
    basket: [-10, 0, -97],
    fairway: 10,
    moss: 0.4,
    blurb: 'Short and straight · trees protect the basket',
  },
  {
    num: 4,
    name: 'Hyzer Lane',
    par: 3,
    tee: [-4.5, 0, -69.5],
    basket: [80, 0, -70],
    fairway: 13,
    moss: 0.45,
    blurb: 'Easy RHBH hyzer along the south woods',
  },
  {
    num: 5,
    name: 'Spanish Moss',
    par: 3,
    tee: [60, 0, -51],
    basket: [106, 0, 10],
    fairway: 8,
    moss: 0.95,
    blurb: 'Anny line · swamp right',
  },
  {
    num: 6,
    name: 'Low Ceiling',
    par: 3,
    tee: [98.5, 0, 34.5],
    basket: [42, 0, 96],
    fairway: 7,
    moss: 0.7,
    blurb: 'Low branches · tunnel out to the northwest clearing',
  },
  {
    num: 7,
    name: 'Swamp Line',
    par: 3,
    tee: [68, 0, 87],
    basket: [124, 0, 124],
    fairway: 11,
    moss: 0.5,
    blurb: 'High northern meadow drive framing the retention forest',
  },
  {
    num: 8,
    name: 'The Tunnel',
    par: 3,
    tee: [129.5, 0, 97],
    basket: [68, 0, 48],
    fairway: 5.5,
    moss: 0.9,
    blurb: 'Short ace run · laser-tight tunnel cutting south',
  },
  {
    num: 9,
    name: 'The Finisher',
    par: 3,
    tee: [92, 0, 40],
    basket: [-2, 0, -36],
    fairway: 20,
    moss: 0.2,
    blurb: 'Open finish back to the lot · one tree, then the pin',
  },
];

export const GARGOYLE_GARDEN = [
  { num: 1, name: 'Fern Gate', par: 3, tee: [-112, 0, -258], basket: [-42, 0, -246], fairway: 10, moss: 0.25, theme: 'tropical', blurb: 'Open lava meadow · ferns guard both sides' },
  { num: 2, name: 'Garden Water', par: 3, tee: [-18.5, 0, -231.5], basket: [42, 0, -274], fairway: 8, moss: 0.25, theme: 'tropical', blurb: 'Shape the drive past the long garden pond' },
  { num: 3, name: 'ʻŌhiʻa Rise', par: 3, tee: [69.5, 0, -270], basket: [112, 0, -332], fairway: 7, moss: 0.2, theme: 'tropical', blurb: 'Uphill tunnel · thin trunks crowd the landing zone' },
  { num: 4, name: 'The Wreck', par: 3, tee: [113, 0, -359.5], basket: [48, 0, -389], fairway: 9, moss: 0.15, theme: 'tropical', landmark: 'wreck', blurb: 'Hyzer into the clearing · basket sits beside the old island wreck' },
  { num: 5, name: 'Rainforest Needle', par: 3, tee: [40.5, 0, -415.5], basket: [-27, 0, -435], fairway: 4.8, moss: 0.35, theme: 'tropical', surface: 'leaf', blurb: 'Tightest gap on the course · stay arrow-straight' },
  { num: 6, name: 'Hāpuʻu Bend', par: 3, tee: [-47.5, 0, -454], corner: [-83, 0, -432], basket: [-108, 0, -398], fairway: 6.5, moss: 0.3, theme: 'tropical', blurb: 'Fern-lined dogleg · late finish to the left' },
  { num: 7, name: 'Canopy Gap', par: 3, tee: [-127.5, 0, -378.5], basket: [-86, 0, -335], fairway: 6, moss: 0.25, theme: 'tropical', teePad: [2.2, 4.2], blurb: 'Low canopy from the turf tee · trust the center seam' },
  { num: 8, name: 'Lava Window', par: 3, tee: [-70.5, 0, -312], basket: [-18, 0, -343], fairway: 5.5, moss: 0.15, theme: 'tropical', blurb: 'Short technical window · black rock catches skips' },
  { num: 9, name: 'Gargoyle', par: 4, tee: [5.5, 0, -328.5], corner: [-53, 0, -301], basket: [-101, 0, -270], fairway: 9, moss: 0.2, theme: 'tropical', blurb: 'Two-stage finishing hole · emerge into the fern meadow' },
];

/** Maple Hill Championship Course (Leicester, MA) — World #1 rated disc golf course */
export const MAPLE_HILL = [
  {
    num: 1,
    name: 'Pond Launch',
    par: 4,
    tee: [-18, 0, 150],
    basket: [-82, 0, 240],
    fairway: 14,
    theme: 'maple',
    blurb: 'Elevated launch past the sap grove to the open pine flat',
  },
  {
    num: 2,
    name: 'Sap House Alley',
    par: 3,
    tee: [-86.5, 0, 267.5],
    basket: [-42, 0, 335],
    fairway: 7.5,
    theme: 'maple',
    landmark: 'saphouse',
    blurb: 'Tight sugar maple tunnel skimming past the rustic sap house',
  },
  {
    num: 3,
    name: 'Stone Wall Gap',
    par: 3,
    tee: [-32, 0, 361],
    basket: [58, 0, 375],
    fairway: 9,
    theme: 'maple',
    blurb: 'Punch through the colonial fieldstone wall into conifer rows',
  },
  {
    num: 4,
    name: 'Sapphire Pond Carry',
    par: 3,
    tee: [78.5, 0, 353.5],
    basket: [12, 0, 310],
    fairway: 12,
    theme: 'maple',
    blurb: 'Iconic water carry straight across sapphire pond to granite bank',
  },
  {
    num: 5,
    name: 'Christmas Tree Maze',
    par: 3,
    tee: [8.5, 0, 282.5],
    basket: [-42, 0, 270],
    fairway: 6.8,
    theme: 'maple',
    blurb: 'Shape a tight laser between sculpted spruce and fir tree farm lanes',
  },
  {
    num: 6,
    name: 'Granite Ridge',
    par: 3,
    tee: [-42, 0, 242.5],
    basket: [-112, 0, 192],
    fairway: 8.5,
    theme: 'maple',
    blurb: 'Uphill push along the weathered granite ridge framed by autumn maples',
  },
  {
    num: 7,
    name: 'The Old Orchard',
    par: 3,
    tee: [-108.5, 0, 164.5],
    basket: [-49, 0, 146],
    fairway: 9,
    theme: 'maple',
    blurb: 'Low maple ceiling · smooth sweeping hyzer into the shaded clearing',
  },
  {
    num: 8,
    name: 'The Eight',
    par: 4,
    tee: [-22, 0, 133],
    corner: [35, 0, 185],
    basket: [96, 0, 215],
    fairway: 11,
    theme: 'maple',
    blurb: 'The legendary dogleg right wrapping the stone wall and pond edge',
  },
  {
    num: 9,
    name: 'Red Barn Finale',
    par: 4,
    tee: [83, 0, 239.5],
    basket: [10, 0, 172],
    fairway: 15,
    theme: 'maple',
    landmark: 'barn',
    blurb: 'Championship finish toward the world-famous Maple Hill Red Barn',
  },
];

/** Base Camp Adventure Course (Moab, Utah) — Navajo sandstone canyons, natural arches, and desert river oases */
export const MOAB_CANYON = [
  {
    num: 1,
    name: 'Navajo Arch',
    par: 3,
    tee: [-34, 0, 524],
    basket: [-104, 0, 566],
    basketY: 0,
    fairway: 10.5,
    theme: 'moab',
    surface: 'sandstone',
    landmark: 'arch',
    blurb: 'Drive across red slickrock straight through the Navajo arch',
  },
  {
    num: 2,
    name: 'Slickrock Ledge',
    par: 3,
    tee: [-122, 0, 587.5],
    basket: [-114, 0, 678],
    fairway: 9.0,
    theme: 'moab',
    surface: 'sandstone',
    blurb: 'Long canyon shelf · fast slickrock skips feed toward the pin',
  },
  {
    num: 3,
    name: 'Turret Pedestal',
    par: 3,
    tee: [-94.5, 0, 697.5],
    basket: [-88, 0, 765],
    fairway: 7.5,
    theme: 'moab',
    surface: 'sandstone',
    landmark: 'pedestal',
    blurb: 'Touch speed control · ground pin framed by a red-rock turret outcrop',
  },
  {
    num: 4,
    name: 'Painted Arroyo',
    par: 4,
    tee: [-64, 0, 778.5],
    corner: [2, 0, 796],
    basket: [68, 0, 772],
    fairway: 11.5,
    theme: 'moab',
    surface: 'sand',
    blurb: 'Sweeping dogleg right down the sandy northern desert wash',
  },
  {
    num: 5,
    name: 'Colorado Crossing',
    par: 3,
    tee: [77, 0, 746],
    basket: [46, 0, 671],
    fairway: 12.5,
    theme: 'moab',
    blurb: 'Signature carry across the emerald Colorado River oasis pool',
  },
  {
    num: 6,
    name: 'Slot Canyon Needle',
    par: 3,
    tee: [73.5, 0, 670.5],
    basket: [112, 0, 626],
    fairway: 6.0,
    theme: 'moab',
    surface: 'sandstone',
    blurb: 'Short ace run · thread a laser gap between red-rock fins',
  },
  {
    num: 7,
    name: 'Hurrah Shelf',
    par: 3,
    tee: [121, 0, 600],
    basket: [94, 0, 519],
    fairway: 9.5,
    theme: 'moab',
    surface: 'sandstone',
    blurb: 'High RHBH hyzer gliding down the sunlit eastern canyon rim',
  },
  {
    num: 8,
    name: 'Anticline Wash',
    par: 4,
    tee: [66.5, 0, 514],
    corner: [14, 0, 542],
    basket: [-2, 0, 606],
    fairway: 11.0,
    theme: 'moab',
    surface: 'sand',
    blurb: 'Two-stage desert wash dogleg curving toward the oasis rim',
  },
  {
    num: 9,
    name: 'Cathedral Buttes',
    par: 3,
    tee: [-18, 0, 628.5],
    basket: [-22, 0, 718],
    fairway: 13.5,
    theme: 'moab',
    surface: 'sandstone',
    landmark: 'butte',
    blurb: 'Grand canyon finish framed by twin cathedral red-rock spires',
  },
];

/**
 * Four valley/forest courses built in their own regions beside the main park.
 * Each region carries its own out-of-bounds box and water.
 */
export const PARK_ZONES = [
  { course: 'echo', minX: 434, maxX: 696, minZ: -496, maxZ: -84 },
  { course: 'milo', minX: 434, maxX: 690, minZ: 4, maxZ: 436 },
  { course: 'turtle', minX: -696, maxX: -434, minZ: -496, maxZ: -84 },
  { course: 'brook', minX: -696, maxX: -434, minZ: 4, maxZ: 436 },
];

const ECHO_CREEK = [];
for (let x = 448; x <= 684; x += 18) {
  ECHO_CREEK.push({ course: 'echo', kind: 'creek', x, z: Math.round(-292 + 22 * Math.sin((x - 440) / 38)), rx: 13, rz: 5 });
}

/** Water for the four regional courses. kind: creek | river | pond | bayou. */
export const REGION_WATER = [
  ...ECHO_CREEK,
  { course: 'echo', kind: 'pond', x: 610, z: -430, rx: 15, rz: 10 },
  { course: 'milo', kind: 'river', x: 706, z: 220, rx: 22, rz: 250 },
  { course: 'milo', kind: 'pond', x: 540, z: 260, rx: 15, rz: 11 },
  { course: 'turtle', kind: 'bayou', x: -565, z: -205, rx: 24, rz: 13 },
  { course: 'turtle', kind: 'bayou', x: -480, z: -370, rx: 14, rz: 19 },
  { course: 'turtle', kind: 'bayou', x: -645, z: -320, rx: 13, rz: 18 },
  { course: 'turtle', kind: 'bayou', x: -585, z: -440, rx: 19, rz: 10 },
  { course: 'turtle', kind: 'bayou', x: -520, z: -290, rx: 10, rz: 8 },
  { course: 'brook', kind: 'pond', x: -575, z: 215, rx: 12, rz: 9 },
];

/** Echo Valley — creek-cut hardwood valley under limestone bluffs. */
export const ECHO_VALLEY = [
  { num: 1, name: 'Valley Gate', par: 3, tee: [470, 0, -120], basket: [498, 0, -199], fairway: 11, theme: 'echo', blurb: 'Open drive down onto the valley floor' },
  { num: 2, name: 'Echo Creek', par: 3, tee: [527, 0, -227.5], basket: [510, 0, -329], fairway: 7.5, theme: 'echo', blurb: 'Full carry over the creek to a shelf green' },
  { num: 3, name: 'Bluff Line', par: 4, tee: [473.5, 0, -332.5], corner: [456.5, 0, -389], basket: [477, 0, -450], fairway: 7, theme: 'echo', blurb: 'Hug the limestone bluff, then turn it right' },
  { num: 4, name: 'Sycamore Run', par: 3, tee: [493, 0, -427.5], basket: [556, 0, -431], fairway: 8, theme: 'echo', blurb: 'Flat line under white sycamore limbs' },
  { num: 5, name: 'Ridge Shot', par: 3, tee: [545.5, 0, -394], basket: [570, 0, -343], fairway: 7, theme: 'echo', blurb: 'Short and tight · the ridge kicks long misses away' },
  { num: 6, name: 'Footbridge', par: 3, tee: [552, 0, -314], basket: [558, 0, -218], fairway: 7.5, theme: 'echo', blurb: 'Second creek crossing · the bridge is not in play' },
  { num: 7, name: 'Long Holler', par: 4, tee: [598, 0, -212.5], basket: [664, 0, -109], fairway: 10.5, theme: 'echo', blurb: 'Two good shots up the hollow to the upper meadow' },
  { num: 8, name: "Hawk's Rest", par: 3, tee: [631, 0, -106.5], basket: [587, 0, -139], fairway: 11, theme: 'echo', blurb: 'Gentle hyzer from the high tee' },
  { num: 9, name: 'Last Echo', par: 3, tee: [563, 0, -117], basket: [504, 0, -112], fairway: 8, theme: 'echo', blurb: 'Finish across the meadow back to the gate' },
];

/** Milo McIver — big Douglas firs and open meadows above the river. */
export const MILO_MCIVER = [
  { num: 1, name: 'Riverbend', par: 3, tee: [470, 0, 30], basket: [486, 0, 123], fairway: 10, theme: 'milo', blurb: 'Warm-up bomb into the first meadow' },
  { num: 2, name: 'Meadow Run', par: 4, tee: [483.5, 0, 161.5], basket: [458, 0, 314], fairway: 10.5, theme: 'milo', blurb: 'Long, open, and all arm · fir line on the left' },
  { num: 3, name: 'Fir Gate', par: 3, tee: [485, 0, 339.5], basket: [571, 0, 399], fairway: 14, theme: 'milo', blurb: 'Thread the gap between two giant Douglas firs' },
  { num: 4, name: 'Hatchery', par: 3, tee: [606, 0, 388], basket: [614, 0, 310], fairway: 14.5, theme: 'milo', blurb: 'Downhill drive toward the river flats' },
  { num: 5, name: 'The Big Turn', par: 4, tee: [582, 0, 325], corner: [523, 0, 273], basket: [516, 0, 212], fairway: 14.5, theme: 'milo', blurb: 'Dogleg left past the meadow pond' },
  { num: 6, name: 'Douglas Gap', par: 3, tee: [528, 0, 177], basket: [577, 0, 115], fairway: 12.5, theme: 'milo', blurb: 'Hyzer down the fir corridor' },
  { num: 7, name: 'High Meadow', par: 3, tee: [590, 0, 143], basket: [597, 0, 234], fairway: 14.5, theme: 'milo', blurb: 'Open shot · the river wind is the hazard' },
  { num: 8, name: 'Long Meadow', par: 4, tee: [626.5, 0, 221], basket: [626, 0, 66], fairway: 15, theme: 'milo', blurb: 'Longest hole in the valley · river OB right' },
  { num: 9, name: 'Riverbank', par: 3, tee: [597.5, 0, 44.5], basket: [506, 0, 48], fairway: 10.5, theme: 'milo', blurb: 'Big finish back toward the first tee' },
];

/** Turtle Bayou — cypress, Spanish moss, and black-water carries. */
export const TURTLE_BAYOU = [
  { num: 1, name: 'Boat Ramp', par: 3, tee: [-470, 0, -120], basket: [-515, 0, -163], fairway: 7.5, moss: 0.8, theme: 'bayou', blurb: 'Short opener under mossy cypress' },
  { num: 2, name: 'Gator Carry', par: 3, tee: [-524, 0, -190.5], basket: [-614, 0, -229], fairway: 9, moss: 0.8, theme: 'bayou', blurb: 'All carry over the big bayou · no bailout' },
  { num: 3, name: 'Cypress Knees', par: 3, tee: [-624, 0, -200.5], basket: [-644, 0, -144], fairway: 8, moss: 0.85, theme: 'bayou', blurb: 'Knees and roots wait for anything short' },
  { num: 4, name: 'Heron Bend', par: 4, tee: [-657.5, 0, -176.5], corner: [-649.5, 0, -250], basket: [-617, 0, -296], fairway: 10, moss: 0.8, theme: 'bayou', blurb: 'Dogleg left along the slough' },
  { num: 5, name: 'Snapping Turtle', par: 3, tee: [-603, 0, -322.5], basket: [-640, 0, -405], fairway: 8, moss: 0.8, theme: 'bayou', blurb: 'Water lurks left the whole way' },
  { num: 6, name: 'Lily Pads', par: 3, tee: [-618.5, 0, -434], basket: [-549, 0, -458], fairway: 10.5, moss: 0.75, theme: 'bayou', blurb: 'Carry the lily pond to a peninsula green' },
  { num: 7, name: 'Mudflat', par: 3, tee: [-513, 0, -446.5], basket: [-497, 0, -388], fairway: 8.5, moss: 0.8, theme: 'bayou', blurb: 'Soft ground · the disc sits where it lands' },
  { num: 8, name: 'Long Bayou', par: 4, tee: [-522.5, 0, -368.5], basket: [-516, 0, -242], fairway: 8.5, moss: 0.85, theme: 'bayou', blurb: 'Lay up short of the water, then attack' },
  { num: 9, name: 'Back Porch', par: 3, tee: [-491, 0, -229.5], basket: [-457, 0, -168], fairway: 10.5, moss: 0.75, theme: 'bayou', blurb: 'Easy finish to the bait shop porch' },
];

/** Brooktrails — tight lines through old-growth redwoods. */
export const BROOKTRAILS = [
  { num: 1, name: 'Cathedral', par: 3, tee: [-470, 0, 30], basket: [-466, 0, 107], fairway: 6, theme: 'redwood', surface: 'leaf', blurb: 'Straight up the aisle between giant redwoods' },
  { num: 2, name: 'Fern Hollow', par: 3, tee: [-495, 0, 121], basket: [-532, 0, 178], fairway: 6, theme: 'redwood', blurb: 'Low ceiling · keep it under the canopy' },
  { num: 3, name: 'Ridge Tunnel', par: 3, tee: [-527.5, 0, 207], basket: [-540, 0, 290], fairway: 6, theme: 'redwood', surface: 'leaf', blurb: 'Long tunnel past the fairy pool' },
  { num: 4, name: "Needle's Eye", par: 3, tee: [-530, 0, 316], basket: [-528, 0, 372], fairway: 5.5, theme: 'redwood', blurb: 'Tightest gap in the grove' },
  { num: 5, name: 'Switchback', par: 4, tee: [-565.5, 0, 378], corner: [-623.5, 0, 352.5], basket: [-648, 0, 311], fairway: 6, theme: 'redwood', blurb: 'Two-shot dogleg down the old logging road' },
  { num: 6, name: 'Burl', par: 3, tee: [-665.5, 0, 286.5], basket: [-669, 0, 240], fairway: 6.5, theme: 'redwood', surface: 'leaf', blurb: 'Short putt-and-pray past the burl stump' },
  { num: 7, name: 'Fog Gap', par: 3, tee: [-640.5, 0, 233.5], basket: [-623, 0, 168], fairway: 6, theme: 'redwood', blurb: 'Turnover through the fog line' },
  { num: 8, name: 'Old Growth', par: 3, tee: [-594, 0, 163], basket: [-571, 0, 88], fairway: 6.5, theme: 'redwood', surface: 'leaf', blurb: 'Biggest trees on the course frame the pin' },
  { num: 9, name: 'Trailhead', par: 3, tee: [-544.5, 0, 63.5], basket: [-514, 0, 33], fairway: 7, theme: 'redwood', blurb: 'Short finish back out to the trailhead' },
];

export const COURSES = {
  pumpkin: {
    id: 'pumpkin',
    name: 'Pumpkin Hills',
    location: 'Florida',
    blurb: 'Live-oak meadows, Spanish moss tunnels, and cypress swamps',
    holes: PUMPKIN_HILLS,
  },
  gargoyle: {
    id: 'gargoyle',
    name: "Gargoyle's Garden",
    location: 'Hawaiʻi',
    blurb: 'Volcanic basalt lava rock, giant tree ferns, and rainforest gaps',
    holes: GARGOYLE_GARDEN,
  },
  maple: {
    id: 'maple',
    name: 'Maple Hill',
    location: 'Leicester, MA',
    blurb: 'Iconic autumn sugar maples, fieldstone walls, and Sapphire Pond',
    holes: MAPLE_HILL,
  },
  moab: {
    id: 'moab',
    name: 'Base Camp Moab',
    location: 'Moab, Utah',
    blurb: 'Sculpted red-rock canyons, natural arches, and desert river carries',
    holes: MOAB_CANYON,
  },
  echo: {
    id: 'echo',
    name: 'Echo Valley',
    location: 'Creek valley',
    blurb: 'Hardwood valley floor, limestone bluffs, and a winding creek',
    holes: ECHO_VALLEY,
    region: true,
  },
  milo: {
    id: 'milo',
    name: 'Milo McIver',
    location: 'Estacada, Oregon',
    blurb: 'Towering Douglas firs, huge meadows, and the river on your right',
    holes: MILO_MCIVER,
    region: true,
  },
  turtle: {
    id: 'turtle',
    name: 'Turtle Bayou',
    location: 'Bayou country',
    blurb: 'Mossy cypress, black-water carries, and soft mudflats',
    holes: TURTLE_BAYOU,
    region: true,
  },
  brook: {
    id: 'brook',
    name: 'Brooktrails',
    location: 'Willits, California',
    blurb: 'Tight technical lines through old-growth redwoods',
    holes: BROOKTRAILS,
    region: true,
  },
};

for (const [key, c] of Object.entries(COURSES)) {
  for (const h of c.holes) {
    h.course = key;
    if (c.region) h.region = true;
  }
}

export const HOLES = PUMPKIN_HILLS;
export const ALL_HOLES = [
  ...PUMPKIN_HILLS,
  ...GARGOYLE_GARDEN,
  ...MAPLE_HILL,
  ...MOAB_CANYON,
  ...ECHO_VALLEY,
  ...MILO_MCIVER,
  ...TURTLE_BAYOU,
  ...BROOKTRAILS,
];

export function holePath(h) {
  if (h._path) return h._path;
  const p = h.corner ? [h.tee, h.corner, h.basket] : [h.tee, h.basket];
  h._path = p;
  return p;
}

export function holeDistance(h) {
  return Math.hypot(h.basket[0] - h.tee[0], h.basket[2] - h.tee[2]);
}

export function holeYaw(h, from) {
  const ox = from ? from.x : h.tee[0];
  const oz = from ? from.z : h.tee[2];
  const useCorner = !from && h.corner;
  const tx = useCorner ? h.corner[0] : h.basket[0];
  const tz = useCorner ? h.corner[2] : h.basket[2];
  return Math.atan2(tx - ox, tz - oz);
}

/**
 * Target the dogleg corner only while it is genuinely ahead of the lie.
 * Once the player reaches the second leg—or gets within approach range—the
 * basket becomes the target, preventing the next stance from facing backward.
 */
export function holeAimPoint(h, from) {
  const basket = { x: h.basket[0], z: h.basket[2] };
  if (!h.corner) return basket;

  const basketDist = Math.hypot(basket.x - from.x, basket.z - from.z);
  if (basketDist < 30) return basket;

  const cx = h.corner[0];
  const cz = h.corner[2];
  const legX = basket.x - cx;
  const legZ = basket.z - cz;
  const legLen = Math.hypot(legX, legZ) || 1;
  const progressPastCorner = ((from.x - cx) * legX + (from.z - cz) * legZ) / legLen;
  const toCorner = Math.hypot(cx - from.x, cz - from.z);

  return progressPastCorner < -4 && toCorner > 16
    ? { x: cx, z: cz }
    : basket;
}

// Pre-indexed water buckets with AABBs & reciprocal radii for O(1)-ish water rejection
function compileWaterBucket(list) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const items = list.map((p) => {
    if (p.x - p.rx < minX) minX = p.x - p.rx;
    if (p.x + p.rx > maxX) maxX = p.x + p.rx;
    if (p.z - p.rz < minZ) minZ = p.z - p.rz;
    if (p.z + p.rz > maxZ) maxZ = p.z + p.rz;
    return { x: p.x, z: p.z, invRx: 1 / p.rx, invRz: 1 / p.rz };
  });
  return { minX, maxX, minZ, maxZ, items };
}

function hitWaterBucket(b, x, z) {
  if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;
  const items = b.items;
  for (let i = 0; i < items.length; i++) {
    const p = items[i];
    const dx = (x - p.x) * p.invRx;
    const dz = (z - p.z) * p.invRz;
    if (dx * dx + dz * dz < 1) return true;
  }
  return false;
}

const WATER_PUMPKIN = compileWaterBucket([LAKE, ...SWAMPS]);
const WATER_GARDEN = compileWaterBucket(GARDEN_PONDS);
const WATER_MAPLE = compileWaterBucket(MAPLE_HILL_PONDS);
const WATER_MOAB = compileWaterBucket(MOAB_POOLS);
const WATER_REGIONS = (() => {
  const byCourse = new Map();
  for (const p of REGION_WATER) {
    const k = p.course || 'other';
    if (!byCourse.has(k)) byCourse.set(k, []);
    byCourse.get(k).push(p);
  }
  return [...byCourse.values()].map(compileWaterBucket);
})();

export function isInWater(x, z) {
  if (x >= -170 && x <= 170) {
    if (z < -170) return hitWaterBucket(WATER_GARDEN, x, z);
    if (z <= 120) return hitWaterBucket(WATER_PUMPKIN, x, z);
    if (z <= 420) return hitWaterBucket(WATER_MAPLE, x, z);
    return hitWaterBucket(WATER_MOAB, x, z);
  }
  for (let i = 0; i < WATER_REGIONS.length; i++) {
    if (hitWaterBucket(WATER_REGIONS[i], x, z)) return true;
  }
  return false;
}

// Every paved area (the lot and its paths) sits inside this box, so most
// lookups can skip the per-hole tee/basket exclusions entirely.
const PAVEMENT_BOUNDS = { minX: -54, maxX: 58, minZ: -84, maxZ: 52 };

const PAVED_PATHS = [
  [-40, 48, 8, 48],
  [8, 48, 20, 20],
  [20, -32, 20, -80],
  [-28, 0, -50, 40],
];

// Only holes whose tee/basket fall inside or near PAVEMENT_BOUNDS can ever exclude pavement
const PAVEMENT_EXCLUSION_HOLES = ALL_HOLES.filter(
  (h) =>
    (h.tee[0] >= PAVEMENT_BOUNDS.minX - 5 && h.tee[0] <= PAVEMENT_BOUNDS.maxX + 5 &&
      h.tee[2] >= PAVEMENT_BOUNDS.minZ - 5 && h.tee[2] <= PAVEMENT_BOUNDS.maxZ + 5) ||
    (h.basket[0] >= PAVEMENT_BOUNDS.minX - 5 && h.basket[0] <= PAVEMENT_BOUNDS.maxX + 5 &&
      h.basket[2] >= PAVEMENT_BOUNDS.minZ - 5 && h.basket[2] <= PAVEMENT_BOUNDS.maxZ + 5)
);

export function isOnPavement(x, z) {
  if (x < PAVEMENT_BOUNDS.minX || x > PAVEMENT_BOUNDS.maxX || z < PAVEMENT_BOUNDS.minZ || z > PAVEMENT_BOUNDS.maxZ) {
    return false;
  }
  let paved = x > PARKING.x0 && x < PARKING.x1 && z > PARKING.z0 && z < PARKING.z1;
  if (!paved) {
    for (let i = 0; i < PAVED_PATHS.length; i++) {
      const seg = PAVED_PATHS[i];
      const ax = seg[0], az = seg[1], abx = seg[2] - ax, abz = seg[3] - az;
      const len2 = abx * abx + abz * abz || 1;
      const t = ((x - ax) * abx + (z - az) * abz) / len2;
      if (t > 0 && t < 1) {
        const dx = x - ax - abx * t;
        const dz = z - az - abz * t;
        if (dx * dx + dz * dz < 2.56) {
          paved = true;
          break;
        }
      }
    }
  }
  if (!paved) return false;
  for (let i = 0; i < PAVEMENT_EXCLUSION_HOLES.length; i++) {
    const h = PAVEMENT_EXCLUSION_HOLES[i];
    let dx = x - h.tee[0], dz = z - h.tee[2];
    if (dx * dx + dz * dz < 16) return false;
    dx = x - h.basket[0]; dz = z - h.basket[2];
    if (dx * dx + dz * dz < 10.24) return false;
  }
  return true;
}

export function inPark(x, z) {
  if (x > PARK.minX && x < PARK.maxX && z > PARK.minZ && z < PARK.maxZ) return true;
  for (let i = 0; i < PARK_ZONES.length; i++) {
    const r = PARK_ZONES[i];
    if (x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ) return true;
  }
  return false;
}

export function isSafeLie(x, z) {
  return inPark(x, z) && !isInWater(x, z) && !isOnPavement(x, z);
}

export const SURFACE_FRICTION = {
  pavement: 2.2,  // fast sliding and skipping
  sandstone: 2.8, // fast slickrock skips/slides
  green: 3.2,     // Circle 1 putting green trimmed turf
  fairway: 3.8,   // well-manicured fairway
  leaf: 4.8,      // pine straw / leaf mulch
  sand: 5.6,      // desert wash sand
  rough: 6.4,     // tall grass and brush stops the disc quickly
};

export function getSurfaceType(x, z, h) {
  if (isInWater(x, z)) return 'water';
  if (isOnPavement(x, z)) return 'pavement';
  if (h) {
    const bdx = x - h.basket[0];
    const bdz = z - h.basket[2];
    if (bdx * bdx + bdz * bdz < 100) return 'green';
    const pts = holePath(h);
    const lim = h.fairway * 1.05;
    const lim2 = lim * lim;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0], az = pts[i][2];
      const abx = pts[i + 1][0] - ax, abz = pts[i + 1][2] - az;
      const len2 = abx * abx + abz * abz || 1;
      let t = ((x - ax) * abx + (z - az) * abz) / len2;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const dx = x - ax - abx * t;
      const dz = z - az - abz * t;
      if (dx * dx + dz * dz < lim2) {
        return h.surface || 'fairway';
      }
    }
  }
  return 'rough';
}

export function feet(meters) {
  return Math.round(meters * 3.28084);
}

export function distToSegment(x, z, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const len2 = abx * abx + abz * abz || 1;
  let t = ((x - ax) * abx + (z - az) * abz) / len2;
  t = Math.max(0, Math.min(1, t));
  return { dist: Math.hypot(x - ax - abx * t, z - az - abz * t), t };
}

export const COURSE_PAR = PUMPKIN_HILLS.reduce((s, h) => s + h.par, 0);
export function coursePar(course) {
  return course.holes.reduce((sum, hole) => sum + hole.par, 0);
}
