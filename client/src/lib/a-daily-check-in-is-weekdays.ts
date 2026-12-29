/**
 * A DAILY CHECK-IN IS MONDAY TO FRIDAY UNLESS THE LEAD SAYS OTHERWISE (Hafsah, 15 October 2026).
 *
 * "Every day" made 90 check-ins with every Saturday and Sunday in them. The default is the server's (theDaysItRunsOn), served with the
 * setup reading as its workingDays, so the summary shows the days the save keeps (recording 24, F5); "Any day is fine" is still hers.
 */
export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]

/**
 * The days sent when the check-in is saved. Her days when there are some. A daily check-in she chose "Any day is fine"
 * for is sent as every day, so the server does not take its empty answer as nobody having said (which is weekdays).
 */
export function theDaysToSave(cadence: string, days: number[], chosen: boolean): number[] | undefined {
  if (days.length) return days
  if (cadence === 'DAILY' && chosen) return [...EVERY_DAY]
  return undefined
}
