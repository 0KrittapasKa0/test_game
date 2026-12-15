export interface EmojiCategory {
    id: string;
    name: string;
    emojis: string[];
}

export const EMOJI_CATEGORIES: EmojiCategory[] = [
    {
        id: 'greetings',
        name: 'ทักทาย',
        emojis: ['👋', '🙏', '🤝', '💖', '💯']
    },
    {
        id: 'happy',
        name: 'ดีใจ',
        emojis: ['😄', '🎉', '👏', '🤩', '🤑']
    },
    {
        id: 'suspense',
        name: 'ลุ้น',
        emojis: ['🫣', '🥶', '😱', '🤞', '🥺']
    },
    {
        id: 'sad',
        name: 'เศร้า',
        emojis: ['😭', '💔', '😓', '😵', '💸']
    },
    {
        id: 'angry',
        name: 'โกรธ',
        emojis: ['😡', '🤬', '😤', '🙄', '😠']
    },
    {
        id: 'teasing',
        name: 'หยอกล้อ',
        emojis: ['😏', '😝', '🤫', '🥱', '😎']
    }
];
