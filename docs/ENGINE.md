# How the training engine works

The plan is calculated by rules, not by AI. The same answers always give the same plan. All the numbers a coach may want to change are in `lib/training/config.ts`, and changing one affects only plans made from then on.

## Building a plan

1. **Starting point.** Recent weekly distance and longest run. Logged running from the last weeks is preferred over what the runner told us. If both are missing, a cautious assumption for their experience level is used and labelled as assumed.
2. **Feasibility.** At least 8 weeks, or 12 from a low base. Short preparation or an ambitious target gives a warning and a safer plan, never a faster build.
3. **Paces.** Only from a race in the last 12 months. Without one, sessions use effort. A goal pace is used in training only when it is within 3% of what current fitness suggests.
4. **Weeks.** Base, aerobic development, marathon-specific, peak, taper. Growth is 6 to 7% per loading week, or a small fixed distance at low mileage, with a lighter week every third or fourth week.
5. **Sessions.** Placed on the runner's days, within their time limits, with hard days kept apart. Long runs are capped at 32 km and at 3 to 3¼ hours.
6. **Validation.** `lib/training/validate.ts` checks the finished plan again. If it fails, nothing is saved.

Weight, height, body composition and gender identity never set training intensity.

## Preparing for one particular race

`lib/training/race.ts` holds every rule, with its source. The race's town gives its usual weather, altitude and time zone (`lib/race/places.ts`), and the runner says how hilly it is or adds the course's GPX file.

| The race has | What changes |
| --- | --- |
| Hills | Hill sessions join the key sessions in the marathon-specific weeks, and later long runs use hilly routes. Not for beginners or anyone managing an injury |
| A flat course | Later long runs use flat routes |
| A finish at least 100 m below the start | Gentle descents in later long runs |
| Usual heat stress of 20 °C or more (estimated WBGT) | Easy runs in the last two weeks practise for heat. The planner suggests at least 2 to 2.8% more time |
| An altitude of 1,000 m or more | Marathon-pace runs teach effort. The planner suggests about 2.7% more time per 1,000 m |
| A time difference of three hours or more | Arrival advice in the countdown |
| Any details at all | One long run 18 to 45 days before becomes a race rehearsal |

None of this adds distance or hard days, so the limits above still hold. Splits use a course's slope through the Minetti (2002) energy cost of running, counting only half of what descents save. That half, the bands for flat, rolling and hilly, and the heat bands are our own cautious choices for a coach to review.

`data/` is built by `scripts/build-race-data.py`, which lists its sources and licences. The race page credits them, and that credit must stay. `lib/race/catalogue.ts` lists well-known races. It holds no dates, because those change every year.

## Adapting

| Level | Example trigger | What is suggested |
| --- | --- | --- |
| 1. On track | Training and check-ins look consistent | Nothing |
| 2. Minor | Low readiness on a hard day, a missed long run, key sessions that keep feeling too hard | One or two sessions change |
| 3. Recovery | Several low days, or a niggle that keeps coming back | A few easier days |
| 4. Schedule | About half of recent training missed | Two lighter weeks. Missed distance is never added back |
| 5. Pause | Pain that changes running form, or urgent symptoms | Stop, and see a professional. Free for everyone |

Every change, whether from the engine, the coach or the runner, goes through the same check in `checkChanges`, runs against the live schedule, and is applied in one database transaction. Suggestions wait for the runner's approval.

## Estimates

- **Readiness**: a weighted average of the check-in answers. It needs at least three.
- **Marathon prediction**: from recent races, made more cautious for low mileage and short long runs, and shown as a range with a confidence level.
- **Marathon IQ Score**: the average of up to five categories, shown once three have enough data. It is not a medical score.

These rules follow common coaching practice and published running formulas. They have not been clinically validated, and a qualified coach should review them before launch.
