import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { notify } from "@/lib/audit";

const MAX_PER_RUN = 50;

/** 9 am to 7 pm in Ethiopia (UTC+3 all year): nobody should get a reminder at night. */
export const daytimeInEthiopia = (now = new Date()) => { const h = (now.getUTCHours() + 3) % 24; return h >= 9 && h < 19; };

/**
 * Reminds freelancers whose profile lacks a title, bio, 3 skills or a photo: once a day after joining and once more 4 days later, never again.
 * Skips unconfirmed emails, inactive or deleted accounts and people marked as not available. notify() honours the email switch and unsubscribes.
 */
export async function runProfileReminders() {
  // One statement picks and claims the people, so two runs at once can't remind anyone twice.
  const res = await db.execute(sql`
    with todo as (
      select * from (select u.id, u.created_at, coalesce(p.title, '') = '' as no_title, length(coalesce(p.bio, '')) < 50 as no_bio,
          (select count(*) from freelancer_skills s where s.user_id = u.id) < 3 as no_skills, u.avatar_url is null as no_photo
        from users u left join freelancer_profiles p on p.user_id = u.id
        where u.primary_role = 'freelancer' and u.status = 'active' and u.deleted_at is null and u.email_verified_at is not null
          and coalesce(p.availability::text, '') <> 'unavailable'
          and ((u.profile_reminders = 0 and u.created_at < now() - interval '1 day')
            or (u.profile_reminders = 1 and u.profile_reminded_at < now() - interval '4 days'))) x
      where no_title or no_bio or no_skills or no_photo order by created_at desc limit ${MAX_PER_RUN})
    update users u set profile_reminders = u.profile_reminders + 1, profile_reminded_at = now() from todo t
    where u.id = t.id and (u.profile_reminded_at is null or u.profile_reminded_at < now() - interval '4 days')
    returning u.id, u.full_name as name, u.profile_reminders as n, t.no_title, t.no_bio, t.no_skills, t.no_photo`);
  const rows = res.rows as unknown as { id: string; name: string; n: number; no_title: boolean; no_bio: boolean; no_skills: boolean; no_photo: boolean }[];
  for (const r of rows) {
    const missing = [r.no_title && "completion.title", r.no_bio && "completion.bio", r.no_skills && "completion.skills", r.no_photo && "completion.photo"].filter(Boolean).join(",");
    const k = r.n === 1 ? "notif.profile1" : "notif.profile2";
    await notify(r.id, "profile.reminder", { title: [`${k}Title`], body: [`${k}Body`, { name: r.name.trim().split(/\s+/)[0], missing: `$list:${missing}` }], cta: ["notif.profileCta"] }, "/dashboard/freelancer/profile")
      .catch((e) => console.error("[profile-reminders:failed]", e instanceof Error ? e.message : e));
  }
  return rows.length;
}
