import { useTranslations } from "next-intl";
/** "Under 1 h", "5 h", "3 days". Rounded up, so it never promises more than the real answers show. */
export function ReplyTime({ minutes }: { minutes: number }) {
  const t = useTranslations("catalog"), hours = Math.ceil(minutes / 60);
  return minutes < 60 ? t("replyUnder") : hours < 48 ? t("replyHours", { n: hours }) : t("replyDays", { n: Math.ceil(hours / 24) });
}
export function ReplyLine({ minutes }: { minutes: number }) {
  return useTranslations("catalog").rich("usuallyReplies", { time: () => <ReplyTime minutes={minutes} /> });
}
