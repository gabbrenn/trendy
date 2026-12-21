export type ConnectCategory =
  | 'All Posts'
  | 'Friends'
  | 'Dating'
  | 'Fun & Chill'
  | 'Lifestyle'
  | 'Events';

export interface ConnectPost {
  id: string;
  author: string;
  verified: boolean;
  location: string;
  ageGender: string;
  statusLabel: string;
  isOnline: boolean;
  category: Exclude<ConnectCategory, 'All Posts'>;
  caption: string;
  imageUrl: string;
  avatarUrl: string;
  likes: number;
  comments: number;
}

export interface ConnectOnlineMember {
  id: string;
  username: string;
  avatarUrl: string;
  status: string;
}

export interface ConnectEvent {
  id: string;
  title: string;
  dateTime: string;
  location: string;
  imageUrl: string;
}

/**
 * Temporary presentation data for the TRENDY Connect community dashboard.
 * Replace with live backend API calls when the TRENDY Connect module is implemented.
 */
export const CONNECT_CATEGORIES: ConnectCategory[] = [
  'All Posts',
  'Friends',
  'Dating',
  'Fun & Chill',
  'Lifestyle',
  'Events',
];

export const CONNECT_POSTS: ConnectPost[] = [
  {
    id: 'post-1',
    author: 'Vanessa_24',
    verified: true,
    location: 'Rwanda',
    ageGender: '24F',
    statusLabel: 'Online',
    isOnline: true,
    category: 'Dating',
    caption: 'Good vibes only.',
    imageUrl: '/images/Burgundy%20Satin%20Lingerie%20Glamour.png',
    avatarUrl: '/images/Burgundy%20Satin%20Lingerie%20Glamour.png',
    likes: 248,
    comments: 32,
  },
  {
    id: 'post-2',
    author: 'BrennTech',
    verified: true,
    location: 'Kigali',
    ageGender: '27M',
    statusLabel: 'Online',
    isOnline: true,
    category: 'Friends',
    caption: 'Looking for good friends to chill this weekend.',
    imageUrl: '/images/Burgundy%20Bedroom%20Elegance.png',
    avatarUrl: '/images/Burgundy%20Bedroom%20Elegance.png',
    likes: 176,
    comments: 20,
  },
  {
    id: 'post-3',
    author: 'Diana_Official',
    verified: true,
    location: 'Kigali',
    ageGender: '26F',
    statusLabel: '2h ago',
    isOnline: false,
    category: 'Lifestyle',
    caption: 'Life is better with good company.',
    imageUrl: '/images/Luxury%20Lingerie%20on%20Burgundy%20Satin%20hero.png',
    avatarUrl: '/images/Luxury%20Lingerie%20on%20Burgundy%20Satin%20hero.png',
    likes: 190,
    comments: 28,
  },
  {
    id: 'post-4',
    author: 'Rico_25',
    verified: true,
    location: 'Rwanda',
    ageGender: '25M',
    statusLabel: '3h ago',
    isOnline: false,
    category: 'Fun & Chill',
    caption: 'Anyone for a coffee date?',
    imageUrl: '/images/Romance%20Lace%20Thong.jpg',
    avatarUrl: '/images/Romance%20Lace%20Thong.jpg',
    likes: 120,
    comments: 17,
  },
  {
    id: 'post-5',
    author: 'Maya_Love',
    verified: true,
    location: 'Kigali',
    ageGender: '23F',
    statusLabel: '4h ago',
    isOnline: true,
    category: 'Events',
    caption: "New here. Let's connect.",
    imageUrl: '/images/Burgundy%20Satin%20Lingerie%20Glamour.png',
    avatarUrl: '/images/Burgundy%20Satin%20Lingerie%20Glamour.png',
    likes: 210,
    comments: 45,
  },
];

export const CONNECT_ONLINE_MEMBERS: ConnectOnlineMember[] = [
  { id: 'm-1', username: 'Vanessa_24', avatarUrl: '/images/Burgundy%20Satin%20Lingerie%20Glamour.png', status: 'Online now' },
  { id: 'm-2', username: 'BrennTech', avatarUrl: '/images/Burgundy%20Bedroom%20Elegance.png', status: 'Online now' },
  { id: 'm-3', username: 'Diana_Official', avatarUrl: '/images/Luxury%20Lingerie%20on%20Burgundy%20Satin%20hero.png', status: 'Online now' },
  { id: 'm-4', username: 'Rico_25', avatarUrl: '/images/Romance%20Lace%20Thong.jpg', status: 'Online now' },
  { id: 'm-5', username: 'Maya_Love', avatarUrl: '/images/Burgundy%20Satin%20Lingerie%20Glamour.png', status: 'Online now' },
  { id: 'm-6', username: 'ChrisRwanda', avatarUrl: '/images/Burgundy%20Bedroom%20Elegance.png', status: 'Online now' },
];

export const CONNECT_UPCOMING_EVENTS: ConnectEvent[] = [
  {
    id: 'ev-1',
    title: 'TRENDY Chill Night',
    dateTime: 'Dec 27, 2026 • 7:00 PM',
    location: 'Kigali, Rwanda',
    imageUrl: '/images/Luxury%20Lingerie%20on%20Burgundy%20Satin%20hero.png',
  },
];
