export const REACTIONS = ["❤️", "😍", "😂", "🥹"] as const;
export type Reaction = (typeof REACTIONS)[number];

export const MAX_PHOTO_DIMENSION = 2048;
export const PHOTO_QUALITY = 0.88;
export const MAX_PHOTOS_PER_UPLOAD = 10;
export const FEED_PAGE_SIZE = 30;
