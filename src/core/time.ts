export const minute = 60_000
export const day = 86_400_000
/** The number of the study day, which starts at 04:00 local time so that late sessions count for the day they belong to. */
export const studyDay = (at: number, utcOffsetMinutes: number, startsAtHour = 4): number =>
  Math.floor((at + utcOffsetMinutes * minute - startsAtHour * 60 * minute) / day)
