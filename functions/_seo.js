// Shared helpers for the pages Google reads: product pages (/p/<id>) and the sitemap.
import { siteData, PUBLIC } from './api/_robot.js';
export { PUBLIC };
export const CAT = {
  food: ['Cat Food', 'ক্যাট ফুড'], treats: ['Cat Treats', 'ক্যাট ট্রিটস'], litter: ['Cat Litter', 'ক্যাট লিটার'], toys: ['Cat Toys', 'খেলনা'],
  health: ['Pet Health Care', 'হেলথ কেয়ার'], groom: ['Pet Grooming', 'গ্রুমিং'], bath: ['Pet Shampoo & Bath', 'বাথ'], bowls: ['Pet Bowls', 'বাটি'],
  beds: ['Cat Beds & Houses', 'বেড'], collar: ['Collars & Harness', 'কলার'], travel: ['Pet Carriers & Travel', 'ট্রাভেল'], scratch: ['Cat Scratchers', 'স্ক্র্যাচার'],
};
export const products = async (env, request) => { const p = await siteData(env, request, 'products.json'); return Array.isArray(p) ? p : []; };
export const settings = async (env, request) => (await siteData(env, request, 'settings.json')) || {};
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pname = p => p.name_en || p.name_bn || p.id;
export const img = p => !p.image ? PUBLIC + '/assets/og-image.jpg' : /^https?:/.test(p.image) ? PUBLIC + '/api/img?u=' + encodeURIComponent(p.image) : PUBLIC + '/' + String(p.image).replace(/^\//, '');
