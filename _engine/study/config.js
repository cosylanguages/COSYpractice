/**
 * _engine/study/config.js
 *
 * Optional settings for the logged-in tier. Leave `url` and `anonKey` empty and COSYpractice stays a
 * pure "free" site: everything works, progress is saved in the browser only, and no Supabase code is
 * ever downloaded.
 *
 * To switch sync on for learners who are signed in:
 *   1. Apply supabase/migrations/20261208000000_study_engine.sql to your Supabase project.
 *   2. Put the project URL and the *anon* (publishable) key below. The anon key is meant to be public;
 *      Row Level Security in the migration is what keeps each learner's data private.
 *      Never put a service_role key here.
 *
 * Sibling COSY sites on the same origin share one Supabase session (it lives in localStorage under the
 * project's `sb-<ref>-auth-token` key), so a learner who signed in elsewhere is recognised here.
 */
window.COSY_SUPABASE_CONFIG = window.COSY_SUPABASE_CONFIG || {
  url: '',      // e.g. 'https://abcdxyzcompany.supabase.co'
  anonKey: ''   // the anon / publishable key
};
