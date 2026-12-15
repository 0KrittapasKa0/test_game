const clay = ['#295988', '#b01d31', '#007059', '#202732', '#713d96', '#a36013', '#12657a'];
const CATEGORY_OFFSET: Record<string, number> = {
    'STANDARD': 0,     // Blue, Red, Green, Black
    'HIGH_STAKES': 1,  // Red, Green, Black, Purple
    'EXPERT': 2,       // Green, Black, Purple, Gold
    'LEGENDARY': 3,    // Black, Purple, Gold, Diamond
    'ULTIMATE': 3,     // Black, Purple, Gold, Diamond (same top tier)
};

export function chipColor(position: number, category: string) {
    const offset = CATEGORY_OFFSET[category] ?? 0;
    return clay[Math.min(offset + position, clay.length - 1)];
}
