import{createClient}from'@supabase/supabase-js';
// The Supabase publishable key is designed for browser use. Keep privileged
// service-role keys and all payment/RTC secrets in Edge Function secrets only.
const url='https://slvsnhvvyxenabdfvkkg.supabase.co';
const key='sb_publishable_CurZilmEdvzY0CwnFEaBpw_9wxdxpia';
export const supabase=createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
