// Public: tells the login screen which sign-in method is active.
import { json, googleOn, clientId } from './_util.js';
export const onRequestGet = ({ env }) => json({ google: googleOn(env), clientId: clientId(env), kv: !!env.DATA, session: !!(env.SESSION_SECRET || env.ADMIN_PASSWORD || env.DATA) });
