// Shared settings for the one-tap Facebook connection (shop's own Meta app "Smart Pet Shop BD Poster").
import { PUBLIC } from './_robot.js';
export const APP_ID = env => String(env.FB_APP_ID || '1650079613092550');
export const REDIRECT = PUBLIC + '/api/fb/callback';
export const SCOPES = 'pages_show_list,pages_manage_posts,pages_read_engagement';
