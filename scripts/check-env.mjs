import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);require('@next/env').loadEnvConfig(process.cwd());
const required=['NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY','DATABASE_URL','CRM_OWNER_EMAIL'];
const missing=required.filter(name=>!process.env[name]||/YOUR_|URL_ENCODED_PASSWORD/.test(process.env[name]));
if(missing.length){console.error('Missing configuration: '+missing.join(', '));process.exit(1)}
if(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname!=='huusdwrwsmlrqrwsgvfv.supabase.co'){console.error('Supabase project does not match the confirmed project');process.exit(1)}
const captchaEnabled=!!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY&&!!process.env.TURNSTILE_SECRET_KEY;
if(process.argv.includes('--production')&&captchaEnabled&&process.env.APP_ORIGIN&&new URL(process.env.APP_ORIGIN).protocol!=='https:'){console.error('Use an HTTPS APP_ORIGIN when enabling production CAPTCHA');process.exit(1)}
console.log('Configuration present for the confirmed Supabase project. Secret values were not printed.');
console.log(captchaEnabled?'Optional CAPTCHA is enabled.':'Standard form submission is enabled without CAPTCHA.');
