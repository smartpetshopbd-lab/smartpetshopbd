// Public: tells the login screen which sign-in method is active.
import { json, googleOn } from './_util.js';
export const onRequestGet = ({ env }) => json({ google: googleOn(env), clientId: (env.GOOGLE_CLIENT_ID || '').trim(), kv: !!env.DATA });
