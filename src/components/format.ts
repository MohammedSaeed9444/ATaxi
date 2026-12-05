const dateTime = new Intl.DateTimeFormat("ar-IQ", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Baghdad",
});
const dateOnly = new Intl.DateTimeFormat("ar-IQ", { dateStyle: "long", timeZone: "Asia/Baghdad" });

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
export const formatDate = (iso: string) => dateOnly.format(new Date(iso));
